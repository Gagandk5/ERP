-- 003_academics_schema.sql
-- Universal Multi-Tenant College ERP (UniERP) - Academic Structure & Strict RLS

-- ============================================================================
-- 1. Academic Structure Tables
-- ============================================================================

CREATE TABLE IF NOT EXISTS public.academic_years (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  institution_id uuid NOT NULL REFERENCES public.institutions(id) ON DELETE CASCADE,
  name text NOT NULL,
  start_date date NOT NULL,
  end_date date NOT NULL,
  is_current boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT academic_years_institution_name_key UNIQUE (institution_id, name),
  CONSTRAINT academic_years_date_range_check CHECK (end_date >= start_date)
);

CREATE TABLE IF NOT EXISTS public.departments (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  institution_id uuid NOT NULL REFERENCES public.institutions(id) ON DELETE CASCADE,
  name text NOT NULL,
  code text NOT NULL,
  hod_id uuid REFERENCES public.profiles(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT departments_institution_code_key UNIQUE (institution_id, code)
);

CREATE TABLE IF NOT EXISTS public.programs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  institution_id uuid NOT NULL REFERENCES public.institutions(id) ON DELETE CASCADE,
  department_id uuid NOT NULL REFERENCES public.departments(id) ON DELETE CASCADE,
  name text NOT NULL,
  code text NOT NULL,
  duration_years integer NOT NULL,
  total_semesters integer NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT programs_institution_code_key UNIQUE (institution_id, code),
  CONSTRAINT programs_duration_check CHECK (duration_years > 0 AND total_semesters > 0)
);

CREATE TABLE IF NOT EXISTS public.batches (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  institution_id uuid NOT NULL REFERENCES public.institutions(id) ON DELETE CASCADE,
  program_id uuid NOT NULL REFERENCES public.programs(id) ON DELETE CASCADE,
  academic_year_id uuid NOT NULL REFERENCES public.academic_years(id) ON DELETE CASCADE,
  semester integer NOT NULL,
  section text NOT NULL,
  name text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT batches_semester_check CHECK (semester > 0),
  CONSTRAINT batches_unique_section_key UNIQUE (institution_id, program_id, academic_year_id, semester, section)
);

-- ============================================================================
-- 2. Indexes & Single Current Academic Year Enforcement
-- ============================================================================

CREATE UNIQUE INDEX IF NOT EXISTS idx_academic_years_single_current
  ON public.academic_years (institution_id)
  WHERE is_current = true;

CREATE INDEX IF NOT EXISTS idx_academic_years_institution_id
  ON public.academic_years (institution_id, start_date DESC);

CREATE INDEX IF NOT EXISTS idx_departments_institution_id
  ON public.departments (institution_id);

CREATE INDEX IF NOT EXISTS idx_programs_institution_department
  ON public.programs (institution_id, department_id);

CREATE INDEX IF NOT EXISTS idx_batches_institution_program_year
  ON public.batches (institution_id, program_id, academic_year_id);

-- ============================================================================
-- 3. Atomic Helper to Switch Active Academic Year
-- ============================================================================

CREATE OR REPLACE FUNCTION public.set_current_academic_year(p_academic_year_id uuid)
RETURNS public.academic_years
LANGUAGE plpgsql
SECURITY INVOKER
SET search_path = public
AS $$
DECLARE
  v_institution_id uuid;
  v_role public.user_role;
  v_updated public.academic_years;
BEGIN
  v_institution_id := public.get_user_institution_id();
  v_role := public.get_user_role();

  IF v_institution_id IS NULL OR v_role NOT IN ('super_admin', 'principal') THEN
    RAISE EXCEPTION 'Unauthorized: only super_admin or principal can set the current academic year';
  END IF;

  -- Ensure target academic year belongs to the caller's institution
  IF NOT EXISTS (
    SELECT 1
    FROM public.academic_years
    WHERE id = p_academic_year_id
      AND institution_id = v_institution_id
  ) THEN
    RAISE EXCEPTION 'Academic year not found for your institution';
  END IF;

  UPDATE public.academic_years
  SET is_current = false
  WHERE institution_id = v_institution_id
    AND is_current = true
    AND id <> p_academic_year_id;

  UPDATE public.academic_years
  SET is_current = true
  WHERE id = p_academic_year_id
    AND institution_id = v_institution_id
  RETURNING * INTO v_updated;

  RETURN v_updated;
END;
$$;

REVOKE ALL ON FUNCTION public.set_current_academic_year(uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.set_current_academic_year(uuid) TO authenticated;

-- ============================================================================
-- 4. Enable Row-Level Security (RLS)
-- ============================================================================

ALTER TABLE public.academic_years ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.departments ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.programs ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.batches ENABLE ROW LEVEL SECURITY;

-- ============================================================================
-- 5. RLS Policies
-- ============================================================================

-- ---- academic_years ----
DROP POLICY IF EXISTS "Authenticated users can view own institution academic years" ON public.academic_years;
CREATE POLICY "Authenticated users can view own institution academic years"
  ON public.academic_years
  FOR SELECT
  TO authenticated
  USING (institution_id = public.get_user_institution_id());

DROP POLICY IF EXISTS "Principals and super admins can insert academic years" ON public.academic_years;
CREATE POLICY "Principals and super admins can insert academic years"
  ON public.academic_years
  FOR INSERT
  TO authenticated
  WITH CHECK (
    institution_id = public.get_user_institution_id()
    AND public.get_user_role() IN ('super_admin', 'principal')
  );

DROP POLICY IF EXISTS "Principals and super admins can update academic years" ON public.academic_years;
CREATE POLICY "Principals and super admins can update academic years"
  ON public.academic_years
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

DROP POLICY IF EXISTS "Principals and super admins can delete academic years" ON public.academic_years;
CREATE POLICY "Principals and super admins can delete academic years"
  ON public.academic_years
  FOR DELETE
  TO authenticated
  USING (
    institution_id = public.get_user_institution_id()
    AND public.get_user_role() IN ('super_admin', 'principal')
  );

-- ---- departments ----
DROP POLICY IF EXISTS "Authenticated users can view own institution departments" ON public.departments;
CREATE POLICY "Authenticated users can view own institution departments"
  ON public.departments
  FOR SELECT
  TO authenticated
  USING (institution_id = public.get_user_institution_id());

DROP POLICY IF EXISTS "Principals and super admins can insert departments" ON public.departments;
CREATE POLICY "Principals and super admins can insert departments"
  ON public.departments
  FOR INSERT
  TO authenticated
  WITH CHECK (
    institution_id = public.get_user_institution_id()
    AND public.get_user_role() IN ('super_admin', 'principal')
  );

DROP POLICY IF EXISTS "Principals and super admins can update departments" ON public.departments;
CREATE POLICY "Principals and super admins can update departments"
  ON public.departments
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

DROP POLICY IF EXISTS "Principals and super admins can delete departments" ON public.departments;
CREATE POLICY "Principals and super admins can delete departments"
  ON public.departments
  FOR DELETE
  TO authenticated
  USING (
    institution_id = public.get_user_institution_id()
    AND public.get_user_role() IN ('super_admin', 'principal')
  );

-- ---- programs ----
DROP POLICY IF EXISTS "Authenticated users can view own institution programs" ON public.programs;
CREATE POLICY "Authenticated users can view own institution programs"
  ON public.programs
  FOR SELECT
  TO authenticated
  USING (institution_id = public.get_user_institution_id());

DROP POLICY IF EXISTS "Principals and super admins can insert programs" ON public.programs;
CREATE POLICY "Principals and super admins can insert programs"
  ON public.programs
  FOR INSERT
  TO authenticated
  WITH CHECK (
    institution_id = public.get_user_institution_id()
    AND public.get_user_role() IN ('super_admin', 'principal')
  );

DROP POLICY IF EXISTS "Principals and super admins can update programs" ON public.programs;
CREATE POLICY "Principals and super admins can update programs"
  ON public.programs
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

DROP POLICY IF EXISTS "Principals and super admins can delete programs" ON public.programs;
CREATE POLICY "Principals and super admins can delete programs"
  ON public.programs
  FOR DELETE
  TO authenticated
  USING (
    institution_id = public.get_user_institution_id()
    AND public.get_user_role() IN ('super_admin', 'principal')
  );

-- ---- batches ----
DROP POLICY IF EXISTS "Authenticated users can view own institution batches" ON public.batches;
CREATE POLICY "Authenticated users can view own institution batches"
  ON public.batches
  FOR SELECT
  TO authenticated
  USING (institution_id = public.get_user_institution_id());

DROP POLICY IF EXISTS "Principals and super admins can insert batches" ON public.batches;
CREATE POLICY "Principals and super admins can insert batches"
  ON public.batches
  FOR INSERT
  TO authenticated
  WITH CHECK (
    institution_id = public.get_user_institution_id()
    AND public.get_user_role() IN ('super_admin', 'principal')
  );

DROP POLICY IF EXISTS "Principals and super admins can update batches" ON public.batches;
CREATE POLICY "Principals and super admins can update batches"
  ON public.batches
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

DROP POLICY IF EXISTS "Principals and super admins can delete batches" ON public.batches;
CREATE POLICY "Principals and super admins can delete batches"
  ON public.batches
  FOR DELETE
  TO authenticated
  USING (
    institution_id = public.get_user_institution_id()
    AND public.get_user_role() IN ('super_admin', 'principal')
  );
