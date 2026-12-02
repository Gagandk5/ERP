import { z } from "zod";

const uuidSchema = z.string().uuid("Invalid identifier");

export const ATTENDANCE_STATUSES = [
  "present",
  "absent",
  "late",
  "excused",
] as const;

export const attendanceStatusSchema = z.enum(ATTENDANCE_STATUSES);

export const subjectIdSchema = z.object({
  id: uuidSchema,
});

export const subjectInputSchema = z.object({
  program_id: uuidSchema,
  semester: z.coerce
    .number()
    .int("Semester must be a whole number")
    .min(1, "Semester must be at least 1")
    .max(20, "Semester cannot exceed 20"),
  code: z
    .string()
    .trim()
    .min(2, "Subject code must be at least 2 characters")
    .max(20, "Subject code must be 20 characters or less")
    .transform((v) => v.toUpperCase()),
  name: z
    .string()
    .trim()
    .min(2, "Subject name must be at least 2 characters")
    .max(150, "Subject name is too long"),
  credits: z.coerce
    .number()
    .min(0.5, "Credits must be at least 0.5")
    .max(20, "Credits cannot exceed 20")
    .transform((v) => Math.round(v * 10) / 10),
  faculty_id: z
    .string()
    .trim()
    .optional()
    .transform((v) => (v && v.length > 0 ? v : null))
    .refine((v) => v === null || uuidSchema.safeParse(v).success, {
      message: "Invalid faculty selection",
    }),
});

export const updateSubjectSchema = subjectInputSchema.extend({
  id: uuidSchema,
});

export const attendanceRecordInputSchema = z.object({
  student_id: uuidSchema,
  status: attendanceStatusSchema,
  remarks: z
    .string()
    .trim()
    .max(250, "Remarks must be 250 characters or less")
    .optional()
    .transform((v) => (v && v.length > 0 ? v : null)),
});

export const saveAttendanceSessionSchema = z.object({
  batch_id: uuidSchema,
  subject_id: uuidSchema,
  session_date: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/, "Session date must be YYYY-MM-DD"),
  period_number: z.coerce
    .number()
    .int("Period must be a whole number")
    .min(1, "Period must be between 1 and 12")
    .max(12, "Period must be between 1 and 12"),
  topic: z
    .string()
    .trim()
    .max(200, "Topic must be 200 characters or less")
    .optional()
    .transform((v) => (v && v.length > 0 ? v : null)),
  records: z
    .array(attendanceRecordInputSchema)
    .min(1, "At least one student record is required"),
});
