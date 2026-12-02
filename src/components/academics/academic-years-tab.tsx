"use client";

import { useState, useTransition } from "react";
import { CheckCircle2, Plus, Trash2 } from "lucide-react";
import { toast } from "sonner";
import {
  createAcademicYearAction,
  deleteAcademicYearAction,
  setCurrentAcademicYearAction,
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
  DialogTrigger,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import type { AcademicYear } from "@/types";

interface AcademicYearsTabProps {
  academicYears: AcademicYear[];
  canManage: boolean;
}

export function AcademicYearsTab({
  academicYears,
  canManage,
}: AcademicYearsTabProps) {
  const [addOpen, setAddOpen] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<AcademicYear | null>(null);
  const [name, setName] = useState("");
  const [startDate, setStartDate] = useState("");
  const [endDate, setEndDate] = useState("");
  const [isCurrent, setIsCurrent] = useState(false);
  const [isPending, startTransition] = useTransition();
  const [switchingId, setSwitchingId] = useState<string | null>(null);

  const resetForm = () => {
    setName("");
    setStartDate("");
    setEndDate("");
    setIsCurrent(false);
  };

  const handleCreate = (e: React.FormEvent) => {
    e.preventDefault();
    startTransition(async () => {
      const result = await createAcademicYearAction({
        name,
        start_date: startDate,
        end_date: endDate,
        is_current: isCurrent,
      });

      if (result.ok) {
        toast.success(result.message);
        resetForm();
        setAddOpen(false);
      } else {
        toast.error(result.message);
      }
    });
  };

  const handleSetCurrent = (year: AcademicYear) => {
    setSwitchingId(year.id);
    startTransition(async () => {
      const result = await setCurrentAcademicYearAction({ id: year.id });
      setSwitchingId(null);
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
        <div>
          <h2 className="text-base font-semibold">Academic Years</h2>
          <p className="text-sm text-muted-foreground">
            Define academic sessions and designate the active year for your
            institution.
          </p>
        </div>

        {canManage && (
          <Dialog
            open={addOpen}
            onOpenChange={(open) => {
              setAddOpen(open);
              if (!open) resetForm();
            }}
          >
            <DialogTrigger asChild>
              <Button size="sm" className="gap-1.5">
                <Plus className="size-4" />
                Add Academic Year
              </Button>
            </DialogTrigger>
            <DialogContent>
              <form onSubmit={handleCreate} className="space-y-4">
                <DialogHeader>
                  <DialogTitle>Add Academic Year</DialogTitle>
                  <DialogDescription>
                    Create a new academic year session (for example, 2026-2027).
                  </DialogDescription>
                </DialogHeader>

                <div className="space-y-3">
                  <div className="space-y-1.5">
                    <Label htmlFor="ay-name">Name</Label>
                    <Input
                      id="ay-name"
                      placeholder="2026-2027"
                      value={name}
                      onChange={(e) => setName(e.target.value)}
                      required
                    />
                  </div>
                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                    <div className="space-y-1.5">
                      <Label htmlFor="ay-start">Start Date</Label>
                      <Input
                        id="ay-start"
                        type="date"
                        value={startDate}
                        onChange={(e) => setStartDate(e.target.value)}
                        required
                      />
                    </div>
                    <div className="space-y-1.5">
                      <Label htmlFor="ay-end">End Date</Label>
                      <Input
                        id="ay-end"
                        type="date"
                        value={endDate}
                        onChange={(e) => setEndDate(e.target.value)}
                        required
                      />
                    </div>
                  </div>
                  <label className="flex items-center gap-2 text-sm text-foreground">
                    <input
                      type="checkbox"
                      checked={isCurrent}
                      onChange={(e) => setIsCurrent(e.target.checked)}
                      className="size-4 rounded border-input accent-primary"
                    />
                    Set as current academic year immediately
                  </label>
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
                    {isPending ? "Saving..." : "Create Academic Year"}
                  </Button>
                </DialogFooter>
              </form>
            </DialogContent>
          </Dialog>
        )}
      </div>

      <div className="rounded-lg border border-border bg-card">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Academic Year</TableHead>
              <TableHead>Start Date</TableHead>
              <TableHead>End Date</TableHead>
              <TableHead>Status</TableHead>
              {canManage && <TableHead className="text-right">Actions</TableHead>}
            </TableRow>
          </TableHeader>
          <TableBody>
            {academicYears.length === 0 ? (
              <TableRow>
                <TableCell
                  colSpan={canManage ? 5 : 4}
                  className="h-24 text-center text-muted-foreground"
                >
                  No academic years configured yet.
                </TableCell>
              </TableRow>
            ) : (
              academicYears.map((year) => (
                <TableRow key={year.id}>
                  <TableCell className="font-medium">{year.name}</TableCell>
                  <TableCell className="font-mono text-xs">
                    {year.start_date}
                  </TableCell>
                  <TableCell className="font-mono text-xs">
                    {year.end_date}
                  </TableCell>
                  <TableCell>
                    {year.is_current ? (
                      <Badge variant="secondary" className="gap-1">
                        <CheckCircle2 className="size-3 text-emerald-600 dark:text-emerald-400" />
                        Current
                      </Badge>
                    ) : (
                      <Badge variant="outline" className="text-muted-foreground">
                        Inactive
                      </Badge>
                    )}
                  </TableCell>
                  {canManage && (
                    <TableCell className="text-right">
                      <div className="flex items-center justify-end gap-2">
                        {!year.is_current && (
                          <Button
                            size="sm"
                            variant="outline"
                            onClick={() => handleSetCurrent(year)}
                            disabled={isPending && switchingId === year.id}
                          >
                            {isPending && switchingId === year.id
                              ? "Updating..."
                              : "Set as Current"}
                          </Button>
                        )}
                        <Button
                          size="icon-sm"
                          variant="ghost"
                          aria-label={`Delete ${year.name}`}
                          onClick={() => setDeleteTarget(year)}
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

      {deleteTarget && (
        <ConfirmDeleteDialog
          open={Boolean(deleteTarget)}
          onOpenChange={(open) => {
            if (!open) setDeleteTarget(null);
          }}
          title="Delete Academic Year"
          description={`Delete "${deleteTarget.name}"? Any batches linked to this academic year will also be removed.`}
          onConfirm={() => deleteAcademicYearAction({ id: deleteTarget.id })}
        />
      )}
    </div>
  );
}
