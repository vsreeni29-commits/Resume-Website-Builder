# Security & privacy checklist

Resumes are sensitive PII. Controls implemented (✔) and extension points (→):

## Authentication & session
- ✔ bcrypt (cost 12) password hashing; password policy with common-password rejection
- ✔ DB-backed sessions: 32-byte random token, only SHA-256 hash stored, 30-day
  expiry (7-day for guests), revoked on password reset
- ✔ Cookies: httpOnly, SameSite=Lax, Secure in production, path-scoped
- ✔ Email verification + password reset via single-use hashed tokens (24 h)
- ✔ Enumeration-safe reset endpoint (identical response either way)
- → SMTP delivery; OAuth providers

## Authorization
- ✔ Every server operation resolves data through the session user id
- ✔ IDOR-safe: foreign/unknown ids → 404, never 403; integration-tested
- ✔ Print route requires owner session or a 2-minute signed, resume-bound token

## Input & output safety
- ✔ Zod validation on every request body; length caps on all fields
- ✔ URL fields restricted to http(s) (`safeUrl`) — no `javascript:` links in
  the document or PDF
- ✔ React escaping everywhere; no `dangerouslySetInnerHTML`
- ✔ CSP (`default-src 'self'`, no remote script/font/frame), X-Frame-Options
  DENY, nosniff, Referrer-Policy, Permissions-Policy
- ✔ CSRF: SameSite cookies + Origin/Host verification on mutating requests
- ✔ Import: preview-then-commit; per-item validation; invalid entries reported,
  never guessed
- → Uploaded-file parsing (PDF/DOCX import) must add type/size validation and a
  malware-scanning hook before enabling

## Abuse & operations
- ✔ Rate limiting per IP per bucket (auth/export/analyze/import/mutations);
  in-memory, drop-in Redis replacement documented
- ✔ Audit events for sensitive actions (register, login, deletes, exports,
  version restore, JD analysis) — ids/counts only
- ✔ Logs never contain resume bodies, contact values or job-description text
- ✔ ExportJob records outcomes without storing content
- ✔ Structured errors; stack traces only server-side

## Data rights
- ✔ Private by default; no sharing features ship until explicit opt-in links exist
- ✔ Full JSON export of all personal data (`/api/account/export`)
- ✔ Hard delete of account + cascade of all owned rows (tested)
- ✔ Encryption in transit (TLS at the platform edge); at-rest via managed-DB
  disk encryption (infrastructure control)
- ✔ Secrets only via environment variables (`AUTH_SECRET` ≥ 32 chars enforced)
