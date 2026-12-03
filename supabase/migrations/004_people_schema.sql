-- 004_people_schema.sql
-- Universal Multi-Tenant College ERP (UniERP) - Students & Faculty Directory with RLS

-- ============================================================================
-- 1. Students & Faculty Tables
-- ============================================================================

CREATE TABLE IF NOT EXISTS public.students (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  institution_id uuid NOT NULL REFERENCES public.institutions(id) ON DELETE CASCADE,
  profile_id uuid REFERENCES public.profiles(id) ON DELETE SET NULL,
  batch_id uuid REFERENCES public.batches(id) ON DELETE SET NULL,
  roll_number text NOT NULL,
  full_name text NOT NULL,
  email text,
  phone text,
  guardian_name text,
  guardian_phone text,
  admission_date date,
  status text NOT NULL DEFAULT 'active',
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT students_institution_roll_number_key UNIQUE (institution_id, roll_number),
  CONSTRAINT students_status_check CHECK (status IN ('active', 'graduated', 'dropped', 'suspended'))
);

CREATE TABLE IF NOT EXISTS public.faculty (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  institution_id uuid NOT NULL REFERENCES public.institutions(id) ON DELETE CASCADE,
  profile_id uuid REFERENCES public.profiles(id) ON DELETE SET NULL,
  department_id uuid REFERENCES public.departments(id) ON DELETE SET NULL,
  employee_code text NOT NULL,
  full_name text NOT NULL,
  email text NOT NULL,
  phone text,
  designation text NOT NULL DEFAULT 'Assistant Professor',
  joining_date date,
  is_active boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT faculty_institution_employee_code_key UNIQUE (institution_id, employee_code)
);

-- ============================================================================
-- 2. Multi-Tenant Indexes
-- ============================================================================

CREATE INDEX IF NOT EXISTS idx_students_institution_batch
  ON public.students (institution_id, batch_id);

CREATE INDEX IF NOT EXISTS idx_students_institution_status
  ON public.students (institution_id, status);

CREATE INDEX IF NOT EXISTS idx_faculty_institution_department
  ON public.faculty (institution_id, department_id);

CREATE INDEX IF NOT EXISTS idx_faculty_institution_active
  ON public.faculty (institution_id, is_active);

-- ============================================================================
-- 3. Enable Row-Level Security (RLS)
-- ============================================================================

ALTER TABLE public.students ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.faculty ENABLE ROW LEVEL SECURITY;

-- ============================================================================
-- 4. RLS Policies
-- ============================================================================

-- ---- students ----
DROP POLICY IF EXISTS "Authenticated users can view own institution students" ON public.students;
CREATE POLICY "Authenticated users can view own institution students"
  ON public.students
  FOR SELECT
  TO authenticated
  USING (institution_id = public.get_user_institution_id());

DROP POLICY IF EXISTS "Admins and HODs can insert students in their institution" ON public.students;
CREATE POLICY "Admins and HODs can insert students in their institution"
  ON public.students
  FOR INSERT
  TO authenticated
  WITH CHECK (
    institution_id = public.get_user_institution_id()
    AND public.get_user_role() IN ('super_admin', 'principal', 'hod')
  );

DROP POLICY IF EXISTS "Admins and HODs can update students in their institution" ON public.students;
CREATE POLICY "Admins and HODs can update students in their institution"
  ON public.students
  FOR UPDATE
  TO authenticated
  USING (
    institution_id = public.get_user_institution_id()
    AND public.get_user_role() IN ('super_admin', 'principal', 'hod')
  )
  WITH CHECK (
    institution_id = public.get_user_institution_id()
    AND public.get_user_role() IN ('super_admin', 'principal', 'hod')
  );

DROP POLICY IF EXISTS "Admins and HODs can delete students in their institution" ON public.students;
CREATE POLICY "Admins and HODs can delete students in their institution"
  ON public.students
  FOR DELETE
  TO authenticated
  USING (
    institution_id = public.get_user_institution_id()
    AND public.get_user_role() IN ('super_admin', 'principal', 'hod')
  );

-- ---- faculty ----
DROP POLICY IF EXISTS "Authenticated users can view own institution faculty" ON public.faculty;
CREATE POLICY "Authenticated users can view own institution faculty"
  ON public.faculty
  FOR SELECT
  TO authenticated
  USING (institution_id = public.get_user_institution_id());

DROP POLICY IF EXISTS "Admins and HODs can insert faculty in their institution" ON public.faculty;
CREATE POLICY "Admins and HODs can insert faculty in their institution"
  ON public.faculty
  FOR INSERT
  TO authenticated
  WITH CHECK (
    institution_id = public.get_user_institution_id()
    AND public.get_user_role() IN ('super_admin', 'principal', 'hod')
  );

DROP POLICY IF EXISTS "Admins and HODs can update faculty in their institution" ON public.faculty;
CREATE POLICY "Admins and HODs can update faculty in their institution"
  ON public.faculty
  FOR UPDATE
  TO authenticated
  USING (
    institution_id = public.get_user_institution_id()
    AND public.get_user_role() IN ('super_admin', 'principal', 'hod')
  )
  WITH CHECK (
    institution_id = public.get_user_institution_id()
    AND public.get_user_role() IN ('super_admin', 'principal', 'hod')
  );

DROP POLICY IF EXISTS "Admins and HODs can delete faculty in their institution" ON public.faculty;
CREATE POLICY "Admins and HODs can delete faculty in their institution"
  ON public.faculty
  FOR DELETE
  TO authenticated
  USING (
    institution_id = public.get_user_institution_id()
    AND public.get_user_role() IN ('super_admin', 'principal', 'hod')
  );
