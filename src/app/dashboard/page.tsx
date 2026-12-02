import { Suspense } from "react";
import Link from "next/link";
import {
  AlertTriangle,
  Building,
  Calendar,
  ClipboardCheck,
  CreditCard,
  GraduationCap,
  Layers,
  UserCheck,
  Users,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { getDashboardContext } from "@/lib/auth/session";
import { formatCurrency, roundCurrency } from "@/lib/format";
import {
  isAcademicAdminRole,
  isAttendanceMarkerRole,
  isFeeAdminRole,
  isPeopleAdminRole,
  ROLE_LABELS,
} from "@/lib/navigation";
import { createClient } from "@/lib/supabase/server";

function OverviewSkeleton() {
  return (
    <div className="space-y-6">
      <div className="h-8 w-56 animate-pulse rounded-md bg-muted" />
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {Array.from({ length: 6 }).map((_, i) => (
          <div
            key={i}
            className="h-32 animate-pulse rounded-xl border border-border bg-card"
          />
        ))}
      </div>
    </div>
  );
}

async function DashboardOverviewContent() {
  const { profile, institution, activeAcademicYear } =
    await getDashboardContext();
  const supabase = await createClient();

  const canManageAcademics = isAcademicAdminRole(profile.role);
  const canManagePeople = isPeopleAdminRole(profile.role);
  const canMarkAttendance = isAttendanceMarkerRole(profile.role);
  const canViewFeesSummary = isFeeAdminRole(profile.role);

  const [
    departmentsRes,
    programsRes,
    batchesRes,
    studentsRes,
    facultyRes,
    attendanceRecordsRes,
    feeInvoicesRes,
  ] = await Promise.all([
    supabase
      .from("departments")
      .select("id", { count: "exact", head: true })
      .eq("institution_id", institution.id),
    supabase
      .from("programs")
      .select("id", { count: "exact", head: true })
      .eq("institution_id", institution.id),
    supabase
      .from("batches")
      .select("id", { count: "exact", head: true })
      .eq("institution_id", institution.id),
    supabase
      .from("students")
      .select("id", { count: "exact", head: true })
      .eq("institution_id", institution.id),
    supabase
      .from("faculty")
      .select("id", { count: "exact", head: true })
      .eq("institution_id", institution.id),
    supabase
      .from("attendance_records")
      .select("status")
      .eq("institution_id", institution.id),
    canViewFeesSummary
      ? supabase
          .from("fee_invoices")
          .select("amount_due, discount_amount, amount_paid, status")
          .eq("institution_id", institution.id)
      : Promise.resolve({ data: null }),
  ]);

  const totalDepartments = departmentsRes.count ?? 0;
  const totalPrograms = programsRes.count ?? 0;
  const totalBatches = batchesRes.count ?? 0;
  const totalStudents = studentsRes.count ?? 0;
  const totalFaculty = facultyRes.count ?? 0;

  const attendanceRows = attendanceRecordsRes.data ?? [];
  const totalAttendanceRecords = attendanceRows.length;
  const attendedCount = attendanceRows.filter(
    (row) => row.status === "present" || row.status === "late"
  ).length;
  const averageAttendanceLabel =
    totalAttendanceRecords > 0
      ? `${(Math.round((attendedCount / totalAttendanceRecords) * 1000) / 10).toFixed(1)}%`
      : "N/A";

  const feeRows = feeInvoicesRes.data ?? [];
  let totalCollected = 0;
  let pendingBalance = 0;
  for (const inv of feeRows) {
    totalCollected += Number(inv.amount_paid) || 0;
    if (inv.status !== "waived") {
      const remaining = Math.max(
        (Number(inv.amount_due) || 0) -
          (Number(inv.discount_amount) || 0) -
          (Number(inv.amount_paid) || 0),
        0
      );
      pendingBalance += remaining;
    }
  }
  totalCollected = roundCurrency(totalCollected);
  pendingBalance = roundCurrency(pendingBalance);

  const statCards = [
    {
      title: "Total Students",
      value: String(totalStudents),
      subtitle: "Enrolled student records",
      icon: Users,
    },
    {
      title: "Total Faculty",
      value: String(totalFaculty),
      subtitle: "Teaching staff profiles",
      icon: UserCheck,
    },
    {
      title: "Average Attendance %",
      value: averageAttendanceLabel,
      subtitle:
        totalAttendanceRecords > 0
          ? `Across ${totalAttendanceRecords} marked record${totalAttendanceRecords === 1 ? "" : "s"}`
          : "No attendance sessions marked yet",
      icon: ClipboardCheck,
    },
    {
      title: "Total Departments",
      value: String(totalDepartments),
      subtitle: "Configured academic departments",
      icon: Building,
    },
    {
      title: "Total Programs",
      value: String(totalPrograms),
      subtitle: "Degree & diploma offerings",
      icon: GraduationCap,
    },
    {
      title: "Total Batches",
      value: String(totalBatches),
      subtitle: "Active & historical sections",
      icon: Layers,
    },
  ];

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-foreground">
            Institution Overview
          </h1>
          <p className="text-sm text-muted-foreground">
            Signed in as {profile.full_name} ({ROLE_LABELS[profile.role]}) ·{" "}
            {institution.name}
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          {canViewFeesSummary && (
            <Button asChild variant="outline" size="sm">
              <Link href="/dashboard/fees">Fees &amp; Billing</Link>
            </Button>
          )}
          {canMarkAttendance && (
            <Button asChild variant="outline" size="sm">
              <Link href="/dashboard/attendance">Attendance</Link>
            </Button>
          )}
          {canManagePeople && (
            <Button asChild variant="outline" size="sm">
              <Link href="/dashboard/people">People Directory</Link>
            </Button>
          )}
          {canManageAcademics && (
            <Button asChild size="sm">
              <Link href="/dashboard/academics">Configure Academics</Link>
            </Button>
          )}
        </div>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {statCards.map((stat) => {
          const Icon = stat.icon;
          return (
            <Card key={stat.title}>
              <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                <CardTitle className="text-sm font-medium text-muted-foreground">
                  {stat.title}
                </CardTitle>
                <Icon className="size-4 text-muted-foreground" />
              </CardHeader>
              <CardContent>
                <div className="text-2xl font-semibold tracking-tight">
                  {stat.value}
                </div>
                <p className="mt-1 text-xs text-muted-foreground">
                  {stat.subtitle}
                </p>
              </CardContent>
            </Card>
          );
        })}

        {canViewFeesSummary && (
          <Card className="sm:col-span-2 lg:col-span-3">
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <div>
                <CardTitle className="text-sm font-medium text-muted-foreground">
                  Fee Collection
                </CardTitle>
                <CardDescription>
                  Institution-wide billing and collection summary
                </CardDescription>
              </div>
              <CreditCard className="size-4 text-muted-foreground" />
            </CardHeader>
            <CardContent className="flex flex-wrap items-center justify-between gap-4">
              <div className="flex flex-wrap gap-8">
                <div>
                  <p className="text-xs text-muted-foreground">
                    Total Collected
                  </p>
                  <p className="text-2xl font-semibold tracking-tight text-emerald-700 dark:text-emerald-400">
                    {formatCurrency(totalCollected)}
                  </p>
                </div>
                <div>
                  <p className="text-xs text-muted-foreground">
                    Pending Balance
                  </p>
                  <p className="text-2xl font-semibold tracking-tight">
                    {formatCurrency(pendingBalance)}
                  </p>
                </div>
              </div>
              <Button asChild variant="outline" size="sm">
                <Link href="/dashboard/fees">Open Fee Desk</Link>
              </Button>
            </CardContent>
          </Card>
        )}

        <Card className="sm:col-span-2 lg:col-span-3">
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground">
              Active Academic Year
            </CardTitle>
            {activeAcademicYear ? (
              <Calendar className="size-4 text-muted-foreground" />
            ) : (
              <AlertTriangle className="size-4 text-amber-600 dark:text-amber-400" />
            )}
          </CardHeader>
          <CardContent>
            {activeAcademicYear ? (
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <span className="text-2xl font-semibold tracking-tight">
                    {activeAcademicYear.name}
                  </span>
                  <Badge variant="secondary" className="text-xs">
                    Current
                  </Badge>
                </div>
                <p className="text-xs text-muted-foreground">
                  {activeAcademicYear.start_date} to{" "}
                  {activeAcademicYear.end_date}
                </p>
              </div>
            ) : (
              <div>
                <div className="text-lg font-semibold tracking-tight text-amber-700 dark:text-amber-300">
                  No Active Year
                </div>
                <p className="mt-1 text-xs text-muted-foreground">
                  Set a current academic year in Academics.
                </p>
              </div>
            )}
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">Academic Configuration</CardTitle>
          <CardDescription>
            Manage academic years, departments, programs, and batches for{" "}
            {institution.name}.
          </CardDescription>
        </CardHeader>
        <CardContent className="flex flex-wrap items-center justify-between gap-4">
          <div className="text-sm text-muted-foreground">
            {canManageAcademics
              ? "You have administrative permissions to configure academic structure and switch the active academic year."
              : "You have read-only access to the institution's academic structure."}
          </div>
          <Button asChild variant="outline" size="sm">
            <Link href="/dashboard/academics">
              {canManageAcademics ? "Manage Academics" : "View Academics"}
            </Link>
          </Button>
        </CardContent>
      </Card>
    </div>
  );
}

export default function DashboardPage() {
  return (
    <Suspense fallback={<OverviewSkeleton />}>
      <DashboardOverviewContent />
    </Suspense>
  );
}
