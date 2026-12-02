"use client";

import { useMemo, useState } from "react";
import { AlertTriangle, CheckCircle2, Download } from "lucide-react";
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
import type {
  AttendanceSessionWithRecords,
  Batch,
  Student,
  SubjectWithRelations,
} from "@/types";

interface AttendanceRegisterTabProps {
  batches: Batch[];
  subjects: SubjectWithRelations[];
  students: Student[];
  sessions: AttendanceSessionWithRecords[];
  minAttendancePercentage: number;
}

interface StudentReportRow {
  studentId: string;
  rollNumber: string;
  fullName: string;
  batchName: string;
  totalClasses: number;
  attended: number;
  percentage: number | null;
  isShortage: boolean;
}

function escapeCsvCell(value: string | number): string {
  const str = String(value);
  if (/[",\n\r]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

export function AttendanceRegisterTab({
  batches,
  subjects,
  students,
  sessions,
  minAttendancePercentage,
}: AttendanceRegisterTabProps) {
  const [batchFilter, setBatchFilter] = useState<string>(
    batches[0]?.id ?? "all"
  );
  const [subjectFilter, setSubjectFilter] = useState<string>("all");
  const [belowThresholdOnly, setBelowThresholdOnly] = useState(false);

  const selectedBatch = batches.find((b) => b.id === batchFilter) ?? null;

  const filterableSubjects = useMemo(() => {
    if (!selectedBatch) return subjects;
    return subjects.filter(
      (subj) =>
        subj.program_id === selectedBatch.program_id &&
        subj.semester === selectedBatch.semester
    );
  }, [subjects, selectedBatch]);

  const activeSubjectFilter =
    subjectFilter === "all" ||
    filterableSubjects.some((s) => s.id === subjectFilter)
      ? subjectFilter
      : "all";

  const handleBatchFilterChange = (nextBatchId: string) => {
    setBatchFilter(nextBatchId);
    setSubjectFilter("all");
  };

  const batchMap = useMemo(
    () => new Map(batches.map((b) => [b.id, b.name])),
    [batches]
  );

  const reportRows = useMemo<StudentReportRow[]>(() => {
    const filteredSessions = sessions.filter((session) => {
      if (batchFilter !== "all" && session.batch_id !== batchFilter) {
        return false;
      }
      if (
        activeSubjectFilter !== "all" &&
        session.subject_id !== activeSubjectFilter
      ) {
        return false;
      }
      return true;
    });

    const statsMap = new Map<string, { total: number; attended: number }>();

    for (const session of filteredSessions) {
      for (const record of session.records) {
        const entry = statsMap.get(record.student_id) ?? {
          total: 0,
          attended: 0,
        };
        entry.total += 1;
        if (record.status === "present" || record.status === "late") {
          entry.attended += 1;
        }
        statsMap.set(record.student_id, entry);
      }
    }

    const targetStudents = students.filter((student) => {
      if (student.status !== "active") return false;
      if (batchFilter === "all") return student.batch_id !== null;
      return student.batch_id === batchFilter;
    });

    const rows = targetStudents.map((student) => {
      const counts = statsMap.get(student.id) ?? { total: 0, attended: 0 };
      const percentage =
        counts.total > 0
          ? Math.round((counts.attended / counts.total) * 1000) / 10
          : null;
      const isShortage =
        percentage !== null && percentage < minAttendancePercentage;

      return {
        studentId: student.id,
        rollNumber: student.roll_number,
        fullName: student.full_name,
        batchName: student.batch_id
          ? (batchMap.get(student.batch_id) ?? "—")
          : "Unassigned",
        totalClasses: counts.total,
        attended: counts.attended,
        percentage,
        isShortage,
      };
    });

    if (belowThresholdOnly) {
      return rows.filter((row) => row.isShortage);
    }

    return rows;
  }, [
    sessions,
    students,
    batchFilter,
    activeSubjectFilter,
    belowThresholdOnly,
    minAttendancePercentage,
    batchMap,
  ]);

  const shortageCount = useMemo(
    () => reportRows.filter((r) => r.isShortage).length,
    [reportRows]
  );

  const handleExportCsv = () => {
    const selectedSubjectLabel =
      activeSubjectFilter === "all"
        ? "All Subjects"
        : (subjects.find((s) => s.id === activeSubjectFilter)?.code ??
          "Subject");

    const header = [
      "Roll Number",
      "Full Name",
      "Batch",
      "Subject Scope",
      "Total Classes",
      "Attended (Present + Late)",
      "Attendance %",
      "Threshold %",
      "Status",
    ];

    const lines = [
      header.map(escapeCsvCell).join(","),
      ...reportRows.map((row) =>
        [
          row.rollNumber,
          row.fullName,
          row.batchName,
          selectedSubjectLabel,
          row.totalClasses,
          row.attended,
          row.percentage !== null ? `${row.percentage.toFixed(1)}%` : "N/A",
          `${minAttendancePercentage}%`,
          row.percentage === null
            ? "No Classes"
            : row.isShortage
              ? "Shortage"
              : "Eligible",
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
    link.download = "attendance-register.csv";
    link.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-base font-semibold">
            Attendance Register &amp; Shortage Report
          </h2>
          <p className="text-sm text-muted-foreground">
            Minimum required attendance threshold:{" "}
            <span className="font-medium text-foreground">
              {minAttendancePercentage}%
            </span>{" "}
            (Present and Late count as attended).
          </p>
        </div>

        <Button
          type="button"
          variant="outline"
          size="sm"
          onClick={handleExportCsv}
          disabled={reportRows.length === 0}
          className="gap-1.5"
        >
          <Download className="size-4" />
          Export CSV
        </Button>
      </div>

      <div className="grid grid-cols-1 gap-3 rounded-lg border border-border bg-card p-4 sm:grid-cols-2 lg:grid-cols-3 lg:items-end">
        <div className="space-y-1.5">
          <Label htmlFor="reg-batch">Batch</Label>
          <Select value={batchFilter} onValueChange={handleBatchFilterChange}>
            <SelectTrigger id="reg-batch" className="w-full">
              <SelectValue placeholder="Filter by batch" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All Batches</SelectItem>
              {batches.map((batch) => (
                <SelectItem key={batch.id} value={batch.id}>
                  {batch.name}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>

        <div className="space-y-1.5">
          <Label htmlFor="reg-subject">Subject</Label>
          <Select
            value={activeSubjectFilter}
            onValueChange={setSubjectFilter}
          >
            <SelectTrigger id="reg-subject" className="w-full">
              <SelectValue placeholder="All Subjects" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All Subjects</SelectItem>
              {filterableSubjects.map((subject) => (
                <SelectItem key={subject.id} value={subject.id}>
                  {subject.code} — {subject.name}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2 sm:col-span-2 lg:col-span-1 lg:justify-end">
          <Button
            type="button"
            variant={belowThresholdOnly ? "destructive" : "outline"}
            size="sm"
            onClick={() => setBelowThresholdOnly((prev) => !prev)}
            className="gap-1.5"
          >
            <AlertTriangle className="size-4" />
            <span>
              Below Threshold Only
              {!belowThresholdOnly && shortageCount > 0
                ? ` (${shortageCount})`
                : ""}
            </span>
          </Button>
        </div>
      </div>

      <div className="rounded-lg border border-border bg-card">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Roll Number</TableHead>
              <TableHead>Student Name</TableHead>
              <TableHead>Batch</TableHead>
              <TableHead className="text-right">Total Classes</TableHead>
              <TableHead className="text-right">Attended</TableHead>
              <TableHead className="text-right">Attendance %</TableHead>
              <TableHead>Standing</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {reportRows.length === 0 ? (
              <TableRow>
                <TableCell
                  colSpan={7}
                  className="h-24 text-center text-muted-foreground"
                >
                  {belowThresholdOnly
                    ? "No students are currently below the attendance threshold."
                    : "No matching student attendance data found."}
                </TableCell>
              </TableRow>
            ) : (
              reportRows.map((row) => (
                <TableRow
                  key={row.studentId}
                  className={
                    row.isShortage ? "bg-destructive/5" : undefined
                  }
                >
                  <TableCell>
                    <Badge variant="outline" className="font-mono">
                      {row.rollNumber}
                    </Badge>
                  </TableCell>
                  <TableCell className="font-medium">{row.fullName}</TableCell>
                  <TableCell className="text-muted-foreground">
                    {row.batchName}
                  </TableCell>
                  <TableCell className="text-right font-mono text-xs">
                    {row.totalClasses}
                  </TableCell>
                  <TableCell className="text-right font-mono text-xs">
                    {row.attended}
                  </TableCell>
                  <TableCell className="text-right font-mono text-xs font-semibold">
                    {row.percentage !== null
                      ? `${row.percentage.toFixed(1)}%`
                      : "N/A"}
                  </TableCell>
                  <TableCell>
                    {row.percentage === null ? (
                      <Badge
                        variant="outline"
                        className="text-muted-foreground"
                      >
                        No Classes
                      </Badge>
                    ) : row.isShortage ? (
                      <Badge variant="destructive" className="gap-1">
                        <AlertTriangle className="size-3" />
                        Shortage
                      </Badge>
                    ) : (
                      <Badge
                        variant="outline"
                        className="gap-1 border-emerald-500/40 bg-emerald-50 text-emerald-800 dark:bg-emerald-950/40 dark:text-emerald-300"
                      >
                        <CheckCircle2 className="size-3" />
                        Eligible
                      </Badge>
                    )}
                  </TableCell>
                </TableRow>
              ))
            )}
          </TableBody>
        </Table>
      </div>
    </div>
  );
}
