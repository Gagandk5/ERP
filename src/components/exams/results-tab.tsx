"use client";

import { useMemo, useState } from "react";
import { Download, Printer } from "lucide-react";
import {
  PrintableGradeSheetDialog,
  type GradeSheetData,
  type GradeSheetSubjectRow,
} from "@/components/exams/printable-grade-sheet-dialog";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { computeExamResultSummary } from "@/lib/grades";
import type {
  Batch,
  ExamMarkWithRelations,
  ExamWithRelations,
  Institution,
  Student,
} from "@/types";

interface ResultsTabProps {
  institution: Pick<Institution, "name" | "code" | "affiliation_university">;
  exams: ExamWithRelations[];
  batches: Batch[];
  students: Student[];
  marks: ExamMarkWithRelations[];
}

function escapeCsvCell(value: string | number): string {
  const str = String(value);
  if (/[",\n\r]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

export function ResultsTab({
  institution,
  exams,
  batches,
  students,
  marks,
}: ResultsTabProps) {
  const [examId, setExamId] = useState(exams[0]?.id ?? "");
  const [gradeSheet, setGradeSheet] = useState<GradeSheetData | null>(null);

  const selectedExam = exams.find((e) => e.id === examId) ?? null;

  const eligibleBatches = useMemo(() => {
    if (!selectedExam) return [];
    return batches.filter(
      (b) =>
        b.academic_year_id === selectedExam.academic_year_id &&
        b.program_id === selectedExam.program_id &&
        b.semester === selectedExam.semester
    );
  }, [batches, selectedExam]);

  const [batchId, setBatchId] = useState(() => {
    const firstExam = exams[0];
    if (!firstExam) return "";
    return (
      batches.find(
        (b) =>
          b.academic_year_id === firstExam.academic_year_id &&
          b.program_id === firstExam.program_id &&
          b.semester === firstExam.semester
      )?.id ?? ""
    );
  });

  const activeBatchId = eligibleBatches.some((b) => b.id === batchId)
    ? batchId
    : (eligibleBatches[0]?.id ?? "");

  const selectedBatch =
    eligibleBatches.find((b) => b.id === activeBatchId) ?? null;

  const handleExamChange = (nextExamId: string) => {
    setExamId(nextExamId);
    const nextExam = exams.find((e) => e.id === nextExamId);
    if (!nextExam) {
      setBatchId("");
      return;
    }
    const matchingBatch = batches.find(
      (b) =>
        b.academic_year_id === nextExam.academic_year_id &&
        b.program_id === nextExam.program_id &&
        b.semester === nextExam.semester
    );
    setBatchId(matchingBatch?.id ?? "");
  };

  const tabulationRows = useMemo(() => {
    if (!selectedExam || !activeBatchId) return [];

    const batchStudents = students.filter(
      (s) => s.batch_id === activeBatchId && s.status === "active"
    );

    const marksByStudent = new Map<string, ExamMarkWithRelations[]>();
    for (const mark of marks) {
      if (mark.exam_id !== selectedExam.id) continue;
      const list = marksByStudent.get(mark.student_id) ?? [];
      list.push(mark);
      marksByStudent.set(mark.student_id, list);
    }

    return batchStudents.map((student) => {
      const studentMarks = marksByStudent.get(student.id) ?? [];
      const subjectRows: GradeSheetSubjectRow[] = studentMarks
        .map((m) => ({
          subjectId: m.subject_id,
          subjectCode: m.subject?.code ?? "SUBJ",
          subjectName: m.subject?.name ?? "Unknown Subject",
          marksObtained:
            m.marks_obtained !== null ? Number(m.marks_obtained) : null,
          isAbsent: m.is_absent,
        }))
        .sort((a, b) => a.subjectCode.localeCompare(b.subjectCode));

      const summary = computeExamResultSummary(
        subjectRows.map((r) => ({
          marks_obtained: r.marksObtained,
          is_absent: r.isAbsent,
        })),
        Number(selectedExam.max_marks),
        Number(selectedExam.passing_marks)
      );

      return {
        student,
        subjectRows,
        summary,
      };
    });
  }, [selectedExam, activeBatchId, students, marks]);

  const handleExportCsv = () => {
    if (!selectedExam) return;

    const header = [
      "Roll Number",
      "Student Name",
      "Exam",
      "Batch",
      "Subjects Graded",
      "Total Obtained",
      "Total Max",
      "Overall %",
      "Letter Grade",
      "Result",
    ];

    const lines = [
      header.map(escapeCsvCell).join(","),
      ...tabulationRows.map((row) =>
        [
          row.student.roll_number,
          row.student.full_name,
          selectedExam.name,
          selectedBatch?.name ?? "",
          row.summary.subjectsGraded,
          row.summary.totalObtained,
          row.summary.totalMax,
          row.summary.subjectsGraded > 0
            ? `${row.summary.overallPercentage.toFixed(1)}%`
            : "N/A",
          row.summary.letterGrade,
          row.summary.passed === true
            ? "Pass"
            : row.summary.passed === false
              ? "Fail"
              : "Pending",
        ]
          .map(escapeCsvCell)
          .join(",")
      ),
    ];

    const blob = new Blob([lines.join("\n")], {
      type: "text/csv;charset=utf-8;",
    });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = "exam-results.csv";
    link.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-base font-semibold">
            Results &amp; Grade Sheets
          </h2>
          <p className="text-sm text-muted-foreground">
            Review consolidated exam results, export CSV tabulations, and print
            student grade sheets.
          </p>
        </div>

        <Button
          type="button"
          variant="outline"
          size="sm"
          onClick={handleExportCsv}
          disabled={tabulationRows.length === 0}
          className="gap-1.5"
        >
          <Download className="size-4" />
          Export Results CSV
        </Button>
      </div>

      <div className="grid grid-cols-1 gap-3 rounded-lg border border-border bg-card p-4 sm:grid-cols-2">
        <div className="space-y-1.5">
          <Label htmlFor="res-exam">Exam</Label>
          <Select value={examId} onValueChange={handleExamChange}>
            <SelectTrigger id="res-exam" className="w-full">
              <SelectValue placeholder="Select exam" />
            </SelectTrigger>
            <SelectContent>
              {exams.map((exam) => (
                <SelectItem key={exam.id} value={exam.id}>
                  {exam.name} ({exam.program?.code ?? ""} · Sem {exam.semester})
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>

        <div className="space-y-1.5">
          <Label htmlFor="res-batch">Batch</Label>
          <Select
            value={activeBatchId}
            onValueChange={setBatchId}
            disabled={eligibleBatches.length === 0}
          >
            <SelectTrigger id="res-batch" className="w-full">
              <SelectValue
                placeholder={
                  eligibleBatches.length === 0
                    ? "No matching batches"
                    : "Select batch"
                }
              />
            </SelectTrigger>
            <SelectContent>
              {eligibleBatches.map((batch) => (
                <SelectItem key={batch.id} value={batch.id}>
                  {batch.name}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
      </div>

      <div className="rounded-lg border border-border bg-card">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Roll No</TableHead>
              <TableHead>Student Name</TableHead>
              <TableHead className="text-right">Subjects Graded</TableHead>
              <TableHead className="text-right">Total Marks</TableHead>
              <TableHead className="text-right">Overall %</TableHead>
              <TableHead>Grade</TableHead>
              <TableHead>Result</TableHead>
              <TableHead className="text-right">Grade Sheet</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {tabulationRows.length === 0 ? (
              <TableRow>
                <TableCell
                  colSpan={8}
                  className="h-24 text-center text-muted-foreground"
                >
                  {!selectedExam || !activeBatchId
                    ? "Select an exam and batch to view results."
                    : "No active students in this batch."}
                </TableCell>
              </TableRow>
            ) : (
              tabulationRows.map((row) => (
                <TableRow key={row.student.id}>
                  <TableCell>
                    <Badge variant="outline" className="font-mono">
                      {row.student.roll_number}
                    </Badge>
                  </TableCell>
                  <TableCell className="font-medium">
                    {row.student.full_name}
                  </TableCell>
                  <TableCell className="text-right font-mono text-xs">
                    {row.summary.subjectsGraded}
                  </TableCell>
                  <TableCell className="text-right font-mono text-xs">
                    {row.summary.subjectsGraded > 0
                      ? `${row.summary.totalObtained} / ${row.summary.totalMax}`
                      : "—"}
                  </TableCell>
                  <TableCell className="text-right font-mono text-xs font-semibold">
                    {row.summary.subjectsGraded > 0
                      ? `${row.summary.overallPercentage.toFixed(1)}%`
                      : "—"}
                  </TableCell>
                  <TableCell>
                    <Badge variant="outline" className="font-mono">
                      {row.summary.letterGrade}
                    </Badge>
                  </TableCell>
                  <TableCell>
                    {row.summary.passed === null ? (
                      <Badge
                        variant="outline"
                        className="text-muted-foreground"
                      >
                        Pending
                      </Badge>
                    ) : row.summary.passed ? (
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
                  <TableCell className="text-right">
                    {selectedExam && (
                      <Button
                        size="sm"
                        variant="outline"
                        disabled={row.summary.subjectsGraded === 0}
                        onClick={() =>
                          setGradeSheet({
                            studentName: row.student.full_name,
                            rollNumber: row.student.roll_number,
                            batchName: selectedBatch?.name,
                            exam: selectedExam,
                            subjectRows: row.subjectRows,
                          })
                        }
                        className="gap-1.5"
                      >
                        <Printer className="size-3.5" />
                        Print Grade Sheet
                      </Button>
                    )}
                  </TableCell>
                </TableRow>
              ))
            )}
          </TableBody>
        </Table>
      </div>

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
