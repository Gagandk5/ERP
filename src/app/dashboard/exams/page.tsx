import { Suspense } from "react";
import { redirect } from "next/navigation";
import { ExamsTabs } from "@/components/exams/exams-tabs";
import type { GradeSheetSubjectRow } from "@/components/exams/printable-grade-sheet-dialog";
import {
  StudentExamsView,
  type StudentPublishedExamResult,
} from "@/components/exams/student-exams-view";
import { getDashboardContext } from "@/lib/auth/session";
import { isExamAdminRole, isMarksEntryRole } from "@/lib/navigation";
import { createClient } from "@/lib/supabase/server";
import type { ExamMarkWithRelations, ExamWithRelations } from "@/types";

function ExamsSkeleton() {
  return (
    <div className="space-y-6">
      <div className="h-8 w-56 animate-pulse rounded-md bg-muted" />
      <div className="h-10 w-80 animate-pulse rounded-md bg-muted" />
      <div className="h-72 animate-pulse rounded-lg border border-border bg-card" />
    </div>
  );
}

async function ExamsContent() {
  const { profile, institution } = await getDashboardContext();

  if (profile.role === "accountant") {
    redirect("/dashboard");
  }

  const supabase = await createClient();

  if (profile.role === "student") {
    const { data: linkedStudent } = await supabase
      .from("students")
      .select("*, batch:batches(id, name)")
      .eq("institution_id", institution.id)
      .eq("profile_id", profile.id)
      .maybeSingle();

    const student =
      linkedStudent ??
      (
        await supabase
          .from("students")
          .select("*, batch:batches(id, name)")
          .eq("institution_id", institution.id)
          .ilike("email", profile.email)
          .limit(1)
          .maybeSingle()
      ).data;

    let publishedResults: StudentPublishedExamResult[] = [];

    if (student) {
      const [{ data: examsData }, { data: marksData }] = await Promise.all([
        supabase
          .from("exams")
          .select(
            "*, academic_year:academic_years(id, name, is_current), program:programs(id, name, code, total_semesters)"
          )
          .eq("institution_id", institution.id)
          .eq("status", "published")
          .order("exam_date", { ascending: false })
          .order("created_at", { ascending: false }),
        supabase
          .from("exam_marks")
          .select(
            "*, subject:subjects(id, code, name, credits), student:students(id, roll_number, full_name, batch_id)"
          )
          .eq("institution_id", institution.id)
          .eq("student_id", student.id),
      ]);

      const examsList = (examsData ?? []) as ExamWithRelations[];
      const marksList = (marksData ?? []) as ExamMarkWithRelations[];

      publishedResults = examsList
        .map((exam) => {
          const subjectRows: GradeSheetSubjectRow[] = marksList
            .filter((m) => m.exam_id === exam.id)
            .map((m) => ({
              subjectId: m.subject_id,
              subjectCode: m.subject?.code ?? "SUBJ",
              subjectName: m.subject?.name ?? "Unknown Subject",
              marksObtained:
                m.marks_obtained !== null ? Number(m.marks_obtained) : null,
              isAbsent: m.is_absent,
            }))
            .sort((a, b) => a.subjectCode.localeCompare(b.subjectCode));

          return { exam, subjectRows };
        })
        .filter((entry) => entry.subjectRows.length > 0);
    }

    const batchName =
      student &&
      typeof student.batch === "object" &&
      student.batch !== null &&
      "name" in student.batch
        ? String(student.batch.name)
        : undefined;

    return (
      <div className="space-y-6">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-foreground">
            My Exam Results
          </h1>
          <p className="text-sm text-muted-foreground">
            Published examination results and grade sheets for{" "}
            {institution.name}.
          </p>
        </div>

        <StudentExamsView
          institution={{
            name: institution.name,
            code: institution.code,
            affiliation_university: institution.affiliation_university,
          }}
          studentName={student?.full_name ?? null}
          rollNumber={student?.roll_number ?? null}
          batchName={batchName}
          results={publishedResults}
        />
      </div>
    );
  }

  if (!isMarksEntryRole(profile.role)) {
    redirect("/dashboard");
  }

  const canManageExams = isExamAdminRole(profile.role);

  const [
    examsRes,
    batchesRes,
    subjectsRes,
    studentsRes,
    marksRes,
    academicYearsRes,
    programsRes,
  ] = await Promise.all([
    supabase
      .from("exams")
      .select(
        "*, academic_year:academic_years(id, name, is_current), program:programs(id, name, code, total_semesters)"
      )
      .eq("institution_id", institution.id)
      .order("exam_date", { ascending: false })
      .order("created_at", { ascending: false }),
    supabase
      .from("batches")
      .select("*")
      .eq("institution_id", institution.id)
      .order("name", { ascending: true }),
    supabase
      .from("subjects")
      .select("*")
      .eq("institution_id", institution.id)
      .order("semester", { ascending: true })
      .order("code", { ascending: true }),
    supabase
      .from("students")
      .select("*")
      .eq("institution_id", institution.id)
      .order("roll_number", { ascending: true }),
    supabase
      .from("exam_marks")
      .select(
        "*, subject:subjects(id, code, name, credits), student:students(id, roll_number, full_name, batch_id)"
      )
      .eq("institution_id", institution.id),
    supabase
      .from("academic_years")
      .select("*")
      .eq("institution_id", institution.id)
      .order("start_date", { ascending: false }),
    supabase
      .from("programs")
      .select("*")
      .eq("institution_id", institution.id)
      .order("name", { ascending: true }),
  ]);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight text-foreground">
          Exams &amp; Grade Sheets
        </h1>
        <p className="text-sm text-muted-foreground">
          Create examinations, record subject marks, publish results, and print
          grade sheets for {institution.name}.
        </p>
      </div>

      <ExamsTabs
        institution={{
          name: institution.name,
          code: institution.code,
          affiliation_university: institution.affiliation_university,
        }}
        exams={(examsRes.data ?? []) as ExamWithRelations[]}
        batches={batchesRes.data ?? []}
        subjects={subjectsRes.data ?? []}
        students={studentsRes.data ?? []}
        marks={(marksRes.data ?? []) as ExamMarkWithRelations[]}
        academicYears={academicYearsRes.data ?? []}
        programs={programsRes.data ?? []}
        canManageExams={canManageExams}
      />
    </div>
  );
}

export default function ExamsPage() {
  return (
    <Suspense fallback={<ExamsSkeleton />}>
      <ExamsContent />
    </Suspense>
  );
}
