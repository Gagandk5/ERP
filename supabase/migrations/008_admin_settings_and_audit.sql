-- 008_admin_settings_and_audit.sql
-- Universal Multi-Tenant College ERP (UniERP) - Institution Invites & Admin Controls

-- ============================================================================
-- 1. Institution Invites Table (Pre-authorize Staff & Students Before Signup)
-- ============================================================================

CREATE TABLE IF NOT EXISTS public.institution_invites (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  institution_id uuid NOT NULL REFERENCES public.institutions(id) ON DELETE CASCADE,
  email text NOT NULL,
  full_name text NOT NULL,
  role public.user_role NOT NULL DEFAULT 'faculty',
  invited_by uuid NOT NULL REFERENCES public.profiles(id) ON DELETE RESTRICT,
  accepted_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT institution_invites_role_check CHECK (
    role IN ('principal', 'hod', 'faculty', 'accountant', 'student')
  )
);

CREATE UNIQUE INDEX IF NOT EXISTS idx_institution_invites_institution_email
  ON public.institution_invites (institution_id, lower(email));

CREATE INDEX IF NOT EXISTS idx_institution_invites_email_pending
  ON public.institution_invites (lower(email))
  WHERE accepted_at IS NULL;

-- ============================================================================
-- 2. RPCs to Inspect & Accept Pending Invites on Onboarding
-- ============================================================================

CREATE OR REPLACE FUNCTION public.get_my_pending_invite()
RETURNS jsonb
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_user_id uuid;
  v_email text;
  v_invite record;
BEGIN
  v_user_id := auth.uid();
  IF v_user_id IS NULL THEN
    RETURN NULL;
  END IF;

  IF EXISTS (SELECT 1 FROM public.profiles WHERE id = v_user_id) THEN
    RETURN NULL;
  END IF;

  SELECT email INTO v_email FROM auth.users WHERE id = v_user_id;
  IF v_email IS NULL THEN
    RETURN NULL;
  END IF;

  SELECT
    i.id,
    i.institution_id,
    inst.name AS institution_name,
    inst.code AS institution_code,
    i.full_name,
    i.email,
    i.role
  INTO v_invite
  FROM public.institution_invites i
  JOIN public.institutions inst ON inst.id = i.institution_id
  WHERE lower(i.email) = lower(v_email)
    AND i.accepted_at IS NULL
  ORDER BY i.created_at DESC
  LIMIT 1;

  IF v_invite.id IS NULL THEN
    RETURN NULL;
  END IF;

  RETURN jsonb_build_object(
    'id', v_invite.id,
    'institution_id', v_invite.institution_id,
    'institution_name', v_invite.institution_name,
    'institution_code', v_invite.institution_code,
    'full_name', v_invite.full_name,
    'email', v_invite.email,
    'role', v_invite.role
  );
END;
$$;

CREATE OR REPLACE FUNCTION public.accept_institution_invite(p_invite_id uuid)
RETURNS uuid
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_user_id uuid;
  v_email text;
  v_invite public.institution_invites;
BEGIN
  v_user_id := auth.uid();
  IF v_user_id IS NULL THEN
    RAISE EXCEPTION 'Authentication required';
  END IF;

  IF EXISTS (SELECT 1 FROM public.profiles WHERE id = v_user_id) THEN
    RAISE EXCEPTION 'User already belongs to an institution';
  END IF;

  SELECT email INTO v_email FROM auth.users WHERE id = v_user_id;
  IF v_email IS NULL THEN
    RAISE EXCEPTION 'Authenticated user email not found';
  END IF;

  SELECT *
  INTO v_invite
  FROM public.institution_invites
  WHERE id = p_invite_id
    AND lower(email) = lower(v_email)
    AND accepted_at IS NULL
  FOR UPDATE;

  IF v_invite.id IS NULL THEN
    RAISE EXCEPTION 'Invitation not found or already accepted';
  END IF;

  INSERT INTO public.profiles (
    id,
    institution_id,
    full_name,
    email,
    role,
    is_active
  )
  VALUES (
    v_user_id,
    v_invite.institution_id,
    v_invite.full_name,
    v_email,
    v_invite.role,
    true
  );

  -- Auto-link matching student or faculty record if pre-created by email
  IF v_invite.role = 'student' THEN
    UPDATE public.students
    SET profile_id = v_user_id
    WHERE institution_id = v_invite.institution_id
      AND profile_id IS NULL
      AND lower(email) = lower(v_email);
  ELSIF v_invite.role IN ('faculty', 'hod') THEN
    UPDATE public.faculty
    SET profile_id = v_user_id
    WHERE institution_id = v_invite.institution_id
      AND profile_id IS NULL
      AND lower(email) = lower(v_email);
  END IF;

  UPDATE public.institution_invites
  SET accepted_at = now()
  WHERE id = v_invite.id;

  INSERT INTO public.audit_logs (
    institution_id,
    user_id,
    action,
    entity_type,
    entity_id,
    new_data
  )
  VALUES (
    v_invite.institution_id,
    v_user_id,
    'INVITE_ACCEPTED',
    'profile',
    v_user_id,
    jsonb_build_object(
      'invite_id', v_invite.id,
      'email', v_email,
      'role', v_invite.role
    )
  );

  RETURN v_invite.institution_id;
END;
$$;

REVOKE ALL ON FUNCTION public.get_my_pending_invite() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.get_my_pending_invite() TO authenticated;

REVOKE ALL ON FUNCTION public.accept_institution_invite(uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.accept_institution_invite(uuid) TO authenticated;

-- ============================================================================
-- 3. Enable Row-Level Security (RLS)
-- ============================================================================

ALTER TABLE public.institution_invites ENABLE ROW LEVEL SECURITY;

-- ============================================================================
-- 4. RLS Policies
-- ============================================================================

DROP POLICY IF EXISTS "Principals and super admins can view own institution invites" ON public.institution_invites;
CREATE POLICY "Principals and super admins can view own institution invites"
  ON public.institution_invites
  FOR SELECT
  TO authenticated
  USING (
    institution_id = public.get_user_institution_id()
    AND public.get_user_role() IN ('super_admin', 'principal')
  );

DROP POLICY IF EXISTS "Principals and super admins can insert own institution invites" ON public.institution_invites;
CREATE POLICY "Principals and super admins can insert own institution invites"
  ON public.institution_invites
  FOR INSERT
  TO authenticated
  WITH CHECK (
    institution_id = public.get_user_institution_id()
    AND public.get_user_role() IN ('super_admin', 'principal')
  );

DROP POLICY IF EXISTS "Principals and super admins can delete own institution invites" ON public.institution_invites;
CREATE POLICY "Principals and super admins can delete own institution invites"
  ON public.institution_invites
  FOR DELETE
  TO authenticated
  USING (
    institution_id = public.get_user_institution_id()
    AND public.get_user_role() IN ('super_admin', 'principal')
  );
