"use client";

import { useState, useTransition } from "react";
import { Lock, Plus, Trash2 } from "lucide-react";
import { toast } from "sonner";
import {
  createExamAction,
  deleteExamAction,
  toggleExamStatusAction,
} from "@/app/dashboard/exams/actions";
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
import { EXAM_TYPE_LABELS, EXAM_TYPES } from "@/lib/validations/exams";
import type {
  AcademicYear,
  ExamType,
  ExamWithRelations,
  Program,
} from "@/types";

interface ManageExamsTabProps {
  exams: ExamWithRelations[];
  academicYears: AcademicYear[];
  programs: Program[];
  canManage: boolean;
}

export function ManageExamsTab({
  exams,
  academicYears,
  programs,
  canManage,
}: ManageExamsTabProps) {
  const [addOpen, setAddOpen] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<ExamWithRelations | null>(
    null
  );
  const [togglingId, setTogglingId] = useState<string | null>(null);

  const [academicYearId, setAcademicYearId] = useState("");
  const [programId, setProgramId] = useState("");
  const [semester, setSemester] = useState("1");
  const [name, setName] = useState("");
  const [examType, setExamType] = useState<ExamType>("internal");
  const [maxMarks, setMaxMarks] = useState("100");
  const [passingMarks, setPassingMarks] = useState("40");
  const [examDate, setExamDate] = useState("");
  const [isPending, startTransition] = useTransition();

  const defaultAcademicYearId =
    academicYears.find((y) => y.is_current)?.id ?? academicYears[0]?.id ?? "";

  const selectedProgram = programs.find((p) => p.id === programId);

  const openAddDialog = () => {
    setAcademicYearId(defaultAcademicYearId);
    setProgramId(programs[0]?.id ?? "");
    setSemester("1");
    setName("");
    setExamType("internal");
    setMaxMarks("100");
    setPassingMarks("40");
    setExamDate("");
    setAddOpen(true);
  };

  const handleCreate = (e: React.FormEvent) => {
    e.preventDefault();
    if (!academicYearId || !programId) {
      toast.error("Please select an academic year and program.");
      return;
    }

    startTransition(async () => {
      const result = await createExamAction({
        academic_year_id: academicYearId,
        program_id: programId,
        semester,
        name,
        exam_type: examType,
        max_marks: maxMarks,
        passing_marks: passingMarks,
        exam_date: examDate,
      });

      if (result.ok) {
        toast.success(result.message);
        setAddOpen(false);
      } else {
        toast.error(result.message);
      }
    });
  };

  const handleToggleStatus = (exam: ExamWithRelations) => {
    const nextStatus = exam.status === "published" ? "draft" : "published";
    setTogglingId(exam.id);
    startTransition(async () => {
      const result = await toggleExamStatusAction({
        id: exam.id,
        status: nextStatus,
      });
      setTogglingId(null);
      if (result.ok) {
        toast.success(result.message);
      } else {
        toast.error(result.message);
      }
    });
  };

  const handleDelete = () => {
    if (!deleteTarget) return;
    startTransition(async () => {
      const result = await deleteExamAction({ id: deleteTarget.id });
      if (result.ok) {
        toast.success(result.message);
        setDeleteTarget(null);
      } else {
        toast.error(result.message);
      }
    });
  };

  const canCreate = academicYears.length > 0 && programs.length > 0;

  return (
    <div className="space-y-4">
      {!canManage && (
        <div className="flex items-center gap-2.5 rounded-lg border border-border bg-muted/40 px-4 py-3 text-sm text-muted-foreground">
          <Lock className="size-4 shrink-0" />
          <span>
            Read-only view. Only Super Admins, Principals, and HODs can create,
            publish, or delete exams.
          </span>
        </div>
      )}

      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-base font-semibold">Manage Exams</h2>
          <p className="text-sm text-muted-foreground">
            Create exams per program and semester, and publish results when
            grading is finalized.
          </p>
        </div>

        {canManage && (
          <Button
            type="button"
            size="sm"
            onClick={openAddDialog}
            disabled={!canCreate}
            className="gap-1.5"
          >
            <Plus className="size-4" />
            Add Exam
          </Button>
        )}
      </div>

      {canManage && !canCreate && (
        <p className="rounded-md border border-dashed border-border bg-muted/40 px-3 py-2 text-xs text-muted-foreground">
          Configure at least one academic year and one program in Academics
          before creating exams.
        </p>
      )}

      <div className="rounded-lg border border-border bg-card">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Exam Name</TableHead>
              <TableHead>Type</TableHead>
              <TableHead>Academic Year</TableHead>
              <TableHead>Program &amp; Sem</TableHead>
              <TableHead>Max / Passing</TableHead>
              <TableHead>Date</TableHead>
              <TableHead>Status</TableHead>
              {canManage && <TableHead className="text-right">Actions</TableHead>}
            </TableRow>
          </TableHeader>
          <TableBody>
            {exams.length === 0 ? (
              <TableRow>
                <TableCell
                  colSpan={canManage ? 8 : 7}
                  className="h-24 text-center text-muted-foreground"
                >
                  No exams configured yet.
                </TableCell>
              </TableRow>
            ) : (
              exams.map((exam) => (
                <TableRow key={exam.id}>
                  <TableCell className="font-medium">{exam.name}</TableCell>
                  <TableCell>
                    <Badge variant="outline">
                      {EXAM_TYPE_LABELS[exam.exam_type]}
                    </Badge>
                  </TableCell>
                  <TableCell>{exam.academic_year?.name ?? "—"}</TableCell>
                  <TableCell className="text-muted-foreground">
                    {exam.program
                      ? `${exam.program.code} · Sem ${exam.semester}`
                      : `Sem ${exam.semester}`}
                  </TableCell>
                  <TableCell className="font-mono text-xs">
                    {Number(exam.max_marks)} / {Number(exam.passing_marks)}
                  </TableCell>
                  <TableCell className="font-mono text-xs text-muted-foreground">
                    {exam.exam_date || "—"}
                  </TableCell>
                  <TableCell>
                    {exam.status === "published" ? (
                      <Badge
                        variant="outline"
                        className="border-emerald-500/40 bg-emerald-50 text-emerald-800 dark:bg-emerald-950/40 dark:text-emerald-300"
                      >
                        Published
                      </Badge>
                    ) : (
                      <Badge
                        variant="outline"
                        className="text-muted-foreground"
                      >
                        Draft
                      </Badge>
                    )}
                  </TableCell>
                  {canManage && (
                    <TableCell className="text-right">
                      <div className="flex items-center justify-end gap-1.5">
                        <Button
                          size="sm"
                          variant="outline"
                          onClick={() => handleToggleStatus(exam)}
                          disabled={isPending && togglingId === exam.id}
                        >
                          {isPending && togglingId === exam.id
                            ? "Updating..."
                            : exam.status === "published"
                              ? "Unpublish"
                              : "Publish"}
                        </Button>
                        <Button
                          size="icon-sm"
                          variant="ghost"
                          aria-label={`Delete ${exam.name}`}
                          onClick={() => setDeleteTarget(exam)}
                        >
                          <Trash2 className="size-4 text-destructive" />
                        </Button>
                      </div>
                    </TableCell>
                  )}
                </TableRow>
              ))
            )}
          </TableBody>
        </Table>
      </div>

      {/* Add Exam Dialog */}
      <Dialog open={addOpen} onOpenChange={setAddOpen}>
        <DialogContent className="max-w-lg">
          <form onSubmit={handleCreate} className="space-y-4">
            <DialogHeader>
              <DialogTitle>Add Exam</DialogTitle>
              <DialogDescription>
                Define an examination under a program, semester, and academic
                year.
              </DialogDescription>
            </DialogHeader>

            <div className="space-y-3">
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div className="space-y-1.5">
                  <Label htmlFor="ex-ay">Academic Year</Label>
                  <Select
                    value={academicYearId}
                    onValueChange={setAcademicYearId}
                  >
                    <SelectTrigger id="ex-ay" className="w-full">
                      <SelectValue placeholder="Academic year" />
                    </SelectTrigger>
                    <SelectContent>
                      {academicYears.map((ay) => (
                        <SelectItem key={ay.id} value={ay.id}>
                          {ay.name}
                          {ay.is_current ? " (Current)" : ""}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>

                <div className="space-y-1.5">
                  <Label htmlFor="ex-program">Program</Label>
                  <Select value={programId} onValueChange={setProgramId}>
                    <SelectTrigger id="ex-program" className="w-full">
                      <SelectValue placeholder="Program" />
                    </SelectTrigger>
                    <SelectContent>
                      {programs.map((program) => (
                        <SelectItem key={program.id} value={program.id}>
                          {program.name} ({program.code})
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
              </div>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div className="space-y-1.5">
                  <Label htmlFor="ex-name">Exam Name</Label>
                  <Input
                    id="ex-name"
                    placeholder="End Semester Exam"
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    required
                  />
                </div>

                <div className="space-y-1.5">
                  <Label htmlFor="ex-type">Exam Type</Label>
                  <Select
                    value={examType}
                    onValueChange={(val) => setExamType(val as ExamType)}
                  >
                    <SelectTrigger id="ex-type" className="w-full">
                      <SelectValue placeholder="Type" />
                    </SelectTrigger>
                    <SelectContent>
                      {EXAM_TYPES.map((t) => (
                        <SelectItem key={t} value={t}>
                          {EXAM_TYPE_LABELS[t]}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                <div className="space-y-1.5">
                  <Label htmlFor="ex-sem">Semester</Label>
                  <Input
                    id="ex-sem"
                    type="number"
                    min={1}
                    max={selectedProgram?.total_semesters ?? 20}
                    value={semester}
                    onChange={(e) => setSemester(e.target.value)}
                    required
                  />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="ex-max">Max Marks</Label>
                  <Input
                    id="ex-max"
                    type="number"
                    step="0.5"
                    min="1"
                    value={maxMarks}
                    onChange={(e) => setMaxMarks(e.target.value)}
                    required
                  />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="ex-pass">Passing Marks</Label>
                  <Input
                    id="ex-pass"
                    type="number"
                    step="0.5"
                    min="0"
                    value={passingMarks}
                    onChange={(e) => setPassingMarks(e.target.value)}
                    required
                  />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="ex-date">Exam Date</Label>
                  <Input
                    id="ex-date"
                    type="date"
                    value={examDate}
                    onChange={(e) => setExamDate(e.target.value)}
                  />
                </div>
              </div>
            </div>

            <DialogFooter>
              <Button
                type="button"
                variant="outline"
                onClick={() => setAddOpen(false)}
                disabled={isPending}
              >
                Cancel
              </Button>
              <Button type="submit" disabled={isPending}>
                {isPending ? "Creating..." : "Create Exam"}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* Delete Exam Dialog */}
      <Dialog
        open={Boolean(deleteTarget)}
        onOpenChange={(open) => {
          if (!open) setDeleteTarget(null);
        }}
      >
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Delete Exam</DialogTitle>
            <DialogDescription>
              {deleteTarget
                ? `Delete "${deleteTarget.name}"? All recorded marks for this exam will also be removed.`
                : ""}
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              onClick={() => setDeleteTarget(null)}
              disabled={isPending}
            >
              Cancel
            </Button>
            <Button
              type="button"
              variant="destructive"
              onClick={handleDelete}
              disabled={isPending}
            >
              {isPending ? "Deleting..." : "Delete"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
