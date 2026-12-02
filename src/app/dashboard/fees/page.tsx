import { Suspense } from "react";
import { redirect } from "next/navigation";
import { FeesTabs } from "@/components/fees/fees-tabs";
import { StudentFeesView } from "@/components/fees/student-fees-view";
import { getDashboardContext } from "@/lib/auth/session";
import { isFeeAdminRole } from "@/lib/navigation";
import { createClient } from "@/lib/supabase/server";
import type {
  FeeInvoiceWithRelations,
  FeePaymentWithRelations,
  FeeStructureWithRelations,
} from "@/types";

function FeesSkeleton() {
  return (
    <div className="space-y-6">
      <div className="h-8 w-56 animate-pulse rounded-md bg-muted" />
      <div className="h-10 w-96 animate-pulse rounded-md bg-muted" />
      <div className="h-72 animate-pulse rounded-lg border border-border bg-card" />
    </div>
  );
}

async function FeesContent() {
  const { profile, institution } = await getDashboardContext();

  if (profile.role === "hod" || profile.role === "faculty") {
    redirect("/dashboard");
  }

  const supabase = await createClient();
  const todayDate = new Date().toISOString().slice(0, 10);

  if (profile.role === "student") {
    const [invoicesRes, paymentsRes] = await Promise.all([
      supabase
        .from("fee_invoices")
        .select(
          "*, student:students(id, roll_number, full_name, batch_id, batch:batches(id, name)), fee_structure:fee_structures(id, name, semester)"
        )
        .eq("institution_id", institution.id)
        .order("due_date", { ascending: false }),
      supabase
        .from("fee_payments")
        .select(
          "*, student:students(id, roll_number, full_name), invoice:fee_invoices(id, invoice_number, fee_structure:fee_structures(id, name))"
        )
        .eq("institution_id", institution.id)
        .order("payment_date", { ascending: false })
        .order("created_at", { ascending: false }),
    ]);

    return (
      <div className="space-y-6">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-foreground">
            My Fees &amp; Receipts
          </h1>
          <p className="text-sm text-muted-foreground">
            Read-only fee ledger and payment receipts for {institution.name}.
          </p>
        </div>

        <StudentFeesView
          institution={{
            name: institution.name,
            code: institution.code,
            affiliation_university: institution.affiliation_university,
          }}
          invoices={(invoicesRes.data ?? []) as FeeInvoiceWithRelations[]}
          payments={(paymentsRes.data ?? []) as FeePaymentWithRelations[]}
          todayDate={todayDate}
        />
      </div>
    );
  }

  if (!isFeeAdminRole(profile.role)) {
    redirect("/dashboard");
  }

  const [
    structuresRes,
    invoicesRes,
    paymentsRes,
    academicYearsRes,
    programsRes,
    batchesRes,
  ] = await Promise.all([
    supabase
      .from("fee_structures")
      .select(
        "*, academic_year:academic_years(id, name, is_current), program:programs(id, name, code, total_semesters)"
      )
      .eq("institution_id", institution.id)
      .order("due_date", { ascending: false }),
    supabase
      .from("fee_invoices")
      .select(
        "*, student:students(id, roll_number, full_name, batch_id, batch:batches(id, name)), fee_structure:fee_structures(id, name, semester)"
      )
      .eq("institution_id", institution.id)
      .order("due_date", { ascending: false })
      .order("created_at", { ascending: false }),
    supabase
      .from("fee_payments")
      .select(
        "*, student:students(id, roll_number, full_name), invoice:fee_invoices(id, invoice_number, fee_structure:fee_structures(id, name))"
      )
      .eq("institution_id", institution.id)
      .order("payment_date", { ascending: false })
      .order("created_at", { ascending: false }),
    supabase
      .from("academic_years")
      .select("*")
      .eq("institution_id", institution.id)
      .order("start_date", { ascending: false }),
    supabase
      .from("programs")
      .select("*")
      .eq("institution_id", institution.id)
      .order("name", { ascending: true }),
    supabase
      .from("batches")
      .select("*")
      .eq("institution_id", institution.id)
      .order("name", { ascending: true }),
  ]);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight text-foreground">
          Fees &amp; Billing
        </h1>
        <p className="text-sm text-muted-foreground">
          Manage fee structures, generate batch invoices, record payments, and
          issue printable receipts for {institution.name}.
        </p>
      </div>

      <FeesTabs
        institution={{
          name: institution.name,
          code: institution.code,
          affiliation_university: institution.affiliation_university,
        }}
        structures={(structuresRes.data ?? []) as FeeStructureWithRelations[]}
        invoices={(invoicesRes.data ?? []) as FeeInvoiceWithRelations[]}
        payments={(paymentsRes.data ?? []) as FeePaymentWithRelations[]}
        academicYears={academicYearsRes.data ?? []}
        programs={programsRes.data ?? []}
        batches={batchesRes.data ?? []}
        todayDate={todayDate}
      />
    </div>
  );
}

export default function FeesPage() {
  return (
    <Suspense fallback={<FeesSkeleton />}>
      <FeesContent />
    </Suspense>
  );
}
