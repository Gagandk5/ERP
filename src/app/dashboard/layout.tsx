import { Suspense } from "react";
import { DashboardShell } from "@/components/dashboard/dashboard-shell";
import { getDashboardContext } from "@/lib/auth/session";

function DashboardShellSkeleton() {
  return (
    <div className="min-h-screen bg-background md:pl-64">
      <div className="h-16 border-b border-border bg-card px-6" />
      <div className="p-6">
        <div className="h-8 w-48 animate-pulse rounded-md bg-muted" />
      </div>
    </div>
  );
}

async function AuthenticatedDashboardLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const { profile, institution, activeAcademicYear } =
    await getDashboardContext();

  return (
    <DashboardShell
      profile={profile}
      institution={institution}
      activeAcademicYear={activeAcademicYear}
    >
      {children}
    </DashboardShell>
  );
}

export default function DashboardLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <Suspense fallback={<DashboardShellSkeleton />}>
      <AuthenticatedDashboardLayout>{children}</AuthenticatedDashboardLayout>
    </Suspense>
  );
}
