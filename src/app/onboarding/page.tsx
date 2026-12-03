import { Suspense } from "react";
import { redirect } from "next/navigation";
import { OnboardingForm } from "@/components/onboarding/onboarding-form";
import { createClient } from "@/lib/supabase/server";
import type { PendingInviteInfo } from "@/types";

function OnboardingSkeleton() {
  return (
    <div className="w-full max-w-xl space-y-4">
      <div className="h-9 w-36 animate-pulse rounded-md bg-muted" />
      <div className="h-96 animate-pulse rounded-xl border border-border bg-card" />
    </div>
  );
}

async function OnboardingGate() {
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
    .select("id")
    .eq("id", user.id)
    .maybeSingle();

  if (profile) {
    redirect("/dashboard");
  }

  const { data: inviteData } = await supabase.rpc("get_my_pending_invite");
  const pendingInvite =
    inviteData && typeof inviteData === "object" && !Array.isArray(inviteData)
      ? (inviteData as unknown as PendingInviteInfo)
      : null;

  return (
    <OnboardingForm
      userEmail={user.email ?? ""}
      pendingInvite={pendingInvite}
    />
  );
}

export default function OnboardingPage() {
  return (
    <main className="flex flex-1 items-center justify-center bg-background px-4 py-12">
      <Suspense fallback={<OnboardingSkeleton />}>
        <OnboardingGate />
      </Suspense>
    </main>
  );
}
