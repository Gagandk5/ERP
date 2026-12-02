"use client";

import { useState, useTransition } from "react";
import { Plus, Trash2 } from "lucide-react";
import { toast } from "sonner";
import {
  createBatchAction,
  deleteBatchAction,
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
import type {
  AcademicYear,
  BatchWithRelations,
  ProgramWithDepartment,
} from "@/types";

interface BatchesTabProps {
  batches: BatchWithRelations[];
  programs: ProgramWithDepartment[];
  academicYears: AcademicYear[];
  canManage: boolean;
}

export function BatchesTab({
  batches,
  programs,
  academicYears,
  canManage,
}: BatchesTabProps) {
  const [addOpen, setAddOpen] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<BatchWithRelations | null>(
    null
  );
  const [programId, setProgramId] = useState("");
  const [academicYearId, setAcademicYearId] = useState("");
  const [semester, setSemester] = useState("1");
  const [section, setSection] = useState("A");
  const [isPending, startTransition] = useTransition();

  const defaultAcademicYearId =
    academicYears.find((y) => y.is_current)?.id ?? academicYears[0]?.id ?? "";

  const openCreate = () => {
    setProgramId(programs[0]?.id ?? "");
    setAcademicYearId(defaultAcademicYearId);
    setSemester("1");
    setSection("A");
    setAddOpen(true);
  };

  const selectedProgram = programs.find((p) => p.id === programId);
  const previewName = selectedProgram
    ? `${selectedProgram.code} - Sem ${semester || "?"} - Sec ${section || "?"}`
    : "Select a program";

  const canCreate = programs.length > 0 && academicYears.length > 0;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!programId || !academicYearId) {
      toast.error("Please select both a program and an academic year.");
      return;
    }

    startTransition(async () => {
      const result = await createBatchAction({
        program_id: programId,
        academic_year_id: academicYearId,
        semester,
        section,
      });

      if (result.ok) {
        toast.success(result.message);
        setAddOpen(false);
      } else {
        toast.error(result.message);
      }
    });
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-base font-semibold">Batches / Sections</h2>
          <p className="text-sm text-muted-foreground">
            Create semester sections tied to a program and academic year.
          </p>
        </div>

        {canManage && (
          <Button
            size="sm"
            onClick={openCreate}
            disabled={!canCreate}
            className="gap-1.5"
          >
            <Plus className="size-4" />
            Add Batch / Section
          </Button>
        )}
      </div>

      {canManage && !canCreate && (
        <p className="rounded-md border border-dashed border-border bg-muted/40 px-3 py-2 text-xs text-muted-foreground">
          Create at least one academic year and one program before adding
          batches.
        </p>
      )}

      <div className="rounded-lg border border-border bg-card">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Batch Name</TableHead>
              <TableHead>Program</TableHead>
              <TableHead>Academic Year</TableHead>
              <TableHead>Semester</TableHead>
              <TableHead>Section</TableHead>
              {canManage && <TableHead className="text-right">Actions</TableHead>}
            </TableRow>
          </TableHeader>
          <TableBody>
            {batches.length === 0 ? (
              <TableRow>
                <TableCell
                  colSpan={canManage ? 6 : 5}
                  className="h-24 text-center text-muted-foreground"
                >
                  No batches or sections configured yet.
                </TableCell>
              </TableRow>
            ) : (
              batches.map((batch) => (
                <TableRow key={batch.id}>
                  <TableCell className="font-medium">{batch.name}</TableCell>
                  <TableCell className="text-muted-foreground">
                    {batch.program
                      ? `${batch.program.name} (${batch.program.code})`
                      : "—"}
                  </TableCell>
                  <TableCell>
                    {batch.academic_year ? (
                      <div className="flex items-center gap-1.5">
                        <span>{batch.academic_year.name}</span>
                        {batch.academic_year.is_current && (
                          <Badge variant="secondary" className="text-[10px]">
                            Current
                          </Badge>
                        )}
                      </div>
                    ) : (
                      "—"
                    )}
                  </TableCell>
                  <TableCell>Sem {batch.semester}</TableCell>
                  <TableCell>
                    <Badge variant="outline" className="font-mono">
                      {batch.section}
                    </Badge>
                  </TableCell>
                  {canManage && (
                    <TableCell className="text-right">
                      <Button
                        size="icon-sm"
                        variant="ghost"
                        aria-label={`Delete ${batch.name}`}
                        onClick={() => setDeleteTarget(batch)}
                      >
                        <Trash2 className="size-4 text-destructive" />
                      </Button>
                    </TableCell>
                  )}
                </TableRow>
              ))
            )}
          </TableBody>
        </Table>
      </div>

      <Dialog open={addOpen} onOpenChange={setAddOpen}>
        <DialogContent>
          <form onSubmit={handleSubmit} className="space-y-4">
            <DialogHeader>
              <DialogTitle>Add Batch / Section</DialogTitle>
              <DialogDescription>
                Assign a semester and section to a program and academic year.
              </DialogDescription>
            </DialogHeader>

            <div className="space-y-3">
              <div className="space-y-1.5">
                <Label htmlFor="batch-program">Program</Label>
                <Select value={programId} onValueChange={setProgramId}>
                  <SelectTrigger id="batch-program" className="w-full">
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
                <Label htmlFor="batch-ay">Academic Year</Label>
                <Select
                  value={academicYearId}
                  onValueChange={setAcademicYearId}
                >
                  <SelectTrigger id="batch-ay" className="w-full">
                    <SelectValue placeholder="Select academic year" />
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

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div className="space-y-1.5">
                  <Label htmlFor="batch-semester">Semester</Label>
                  <Input
                    id="batch-semester"
                    type="number"
                    min={1}
                    max={selectedProgram?.total_semesters ?? 20}
                    value={semester}
                    onChange={(e) => setSemester(e.target.value)}
                    required
                  />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="batch-section">Section</Label>
                  <Input
                    id="batch-section"
                    placeholder="A"
                    value={section}
                    onChange={(e) => setSection(e.target.value.toUpperCase())}
                    required
                  />
                </div>
              </div>

              <div className="rounded-md bg-muted/50 px-3 py-2 text-xs text-muted-foreground">
                Generated Name:{" "}
                <span className="font-medium text-foreground">
                  {previewName}
                </span>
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
                {isPending ? "Creating..." : "Create Batch"}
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
          title="Delete Batch / Section"
          description={`Delete "${deleteTarget.name}"?`}
          onConfirm={() => deleteBatchAction({ id: deleteTarget.id })}
        />
      )}
    </div>
  );
}
