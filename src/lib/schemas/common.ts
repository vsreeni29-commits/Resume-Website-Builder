import { z } from "zod";

/** Only http(s) URLs are accepted anywhere a link can be entered. */
export const safeUrl = z
  .string()
  .trim()
  .max(500)
  .url()
  .refine((u) => u.startsWith("https://") || u.startsWith("http://"), {
    message: "Only http(s) links are allowed",
  });

export const optionalUrl = z.union([safeUrl, z.literal("")]).default("");

export const shortText = z.string().trim().max(200).default("");
export const mediumText = z.string().trim().max(1000).default("");
export const longText = z.string().trim().max(4000).default("");

/** Dates are stored as "YYYY" or "YYYY-MM" strings; empty string = unset. */
export const monthDate = z
  .string()
  .trim()
  .regex(/^(\d{4}(-(0[1-9]|1[0-2]))?)?$/, "Use YYYY or YYYY-MM")
  .default("");

export const stringList = z.array(z.string().trim().min(1).max(200)).max(50).default([]);

export const importanceLevel = z.enum(["low", "normal", "high"]).default("normal");

export const workMode = z.enum(["", "remote", "hybrid", "onsite"]).default("");

export const idSchema = z.string().uuid();
