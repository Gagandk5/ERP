import { Suspense } from "react";
import { redirect } from "next/navigation";
import { AuditLogsTable } from "@/components/audit-logs/audit-logs-table";
import { getDashboardContext } from "@/lib/auth/session";
import { isInstitutionAdminRole } from "@/lib/navigation";
import { createClient } from "@/lib/supabase/server";
import type { AuditLogWithActor } from "@/types";

function AuditLogsSkeleton() {
  return (
    <div className="space-y-6">
      <div className="h-8 w-56 animate-pulse rounded-md bg-muted" />
      <div className="h-72 animate-pulse rounded-lg border border-border bg-card" />
    </div>
  );
}

async function AuditLogsContent() {
  const { profile, institution } = await getDashboardContext();

  if (!isInstitutionAdminRole(profile.role)) {
    redirect("/dashboard");
  }

  const supabase = await createClient();

  const { data } = await supabase
    .from("audit_logs")
    .select(
      "*, actor:profiles!audit_logs_user_id_fkey(id, full_name, email, role)"
    )
    .eq("institution_id", institution.id)
    .order("created_at", { ascending: false })
    .limit(250);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight text-foreground">
          Audit Logs
        </h1>
        <p className="text-sm text-muted-foreground">
          Immutable security and activity log for {institution.name} (latest 250
          events).
        </p>
      </div>

      <AuditLogsTable logs={(data ?? []) as AuditLogWithActor[]} />
    </div>
  );
}

export default function AuditLogsPage() {
  return (
    <Suspense fallback={<AuditLogsSkeleton />}>
      <AuditLogsContent />
    </Suspense>
  );
}
