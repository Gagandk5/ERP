"use client";

import { useMemo, useState, useTransition } from "react";
import { CheckCircle2, FileSpreadsheet, Plus, Trash2 } from "lucide-react";
import { toast } from "sonner";
import {
  createFeeStructureAction,
  deleteFeeStructureAction,
  generateBatchInvoicesAction,
} from "@/app/dashboard/fees/actions";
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
import { formatCurrency } from "@/lib/format";
import type {
  AcademicYear,
  Batch,
  FeeStructureWithRelations,
  Program,
} from "@/types";

interface FeeStructuresTabProps {
  structures: FeeStructureWithRelations[];
  academicYears: AcademicYear[];
  programs: Program[];
  batches: Batch[];
  todayDate: string;
}

export function FeeStructuresTab({
  structures,
  academicYears,
  programs,
  batches,
  todayDate,
}: FeeStructuresTabProps) {
  const [addOpen, setAddOpen] = useState(false);
  const [billingOpen, setBillingOpen] = useState(false);
  const [deleteTarget, setDeleteTarget] =
    useState<FeeStructureWithRelations | null>(null);

  // Add Fee Structure state
  const [academicYearId, setAcademicYearId] = useState("");
  const [programId, setProgramId] = useState("");
  const [semester, setSemester] = useState("1");
  const [name, setName] = useState("");
  const [amount, setAmount] = useState("");
  const [dueDate, setDueDate] = useState(todayDate);

  // Generate Batch Invoices state
  const [billingBatchId, setBillingBatchId] = useState("");
  const [billingStructureId, setBillingStructureId] = useState("");
  const [billingSummary, setBillingSummary] = useState<{
    created_count: number;
    skipped_count: number;
  } | null>(null);

  const [isPending, startTransition] = useTransition();

  const defaultAcademicYearId =
    academicYears.find((y) => y.is_current)?.id ?? academicYears[0]?.id ?? "";

  const selectedProgram = programs.find((p) => p.id === programId);

  const openAddDialog = () => {
    setAcademicYearId(defaultAcademicYearId);
    setProgramId(programs[0]?.id ?? "");
    setSemester("1");
    setName("");
    setAmount("");
    setDueDate(todayDate);
    setAddOpen(true);
  };

  const selectedBillingBatch = batches.find((b) => b.id === billingBatchId);

  const matchingStructuresForBatch = useMemo(() => {
    if (!selectedBillingBatch) return [];
    return structures.filter(
      (s) =>
        s.academic_year_id === selectedBillingBatch.academic_year_id &&
        s.program_id === selectedBillingBatch.program_id &&
        s.semester === selectedBillingBatch.semester
    );
  }, [structures, selectedBillingBatch]);

  const activeBillingStructureId = matchingStructuresForBatch.some(
    (s) => s.id === billingStructureId
  )
    ? billingStructureId
    : (matchingStructuresForBatch[0]?.id ?? "");

  const openBillingDialog = () => {
    const firstBatch = batches[0];
    setBillingBatchId(firstBatch?.id ?? "");
    if (firstBatch) {
      const firstMatch = structures.find(
        (s) =>
          s.academic_year_id === firstBatch.academic_year_id &&
          s.program_id === firstBatch.program_id &&
          s.semester === firstBatch.semester
      );
      setBillingStructureId(firstMatch?.id ?? "");
    } else {
      setBillingStructureId("");
    }
    setBillingSummary(null);
    setBillingOpen(true);
  };

  const handleBatchSelectionChange = (nextBatchId: string) => {
    setBillingBatchId(nextBatchId);
    setBillingSummary(null);
    const nextBatch = batches.find((b) => b.id === nextBatchId);
    if (!nextBatch) {
      setBillingStructureId("");
      return;
    }
    const firstMatch = structures.find(
      (s) =>
        s.academic_year_id === nextBatch.academic_year_id &&
        s.program_id === nextBatch.program_id &&
        s.semester === nextBatch.semester
    );
    setBillingStructureId(firstMatch?.id ?? "");
  };

  const handleCreateStructure = (e: React.FormEvent) => {
    e.preventDefault();
    if (!academicYearId || !programId) {
      toast.error("Please select an academic year and program.");
      return;
    }

    startTransition(async () => {
      const result = await createFeeStructureAction({
        academic_year_id: academicYearId,
        program_id: programId,
        semester,
        name,
        amount,
        due_date: dueDate,
      });

      if (result.ok) {
        toast.success(result.message);
        setAddOpen(false);
      } else {
        toast.error(result.message);
      }
    });
  };

  const handleGenerateInvoices = (e: React.FormEvent) => {
    e.preventDefault();
    if (!billingBatchId || !activeBillingStructureId) {
      toast.error("Select both a batch and a matching fee structure.");
      return;
    }

    startTransition(async () => {
      const result = await generateBatchInvoicesAction({
        batch_id: billingBatchId,
        fee_structure_id: activeBillingStructureId,
      });

      if (result.ok) {
        if (result.data) {
          setBillingSummary(result.data);
        }
        toast.success(result.message);
      } else {
        toast.error(result.message);
      }
    });
  };

  const handleDelete = () => {
    if (!deleteTarget) return;
    startTransition(async () => {
      const result = await deleteFeeStructureAction({ id: deleteTarget.id });
      if (result.ok) {
        toast.success(result.message);
        setDeleteTarget(null);
      } else {
        toast.error(result.message);
      }
    });
  };

  const canAddStructure = academicYears.length > 0 && programs.length > 0;
  const canGenerateBilling = batches.length > 0 && structures.length > 0;

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-base font-semibold">
            Fee Structures &amp; Bulk Billing
          </h2>
          <p className="text-sm text-muted-foreground">
            Define fee heads per program, semester, and academic year, then
            generate batch invoices.
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={openBillingDialog}
            disabled={!canGenerateBilling}
            className="gap-1.5"
          >
            <FileSpreadsheet className="size-4" />
            Generate Batch Invoices
          </Button>
          <Button
            type="button"
            size="sm"
            onClick={openAddDialog}
            disabled={!canAddStructure}
            className="gap-1.5"
          >
            <Plus className="size-4" />
            Add Fee Structure
          </Button>
        </div>
      </div>

      {!canAddStructure && (
        <p className="rounded-md border border-dashed border-border bg-muted/40 px-3 py-2 text-xs text-muted-foreground">
          Configure at least one academic year and one program in Academics
          before creating fee structures.
        </p>
      )}

      <div className="rounded-lg border border-border bg-card">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Fee Head</TableHead>
              <TableHead>Academic Year</TableHead>
              <TableHead>Program</TableHead>
              <TableHead>Semester</TableHead>
              <TableHead className="text-right">Amount</TableHead>
              <TableHead>Due Date</TableHead>
              <TableHead className="text-right">Actions</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {structures.length === 0 ? (
              <TableRow>
                <TableCell
                  colSpan={7}
                  className="h-24 text-center text-muted-foreground"
                >
                  No fee structures defined yet.
                </TableCell>
              </TableRow>
            ) : (
              structures.map((item) => (
                <TableRow key={item.id}>
                  <TableCell className="font-medium">{item.name}</TableCell>
                  <TableCell>
                    {item.academic_year ? (
                      <div className="flex items-center gap-1.5">
                        <span>{item.academic_year.name}</span>
                        {item.academic_year.is_current && (
                          <Badge variant="secondary" className="text-[10px]">
                            Current
                          </Badge>
                        )}
                      </div>
                    ) : (
                      "—"
                    )}
                  </TableCell>
                  <TableCell className="text-muted-foreground">
                    {item.program
                      ? `${item.program.name} (${item.program.code})`
                      : "—"}
                  </TableCell>
                  <TableCell>Sem {item.semester}</TableCell>
                  <TableCell className="text-right font-mono text-xs font-semibold">
                    {formatCurrency(Number(item.amount))}
                  </TableCell>
                  <TableCell className="font-mono text-xs">
                    {item.due_date}
                  </TableCell>
                  <TableCell className="text-right">
                    <Button
                      size="icon-sm"
                      variant="ghost"
                      aria-label={`Delete ${item.name}`}
                      onClick={() => setDeleteTarget(item)}
                    >
                      <Trash2 className="size-4 text-destructive" />
                    </Button>
                  </TableCell>
                </TableRow>
              ))
            )}
          </TableBody>
        </Table>
      </div>

      {/* Add Fee Structure Dialog */}
      <Dialog open={addOpen} onOpenChange={setAddOpen}>
        <DialogContent className="max-w-lg">
          <form onSubmit={handleCreateStructure} className="space-y-4">
            <DialogHeader>
              <DialogTitle>Add Fee Structure</DialogTitle>
              <DialogDescription>
                Create a fee head for a specific academic year, program, and
                semester.
              </DialogDescription>
            </DialogHeader>

            <div className="space-y-3">
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div className="space-y-1.5">
                  <Label htmlFor="fs-ay">Academic Year</Label>
                  <Select
                    value={academicYearId}
                    onValueChange={setAcademicYearId}
                  >
                    <SelectTrigger id="fs-ay" className="w-full">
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
                  <Label htmlFor="fs-program">Program</Label>
                  <Select value={programId} onValueChange={setProgramId}>
                    <SelectTrigger id="fs-program" className="w-full">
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

              <div className="space-y-1.5">
                <Label htmlFor="fs-name">Fee Head Name</Label>
                <Input
                  id="fs-name"
                  placeholder="Tuition Fee"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  required
                />
              </div>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                <div className="space-y-1.5">
                  <Label htmlFor="fs-sem">Semester</Label>
                  <Input
                    id="fs-sem"
                    type="number"
                    min={1}
                    max={selectedProgram?.total_semesters ?? 20}
                    value={semester}
                    onChange={(e) => setSemester(e.target.value)}
                    required
                  />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="fs-amount">Amount</Label>
                  <Input
                    id="fs-amount"
                    type="number"
                    step="0.01"
                    min="0.01"
                    placeholder="45000"
                    value={amount}
                    onChange={(e) => setAmount(e.target.value)}
                    required
                  />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="fs-due">Due Date</Label>
                  <Input
                    id="fs-due"
                    type="date"
                    value={dueDate}
                    onChange={(e) => setDueDate(e.target.value)}
                    required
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
                {isPending ? "Saving..." : "Create Fee Structure"}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* Generate Batch Invoices Dialog */}
      <Dialog open={billingOpen} onOpenChange={setBillingOpen}>
        <DialogContent className="max-w-lg">
          <form onSubmit={handleGenerateInvoices} className="space-y-4">
            <DialogHeader>
              <DialogTitle>Generate Batch Invoices</DialogTitle>
              <DialogDescription>
                Create fee invoices for all active students in a batch who do
                not yet have an invoice for the selected fee structure.
              </DialogDescription>
            </DialogHeader>

            <div className="space-y-3">
              <div className="space-y-1.5">
                <Label htmlFor="bill-batch">Batch</Label>
                <Select
                  value={billingBatchId}
                  onValueChange={handleBatchSelectionChange}
                >
                  <SelectTrigger id="bill-batch" className="w-full">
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
                <Label htmlFor="bill-structure">Matching Fee Structure</Label>
                <Select
                  value={activeBillingStructureId}
                  onValueChange={setBillingStructureId}
                  disabled={matchingStructuresForBatch.length === 0}
                >
                  <SelectTrigger id="bill-structure" className="w-full">
                    <SelectValue
                      placeholder={
                        matchingStructuresForBatch.length === 0
                          ? "No matching fee structure for batch"
                          : "Select fee structure"
                      }
                    />
                  </SelectTrigger>
                  <SelectContent>
                    {matchingStructuresForBatch.map((s) => (
                      <SelectItem key={s.id} value={s.id}>
                        {s.name} — {formatCurrency(Number(s.amount))} (Due{" "}
                        {s.due_date})
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              {selectedBillingBatch &&
                matchingStructuresForBatch.length === 0 && (
                  <p className="rounded-md border border-dashed border-border bg-muted/40 px-3 py-2 text-xs text-muted-foreground">
                    No fee structures exist for this batch&apos;s academic year,
                    program, and semester (Sem {selectedBillingBatch.semester}).
                  </p>
                )}

              {billingSummary && (
                <div className="flex items-center gap-2 rounded-md border border-emerald-500/40 bg-emerald-50 px-3 py-2.5 text-sm text-emerald-900 dark:bg-emerald-950/30 dark:text-emerald-200">
                  <CheckCircle2 className="size-4 shrink-0 text-emerald-600 dark:text-emerald-400" />
                  <span>
                    Created <strong>{billingSummary.created_count}</strong>{" "}
                    invoice(s); skipped{" "}
                    <strong>{billingSummary.skipped_count}</strong> existing.
                  </span>
                </div>
              )}
            </div>

            <DialogFooter>
              <Button
                type="button"
                variant="outline"
                onClick={() => setBillingOpen(false)}
                disabled={isPending}
              >
                Close
              </Button>
              <Button
                type="submit"
                disabled={isPending || !activeBillingStructureId}
              >
                {isPending ? "Generating..." : "Generate Invoices"}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* Delete Fee Structure Dialog */}
      <Dialog
        open={Boolean(deleteTarget)}
        onOpenChange={(open) => {
          if (!open) setDeleteTarget(null);
        }}
      >
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Delete Fee Structure</DialogTitle>
            <DialogDescription>
              {deleteTarget
                ? `Delete "${deleteTarget.name}" (${formatCurrency(Number(deleteTarget.amount))})? This cannot be undone if no invoices reference it.`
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
