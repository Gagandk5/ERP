import { cache } from "react";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import type { AcademicYear, Institution, Profile } from "@/types";

export interface DashboardContext {
  profile: Profile;
  institution: Institution;
  activeAcademicYear: AcademicYear | null;
}

/**
 * Loads the authenticated user's profile, institution, and active academic year
 * for dashboard routes. Deduplicated per request via React cache().
 */
export const getDashboardContext = cache(async (): Promise<DashboardContext> => {
  if (
    !process.env.NEXT_PUBLIC_SUPABASE_URL ||
    !process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY
  ) {
    redirect("/login");
  }

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    redirect("/login");
  }

  const { data: profile } = await supabase
    .from("profiles")
    .select("*")
    .eq("id", user.id)
    .maybeSingle();

  if (!profile) {
    redirect("/onboarding");
  }

  if (!profile.is_active) {
    redirect("/login");
  }

  const [{ data: institution }, { data: activeAcademicYear }] =
    await Promise.all([
      supabase
        .from("institutions")
        .select("*")
        .eq("id", profile.institution_id)
        .single(),
      supabase
        .from("academic_years")
        .select("*")
        .eq("institution_id", profile.institution_id)
        .eq("is_current", true)
        .maybeSingle(),
    ]);

  if (!institution) {
    redirect("/login");
  }

  return {
    profile,
    institution,
    activeAcademicYear: activeAcademicYear ?? null,
  };
});
