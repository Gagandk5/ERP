import { Suspense } from "react";
import { redirect } from "next/navigation";
import { AttendanceTabs } from "@/components/attendance/attendance-tabs";
import {
  StudentAttendanceView,
  type StudentSubjectSummary,
} from "@/components/attendance/student-attendance-view";
import { getDashboardContext } from "@/lib/auth/session";
import {
  isAttendanceMarkerRole,
  isSubjectAdminRole,
} from "@/lib/navigation";
import { createClient } from "@/lib/supabase/server";
import type {
  AttendanceSessionWithRecords,
  SubjectWithRelations,
} from "@/types";

function AttendanceSkeleton() {
  return (
    <div className="space-y-6">
      <div className="h-8 w-64 animate-pulse rounded-md bg-muted" />
      <div className="h-10 w-80 animate-pulse rounded-md bg-muted" />
      <div className="h-72 animate-pulse rounded-lg border border-border bg-card" />
    </div>
  );
}

async function AttendanceContent() {
  const { profile, institution } = await getDashboardContext();

  if (profile.role === "accountant") {
    redirect("/dashboard");
  }

  const rawThreshold = institution.settings?.min_attendance_percentage;
  const minAttendancePercentage =
    typeof rawThreshold === "number" &&
    Number.isFinite(rawThreshold) &&
    rawThreshold > 0 &&
    rawThreshold <= 100
      ? rawThreshold
      : 75;

  const supabase = await createClient();

  if (profile.role === "student") {
    const { data: linkedStudent } = await supabase
      .from("students")
      .select("*")
      .eq("institution_id", institution.id)
      .eq("profile_id", profile.id)
      .maybeSingle();

    const student =
      linkedStudent ??
      (
        await supabase
          .from("students")
          .select("*")
          .eq("institution_id", institution.id)
          .ilike("email", profile.email)
          .limit(1)
          .maybeSingle()
      ).data;
    let summaries: StudentSubjectSummary[] = [];

    if (student) {
      const [{ data: subjects }, { data: sessions }] = await Promise.all([
        supabase
          .from("subjects")
          .select("*")
          .eq("institution_id", institution.id)
          .order("code", { ascending: true }),
        supabase
          .from("attendance_sessions")
          .select(
            "id, subject_id, records:attendance_records(student_id, status)"
          )
          .eq("institution_id", institution.id),
      ]);

      const subjectLookup = new Map(
        (subjects ?? []).map((s) => [s.id, s])
      );
      const tally = new Map<string, { total: number; attended: number }>();

      for (const session of sessions ?? []) {
        const matchingRecords = (
          session.records as Array<{ student_id: string; status: string }>
        ).filter((r) => r.student_id === student.id);

        if (matchingRecords.length === 0) continue;

        const bucket = tally.get(session.subject_id) ?? {
          total: 0,
          attended: 0,
        };
        for (const rec of matchingRecords) {
          bucket.total += 1;
          if (rec.status === "present" || rec.status === "late") {
            bucket.attended += 1;
          }
        }
        tally.set(session.subject_id, bucket);
      }

      summaries = Array.from(tally.entries()).map(([subjectId, counts]) => {
        const subject = subjectLookup.get(subjectId);
        return {
          subjectId,
          code: subject?.code ?? "SUBJ",
          name: subject?.name ?? "Unknown Subject",
          totalClasses: counts.total,
          attended: counts.attended,
          percentage:
            counts.total > 0
              ? Math.round((counts.attended / counts.total) * 1000) / 10
              : null,
        };
      });
    }

    return (
      <div className="space-y-6">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-foreground">
            My Attendance
          </h1>
          <p className="text-sm text-muted-foreground">
            Read-only attendance summary for {institution.name}.
          </p>
        </div>

        <StudentAttendanceView
          studentName={student?.full_name ?? null}
          rollNumber={student?.roll_number ?? null}
          minAttendancePercentage={minAttendancePercentage}
          summaries={summaries}
        />
      </div>
    );
  }

  if (!isAttendanceMarkerRole(profile.role)) {
    redirect("/dashboard");
  }

  const canManageSubjects = isSubjectAdminRole(profile.role);

  const [batchesRes, programsRes, facultyRes, subjectsRes, studentsRes, sessionsRes] =
    await Promise.all([
      supabase
        .from("batches")
        .select("*")
        .eq("institution_id", institution.id)
        .order("name", { ascending: true }),
      supabase
        .from("programs")
        .select("*")
        .eq("institution_id", institution.id)
        .order("name", { ascending: true }),
      supabase
        .from("faculty")
        .select("*")
        .eq("institution_id", institution.id)
        .eq("is_active", true)
        .order("full_name", { ascending: true }),
      supabase
        .from("subjects")
        .select(
          "*, program:programs(id, name, code, total_semesters), faculty:faculty(id, full_name, employee_code)"
        )
        .eq("institution_id", institution.id)
        .order("semester", { ascending: true })
        .order("code", { ascending: true }),
      supabase
        .from("students")
        .select("*")
        .eq("institution_id", institution.id)
        .order("roll_number", { ascending: true }),
      supabase
        .from("attendance_sessions")
        .select(
          "*, records:attendance_records(id, student_id, status, remarks)"
        )
        .eq("institution_id", institution.id)
        .order("session_date", { ascending: false }),
    ]);

  const todayDate = new Date().toISOString().slice(0, 10);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight text-foreground">
          Attendance &amp; Subjects
        </h1>
        <p className="text-sm text-muted-foreground">
          Mark daily batch attendance, monitor shortage thresholds, and manage
          course subjects for {institution.name}.
        </p>
      </div>

      <AttendanceTabs
        batches={batchesRes.data ?? []}
        programs={programsRes.data ?? []}
        faculty={facultyRes.data ?? []}
        subjects={(subjectsRes.data ?? []) as SubjectWithRelations[]}
        students={studentsRes.data ?? []}
        sessions={(sessionsRes.data ?? []) as AttendanceSessionWithRecords[]}
        minAttendancePercentage={minAttendancePercentage}
        canManageSubjects={canManageSubjects}
        todayDate={todayDate}
      />
    </div>
  );
}

export default function AttendancePage() {
  return (
    <Suspense fallback={<AttendanceSkeleton />}>
      <AttendanceContent />
    </Suspense>
  );
}
