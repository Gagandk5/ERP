import { Suspense } from "react";
import { redirect } from "next/navigation";
import { SettingsTabs } from "@/components/settings/settings-tabs";
import { getDashboardContext } from "@/lib/auth/session";
import { isInstitutionAdminRole } from "@/lib/navigation";
import { createClient } from "@/lib/supabase/server";

function SettingsSkeleton() {
  return (
    <div className="space-y-6">
      <div className="h-8 w-56 animate-pulse rounded-md bg-muted" />
      <div className="h-10 w-72 animate-pulse rounded-md bg-muted" />
      <div className="h-72 animate-pulse rounded-lg border border-border bg-card" />
    </div>
  );
}

async function SettingsContent() {
  const { profile, institution } = await getDashboardContext();

  if (!isInstitutionAdminRole(profile.role)) {
    redirect("/dashboard");
  }

  const supabase = await createClient();

  const [profilesRes, invitesRes] = await Promise.all([
    supabase
      .from("profiles")
      .select("*")
      .eq("institution_id", institution.id)
      .order("created_at", { ascending: true }),
    supabase
      .from("institution_invites")
      .select("*")
      .eq("institution_id", institution.id)
      .order("created_at", { ascending: false }),
  ]);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight text-foreground">
          Institution Settings &amp; Access
        </h1>
        <p className="text-sm text-muted-foreground">
          Configure campus rules, attendance thresholds, and user invitations
          for {institution.name}.
        </p>
      </div>

      <SettingsTabs
        currentUser={profile}
        institution={institution}
        profiles={profilesRes.data ?? []}
        invites={invitesRes.data ?? []}
      />
    </div>
  );
}

export default function SettingsPage() {
  return (
    <Suspense fallback={<SettingsSkeleton />}>
      <SettingsContent />
    </Suspense>
  );
}
