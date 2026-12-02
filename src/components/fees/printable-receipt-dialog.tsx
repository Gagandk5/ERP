"use client";

import { Printer } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Separator } from "@/components/ui/separator";
import { formatCurrency } from "@/lib/format";
import { FEE_PAYMENT_METHOD_LABELS } from "@/lib/validations/fees";
import type { FeePaymentWithRelations, Institution } from "@/types";

interface PrintableReceiptDialogProps {
  payment: FeePaymentWithRelations | null;
  institution: Pick<Institution, "name" | "code" | "affiliation_university">;
  onOpenChange: (open: boolean) => void;
}

export function PrintableReceiptDialog({
  payment,
  institution,
  onOpenChange,
}: PrintableReceiptDialogProps) {
  return (
    <Dialog open={Boolean(payment)} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-lg sm:max-w-xl">
        <DialogHeader className="no-print">
          <DialogTitle>Payment Receipt</DialogTitle>
          <DialogDescription>
            Official fee payment receipt ready for printing or PDF export.
          </DialogDescription>
        </DialogHeader>

        {payment && (
          <div className="printable-receipt space-y-5 rounded-lg border border-border bg-white p-6 text-slate-900">
            <div className="flex items-start justify-between gap-4">
              <div>
                <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                  Official Fee Receipt
                </p>
                <h3 className="mt-1 text-xl font-bold tracking-tight text-slate-950">
                  {institution.name}
                </h3>
                {institution.affiliation_university && (
                  <p className="text-xs text-slate-600">
                    Affiliated to {institution.affiliation_university}
                  </p>
                )}
              </div>
              <div className="text-right">
                <p className="text-xs text-slate-500">Receipt No.</p>
                <p className="font-mono text-sm font-semibold text-slate-950">
                  {payment.receipt_number}
                </p>
                <p className="mt-1 text-xs text-slate-500">
                  Date: {payment.payment_date}
                </p>
              </div>
            </div>

            <Separator className="bg-slate-200" />

            <div className="grid grid-cols-2 gap-4 text-sm">
              <div>
                <p className="text-xs text-slate-500">Student Name</p>
                <p className="font-medium text-slate-950">
                  {payment.student?.full_name ?? "—"}
                </p>
              </div>
              <div>
                <p className="text-xs text-slate-500">Roll Number</p>
                <p className="font-mono font-medium text-slate-950">
                  {payment.student?.roll_number ?? "—"}
                </p>
              </div>
              <div>
                <p className="text-xs text-slate-500">Fee Head</p>
                <p className="font-medium text-slate-950">
                  {payment.invoice?.fee_structure?.name ?? "Fee Payment"}
                </p>
              </div>
              <div>
                <p className="text-xs text-slate-500">Invoice Number</p>
                <p className="font-mono font-medium text-slate-950">
                  {payment.invoice?.invoice_number ?? "—"}
                </p>
              </div>
              <div>
                <p className="text-xs text-slate-500">Payment Method</p>
                <p className="font-medium text-slate-950">
                  {FEE_PAYMENT_METHOD_LABELS[payment.payment_method]}
                </p>
              </div>
              <div>
                <p className="text-xs text-slate-500">Reference Number</p>
                <p className="font-mono font-medium text-slate-950">
                  {payment.reference_number || "—"}
                </p>
              </div>
            </div>

            {payment.remarks && (
              <div className="rounded-md bg-slate-50 px-3 py-2 text-xs text-slate-700">
                <span className="font-medium">Remarks:</span> {payment.remarks}
              </div>
            )}

            <Separator className="bg-slate-200" />

            <div className="flex items-center justify-between rounded-md bg-slate-100 px-4 py-3">
              <span className="text-sm font-medium text-slate-700">
                Amount Paid
              </span>
              <span className="text-xl font-bold tracking-tight text-slate-950">
                {formatCurrency(Number(payment.amount))}
              </span>
            </div>

            <p className="text-center text-[11px] text-slate-500">
              System-generated receipt · {institution.name} ({institution.code})
            </p>
          </div>
        )}

        <DialogFooter className="no-print">
          <Button
            type="button"
            variant="outline"
            onClick={() => onOpenChange(false)}
          >
            Close
          </Button>
          <Button
            type="button"
            onClick={() => window.print()}
            className="gap-1.5"
          >
            <Printer className="size-4" />
            Print Receipt
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
