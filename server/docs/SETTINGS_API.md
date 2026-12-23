# Website Settings API (`/api/settings`)

Implemented in **Phase 3 — Milestone 3.2B.2** using Express 4, Mongoose 8, and strict Zod validation.

---

## Endpoints Overview

| Method | Path | Auth | Required Permission | Purpose |
| --- | --- | --- | --- | --- |
| `GET` | `/api/settings/public` | None (Public) | — | Public website configuration with safe fallback defaults |
| `GET` | `/api/settings` | Bearer JWT | `settings:read` (`super_admin`) | Administrative settings view including `version`, `publicId`s, and `updatedBy` |
| `PATCH` | `/api/settings` | Bearer JWT | `settings:manage` (`super_admin`) | Partial nested update with transaction & optimistic concurrency |

---

## 1. `GET /api/settings/public`

Returns only explicitly approved public fields. Never exposes `updatedBy`, `_id`, `key`, `version`, timestamps, or Cloudinary `publicId` values. Returns safe non-fabricated fallback defaults if the `site_settings` singleton has not been seeded yet. When `establishmentYear` is unverified (`null` or pending placeholder), returns `establishmentYear: null`. Null media `url`s remain `null` so frontend Phase 2 static assets remain active.

### Response (`200 OK`)

```json
{
  "success": true,
  "data": {
    "settings": {
      "mandalName": {
        "en": "Shree Umreth Khadayta Mitra Mandal",
        "gu": "શ્રી ઉમરેઠ ખડાયતા મિત્ર મંડળ"
      },
      "tagline": {
        "en": "A United Community, A Stronger Tomorrow",
        "gu": "એકજૂથ સમાજ, સશક્ત આવતીકાલ"
      },
      "establishmentYear": null,
      "officialLogo": {
        "url": null,
        "alt": { "en": "...", "gu": "..." }
      },
      "heroBanner": { "url": null, "alt": { "en": "...", "gu": "..." } },
      "aboutImage": { "url": null, "alt": { "en": "...", "gu": "..." } },
      "bannerImages": {
        "heritage": { "url": null, "alt": { "en": "", "gu": "" } },
        "diyas": { "url": null, "alt": { "en": "", "gu": "" } }
      },
      "contact": {
        "address": { "en": "...", "gu": "..." },
        "phone": { "en": "...", "gu": "..." },
        "email": null,
        "officeHours": { "en": "...", "gu": "..." },
        "googleMapsUrl": null,
        "socialLinks": []
      }
    }
  }
}
```

---

## 2. `GET /api/settings`

- **Auth:** `Authorization: Bearer <accessToken>`
- **Permission:** `settings:read` (`Super Admin` only)
- **Responses:**
  - `200 OK`: `{ success: true, data: { settings } }` (includes `key`, `version`, `updatedBy: { id, fullName, email } | null`, `publicId` fields, `createdAt`, `updatedAt`).
  - `401 Unauthorized`: Missing/invalid/expired JWT.
  - `403 Forbidden`: Authenticated non-Super-Admin (`Content Admin`, `Events & Gallery Admin`) or deactivated/pending admin.
  - `404 Not Found`: Singleton document has not been initialized yet.

---

## 3. `PATCH /api/settings`

- **Auth:** `Authorization: Bearer <accessToken>`
- **Permission:** `settings:manage` (`Super Admin` only)
- **Partial Update Semantics:**
  - Omitted top-level and nested properties remain untouched (`contact.address.en` preserves `contact.address.gu`; `officialLogo` preserves `heroBanner`, `aboutImage`, and `bannerImages`).
  - `contact.socialLinks`: replaces the array (max 10 unique case-insensitive labels). Omit `socialLinks` to keep links unchanged.
  - `contact.socialLinksPatch`: partial `{ upsert?: [{ targetLabel?, label, url }], removeLabels?: [string] }` updates/adds/removes specific links while preserving unrelated links (cannot be combined with `contact.socialLinks`).
  - `expectedVersion`: optional non-negative integer checked atomically against `settings.version` inside `runWithTransaction`; rejects stale writes with `409 Conflict`. Parallel writes without `expectedVersion` serialize via MongoDB snapshot transaction retry (`WriteConflict`), preserving non-overlapping partial updates.
- **Validation Rules (Strict Zod):**
  - Unknown fields rejected at every nesting level (including `key`, `updatedBy`, `_id`, `version`).
  - Empty payload or `{ expectedVersion }` without setting changes rejected with `400`.
  - All URLs (`officialLogo.url`, `heroBanner.url`, `aboutImage.url`, `bannerImages.*.url`, `contact.googleMapsUrl`, `socialLinks[].url`) must be `http://` or `https://` (`<= 1000` chars) with no embedded `username:password` credentials (`null` accepted on nullable media/maps slots). Rejects `javascript:`, `data:`, `ftp:`, etc.
  - `contact.email` must be `null` or valid email (`<= 254` chars).
- **Auditing:** Writes `settings.update` in `ActivityLog` within the same MongoDB transaction (`metadata: { previousVersion, newVersion, updatedFields }`).
- **Error Responses:**
  - `400 Bad Request`: Validation error with `{ success: false, message: "Request validation failed.", details: [...] }`, or >10 merged social links.
  - `401 Unauthorized`: Unauthenticated.
  - `403 Forbidden`: Insufficient permissions.
  - `404 Not Found`: Settings singleton not initialized.
  - `409 Conflict`: Stale `expectedVersion` or duplicate social link label.
