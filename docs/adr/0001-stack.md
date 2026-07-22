# ADR-0001: Next.js App Router monolith on PostgreSQL/Prisma

**Status**: accepted

## Context
The product needs authenticated CRUD, a highly interactive editor, a print
route rendered by server-side Chromium, and a single deployable unit. The
brief recommends Next.js + TypeScript strict + PostgreSQL + Prisma and warns
against unnecessary microservices.

## Decision
One Next.js 15 App Router application hosts the UI, JSON route handlers and
the print route. PostgreSQL via Prisma with checked-in migrations. Custom
lightweight session auth (DB-backed tokens) instead of NextAuth: the
requirements (guest mode, verified email, resets, revocation on password
change, audit) are small and are easier to reason about — and security-test —
without a framework's abstraction in the way.

## Consequences
- One process to deploy/scale; PDF rendering shares the instance (acceptable at
  this scale; a render queue is the documented scale-out path).
- Auth code is ~150 lines we fully own and test; OAuth remains an extension point.
- Route handlers (not server actions) keep the API a stable, documentable
  contract that tests and future clients can hit directly.
