import { z } from "zod";

export const onboardInstitutionSchema = z.object({
  institutionName: z
    .string()
    .trim()
    .min(2, "Institution name must be at least 2 characters.")
    .max(160, "Institution name is too long."),
  institutionCode: z
    .string()
    .trim()
    .transform((v) => v.toUpperCase())
    .pipe(
      z
        .string()
        .regex(
          /^[A-Z0-9_-]{2,20}$/,
          "Short code must be 2–20 characters (letters, numbers, hyphens, or underscores, e.g. MIT-BLR)."
        )
    ),
  affiliation: z
    .string()
    .trim()
    .max(160, "Affiliation name is too long.")
    .optional()
    .default(""),
  fullName: z
    .string()
    .trim()
    .min(2, "Principal full name must be at least 2 characters.")
    .max(120, "Full name is too long."),
  phone: z
    .string()
    .trim()
    .max(30, "Phone number is too long.")
    .optional()
    .default(""),
});
