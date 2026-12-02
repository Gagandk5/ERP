"use client";

import { useMemo, useState, useTransition } from "react";
import { Save } from "lucide-react";
import { toast } from "sonner";
import { saveExamMarksAction } from "@/app/dashboard/exams/actions";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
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
import { isSubjectMarkPassing } from "@/lib/grades";
import type {
  Batch,
  ExamMarkWithRelations,
  ExamWithRelations,
  Student,
  Subject,
} from "@/types";

interface MarksEntryTabProps {
  exams: ExamWithRelations[];
  batches: Batch[];
  subjects: Subject[];
  students: Student[];
  marks: ExamMarkWithRelations[];
}

interface MarksSheetRowState {
  marks: string;
  isAbsent: boolean;
  remarks: string;
}

interface MarksEntrySheetProps {
  exam: ExamWithRelations;
  batchId: string;
  subjectId: string;
  batchStudents: Student[];
  existingMarks: ExamMarkWithRelations[];
}

function MarksEntrySheet({
  exam,
  batchId,
  subjectId,
  batchStudents,
  existingMarks,
}: MarksEntrySheetProps) {
  const [rowsState, setRowsState] = useState<
    Record<string, MarksSheetRowState>
  >(() => {
    const existingByStudent = new Map(
      existingMarks.map((m) => [m.student_id, m])
    );
    const initial: Record<string, MarksSheetRowState> = {};
    for (const student of batchStudents) {
      const existing = existingByStudent.get(student.id);
      initial[student.id] = {
        marks:
          existing && !existing.is_absent && existing.marks_obtained !== null
            ? String(existing.marks_obtained)
            : "",
        isAbsent: existing?.is_absent ?? false,
        remarks: existing?.remarks ?? "",
      };
    }
    return initial;
  });
  const [isPending, startTransition] = useTransition();

  const maxMarks = Number(exam.max_marks);
  const passingMarks = Number(exam.passing_marks);

  const handleSave = () => {
    for (const student of batchStudents) {
      const row = rowsState[student.id];
      if (!row?.isAbsent) {
        if (row.marks.trim() === "") {
          toast.error(
            `Enter marks for ${student.full_name} (${student.roll_number}) or mark as Absent.`
          );
          return;
        }
        const num = Number(row.marks);
        if (!Number.isFinite(num) || num < 0 || num > maxMarks) {
          toast.error(
            `Marks for ${student.full_name} must be between 0 and ${maxMarks}.`
          );
          return;
        }
      }
    }

    startTransition(async () => {
      const result = await saveExamMarksAction({
        exam_id: exam.id,
        subject_id: subjectId,
        batch_id: batchId,
        entries: batchStudents.map((student) => {
          const row = rowsState[student.id];
          return {
            student_id: student.id,
            is_absent: row.isAbsent,
            marks_obtained: row.isAbsent ? null : Number(row.marks),
            remarks: row.remarks,
          };
        }),
      });

      if (result.ok) {
        toast.success(result.message);
      } else {
        toast.error(result.message);
      }
    });
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
          <Badge variant="outline">Max Marks: {maxMarks}</Badge>
          <Badge variant="outline">Passing Marks: {passingMarks}</Badge>
          <Badge variant="secondary">
            Active Students: {batchStudents.length}
          </Badge>
        </div>

        <Button
          type="button"
          size="sm"
          onClick={handleSave}
          disabled={batchStudents.length === 0 || isPending}
          className="gap-1.5"
        >
          <Save className="size-4" />
          {isPending ? "Saving..." : "Save Marks"}
        </Button>
      </div>

      <div className="rounded-lg border border-border bg-card">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Roll No</TableHead>
              <TableHead>Student Name</TableHead>
              <TableHead className="w-36">Marks (0–{maxMarks})</TableHead>
              <TableHead className="w-24">Absent</TableHead>
              <TableHead>Status</TableHead>
              <TableHead>Remarks</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {batchStudents.length === 0 ? (
              <TableRow>
                <TableCell
                  colSpan={6}
                  className="h-24 text-center text-muted-foreground"
                >
                  No active students enrolled in this batch.
                </TableCell>
              </TableRow>
            ) : (
              batchStudents.map((student) => {
                const row = rowsState[student.id] ?? {
                  marks: "",
                  isAbsent: false,
                  remarks: "",
                };
                const numericMarks =
                  row.marks.trim() !== "" && Number.isFinite(Number(row.marks))
                    ? Number(row.marks)
                    : null;
                const invalidMarks =
                  !row.isAbsent &&
                  numericMarks !== null &&
                  (numericMarks < 0 || numericMarks > maxMarks);
                const passed =
                  !row.isAbsent &&
                  numericMarks !== null &&
                  !invalidMarks &&
                  isSubjectMarkPassing(
                    { marks_obtained: numericMarks, is_absent: false },
                    passingMarks
                  );

                return (
                  <TableRow key={student.id}>
                    <TableCell>
                      <Badge variant="outline" className="font-mono">
                        {student.roll_number}
                      </Badge>
                    </TableCell>
                    <TableCell className="font-medium">
                      {student.full_name}
                    </TableCell>
                    <TableCell>
                      <Input
                        type="number"
                        step="0.5"
                        min={0}
                        max={maxMarks}
                        disabled={row.isAbsent}
                        value={row.isAbsent ? "" : row.marks}
                        placeholder={row.isAbsent ? "Absent" : "0"}
                        aria-invalid={invalidMarks}
                        onChange={(e) =>
                          setRowsState((prev) => ({
                            ...prev,
                            [student.id]: {
                              ...row,
                              marks: e.target.value,
                            },
                          }))
                        }
                        className="h-8 font-mono text-xs"
                      />
                    </TableCell>
                    <TableCell>
                      <label className="flex items-center gap-2 text-xs">
                        <input
                          type="checkbox"
                          checked={row.isAbsent}
                          onChange={(e) => {
                            const checked = e.target.checked;
                            setRowsState((prev) => ({
                              ...prev,
                              [student.id]: {
                                ...row,
                                isAbsent: checked,
                                marks: checked ? "" : row.marks,
                              },
                            }));
                          }}
                          className="size-4 rounded border-input accent-primary"
                        />
                        <span>AB</span>
                      </label>
                    </TableCell>
                    <TableCell>
                      {row.isAbsent ? (
                        <Badge variant="destructive">Absent</Badge>
                      ) : numericMarks === null ? (
                        <Badge
                          variant="outline"
                          className="text-muted-foreground"
                        >
                          Pending
                        </Badge>
                      ) : invalidMarks ? (
                        <Badge variant="destructive">Invalid</Badge>
                      ) : passed ? (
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
                    <TableCell className="min-w-40">
                      <Input
                        placeholder="Optional note"
                        value={row.remarks}
                        onChange={(e) =>
                          setRowsState((prev) => ({
                            ...prev,
                            [student.id]: {
                              ...row,
                              remarks: e.target.value,
                            },
                          }))
                        }
                        className="h-8 text-xs"
                      />
                    </TableCell>
                  </TableRow>
                );
              })
            )}
          </TableBody>
        </Table>
      </div>
    </div>
  );
}

export function MarksEntryTab({
  exams,
  batches,
  subjects,
  students,
  marks,
}: MarksEntryTabProps) {
  const [examId, setExamId] = useState(exams[0]?.id ?? "");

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

  const eligibleSubjects = useMemo(() => {
    if (!selectedExam) return [];
    return subjects.filter(
      (s) =>
        s.program_id === selectedExam.program_id &&
        s.semester === selectedExam.semester
    );
  }, [subjects, selectedExam]);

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

  const [subjectId, setSubjectId] = useState(() => {
    const firstExam = exams[0];
    if (!firstExam) return "";
    return (
      subjects.find(
        (s) =>
          s.program_id === firstExam.program_id &&
          s.semester === firstExam.semester
      )?.id ?? ""
    );
  });

  const activeBatchId = eligibleBatches.some((b) => b.id === batchId)
    ? batchId
    : (eligibleBatches[0]?.id ?? "");

  const activeSubjectId = eligibleSubjects.some((s) => s.id === subjectId)
    ? subjectId
    : (eligibleSubjects[0]?.id ?? "");

  const handleExamChange = (nextExamId: string) => {
    setExamId(nextExamId);
    const nextExam = exams.find((e) => e.id === nextExamId);
    if (!nextExam) {
      setBatchId("");
      setSubjectId("");
      return;
    }
    const matchingBatch = batches.find(
      (b) =>
        b.academic_year_id === nextExam.academic_year_id &&
        b.program_id === nextExam.program_id &&
        b.semester === nextExam.semester
    );
    const matchingSubject = subjects.find(
      (s) =>
        s.program_id === nextExam.program_id &&
        s.semester === nextExam.semester
    );
    setBatchId(matchingBatch?.id ?? "");
    setSubjectId(matchingSubject?.id ?? "");
  };

  const batchStudents = useMemo(
    () =>
      students.filter(
        (s) => s.batch_id === activeBatchId && s.status === "active"
      ),
    [students, activeBatchId]
  );

  const existingMarks = useMemo(() => {
    if (!selectedExam || !activeSubjectId) return [];
    const studentIdSet = new Set(batchStudents.map((s) => s.id));
    return marks.filter(
      (m) =>
        m.exam_id === selectedExam.id &&
        m.subject_id === activeSubjectId &&
        studentIdSet.has(m.student_id)
    );
  }, [marks, selectedExam, activeSubjectId, batchStudents]);

  const sheetKey = [
    selectedExam?.id ?? "",
    activeBatchId,
    activeSubjectId,
    existingMarks
      .map((m) => `${m.student_id}:${m.is_absent}:${m.marks_obtained ?? ""}`)
      .join(","),
  ].join("|");

  return (
    <div className="space-y-4">
      <div>
        <h2 className="text-base font-semibold">Enter Marks</h2>
        <p className="text-sm text-muted-foreground">
          Select an exam, batch, and subject to enter or update student marks.
        </p>
      </div>

      <div className="grid grid-cols-1 gap-3 rounded-lg border border-border bg-card p-4 sm:grid-cols-3">
        <div className="space-y-1.5">
          <Label htmlFor="marks-exam">Exam</Label>
          <Select value={examId} onValueChange={handleExamChange}>
            <SelectTrigger id="marks-exam" className="w-full">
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
          <Label htmlFor="marks-batch">Batch</Label>
          <Select
            value={activeBatchId}
            onValueChange={setBatchId}
            disabled={eligibleBatches.length === 0}
          >
            <SelectTrigger id="marks-batch" className="w-full">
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

        <div className="space-y-1.5">
          <Label htmlFor="marks-subject">Subject</Label>
          <Select
            value={activeSubjectId}
            onValueChange={setSubjectId}
            disabled={eligibleSubjects.length === 0}
          >
            <SelectTrigger id="marks-subject" className="w-full">
              <SelectValue
                placeholder={
                  eligibleSubjects.length === 0
                    ? "No matching subjects"
                    : "Select subject"
                }
              />
            </SelectTrigger>
            <SelectContent>
              {eligibleSubjects.map((subject) => (
                <SelectItem key={subject.id} value={subject.id}>
                  {subject.code} — {subject.name}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
      </div>

      {!selectedExam ? (
        <div className="rounded-lg border border-dashed border-border p-8 text-center text-sm text-muted-foreground">
          Create an exam in the Manage Exams tab before entering marks.
        </div>
      ) : !activeBatchId || !activeSubjectId ? (
        <div className="rounded-lg border border-dashed border-border p-8 text-center text-sm text-muted-foreground">
          Make sure matching batches (Academics) and subjects (Attendance) exist
          for {selectedExam.program?.code ?? "this program"} Semester{" "}
          {selectedExam.semester}.
        </div>
      ) : (
        <MarksEntrySheet
          key={sheetKey}
          exam={selectedExam}
          batchId={activeBatchId}
          subjectId={activeSubjectId}
          batchStudents={batchStudents}
          existingMarks={existingMarks}
        />
      )}
    </div>
  );
}
