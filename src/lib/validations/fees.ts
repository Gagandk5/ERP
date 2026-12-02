import { z } from "zod";

const uuidSchema = z.string().uuid("Invalid identifier");

export const FEE_PAYMENT_METHODS = [
  "cash",
  "upi",
  "bank_transfer",
  "card",
  "cheque",
] as const;

export const FEE_PAYMENT_METHOD_LABELS: Record<
  (typeof FEE_PAYMENT_METHODS)[number],
  string
> = {
  cash: "Cash",
  upi: "UPI",
  bank_transfer: "Bank Transfer",
  card: "Card",
  cheque: "Cheque",
};

export const feeIdSchema = z.object({
  id: uuidSchema,
});

export const feeStructureInputSchema = z.object({
  academic_year_id: uuidSchema,
  program_id: uuidSchema,
  semester: z.coerce
    .number()
    .int("Semester must be a whole number")
    .min(1, "Semester must be at least 1")
    .max(20, "Semester cannot exceed 20"),
  name: z
    .string()
    .trim()
    .min(2, "Fee head name must be at least 2 characters")
    .max(120, "Fee head name is too long"),
  amount: z.coerce
    .number()
    .positive("Amount must be greater than 0")
    .max(999999999.99, "Amount exceeds maximum allowed limit")
    .transform((v) => Math.round(v * 100) / 100),
  due_date: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/, "Due date must be YYYY-MM-DD"),
});

export const generateBatchInvoicesSchema = z.object({
  batch_id: uuidSchema,
  fee_structure_id: uuidSchema,
});

export const recordFeePaymentSchema = z.object({
  invoice_id: uuidSchema,
  amount: z.coerce
    .number()
    .positive("Payment amount must be greater than 0")
    .max(999999999.99, "Amount exceeds maximum allowed limit")
    .transform((v) => Math.round(v * 100) / 100),
  payment_date: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/, "Payment date must be YYYY-MM-DD"),
  payment_method: z.enum(FEE_PAYMENT_METHODS),
  reference_number: z
    .string()
    .trim()
    .max(100, "Reference number must be 100 characters or less")
    .optional()
    .transform((v) => (v && v.length > 0 ? v : null)),
  remarks: z
    .string()
    .trim()
    .max(250, "Remarks must be 250 characters or less")
    .optional()
    .transform((v) => (v && v.length > 0 ? v : null)),
});
