-- 007_exams_schema.sql
-- Universal Multi-Tenant College ERP (UniERP) - Exams, Marks Entry & Result Publishing

-- ============================================================================
-- 1. Exams & Marks Tables
-- ============================================================================

CREATE TABLE IF NOT EXISTS public.exams (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  institution_id uuid NOT NULL REFERENCES public.institutions(id) ON DELETE CASCADE,
  academic_year_id uuid NOT NULL REFERENCES public.academic_years(id) ON DELETE CASCADE,
  program_id uuid NOT NULL REFERENCES public.programs(id) ON DELETE CASCADE,
  semester integer NOT NULL CHECK (semester > 0),
  name text NOT NULL,
  exam_type text NOT NULL CHECK (exam_type IN ('internal', 'midterm', 'practical', 'final')),
  max_marks numeric(6,2) NOT NULL CHECK (max_marks > 0),
  passing_marks numeric(6,2) NOT NULL CHECK (passing_marks >= 0 AND passing_marks <= max_marks),
  exam_date date,
  status text NOT NULL DEFAULT 'draft' CHECK (status IN ('draft', 'published')),
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT exams_unique_name_key UNIQUE (
    institution_id,
    academic_year_id,
    program_id,
    semester,
    name
  )
);

CREATE TABLE IF NOT EXISTS public.exam_marks (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  institution_id uuid NOT NULL REFERENCES public.institutions(id) ON DELETE CASCADE,
  exam_id uuid NOT NULL REFERENCES public.exams(id) ON DELETE CASCADE,
  subject_id uuid NOT NULL REFERENCES public.subjects(id) ON DELETE CASCADE,
  student_id uuid NOT NULL REFERENCES public.students(id) ON DELETE CASCADE,
  marks_obtained numeric(6,2) CHECK (marks_obtained IS NULL OR marks_obtained >= 0),
  is_absent boolean NOT NULL DEFAULT false,
  remarks text,
  entered_by uuid NOT NULL REFERENCES public.profiles(id) ON DELETE RESTRICT,
  updated_at timestamptz NOT NULL DEFAULT now(),
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT exam_marks_unique_entry_key UNIQUE (exam_id, subject_id, student_id)
);

-- ============================================================================
-- 2. Multi-Tenant Indexes
-- ============================================================================

CREATE INDEX IF NOT EXISTS idx_exams_institution_year_program_sem
  ON public.exams (institution_id, academic_year_id, program_id, semester);

CREATE INDEX IF NOT EXISTS idx_exams_institution_status
  ON public.exams (institution_id, status);

CREATE INDEX IF NOT EXISTS idx_exam_marks_institution_exam_subject
  ON public.exam_marks (institution_id, exam_id, subject_id);

CREATE INDEX IF NOT EXISTS idx_exam_marks_institution_student
  ON public.exam_marks (institution_id, student_id);

-- ============================================================================
-- 3. Atomic RPC to Save Exam Marks
-- ============================================================================

CREATE OR REPLACE FUNCTION public.save_exam_marks(
  p_exam_id uuid,
  p_subject_id uuid,
  p_batch_id uuid,
  p_entries jsonb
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
  v_exam public.exams;
  v_subject record;
  v_batch record;
  v_entry jsonb;
  v_student_id uuid;
  v_is_absent boolean;
  v_marks numeric(6,2);
  v_remarks text;
  v_saved_count integer := 0;
BEGIN
  v_user_id := auth.uid();
  v_institution_id := public.get_user_institution_id();
  v_role := public.get_user_role();

  IF v_user_id IS NULL OR v_institution_id IS NULL THEN
    RAISE EXCEPTION 'Authentication required';
  END IF;

  IF v_role NOT IN ('super_admin', 'principal', 'hod', 'faculty') THEN
    RAISE EXCEPTION 'Unauthorized: role cannot enter exam marks';
  END IF;

  IF p_entries IS NULL OR jsonb_typeof(p_entries) <> 'array' OR jsonb_array_length(p_entries) = 0 THEN
    RAISE EXCEPTION 'At least one student marks entry is required';
  END IF;

  SELECT *
  INTO v_exam
  FROM public.exams
  WHERE id = p_exam_id
    AND institution_id = v_institution_id;

  IF v_exam.id IS NULL THEN
    RAISE EXCEPTION 'Exam not found for your institution';
  END IF;

  SELECT id, program_id, semester
  INTO v_subject
  FROM public.subjects
  WHERE id = p_subject_id
    AND institution_id = v_institution_id;

  IF v_subject.id IS NULL THEN
    RAISE EXCEPTION 'Subject not found for your institution';
  END IF;

  SELECT id, program_id, academic_year_id, semester
  INTO v_batch
  FROM public.batches
  WHERE id = p_batch_id
    AND institution_id = v_institution_id;

  IF v_batch.id IS NULL THEN
    RAISE EXCEPTION 'Batch not found for your institution';
  END IF;

  IF v_batch.program_id <> v_exam.program_id
    OR v_batch.semester <> v_exam.semester
    OR v_batch.academic_year_id <> v_exam.academic_year_id THEN
    RAISE EXCEPTION 'Batch does not match the exam academic year, program, and semester';
  END IF;

  IF v_subject.program_id <> v_exam.program_id
    OR v_subject.semester <> v_exam.semester THEN
    RAISE EXCEPTION 'Subject does not match the exam program and semester';
  END IF;

  FOR v_entry IN SELECT * FROM jsonb_array_elements(p_entries)
  LOOP
    v_student_id := (v_entry ->> 'student_id')::uuid;
    v_is_absent := coalesce((v_entry ->> 'is_absent')::boolean, false);
    v_remarks := nullif(trim(coalesce(v_entry ->> 'remarks', '')), '');

    IF NOT EXISTS (
      SELECT 1
      FROM public.students
      WHERE id = v_student_id
        AND institution_id = v_institution_id
        AND batch_id = p_batch_id
    ) THEN
      RAISE EXCEPTION 'Student % does not belong to the selected batch', v_student_id;
    END IF;

    IF v_is_absent THEN
      v_marks := NULL;
    ELSE
      IF v_entry ->> 'marks_obtained' IS NULL OR trim(v_entry ->> 'marks_obtained') = '' THEN
        RAISE EXCEPTION 'Marks obtained is required when student % is not absent', v_student_id;
      END IF;

      v_marks := round((v_entry ->> 'marks_obtained')::numeric, 2);

      IF v_marks < 0 OR v_marks > v_exam.max_marks THEN
        RAISE EXCEPTION 'Marks (%) must be between 0 and %', v_marks, v_exam.max_marks;
      END IF;
    END IF;

    INSERT INTO public.exam_marks (
      institution_id,
      exam_id,
      subject_id,
      student_id,
      marks_obtained,
      is_absent,
      remarks,
      entered_by,
      updated_at
    )
    VALUES (
      v_institution_id,
      p_exam_id,
      p_subject_id,
      v_student_id,
      v_marks,
      v_is_absent,
      v_remarks,
      v_user_id,
      now()
    )
    ON CONFLICT (exam_id, subject_id, student_id)
    DO UPDATE SET
      marks_obtained = EXCLUDED.marks_obtained,
      is_absent = EXCLUDED.is_absent,
      remarks = EXCLUDED.remarks,
      entered_by = EXCLUDED.entered_by,
      updated_at = now();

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
    'EXAM_MARKS_SAVED',
    'exam',
    p_exam_id,
    jsonb_build_object(
      'exam_id', p_exam_id,
      'subject_id', p_subject_id,
      'batch_id', p_batch_id,
      'saved_count', v_saved_count
    )
  );

  RETURN jsonb_build_object('saved_count', v_saved_count);
END;
$$;

REVOKE ALL ON FUNCTION public.save_exam_marks(uuid, uuid, uuid, jsonb) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.save_exam_marks(uuid, uuid, uuid, jsonb) TO authenticated;

-- ============================================================================
-- 4. Enable Row-Level Security (RLS)
-- ============================================================================

ALTER TABLE public.exams ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.exam_marks ENABLE ROW LEVEL SECURITY;

-- ============================================================================
-- 5. RLS Policies
-- ============================================================================

-- ---- exams ----
DROP POLICY IF EXISTS "Staff and published-exam students can view exams" ON public.exams;
CREATE POLICY "Staff and published-exam students can view exams"
  ON public.exams
  FOR SELECT
  TO authenticated
  USING (
    institution_id = public.get_user_institution_id()
    AND (
      public.get_user_role() IN ('super_admin', 'principal', 'hod', 'faculty')
      OR (
        public.get_user_role() = 'student'
        AND status = 'published'
      )
    )
  );

DROP POLICY IF EXISTS "Exam admins can insert exams in their institution" ON public.exams;
CREATE POLICY "Exam admins can insert exams in their institution"
  ON public.exams
  FOR INSERT
  TO authenticated
  WITH CHECK (
    institution_id = public.get_user_institution_id()
    AND public.get_user_role() IN ('super_admin', 'principal', 'hod')
  );

DROP POLICY IF EXISTS "Exam admins can update exams in their institution" ON public.exams;
CREATE POLICY "Exam admins can update exams in their institution"
  ON public.exams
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

DROP POLICY IF EXISTS "Exam admins can delete exams in their institution" ON public.exams;
CREATE POLICY "Exam admins can delete exams in their institution"
  ON public.exams
  FOR DELETE
  TO authenticated
  USING (
    institution_id = public.get_user_institution_id()
    AND public.get_user_role() IN ('super_admin', 'principal', 'hod')
  );

-- ---- exam_marks ----
DROP POLICY IF EXISTS "Staff and owning published-exam students can view exam marks" ON public.exam_marks;
CREATE POLICY "Staff and owning published-exam students can view exam marks"
  ON public.exam_marks
  FOR SELECT
  TO authenticated
  USING (
    institution_id = public.get_user_institution_id()
    AND (
      public.get_user_role() IN ('super_admin', 'principal', 'hod', 'faculty')
      OR (
        student_id IN (
          SELECT id
          FROM public.students
          WHERE institution_id = public.get_user_institution_id()
            AND (
              profile_id = auth.uid()
              OR lower(email) = lower((
                SELECT email
                FROM public.profiles
                WHERE id = auth.uid()
              ))
            )
        )
        AND exam_id IN (
          SELECT id
          FROM public.exams
          WHERE institution_id = public.get_user_institution_id()
            AND status = 'published'
        )
      )
    )
  );

DROP POLICY IF EXISTS "Teaching staff and admins can insert exam marks" ON public.exam_marks;
CREATE POLICY "Teaching staff and admins can insert exam marks"
  ON public.exam_marks
  FOR INSERT
  TO authenticated
  WITH CHECK (
    institution_id = public.get_user_institution_id()
    AND public.get_user_role() IN ('super_admin', 'principal', 'hod', 'faculty')
  );

DROP POLICY IF EXISTS "Teaching staff and admins can update exam marks" ON public.exam_marks;
CREATE POLICY "Teaching staff and admins can update exam marks"
  ON public.exam_marks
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

DROP POLICY IF EXISTS "Teaching staff and admins can delete exam marks" ON public.exam_marks;
CREATE POLICY "Teaching staff and admins can delete exam marks"
  ON public.exam_marks
  FOR DELETE
  TO authenticated
  USING (
    institution_id = public.get_user_institution_id()
    AND public.get_user_role() IN ('super_admin', 'principal', 'hod', 'faculty')
  );
