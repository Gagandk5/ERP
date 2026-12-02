"use client";

import { useState, useTransition } from "react";
import { Lock, Pencil, Plus, Trash2 } from "lucide-react";
import { toast } from "sonner";
import {
  createSubjectAction,
  deleteSubjectAction,
  updateSubjectAction,
} from "@/app/dashboard/attendance/actions";
import { DeleteSubjectDialog } from "@/components/attendance/delete-subject-dialog";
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
import type { Faculty, Program, SubjectWithRelations } from "@/types";

interface SubjectsTabProps {
  subjects: SubjectWithRelations[];
  programs: Program[];
  faculty: Faculty[];
  canManage: boolean;
}

export function SubjectsTab({
  subjects,
  programs,
  faculty,
  canManage,
}: SubjectsTabProps) {
  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<SubjectWithRelations | null>(null);
  const [deleteTarget, setDeleteTarget] =
    useState<SubjectWithRelations | null>(null);

  const [programId, setProgramId] = useState("");
  const [semester, setSemester] = useState("1");
  const [code, setCode] = useState("");
  const [name, setName] = useState("");
  const [credits, setCredits] = useState("3.0");
  const [facultyId, setFacultyId] = useState("none");
  const [isPending, startTransition] = useTransition();

  const selectedProgram = programs.find((p) => p.id === programId);

  const openCreate = () => {
    setEditing(null);
    setProgramId(programs[0]?.id ?? "");
    setSemester("1");
    setCode("");
    setName("");
    setCredits("3.0");
    setFacultyId("none");
    setFormOpen(true);
  };

  const openEdit = (subject: SubjectWithRelations) => {
    setEditing(subject);
    setProgramId(subject.program_id);
    setSemester(String(subject.semester));
    setCode(subject.code);
    setName(subject.name);
    setCredits(String(subject.credits));
    setFacultyId(subject.faculty_id ?? "none");
    setFormOpen(true);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!programId) {
      toast.error("Please select a program.");
      return;
    }

    startTransition(async () => {
      const payload = {
        program_id: programId,
        semester,
        code,
        name,
        credits,
        faculty_id: facultyId === "none" ? "" : facultyId,
      };

      const result = editing
        ? await updateSubjectAction({ id: editing.id, ...payload })
        : await createSubjectAction(payload);

      if (result.ok) {
        toast.success(result.message);
        setFormOpen(false);
      } else {
        toast.error(result.message);
      }
    });
  };

  return (
    <div className="space-y-4">
      {!canManage && (
        <div className="flex items-center gap-2.5 rounded-lg border border-border bg-muted/40 px-4 py-3 text-sm text-muted-foreground">
          <Lock className="size-4 shrink-0" />
          <span>
            Read-only view. Only Super Admins, Principals, and HODs can create,
            edit, or delete subjects.
          </span>
        </div>
      )}

      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-base font-semibold">Subjects (Courses)</h2>
          <p className="text-sm text-muted-foreground">
            Configure subjects per program and semester, and assign course
            faculty.
          </p>
        </div>

        {canManage && (
          <Button
            size="sm"
            onClick={openCreate}
            disabled={programs.length === 0}
            className="gap-1.5"
          >
            <Plus className="size-4" />
            Add Subject
          </Button>
        )}
      </div>

      {canManage && programs.length === 0 && (
        <p className="rounded-md border border-dashed border-border bg-muted/40 px-3 py-2 text-xs text-muted-foreground">
          Create at least one program in Academics before adding subjects.
        </p>
      )}

      <div className="rounded-lg border border-border bg-card">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Code</TableHead>
              <TableHead>Subject Name</TableHead>
              <TableHead>Program</TableHead>
              <TableHead>Semester</TableHead>
              <TableHead>Credits</TableHead>
              <TableHead>Assigned Faculty</TableHead>
              {canManage && <TableHead className="text-right">Actions</TableHead>}
            </TableRow>
          </TableHeader>
          <TableBody>
            {subjects.length === 0 ? (
              <TableRow>
                <TableCell
                  colSpan={canManage ? 7 : 6}
                  className="h-24 text-center text-muted-foreground"
                >
                  No subjects configured yet.
                </TableCell>
              </TableRow>
            ) : (
              subjects.map((subject) => (
                <TableRow key={subject.id}>
                  <TableCell>
                    <Badge variant="outline" className="font-mono">
                      {subject.code}
                    </Badge>
                  </TableCell>
                  <TableCell className="font-medium">{subject.name}</TableCell>
                  <TableCell className="text-muted-foreground">
                    {subject.program
                      ? `${subject.program.name} (${subject.program.code})`
                      : "—"}
                  </TableCell>
                  <TableCell>Sem {subject.semester}</TableCell>
                  <TableCell>{Number(subject.credits).toFixed(1)}</TableCell>
                  <TableCell className="text-muted-foreground">
                    {subject.faculty
                      ? `${subject.faculty.full_name} (${subject.faculty.employee_code})`
                      : "Unassigned"}
                  </TableCell>
                  {canManage && (
                    <TableCell className="text-right">
                      <div className="flex items-center justify-end gap-1">
                        <Button
                          size="icon-sm"
                          variant="ghost"
                          aria-label={`Edit ${subject.name}`}
                          onClick={() => openEdit(subject)}
                        >
                          <Pencil className="size-4" />
                        </Button>
                        <Button
                          size="icon-sm"
                          variant="ghost"
                          aria-label={`Delete ${subject.name}`}
                          onClick={() => setDeleteTarget(subject)}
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

      <Dialog open={formOpen} onOpenChange={setFormOpen}>
        <DialogContent className="max-w-lg">
          <form onSubmit={handleSubmit} className="space-y-4">
            <DialogHeader>
              <DialogTitle>
                {editing ? "Edit Subject" : "Add Subject"}
              </DialogTitle>
              <DialogDescription>
                {editing
                  ? "Update subject details or assigned faculty."
                  : "Create a new subject under a program and semester."}
              </DialogDescription>
            </DialogHeader>

            <div className="space-y-3">
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div className="space-y-1.5">
                  <Label htmlFor="subj-program">Program</Label>
                  <Select value={programId} onValueChange={setProgramId}>
                    <SelectTrigger id="subj-program" className="w-full">
                      <SelectValue placeholder="Select program" />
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

                <div className="space-y-1.5">
                  <Label htmlFor="subj-semester">Semester</Label>
                  <Input
                    id="subj-semester"
                    type="number"
                    min={1}
                    max={selectedProgram?.total_semesters ?? 20}
                    value={semester}
                    onChange={(e) => setSemester(e.target.value)}
                    required
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div className="space-y-1.5">
                  <Label htmlFor="subj-code">Subject Code</Label>
                  <Input
                    id="subj-code"
                    placeholder="CS301"
                    value={code}
                    onChange={(e) => setCode(e.target.value.toUpperCase())}
                    required
                  />
                </div>

                <div className="space-y-1.5">
                  <Label htmlFor="subj-credits">Credits</Label>
                  <Input
                    id="subj-credits"
                    type="number"
                    step="0.5"
                    min={0.5}
                    max={20}
                    value={credits}
                    onChange={(e) => setCredits(e.target.value)}
                    required
                  />
                </div>
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="subj-name">Subject Name</Label>
                <Input
                  id="subj-name"
                  placeholder="Data Structures & Algorithms"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  required
                />
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="subj-faculty">Assigned Faculty</Label>
                <Select value={facultyId} onValueChange={setFacultyId}>
                  <SelectTrigger id="subj-faculty" className="w-full">
                    <SelectValue placeholder="Select faculty (optional)" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="none">Unassigned</SelectItem>
                    {faculty.map((member) => (
                      <SelectItem key={member.id} value={member.id}>
                        {member.full_name} ({member.employee_code})
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            </div>

            <DialogFooter>
              <Button
                type="button"
                variant="outline"
                onClick={() => setFormOpen(false)}
                disabled={isPending}
              >
                Cancel
              </Button>
              <Button type="submit" disabled={isPending}>
                {isPending
                  ? "Saving..."
                  : editing
                    ? "Save Changes"
                    : "Create Subject"}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {deleteTarget && (
        <DeleteSubjectDialog
          open={Boolean(deleteTarget)}
          onOpenChange={(open) => {
            if (!open) setDeleteTarget(null);
          }}
          title="Delete Subject"
          description={`Delete "${deleteTarget.code} — ${deleteTarget.name}"? Attendance sessions linked to this subject will also be deleted.`}
          onConfirm={() => deleteSubjectAction({ id: deleteTarget.id })}
        />
      )}
    </div>
  );
}
