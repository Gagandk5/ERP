import { z } from "zod";

const uuidSchema = z.string().uuid("Invalid identifier");

export const createAcademicYearSchema = z
  .object({
    name: z
      .string()
      .trim()
      .min(4, "Academic year name is required (e.g. 2026-2027)")
      .max(64, "Academic year name is too long"),
    start_date: z
      .string()
      .regex(/^\d{4}-\d{2}-\d{2}$/, "Start date must be YYYY-MM-DD"),
    end_date: z
      .string()
      .regex(/^\d{4}-\d{2}-\d{2}$/, "End date must be YYYY-MM-DD"),
    is_current: z.boolean().optional().default(false),
  })
  .refine((data) => data.end_date >= data.start_date, {
    message: "End date must be on or after start date",
    path: ["end_date"],
  });

export const idSchema = z.object({
  id: uuidSchema,
});

export const departmentInputSchema = z.object({
  name: z
    .string()
    .trim()
    .min(2, "Department name must be at least 2 characters")
    .max(120, "Department name is too long"),
  code: z
    .string()
    .trim()
    .min(2, "Department code must be at least 2 characters")
    .max(20, "Department code must be 20 characters or less")
    .transform((v) => v.toUpperCase()),
});

export const updateDepartmentSchema = departmentInputSchema.extend({
  id: uuidSchema,
});

export const programInputSchema = z.object({
  department_id: uuidSchema,
  name: z
    .string()
    .trim()
    .min(2, "Program name must be at least 2 characters")
    .max(150, "Program name is too long"),
  code: z
    .string()
    .trim()
    .min(2, "Program code must be at least 2 characters")
    .max(24, "Program code must be 24 characters or less")
    .transform((v) => v.toUpperCase()),
  duration_years: z.coerce
    .number()
    .int("Duration must be a whole number")
    .min(1, "Duration must be at least 1 year")
    .max(10, "Duration cannot exceed 10 years"),
  total_semesters: z.coerce
    .number()
    .int("Total semesters must be a whole number")
    .min(1, "Must have at least 1 semester")
    .max(20, "Total semesters cannot exceed 20"),
});

export const updateProgramSchema = programInputSchema.extend({
  id: uuidSchema,
});

export const createBatchSchema = z.object({
  program_id: uuidSchema,
  academic_year_id: uuidSchema,
  semester: z.coerce
    .number()
    .int("Semester must be a whole number")
    .min(1, "Semester must be at least 1")
    .max(20, "Semester cannot exceed 20"),
  section: z
    .string()
    .trim()
    .min(1, "Section is required (e.g. A)")
    .max(10, "Section must be 10 characters or less")
    .transform((v) => v.toUpperCase()),
});
