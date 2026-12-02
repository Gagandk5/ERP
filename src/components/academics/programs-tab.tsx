"use client";

import { useState, useTransition } from "react";
import { Pencil, Plus, Trash2 } from "lucide-react";
import { toast } from "sonner";
import {
  createProgramAction,
  deleteProgramAction,
  updateProgramAction,
} from "@/app/dashboard/academics/actions";
import { ConfirmDeleteDialog } from "@/components/academics/confirm-delete-dialog";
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
import type { Department, ProgramWithDepartment } from "@/types";

interface ProgramsTabProps {
  programs: ProgramWithDepartment[];
  departments: Department[];
  canManage: boolean;
}

export function ProgramsTab({
  programs,
  departments,
  canManage,
}: ProgramsTabProps) {
  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<ProgramWithDepartment | null>(null);
  const [deleteTarget, setDeleteTarget] =
    useState<ProgramWithDepartment | null>(null);
  const [departmentId, setDepartmentId] = useState("");
  const [name, setName] = useState("");
  const [code, setCode] = useState("");
  const [durationYears, setDurationYears] = useState("4");
  const [totalSemesters, setTotalSemesters] = useState("8");
  const [isPending, startTransition] = useTransition();

  const openCreate = () => {
    setEditing(null);
    setDepartmentId(departments[0]?.id ?? "");
    setName("");
    setCode("");
    setDurationYears("4");
    setTotalSemesters("8");
    setFormOpen(true);
  };

  const openEdit = (program: ProgramWithDepartment) => {
    setEditing(program);
    setDepartmentId(program.department_id);
    setName(program.name);
    setCode(program.code);
    setDurationYears(String(program.duration_years));
    setTotalSemesters(String(program.total_semesters));
    setFormOpen(true);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!departmentId) {
      toast.error("Please select a department.");
      return;
    }

    startTransition(async () => {
      const result = editing
        ? await updateProgramAction({
            id: editing.id,
            department_id: departmentId,
            name,
            code,
            duration_years: durationYears,
            total_semesters: totalSemesters,
          })
        : await createProgramAction({
            department_id: departmentId,
            name,
            code,
            duration_years: durationYears,
            total_semesters: totalSemesters,
          });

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
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-base font-semibold">Programs</h2>
          <p className="text-sm text-muted-foreground">
            Configure degree and diploma programs linked to departments.
          </p>
        </div>

        {canManage && (
          <Button
            size="sm"
            onClick={openCreate}
            disabled={departments.length === 0}
            className="gap-1.5"
          >
            <Plus className="size-4" />
            Add Program
          </Button>
        )}
      </div>

      {canManage && departments.length === 0 && (
        <p className="rounded-md border border-dashed border-border bg-muted/40 px-3 py-2 text-xs text-muted-foreground">
          Create at least one department before adding programs.
        </p>
      )}

      <div className="rounded-lg border border-border bg-card">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Code</TableHead>
              <TableHead>Program Name</TableHead>
              <TableHead>Department</TableHead>
              <TableHead>Duration</TableHead>
              <TableHead>Semesters</TableHead>
              {canManage && <TableHead className="text-right">Actions</TableHead>}
            </TableRow>
          </TableHeader>
          <TableBody>
            {programs.length === 0 ? (
              <TableRow>
                <TableCell
                  colSpan={canManage ? 6 : 5}
                  className="h-24 text-center text-muted-foreground"
                >
                  No programs configured yet.
                </TableCell>
              </TableRow>
            ) : (
              programs.map((program) => (
                <TableRow key={program.id}>
                  <TableCell>
                    <Badge variant="outline" className="font-mono">
                      {program.code}
                    </Badge>
                  </TableCell>
                  <TableCell className="font-medium">{program.name}</TableCell>
                  <TableCell className="text-muted-foreground">
                    {program.department
                      ? `${program.department.name} (${program.department.code})`
                      : "—"}
                  </TableCell>
                  <TableCell>{program.duration_years} yrs</TableCell>
                  <TableCell>{program.total_semesters}</TableCell>
                  {canManage && (
                    <TableCell className="text-right">
                      <div className="flex items-center justify-end gap-1">
                        <Button
                          size="icon-sm"
                          variant="ghost"
                          aria-label={`Edit ${program.name}`}
                          onClick={() => openEdit(program)}
                        >
                          <Pencil className="size-4" />
                        </Button>
                        <Button
                          size="icon-sm"
                          variant="ghost"
                          aria-label={`Delete ${program.name}`}
                          onClick={() => setDeleteTarget(program)}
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
        <DialogContent>
          <form onSubmit={handleSubmit} className="space-y-4">
            <DialogHeader>
              <DialogTitle>
                {editing ? "Edit Program" : "Add Program"}
              </DialogTitle>
              <DialogDescription>
                {editing
                  ? "Update the program configuration."
                  : "Create a new academic program under a department."}
              </DialogDescription>
            </DialogHeader>

            <div className="space-y-3">
              <div className="space-y-1.5">
                <Label htmlFor="prog-dept">Department</Label>
                <Select value={departmentId} onValueChange={setDepartmentId}>
                  <SelectTrigger id="prog-dept" className="w-full">
                    <SelectValue placeholder="Select department" />
                  </SelectTrigger>
                  <SelectContent>
                    {departments.map((dept) => (
                      <SelectItem key={dept.id} value={dept.id}>
                        {dept.name} ({dept.code})
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="prog-name">Program Name</Label>
                <Input
                  id="prog-name"
                  placeholder="B.E. Computer Science"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  required
                />
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="prog-code">Program Code</Label>
                <Input
                  id="prog-code"
                  placeholder="BE-CSE"
                  value={code}
                  onChange={(e) => setCode(e.target.value.toUpperCase())}
                  required
                />
              </div>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div className="space-y-1.5">
                  <Label htmlFor="prog-duration">Duration (Years)</Label>
                  <Input
                    id="prog-duration"
                    type="number"
                    min={1}
                    max={10}
                    value={durationYears}
                    onChange={(e) => setDurationYears(e.target.value)}
                    required
                  />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="prog-semesters">Total Semesters</Label>
                  <Input
                    id="prog-semesters"
                    type="number"
                    min={1}
                    max={20}
                    value={totalSemesters}
                    onChange={(e) => setTotalSemesters(e.target.value)}
                    required
                  />
                </div>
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
                    : "Create Program"}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {deleteTarget && (
        <ConfirmDeleteDialog
          open={Boolean(deleteTarget)}
          onOpenChange={(open) => {
            if (!open) setDeleteTarget(null);
          }}
          title="Delete Program"
          description={`Delete "${deleteTarget.name}" (${deleteTarget.code})? Any batches linked to this program will also be removed.`}
          onConfirm={() => deleteProgramAction({ id: deleteTarget.id })}
        />
      )}
    </div>
  );
}
