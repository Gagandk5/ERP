"use client";

import { useState } from "react";
import { Printer } from "lucide-react";
import {
  PrintableGradeSheetDialog,
  type GradeSheetData,
  type GradeSheetSubjectRow,
} from "@/components/exams/printable-grade-sheet-dialog";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { computeExamResultSummary, isSubjectMarkPassing } from "@/lib/grades";
import { EXAM_TYPE_LABELS } from "@/lib/validations/exams";
import type { ExamWithRelations, Institution } from "@/types";

export interface StudentPublishedExamResult {
  exam: ExamWithRelations;
  subjectRows: GradeSheetSubjectRow[];
}

interface StudentExamsViewProps {
  institution: Pick<Institution, "name" | "code" | "affiliation_university">;
  studentName: string | null;
  rollNumber: string | null;
  batchName?: string;
  results: StudentPublishedExamResult[];
}

export function StudentExamsView({
  institution,
  studentName,
  rollNumber,
  batchName,
  results,
}: StudentExamsViewProps) {
  const [gradeSheet, setGradeSheet] = useState<GradeSheetData | null>(null);

  if (!studentName || !rollNumber) {
    return (
      <Card>
        <CardHeader>
          <CardTitle className="text-base">My Exam Results</CardTitle>
          <CardDescription>
            Your user account is not yet linked to a student enrollment record.
            Contact your administrator to link your profile.
          </CardDescription>
        </CardHeader>
      </Card>
    );
  }

  if (results.length === 0) {
    return (
      <Card>
        <CardHeader>
          <CardTitle className="text-base">
            {studentName} ({rollNumber})
          </CardTitle>
          <CardDescription>
            No published exam results are available for your profile yet.
          </CardDescription>
        </CardHeader>
      </Card>
    );
  }

  return (
    <div className="space-y-6">
      {results.map(({ exam, subjectRows }) => {
        const summary = computeExamResultSummary(
          subjectRows.map((r) => ({
            marks_obtained: r.marksObtained,
            is_absent: r.isAbsent,
          })),
          Number(exam.max_marks),
          Number(exam.passing_marks)
        );

        return (
          <Card key={exam.id}>
            <CardHeader className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <div className="flex flex-wrap items-center gap-2">
                  <CardTitle className="text-lg">{exam.name}</CardTitle>
                  <Badge variant="outline">
                    {EXAM_TYPE_LABELS[exam.exam_type]}
                  </Badge>
                  {summary.passed === true ? (
                    <Badge
                      variant="outline"
                      className="border-emerald-500/40 bg-emerald-50 text-emerald-800 dark:bg-emerald-950/40 dark:text-emerald-300"
                    >
                      Pass ({summary.letterGrade})
                    </Badge>
                  ) : summary.passed === false ? (
                    <Badge variant="destructive">
                      Fail ({summary.letterGrade})
                    </Badge>
                  ) : null}
                </div>
                <CardDescription>
                  AY {exam.academic_year?.name ?? "—"} ·{" "}
                  {exam.program?.code ?? ""} Sem {exam.semester} · Overall:{" "}
                  {summary.totalObtained}/{summary.totalMax} (
                  {summary.overallPercentage.toFixed(1)}%)
                </CardDescription>
              </div>

              <Button
                size="sm"
                variant="outline"
                onClick={() =>
                  setGradeSheet({
                    studentName,
                    rollNumber,
                    batchName,
                    exam,
                    subjectRows,
                  })
                }
                className="gap-1.5"
              >
                <Printer className="size-4" />
                View / Print Grade Sheet
              </Button>
            </CardHeader>
            <CardContent>
              <div className="rounded-lg border border-border">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Code</TableHead>
                      <TableHead>Subject</TableHead>
                      <TableHead className="text-right">Max</TableHead>
                      <TableHead className="text-right">Passing</TableHead>
                      <TableHead className="text-right">Obtained</TableHead>
                      <TableHead>Status</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {subjectRows.map((row) => {
                      const subjectPassed = isSubjectMarkPassing(
                        {
                          marks_obtained: row.marksObtained,
                          is_absent: row.isAbsent,
                        },
                        Number(exam.passing_marks)
                      );
                      return (
                        <TableRow key={row.subjectId}>
                          <TableCell>
                            <Badge variant="outline" className="font-mono">
                              {row.subjectCode}
                            </Badge>
                          </TableCell>
                          <TableCell className="font-medium">
                            {row.subjectName}
                          </TableCell>
                          <TableCell className="text-right font-mono text-xs">
                            {Number(exam.max_marks)}
                          </TableCell>
                          <TableCell className="text-right font-mono text-xs">
                            {Number(exam.passing_marks)}
                          </TableCell>
                          <TableCell className="text-right font-mono text-xs font-semibold">
                            {row.isAbsent
                              ? "AB"
                              : row.marksObtained !== null
                                ? row.marksObtained
                                : "—"}
                          </TableCell>
                          <TableCell>
                            {row.isAbsent ? (
                              <Badge variant="destructive">Absent</Badge>
                            ) : subjectPassed ? (
                              <Badge
                                variant="outline"
                                className="border-emerald-500/40 bg-emerald-50 text-emerald-800 dark:bg-emerald-950/40 dark:text-emerald-300"
                              >
                                Pass
                              </Badge>
                            ) : (
                              <Badge variant="destructive">Fail</Badge>
                            )}
                          </TableCell>
                        </TableRow>
                      );
                    })}
                  </TableBody>
                </Table>
              </div>
            </CardContent>
          </Card>
        );
      })}

      <PrintableGradeSheetDialog
        gradeSheet={gradeSheet}
        institution={institution}
        onOpenChange={(open) => {
          if (!open) setGradeSheet(null);
        }}
      />
    </div>
  );
}
