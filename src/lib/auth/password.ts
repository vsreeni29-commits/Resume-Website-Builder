import bcrypt from "bcryptjs";
import { z } from "zod";

const COMMON_PASSWORDS = new Set([
  "password", "password1", "password123", "123456789012", "qwertyuiop12",
  "letmein12345", "welcome12345", "iloveyou1234", "admin1234567",
]);

export const passwordSchema = z
  .string()
  .min(10, "Use at least 10 characters.")
  .max(128)
  .refine(
    (p) => !COMMON_PASSWORDS.has(p.toLowerCase().replace(/[^a-z0-9]/g, "")),
    "This password is too common.",
  )
  .refine((p) => /[a-zA-Z]/.test(p) && /[0-9]/.test(p), "Use letters and at least one number.");

export function hashPassword(password: string): Promise<string> {
  return bcrypt.hash(password, 12);
}

export function verifyPassword(password: string, hash: string): Promise<boolean> {
  return bcrypt.compare(password, hash);
}
