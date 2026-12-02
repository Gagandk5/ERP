"use client";

import { FeeStructuresTab } from "@/components/fees/fee-structures-tab";
import { InvoicesTab } from "@/components/fees/invoices-tab";
import { ReceiptsTab } from "@/components/fees/receipts-tab";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import type {
  AcademicYear,
  Batch,
  FeeInvoiceWithRelations,
  FeePaymentWithRelations,
  FeeStructureWithRelations,
  Institution,
  Program,
} from "@/types";

interface FeesTabsProps {
  institution: Pick<Institution, "name" | "code" | "affiliation_university">;
  structures: FeeStructureWithRelations[];
  invoices: FeeInvoiceWithRelations[];
  payments: FeePaymentWithRelations[];
  academicYears: AcademicYear[];
  programs: Program[];
  batches: Batch[];
  todayDate: string;
}

export function FeesTabs({
  institution,
  structures,
  invoices,
  payments,
  academicYears,
  programs,
  batches,
  todayDate,
}: FeesTabsProps) {
  return (
    <Tabs defaultValue="invoices" className="space-y-4">
      <TabsList className="flex h-auto w-full flex-wrap justify-start gap-1 sm:w-fit">
        <TabsTrigger value="invoices">
          Invoices &amp; Collection ({invoices.length})
        </TabsTrigger>
        <TabsTrigger value="structures">
          Fee Structures &amp; Bulk Billing ({structures.length})
        </TabsTrigger>
        <TabsTrigger value="receipts">
          Payment Receipts ({payments.length})
        </TabsTrigger>
      </TabsList>

      <TabsContent value="invoices">
        <InvoicesTab
          invoices={invoices}
          batches={batches}
          todayDate={todayDate}
        />
      </TabsContent>

      <TabsContent value="structures">
        <FeeStructuresTab
          structures={structures}
          academicYears={academicYears}
          programs={programs}
          batches={batches}
          todayDate={todayDate}
        />
      </TabsContent>

      <TabsContent value="receipts">
        <ReceiptsTab payments={payments} institution={institution} />
      </TabsContent>
    </Tabs>
  );
}
