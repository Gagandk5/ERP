"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import { onboardInstitutionSchema } from "@/lib/validations/onboarding";

export interface OnboardingResult {
  ok: boolean;
  message: string;
}

const inviteIdSchema = z.object({
  inviteId: z.string().uuid("Invalid invitation identifier."),
});

export async function onboardInstitutionAction(input: {
  institutionName: string;
  institutionCode: string;
  affiliation?: string;
  fullName: string;
  phone?: string;
}): Promise<OnboardingResult> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return { ok: false, message: "Please sign in before onboarding." };
  }

  const parsed = onboardInstitutionSchema.safeParse(input);
  if (!parsed.success) {
    return {
      ok: false,
      message: parsed.error.issues[0]?.message ?? "Invalid onboarding details.",
    };
  }

  const { error } = await supabase.rpc("onboard_institution", {
    p_institution_name: parsed.data.institutionName,
    p_institution_code: parsed.data.institutionCode,
    p_affiliation: parsed.data.affiliation ?? "",
    p_full_name: parsed.data.fullName,
    p_phone: parsed.data.phone ?? "",
  });

  if (error) {
    if (error.code === "23505") {
      return {
        ok: false,
        message: "This institution short code is already in use.",
      };
    }
    return {
      ok: false,
      message: error.message || "Failed to onboard institution.",
    };
  }

  revalidatePath("/dashboard");
  revalidatePath("/onboarding");

  return {
    ok: true,
    message: "Institution onboarded successfully. Redirecting to dashboard...",
  };
}

export async function acceptInviteAction(input: {
  inviteId: string;
}): Promise<OnboardingResult> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return { ok: false, message: "Please sign in before accepting an invite." };
  }

  const parsed = inviteIdSchema.safeParse(input);
  if (!parsed.success) {
    return {
      ok: false,
      message: parsed.error.issues[0]?.message ?? "Invalid invitation.",
    };
  }

  const { error } = await supabase.rpc("accept_institution_invite", {
    p_invite_id: parsed.data.inviteId,
  });

  if (error) {
    return {
      ok: false,
      message: error.message || "Unable to accept invitation.",
    };
  }

  revalidatePath("/dashboard");
  revalidatePath("/onboarding");

  return {
    ok: true,
    message: "Invitation accepted. Entering dashboard...",
  };
}
