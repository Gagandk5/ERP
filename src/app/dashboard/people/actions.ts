"use server";

import { revalidatePath } from "next/cache";
import { isPeopleAdminRole } from "@/lib/navigation";
import { createClient } from "@/lib/supabase/server";
import {
  bulkImportStudentsSchema,
  facultyInputSchema,
  personIdSchema,
  studentInputSchema,
  updateFacultySchema,
  updateStudentSchema,
} from "@/lib/validations/people";
import type { Json, Profile, StudentStatus } from "@/types";

export interface PeopleActionResult<T = undefined> {
  ok: boolean;
  message: string;
  data?: T;
}

type SupabaseServerClient = Awaited<ReturnType<typeof createClient>>;

interface PeopleAdminContext {
  supabase: SupabaseServerClient;
  profile: Profile;
}

async function requirePeopleAdmin(): Promise<
  { ok: true; ctx: PeopleAdminContext } | { ok: false; message: string }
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

  if (!isPeopleAdminRole(profile.role)) {
    return {
      ok: false,
      message:
        "Only Super Admins, Principals, and HODs can manage students and faculty.",
    };
  }

  return { ok: true, ctx: { supabase, profile } };
}

async function recordAuditLog(
  ctx: PeopleAdminContext,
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
    return "Referenced batch or department does not exist.";
  }
  return error.message || "Operation failed. Please try again.";
}

function revalidatePeoplePaths() {
  revalidatePath("/dashboard");
  revalidatePath("/dashboard/people");
}

// ============================================================================
// Students
// ============================================================================

export async function createStudentAction(input: {
  roll_number: string;
  full_name: string;
  batch_id?: string;
  email?: string;
  phone?: string;
  guardian_name?: string;
  guardian_phone?: string;
  admission_date?: string;
  status: StudentStatus;
}): Promise<PeopleActionResult> {
  const auth = await requirePeopleAdmin();
  if (!auth.ok) return { ok: false, message: auth.message };

  const parsed = studentInputSchema.safeParse(input);
  if (!parsed.success) {
    return {
      ok: false,
      message: parsed.error.issues[0]?.message ?? "Invalid student details.",
    };
  }

  const { supabase, profile } = auth.ctx;
  if (parsed.data.batch_id) {
    const { data: batch } = await supabase
      .from("batches")
      .select("id")
      .eq("id", parsed.data.batch_id)
      .eq("institution_id", profile.institution_id)
      .maybeSingle();

    if (!batch) {
      return { ok: false, message: "Selected batch not found." };
    }
  }

  const { data: inserted, error } = await supabase
    .from("students")
    .insert({
      institution_id: profile.institution_id,
      roll_number: parsed.data.roll_number,
      full_name: parsed.data.full_name,
      batch_id: parsed.data.batch_id,
      email: parsed.data.email,
      phone: parsed.data.phone,
      guardian_name: parsed.data.guardian_name,
      guardian_phone: parsed.data.guardian_phone,
      admission_date: parsed.data.admission_date,
      status: parsed.data.status,
    })
    .select("*")
    .single();

  if (error || !inserted) {
    return {
      ok: false,
      message: mapPgError(
        error ?? {},
        "A student with this roll number already exists."
      ),
    };
  }

  await recordAuditLog(auth.ctx, {
    action: "create",
    entity_type: "student",
    entity_id: inserted.id,
    new_data: inserted as unknown as Json,
  });

  revalidatePeoplePaths();
  return { ok: true, message: `Student "${inserted.full_name}" added.` };
}

export async function updateStudentAction(input: {
  id: string;
  roll_number: string;
  full_name: string;
  batch_id?: string;
  email?: string;
  phone?: string;
  guardian_name?: string;
  guardian_phone?: string;
  admission_date?: string;
  status: StudentStatus;
}): Promise<PeopleActionResult> {
  const auth = await requirePeopleAdmin();
  if (!auth.ok) return { ok: false, message: auth.message };

  const parsed = updateStudentSchema.safeParse(input);
  if (!parsed.success) {
    return {
      ok: false,
      message: parsed.error.issues[0]?.message ?? "Invalid student details.",
    };
  }

  const { supabase, profile } = auth.ctx;
  const { data: existing } = await supabase
    .from("students")
    .select("*")
    .eq("id", parsed.data.id)
    .eq("institution_id", profile.institution_id)
    .single();

  if (!existing) {
    return { ok: false, message: "Student record not found." };
  }

  if (parsed.data.batch_id) {
    const { data: batch } = await supabase
      .from("batches")
      .select("id")
      .eq("id", parsed.data.batch_id)
      .eq("institution_id", profile.institution_id)
      .maybeSingle();

    if (!batch) {
      return { ok: false, message: "Selected batch not found." };
    }
  }

  const { data: updated, error } = await supabase
    .from("students")
    .update({
      roll_number: parsed.data.roll_number,
      full_name: parsed.data.full_name,
      batch_id: parsed.data.batch_id,
      email: parsed.data.email,
      phone: parsed.data.phone,
      guardian_name: parsed.data.guardian_name,
      guardian_phone: parsed.data.guardian_phone,
      admission_date: parsed.data.admission_date,
      status: parsed.data.status,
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
        "A student with this roll number already exists."
      ),
    };
  }

  await recordAuditLog(auth.ctx, {
    action: "update",
    entity_type: "student",
    entity_id: updated.id,
    old_data: existing as unknown as Json,
    new_data: updated as unknown as Json,
  });

  revalidatePeoplePaths();
  return { ok: true, message: `Student "${updated.full_name}" updated.` };
}

export async function deleteStudentAction(input: {
  id: string;
}): Promise<PeopleActionResult> {
  const auth = await requirePeopleAdmin();
  if (!auth.ok) return { ok: false, message: auth.message };

  const parsed = personIdSchema.safeParse(input);
  if (!parsed.success) {
    return { ok: false, message: "Invalid student ID." };
  }

  const { supabase, profile } = auth.ctx;
  const { data: existing } = await supabase
    .from("students")
    .select("*")
    .eq("id", parsed.data.id)
    .eq("institution_id", profile.institution_id)
    .single();

  if (!existing) {
    return { ok: false, message: "Student record not found." };
  }

  const { error } = await supabase
    .from("students")
    .delete()
    .eq("id", existing.id)
    .eq("institution_id", profile.institution_id);

  if (error) {
    return {
      ok: false,
      message: mapPgError(error, "Unable to delete student record."),
    };
  }

  await recordAuditLog(auth.ctx, {
    action: "delete",
    entity_type: "student",
    entity_id: existing.id,
    old_data: existing as unknown as Json,
  });

  revalidatePeoplePaths();
  return { ok: true, message: `Student "${existing.full_name}" deleted.` };
}

export async function bulkImportStudentsAction(input: {
  batch_id: string | null;
  rows: Array<{
    roll_number: string;
    full_name: string;
    email?: string;
    phone?: string;
    guardian_name?: string;
    guardian_phone?: string;
    admission_date?: string;
  }>;
}): Promise<PeopleActionResult<{ inserted: number; skipped: number }>> {
  const auth = await requirePeopleAdmin();
  if (!auth.ok) return { ok: false, message: auth.message };

  const parsed = bulkImportStudentsSchema.safeParse(input);
  if (!parsed.success) {
    return {
      ok: false,
      message:
        parsed.error.issues[0]?.message ?? "Invalid CSV import payload.",
    };
  }

  const { supabase, profile } = auth.ctx;
  const { batch_id, rows } = parsed.data;

  if (batch_id) {
    const { data: batch } = await supabase
      .from("batches")
      .select("id")
      .eq("id", batch_id)
      .eq("institution_id", profile.institution_id)
      .maybeSingle();

    if (!batch) {
      return { ok: false, message: "Selected target batch not found." };
    }
  }

  const { data: existingRows, error: existingError } = await supabase
    .from("students")
    .select("roll_number")
    .eq("institution_id", profile.institution_id);

  if (existingError) {
    return {
      ok: false,
      message: "Failed to check existing student roll numbers.",
    };
  }

  const seenRollNumbers = new Set(
    (existingRows ?? []).map((r) => r.roll_number.trim())
  );

  const toInsert = [];
  let skipped = 0;

  for (const row of rows) {
    const roll = row.roll_number.trim();
    if (seenRollNumbers.has(roll)) {
      skipped += 1;
      continue;
    }
    seenRollNumbers.add(roll);
    toInsert.push({
      institution_id: profile.institution_id,
      batch_id,
      roll_number: roll,
      full_name: row.full_name,
      email: row.email,
      phone: row.phone,
      guardian_name: row.guardian_name,
      guardian_phone: row.guardian_phone,
      admission_date: row.admission_date,
      status: "active" as const,
    });
  }

  let inserted = 0;
  if (toInsert.length > 0) {
    const { data: insertedRows, error: insertError } = await supabase
      .from("students")
      .insert(toInsert)
      .select("id");

    if (insertError) {
      return {
        ok: false,
        message: mapPgError(
          insertError,
          "Duplicate roll numbers prevented import."
        ),
      };
    }

    inserted = insertedRows?.length ?? toInsert.length;
  }

  await recordAuditLog(auth.ctx, {
    action: "BULK_IMPORT",
    entity_type: "student",
    entity_id: null,
    new_data: {
      batch_id,
      total_submitted: rows.length,
      inserted,
      skipped,
    },
  });

  revalidatePeoplePaths();
  return {
    ok: true,
    message: `Imported ${inserted} student(s); skipped ${skipped} duplicate(s).`,
    data: { inserted, skipped },
  };
}

// ============================================================================
// Faculty
// ============================================================================

export async function createFacultyAction(input: {
  employee_code: string;
  full_name: string;
  email: string;
  phone?: string;
  department_id?: string;
  designation: string;
  joining_date?: string;
  is_active: boolean;
}): Promise<PeopleActionResult> {
  const auth = await requirePeopleAdmin();
  if (!auth.ok) return { ok: false, message: auth.message };

  const parsed = facultyInputSchema.safeParse(input);
  if (!parsed.success) {
    return {
      ok: false,
      message: parsed.error.issues[0]?.message ?? "Invalid faculty details.",
    };
  }

  const { supabase, profile } = auth.ctx;
  if (parsed.data.department_id) {
    const { data: dept } = await supabase
      .from("departments")
      .select("id")
      .eq("id", parsed.data.department_id)
      .eq("institution_id", profile.institution_id)
      .maybeSingle();

    if (!dept) {
      return { ok: false, message: "Selected department not found." };
    }
  }

  const { data: inserted, error } = await supabase
    .from("faculty")
    .insert({
      institution_id: profile.institution_id,
      employee_code: parsed.data.employee_code,
      full_name: parsed.data.full_name,
      email: parsed.data.email,
      phone: parsed.data.phone,
      department_id: parsed.data.department_id,
      designation: parsed.data.designation,
      joining_date: parsed.data.joining_date,
      is_active: parsed.data.is_active,
    })
    .select("*")
    .single();

  if (error || !inserted) {
    return {
      ok: false,
      message: mapPgError(
        error ?? {},
        "A faculty member with this employee code already exists."
      ),
    };
  }

  await recordAuditLog(auth.ctx, {
    action: "create",
    entity_type: "faculty",
    entity_id: inserted.id,
    new_data: inserted as unknown as Json,
  });

  revalidatePeoplePaths();
  return { ok: true, message: `Faculty "${inserted.full_name}" added.` };
}

export async function updateFacultyAction(input: {
  id: string;
  employee_code: string;
  full_name: string;
  email: string;
  phone?: string;
  department_id?: string;
  designation: string;
  joining_date?: string;
  is_active: boolean;
}): Promise<PeopleActionResult> {
  const auth = await requirePeopleAdmin();
  if (!auth.ok) return { ok: false, message: auth.message };

  const parsed = updateFacultySchema.safeParse(input);
  if (!parsed.success) {
    return {
      ok: false,
      message: parsed.error.issues[0]?.message ?? "Invalid faculty details.",
    };
  }

  const { supabase, profile } = auth.ctx;
  const { data: existing } = await supabase
    .from("faculty")
    .select("*")
    .eq("id", parsed.data.id)
    .eq("institution_id", profile.institution_id)
    .single();

  if (!existing) {
    return { ok: false, message: "Faculty record not found." };
  }

  if (parsed.data.department_id) {
    const { data: dept } = await supabase
      .from("departments")
      .select("id")
      .eq("id", parsed.data.department_id)
      .eq("institution_id", profile.institution_id)
      .maybeSingle();

    if (!dept) {
      return { ok: false, message: "Selected department not found." };
    }
  }

  const { data: updated, error } = await supabase
    .from("faculty")
    .update({
      employee_code: parsed.data.employee_code,
      full_name: parsed.data.full_name,
      email: parsed.data.email,
      phone: parsed.data.phone,
      department_id: parsed.data.department_id,
      designation: parsed.data.designation,
      joining_date: parsed.data.joining_date,
      is_active: parsed.data.is_active,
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
        "A faculty member with this employee code already exists."
      ),
    };
  }

  await recordAuditLog(auth.ctx, {
    action: "update",
    entity_type: "faculty",
    entity_id: updated.id,
    old_data: existing as unknown as Json,
    new_data: updated as unknown as Json,
  });

  revalidatePeoplePaths();
  return { ok: true, message: `Faculty "${updated.full_name}" updated.` };
}

export async function deleteFacultyAction(input: {
  id: string;
}): Promise<PeopleActionResult> {
  const auth = await requirePeopleAdmin();
  if (!auth.ok) return { ok: false, message: auth.message };

  const parsed = personIdSchema.safeParse(input);
  if (!parsed.success) {
    return { ok: false, message: "Invalid faculty ID." };
  }

  const { supabase, profile } = auth.ctx;
  const { data: existing } = await supabase
    .from("faculty")
    .select("*")
    .eq("id", parsed.data.id)
    .eq("institution_id", profile.institution_id)
    .single();

  if (!existing) {
    return { ok: false, message: "Faculty record not found." };
  }

  const { error } = await supabase
    .from("faculty")
    .delete()
    .eq("id", existing.id)
    .eq("institution_id", profile.institution_id);

  if (error) {
    return {
      ok: false,
      message: mapPgError(error, "Unable to delete faculty record."),
    };
  }

  await recordAuditLog(auth.ctx, {
    action: "delete",
    entity_type: "faculty",
    entity_id: existing.id,
    old_data: existing as unknown as Json,
  });

  revalidatePeoplePaths();
  return { ok: true, message: `Faculty "${existing.full_name}" deleted.` };
}
