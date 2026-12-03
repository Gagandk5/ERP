-- 001_initial_schema.sql
-- Universal Multi-Tenant College ERP (UniERP) - Core Schema & Strict RLS

-- Enable pgcrypto for gen_random_uuid()
CREATE EXTENSION IF NOT EXISTS "pgcrypto";

-- ============================================================================
-- 1. Custom Types / Enums
-- ============================================================================

DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_type WHERE typname = 'user_role') THEN
    CREATE TYPE public.user_role AS ENUM (
      'super_admin',
      'principal',
      'hod',
      'faculty',
      'accountant',
      'student'
    );
  END IF;
END
$$;

-- ============================================================================
-- 2. Core Multi-Tenant Tables
-- ============================================================================

CREATE TABLE IF NOT EXISTS public.institutions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL,
  code text NOT NULL UNIQUE,
  logo_url text,
  address text,
  affiliation_university text,
  settings jsonb NOT NULL DEFAULT '{"min_attendance_percentage": 75}'::jsonb,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.profiles (
  id uuid PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  institution_id uuid NOT NULL REFERENCES public.institutions(id) ON DELETE RESTRICT,
  full_name text NOT NULL,
  email text NOT NULL,
  phone text,
  role public.user_role NOT NULL DEFAULT 'student',
  is_active boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.audit_logs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  institution_id uuid NOT NULL REFERENCES public.institutions(id) ON DELETE CASCADE,
  user_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE RESTRICT,
  action text NOT NULL,
  entity_type text NOT NULL,
  entity_id uuid,
  old_data jsonb,
  new_data jsonb,
  created_at timestamptz NOT NULL DEFAULT now()
);

-- ============================================================================
-- 3. Indexes for Multi-Tenant Query Performance
-- ============================================================================

CREATE INDEX IF NOT EXISTS idx_profiles_institution_id
  ON public.profiles (institution_id);

CREATE INDEX IF NOT EXISTS idx_profiles_institution_role
  ON public.profiles (institution_id, role);

CREATE UNIQUE INDEX IF NOT EXISTS idx_profiles_institution_email
  ON public.profiles (institution_id, lower(email));

CREATE INDEX IF NOT EXISTS idx_audit_logs_institution_created_at
  ON public.audit_logs (institution_id, created_at DESC);

CREATE INDEX IF NOT EXISTS idx_audit_logs_entity
  ON public.audit_logs (institution_id, entity_type, entity_id);

-- ============================================================================
-- 4. RLS Helper Functions
-- ============================================================================

-- Returns the institution_id of the currently authenticated user (auth.uid()).
-- SECURITY DEFINER prevents RLS recursion when called inside table policies.
CREATE OR REPLACE FUNCTION public.get_user_institution_id()
RETURNS uuid
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT institution_id
  FROM public.profiles
  WHERE id = auth.uid()
  LIMIT 1;
$$;

-- Returns the role of the currently authenticated user (auth.uid()).
CREATE OR REPLACE FUNCTION public.get_user_role()
RETURNS public.user_role
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT role
  FROM public.profiles
  WHERE id = auth.uid()
  LIMIT 1;
$$;

REVOKE ALL ON FUNCTION public.get_user_institution_id() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.get_user_institution_id() TO authenticated;

REVOKE ALL ON FUNCTION public.get_user_role() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.get_user_role() TO authenticated;

-- ============================================================================
-- 5. Enable Row-Level Security (RLS)
-- ============================================================================

ALTER TABLE public.institutions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.audit_logs ENABLE ROW LEVEL SECURITY;

-- Enforce immutability of audit_logs at the privilege layer as well
REVOKE UPDATE, DELETE ON public.audit_logs FROM authenticated, anon;

-- ============================================================================
-- 6. RLS Policies
-- ============================================================================

-- ---- institutions ----
DROP POLICY IF EXISTS "Users can view their own institution" ON public.institutions;
CREATE POLICY "Users can view their own institution"
  ON public.institutions
  FOR SELECT
  TO authenticated
  USING (id = public.get_user_institution_id());

DROP POLICY IF EXISTS "Principals and super admins can update their own institution" ON public.institutions;
CREATE POLICY "Principals and super admins can update their own institution"
  ON public.institutions
  FOR UPDATE
  TO authenticated
  USING (
    id = public.get_user_institution_id()
    AND public.get_user_role() IN ('super_admin', 'principal')
  )
  WITH CHECK (
    id = public.get_user_institution_id()
    AND public.get_user_role() IN ('super_admin', 'principal')
  );

-- ---- profiles ----
DROP POLICY IF EXISTS "Users can view profiles in their own institution" ON public.profiles;
CREATE POLICY "Users can view profiles in their own institution"
  ON public.profiles
  FOR SELECT
  TO authenticated
  USING (institution_id = public.get_user_institution_id());

DROP POLICY IF EXISTS "Principals and super admins can insert profiles in their institution" ON public.profiles;
CREATE POLICY "Principals and super admins can insert profiles in their institution"
  ON public.profiles
  FOR INSERT
  TO authenticated
  WITH CHECK (
    institution_id = public.get_user_institution_id()
    AND public.get_user_role() IN ('super_admin', 'principal')
  );

DROP POLICY IF EXISTS "Principals and super admins can update profiles in their institution" ON public.profiles;
CREATE POLICY "Principals and super admins can update profiles in their institution"
  ON public.profiles
  FOR UPDATE
  TO authenticated
  USING (
    institution_id = public.get_user_institution_id()
    AND public.get_user_role() IN ('super_admin', 'principal')
  )
  WITH CHECK (
    institution_id = public.get_user_institution_id()
    AND public.get_user_role() IN ('super_admin', 'principal')
  );

DROP POLICY IF EXISTS "Users can update their own profile without changing tenant or role" ON public.profiles;
CREATE POLICY "Users can update their own profile without changing tenant or role"
  ON public.profiles
  FOR UPDATE
  TO authenticated
  USING (
    id = auth.uid()
    AND institution_id = public.get_user_institution_id()
  )
  WITH CHECK (
    id = auth.uid()
    AND institution_id = public.get_user_institution_id()
    AND role = public.get_user_role()
  );

DROP POLICY IF EXISTS "Super admins can delete profiles in their institution" ON public.profiles;
CREATE POLICY "Super admins can delete profiles in their institution"
  ON public.profiles
  FOR DELETE
  TO authenticated
  USING (
    institution_id = public.get_user_institution_id()
    AND public.get_user_role() = 'super_admin'
  );

-- ---- audit_logs ----
-- Insert-only for authenticated users within their own institution
DROP POLICY IF EXISTS "Authenticated users can insert audit logs for their institution" ON public.audit_logs;
CREATE POLICY "Authenticated users can insert audit logs for their institution"
  ON public.audit_logs
  FOR INSERT
  TO authenticated
  WITH CHECK (
    institution_id = public.get_user_institution_id()
    AND user_id = auth.uid()
  );

-- Read-only for principal and super_admin roles within the same institution
DROP POLICY IF EXISTS "Principals and super admins can view audit logs in their institution" ON public.audit_logs;
CREATE POLICY "Principals and super admins can view audit logs in their institution"
  ON public.audit_logs
  FOR SELECT
  TO authenticated
  USING (
    institution_id = public.get_user_institution_id()
    AND public.get_user_role() IN ('principal', 'super_admin')
  );
