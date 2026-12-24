# Contact Enquiries API (`/api/enquiries`) & Dashboard Metrics (`/api/dashboard/summary`)

Implemented in **Phase 3 — Milestone 3.2B.4** using Express 4, Mongoose 8, MongoDB transactions, and strict Zod validation.

---

## Endpoints Overview

| Method | Path | Auth | Required Permission | Purpose |
| --- | --- | --- | --- | --- |
| `POST` | `/api/enquiries` | None (Public) | — | Submit contact enquiry with IP rate limit & 5-min duplicate suppression |
| `GET` | `/api/enquiries` | Bearer JWT | `enquiries:read` | Paginated, filtered, searchable admin listing (`super_admin`, `content_admin`) |
| `GET` | `/api/enquiries/:id` | Bearer JWT | `enquiries:read` | Single enquiry detail (`super_admin`, `content_admin`) |
| `PATCH` | `/api/enquiries/:id` | Bearer JWT | `enquiries:manage` | Update status/notes (`super_admin`, `content_admin`) or assign handler (`super_admin` only) |
| `GET` | `/api/dashboard/summary` | Bearer JWT | `dashboard:view` | Permission-isolated live MongoDB counts across completed modules |

---

## 1. `POST /api/enquiries` (Public Submission)

- **Rate Limiting:** `enquirySubmitLimiter` (`5` submissions per hour per IP, applied before body validation using `express-rate-limit`).
- **Validation (`.strict()`):** Requires `fullName` (`2..120`), `email` (`<= 254`), `subject` (`2..200`), `message` (`10..3000`), and optional `phone` (`7..15` digits, `<= 20`). Rejects client-controlled `status`, `adminNotes`, `handledBy`, `submissionHash`, `ipAddress`, `version`, and control characters.
- **5-Minute Duplicate Suppression & Concurrency:**
  - Server computes SHA-256 `submissionHash` (`email|subject|message`).
  - Inside `runWithTransaction`, acquires a write lock on the `EnquirySubmissionLock` guard document (`expiresAt` 15-minute TTL index for storage cleanup only) and verifies `Enquiry` rows within the sliding 5-minute window (`createdAt >= now - 5m`).
  - Concurrent `E11000` errors on initial lock creation never blindly assume an enquiry succeeded; instead they retry cleanly on a fresh snapshot, lock the committed guard row, and verify actual `Enquiry` records. TTL deletion races similarly trigger a clean retry.
  - Rejects verified duplicates within 5 minutes with `409 Conflict`; preserves legitimate re-submissions after 5 minutes.
- **Security & Response (`201 Created`):**
  - Records `enquiry.submit` in `ActivityLog` within the same transaction without logging raw message text or secrets.
  - Returns minimal public receipt `{ id, status, submittedAt }`, never exposing `ipAddress` or `submissionHash`.
- **Standalone Fallback Limitation:** Standalone non-replica-set local `mongod` instances fall back to non-transactional execution via an atomic conditional in-flight lease (`pendingToken` / `pendingExpiresAt`) + compensating lease cleanup (`session === null`); full multi-document ACID atomicity requires a replica set (MongoDB Atlas or `MongoMemoryReplSet`).

---

## 2. `GET /api/enquiries` & `GET /api/enquiries/:id`

- **Permissions:** `enquiries:read` (`Super Admin`, `Content Admin`; `Events & Gallery Admin` receives `403`).
- **`GET /api/enquiries` Query Params (`.strict()`):**
  - `page` (`1..10000`, default `1`), `limit` (`1..100`, default `20`)
  - `status`: `new | in_review | resolved | archived`
  - `handledBy`: `'unassigned'` or 24-hex ObjectId
  - `search`: `escapeRegExp`-escaped search across `fullName`, `email`, `subject`
  - `fromDate` / `toDate`: strict UTC calendar-validated date / ISO datetime filters
  - `sortBy`: `createdAt | updatedAt | status` (default `createdAt`), `sortOrder`: `asc | desc` (default `desc`)
- **Serializer:** Populates safe `handledBy: { id, fullName, email, role } | null` and strictly omits `ipAddress` and `submissionHash`.

---

## 3. `PATCH /api/enquiries/:id` & Assignment Concurrency

- **Permission:** `enquiries:manage`. Assigning or unassigning `handledBy` additionally requires `admins:manage` (**Super Admin only**; returns `403` for `Content Admin`).
- **Assignee Eligibility & Concurrency Serialization:**
  - Inside `runWithTransaction`, `updateEnquiry` acquires a write lock on the target `Admin` document (`$inc: { assignmentLockVersion: 1 }`) before verifying `isActive === true`, `onboardingStatus === 'completed'`, and `role.name === 'content_admin'` (`400` otherwise).
  - Sibling eligibility mutations (`role` or `isActive` changes) in `updateAdmin` increment `assignmentLockVersion` inside the same `Admin` save transaction and atomically unassign any open (`new`, `in_review`) enquiries when an admin is deactivated or switched away from `content_admin`, while preserving `resolved` and `archived` historical records.
- **Optimistic Concurrency & Auditing:** Supports optional `expectedVersion` (`409` on mismatch), skips redundant no-op writes, increments `version`, and records `enquiry.assign`, `enquiry.status_change`, or `enquiry.update` in `ActivityLog` transactionally without exposing `adminNotes` or visitor message text.

---

## 4. `GET /api/dashboard/summary` (Permission-Isolated Real Counts)

Queries execute **only** when the caller's live permissions authorize that metric domain:
- **`Super Admin`:** `metrics.admins`, `metrics.roles`, `metrics.activityLogs`, `recentActivities`, `metrics.pages` (excluding `isDeleted: true`), `metrics.enquiries` (`total`, `pending`, `byStatus`, `unassigned`), and safe `metrics.settings` metadata (`initialized`, `version`, `lastUpdatedAt` only).
- **`Content Admin`:** `metrics.pages` and `metrics.enquiries` only (zero queries or keys for `admins`, `roles`, `activityLogs`, `recentActivities`, or `settings`).
- **`Events & Gallery Admin`:** empty `metrics: {}` and only Phase 5–6 `unavailableModules` (`gallery`, `events`).
