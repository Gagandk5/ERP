"use client";

import { useMemo, useState, useTransition } from "react";
import { Download, IndianRupee, Search } from "lucide-react";
import { toast } from "sonner";
import { recordFeePaymentAction } from "@/app/dashboard/fees/actions";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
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
import { formatCurrency, roundCurrency } from "@/lib/format";
import {
  FEE_PAYMENT_METHODS,
  FEE_PAYMENT_METHOD_LABELS,
} from "@/lib/validations/fees";
import type {
  Batch,
  FeeInvoiceStatus,
  FeeInvoiceWithRelations,
  FeePaymentMethod,
} from "@/types";

interface InvoicesTabProps {
  invoices: FeeInvoiceWithRelations[];
  batches: Batch[];
  todayDate: string;
}

const STATUS_BADGE_CLASS: Record<FeeInvoiceStatus, string> = {
  paid: "border-emerald-500/40 bg-emerald-50 text-emerald-800 dark:bg-emerald-950/40 dark:text-emerald-300",
  partial:
    "border-amber-500/50 bg-amber-50 text-amber-800 dark:bg-amber-950/40 dark:text-amber-300",
  pending: "border-border bg-secondary text-secondary-foreground",
  overdue: "border-destructive/40 bg-destructive/10 text-destructive",
  waived: "border-border bg-muted text-muted-foreground",
};

function escapeCsvCell(value: string | number): string {
  const str = String(value);
  if (/[",\n\r]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

export function InvoicesTab({
  invoices,
  batches,
  todayDate,
}: InvoicesTabProps) {
  const [searchQuery, setSearchQuery] = useState("");
  const [batchFilter, setBatchFilter] = useState("all");
  const [statusFilter, setStatusFilter] = useState("all");

  const [collectingInvoice, setCollectingInvoice] =
    useState<FeeInvoiceWithRelations | null>(null);
  const [amount, setAmount] = useState("");
  const [paymentDate, setPaymentDate] = useState(todayDate);
  const [paymentMethod, setPaymentMethod] =
    useState<FeePaymentMethod>("upi");
  const [referenceNumber, setReferenceNumber] = useState("");
  const [remarks, setRemarks] = useState("");
  const [isPending, startTransition] = useTransition();

  const enrichedInvoices = useMemo(() => {
    return invoices.map((inv) => {
      const amountDue = Number(inv.amount_due) || 0;
      const discount = Number(inv.discount_amount) || 0;
      const netDue = roundCurrency(Math.max(amountDue - discount, 0));
      const paid = roundCurrency(Number(inv.amount_paid) || 0);
      const balance = roundCurrency(Math.max(netDue - paid, 0));

      const effectiveStatus: FeeInvoiceStatus =
        inv.status !== "waived" &&
        inv.status !== "paid" &&
        balance > 0 &&
        inv.due_date < todayDate
          ? "overdue"
          : inv.status;

      return {
        raw: inv,
        netDue,
        paid,
        balance,
        effectiveStatus,
      };
    });
  }, [invoices, todayDate]);

  const kpis = useMemo(() => {
    let totalBilled = 0;
    let totalCollected = 0;
    let pendingBalance = 0;
    let unpaidCount = 0;

    for (const item of enrichedInvoices) {
      if (item.raw.status !== "waived") {
        totalBilled += item.netDue;
        pendingBalance += item.balance;
        if (item.balance > 0) {
          unpaidCount += 1;
        }
      }
      totalCollected += item.paid;
    }

    return {
      totalBilled: roundCurrency(totalBilled),
      totalCollected: roundCurrency(totalCollected),
      pendingBalance: roundCurrency(pendingBalance),
      unpaidCount,
    };
  }, [enrichedInvoices]);

  const filteredInvoices = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return enrichedInvoices.filter((item) => {
      if (
        batchFilter !== "all" &&
        item.raw.student?.batch_id !== batchFilter
      ) {
        return false;
      }

      if (statusFilter !== "all" && item.effectiveStatus !== statusFilter) {
        return false;
      }

      if (!q) return true;

      return (
        item.raw.invoice_number.toLowerCase().includes(q) ||
        (item.raw.student?.full_name.toLowerCase().includes(q) ?? false) ||
        (item.raw.student?.roll_number.toLowerCase().includes(q) ?? false)
      );
    });
  }, [enrichedInvoices, searchQuery, batchFilter, statusFilter]);

  const openCollectModal = (
    item: (typeof enrichedInvoices)[number]
  ) => {
    setCollectingInvoice(item.raw);
    setAmount(item.balance.toFixed(2));
    setPaymentDate(todayDate);
    setPaymentMethod("upi");
    setReferenceNumber("");
    setRemarks("");
  };

  const handleRecordPayment = (e: React.FormEvent) => {
    e.preventDefault();
    if (!collectingInvoice) return;

    startTransition(async () => {
      const result = await recordFeePaymentAction({
        invoice_id: collectingInvoice.id,
        amount,
        payment_date: paymentDate,
        payment_method: paymentMethod,
        reference_number: referenceNumber,
        remarks,
      });

      if (result.ok) {
        toast.success(result.message);
        setCollectingInvoice(null);
      } else {
        toast.error(result.message);
      }
    });
  };

  const defaulterRows = useMemo(
    () =>
      enrichedInvoices.filter(
        (item) => item.balance > 0 && item.raw.status !== "waived"
      ),
    [enrichedInvoices]
  );

  const handleExportDefaultersCsv = () => {
    const header = [
      "Invoice Number",
      "Roll Number",
      "Student Name",
      "Batch",
      "Fee Head",
      "Net Due",
      "Paid",
      "Balance",
      "Due Date",
      "Status",
    ];

    const lines = [
      header.map(escapeCsvCell).join(","),
      ...defaulterRows.map((item) =>
        [
          item.raw.invoice_number,
          item.raw.student?.roll_number ?? "",
          item.raw.student?.full_name ?? "",
          item.raw.student?.batch?.name ?? "Unassigned",
          item.raw.fee_structure?.name ?? "",
          item.netDue.toFixed(2),
          item.paid.toFixed(2),
          item.balance.toFixed(2),
          item.raw.due_date,
          item.effectiveStatus.toUpperCase(),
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
    link.download = "fee-defaulters.csv";
    link.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-6">
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground">
              Total Billed
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-semibold tracking-tight">
              {formatCurrency(kpis.totalBilled)}
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground">
              Total Collected
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-semibold tracking-tight text-emerald-700 dark:text-emerald-400">
              {formatCurrency(kpis.totalCollected)}
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground">
              Pending Balance
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-semibold tracking-tight">
              {formatCurrency(kpis.pendingBalance)}
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground">
              Unpaid Invoices
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-semibold tracking-tight">
              {kpis.unpaidCount}
            </div>
          </CardContent>
        </Card>
      </div>

      <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
        <div className="flex flex-1 flex-col gap-3 sm:flex-row">
          <div className="relative flex-1">
            <Search className="pointer-events-none absolute top-1/2 left-2.5 size-4 -translate-y-1/2 text-muted-foreground" />
            <Input
              placeholder="Search student, roll no, or invoice #..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="pl-8"
            />
          </div>

          <Select value={batchFilter} onValueChange={setBatchFilter}>
            <SelectTrigger className="w-full sm:w-52">
              <SelectValue placeholder="All Batches" />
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

          <Select value={statusFilter} onValueChange={setStatusFilter}>
            <SelectTrigger className="w-full sm:w-44">
              <SelectValue placeholder="All Statuses" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All Statuses</SelectItem>
              <SelectItem value="pending">Pending</SelectItem>
              <SelectItem value="partial">Partial</SelectItem>
              <SelectItem value="paid">Paid</SelectItem>
              <SelectItem value="overdue">Overdue</SelectItem>
            </SelectContent>
          </Select>
        </div>

        <Button
          type="button"
          variant="outline"
          size="sm"
          onClick={handleExportDefaultersCsv}
          disabled={defaulterRows.length === 0}
          className="gap-1.5"
        >
          <Download className="size-4" />
          Export Defaulters CSV
        </Button>
      </div>

      <div className="rounded-lg border border-border bg-card">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Invoice #</TableHead>
              <TableHead>Student</TableHead>
              <TableHead>Fee Head</TableHead>
              <TableHead className="text-right">Net Due</TableHead>
              <TableHead className="text-right">Paid</TableHead>
              <TableHead className="text-right">Balance</TableHead>
              <TableHead>Due Date</TableHead>
              <TableHead>Status</TableHead>
              <TableHead className="text-right">Action</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {filteredInvoices.length === 0 ? (
              <TableRow>
                <TableCell
                  colSpan={9}
                  className="h-24 text-center text-muted-foreground"
                >
                  {invoices.length === 0
                    ? "No invoices generated yet. Create a fee structure and run bulk billing."
                    : "No invoices match your search or filters."}
                </TableCell>
              </TableRow>
            ) : (
              filteredInvoices.map((item) => (
                <TableRow key={item.raw.id}>
                  <TableCell className="font-mono text-xs">
                    {item.raw.invoice_number}
                  </TableCell>
                  <TableCell>
                    <div className="font-medium">
                      {item.raw.student?.full_name ?? "—"}
                    </div>
                    <div className="font-mono text-xs text-muted-foreground">
                      {item.raw.student?.roll_number ?? "—"}
                    </div>
                  </TableCell>
                  <TableCell className="text-muted-foreground">
                    {item.raw.fee_structure?.name ?? "—"}
                  </TableCell>
                  <TableCell className="text-right font-mono text-xs">
                    {formatCurrency(item.netDue)}
                  </TableCell>
                  <TableCell className="text-right font-mono text-xs">
                    {formatCurrency(item.paid)}
                  </TableCell>
                  <TableCell className="text-right font-mono text-xs font-semibold">
                    {formatCurrency(item.balance)}
                  </TableCell>
                  <TableCell className="font-mono text-xs">
                    {item.raw.due_date}
                  </TableCell>
                  <TableCell>
                    <Badge
                      variant="outline"
                      className={`capitalize ${STATUS_BADGE_CLASS[item.effectiveStatus]}`}
                    >
                      {item.effectiveStatus}
                    </Badge>
                  </TableCell>
                  <TableCell className="text-right">
                    {item.balance > 0 && item.raw.status !== "waived" ? (
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={() => openCollectModal(item)}
                        className="gap-1"
                      >
                        <IndianRupee className="size-3.5" />
                        Collect Payment
                      </Button>
                    ) : (
                      <span className="text-xs text-muted-foreground">—</span>
                    )}
                  </TableCell>
                </TableRow>
              ))
            )}
          </TableBody>
        </Table>
      </div>

      <Dialog
        open={Boolean(collectingInvoice)}
        onOpenChange={(open) => {
          if (!open) setCollectingInvoice(null);
        }}
      >
        <DialogContent className="max-w-md">
          <form onSubmit={handleRecordPayment} className="space-y-4">
            <DialogHeader>
              <DialogTitle>Collect Fee Payment</DialogTitle>
              <DialogDescription>
                {collectingInvoice
                  ? `Invoice ${collectingInvoice.invoice_number} · ${collectingInvoice.student?.full_name ?? ""} (${collectingInvoice.student?.roll_number ?? ""})`
                  : ""}
              </DialogDescription>
            </DialogHeader>

            <div className="space-y-3">
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div className="space-y-1.5">
                  <Label htmlFor="pay-amount">Amount</Label>
                  <Input
                    id="pay-amount"
                    type="number"
                    step="0.01"
                    min="0.01"
                    value={amount}
                    onChange={(e) => setAmount(e.target.value)}
                    required
                  />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="pay-date">Payment Date</Label>
                  <Input
                    id="pay-date"
                    type="date"
                    value={paymentDate}
                    onChange={(e) => setPaymentDate(e.target.value)}
                    required
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div className="space-y-1.5">
                  <Label htmlFor="pay-method">Payment Method</Label>
                  <Select
                    value={paymentMethod}
                    onValueChange={(val) =>
                      setPaymentMethod(val as FeePaymentMethod)
                    }
                  >
                    <SelectTrigger id="pay-method" className="w-full">
                      <SelectValue placeholder="Method" />
                    </SelectTrigger>
                    <SelectContent>
                      {FEE_PAYMENT_METHODS.map((method) => (
                        <SelectItem key={method} value={method}>
                          {FEE_PAYMENT_METHOD_LABELS[method]}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>

                <div className="space-y-1.5">
                  <Label htmlFor="pay-ref">Reference #</Label>
                  <Input
                    id="pay-ref"
                    placeholder="UTR / Cheque / Txn ID"
                    value={referenceNumber}
                    onChange={(e) => setReferenceNumber(e.target.value)}
                  />
                </div>
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="pay-remarks">Remarks</Label>
                <Input
                  id="pay-remarks"
                  placeholder="Optional payment note"
                  value={remarks}
                  onChange={(e) => setRemarks(e.target.value)}
                />
              </div>
            </div>

            <DialogFooter>
              <Button
                type="button"
                variant="outline"
                onClick={() => setCollectingInvoice(null)}
                disabled={isPending}
              >
                Cancel
              </Button>
              <Button type="submit" disabled={isPending}>
                {isPending ? "Recording..." : "Record Payment"}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
