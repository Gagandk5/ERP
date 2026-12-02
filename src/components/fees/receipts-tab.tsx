"use client";

import { useState } from "react";
import { FileText } from "lucide-react";
import { PrintableReceiptDialog } from "@/components/fees/printable-receipt-dialog";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { formatCurrency } from "@/lib/format";
import { FEE_PAYMENT_METHOD_LABELS } from "@/lib/validations/fees";
import type { FeePaymentWithRelations, Institution } from "@/types";

interface ReceiptsTabProps {
  payments: FeePaymentWithRelations[];
  institution: Pick<Institution, "name" | "code" | "affiliation_university">;
}

export function ReceiptsTab({ payments, institution }: ReceiptsTabProps) {
  const [selectedPayment, setSelectedPayment] =
    useState<FeePaymentWithRelations | null>(null);

  return (
    <div className="space-y-4">
      <div>
        <h2 className="text-base font-semibold">Payment Receipts</h2>
        <p className="text-sm text-muted-foreground">
          Review recorded fee transactions and open printable official
          receipts.
        </p>
      </div>

      <div className="rounded-lg border border-border bg-card">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Receipt #</TableHead>
              <TableHead>Date</TableHead>
              <TableHead>Student</TableHead>
              <TableHead>Fee Head</TableHead>
              <TableHead>Method</TableHead>
              <TableHead>Reference #</TableHead>
              <TableHead className="text-right">Amount</TableHead>
              <TableHead className="text-right">Receipt</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {payments.length === 0 ? (
              <TableRow>
                <TableCell
                  colSpan={8}
                  className="h-24 text-center text-muted-foreground"
                >
                  No fee payments recorded yet.
                </TableCell>
              </TableRow>
            ) : (
              payments.map((payment) => (
                <TableRow key={payment.id}>
                  <TableCell className="font-mono text-xs font-medium">
                    {payment.receipt_number}
                  </TableCell>
                  <TableCell className="font-mono text-xs">
                    {payment.payment_date}
                  </TableCell>
                  <TableCell>
                    <div className="font-medium">
                      {payment.student?.full_name ?? "—"}
                    </div>
                    <div className="font-mono text-xs text-muted-foreground">
                      {payment.student?.roll_number ?? "—"}
                    </div>
                  </TableCell>
                  <TableCell className="text-muted-foreground">
                    {payment.invoice?.fee_structure?.name ?? "—"}
                  </TableCell>
                  <TableCell>
                    <Badge variant="outline">
                      {FEE_PAYMENT_METHOD_LABELS[payment.payment_method]}
                    </Badge>
                  </TableCell>
                  <TableCell className="font-mono text-xs text-muted-foreground">
                    {payment.reference_number || "—"}
                  </TableCell>
                  <TableCell className="text-right font-mono text-xs font-semibold">
                    {formatCurrency(Number(payment.amount))}
                  </TableCell>
                  <TableCell className="text-right">
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() => setSelectedPayment(payment)}
                      className="gap-1.5"
                    >
                      <FileText className="size-3.5" />
                      View / Print Receipt
                    </Button>
                  </TableCell>
                </TableRow>
              ))
            )}
          </TableBody>
        </Table>
      </div>

      <PrintableReceiptDialog
        payment={selectedPayment}
        institution={institution}
        onOpenChange={(open) => {
          if (!open) setSelectedPayment(null);
        }}
      />
    </div>
  );
}
