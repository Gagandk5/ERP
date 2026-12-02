import { Suspense } from "react";
import { redirect } from "next/navigation";
import { AcademicsTabs } from "@/components/academics/academics-tabs";
import { getDashboardContext } from "@/lib/auth/session";
import { isAcademicAdminRole } from "@/lib/navigation";
import { createClient } from "@/lib/supabase/server";
import type { BatchWithRelations, ProgramWithDepartment } from "@/types";

function AcademicsSkeleton() {
  return (
    <div className="space-y-6">
      <div className="h-8 w-64 animate-pulse rounded-md bg-muted" />
      <div className="h-10 w-96 animate-pulse rounded-md bg-muted" />
      <div className="h-64 animate-pulse rounded-lg border border-border bg-card" />
    </div>
  );
}

async function AcademicsContent() {
  const { profile, institution } = await getDashboardContext();

  if (profile.role === "accountant") {
    redirect("/dashboard");
  }

  const canManage = isAcademicAdminRole(profile.role);
  const supabase = await createClient();

  const [yearsRes, deptsRes, programsRes, batchesRes] = await Promise.all([
    supabase
      .from("academic_years")
      .select("*")
      .eq("institution_id", institution.id)
      .order("start_date", { ascending: false }),
    supabase
      .from("departments")
      .select("*")
      .eq("institution_id", institution.id)
      .order("name", { ascending: true }),
    supabase
      .from("programs")
      .select("*, department:departments(id, name, code)")
      .eq("institution_id", institution.id)
      .order("name", { ascending: true }),
    supabase
      .from("batches")
      .select(
        "*, program:programs(id, name, code, total_semesters), academic_year:academic_years(id, name, is_current)"
      )
      .eq("institution_id", institution.id)
      .order("created_at", { ascending: false }),
  ]);

  const academicYears = yearsRes.data ?? [];
  const departments = deptsRes.data ?? [];
  const programs = (programsRes.data ?? []) as ProgramWithDepartment[];
  const batches = (batchesRes.data ?? []) as BatchWithRelations[];

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight text-foreground">
          Academic Structure
        </h1>
        <p className="text-sm text-muted-foreground">
          Configure academic years, departments, programs, and batches for{" "}
          {institution.name}.
        </p>
      </div>

      <AcademicsTabs
        academicYears={academicYears}
        departments={departments}
        programs={programs}
        batches={batches}
        canManage={canManage}
      />
    </div>
  );
}

export default function AcademicsPage() {
  return (
    <Suspense fallback={<AcademicsSkeleton />}>
      <AcademicsContent />
    </Suspense>
  );
}
