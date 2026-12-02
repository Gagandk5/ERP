import { z } from "zod";

const uuidSchema = z.string().uuid("Invalid identifier");

const optionalTrimmedString = (maxLength: number) =>
  z
    .string()
    .trim()
    .max(maxLength, `Must be ${maxLength} characters or less`)
    .optional()
    .transform((v) => (v && v.length > 0 ? v : null));

const optionalDateSchema = z
  .string()
  .trim()
  .optional()
  .refine((v) => !v || /^\d{4}-\d{2}-\d{2}$/.test(v), {
    message: "Date must be in YYYY-MM-DD format",
  })
  .transform((v) => (v && v.length > 0 ? v : null));

const optionalEmailSchema = z
  .string()
  .trim()
  .optional()
  .refine((v) => !v || z.string().email().safeParse(v).success, {
    message: "Enter a valid email address",
  })
  .transform((v) => (v && v.length > 0 ? v : null));

export const STUDENT_STATUSES = [
  "active",
  "graduated",
  "dropped",
  "suspended",
] as const;

export const studentStatusSchema = z.enum(STUDENT_STATUSES);

export const personIdSchema = z.object({
  id: uuidSchema,
});

export const studentInputSchema = z.object({
  roll_number: z
    .string()
    .trim()
    .min(1, "Roll number is required")
    .max(40, "Roll number must be 40 characters or less"),
  full_name: z
    .string()
    .trim()
    .min(2, "Full name must be at least 2 characters")
    .max(140, "Full name is too long"),
  batch_id: z
    .string()
    .trim()
    .optional()
    .transform((v) => (v && v.length > 0 ? v : null))
    .refine((v) => v === null || uuidSchema.safeParse(v).success, {
      message: "Invalid batch selection",
    }),
  email: optionalEmailSchema,
  phone: optionalTrimmedString(30),
  guardian_name: optionalTrimmedString(140),
  guardian_phone: optionalTrimmedString(30),
  admission_date: optionalDateSchema,
  status: studentStatusSchema.default("active"),
});

export const updateStudentSchema = studentInputSchema.extend({
  id: uuidSchema,
});

export const csvStudentRowSchema = z.object({
  roll_number: z
    .string()
    .trim()
    .min(1, "roll_number is required")
    .max(40, "roll_number is too long"),
  full_name: z
    .string()
    .trim()
    .min(2, "full_name must be at least 2 characters")
    .max(140, "full_name is too long"),
  email: optionalEmailSchema,
  phone: optionalTrimmedString(30),
  guardian_name: optionalTrimmedString(140),
  guardian_phone: optionalTrimmedString(30),
  admission_date: optionalDateSchema,
});

export const bulkImportStudentsSchema = z.object({
  batch_id: z
    .string()
    .trim()
    .nullable()
    .optional()
    .transform((v) => (v && v.length > 0 ? v : null))
    .refine((v) => v === null || uuidSchema.safeParse(v).success, {
      message: "Invalid batch selection",
    }),
  rows: z
    .array(csvStudentRowSchema)
    .min(1, "At least one valid student row is required")
    .max(1000, "Cannot import more than 1000 students at once"),
});

export const facultyInputSchema = z.object({
  employee_code: z
    .string()
    .trim()
    .min(1, "Employee code is required")
    .max(40, "Employee code must be 40 characters or less"),
  full_name: z
    .string()
    .trim()
    .min(2, "Full name must be at least 2 characters")
    .max(140, "Full name is too long"),
  email: z.string().trim().email("Enter a valid email address"),
  phone: optionalTrimmedString(30),
  department_id: z
    .string()
    .trim()
    .optional()
    .transform((v) => (v && v.length > 0 ? v : null))
    .refine((v) => v === null || uuidSchema.safeParse(v).success, {
      message: "Invalid department selection",
    }),
  designation: z
    .string()
    .trim()
    .min(2, "Designation is required")
    .max(100, "Designation is too long")
    .default("Assistant Professor"),
  joining_date: optionalDateSchema,
  is_active: z.boolean().default(true),
});

export const updateFacultySchema = facultyInputSchema.extend({
  id: uuidSchema,
});
