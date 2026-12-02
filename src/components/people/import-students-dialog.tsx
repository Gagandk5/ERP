"use client";

import { useState, useTransition } from "react";
import { AlertCircle, CheckCircle2, Download, Upload } from "lucide-react";
import { toast } from "sonner";
import { bulkImportStudentsAction } from "@/app/dashboard/people/actions";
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
import {
  getSampleStudentsCsv,
  parseCsvRows,
  STUDENT_CSV_HEADERS,
} from "@/lib/csv";
import { csvStudentRowSchema } from "@/lib/validations/people";
import type { Batch } from "@/types";

interface ParsedStudentRow {
  roll_number: string;
  full_name: string;
  email?: string;
  phone?: string;
  guardian_name?: string;
  guardian_phone?: string;
  admission_date?: string;
}

interface RowValidationError {
  rowNumber: number;
  message: string;
}

interface ImportStudentsDialogProps {
  batches: Batch[];
}

export function ImportStudentsDialog({ batches }: ImportStudentsDialogProps) {
  const [open, setOpen] = useState(false);
  const [targetBatchId, setTargetBatchId] = useState<string>("none");
  const [fileName, setFileName] = useState<string | null>(null);
  const [validRows, setValidRows] = useState<ParsedStudentRow[]>([]);
  const [rowErrors, setRowErrors] = useState<RowValidationError[]>([]);
  const [totalDataRows, setTotalDataRows] = useState(0);
  const [importSummary, setImportSummary] = useState<{
    inserted: number;
    skipped: number;
  } | null>(null);
  const [isPending, startTransition] = useTransition();

  const resetState = () => {
    setFileName(null);
    setValidRows([]);
    setRowErrors([]);
    setTotalDataRows(0);
    setImportSummary(null);
    setTargetBatchId(batches[0]?.id ?? "none");
  };

  const handleDownloadSample = () => {
    const blob = new Blob([getSampleStudentsCsv()], {
      type: "text/csv;charset=utf-8;",
    });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = "students_sample.csv";
    link.click();
    URL.revokeObjectURL(url);
  };

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    setImportSummary(null);

    if (!file) {
      setFileName(null);
      setValidRows([]);
      setRowErrors([]);
      setTotalDataRows(0);
      return;
    }

    setFileName(file.name);
    const text = await file.text();
    const rawRows = parseCsvRows(text);

    if (rawRows.length < 2) {
      setTotalDataRows(0);
      setValidRows([]);
      setRowErrors([
        {
          rowNumber: 1,
          message:
            "CSV must include a header row and at least one student data row.",
        },
      ]);
      return;
    }

    const headerCells = rawRows[0].map((h) => h.toLowerCase().trim());
    const headerIndex = new Map<string, number>();
    headerCells.forEach((col, idx) => {
      headerIndex.set(col, idx);
    });

    if (
      !headerIndex.has("roll_number") ||
      !headerIndex.has("full_name")
    ) {
      setTotalDataRows(rawRows.length - 1);
      setValidRows([]);
      setRowErrors([
        {
          rowNumber: 1,
          message: `Missing required columns. Expected header: ${STUDENT_CSV_HEADERS.join(",")}`,
        },
      ]);
      return;
    }

    const getCell = (cells: string[], key: string) => {
      const idx = headerIndex.get(key);
      return idx !== undefined ? (cells[idx] ?? "").trim() : "";
    };

    const parsedValid: ParsedStudentRow[] = [];
    const errors: RowValidationError[] = [];

    for (let i = 1; i < rawRows.length; i += 1) {
      const cells = rawRows[i];
      const candidate = {
        roll_number: getCell(cells, "roll_number"),
        full_name: getCell(cells, "full_name"),
        email: getCell(cells, "email"),
        phone: getCell(cells, "phone"),
        guardian_name: getCell(cells, "guardian_name"),
        guardian_phone: getCell(cells, "guardian_phone"),
        admission_date: getCell(cells, "admission_date"),
      };

      const check = csvStudentRowSchema.safeParse(candidate);
      if (!check.success) {
        errors.push({
          rowNumber: i + 1,
          message: check.error.issues[0]?.message ?? "Invalid row format",
        });
      } else {
        parsedValid.push({
          roll_number: check.data.roll_number,
          full_name: check.data.full_name,
          email: check.data.email ?? undefined,
          phone: check.data.phone ?? undefined,
          guardian_name: check.data.guardian_name ?? undefined,
          guardian_phone: check.data.guardian_phone ?? undefined,
          admission_date: check.data.admission_date ?? undefined,
        });
      }
    }

    setTotalDataRows(rawRows.length - 1);
    setValidRows(parsedValid);
    setRowErrors(errors);
  };

  const handleImport = () => {
    if (validRows.length === 0) {
      toast.error("No valid student rows to import.");
      return;
    }

    startTransition(async () => {
      const result = await bulkImportStudentsAction({
        batch_id: targetBatchId === "none" ? null : targetBatchId,
        rows: validRows,
      });

      if (!result.ok) {
        toast.error(result.message);
        return;
      }

      if (result.data) {
        setImportSummary(result.data);
      }
      toast.success(result.message);
    });
  };

  const previewRows = validRows.slice(0, 5);

  return (
    <Dialog
      open={open}
      onOpenChange={(nextOpen) => {
        setOpen(nextOpen);
        if (nextOpen) {
          resetState();
        }
      }}
    >
      <DialogTrigger asChild>
        <Button variant="outline" size="sm" className="gap-1.5">
          <Upload className="size-4" />
          Import CSV
        </Button>
      </DialogTrigger>
      <DialogContent className="max-w-2xl">
        <DialogHeader>
          <DialogTitle>Bulk Import Students (CSV)</DialogTitle>
          <DialogDescription>
            Upload a CSV file to import students into a selected batch. Duplicate
            roll numbers are automatically skipped.
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-4">
          <div className="flex flex-wrap items-end justify-between gap-3">
            <div className="min-w-56 flex-1 space-y-1.5">
              <Label htmlFor="csv-target-batch">Target Batch</Label>
              <Select value={targetBatchId} onValueChange={setTargetBatchId}>
                <SelectTrigger id="csv-target-batch" className="w-full">
                  <SelectValue placeholder="Select target batch" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="none">No Batch (Unassigned)</SelectItem>
                  {batches.map((batch) => (
                    <SelectItem key={batch.id} value={batch.id}>
                      {batch.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={handleDownloadSample}
              className="gap-1.5"
            >
              <Download className="size-4" />
              Download Sample CSV
            </Button>
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="csv-file-input">CSV File</Label>
            <Input
              id="csv-file-input"
              type="file"
              accept=".csv,text/csv"
              onChange={handleFileChange}
            />
            {fileName && (
              <div className="flex flex-wrap items-center gap-2 pt-1 text-xs text-muted-foreground">
                <span>File: {fileName}</span>
                <Badge variant="outline">Total Rows: {totalDataRows}</Badge>
                <Badge variant="secondary">Valid: {validRows.length}</Badge>
                {rowErrors.length > 0 && (
                  <Badge variant="destructive">
                    Invalid: {rowErrors.length}
                  </Badge>
                )}
              </div>
            )}
          </div>

          {rowErrors.length > 0 && (
            <div className="max-h-32 overflow-y-auto rounded-md border border-destructive/40 bg-destructive/10 p-3 text-xs text-destructive">
              <div className="mb-1 flex items-center gap-1.5 font-medium">
                <AlertCircle className="size-3.5 shrink-0" />
                <span>Row Validation Errors</span>
              </div>
              <ul className="space-y-0.5 pl-5 list-disc">
                {rowErrors.slice(0, 10).map((err, idx) => (
                  <li key={`${err.rowNumber}-${idx}`}>
                    Row {err.rowNumber}: {err.message}
                  </li>
                ))}
                {rowErrors.length > 10 && (
                  <li>...and {rowErrors.length - 10} more error(s).</li>
                )}
              </ul>
            </div>
          )}

          {previewRows.length > 0 && (
            <div className="space-y-1.5">
              <p className="text-xs font-medium text-muted-foreground">
                Preview (first {previewRows.length} of {validRows.length} valid
                rows)
              </p>
              <div className="overflow-x-auto rounded-md border border-border">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Roll No</TableHead>
                      <TableHead>Full Name</TableHead>
                      <TableHead>Email</TableHead>
                      <TableHead>Phone</TableHead>
                      <TableHead>Admission</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {previewRows.map((row, idx) => (
                      <TableRow key={`${row.roll_number}-${idx}`}>
                        <TableCell className="font-mono text-xs">
                          {row.roll_number}
                        </TableCell>
                        <TableCell className="text-xs font-medium">
                          {row.full_name}
                        </TableCell>
                        <TableCell className="text-xs text-muted-foreground">
                          {row.email || "—"}
                        </TableCell>
                        <TableCell className="text-xs text-muted-foreground">
                          {row.phone || "—"}
                        </TableCell>
                        <TableCell className="font-mono text-xs text-muted-foreground">
                          {row.admission_date || "—"}
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </div>
            </div>
          )}

          {importSummary && (
            <div className="flex items-center gap-2 rounded-md border border-emerald-500/40 bg-emerald-50 px-3 py-2.5 text-sm text-emerald-900 dark:bg-emerald-950/30 dark:text-emerald-200">
              <CheckCircle2 className="size-4 shrink-0 text-emerald-600 dark:text-emerald-400" />
              <span>
                Import complete: <strong>{importSummary.inserted}</strong>{" "}
                inserted, <strong>{importSummary.skipped}</strong> skipped
                (duplicate roll numbers).
              </span>
            </div>
          )}
        </div>

        <DialogFooter>
          <Button
            type="button"
            variant="outline"
            onClick={() => setOpen(false)}
            disabled={isPending}
          >
            Close
          </Button>
          <Button
            type="button"
            onClick={handleImport}
            disabled={isPending || validRows.length === 0}
          >
            {isPending
              ? "Importing..."
              : `Import ${validRows.length} Valid Student${validRows.length === 1 ? "" : "s"}`}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
