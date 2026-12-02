"use server";

import { revalidatePath } from "next/cache";
import { isFeeAdminRole } from "@/lib/navigation";
import { createClient } from "@/lib/supabase/server";
import {
  feeIdSchema,
  feeStructureInputSchema,
  generateBatchInvoicesSchema,
  recordFeePaymentSchema,
} from "@/lib/validations/fees";
import type { FeePaymentMethod, Json, Profile } from "@/types";

export interface FeeActionResult<T = undefined> {
  ok: boolean;
  message: string;
  data?: T;
}

type SupabaseServerClient = Awaited<ReturnType<typeof createClient>>;

interface FeeAdminContext {
  supabase: SupabaseServerClient;
  profile: Profile;
}

async function requireFeeAdmin(): Promise<
  { ok: true; ctx: FeeAdminContext } | { ok: false; message: string }
> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return { ok: false, message: "Authentication required." };
  }

  const { data: profile } = await supabase
    .from("profiles")
    .select("*")
    .eq("id", user.id)
    .single();

  if (!profile || !profile.is_active) {
    return { ok: false, message: "Active profile not found." };
  }

  if (!isFeeAdminRole(profile.role)) {
    return {
      ok: false,
      message:
        "Only Super Admins, Principals, and Accountants can manage fees.",
    };
  }

  return { ok: true, ctx: { supabase, profile } };
}

async function recordAuditLog(
  ctx: FeeAdminContext,
  params: {
    action: string;
    entity_type: string;
    entity_id: string | null;
    old_data?: Json | null;
    new_data?: Json | null;
  }
) {
  await ctx.supabase.from("audit_logs").insert({
    institution_id: ctx.profile.institution_id,
    user_id: ctx.profile.id,
    action: params.action,
    entity_type: params.entity_type,
    entity_id: params.entity_id,
    old_data: params.old_data ?? null,
    new_data: params.new_data ?? null,
  });
}

function mapPgError(
  error: { code?: string; message?: string },
  duplicateMessage: string,
  fkMessage = "Referenced academic year, program, or fee record does not exist or is in use."
): string {
  if (error.code === "23505") {
    return duplicateMessage;
  }
  if (error.code === "23503") {
    return fkMessage;
  }
  return error.message || "Operation failed. Please try again.";
}

function revalidateFeePaths() {
  revalidatePath("/dashboard");
  revalidatePath("/dashboard/fees");
}

// ============================================================================
// Fee Structures
// ============================================================================

export async function createFeeStructureAction(input: {
  academic_year_id: string;
  program_id: string;
  semester: number | string;
  name: string;
  amount: number | string;
  due_date: string;
}): Promise<FeeActionResult> {
  const auth = await requireFeeAdmin();
  if (!auth.ok) return { ok: false, message: auth.message };

  const parsed = feeStructureInputSchema.safeParse(input);
  if (!parsed.success) {
    return {
      ok: false,
      message: parsed.error.issues[0]?.message ?? "Invalid fee structure data.",
    };
  }

  const { supabase, profile } = auth.ctx;
  const [{ data: academicYear }, { data: program }] = await Promise.all([
    supabase
      .from("academic_years")
      .select("id")
      .eq("id", parsed.data.academic_year_id)
      .eq("institution_id", profile.institution_id)
      .maybeSingle(),
    supabase
      .from("programs")
      .select("id, code, total_semesters")
      .eq("id", parsed.data.program_id)
      .eq("institution_id", profile.institution_id)
      .maybeSingle(),
  ]);

  if (!academicYear) {
    return { ok: false, message: "Selected academic year not found." };
  }

  if (!program) {
    return { ok: false, message: "Selected program not found." };
  }

  if (parsed.data.semester > program.total_semesters) {
    return {
      ok: false,
      message: `Semester cannot exceed ${program.total_semesters} for ${program.code}.`,
    };
  }

  const { data: inserted, error } = await supabase
    .from("fee_structures")
    .insert({
      institution_id: profile.institution_id,
      academic_year_id: parsed.data.academic_year_id,
      program_id: parsed.data.program_id,
      semester: parsed.data.semester,
      name: parsed.data.name,
      amount: parsed.data.amount,
      due_date: parsed.data.due_date,
    })
    .select("*")
    .single();

  if (error || !inserted) {
    return {
      ok: false,
      message: mapPgError(
        error ?? {},
        "A fee structure with this name already exists for that academic year, program, and semester."
      ),
    };
  }

  await recordAuditLog(auth.ctx, {
    action: "create",
    entity_type: "fee_structure",
    entity_id: inserted.id,
    new_data: inserted as unknown as Json,
  });

  revalidateFeePaths();
  return { ok: true, message: `Fee structure "${inserted.name}" created.` };
}

export async function deleteFeeStructureAction(input: {
  id: string;
}): Promise<FeeActionResult> {
  const auth = await requireFeeAdmin();
  if (!auth.ok) return { ok: false, message: auth.message };

  const parsed = feeIdSchema.safeParse(input);
  if (!parsed.success) {
    return { ok: false, message: "Invalid fee structure ID." };
  }

  const { supabase, profile } = auth.ctx;
  const { data: existing } = await supabase
    .from("fee_structures")
    .select("*")
    .eq("id", parsed.data.id)
    .eq("institution_id", profile.institution_id)
    .single();

  if (!existing) {
    return { ok: false, message: "Fee structure not found." };
  }

  const { error } = await supabase
    .from("fee_structures")
    .delete()
    .eq("id", existing.id)
    .eq("institution_id", profile.institution_id);

  if (error) {
    return {
      ok: false,
      message: mapPgError(
        error,
        "Unable to delete fee structure.",
        "Cannot delete this fee structure because invoices have already been generated for it."
      ),
    };
  }

  await recordAuditLog(auth.ctx, {
    action: "delete",
    entity_type: "fee_structure",
    entity_id: existing.id,
    old_data: existing as unknown as Json,
  });

  revalidateFeePaths();
  return { ok: true, message: `Fee structure "${existing.name}" deleted.` };
}

// ============================================================================
// Atomic Bulk Batch Billing & Fee Payment Recording
// ============================================================================

export async function generateBatchInvoicesAction(input: {
  batch_id: string;
  fee_structure_id: string;
}): Promise<
  FeeActionResult<{ created_count: number; skipped_count: number }>
> {
  const auth = await requireFeeAdmin();
  if (!auth.ok) return { ok: false, message: auth.message };

  const parsed = generateBatchInvoicesSchema.safeParse(input);
  if (!parsed.success) {
    return {
      ok: false,
      message:
        parsed.error.issues[0]?.message ?? "Invalid batch billing selection.",
    };
  }

  const { supabase } = auth.ctx;
  const { data, error } = await supabase.rpc("generate_batch_invoices", {
    p_batch_id: parsed.data.batch_id,
    p_fee_structure_id: parsed.data.fee_structure_id,
  });

  if (error || !data || typeof data !== "object" || Array.isArray(data)) {
    return {
      ok: false,
      message: error?.message ?? "Failed to generate batch invoices.",
    };
  }

  const result = data as { created_count: number; skipped_count: number };
  revalidateFeePaths();

  return {
    ok: true,
    message: `Generated ${result.created_count} invoice(s); skipped ${result.skipped_count} existing invoice(s).`,
    data: result,
  };
}

export async function recordFeePaymentAction(input: {
  invoice_id: string;
  amount: number | string;
  payment_date: string;
  payment_method: FeePaymentMethod;
  reference_number?: string;
  remarks?: string;
}): Promise<
  FeeActionResult<{
    payment_id: string;
    receipt_number: string;
    new_status: string;
    remaining_balance: number;
  }>
> {
  const auth = await requireFeeAdmin();
  if (!auth.ok) return { ok: false, message: auth.message };

  const parsed = recordFeePaymentSchema.safeParse(input);
  if (!parsed.success) {
    return {
      ok: false,
      message: parsed.error.issues[0]?.message ?? "Invalid payment details.",
    };
  }

  const { supabase } = auth.ctx;
  const { data, error } = await supabase.rpc("record_fee_payment", {
    p_invoice_id: parsed.data.invoice_id,
    p_amount: parsed.data.amount,
    p_payment_date: parsed.data.payment_date,
    p_payment_method: parsed.data.payment_method,
    p_reference_number: parsed.data.reference_number,
    p_remarks: parsed.data.remarks,
  });

  if (error || !data || typeof data !== "object" || Array.isArray(data)) {
    return {
      ok: false,
      message: error?.message ?? "Failed to record fee payment.",
    };
  }

  const result = data as {
    payment_id: string;
    receipt_number: string;
    new_status: string;
    remaining_balance: number;
  };

  revalidateFeePaths();
  return {
    ok: true,
    message: `Payment recorded (${result.receipt_number}).`,
    data: result,
  };
}
