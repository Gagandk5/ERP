"use server";

import { revalidatePath } from "next/cache";
import { isInstitutionAdminRole } from "@/lib/navigation";
import { createClient } from "@/lib/supabase/server";
import {
  createInviteSchema,
  inviteIdSchema,
  updateInstitutionSettingsSchema,
  updateProfileAccessSchema,
} from "@/lib/validations/settings";
import type { Json, Profile, UserRole } from "@/types";

export interface SettingsActionResult {
  ok: boolean;
  message: string;
}

type SupabaseServerClient = Awaited<ReturnType<typeof createClient>>;

interface InstitutionAdminContext {
  supabase: SupabaseServerClient;
  profile: Profile;
}

async function requireInstitutionAdmin(): Promise<
  { ok: true; ctx: InstitutionAdminContext } | { ok: false; message: string }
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

  if (!isInstitutionAdminRole(profile.role)) {
    return {
      ok: false,
      message:
        "Only Principals and Super Admins can modify institution settings and access.",
    };
  }

  return { ok: true, ctx: { supabase, profile } };
}

async function recordAuditLog(
  ctx: InstitutionAdminContext,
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

function revalidateAdminPaths() {
  revalidatePath("/dashboard");
  revalidatePath("/dashboard/attendance");
  revalidatePath("/dashboard/settings");
  revalidatePath("/dashboard/audit-logs");
}

// ============================================================================
// Institution Profile & Policy Settings
// ============================================================================

export async function updateInstitutionSettingsAction(input: {
  name: string;
  affiliation_university?: string;
  address?: string;
  logo_url?: string;
  min_attendance_percentage: number | string;
}): Promise<SettingsActionResult> {
  const auth = await requireInstitutionAdmin();
  if (!auth.ok) return { ok: false, message: auth.message };

  const parsed = updateInstitutionSettingsSchema.safeParse(input);
  if (!parsed.success) {
    return {
      ok: false,
      message: parsed.error.issues[0]?.message ?? "Invalid institution settings.",
    };
  }

  const { supabase, profile } = auth.ctx;
  const { data: existing } = await supabase
    .from("institutions")
    .select("*")
    .eq("id", profile.institution_id)
    .single();

  if (!existing) {
    return { ok: false, message: "Institution record not found." };
  }

  const nextSettings = {
    ...(existing.settings ?? {}),
    min_attendance_percentage: parsed.data.min_attendance_percentage,
  };

  const { data: updated, error } = await supabase
    .from("institutions")
    .update({
      name: parsed.data.name,
      affiliation_university: parsed.data.affiliation_university,
      address: parsed.data.address,
      logo_url: parsed.data.logo_url,
      settings: nextSettings,
    })
    .eq("id", existing.id)
    .select("*")
    .single();

  if (error || !updated) {
    return {
      ok: false,
      message: error?.message ?? "Failed to update institution settings.",
    };
  }

  await recordAuditLog(auth.ctx, {
    action: "INSTITUTION_SETTINGS_UPDATED",
    entity_type: "institution",
    entity_id: updated.id,
    old_data: {
      name: existing.name,
      affiliation_university: existing.affiliation_university,
      address: existing.address,
      logo_url: existing.logo_url,
      settings: existing.settings,
    } as unknown as Json,
    new_data: {
      name: updated.name,
      affiliation_university: updated.affiliation_university,
      address: updated.address,
      logo_url: updated.logo_url,
      settings: updated.settings,
    } as unknown as Json,
  });

  revalidateAdminPaths();
  return { ok: true, message: "Institution profile & settings updated." };
}

// ============================================================================
// Invitations & User Access
// ============================================================================

export async function createInviteAction(input: {
  email: string;
  full_name: string;
  role: (typeof import("@/lib/validations/settings").INVITABLE_ROLES)[number];
}): Promise<SettingsActionResult> {
  const auth = await requireInstitutionAdmin();
  if (!auth.ok) return { ok: false, message: auth.message };

  const parsed = createInviteSchema.safeParse(input);
  if (!parsed.success) {
    return {
      ok: false,
      message: parsed.error.issues[0]?.message ?? "Invalid invitation details.",
    };
  }

  const { supabase, profile } = auth.ctx;

  const { data: existingMember } = await supabase
    .from("profiles")
    .select("id")
    .eq("institution_id", profile.institution_id)
    .ilike("email", parsed.data.email)
    .maybeSingle();

  if (existingMember) {
    return {
      ok: false,
      message: "A user with this email already belongs to your institution.",
    };
  }

  const { data: inserted, error } = await supabase
    .from("institution_invites")
    .insert({
      institution_id: profile.institution_id,
      email: parsed.data.email,
      full_name: parsed.data.full_name,
      role: parsed.data.role,
      invited_by: profile.id,
    })
    .select("*")
    .single();

  if (error || !inserted) {
    if (error?.code === "23505") {
      return {
        ok: false,
        message: "An invitation for this email already exists.",
      };
    }
    return {
      ok: false,
      message: error?.message ?? "Failed to create invitation.",
    };
  }

  await recordAuditLog(auth.ctx, {
    action: "INVITE_CREATED",
    entity_type: "institution_invite",
    entity_id: inserted.id,
    new_data: inserted as unknown as Json,
  });

  revalidateAdminPaths();
  return {
    ok: true,
    message: `Invitation created for ${inserted.email} (${inserted.role}).`,
  };
}

export async function revokeInviteAction(input: {
  id: string;
}): Promise<SettingsActionResult> {
  const auth = await requireInstitutionAdmin();
  if (!auth.ok) return { ok: false, message: auth.message };

  const parsed = inviteIdSchema.safeParse(input);
  if (!parsed.success) {
    return { ok: false, message: "Invalid invitation ID." };
  }

  const { supabase, profile } = auth.ctx;
  const { data: existing } = await supabase
    .from("institution_invites")
    .select("*")
    .eq("id", parsed.data.id)
    .eq("institution_id", profile.institution_id)
    .single();

  if (!existing) {
    return { ok: false, message: "Invitation not found." };
  }

  const { error } = await supabase
    .from("institution_invites")
    .delete()
    .eq("id", existing.id)
    .eq("institution_id", profile.institution_id);

  if (error) {
    return {
      ok: false,
      message: error.message || "Failed to revoke invitation.",
    };
  }

  await recordAuditLog(auth.ctx, {
    action: "INVITE_REVOKED",
    entity_type: "institution_invite",
    entity_id: existing.id,
    old_data: existing as unknown as Json,
  });

  revalidateAdminPaths();
  return { ok: true, message: `Invitation for ${existing.email} revoked.` };
}

export async function updateProfileAccessAction(input: {
  profile_id: string;
  role: UserRole;
  is_active: boolean;
}): Promise<SettingsActionResult> {
  const auth = await requireInstitutionAdmin();
  if (!auth.ok) return { ok: false, message: auth.message };

  const parsed = updateProfileAccessSchema.safeParse(input);
  if (!parsed.success) {
    return {
      ok: false,
      message: parsed.error.issues[0]?.message ?? "Invalid user access data.",
    };
  }

  const { supabase, profile } = auth.ctx;
  if (parsed.data.profile_id === profile.id) {
    return {
      ok: false,
      message: "You cannot modify your own role or active status.",
    };
  }

  if (
    parsed.data.role === "super_admin" &&
    profile.role !== "super_admin"
  ) {
    return {
      ok: false,
      message: "Only a Super Admin can assign the Super Admin role.",
    };
  }

  const { data: target } = await supabase
    .from("profiles")
    .select("*")
    .eq("id", parsed.data.profile_id)
    .eq("institution_id", profile.institution_id)
    .single();

  if (!target) {
    return { ok: false, message: "User profile not found." };
  }

  if (target.role === "super_admin" && profile.role !== "super_admin") {
    return {
      ok: false,
      message: "Only a Super Admin can modify another Super Admin.",
    };
  }

  const { data: updated, error } = await supabase
    .from("profiles")
    .update({
      role: parsed.data.role,
      is_active: parsed.data.is_active,
    })
    .eq("id", target.id)
    .eq("institution_id", profile.institution_id)
    .select("*")
    .single();

  if (error || !updated) {
    return {
      ok: false,
      message: error?.message ?? "Failed to update user access.",
    };
  }

  await recordAuditLog(auth.ctx, {
    action: "USER_ACCESS_UPDATED",
    entity_type: "profile",
    entity_id: updated.id,
    old_data: {
      role: target.role,
      is_active: target.is_active,
    },
    new_data: {
      role: updated.role,
      is_active: updated.is_active,
    },
  });

  revalidateAdminPaths();
  return {
    ok: true,
    message: `Updated access for ${updated.full_name}.`,
  };
}
