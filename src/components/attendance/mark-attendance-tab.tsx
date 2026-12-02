"use client";

import { useMemo, useState, useTransition } from "react";
import { CheckCheck, Save } from "lucide-react";
import { toast } from "sonner";
import { saveAttendanceSessionAction } from "@/app/dashboard/attendance/actions";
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
import { ATTENDANCE_STATUSES } from "@/lib/validations/attendance";
import { cn } from "@/lib/utils";
import type {
  AttendanceSessionWithRecords,
  AttendanceStatus,
  Batch,
  Student,
  SubjectWithRelations,
} from "@/types";

interface MarkAttendanceTabProps {
  batches: Batch[];
  subjects: SubjectWithRelations[];
  students: Student[];
  sessions: AttendanceSessionWithRecords[];
  todayDate: string;
}

const STATUS_LABEL: Record<AttendanceStatus, string> = {
  present: "Present",
  absent: "Absent",
  late: "Late",
  excused: "Excused",
};

const STATUS_BUTTON_STYLE: Record<AttendanceStatus, string> = {
  present:
    "border-emerald-600 bg-emerald-600 text-white hover:bg-emerald-700 hover:text-white",
  absent:
    "border-destructive bg-destructive text-white hover:bg-destructive/90 hover:text-white",
  late: "border-amber-600 bg-amber-600 text-white hover:bg-amber-700 hover:text-white",
  excused:
    "border-slate-600 bg-slate-600 text-white hover:bg-slate-700 hover:text-white",
};

interface MarkAttendanceSheetProps {
  batchId: string;
  subjectId: string;
  sessionDate: string;
  periodNumber: number;
  batchStudents: Student[];
  existingSession: AttendanceSessionWithRecords | null;
}

function MarkAttendanceSheet({
  batchId,
  subjectId,
  sessionDate,
  periodNumber,
  batchStudents,
  existingSession,
}: MarkAttendanceSheetProps) {
  const [topic, setTopic] = useState(existingSession?.topic ?? "");
  const [statuses, setStatuses] = useState<Record<string, AttendanceStatus>>(
    () => {
      const existingMap = new Map(
        (existingSession?.records ?? []).map((r) => [r.student_id, r.status])
      );
      const initial: Record<string, AttendanceStatus> = {};
      for (const student of batchStudents) {
        initial[student.id] = existingMap.get(student.id) ?? "present";
      }
      return initial;
    }
  );
  const [remarks, setRemarks] = useState<Record<string, string>>(() => {
    const initial: Record<string, string> = {};
    for (const record of existingSession?.records ?? []) {
      if (record.remarks) {
        initial[record.student_id] = record.remarks;
      }
    }
    return initial;
  });
  const [isPending, startTransition] = useTransition();

  const summary = useMemo(() => {
    const counts: Record<AttendanceStatus, number> = {
      present: 0,
      absent: 0,
      late: 0,
      excused: 0,
    };
    for (const student of batchStudents) {
      const st = statuses[student.id] ?? "present";
      counts[st] += 1;
    }
    return counts;
  }, [batchStudents, statuses]);

  const handleMarkAllPresent = () => {
    const next: Record<string, AttendanceStatus> = {};
    for (const student of batchStudents) {
      next[student.id] = "present";
    }
    setStatuses(next);
  };

  const handleSave = () => {
    startTransition(async () => {
      const result = await saveAttendanceSessionAction({
        batch_id: batchId,
        subject_id: subjectId,
        session_date: sessionDate,
        period_number: periodNumber,
        topic,
        records: batchStudents.map((student) => ({
          student_id: student.id,
          status: statuses[student.id] ?? "present",
          remarks: remarks[student.id] ?? "",
        })),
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
      <div className="grid grid-cols-1 gap-3 md:grid-cols-2 md:items-end">
        <div className="space-y-1.5">
          <Label htmlFor="att-topic">
            Session Topic{" "}
            <span className="text-muted-foreground">(Optional)</span>
          </Label>
          <Input
            id="att-topic"
            placeholder="e.g. Binary Search Trees & Traversals"
            value={topic}
            onChange={(e) => setTopic(e.target.value)}
          />
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2 md:justify-end">
          {existingSession && (
            <Badge variant="secondary" className="text-xs">
              Editing Existing Session
            </Badge>
          )}
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={handleMarkAllPresent}
            disabled={batchStudents.length === 0 || isPending}
            className="gap-1.5"
          >
            <CheckCheck className="size-4" />
            Mark All Present
          </Button>
          <Button
            type="button"
            size="sm"
            onClick={handleSave}
            disabled={batchStudents.length === 0 || isPending}
            className="gap-1.5"
          >
            <Save className="size-4" />
            {isPending
              ? "Saving..."
              : existingSession
                ? "Update Attendance"
                : "Save Attendance"}
          </Button>
        </div>
      </div>

      {batchStudents.length > 0 && (
        <div className="flex flex-wrap items-center gap-2 text-xs">
          <Badge variant="outline">Total: {batchStudents.length}</Badge>
          <Badge variant="secondary">Present: {summary.present}</Badge>
          <Badge variant="outline" className="text-destructive">
            Absent: {summary.absent}
          </Badge>
          <Badge variant="outline">Late: {summary.late}</Badge>
          <Badge variant="outline">Excused: {summary.excused}</Badge>
        </div>
      )}

      <div className="rounded-lg border border-border bg-card">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Roll No</TableHead>
              <TableHead>Student Name</TableHead>
              <TableHead>Attendance Status</TableHead>
              <TableHead>Remarks</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {batchStudents.length === 0 ? (
              <TableRow>
                <TableCell
                  colSpan={4}
                  className="h-24 text-center text-muted-foreground"
                >
                  No active students enrolled in this batch.
                </TableCell>
              </TableRow>
            ) : (
              batchStudents.map((student) => {
                const currentStatus = statuses[student.id] ?? "present";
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
                      <div className="flex flex-wrap gap-1.5">
                        {ATTENDANCE_STATUSES.map((statusOption) => {
                          const isSelected = currentStatus === statusOption;
                          return (
                            <Button
                              key={statusOption}
                              type="button"
                              size="xs"
                              variant={isSelected ? "default" : "outline"}
                              onClick={() =>
                                setStatuses((prev) => ({
                                  ...prev,
                                  [student.id]: statusOption,
                                }))
                              }
                              className={cn(
                                "h-7 px-2.5 text-xs",
                                isSelected && STATUS_BUTTON_STYLE[statusOption]
                              )}
                            >
                              {STATUS_LABEL[statusOption]}
                            </Button>
                          );
                        })}
                      </div>
                    </TableCell>
                    <TableCell className="min-w-40">
                      <Input
                        placeholder="Optional note"
                        value={remarks[student.id] ?? ""}
                        onChange={(e) =>
                          setRemarks((prev) => ({
                            ...prev,
                            [student.id]: e.target.value,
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

export function MarkAttendanceTab({
  batches,
  subjects,
  students,
  sessions,
  todayDate,
}: MarkAttendanceTabProps) {
  const [batchId, setBatchId] = useState(batches[0]?.id ?? "");
  const [sessionDate, setSessionDate] = useState(todayDate);
  const [periodNumber, setPeriodNumber] = useState("1");

  const selectedBatch = batches.find((b) => b.id === batchId) ?? null;

  const eligibleSubjects = useMemo(() => {
    if (!selectedBatch) return [];
    return subjects.filter(
      (subj) =>
        subj.program_id === selectedBatch.program_id &&
        subj.semester === selectedBatch.semester
    );
  }, [subjects, selectedBatch]);

  const [subjectId, setSubjectId] = useState(() => {
    const firstBatch = batches[0];
    if (!firstBatch) return "";
    return (
      subjects.find(
        (s) =>
          s.program_id === firstBatch.program_id &&
          s.semester === firstBatch.semester
      )?.id ?? ""
    );
  });

  const activeSubjectId = eligibleSubjects.some((s) => s.id === subjectId)
    ? subjectId
    : (eligibleSubjects[0]?.id ?? "");

  const handleBatchChange = (nextBatchId: string) => {
    setBatchId(nextBatchId);
    const nextBatch = batches.find((b) => b.id === nextBatchId);
    if (!nextBatch) {
      setSubjectId("");
      return;
    }
    const matchingSubject = subjects.find(
      (s) =>
        s.program_id === nextBatch.program_id &&
        s.semester === nextBatch.semester
    );
    setSubjectId(matchingSubject?.id ?? "");
  };

  const batchStudents = useMemo(
    () =>
      students.filter(
        (s) => s.batch_id === batchId && s.status === "active"
      ),
    [students, batchId]
  );

  const parsedPeriod = Number(periodNumber) || 1;
  const existingSession = useMemo(() => {
    if (!batchId || !activeSubjectId || !sessionDate) return null;
    return (
      sessions.find(
        (sess) =>
          sess.batch_id === batchId &&
          sess.subject_id === activeSubjectId &&
          sess.session_date === sessionDate &&
          sess.period_number === parsedPeriod
      ) ?? null
    );
  }, [sessions, batchId, activeSubjectId, sessionDate, parsedPeriod]);

  const sheetKey = [
    batchId,
    activeSubjectId,
    sessionDate,
    parsedPeriod,
    existingSession?.id ?? "new",
    existingSession?.topic ?? "",
    existingSession?.records
      .map((r) => `${r.student_id}:${r.status}`)
      .join(",") ?? "",
  ].join("|");

  return (
    <div className="space-y-4">
      <div>
        <h2 className="text-base font-semibold">Mark Batch Attendance</h2>
        <p className="text-sm text-muted-foreground">
          Select a batch, subject, date, and period to record or update student
          attendance.
        </p>
      </div>

      <div className="grid grid-cols-1 gap-3 rounded-lg border border-border bg-card p-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="space-y-1.5">
          <Label htmlFor="mark-batch">Batch</Label>
          <Select value={batchId} onValueChange={handleBatchChange}>
            <SelectTrigger id="mark-batch" className="w-full">
              <SelectValue placeholder="Select batch" />
            </SelectTrigger>
            <SelectContent>
              {batches.map((batch) => (
                <SelectItem key={batch.id} value={batch.id}>
                  {batch.name}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>

        <div className="space-y-1.5">
          <Label htmlFor="mark-subject">Subject</Label>
          <Select
            value={activeSubjectId}
            onValueChange={setSubjectId}
            disabled={eligibleSubjects.length === 0}
          >
            <SelectTrigger id="mark-subject" className="w-full">
              <SelectValue
                placeholder={
                  eligibleSubjects.length === 0
                    ? "No subjects for batch"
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

        <div className="space-y-1.5">
          <Label htmlFor="mark-date">Date</Label>
          <Input
            id="mark-date"
            type="date"
            value={sessionDate}
            onChange={(e) => setSessionDate(e.target.value)}
          />
        </div>

        <div className="space-y-1.5">
          <Label htmlFor="mark-period">Period (1–12)</Label>
          <Select value={periodNumber} onValueChange={setPeriodNumber}>
            <SelectTrigger id="mark-period" className="w-full">
              <SelectValue placeholder="Period" />
            </SelectTrigger>
            <SelectContent>
              {Array.from({ length: 12 }, (_, idx) => String(idx + 1)).map(
                (p) => (
                  <SelectItem key={p} value={p}>
                    Period {p}
                  </SelectItem>
                )
              )}
            </SelectContent>
          </Select>
        </div>
      </div>

      {!batchId ? (
        <div className="rounded-lg border border-dashed border-border p-8 text-center text-sm text-muted-foreground">
          Create a batch in Academics before marking attendance.
        </div>
      ) : !activeSubjectId ? (
        <div className="rounded-lg border border-dashed border-border p-8 text-center text-sm text-muted-foreground">
          No subjects found for this batch&apos;s program and semester. Add a
          subject in the Subjects tab first.
        </div>
      ) : (
        <MarkAttendanceSheet
          key={sheetKey}
          batchId={batchId}
          subjectId={activeSubjectId}
          sessionDate={sessionDate}
          periodNumber={parsedPeriod}
          batchStudents={batchStudents}
          existingSession={existingSession}
        />
      )}
    </div>
  );
}
