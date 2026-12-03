-- 005_attendance_schema.sql
-- Universal Multi-Tenant College ERP (UniERP) - Subjects & Batch Attendance Tracking

-- ============================================================================
-- 1. Subjects & Attendance Tables
-- ============================================================================

CREATE TABLE IF NOT EXISTS public.subjects (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  institution_id uuid NOT NULL REFERENCES public.institutions(id) ON DELETE CASCADE,
  program_id uuid NOT NULL REFERENCES public.programs(id) ON DELETE CASCADE,
  semester integer NOT NULL CHECK (semester > 0),
  code text NOT NULL,
  name text NOT NULL,
  credits numeric(3,1) NOT NULL DEFAULT 3.0 CHECK (credits > 0),
  faculty_id uuid REFERENCES public.faculty(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT subjects_institution_program_code_key UNIQUE (institution_id, program_id, code)
);

CREATE TABLE IF NOT EXISTS public.attendance_sessions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  institution_id uuid NOT NULL REFERENCES public.institutions(id) ON DELETE CASCADE,
  batch_id uuid NOT NULL REFERENCES public.batches(id) ON DELETE CASCADE,
  subject_id uuid NOT NULL REFERENCES public.subjects(id) ON DELETE CASCADE,
  session_date date NOT NULL,
  period_number integer NOT NULL DEFAULT 1 CHECK (period_number BETWEEN 1 AND 12),
  topic text,
  marked_by uuid NOT NULL REFERENCES public.profiles(id) ON DELETE RESTRICT,
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT attendance_sessions_unique_slot_key UNIQUE (
    institution_id,
    batch_id,
    subject_id,
    session_date,
    period_number
  )
);

CREATE TABLE IF NOT EXISTS public.attendance_records (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  institution_id uuid NOT NULL REFERENCES public.institutions(id) ON DELETE CASCADE,
  session_id uuid NOT NULL REFERENCES public.attendance_sessions(id) ON DELETE CASCADE,
  student_id uuid NOT NULL REFERENCES public.students(id) ON DELETE CASCADE,
  status text NOT NULL CHECK (status IN ('present', 'absent', 'late', 'excused')),
  remarks text,
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT attendance_records_session_student_key UNIQUE (session_id, student_id)
);

-- ============================================================================
-- 2. Multi-Tenant Indexes
-- ============================================================================

CREATE INDEX IF NOT EXISTS idx_subjects_institution_program_semester
  ON public.subjects (institution_id, program_id, semester);

CREATE INDEX IF NOT EXISTS idx_attendance_sessions_institution_batch_date
  ON public.attendance_sessions (institution_id, batch_id, session_date DESC);

CREATE INDEX IF NOT EXISTS idx_attendance_records_institution_student
  ON public.attendance_records (institution_id, student_id);

-- ============================================================================
-- 3. Atomic RPC to Save/Update an Attendance Session & Records
-- ============================================================================

CREATE OR REPLACE FUNCTION public.save_attendance_session(
  p_batch_id uuid,
  p_subject_id uuid,
  p_session_date date,
  p_period_number integer,
  p_topic text,
  p_records jsonb
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY INVOKER
SET search_path = public
AS $$
DECLARE
  v_user_id uuid;
  v_institution_id uuid;
  v_role public.user_role;
  v_batch_program_id uuid;
  v_batch_semester integer;
  v_subject_program_id uuid;
  v_subject_semester integer;
  v_existing_session_id uuid;
  v_session_id uuid;
  v_is_update boolean := false;
  v_record jsonb;
  v_student_id uuid;
  v_status text;
  v_remarks text;
  v_saved_count integer := 0;
  v_topic text;
BEGIN
  v_user_id := auth.uid();
  v_institution_id := public.get_user_institution_id();
  v_role := public.get_user_role();

  IF v_user_id IS NULL OR v_institution_id IS NULL THEN
    RAISE EXCEPTION 'Authentication required';
  END IF;

  IF v_role NOT IN ('super_admin', 'principal', 'hod', 'faculty') THEN
    RAISE EXCEPTION 'Unauthorized: role cannot mark attendance';
  END IF;

  IF p_period_number IS NULL OR p_period_number < 1 OR p_period_number > 12 THEN
    RAISE EXCEPTION 'Period number must be between 1 and 12';
  END IF;

  IF p_records IS NULL OR jsonb_typeof(p_records) <> 'array' OR jsonb_array_length(p_records) = 0 THEN
    RAISE EXCEPTION 'At least one student attendance record is required';
  END IF;

  SELECT program_id, semester
  INTO v_batch_program_id, v_batch_semester
  FROM public.batches
  WHERE id = p_batch_id
    AND institution_id = v_institution_id;

  IF v_batch_program_id IS NULL THEN
    RAISE EXCEPTION 'Batch not found for your institution';
  END IF;

  SELECT program_id, semester
  INTO v_subject_program_id, v_subject_semester
  FROM public.subjects
  WHERE id = p_subject_id
    AND institution_id = v_institution_id;

  IF v_subject_program_id IS NULL THEN
    RAISE EXCEPTION 'Subject not found for your institution';
  END IF;

  IF v_subject_program_id <> v_batch_program_id OR v_subject_semester <> v_batch_semester THEN
    RAISE EXCEPTION 'Selected subject does not match the batch program and semester';
  END IF;

  v_topic := nullif(trim(coalesce(p_topic, '')), '');

  SELECT id
  INTO v_existing_session_id
  FROM public.attendance_sessions
  WHERE institution_id = v_institution_id
    AND batch_id = p_batch_id
    AND subject_id = p_subject_id
    AND session_date = p_session_date
    AND period_number = p_period_number;

  v_is_update := v_existing_session_id IS NOT NULL;

  INSERT INTO public.attendance_sessions (
    institution_id,
    batch_id,
    subject_id,
    session_date,
    period_number,
    topic,
    marked_by
  )
  VALUES (
    v_institution_id,
    p_batch_id,
    p_subject_id,
    p_session_date,
    p_period_number,
    v_topic,
    v_user_id
  )
  ON CONFLICT (institution_id, batch_id, subject_id, session_date, period_number)
  DO UPDATE SET
    topic = EXCLUDED.topic,
    marked_by = EXCLUDED.marked_by
  RETURNING id INTO v_session_id;

  FOR v_record IN SELECT * FROM jsonb_array_elements(p_records)
  LOOP
    v_student_id := (v_record ->> 'student_id')::uuid;
    v_status := v_record ->> 'status';
    v_remarks := nullif(trim(coalesce(v_record ->> 'remarks', '')), '');

    IF v_status NOT IN ('present', 'absent', 'late', 'excused') THEN
      RAISE EXCEPTION 'Invalid attendance status: %', coalesce(v_status, 'null');
    END IF;

    IF NOT EXISTS (
      SELECT 1
      FROM public.students
      WHERE id = v_student_id
        AND institution_id = v_institution_id
        AND batch_id = p_batch_id
    ) THEN
      RAISE EXCEPTION 'Student % does not belong to the selected batch', v_student_id;
    END IF;

    INSERT INTO public.attendance_records (
      institution_id,
      session_id,
      student_id,
      status,
      remarks
    )
    VALUES (
      v_institution_id,
      v_session_id,
      v_student_id,
      v_status,
      v_remarks
    )
    ON CONFLICT (session_id, student_id)
    DO UPDATE SET
      status = EXCLUDED.status,
      remarks = EXCLUDED.remarks;

    v_saved_count := v_saved_count + 1;
  END LOOP;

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
    CASE WHEN v_is_update THEN 'ATTENDANCE_SESSION_UPDATED' ELSE 'ATTENDANCE_SESSION_CREATED' END,
    'attendance_session',
    v_session_id,
    jsonb_build_object(
      'session_id', v_session_id,
      'batch_id', p_batch_id,
      'subject_id', p_subject_id,
      'session_date', p_session_date,
      'period_number', p_period_number,
      'topic', v_topic,
      'record_count', v_saved_count
    )
  );

  RETURN jsonb_build_object(
    'session_id', v_session_id,
    'is_update', v_is_update,
    'record_count', v_saved_count
  );
END;
$$;

REVOKE ALL ON FUNCTION public.save_attendance_session(uuid, uuid, date, integer, text, jsonb) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.save_attendance_session(uuid, uuid, date, integer, text, jsonb) TO authenticated;

-- ============================================================================
-- 4. Enable Row-Level Security (RLS)
-- ============================================================================

ALTER TABLE public.subjects ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.attendance_sessions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.attendance_records ENABLE ROW LEVEL SECURITY;

-- ============================================================================
-- 5. RLS Policies
-- ============================================================================

-- ---- subjects ----
DROP POLICY IF EXISTS "Authenticated users can view own institution subjects" ON public.subjects;
CREATE POLICY "Authenticated users can view own institution subjects"
  ON public.subjects
  FOR SELECT
  TO authenticated
  USING (institution_id = public.get_user_institution_id());

DROP POLICY IF EXISTS "Admins and HODs can insert subjects in their institution" ON public.subjects;
CREATE POLICY "Admins and HODs can insert subjects in their institution"
  ON public.subjects
  FOR INSERT
  TO authenticated
  WITH CHECK (
    institution_id = public.get_user_institution_id()
    AND public.get_user_role() IN ('super_admin', 'principal', 'hod')
  );

DROP POLICY IF EXISTS "Admins and HODs can update subjects in their institution" ON public.subjects;
CREATE POLICY "Admins and HODs can update subjects in their institution"
  ON public.subjects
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

DROP POLICY IF EXISTS "Admins and HODs can delete subjects in their institution" ON public.subjects;
CREATE POLICY "Admins and HODs can delete subjects in their institution"
  ON public.subjects
  FOR DELETE
  TO authenticated
  USING (
    institution_id = public.get_user_institution_id()
    AND public.get_user_role() IN ('super_admin', 'principal', 'hod')
  );

-- ---- attendance_sessions ----
DROP POLICY IF EXISTS "Authenticated users can view own institution attendance sessions" ON public.attendance_sessions;
CREATE POLICY "Authenticated users can view own institution attendance sessions"
  ON public.attendance_sessions
  FOR SELECT
  TO authenticated
  USING (institution_id = public.get_user_institution_id());

DROP POLICY IF EXISTS "Teaching staff and admins can insert attendance sessions" ON public.attendance_sessions;
CREATE POLICY "Teaching staff and admins can insert attendance sessions"
  ON public.attendance_sessions
  FOR INSERT
  TO authenticated
  WITH CHECK (
    institution_id = public.get_user_institution_id()
    AND public.get_user_role() IN ('super_admin', 'principal', 'hod', 'faculty')
  );

DROP POLICY IF EXISTS "Teaching staff and admins can update attendance sessions" ON public.attendance_sessions;
CREATE POLICY "Teaching staff and admins can update attendance sessions"
  ON public.attendance_sessions
  FOR UPDATE
  TO authenticated
  USING (
    institution_id = public.get_user_institution_id()
    AND public.get_user_role() IN ('super_admin', 'principal', 'hod', 'faculty')
  )
  WITH CHECK (
    institution_id = public.get_user_institution_id()
    AND public.get_user_role() IN ('super_admin', 'principal', 'hod', 'faculty')
  );

DROP POLICY IF EXISTS "Teaching staff and admins can delete attendance sessions" ON public.attendance_sessions;
CREATE POLICY "Teaching staff and admins can delete attendance sessions"
  ON public.attendance_sessions
  FOR DELETE
  TO authenticated
  USING (
    institution_id = public.get_user_institution_id()
    AND public.get_user_role() IN ('super_admin', 'principal', 'hod', 'faculty')
  );

-- ---- attendance_records ----
DROP POLICY IF EXISTS "Authenticated users can view own institution attendance records" ON public.attendance_records;
CREATE POLICY "Authenticated users can view own institution attendance records"
  ON public.attendance_records
  FOR SELECT
  TO authenticated
  USING (institution_id = public.get_user_institution_id());

DROP POLICY IF EXISTS "Teaching staff and admins can insert attendance records" ON public.attendance_records;
CREATE POLICY "Teaching staff and admins can insert attendance records"
  ON public.attendance_records
  FOR INSERT
  TO authenticated
  WITH CHECK (
    institution_id = public.get_user_institution_id()
    AND public.get_user_role() IN ('super_admin', 'principal', 'hod', 'faculty')
  );

DROP POLICY IF EXISTS "Teaching staff and admins can update attendance records" ON public.attendance_records;
CREATE POLICY "Teaching staff and admins can update attendance records"
  ON public.attendance_records
  FOR UPDATE
  TO authenticated
  USING (
    institution_id = public.get_user_institution_id()
    AND public.get_user_role() IN ('super_admin', 'principal', 'hod', 'faculty')
  )
  WITH CHECK (
    institution_id = public.get_user_institution_id()
    AND public.get_user_role() IN ('super_admin', 'principal', 'hod', 'faculty')
  );

DROP POLICY IF EXISTS "Teaching staff and admins can delete attendance records" ON public.attendance_records;
CREATE POLICY "Teaching staff and admins can delete attendance records"
  ON public.attendance_records
  FOR DELETE
  TO authenticated
  USING (
    institution_id = public.get_user_institution_id()
    AND public.get_user_role() IN ('super_admin', 'principal', 'hod', 'faculty')
  );
