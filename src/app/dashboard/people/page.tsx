import { Suspense } from "react";
import { redirect } from "next/navigation";
import { PeopleTabs } from "@/components/people/people-tabs";
import { getDashboardContext } from "@/lib/auth/session";
import { isPeopleAdminRole } from "@/lib/navigation";
import { createClient } from "@/lib/supabase/server";
import type { FacultyWithDepartment, StudentWithBatch } from "@/types";

function PeopleSkeleton() {
  return (
    <div className="space-y-6">
      <div className="h-8 w-56 animate-pulse rounded-md bg-muted" />
      <div className="h-10 w-64 animate-pulse rounded-md bg-muted" />
      <div className="h-64 animate-pulse rounded-lg border border-border bg-card" />
    </div>
  );
}

async function PeopleContent() {
  const { profile, institution } = await getDashboardContext();

  if (!isPeopleAdminRole(profile.role)) {
    redirect("/dashboard");
  }

  const supabase = await createClient();

  const [studentsRes, facultyRes, batchesRes, departmentsRes] =
    await Promise.all([
      supabase
        .from("students")
        .select("*, batch:batches(id, name)")
        .eq("institution_id", institution.id)
        .order("roll_number", { ascending: true }),
      supabase
        .from("faculty")
        .select("*, department:departments(id, name, code)")
        .eq("institution_id", institution.id)
        .order("employee_code", { ascending: true }),
      supabase
        .from("batches")
        .select("*")
        .eq("institution_id", institution.id)
        .order("name", { ascending: true }),
      supabase
        .from("departments")
        .select("*")
        .eq("institution_id", institution.id)
        .order("name", { ascending: true }),
    ]);

  const students = (studentsRes.data ?? []) as StudentWithBatch[];
  const faculty = (facultyRes.data ?? []) as FacultyWithDepartment[];
  const batches = batchesRes.data ?? [];
  const departments = departmentsRes.data ?? [];

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight text-foreground">
          People Directory
        </h1>
        <p className="text-sm text-muted-foreground">
          Manage student and faculty records for {institution.name}.
        </p>
      </div>

      <PeopleTabs
        students={students}
        faculty={faculty}
        batches={batches}
        departments={departments}
      />
    </div>
  );
}

export default function PeoplePage() {
  return (
    <Suspense fallback={<PeopleSkeleton />}>
      <PeopleContent />
    </Suspense>
  );
}
