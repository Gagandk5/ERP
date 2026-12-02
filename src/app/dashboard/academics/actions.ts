"use server";

import { revalidatePath } from "next/cache";
import { isAcademicAdminRole } from "@/lib/navigation";
import { createClient } from "@/lib/supabase/server";
import {
  createAcademicYearSchema,
  createBatchSchema,
  departmentInputSchema,
  idSchema,
  programInputSchema,
  updateDepartmentSchema,
  updateProgramSchema,
} from "@/lib/validations/academics";
import type { Json, Profile } from "@/types";

export interface ActionResult<T = undefined> {
  ok: boolean;
  message: string;
  data?: T;
}

type SupabaseServerClient = Awaited<ReturnType<typeof createClient>>;

interface AdminContext {
  supabase: SupabaseServerClient;
  profile: Profile;
}

async function requireAcademicAdmin(): Promise<
  { ok: true; ctx: AdminContext } | { ok: false; message: string }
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

  if (!isAcademicAdminRole(profile.role)) {
    return {
      ok: false,
      message: "Only Principals and Super Admins can modify academic structure.",
    };
  }

  return { ok: true, ctx: { supabase, profile } };
}

async function recordAuditLog(
  ctx: AdminContext,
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
    return "Referenced record does not exist or has dependent items.";
  }
  return error.message || "Operation failed. Please try again.";
}

function revalidateAcademicPaths() {
  revalidatePath("/dashboard");
  revalidatePath("/dashboard/academics");
}

// ============================================================================
// Academic Years
// ============================================================================

export async function createAcademicYearAction(input: {
  name: string;
  start_date: string;
  end_date: string;
  is_current?: boolean;
}): Promise<ActionResult> {
  const auth = await requireAcademicAdmin();
  if (!auth.ok) return { ok: false, message: auth.message };

  const parsed = createAcademicYearSchema.safeParse(input);
  if (!parsed.success) {
    return {
      ok: false,
      message: parsed.error.issues[0]?.message ?? "Invalid academic year data.",
    };
  }

  const { supabase, profile } = auth.ctx;
  const { name, start_date, end_date, is_current } = parsed.data;

  const { data: inserted, error } = await supabase
    .from("academic_years")
    .insert({
      institution_id: profile.institution_id,
      name,
      start_date,
      end_date,
      is_current: false,
    })
    .select("*")
    .single();

  if (error || !inserted) {
    return {
      ok: false,
      message: mapPgError(
        error ?? {},
        "An academic year with this name already exists."
      ),
    };
  }

  let finalRow = inserted;
  if (is_current) {
    const { data: switched, error: rpcError } = await supabase.rpc(
      "set_current_academic_year",
      { p_academic_year_id: inserted.id }
    );
    if (rpcError) {
      return {
        ok: false,
        message: rpcError.message || "Created year, but failed to set as current.",
      };
    }
    if (switched) {
      finalRow = switched;
    }
  }

  await recordAuditLog(auth.ctx, {
    action: "create",
    entity_type: "academic_year",
    entity_id: finalRow.id,
    new_data: finalRow as unknown as Json,
  });

  revalidateAcademicPaths();
  return { ok: true, message: `Academic year "${finalRow.name}" created.` };
}

export async function setCurrentAcademicYearAction(input: {
  id: string;
}): Promise<ActionResult> {
  const auth = await requireAcademicAdmin();
  if (!auth.ok) return { ok: false, message: auth.message };

  const parsed = idSchema.safeParse(input);
  if (!parsed.success) {
    return { ok: false, message: "Invalid academic year ID." };
  }

  const { supabase } = auth.ctx;
  const { data: updated, error } = await supabase.rpc(
    "set_current_academic_year",
    { p_academic_year_id: parsed.data.id }
  );

  if (error || !updated) {
    return {
      ok: false,
      message: error?.message ?? "Failed to update active academic year.",
    };
  }

  await recordAuditLog(auth.ctx, {
    action: "set_current",
    entity_type: "academic_year",
    entity_id: updated.id,
    new_data: updated as unknown as Json,
  });

  revalidateAcademicPaths();
  return {
    ok: true,
    message: `"${updated.name}" is now the active academic year.`,
  };
}

export async function deleteAcademicYearAction(input: {
  id: string;
}): Promise<ActionResult> {
  const auth = await requireAcademicAdmin();
  if (!auth.ok) return { ok: false, message: auth.message };

  const parsed = idSchema.safeParse(input);
  if (!parsed.success) {
    return { ok: false, message: "Invalid academic year ID." };
  }

  const { supabase, profile } = auth.ctx;
  const { data: existing } = await supabase
    .from("academic_years")
    .select("*")
    .eq("id", parsed.data.id)
    .eq("institution_id", profile.institution_id)
    .single();

  if (!existing) {
    return { ok: false, message: "Academic year not found." };
  }

  const { error } = await supabase
    .from("academic_years")
    .delete()
    .eq("id", existing.id)
    .eq("institution_id", profile.institution_id);

  if (error) {
    return {
      ok: false,
      message: mapPgError(error, "Unable to delete academic year."),
    };
  }

  await recordAuditLog(auth.ctx, {
    action: "delete",
    entity_type: "academic_year",
    entity_id: existing.id,
    old_data: existing as unknown as Json,
  });

  revalidateAcademicPaths();
  return { ok: true, message: `Academic year "${existing.name}" deleted.` };
}

// ============================================================================
// Departments
// ============================================================================

export async function createDepartmentAction(input: {
  name: string;
  code: string;
}): Promise<ActionResult> {
  const auth = await requireAcademicAdmin();
  if (!auth.ok) return { ok: false, message: auth.message };

  const parsed = departmentInputSchema.safeParse(input);
  if (!parsed.success) {
    return {
      ok: false,
      message: parsed.error.issues[0]?.message ?? "Invalid department details.",
    };
  }

  const { supabase, profile } = auth.ctx;
  const { data: inserted, error } = await supabase
    .from("departments")
    .insert({
      institution_id: profile.institution_id,
      name: parsed.data.name,
      code: parsed.data.code,
    })
    .select("*")
    .single();

  if (error || !inserted) {
    return {
      ok: false,
      message: mapPgError(
        error ?? {},
        "A department with this code already exists."
      ),
    };
  }

  await recordAuditLog(auth.ctx, {
    action: "create",
    entity_type: "department",
    entity_id: inserted.id,
    new_data: inserted as unknown as Json,
  });

  revalidateAcademicPaths();
  return { ok: true, message: `Department "${inserted.name}" created.` };
}

export async function updateDepartmentAction(input: {
  id: string;
  name: string;
  code: string;
}): Promise<ActionResult> {
  const auth = await requireAcademicAdmin();
  if (!auth.ok) return { ok: false, message: auth.message };

  const parsed = updateDepartmentSchema.safeParse(input);
  if (!parsed.success) {
    return {
      ok: false,
      message: parsed.error.issues[0]?.message ?? "Invalid department details.",
    };
  }

  const { supabase, profile } = auth.ctx;
  const { data: existing } = await supabase
    .from("departments")
    .select("*")
    .eq("id", parsed.data.id)
    .eq("institution_id", profile.institution_id)
    .single();

  if (!existing) {
    return { ok: false, message: "Department not found." };
  }

  const { data: updated, error } = await supabase
    .from("departments")
    .update({
      name: parsed.data.name,
      code: parsed.data.code,
    })
    .eq("id", existing.id)
    .eq("institution_id", profile.institution_id)
    .select("*")
    .single();

  if (error || !updated) {
    return {
      ok: false,
      message: mapPgError(
        error ?? {},
        "A department with this code already exists."
      ),
    };
  }

  await recordAuditLog(auth.ctx, {
    action: "update",
    entity_type: "department",
    entity_id: updated.id,
    old_data: existing as unknown as Json,
    new_data: updated as unknown as Json,
  });

  revalidateAcademicPaths();
  return { ok: true, message: `Department "${updated.name}" updated.` };
}

export async function deleteDepartmentAction(input: {
  id: string;
}): Promise<ActionResult> {
  const auth = await requireAcademicAdmin();
  if (!auth.ok) return { ok: false, message: auth.message };

  const parsed = idSchema.safeParse(input);
  if (!parsed.success) {
    return { ok: false, message: "Invalid department ID." };
  }

  const { supabase, profile } = auth.ctx;
  const { data: existing } = await supabase
    .from("departments")
    .select("*")
    .eq("id", parsed.data.id)
    .eq("institution_id", profile.institution_id)
    .single();

  if (!existing) {
    return { ok: false, message: "Department not found." };
  }

  const { error } = await supabase
    .from("departments")
    .delete()
    .eq("id", existing.id)
    .eq("institution_id", profile.institution_id);

  if (error) {
    return {
      ok: false,
      message: mapPgError(error, "Unable to delete department."),
    };
  }

  await recordAuditLog(auth.ctx, {
    action: "delete",
    entity_type: "department",
    entity_id: existing.id,
    old_data: existing as unknown as Json,
  });

  revalidateAcademicPaths();
  return { ok: true, message: `Department "${existing.name}" deleted.` };
}

// ============================================================================
// Programs
// ============================================================================

export async function createProgramAction(input: {
  department_id: string;
  name: string;
  code: string;
  duration_years: number | string;
  total_semesters: number | string;
}): Promise<ActionResult> {
  const auth = await requireAcademicAdmin();
  if (!auth.ok) return { ok: false, message: auth.message };

  const parsed = programInputSchema.safeParse(input);
  if (!parsed.success) {
    return {
      ok: false,
      message: parsed.error.issues[0]?.message ?? "Invalid program details.",
    };
  }

  const { supabase, profile } = auth.ctx;
  const { data: department } = await supabase
    .from("departments")
    .select("id")
    .eq("id", parsed.data.department_id)
    .eq("institution_id", profile.institution_id)
    .single();

  if (!department) {
    return { ok: false, message: "Selected department not found." };
  }

  const { data: inserted, error } = await supabase
    .from("programs")
    .insert({
      institution_id: profile.institution_id,
      department_id: parsed.data.department_id,
      name: parsed.data.name,
      code: parsed.data.code,
      duration_years: parsed.data.duration_years,
      total_semesters: parsed.data.total_semesters,
    })
    .select("*")
    .single();

  if (error || !inserted) {
    return {
      ok: false,
      message: mapPgError(
        error ?? {},
        "A program with this code already exists."
      ),
    };
  }

  await recordAuditLog(auth.ctx, {
    action: "create",
    entity_type: "program",
    entity_id: inserted.id,
    new_data: inserted as unknown as Json,
  });

  revalidateAcademicPaths();
  return { ok: true, message: `Program "${inserted.name}" created.` };
}

export async function updateProgramAction(input: {
  id: string;
  department_id: string;
  name: string;
  code: string;
  duration_years: number | string;
  total_semesters: number | string;
}): Promise<ActionResult> {
  const auth = await requireAcademicAdmin();
  if (!auth.ok) return { ok: false, message: auth.message };

  const parsed = updateProgramSchema.safeParse(input);
  if (!parsed.success) {
    return {
      ok: false,
      message: parsed.error.issues[0]?.message ?? "Invalid program details.",
    };
  }

  const { supabase, profile } = auth.ctx;
  const [{ data: existing }, { data: department }] = await Promise.all([
    supabase
      .from("programs")
      .select("*")
      .eq("id", parsed.data.id)
      .eq("institution_id", profile.institution_id)
      .single(),
    supabase
      .from("departments")
      .select("id")
      .eq("id", parsed.data.department_id)
      .eq("institution_id", profile.institution_id)
      .single(),
  ]);

  if (!existing) {
    return { ok: false, message: "Program not found." };
  }

  if (!department) {
    return { ok: false, message: "Selected department not found." };
  }

  const { data: updated, error } = await supabase
    .from("programs")
    .update({
      department_id: parsed.data.department_id,
      name: parsed.data.name,
      code: parsed.data.code,
      duration_years: parsed.data.duration_years,
      total_semesters: parsed.data.total_semesters,
    })
    .eq("id", existing.id)
    .eq("institution_id", profile.institution_id)
    .select("*")
    .single();

  if (error || !updated) {
    return {
      ok: false,
      message: mapPgError(
        error ?? {},
        "A program with this code already exists."
      ),
    };
  }

  await recordAuditLog(auth.ctx, {
    action: "update",
    entity_type: "program",
    entity_id: updated.id,
    old_data: existing as unknown as Json,
    new_data: updated as unknown as Json,
  });

  revalidateAcademicPaths();
  return { ok: true, message: `Program "${updated.name}" updated.` };
}

export async function deleteProgramAction(input: {
  id: string;
}): Promise<ActionResult> {
  const auth = await requireAcademicAdmin();
  if (!auth.ok) return { ok: false, message: auth.message };

  const parsed = idSchema.safeParse(input);
  if (!parsed.success) {
    return { ok: false, message: "Invalid program ID." };
  }

  const { supabase, profile } = auth.ctx;
  const { data: existing } = await supabase
    .from("programs")
    .select("*")
    .eq("id", parsed.data.id)
    .eq("institution_id", profile.institution_id)
    .single();

  if (!existing) {
    return { ok: false, message: "Program not found." };
  }

  const { error } = await supabase
    .from("programs")
    .delete()
    .eq("id", existing.id)
    .eq("institution_id", profile.institution_id);

  if (error) {
    return {
      ok: false,
      message: mapPgError(error, "Unable to delete program."),
    };
  }

  await recordAuditLog(auth.ctx, {
    action: "delete",
    entity_type: "program",
    entity_id: existing.id,
    old_data: existing as unknown as Json,
  });

  revalidateAcademicPaths();
  return { ok: true, message: `Program "${existing.name}" deleted.` };
}

// ============================================================================
// Batches / Sections
// ============================================================================

export async function createBatchAction(input: {
  program_id: string;
  academic_year_id: string;
  semester: number | string;
  section: string;
}): Promise<ActionResult> {
  const auth = await requireAcademicAdmin();
  if (!auth.ok) return { ok: false, message: auth.message };

  const parsed = createBatchSchema.safeParse(input);
  if (!parsed.success) {
    return {
      ok: false,
      message: parsed.error.issues[0]?.message ?? "Invalid batch details.",
    };
  }

  const { supabase, profile } = auth.ctx;
  const [{ data: program }, { data: academicYear }] = await Promise.all([
    supabase
      .from("programs")
      .select("id, code, total_semesters")
      .eq("id", parsed.data.program_id)
      .eq("institution_id", profile.institution_id)
      .single(),
    supabase
      .from("academic_years")
      .select("id")
      .eq("id", parsed.data.academic_year_id)
      .eq("institution_id", profile.institution_id)
      .single(),
  ]);

  if (!program) {
    return { ok: false, message: "Selected program not found." };
  }

  if (!academicYear) {
    return { ok: false, message: "Selected academic year not found." };
  }

  if (parsed.data.semester > program.total_semesters) {
    return {
      ok: false,
      message: `Semester cannot exceed ${program.total_semesters} for ${program.code}.`,
    };
  }

  const generatedName = `${program.code} - Sem ${parsed.data.semester} - Sec ${parsed.data.section}`;

  const { data: inserted, error } = await supabase
    .from("batches")
    .insert({
      institution_id: profile.institution_id,
      program_id: parsed.data.program_id,
      academic_year_id: parsed.data.academic_year_id,
      semester: parsed.data.semester,
      section: parsed.data.section,
      name: generatedName,
    })
    .select("*")
    .single();

  if (error || !inserted) {
    return {
      ok: false,
      message: mapPgError(
        error ?? {},
        "This batch/section already exists for the selected program and academic year."
      ),
    };
  }

  await recordAuditLog(auth.ctx, {
    action: "create",
    entity_type: "batch",
    entity_id: inserted.id,
    new_data: inserted as unknown as Json,
  });

  revalidateAcademicPaths();
  return { ok: true, message: `Batch "${inserted.name}" created.` };
}

export async function deleteBatchAction(input: {
  id: string;
}): Promise<ActionResult> {
  const auth = await requireAcademicAdmin();
  if (!auth.ok) return { ok: false, message: auth.message };

  const parsed = idSchema.safeParse(input);
  if (!parsed.success) {
    return { ok: false, message: "Invalid batch ID." };
  }

  const { supabase, profile } = auth.ctx;
  const { data: existing } = await supabase
    .from("batches")
    .select("*")
    .eq("id", parsed.data.id)
    .eq("institution_id", profile.institution_id)
    .single();

  if (!existing) {
    return { ok: false, message: "Batch not found." };
  }

  const { error } = await supabase
    .from("batches")
    .delete()
    .eq("id", existing.id)
    .eq("institution_id", profile.institution_id);

  if (error) {
    return {
      ok: false,
      message: mapPgError(error, "Unable to delete batch."),
    };
  }

  await recordAuditLog(auth.ctx, {
    action: "delete",
    entity_type: "batch",
    entity_id: existing.id,
    old_data: existing as unknown as Json,
  });

  revalidateAcademicPaths();
  return { ok: true, message: `Batch "${existing.name}" deleted.` };
}
