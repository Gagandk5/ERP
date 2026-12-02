"use server";

import { revalidatePath } from "next/cache";
import { isExamAdminRole, isMarksEntryRole } from "@/lib/navigation";
import { createClient } from "@/lib/supabase/server";
import {
  examIdSchema,
  examInputSchema,
  saveExamMarksSchema,
  toggleExamStatusSchema,
} from "@/lib/validations/exams";
import type { ExamStatus, ExamType, Json, Profile, UserRole } from "@/types";

export interface ExamActionResult<T = undefined> {
  ok: boolean;
  message: string;
  data?: T;
}

type SupabaseServerClient = Awaited<ReturnType<typeof createClient>>;

interface AuthorizedContext {
  supabase: SupabaseServerClient;
  profile: Profile;
}

async function requireRole(
  checkRole: (role: UserRole) => boolean,
  deniedMessage: string
): Promise<
  { ok: true; ctx: AuthorizedContext } | { ok: false; message: string }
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

  if (!checkRole(profile.role)) {
    return { ok: false, message: deniedMessage };
  }

  return { ok: true, ctx: { supabase, profile } };
}

async function recordAuditLog(
  ctx: AuthorizedContext,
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
  duplicateMessage: string
): string {
  if (error.code === "23505") {
    return duplicateMessage;
  }
  if (error.code === "23503") {
    return "Referenced academic year, program, subject, or student does not exist.";
  }
  return error.message || "Operation failed. Please try again.";
}

function revalidateExamPaths() {
  revalidatePath("/dashboard");
  revalidatePath("/dashboard/exams");
}

// ============================================================================
// Manage Exams
// ============================================================================

export async function createExamAction(input: {
  academic_year_id: string;
  program_id: string;
  semester: number | string;
  name: string;
  exam_type: ExamType;
  max_marks: number | string;
  passing_marks: number | string;
  exam_date?: string;
}): Promise<ExamActionResult> {
  const auth = await requireRole(
    isExamAdminRole,
    "Only Super Admins, Principals, and HODs can manage exams."
  );
  if (!auth.ok) return { ok: false, message: auth.message };

  const parsed = examInputSchema.safeParse(input);
  if (!parsed.success) {
    return {
      ok: false,
      message: parsed.error.issues[0]?.message ?? "Invalid exam details.",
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
    .from("exams")
    .insert({
      institution_id: profile.institution_id,
      academic_year_id: parsed.data.academic_year_id,
      program_id: parsed.data.program_id,
      semester: parsed.data.semester,
      name: parsed.data.name,
      exam_type: parsed.data.exam_type,
      max_marks: parsed.data.max_marks,
      passing_marks: parsed.data.passing_marks,
      exam_date: parsed.data.exam_date,
      status: "draft",
    })
    .select("*")
    .single();

  if (error || !inserted) {
    return {
      ok: false,
      message: mapPgError(
        error ?? {},
        "An exam with this name already exists for that academic year, program, and semester."
      ),
    };
  }

  await recordAuditLog(auth.ctx, {
    action: "create",
    entity_type: "exam",
    entity_id: inserted.id,
    new_data: inserted as unknown as Json,
  });

  revalidateExamPaths();
  return { ok: true, message: `Exam "${inserted.name}" created.` };
}

export async function toggleExamStatusAction(input: {
  id: string;
  status: ExamStatus;
}): Promise<ExamActionResult> {
  const auth = await requireRole(
    isExamAdminRole,
    "Only Super Admins, Principals, and HODs can publish or unpublish exams."
  );
  if (!auth.ok) return { ok: false, message: auth.message };

  const parsed = toggleExamStatusSchema.safeParse(input);
  if (!parsed.success) {
    return { ok: false, message: "Invalid exam status request." };
  }

  const { supabase, profile } = auth.ctx;
  const { data: existing } = await supabase
    .from("exams")
    .select("*")
    .eq("id", parsed.data.id)
    .eq("institution_id", profile.institution_id)
    .single();

  if (!existing) {
    return { ok: false, message: "Exam not found." };
  }

  const { data: updated, error } = await supabase
    .from("exams")
    .update({ status: parsed.data.status })
    .eq("id", existing.id)
    .eq("institution_id", profile.institution_id)
    .select("*")
    .single();

  if (error || !updated) {
    return {
      ok: false,
      message: error?.message ?? "Failed to update exam status.",
    };
  }

  await recordAuditLog(auth.ctx, {
    action:
      parsed.data.status === "published"
        ? "EXAM_PUBLISHED"
        : "EXAM_UNPUBLISHED",
    entity_type: "exam",
    entity_id: updated.id,
    old_data: { status: existing.status },
    new_data: { status: updated.status },
  });

  revalidateExamPaths();
  return {
    ok: true,
    message:
      updated.status === "published"
        ? `Exam "${updated.name}" published.`
        : `Exam "${updated.name}" reverted to draft.`,
  };
}

export async function deleteExamAction(input: {
  id: string;
}): Promise<ExamActionResult> {
  const auth = await requireRole(
    isExamAdminRole,
    "Only Super Admins, Principals, and HODs can delete exams."
  );
  if (!auth.ok) return { ok: false, message: auth.message };

  const parsed = examIdSchema.safeParse(input);
  if (!parsed.success) {
    return { ok: false, message: "Invalid exam ID." };
  }

  const { supabase, profile } = auth.ctx;
  const { data: existing } = await supabase
    .from("exams")
    .select("*")
    .eq("id", parsed.data.id)
    .eq("institution_id", profile.institution_id)
    .single();

  if (!existing) {
    return { ok: false, message: "Exam not found." };
  }

  const { error } = await supabase
    .from("exams")
    .delete()
    .eq("id", existing.id)
    .eq("institution_id", profile.institution_id);

  if (error) {
    return {
      ok: false,
      message: mapPgError(error, "Unable to delete exam."),
    };
  }

  await recordAuditLog(auth.ctx, {
    action: "delete",
    entity_type: "exam",
    entity_id: existing.id,
    old_data: existing as unknown as Json,
  });

  revalidateExamPaths();
  return { ok: true, message: `Exam "${existing.name}" deleted.` };
}

// ============================================================================
// Marks Entry (Atomic RPC)
// ============================================================================

export async function saveExamMarksAction(input: {
  exam_id: string;
  subject_id: string;
  batch_id: string;
  entries: Array<{
    student_id: string;
    is_absent: boolean;
    marks_obtained: number | string | null;
    remarks?: string;
  }>;
}): Promise<ExamActionResult<{ saved_count: number }>> {
  const auth = await requireRole(
    isMarksEntryRole,
    "Only Faculty, HODs, Principals, and Super Admins can enter exam marks."
  );
  if (!auth.ok) return { ok: false, message: auth.message };

  const parsed = saveExamMarksSchema.safeParse(input);
  if (!parsed.success) {
    return {
      ok: false,
      message: parsed.error.issues[0]?.message ?? "Invalid marks entries.",
    };
  }

  const { supabase, profile } = auth.ctx;
  const { data: exam } = await supabase
    .from("exams")
    .select("id, max_marks")
    .eq("id", parsed.data.exam_id)
    .eq("institution_id", profile.institution_id)
    .maybeSingle();

  if (!exam) {
    return { ok: false, message: "Selected exam not found." };
  }

  for (const entry of parsed.data.entries) {
    if (
      !entry.is_absent &&
      (entry.marks_obtained === null || entry.marks_obtained > Number(exam.max_marks))
    ) {
      return {
        ok: false,
        message: `Marks obtained must be between 0 and ${exam.max_marks}.`,
      };
    }
  }

  const rpcEntries = parsed.data.entries.map((e) => ({
    student_id: e.student_id,
    is_absent: e.is_absent,
    marks_obtained: e.is_absent ? null : e.marks_obtained,
    remarks: e.remarks,
  }));

  const { data, error } = await supabase.rpc("save_exam_marks", {
    p_exam_id: parsed.data.exam_id,
    p_subject_id: parsed.data.subject_id,
    p_batch_id: parsed.data.batch_id,
    p_entries: rpcEntries as unknown as Json,
  });

  if (error || !data || typeof data !== "object" || Array.isArray(data)) {
    return {
      ok: false,
      message: error?.message ?? "Failed to save exam marks.",
    };
  }

  const result = data as { saved_count: number };
  revalidateExamPaths();
  return {
    ok: true,
    message: `Saved marks for ${result.saved_count} student(s).`,
    data: result,
  };
}
