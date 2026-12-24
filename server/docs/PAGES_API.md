# CMS Pages API (`/api/pages`)

Implemented in **Phase 3 — Milestone 3.2B.3** using Express 4, Mongoose 8, MongoDB transactions, and strict Zod validation.

---

## Endpoints Overview

| Method | Path | Auth | Required Permission | Purpose |
| --- | --- | --- | --- | --- |
| `GET` | `/api/pages/public/:slug` | None (Public) | — | Public published page retrieval by slug |
| `GET` | `/api/pages` | Bearer JWT | `pages:read` | Paginated, filtered, searchable admin listing |
| `GET` | `/api/pages/:id` | Bearer JWT | `pages:read` | Single non-deleted page detail for administration |
| `POST` | `/api/pages` | Bearer JWT | `pages:manage` | Create a new draft page |
| `PATCH` | `/api/pages/:id` | Bearer JWT | `pages:manage` | Partial bilingual/content updates and lifecycle transitions |
| `DELETE` | `/api/pages/:id` | Bearer JWT | `pages:manage` | Soft-delete eligible non-system pages |

---

## 1. `GET /api/pages/public/:slug`

- Returns `200 OK` with `{ success: true, data: { page } }` **only** when `status === 'published'` and `isDeleted === false`.
- Validates `slug` parameter (`^[a-z0-9]+(?:-[a-z0-9]+)*$`, `400` if malformed).
- Returns `404 Not Found` identically for `draft`, `unpublished`, `archived`, soft-deleted, or nonexistent slugs (prevents draft enumeration).
- Strips `createdBy`, `updatedBy`, `deletedBy`, `isSystem`, `isDeleted`, `deletedAt`, `version`, and internal IDs. Pending/unverified `establishmentYear` placeholder strings are normalized independently per language to `null` (returning `establishmentYear: null` when neither language is verified).

---

## 2. `GET /api/pages` & `GET /api/pages/:id`

- **Auth & Permission:** `authenticate` + `requirePermission('pages:read')` (`Super Admin` and `Content Admin`; `Events & Gallery Admin` receives `403`).
- **`GET /api/pages` Query Params (`.strict()`):**
  - `page` (default `1`, max `10000`)
  - `limit` (default `20`, `1..100`)
  - `status`: `draft | published | unpublished | archived`
  - `slug`: exact lowercase slug filter
  - `search`: ReDoS-safe (`escapeRegExp`) case-insensitive search across `slug`, `title.{en,gu}`, `introduction.{en,gu}`
  - `isDeleted`: boolean string (`true`/`false`, default `false`); `isDeleted=true` requires `pages:manage` (`403` otherwise)
  - `sortBy`: `updatedAt | createdAt | publishedAt | title | slug` (default `updatedAt`)
  - `sortOrder`: `asc | desc` (default `desc`)
- **`GET /api/pages/:id`:** Validates 24-hex ObjectId (`400` if invalid) and returns `404` when missing or soft-deleted.

---

## 3. `POST /api/pages`

- **Permission:** `pages:manage`
- **Rules:**
  - Strict Zod schema rejects unknown fields and client-injected metadata (`isSystem`, `isDeleted`, `createdBy`, `updatedBy`, `publishedAt`, `version`).
  - All new pages start as `status: 'draft'` (`status: 'published'` or other non-draft values rejected with `400`).
  - Duplicate active `slug` returns `409 Conflict`.
  - Sets `createdBy` and `updatedBy` server-side; sets `isSystem: slug === 'about'`.
  - Records `page.create` in `ActivityLog` within the same MongoDB transaction.

---

## 4. `PATCH /api/pages/:id` & Lifecycle Transitions

- **Permission:** `pages:manage`
- **Partial Update Semantics:**
  - Uses `document.save({ session })` inside `runWithTransaction` so all `Page.js` lifecycle hooks run (never uses `Model.collection.*`, `bulkWrite()`, or `insertMany()`).
  - Unspecified nested bilingual languages (`en`/`gu`) and omitted `initiatives` remain preserved.
  - Rejects modifying `isSystem`, `isDeleted`, `deletedAt`, `deletedBy`, `createdBy`, `updatedBy`, `publishedAt`, `version` via `.strict()`.
  - Prevents modifying `slug` on system/About pages (`409`) and reserves slug `about` (`409`).
- **Concurrency:**
  - Tracks atomic `version` integer on `Page`. Clients may supply `expectedVersion` to enforce strict optimistic concurrency (`409 Conflict` if stale); concurrent disjoint updates without `expectedVersion` serialize via MongoDB snapshot `WriteConflict` retries.
- **Allowed Status Transitions:**
  - `draft` -> `draft`, `published`, `archived`
  - `published` -> `published`, `unpublished`, `archived`
  - `unpublished` -> `unpublished`, `published`, `archived`
  - `archived` -> `archived`, `draft`, `unpublished` (restoring **never** directly publishes)
- **Publishing Completeness:** Transitioning to `published` (and saving edits to a `published` page) validates non-empty `title.{en,gu}`, `introduction.{en,gu}`, all `initiatives[].{title,description}.{en,gu}`, plus `history`, `vision`, `mission`, `values` (both `en` and `gu`) for `slug: 'about'`, returning `400` on incomplete translations.
- **Audit Actions:** Automatically records `page.update`, `page.publish`, `page.unpublish`, `page.archive`, or `page.restore` in `ActivityLog` transactionally.

---

## 5. `DELETE /api/pages/:id`

- **Permission:** `pages:manage`
- **Protection & Soft Deletion:**
  - Rejects deleting `isSystem: true` or `slug: 'about'` with `409 Conflict` (both in service and `Page.js` schema guards).
  - Soft-deletes eligible non-system pages (`isDeleted: true`, `deletedAt`, `deletedBy`, `status: 'archived'`, `version + 1`) via `pageDoc.save({ session })`, freeing the slug in the partial unique index and recording `page.delete` in `ActivityLog`.

---

## 6. Security Limitations

- Standalone non-replica-set MongoDB development instances fall back to non-transactional execution via `runWithTransaction`; production Atlas and `MongoMemoryReplSet` tests enforce full snapshot transactions.
- Concurrent `PATCH /api/pages/:id` writes without `expectedVersion` serialize last-writer-wins on identical scalar subfields; admin UI editors should pass `expectedVersion` from `GET /api/pages/:id`.
