"use server";

import { revalidatePath } from "next/cache";
import {
  isAttendanceMarkerRole,
  isSubjectAdminRole,
} from "@/lib/navigation";
import { createClient } from "@/lib/supabase/server";
import {
  saveAttendanceSessionSchema,
  subjectIdSchema,
  subjectInputSchema,
  updateSubjectSchema,
} from "@/lib/validations/attendance";
import type { AttendanceStatus, Json, Profile, UserRole } from "@/types";

export interface AttendanceActionResult<T = undefined> {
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
    return "Referenced program, faculty, batch, or student does not exist.";
  }
  return error.message || "Operation failed. Please try again.";
}

function revalidateAttendancePaths() {
  revalidatePath("/dashboard");
  revalidatePath("/dashboard/attendance");
}

// ============================================================================
// Subjects (Courses)
// ============================================================================

export async function createSubjectAction(input: {
  program_id: string;
  semester: number | string;
  code: string;
  name: string;
  credits: number | string;
  faculty_id?: string;
}): Promise<AttendanceActionResult> {
  const auth = await requireRole(
    isSubjectAdminRole,
    "Only Super Admins, Principals, and HODs can manage subjects."
  );
  if (!auth.ok) return { ok: false, message: auth.message };

  const parsed = subjectInputSchema.safeParse(input);
  if (!parsed.success) {
    return {
      ok: false,
      message: parsed.error.issues[0]?.message ?? "Invalid subject details.",
    };
  }

  const { supabase, profile } = auth.ctx;
  const { data: program } = await supabase
    .from("programs")
    .select("id, code, total_semesters")
    .eq("id", parsed.data.program_id)
    .eq("institution_id", profile.institution_id)
    .maybeSingle();

  if (!program) {
    return { ok: false, message: "Selected program not found." };
  }

  if (parsed.data.semester > program.total_semesters) {
    return {
      ok: false,
      message: `Semester cannot exceed ${program.total_semesters} for ${program.code}.`,
    };
  }

  if (parsed.data.faculty_id) {
    const { data: faculty } = await supabase
      .from("faculty")
      .select("id")
      .eq("id", parsed.data.faculty_id)
      .eq("institution_id", profile.institution_id)
      .maybeSingle();

    if (!faculty) {
      return { ok: false, message: "Selected faculty member not found." };
    }
  }

  const { data: inserted, error } = await supabase
    .from("subjects")
    .insert({
      institution_id: profile.institution_id,
      program_id: parsed.data.program_id,
      semester: parsed.data.semester,
      code: parsed.data.code,
      name: parsed.data.name,
      credits: parsed.data.credits,
      faculty_id: parsed.data.faculty_id,
    })
    .select("*")
    .single();

  if (error || !inserted) {
    return {
      ok: false,
      message: mapPgError(
        error ?? {},
        "A subject with this code already exists in the selected program."
      ),
    };
  }

  await recordAuditLog(auth.ctx, {
    action: "create",
    entity_type: "subject",
    entity_id: inserted.id,
    new_data: inserted as unknown as Json,
  });

  revalidateAttendancePaths();
  return { ok: true, message: `Subject "${inserted.code} — ${inserted.name}" added.` };
}

export async function updateSubjectAction(input: {
  id: string;
  program_id: string;
  semester: number | string;
  code: string;
  name: string;
  credits: number | string;
  faculty_id?: string;
}): Promise<AttendanceActionResult> {
  const auth = await requireRole(
    isSubjectAdminRole,
    "Only Super Admins, Principals, and HODs can manage subjects."
  );
  if (!auth.ok) return { ok: false, message: auth.message };

  const parsed = updateSubjectSchema.safeParse(input);
  if (!parsed.success) {
    return {
      ok: false,
      message: parsed.error.issues[0]?.message ?? "Invalid subject details.",
    };
  }

  const { supabase, profile } = auth.ctx;
  const [{ data: existing }, { data: program }] = await Promise.all([
    supabase
      .from("subjects")
      .select("*")
      .eq("id", parsed.data.id)
      .eq("institution_id", profile.institution_id)
      .single(),
    supabase
      .from("programs")
      .select("id, code, total_semesters")
      .eq("id", parsed.data.program_id)
      .eq("institution_id", profile.institution_id)
      .maybeSingle(),
  ]);

  if (!existing) {
    return { ok: false, message: "Subject not found." };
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

  if (parsed.data.faculty_id) {
    const { data: faculty } = await supabase
      .from("faculty")
      .select("id")
      .eq("id", parsed.data.faculty_id)
      .eq("institution_id", profile.institution_id)
      .maybeSingle();

    if (!faculty) {
      return { ok: false, message: "Selected faculty member not found." };
    }
  }

  const { data: updated, error } = await supabase
    .from("subjects")
    .update({
      program_id: parsed.data.program_id,
      semester: parsed.data.semester,
      code: parsed.data.code,
      name: parsed.data.name,
      credits: parsed.data.credits,
      faculty_id: parsed.data.faculty_id,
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
        "A subject with this code already exists in the selected program."
      ),
    };
  }

  await recordAuditLog(auth.ctx, {
    action: "update",
    entity_type: "subject",
    entity_id: updated.id,
    old_data: existing as unknown as Json,
    new_data: updated as unknown as Json,
  });

  revalidateAttendancePaths();
  return { ok: true, message: `Subject "${updated.code} — ${updated.name}" updated.` };
}

export async function deleteSubjectAction(input: {
  id: string;
}): Promise<AttendanceActionResult> {
  const auth = await requireRole(
    isSubjectAdminRole,
    "Only Super Admins, Principals, and HODs can manage subjects."
  );
  if (!auth.ok) return { ok: false, message: auth.message };

  const parsed = subjectIdSchema.safeParse(input);
  if (!parsed.success) {
    return { ok: false, message: "Invalid subject ID." };
  }

  const { supabase, profile } = auth.ctx;
  const { data: existing } = await supabase
    .from("subjects")
    .select("*")
    .eq("id", parsed.data.id)
    .eq("institution_id", profile.institution_id)
    .single();

  if (!existing) {
    return { ok: false, message: "Subject not found." };
  }

  const { error } = await supabase
    .from("subjects")
    .delete()
    .eq("id", existing.id)
    .eq("institution_id", profile.institution_id);

  if (error) {
    return {
      ok: false,
      message: mapPgError(error, "Unable to delete subject."),
    };
  }

  await recordAuditLog(auth.ctx, {
    action: "delete",
    entity_type: "subject",
    entity_id: existing.id,
    old_data: existing as unknown as Json,
  });

  revalidateAttendancePaths();
  return { ok: true, message: `Subject "${existing.code} — ${existing.name}" deleted.` };
}

// ============================================================================
// Attendance Sessions & Records (Atomic RPC)
// ============================================================================

export async function saveAttendanceSessionAction(input: {
  batch_id: string;
  subject_id: string;
  session_date: string;
  period_number: number | string;
  topic?: string;
  records: Array<{
    student_id: string;
    status: AttendanceStatus;
    remarks?: string;
  }>;
}): Promise<
  AttendanceActionResult<{
    session_id: string;
    is_update: boolean;
    record_count: number;
  }>
> {
  const auth = await requireRole(
    isAttendanceMarkerRole,
    "Only Faculty, HODs, Principals, and Super Admins can mark attendance."
  );
  if (!auth.ok) return { ok: false, message: auth.message };

  const parsed = saveAttendanceSessionSchema.safeParse(input);
  if (!parsed.success) {
    return {
      ok: false,
      message: parsed.error.issues[0]?.message ?? "Invalid attendance payload.",
    };
  }

  const { supabase } = auth.ctx;
  const { data, error } = await supabase.rpc("save_attendance_session", {
    p_batch_id: parsed.data.batch_id,
    p_subject_id: parsed.data.subject_id,
    p_session_date: parsed.data.session_date,
    p_period_number: parsed.data.period_number,
    p_topic: parsed.data.topic,
    p_records: parsed.data.records as unknown as Json,
  });

  if (error || !data || typeof data !== "object" || Array.isArray(data)) {
    return {
      ok: false,
      message: error?.message ?? "Failed to save attendance session.",
    };
  }

  const result = data as {
    session_id: string;
    is_update: boolean;
    record_count: number;
  };

  revalidateAttendancePaths();
  return {
    ok: true,
    message: result.is_update
      ? `Updated attendance for ${result.record_count} student(s).`
      : `Marked attendance for ${result.record_count} student(s).`,
    data: result,
  };
}
