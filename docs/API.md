# API contract

All endpoints are JSON route handlers under `/api`. Conventions:

- **Auth**: session cookie (`ccv_session`, httpOnly, SameSite=Lax). 401 when absent.
- **Validation**: every body is Zod-parsed → 422 `validation_error` with per-field details.
- **Errors**: `{ error: { code, message, details } }` with proper status
  (400/401/403/404/409/422/429/500). Mutating requests verify the Origin header.
- **Concurrency**: mutations require the current `version`; stale writes → 409 `conflict`.
- **Rate limits**: auth 10/min, export 6/min, analyze 15/min, import 10/min,
  general mutations 240/min (per IP; in-memory, Redis-swappable).

## Auth
| Method & path | Purpose |
| --- | --- |
| POST `/api/auth/register` | create account (+profile, +session, +verify token) |
| POST `/api/auth/login` | password sign-in |
| POST `/api/auth/logout` | destroy session |
| POST `/api/auth/guest` | ephemeral guest account + 7-day session |
| GET `/api/auth/me` | current user |
| POST `/api/auth/verify-email` | consume verification token |
| POST `/api/auth/request-reset` / `reset` | password reset flow (revokes sessions) |

## Master profile
| Method & path | Purpose |
| --- | --- |
| GET `/api/profile` | full profile (all sections) + completion score |
| PATCH `/api/profile` | update contact/summary (`version` required) |
| GET/POST `/api/profile/sections/{key}` | list / create section items (`key` ∈ registry) |
| PATCH/DELETE `/api/profile/sections/{key}/{id}` | update data / hidden flag / delete |
| POST `/api/profile/sections/{key}/{id}/duplicate` | duplicate (embedded ids regenerated) |
| POST `/api/profile/sections/{key}/reorder` | persist exact id order |

## Resumes
| Method & path | Purpose |
| --- | --- |
| GET/POST `/api/resumes` | list / create |
| GET `/api/resumes/{id}` | resume config + full profile (builder payload) |
| PATCH `/api/resumes/{id}` | settings/sections/selections/overrides/theme/status |
| DELETE `/api/resumes/{id}` | delete |
| POST `/api/resumes/{id}/duplicate` | copy incl. selections/overrides/theme |
| GET/POST `/api/resumes/{id}/versions` | list / snapshot (config + composed content) |
| GET `/api/resumes/{id}/versions/{vid}` | read snapshot |
| POST `/api/resumes/{id}/versions/{vid}/restore` | restore (saves safety version first) |
| POST/GET `/api/resumes/{id}/analyze` | JD extraction + profile match (stored) |
| GET `/api/resumes/{id}/quality` | explainable quality/ATS report |
| GET `/api/resumes/{id}/preflight` | export preflight + filename |
| POST `/api/resumes/{id}/export` | preflight-gated server PDF render → download |

## Assistance, data & account
| Method & path | Purpose |
| --- | --- |
| POST `/api/suggest` | rules-based bullet rewrite (side-by-side, never auto-applied) |
| POST `/api/import/json` | `mode: preview` validates & reports; `mode: commit` writes |
| GET `/api/account/export` | full personal-data export (JSON attachment) |
| DELETE `/api/account` | permanent account + data deletion |

## Print route (not an API)

`GET /print/resume/{id}?token=…` — HTML print document. Access: owner session
**or** 2-minute HS256 print token minted by the export endpoint (`aud: print`).
