"use client";

import { useMemo, useState } from "react";
import { FileText } from "lucide-react";
import { PrintableReceiptDialog } from "@/components/fees/printable-receipt-dialog";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { formatCurrency, roundCurrency } from "@/lib/format";
import { FEE_PAYMENT_METHOD_LABELS } from "@/lib/validations/fees";
import type {
  FeeInvoiceStatus,
  FeeInvoiceWithRelations,
  FeePaymentWithRelations,
  Institution,
} from "@/types";

interface StudentFeesViewProps {
  institution: Pick<Institution, "name" | "code" | "affiliation_university">;
  invoices: FeeInvoiceWithRelations[];
  payments: FeePaymentWithRelations[];
  todayDate: string;
}

export function StudentFeesView({
  institution,
  invoices,
  payments,
  todayDate,
}: StudentFeesViewProps) {
  const [selectedPayment, setSelectedPayment] =
    useState<FeePaymentWithRelations | null>(null);

  const summary = useMemo(() => {
    let billed = 0;
    let paid = 0;
    let balance = 0;

    for (const inv of invoices) {
      const net = Math.max(
        (Number(inv.amount_due) || 0) - (Number(inv.discount_amount) || 0),
        0
      );
      const paidAmt = Number(inv.amount_paid) || 0;
      if (inv.status !== "waived") {
        billed += net;
        balance += Math.max(net - paidAmt, 0);
      }
      paid += paidAmt;
    }

    return {
      billed: roundCurrency(billed),
      paid: roundCurrency(paid),
      balance: roundCurrency(balance),
    };
  }, [invoices]);

  return (
    <div className="space-y-6">
      <div className="grid gap-4 sm:grid-cols-3">
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground">
              Total Billed
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-semibold tracking-tight">
              {formatCurrency(summary.billed)}
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground">
              Total Paid
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-semibold tracking-tight text-emerald-700 dark:text-emerald-400">
              {formatCurrency(summary.paid)}
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground">
              Balance Due
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-semibold tracking-tight">
              {formatCurrency(summary.balance)}
            </div>
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">My Invoices</CardTitle>
          <CardDescription>
            Fee statements issued to your student profile.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <div className="rounded-lg border border-border">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Invoice #</TableHead>
                  <TableHead>Fee Head</TableHead>
                  <TableHead className="text-right">Net Due</TableHead>
                  <TableHead className="text-right">Paid</TableHead>
                  <TableHead className="text-right">Balance</TableHead>
                  <TableHead>Due Date</TableHead>
                  <TableHead>Status</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {invoices.length === 0 ? (
                  <TableRow>
                    <TableCell
                      colSpan={7}
                      className="h-24 text-center text-muted-foreground"
                    >
                      No fee invoices assigned to your account.
                    </TableCell>
                  </TableRow>
                ) : (
                  invoices.map((inv) => {
                    const netDue = roundCurrency(
                      Math.max(
                        (Number(inv.amount_due) || 0) -
                          (Number(inv.discount_amount) || 0),
                        0
                      )
                    );
                    const paid = roundCurrency(Number(inv.amount_paid) || 0);
                    const balance = roundCurrency(Math.max(netDue - paid, 0));
                    const displayStatus: FeeInvoiceStatus =
                      inv.status !== "waived" &&
                      inv.status !== "paid" &&
                      balance > 0 &&
                      inv.due_date < todayDate
                        ? "overdue"
                        : inv.status;

                    return (
                      <TableRow key={inv.id}>
                        <TableCell className="font-mono text-xs">
                          {inv.invoice_number}
                        </TableCell>
                        <TableCell className="font-medium">
                          {inv.fee_structure?.name ?? "—"}
                        </TableCell>
                        <TableCell className="text-right font-mono text-xs">
                          {formatCurrency(netDue)}
                        </TableCell>
                        <TableCell className="text-right font-mono text-xs">
                          {formatCurrency(paid)}
                        </TableCell>
                        <TableCell className="text-right font-mono text-xs font-semibold">
                          {formatCurrency(balance)}
                        </TableCell>
                        <TableCell className="font-mono text-xs">
                          {inv.due_date}
                        </TableCell>
                        <TableCell>
                          <Badge
                            variant={
                              displayStatus === "overdue"
                                ? "destructive"
                                : displayStatus === "paid"
                                  ? "secondary"
                                  : "outline"
                            }
                            className="capitalize"
                          >
                            {displayStatus}
                          </Badge>
                        </TableCell>
                      </TableRow>
                    );
                  })
                )}
              </TableBody>
            </Table>
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">My Payment Receipts</CardTitle>
          <CardDescription>
            View and print receipts for completed fee payments.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <div className="rounded-lg border border-border">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Receipt #</TableHead>
                  <TableHead>Date</TableHead>
                  <TableHead>Fee Head</TableHead>
                  <TableHead>Method</TableHead>
                  <TableHead className="text-right">Amount</TableHead>
                  <TableHead className="text-right">Receipt</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {payments.length === 0 ? (
                  <TableRow>
                    <TableCell
                      colSpan={6}
                      className="h-24 text-center text-muted-foreground"
                    >
                      No payments recorded yet.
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
                        {payment.invoice?.fee_structure?.name ?? "—"}
                      </TableCell>
                      <TableCell>
                        <Badge variant="outline">
                          {FEE_PAYMENT_METHOD_LABELS[payment.payment_method]}
                        </Badge>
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
        </CardContent>
      </Card>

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
