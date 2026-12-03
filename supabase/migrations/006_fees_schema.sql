-- 006_fees_schema.sql
-- Universal Multi-Tenant College ERP (UniERP) - Fee Structures, Invoices & Payments

-- ============================================================================
-- 1. Fee Management Tables
-- ============================================================================

CREATE TABLE IF NOT EXISTS public.fee_structures (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  institution_id uuid NOT NULL REFERENCES public.institutions(id) ON DELETE CASCADE,
  academic_year_id uuid NOT NULL REFERENCES public.academic_years(id) ON DELETE CASCADE,
  program_id uuid NOT NULL REFERENCES public.programs(id) ON DELETE CASCADE,
  semester integer NOT NULL CHECK (semester > 0),
  name text NOT NULL,
  amount numeric(12,2) NOT NULL CHECK (amount > 0),
  due_date date NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT fee_structures_unique_head_key UNIQUE (
    institution_id,
    academic_year_id,
    program_id,
    semester,
    name
  )
);

CREATE TABLE IF NOT EXISTS public.fee_invoices (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  institution_id uuid NOT NULL REFERENCES public.institutions(id) ON DELETE CASCADE,
  student_id uuid NOT NULL REFERENCES public.students(id) ON DELETE CASCADE,
  fee_structure_id uuid NOT NULL REFERENCES public.fee_structures(id) ON DELETE RESTRICT,
  invoice_number text NOT NULL,
  amount_due numeric(12,2) NOT NULL CHECK (amount_due >= 0),
  discount_amount numeric(12,2) NOT NULL DEFAULT 0 CHECK (discount_amount >= 0),
  amount_paid numeric(12,2) NOT NULL DEFAULT 0 CHECK (amount_paid >= 0),
  due_date date NOT NULL,
  status text NOT NULL DEFAULT 'pending' CHECK (
    status IN ('pending', 'partial', 'paid', 'overdue', 'waived')
  ),
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT fee_invoices_institution_number_key UNIQUE (institution_id, invoice_number),
  CONSTRAINT fee_invoices_institution_student_structure_key UNIQUE (
    institution_id,
    student_id,
    fee_structure_id
  )
);

CREATE TABLE IF NOT EXISTS public.fee_payments (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  institution_id uuid NOT NULL REFERENCES public.institutions(id) ON DELETE CASCADE,
  invoice_id uuid NOT NULL REFERENCES public.fee_invoices(id) ON DELETE CASCADE,
  student_id uuid NOT NULL REFERENCES public.students(id) ON DELETE CASCADE,
  receipt_number text NOT NULL,
  amount numeric(12,2) NOT NULL CHECK (amount > 0),
  payment_date date NOT NULL DEFAULT CURRENT_DATE,
  payment_method text NOT NULL CHECK (
    payment_method IN ('cash', 'upi', 'bank_transfer', 'card', 'cheque')
  ),
  reference_number text,
  remarks text,
  recorded_by uuid NOT NULL REFERENCES public.profiles(id) ON DELETE RESTRICT,
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT fee_payments_institution_receipt_key UNIQUE (institution_id, receipt_number)
);

-- ============================================================================
-- 2. Multi-Tenant Indexes
-- ============================================================================

CREATE INDEX IF NOT EXISTS idx_fee_structures_institution_program_year
  ON public.fee_structures (institution_id, academic_year_id, program_id, semester);

CREATE INDEX IF NOT EXISTS idx_fee_invoices_institution_student
  ON public.fee_invoices (institution_id, student_id);

CREATE INDEX IF NOT EXISTS idx_fee_invoices_institution_status_due
  ON public.fee_invoices (institution_id, status, due_date);

CREATE INDEX IF NOT EXISTS idx_fee_payments_institution_date
  ON public.fee_payments (institution_id, payment_date DESC);

CREATE INDEX IF NOT EXISTS idx_fee_payments_institution_invoice
  ON public.fee_payments (institution_id, invoice_id);

-- ============================================================================
-- 3. Atomic RPC Functions
-- ============================================================================

CREATE OR REPLACE FUNCTION public.generate_batch_invoices(
  p_batch_id uuid,
  p_fee_structure_id uuid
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
  v_batch record;
  v_structure record;
  v_student record;
  v_invoice_number text;
  v_created_count integer := 0;
  v_skipped_count integer := 0;
  v_date_prefix text;
BEGIN
  v_user_id := auth.uid();
  v_institution_id := public.get_user_institution_id();
  v_role := public.get_user_role();

  IF v_user_id IS NULL OR v_institution_id IS NULL THEN
    RAISE EXCEPTION 'Authentication required';
  END IF;

  IF v_role NOT IN ('super_admin', 'principal', 'accountant') THEN
    RAISE EXCEPTION 'Unauthorized: only super_admin, principal, or accountant can generate invoices';
  END IF;

  SELECT id, program_id, academic_year_id, semester
  INTO v_batch
  FROM public.batches
  WHERE id = p_batch_id
    AND institution_id = v_institution_id;

  IF v_batch.id IS NULL THEN
    RAISE EXCEPTION 'Batch not found for your institution';
  END IF;

  SELECT id, program_id, academic_year_id, semester, name, amount, due_date
  INTO v_structure
  FROM public.fee_structures
  WHERE id = p_fee_structure_id
    AND institution_id = v_institution_id;

  IF v_structure.id IS NULL THEN
    RAISE EXCEPTION 'Fee structure not found for your institution';
  END IF;

  IF v_batch.program_id <> v_structure.program_id
    OR v_batch.academic_year_id <> v_structure.academic_year_id
    OR v_batch.semester <> v_structure.semester THEN
    RAISE EXCEPTION 'Fee structure does not match the batch academic year, program, and semester';
  END IF;

  v_date_prefix := to_char(CURRENT_DATE, 'YYYYMMDD');

  FOR v_student IN
    SELECT id
    FROM public.students
    WHERE institution_id = v_institution_id
      AND batch_id = p_batch_id
      AND status = 'active'
    ORDER BY roll_number
  LOOP
    IF EXISTS (
      SELECT 1
      FROM public.fee_invoices
      WHERE institution_id = v_institution_id
        AND student_id = v_student.id
        AND fee_structure_id = p_fee_structure_id
    ) THEN
      v_skipped_count := v_skipped_count + 1;
      CONTINUE;
    END IF;

    LOOP
      v_invoice_number :=
        'INV-' || v_date_prefix || '-' || upper(substr(replace(gen_random_uuid()::text, '-', ''), 1, 6));
      EXIT WHEN NOT EXISTS (
        SELECT 1
        FROM public.fee_invoices
        WHERE institution_id = v_institution_id
          AND invoice_number = v_invoice_number
      );
    END LOOP;

    INSERT INTO public.fee_invoices (
      institution_id,
      student_id,
      fee_structure_id,
      invoice_number,
      amount_due,
      discount_amount,
      amount_paid,
      due_date,
      status
    )
    VALUES (
      v_institution_id,
      v_student.id,
      p_fee_structure_id,
      v_invoice_number,
      v_structure.amount,
      0,
      0,
      v_structure.due_date,
      'pending'
    );

    v_created_count := v_created_count + 1;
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
    'FEE_INVOICES_GENERATED',
    'fee_structure',
    p_fee_structure_id,
    jsonb_build_object(
      'batch_id', p_batch_id,
      'fee_structure_id', p_fee_structure_id,
      'fee_structure_name', v_structure.name,
      'created_count', v_created_count,
      'skipped_count', v_skipped_count
    )
  );

  RETURN jsonb_build_object(
    'created_count', v_created_count,
    'skipped_count', v_skipped_count
  );
END;
$$;

CREATE OR REPLACE FUNCTION public.record_fee_payment(
  p_invoice_id uuid,
  p_amount numeric,
  p_payment_date date,
  p_payment_method text,
  p_reference_number text,
  p_remarks text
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
  v_invoice public.fee_invoices;
  v_remaining numeric(12,2);
  v_new_amount_paid numeric(12,2);
  v_new_remaining numeric(12,2);
  v_new_status text;
  v_receipt_number text;
  v_payment_id uuid;
  v_payment_date date;
  v_reference text;
  v_remarks text;
BEGIN
  v_user_id := auth.uid();
  v_institution_id := public.get_user_institution_id();
  v_role := public.get_user_role();

  IF v_user_id IS NULL OR v_institution_id IS NULL THEN
    RAISE EXCEPTION 'Authentication required';
  END IF;

  IF v_role NOT IN ('super_admin', 'principal', 'accountant') THEN
    RAISE EXCEPTION 'Unauthorized: only super_admin, principal, or accountant can record payments';
  END IF;

  IF p_payment_method NOT IN ('cash', 'upi', 'bank_transfer', 'card', 'cheque') THEN
    RAISE EXCEPTION 'Invalid payment method: %', coalesce(p_payment_method, 'null');
  END IF;

  SELECT *
  INTO v_invoice
  FROM public.fee_invoices
  WHERE id = p_invoice_id
    AND institution_id = v_institution_id
  FOR UPDATE;

  IF v_invoice.id IS NULL THEN
    RAISE EXCEPTION 'Invoice not found for your institution';
  END IF;

  IF v_invoice.status = 'waived' THEN
    RAISE EXCEPTION 'Cannot record payment for a waived invoice';
  END IF;

  v_remaining := greatest(
    v_invoice.amount_due - v_invoice.discount_amount - v_invoice.amount_paid,
    0
  );

  IF p_amount IS NULL OR p_amount <= 0 THEN
    RAISE EXCEPTION 'Payment amount must be greater than zero';
  END IF;

  IF p_amount > v_remaining THEN
    RAISE EXCEPTION 'Payment amount (%) exceeds remaining balance (%)', p_amount, v_remaining;
  END IF;

  v_payment_date := coalesce(p_payment_date, CURRENT_DATE);
  v_reference := nullif(trim(coalesce(p_reference_number, '')), '');
  v_remarks := nullif(trim(coalesce(p_remarks, '')), '');
  v_new_amount_paid := round(v_invoice.amount_paid + p_amount, 2);
  v_new_remaining := greatest(
    round(v_invoice.amount_due - v_invoice.discount_amount - v_new_amount_paid, 2),
    0
  );
  v_new_status := CASE WHEN v_new_remaining = 0 THEN 'paid' ELSE 'partial' END;

  LOOP
    v_receipt_number :=
      'RCP-' || to_char(v_payment_date, 'YYYYMMDD') || '-' || upper(substr(replace(gen_random_uuid()::text, '-', ''), 1, 6));
    EXIT WHEN NOT EXISTS (
      SELECT 1
      FROM public.fee_payments
      WHERE institution_id = v_institution_id
        AND receipt_number = v_receipt_number
    );
  END LOOP;

  INSERT INTO public.fee_payments (
    institution_id,
    invoice_id,
    student_id,
    receipt_number,
    amount,
    payment_date,
    payment_method,
    reference_number,
    remarks,
    recorded_by
  )
  VALUES (
    v_institution_id,
    v_invoice.id,
    v_invoice.student_id,
    v_receipt_number,
    round(p_amount, 2),
    v_payment_date,
    p_payment_method,
    v_reference,
    v_remarks,
    v_user_id
  )
  RETURNING id INTO v_payment_id;

  UPDATE public.fee_invoices
  SET amount_paid = v_new_amount_paid,
      status = v_new_status
  WHERE id = v_invoice.id;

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
    'FEE_PAYMENT_RECORDED',
    'fee_payment',
    v_payment_id,
    jsonb_build_object(
      'payment_id', v_payment_id,
      'invoice_id', v_invoice.id,
      'invoice_number', v_invoice.invoice_number,
      'student_id', v_invoice.student_id,
      'receipt_number', v_receipt_number,
      'amount', round(p_amount, 2),
      'payment_method', p_payment_method,
      'payment_date', v_payment_date,
      'new_status', v_new_status,
      'remaining_balance', v_new_remaining
    )
  );

  RETURN jsonb_build_object(
    'payment_id', v_payment_id,
    'receipt_number', v_receipt_number,
    'new_status', v_new_status,
    'remaining_balance', v_new_remaining
  );
END;
$$;

REVOKE ALL ON FUNCTION public.generate_batch_invoices(uuid, uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.generate_batch_invoices(uuid, uuid) TO authenticated;

REVOKE ALL ON FUNCTION public.record_fee_payment(uuid, numeric, date, text, text, text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.record_fee_payment(uuid, numeric, date, text, text, text) TO authenticated;

-- ============================================================================
-- 4. Enable Row-Level Security (RLS)
-- ============================================================================

ALTER TABLE public.fee_structures ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.fee_invoices ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.fee_payments ENABLE ROW LEVEL SECURITY;

-- ============================================================================
-- 5. RLS Policies
-- ============================================================================

-- ---- fee_structures ----
DROP POLICY IF EXISTS "Authenticated users can view own institution fee structures" ON public.fee_structures;
CREATE POLICY "Authenticated users can view own institution fee structures"
  ON public.fee_structures
  FOR SELECT
  TO authenticated
  USING (institution_id = public.get_user_institution_id());

DROP POLICY IF EXISTS "Fee admins can insert fee structures in their institution" ON public.fee_structures;
CREATE POLICY "Fee admins can insert fee structures in their institution"
  ON public.fee_structures
  FOR INSERT
  TO authenticated
  WITH CHECK (
    institution_id = public.get_user_institution_id()
    AND public.get_user_role() IN ('super_admin', 'principal', 'accountant')
  );

DROP POLICY IF EXISTS "Fee admins can update fee structures in their institution" ON public.fee_structures;
CREATE POLICY "Fee admins can update fee structures in their institution"
  ON public.fee_structures
  FOR UPDATE
  TO authenticated
  USING (
    institution_id = public.get_user_institution_id()
    AND public.get_user_role() IN ('super_admin', 'principal', 'accountant')
  )
  WITH CHECK (
    institution_id = public.get_user_institution_id()
    AND public.get_user_role() IN ('super_admin', 'principal', 'accountant')
  );

DROP POLICY IF EXISTS "Fee admins can delete fee structures in their institution" ON public.fee_structures;
CREATE POLICY "Fee admins can delete fee structures in their institution"
  ON public.fee_structures
  FOR DELETE
  TO authenticated
  USING (
    institution_id = public.get_user_institution_id()
    AND public.get_user_role() IN ('super_admin', 'principal', 'accountant')
  );

-- ---- fee_invoices ----
DROP POLICY IF EXISTS "Fee admins and owning students can view fee invoices" ON public.fee_invoices;
CREATE POLICY "Fee admins and owning students can view fee invoices"
  ON public.fee_invoices
  FOR SELECT
  TO authenticated
  USING (
    institution_id = public.get_user_institution_id()
    AND (
      public.get_user_role() IN ('super_admin', 'principal', 'accountant')
      OR student_id IN (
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
    )
  );

DROP POLICY IF EXISTS "Fee admins can insert fee invoices in their institution" ON public.fee_invoices;
CREATE POLICY "Fee admins can insert fee invoices in their institution"
  ON public.fee_invoices
  FOR INSERT
  TO authenticated
  WITH CHECK (
    institution_id = public.get_user_institution_id()
    AND public.get_user_role() IN ('super_admin', 'principal', 'accountant')
  );

DROP POLICY IF EXISTS "Fee admins can update fee invoices in their institution" ON public.fee_invoices;
CREATE POLICY "Fee admins can update fee invoices in their institution"
  ON public.fee_invoices
  FOR UPDATE
  TO authenticated
  USING (
    institution_id = public.get_user_institution_id()
    AND public.get_user_role() IN ('super_admin', 'principal', 'accountant')
  )
  WITH CHECK (
    institution_id = public.get_user_institution_id()
    AND public.get_user_role() IN ('super_admin', 'principal', 'accountant')
  );

DROP POLICY IF EXISTS "Fee admins can delete fee invoices in their institution" ON public.fee_invoices;
CREATE POLICY "Fee admins can delete fee invoices in their institution"
  ON public.fee_invoices
  FOR DELETE
  TO authenticated
  USING (
    institution_id = public.get_user_institution_id()
    AND public.get_user_role() IN ('super_admin', 'principal', 'accountant')
  );

-- ---- fee_payments ----
DROP POLICY IF EXISTS "Fee admins and owning students can view fee payments" ON public.fee_payments;
CREATE POLICY "Fee admins and owning students can view fee payments"
  ON public.fee_payments
  FOR SELECT
  TO authenticated
  USING (
    institution_id = public.get_user_institution_id()
    AND (
      public.get_user_role() IN ('super_admin', 'principal', 'accountant')
      OR student_id IN (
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
    )
  );

DROP POLICY IF EXISTS "Fee admins can insert fee payments in their institution" ON public.fee_payments;
CREATE POLICY "Fee admins can insert fee payments in their institution"
  ON public.fee_payments
  FOR INSERT
  TO authenticated
  WITH CHECK (
    institution_id = public.get_user_institution_id()
    AND public.get_user_role() IN ('super_admin', 'principal', 'accountant')
  );

DROP POLICY IF EXISTS "Fee admins can update fee payments in their institution" ON public.fee_payments;
CREATE POLICY "Fee admins can update fee payments in their institution"
  ON public.fee_payments
  FOR UPDATE
  TO authenticated
  USING (
    institution_id = public.get_user_institution_id()
    AND public.get_user_role() IN ('super_admin', 'principal', 'accountant')
  )
  WITH CHECK (
    institution_id = public.get_user_institution_id()
    AND public.get_user_role() IN ('super_admin', 'principal', 'accountant')
  );

DROP POLICY IF EXISTS "Fee admins can delete fee payments in their institution" ON public.fee_payments;
CREATE POLICY "Fee admins can delete fee payments in their institution"
  ON public.fee_payments
  FOR DELETE
  TO authenticated
  USING (
    institution_id = public.get_user_institution_id()
    AND public.get_user_role() IN ('super_admin', 'principal', 'accountant')
  );
