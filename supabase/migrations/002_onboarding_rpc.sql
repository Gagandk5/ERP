-- 002_onboarding_rpc.sql
-- Universal Multi-Tenant College ERP (UniERP) - Principal & Institution Onboarding RPC

CREATE OR REPLACE FUNCTION public.onboard_institution(
  p_institution_name text,
  p_institution_code text,
  p_affiliation text,
  p_full_name text,
  p_phone text
)
RETURNS uuid
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_user_id uuid;
  v_email text;
  v_institution_id uuid;
  v_name text;
  v_code text;
  v_affiliation text;
  v_full_name text;
  v_phone text;
BEGIN
  v_user_id := auth.uid();

  IF v_user_id IS NULL THEN
    RAISE EXCEPTION 'Authentication required to onboard an institution';
  END IF;

  IF EXISTS (
    SELECT 1
    FROM public.profiles
    WHERE id = v_user_id
  ) THEN
    RAISE EXCEPTION 'User already belongs to an institution';
  END IF;

  v_name := trim(coalesce(p_institution_name, ''));
  v_code := upper(trim(coalesce(p_institution_code, '')));
  v_affiliation := nullif(trim(coalesce(p_affiliation, '')), '');
  v_full_name := trim(coalesce(p_full_name, ''));
  v_phone := nullif(trim(coalesce(p_phone, '')), '');

  IF char_length(v_name) < 2 THEN
    RAISE EXCEPTION 'Institution name must be at least 2 characters';
  END IF;

  IF char_length(v_code) < 2 THEN
    RAISE EXCEPTION 'Institution code must be at least 2 characters';
  END IF;

  IF char_length(v_full_name) < 2 THEN
    RAISE EXCEPTION 'Principal full name must be at least 2 characters';
  END IF;

  SELECT email
  INTO v_email
  FROM auth.users
  WHERE id = v_user_id;

  IF v_email IS NULL THEN
    RAISE EXCEPTION 'Authenticated user email could not be resolved';
  END IF;

  INSERT INTO public.institutions (
    name,
    code,
    affiliation_university,
    settings
  )
  VALUES (
    v_name,
    v_code,
    v_affiliation,
    '{"min_attendance_percentage": 75}'::jsonb
  )
  RETURNING id INTO v_institution_id;

  INSERT INTO public.profiles (
    id,
    institution_id,
    full_name,
    email,
    phone,
    role,
    is_active
  )
  VALUES (
    v_user_id,
    v_institution_id,
    v_full_name,
    v_email,
    v_phone,
    'principal',
    true
  );

  INSERT INTO public.audit_logs (
    institution_id,
    user_id,
    action,
    entity_type,
    entity_id,
    new_data
  )
  VALUES (
    v_institution_id,
    v_user_id,
    'INSTITUTION_CREATED',
    'institution',
    v_institution_id,
    jsonb_build_object(
      'id', v_institution_id,
      'name', v_name,
      'code', v_code,
      'affiliation_university', v_affiliation,
      'principal_id', v_user_id,
      'principal_name', v_full_name,
      'principal_email', v_email
    )
  );

  RETURN v_institution_id;
END;
$$;

REVOKE ALL ON FUNCTION public.onboard_institution(text, text, text, text, text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.onboard_institution(text, text, text, text, text) TO authenticated;
