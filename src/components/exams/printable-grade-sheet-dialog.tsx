"use client";

import { Printer } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Separator } from "@/components/ui/separator";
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

export interface GradeSheetSubjectRow {
  subjectId: string;
  subjectCode: string;
  subjectName: string;
  marksObtained: number | null;
  isAbsent: boolean;
}

export interface GradeSheetData {
  studentName: string;
  rollNumber: string;
  batchName?: string;
  exam: ExamWithRelations;
  subjectRows: GradeSheetSubjectRow[];
}

interface PrintableGradeSheetDialogProps {
  gradeSheet: GradeSheetData | null;
  institution: Pick<Institution, "name" | "code" | "affiliation_university">;
  onOpenChange: (open: boolean) => void;
}

export function PrintableGradeSheetDialog({
  gradeSheet,
  institution,
  onOpenChange,
}: PrintableGradeSheetDialogProps) {
  const summary = gradeSheet
    ? computeExamResultSummary(
        gradeSheet.subjectRows.map((r) => ({
          marks_obtained: r.marksObtained,
          is_absent: r.isAbsent,
        })),
        Number(gradeSheet.exam.max_marks),
        Number(gradeSheet.exam.passing_marks)
      )
    : null;

  return (
    <Dialog open={Boolean(gradeSheet)} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-2xl sm:max-w-3xl">
        <DialogHeader className="no-print">
          <DialogTitle>Student Grade Sheet</DialogTitle>
          <DialogDescription>
            Official examination marks statement ready for printing or PDF
            export.
          </DialogDescription>
        </DialogHeader>

        {gradeSheet && summary && (
          <div className="printable-grade-sheet space-y-5 rounded-lg border border-border bg-white p-6 text-slate-900">
            <div className="flex flex-wrap items-start justify-between gap-4">
              <div>
                <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                  Statement of Marks
                </p>
                <h3 className="mt-1 text-xl font-bold tracking-tight text-slate-950">
                  {institution.name}
                </h3>
                {institution.affiliation_university && (
                  <p className="text-xs text-slate-600">
                    Affiliated to {institution.affiliation_university}
                  </p>
                )}
              </div>
              <div className="text-right">
                <p className="text-sm font-semibold text-slate-950">
                  {gradeSheet.exam.name}
                </p>
                <p className="text-xs text-slate-600">
                  {EXAM_TYPE_LABELS[gradeSheet.exam.exam_type]} · AY{" "}
                  {gradeSheet.exam.academic_year?.name ?? "—"}
                </p>
                {gradeSheet.exam.exam_date && (
                  <p className="mt-0.5 font-mono text-xs text-slate-500">
                    Date: {gradeSheet.exam.exam_date}
                  </p>
                )}
              </div>
            </div>

            <Separator className="bg-slate-200" />

            <div className="grid grid-cols-2 gap-4 text-sm sm:grid-cols-3">
              <div>
                <p className="text-xs text-slate-500">Student Name</p>
                <p className="font-medium text-slate-950">
                  {gradeSheet.studentName}
                </p>
              </div>
              <div>
                <p className="text-xs text-slate-500">Roll Number</p>
                <p className="font-mono font-medium text-slate-950">
                  {gradeSheet.rollNumber}
                </p>
              </div>
              <div>
                <p className="text-xs text-slate-500">Program / Semester</p>
                <p className="font-medium text-slate-950">
                  {gradeSheet.exam.program?.code ?? "—"} · Sem{" "}
                  {gradeSheet.exam.semester}
                  {gradeSheet.batchName ? ` (${gradeSheet.batchName})` : ""}
                </p>
              </div>
            </div>

            <div className="overflow-x-auto rounded-md border border-slate-200">
              <Table>
                <TableHeader>
                  <TableRow className="border-slate-200 bg-slate-50">
                    <TableHead className="text-slate-700">Code</TableHead>
                    <TableHead className="text-slate-700">Subject</TableHead>
                    <TableHead className="text-right text-slate-700">
                      Max Marks
                    </TableHead>
                    <TableHead className="text-right text-slate-700">
                      Passing
                    </TableHead>
                    <TableHead className="text-right text-slate-700">
                      Obtained
                    </TableHead>
                    <TableHead className="text-slate-700">Status</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {gradeSheet.subjectRows.length === 0 ? (
                    <TableRow>
                      <TableCell
                        colSpan={6}
                        className="h-20 text-center text-slate-500"
                      >
                        No subject marks recorded for this exam.
                      </TableCell>
                    </TableRow>
                  ) : (
                    gradeSheet.subjectRows.map((row) => {
                      const subjectPassed = isSubjectMarkPassing(
                        {
                          marks_obtained: row.marksObtained,
                          is_absent: row.isAbsent,
                        },
                        Number(gradeSheet.exam.passing_marks)
                      );
                      return (
                        <TableRow
                          key={row.subjectId}
                          className="border-slate-200"
                        >
                          <TableCell className="font-mono text-xs">
                            {row.subjectCode}
                          </TableCell>
                          <TableCell className="font-medium">
                            {row.subjectName}
                          </TableCell>
                          <TableCell className="text-right font-mono text-xs">
                            {Number(gradeSheet.exam.max_marks)}
                          </TableCell>
                          <TableCell className="text-right font-mono text-xs">
                            {Number(gradeSheet.exam.passing_marks)}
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
                                className="border-emerald-500/40 bg-emerald-50 text-emerald-800"
                              >
                                Pass
                              </Badge>
                            ) : (
                              <Badge variant="destructive">Fail</Badge>
                            )}
                          </TableCell>
                        </TableRow>
                      );
                    })
                  )}
                </TableBody>
              </Table>
            </div>

            <div className="grid grid-cols-2 gap-4 rounded-md bg-slate-100 p-4 sm:grid-cols-4">
              <div>
                <p className="text-xs text-slate-500">Total Marks</p>
                <p className="font-mono text-base font-bold text-slate-950">
                  {summary.totalObtained} / {summary.totalMax}
                </p>
              </div>
              <div>
                <p className="text-xs text-slate-500">Percentage</p>
                <p className="font-mono text-base font-bold text-slate-950">
                  {summary.subjectsGraded > 0
                    ? `${summary.overallPercentage.toFixed(1)}%`
                    : "—"}
                </p>
              </div>
              <div>
                <p className="text-xs text-slate-500">Letter Grade</p>
                <p className="text-base font-bold text-slate-950">
                  {summary.letterGrade}
                </p>
              </div>
              <div>
                <p className="text-xs text-slate-500">Final Result</p>
                <p
                  className={
                    summary.passed === true
                      ? "text-base font-bold text-emerald-700"
                      : summary.passed === false
                        ? "text-base font-bold text-red-700"
                        : "text-base font-bold text-slate-700"
                  }
                >
                  {summary.passed === true
                    ? "PASS"
                    : summary.passed === false
                      ? "FAIL"
                      : "PENDING"}
                </p>
              </div>
            </div>

            <p className="text-center text-[11px] text-slate-500">
              System-generated statement of marks · {institution.name} (
              {institution.code})
            </p>
          </div>
        )}

        <DialogFooter className="no-print">
          <Button
            type="button"
            variant="outline"
            onClick={() => onOpenChange(false)}
          >
            Close
          </Button>
          <Button
            type="button"
            onClick={() => window.print()}
            className="gap-1.5"
          >
            <Printer className="size-4" />
            Print Grade Sheet
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
