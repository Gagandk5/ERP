import { z } from "zod";

const uuidSchema = z.string().uuid("Invalid identifier");

export const EXAM_TYPES = [
  "internal",
  "midterm",
  "practical",
  "final",
] as const;

export const EXAM_TYPE_LABELS: Record<(typeof EXAM_TYPES)[number], string> = {
  internal: "Internal",
  midterm: "Midterm",
  practical: "Practical",
  final: "Final",
};

const optionalDateSchema = z
  .string()
  .trim()
  .optional()
  .refine((v) => !v || /^\d{4}-\d{2}-\d{2}$/.test(v), {
    message: "Exam date must be in YYYY-MM-DD format",
  })
  .transform((v) => (v && v.length > 0 ? v : null));

export const examIdSchema = z.object({
  id: uuidSchema,
});

export const toggleExamStatusSchema = z.object({
  id: uuidSchema,
  status: z.enum(["draft", "published"]),
});

export const examInputSchema = z
  .object({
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
      .min(2, "Exam name must be at least 2 characters")
      .max(120, "Exam name is too long"),
    exam_type: z.enum(EXAM_TYPES),
    max_marks: z.coerce
      .number()
      .positive("Max marks must be greater than 0")
      .max(9999.99, "Max marks exceeds maximum allowed limit")
      .transform((v) => Math.round(v * 100) / 100),
    passing_marks: z.coerce
      .number()
      .min(0, "Passing marks cannot be negative")
      .max(9999.99, "Passing marks exceeds maximum allowed limit")
      .transform((v) => Math.round(v * 100) / 100),
    exam_date: optionalDateSchema,
  })
  .refine((data) => data.passing_marks <= data.max_marks, {
    message: "Passing marks cannot exceed max marks",
    path: ["passing_marks"],
  });

export const examMarkEntrySchema = z
  .object({
    student_id: uuidSchema,
    is_absent: z.boolean(),
    marks_obtained: z
      .union([z.number(), z.string(), z.null(), z.undefined()])
      .transform((val) => {
        if (val === null || val === undefined || val === "") return null;
        const parsed = typeof val === "number" ? val : Number(val);
        return Number.isFinite(parsed) ? Math.round(parsed * 100) / 100 : NaN;
      }),
    remarks: z
      .string()
      .trim()
      .max(250, "Remarks must be 250 characters or less")
      .optional()
      .transform((v) => (v && v.length > 0 ? v : null)),
  })
  .refine(
    (entry) => {
      if (entry.is_absent) return true;
      return (
        entry.marks_obtained !== null &&
        !Number.isNaN(entry.marks_obtained) &&
        entry.marks_obtained >= 0
      );
    },
    {
      message: "Marks obtained must be a valid non-negative number for present students",
      path: ["marks_obtained"],
    }
  );

export const saveExamMarksSchema = z.object({
  exam_id: uuidSchema,
  subject_id: uuidSchema,
  batch_id: uuidSchema,
  entries: z
    .array(examMarkEntrySchema)
    .min(1, "At least one student marks entry is required"),
});
