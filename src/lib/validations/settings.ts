import { z } from "zod";

const uuidSchema = z.string().uuid("Invalid identifier");

export const INVITABLE_ROLES = [
  "principal",
  "hod",
  "faculty",
  "accountant",
  "student",
] as const;

export const MANAGEABLE_ROLES = [
  "super_admin",
  "principal",
  "hod",
  "faculty",
  "accountant",
  "student",
] as const;

const optionalTrimmed = (maxLength: number) =>
  z
    .string()
    .trim()
    .max(maxLength, `Must be ${maxLength} characters or less`)
    .optional()
    .transform((v) => (v && v.length > 0 ? v : null));

export const updateInstitutionSettingsSchema = z.object({
  name: z
    .string()
    .trim()
    .min(2, "Institution name must be at least 2 characters")
    .max(160, "Institution name is too long"),
  affiliation_university: optionalTrimmed(160),
  address: optionalTrimmed(300),
  logo_url: z
    .string()
    .trim()
    .optional()
    .refine(
      (v) => !v || z.string().url("Logo URL must be a valid URL").safeParse(v).success,
      { message: "Logo URL must be a valid URL (https://...)" }
    )
    .transform((v) => (v && v.length > 0 ? v : null)),
  min_attendance_percentage: z.coerce
    .number()
    .min(1, "Minimum attendance threshold must be at least 1%")
    .max(100, "Minimum attendance threshold cannot exceed 100%")
    .transform((v) => Math.round(v * 10) / 10),
});

export const createInviteSchema = z.object({
  email: z
    .string()
    .trim()
    .email("Enter a valid email address")
    .transform((v) => v.toLowerCase()),
  full_name: z
    .string()
    .trim()
    .min(2, "Full name must be at least 2 characters")
    .max(120, "Full name is too long"),
  role: z.enum(INVITABLE_ROLES),
});

export const inviteIdSchema = z.object({
  id: uuidSchema,
});

export const updateProfileAccessSchema = z.object({
  profile_id: uuidSchema,
  role: z.enum(MANAGEABLE_ROLES),
  is_active: z.boolean(),
});
