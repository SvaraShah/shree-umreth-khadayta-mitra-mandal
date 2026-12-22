# Development Log
## SHREE UMRETH KHADAYTA MITRA MANDAL

---

### 1. Project Overview
- **Project Name**: Shree Umreth Khadayta Mitra Mandal
- **Repository URL**: `https://github.com/SvaraShah/shree-umreth-khadayta-mitra-mandal` (Private)
- **Main Branch**: `main` (tracking `origin/main`)
- **Technology Stack**:
  - **Frontend**: React 19 (`^19.0.0`), Vite (`^6.2.2`), JavaScript (ESM), Tailwind CSS v4 (`^4.0.14` + `@tailwindcss/vite`), React Router (`^7.4.0`), Axios (`^1.8.4`)
  - **Backend**: Node.js (`v26.15.1` verified locally; `>=20.0.0` required), Express.js (`^4.21.2`), JavaScript (ESM), Helmet (`^8.1.0`), CORS (`^2.8.5`), dotenv (`^16.4.7`)
  - **Database**: MongoDB Atlas with Mongoose (`^8.12.1`)
- **Current Development Phase**: Phase 2 — Complete Bilingual Public Website (Milestones 2.1–2.7 Implemented & Verified via Vitest/ESLint/Build/HTTP; Pending Commit Approval)

---

### 2. Primary Documentation
- [AGENTS.md](AGENTS.md) — Mandatory project instructions, strict non-fabrication rules, production-grade standards, visual design system, bilingual requirements, security rules, and workflow (normalized from `Agents.md` in Milestone 2.1).
- [Mandal_PRD.pdf](Mandal_PRD.pdf) — Product Requirements Document v1.0 (dated 22 December 2026) defining product vision, 8 public website modules, 13 admin portal modules, RBAC roles, bilingual URL structure, UI/UX identity, database collections, roadmap, and acceptance criteria.
- [README.md](README.md) — Repository structure, local setup instructions, MongoDB Atlas setup guide, and workspace npm scripts.

---

### 3. Initial Project Baseline

#### Existing Repository Structure (Independently Verified via `git ls-files`)
```text
shree-umreth-khadayta-mitra-mandal/
├── client/
│   ├── src/
│   │   ├── pages/
│   │   │   └── FoundationStatusPage.jsx
│   │   ├── routes/
│   │   │   └── AppRoutes.jsx
│   │   ├── services/
│   │   │   ├── api.js
│   │   │   └── healthService.js
│   │   ├── App.jsx
│   │   ├── index.css
│   │   └── main.jsx
│   ├── .env.example
│   ├── eslint.config.js
│   ├── index.html
│   ├── package.json
│   └── vite.config.js
├── server/
│   ├── src/
│   │   ├── config/
│   │   │   ├── db.js
│   │   │   └── env.js
│   │   ├── controllers/
│   │   │   └── healthController.js
│   │   ├── middleware/
│   │   │   └── errorHandler.js
│   │   ├── routes/
│   │   │   ├── healthRoutes.js
│   │   │   └── index.js
│   │   ├── utils/
│   │   │   └── ApiError.js
│   │   ├── app.js
│   │   └── server.js
│   ├── .env.example
│   └── package.json
├── scripts/
│   └── dev.mjs
├── .gitignore
├── Agents.md
├── Mandal_PRD.pdf
├── README.md
├── package.json
└── package-lock.json
```

#### Existing Frontend Implementation
- Vite + React 19 entry point (`client/src/main.jsx`) wrapped in `BrowserRouter` (`react-router-dom`).
- `client/index.html` loads Google Fonts: `Cormorant Garamond`, `Noto Serif Gujarati`, `Inter`, and `Noto Sans Gujarati`.
- `client/src/index.css` configures Tailwind CSS v4 (`@import "tailwindcss";`) and `@theme` tokens (`--color-ivory: #F7F4EE`, `--color-charcoal: #292820`, `--color-bronze: #8B7355`, `--color-sandstone: #E7E0D4`, plus heading/body/Gujarati font variables) and base styles.
- `client/src/services/api.js` creates an Axios instance with `VITE_API_BASE_URL` (defaulting to `http://localhost:5000/api`), `withCredentials: true`, and normalized error responses.
- `client/src/services/healthService.js` queries `GET /health`.
- `client/src/pages/FoundationStatusPage.jsx` renders the Phase 1 verification screen displaying design tokens, Gujarati Unicode sample text, and live backend health status.

#### Existing Backend Implementation
- `server/src/config/env.js` loads `server/.env` and parses `PORT`, `NODE_ENV`, `MONGODB_URI`, and comma-separated `CLIENT_URL` origins.
- `server/src/app.js` configures `helmet()`, restrictive origin-checked `cors()` (`credentials: true`), `express.json({ limit: '10kb' })`, `/api` routing, 404 handler, and centralized error handler (`server/src/middleware/errorHandler.js`) using `ApiError` (`server/src/utils/ApiError.js`).
- `server/src/server.js` runs `connectDatabase()`, starts HTTP server on `env.port`, and handles `SIGINT`/`SIGTERM` graceful shutdown.

#### Database Integration
- `server/src/config/db.js` connects Mongoose with `serverSelectionTimeoutMS: 10000` and `family: 4`, registers connection listeners (`connected`, `error`, `disconnected`), exposes `getDatabaseStatus()` and `disconnectDatabase()`, and degrades gracefully when `MONGODB_URI` is missing or unreachable.
- No application Mongoose schemas/models exist yet (deferred to Phases 3–6 per roadmap).

#### Existing API Endpoints
- `GET /api/health` (`server/src/routes/healthRoutes.js` -> `healthController.js`): returns HTTP `200` with `{ success: true, message: "Server is running", environment, database, timestamp }`.

#### Existing Dependencies
- **Root (`package.json`)**: npm workspaces `["client", "server"]`, `engines.node >= 20.0.0`, no third-party root dependencies.
- **Client (`client/package.json`)**:
  - `dependencies`: `axios@^1.8.4`, `react@^19.0.0`, `react-dom@^19.0.0`, `react-router-dom@^7.4.0`
  - `devDependencies`: `@eslint/js@^9.22.0`, `@tailwindcss/vite@^4.0.14`, `@vitejs/plugin-react@^4.3.4`, `eslint@^9.22.0`, `eslint-plugin-react-hooks@^5.2.0`, `eslint-plugin-react-refresh@^0.4.19`, `globals@^15.15.0`, `tailwindcss@^4.0.14`, `vite@^6.2.2`
- **Server (`server/package.json`)**:
  - `dependencies`: `cors@^2.8.5`, `dotenv@^16.4.7`, `express@^4.21.2`, `helmet@^8.1.0`, `mongoose@^8.12.1`

---

### 4. Completed Phases

#### Phase 1 — Project Foundation, Environment Setup & MongoDB Atlas Verification
- **Objective**: Establish the MERN monorepo structure, frontend/backend foundations, health-check API, MongoDB Atlas connectivity, and private GitHub repository synchronization.
- **Implementation Summary**:
  - Initialized npm workspace monorepo (`client/`, `server/`, `scripts/dev.mjs`).
  - Configured React 19 + Vite + Tailwind CSS v4 + React Router + Axios with approved Ivory/Charcoal/Bronze/Sandstone tokens and English/Gujarati typography.
  - Configured Express + Helmet + restrictive CORS + centralized error handling + `GET /api/health`.
  - Configured Mongoose connection to MongoDB Atlas (`family: 4` added after diagnosing dual-stack/CGNAT TLS issues).
  - Created private GitHub repository `SvaraShah/shree-umreth-khadayta-mitra-mandal` and pushed `main`.
- **Files Created** (commit `dabd956`):
  - `.gitignore`, `README.md`, `package.json`, `package-lock.json`, `scripts/dev.mjs`
  - `client/.env.example`, `client/eslint.config.js`, `client/index.html`, `client/package.json`, `client/vite.config.js`, `client/src/App.jsx`, `client/src/index.css`, `client/src/main.jsx`, `client/src/pages/FoundationStatusPage.jsx`, `client/src/routes/AppRoutes.jsx`, `client/src/services/api.js`, `client/src/services/healthService.js`
  - `server/.env.example`, `server/package.json`, `server/src/app.js`, `server/src/config/db.js`, `server/src/config/env.js`, `server/src/controllers/healthController.js`, `server/src/middleware/errorHandler.js`, `server/src/routes/healthRoutes.js`, `server/src/routes/index.js`, `server/src/server.js`, `server/src/utils/ApiError.js`
- **Files Modified** (commit `37630d9`):
  - `server/src/config/db.js` (added `family: 4` to `mongoose.connect` options)
- **Dependencies Added**: Initial Phase 1 dependencies listed in Section 3.
- **Tests Performed**:
  - Express `GET /api/health`: verified 5 consecutive requests returned HTTP `200`, `database: "connected"`, `access-control-allow-origin: http://localhost:5173`, `access-control-allow-credentials: true` (after `0.0.0.0/0` Atlas Network Access rule was activated).
  - Express error handling & CORS rejection (tested during initial Phase 1 foundation build): `404` on unknown route, `403` on disallowed origin (`http://evil.example.com`), stack trace omitted when `NODE_ENV=production`.
  - Vite dev server: verified `http://localhost:5173/` returned HTTP `200` with expected `<title>`.
  - `git check-ignore -v server/.env`: confirmed `server/.env` is ignored by `.gitignore`.
- **ESLint Result**: `npm run lint` passed with 0 errors and 0 warnings.
- **Production Build Result**: `npm run build` passed (`dist/index.html` 0.82 kB, CSS 11.84 kB, JS 329.42 kB in 2.34s).
- **Functional Verification**: Backend, MongoDB Atlas connection, CORS, lint, production build, and Git push all verified via CLI/Node scripts. Automated headless browser verification could not connect to Chrome (`DevToolsActivePort` missing on host).
- **Git Commit Hashes**:
  - `dabd956` — `chore: initialize Phase 1 MERN project foundation`
  - `37630d9` — `chore: verify MongoDB Atlas integration`
- **Git Push Status**: Pushed cleanly to `origin/main` (`Everything up-to-date` verified).
- **Completion Date**: 2026-12-22

#### Milestone 2.1 — Design System & Reusable UI Components
- **Date**: 2026-12-22
- **Objective**: Establish the accessible, responsive, editorial UI component library (`Button`, `Container`, `Section`, `SectionHeading`, `Card`, `Badge`, `StatusState`) and configure Vitest + React Testing Library without altering backend APIs or implementing Milestone 2.2+ routing/pages prematurely.
- **Components Implemented**:
  - `client/src/components/ui/Button.jsx` (`primary`, `secondary`, `outline` variants; `sm`/`md`/`lg` sizes; default `type="button"`; keyboard focus ring; disabled state).
  - `client/src/components/ui/Container.jsx` (`narrow`/`default`/`wide` max-widths; responsive horizontal padding; semantic `as` support).
  - `client/src/components/ui/Section.jsx` (`ivory`/`sandstone`/`charcoal` background surfaces; responsive vertical spacing; optional top/bottom border).
  - `client/src/components/ui/SectionHeading.jsx` (validated `h1`–`h4` semantic levels; optional `eyebrow`, `description`, `titleId`, and `lang="gu"` Gujarati font/tracking support).
  - `client/src/components/ui/Card.jsx` (`default`/`sandstone`/`subtle` surfaces; padding options; optional `interactive` hover border transition).
  - `client/src/components/ui/Badge.jsx` (`default`/`accent`/`solid`/`outline` high-contrast labels; Gujarati `lang="gu"` support).
  - `client/src/components/ui/StatusState.jsx` (`loading`, `error`, `empty`, `info` variants with `role="status"`/`role="alert"`, `aria-live`, `aria-busy`, and optional retry `<Button>`).
  - `client/src/components/ui/index.js` (barrel exports) and `client/src/utils/cn.js` (zero-dependency class-name helper).
- **Dependencies Added** (`client/package.json` `devDependencies`):
  - `vitest@^5.1.2`
  - `@testing-library/react@^16.3.3`
  - `@testing-library/jest-dom@^8.0.0`
  - `jsdom@^31.3.0`
- **Configuration Changes**:
  - `client/vite.config.js`: Added `test: { environment: 'jsdom', setupFiles: './src/test/setup.js' }`.
  - `client/package.json`: Added `"test": "vitest"` and `"test:run": "vitest run"` scripts.
  - `client/src/test/setup.js`: Imported `@testing-library/jest-dom/vitest` and registered `afterEach(cleanup)`.
- **Files Created, Modified, or Renamed**:
  - **Renamed**: `Agents.md` -> `AGENTS.md` (via `git mv -f`).
  - **Modified**: `README.md` (updated `AGENTS.md` reference), `client/package.json`, `client/vite.config.js`, `package-lock.json`, `devlog.md`.
  - **Created**: `client/src/utils/cn.js`, `client/src/test/setup.js`, `client/src/components/ui/Button.jsx`, `client/src/components/ui/Container.jsx`, `client/src/components/ui/Section.jsx`, `client/src/components/ui/SectionHeading.jsx`, `client/src/components/ui/Card.jsx`, `client/src/components/ui/Badge.jsx`, `client/src/components/ui/StatusState.jsx`, `client/src/components/ui/index.js`, and 4 component test suites under `client/src/components/ui/__tests__/`.
- **Tests Executed & Actual Results**:
  - `npm run test:run --workspace=client`: **4 test files passed, 14 tests passed** (`Button.test.jsx` 4, `SectionHeading.test.jsx` 3, `CardBadgeStatus.test.jsx` 5, `LayoutComponents.test.jsx` 2).
  - Runtime server probes (single-command startup + HTTP fetch): Vite dev server `http://localhost:5173/` returned HTTP `200` (with `<title>` verified); Express `http://localhost:5000/api/health` returned HTTP `200` with `database: "connected"`.
- **ESLint Result**: `npm run lint` passed with **0 errors and 0 warnings**.
- **Production Build Result**: `npm run build` passed (`dist/index.html` 0.82 kB, `dist/assets/index-cHddEDO9.css` 18.15 kB, `dist/assets/index-B2Ra7is-.js` 329.42 kB in 2.16s).
- **Known Issues**:
  - Official Mandal logo, hero/community photography, and verified Mandal text/contact details remain pending (`[CONTENT REQUIRED FROM MANDAL]` placeholders will be used in subsequent milestones until provided).
  - Visual browser rendering across 320px/768px/1024px+ viewports was checked at the CSS/layout-class and jsdom component level; live headless browser pixel/viewport rendering remains unverified in this environment.
- **Git Commit Hash**: Pending commit (awaiting explicit user approval).
- **Git Push Status**: Not pushed (awaiting explicit user approval).

#### Milestones 2.2–2.7 — Complete Bilingual Public Website (8 Modules)
- **Date**: 2026-12-22
- **Objective**: Implement the complete bilingual (English & Gujarati) public website across all 8 PRD modules, localized routing (`/en/*` and `/gu/*`), glassmorphic navigation/surfaces, dynamic conditional `AnnouncementBar`, Presidents timeline, Committee grid, Events (Upcoming/Past + detail), Photo Gallery + accessible Lightbox, News & Announcements (+ detail), and Contact Us enquiry validation without inventing Mandal content or altering backend models/APIs.
- **Architecture & Modules Implemented**:
  - **Foundation & Design System Refinements**:
    - `client/src/index.css`: Added restrained `.glass-ivory`, `.glass-charcoal`, `.glass-panel` glassmorphism classes, `prefers-reduced-motion` scroll rule, and `html[data-lang="gu"]` Gujarati typography selectors while keeping all existing `@theme` tokens intact.
    - `client/src/services/api.js`: Updated Axios response error interceptor to reject with an `Error` instance (`status`, `raw`) for standard error handling.
    - `client/src/components/ui/Button.jsx` & `index.js`: Added `ivory` and `glassDark` variants and exported `ButtonLink` for router links sharing button styles.
    - `client/src/components/common/`: Added `OfficialLogoSlot.jsx`, `ResponsiveImage.jsx` (lazy loading + error fallback + explicit `[PHOTOGRAPH REQUIRED FROM MANDAL]` placeholder), `PageBanner.jsx`, and `LanguageSwitcher.jsx`.
  - **Bilingual System & Localized Routing**:
    - `client/src/utils/localization.js`, `client/src/translations/en.js`, `client/src/translations/gu.js`, `client/src/context/LanguageContext.jsx`, `client/src/data/navigation.js`, `client/src/routes/AppRoutes.jsx`: Route-synchronized EN/GU language state, `localStorage` persistence (`mandal_language`), `document.documentElement.lang` updates, path-preserving language switching (`/en/about` <-> `/gu/about`), explicit fallback handling, `/` redirect, route-level `React.lazy` code splitting, and preserved `/system-status` (`FoundationStatusPage.jsx`).
  - **Public Layout & Dynamic Announcement Bar**:
    - `client/src/utils/eventsAdapter.js`, `client/src/components/events/AnnouncementBar.jsx`, `client/src/components/layout/Header.jsx`, `client/src/components/layout/Footer.jsx`, `client/src/layouts/PublicLayout.jsx`: Sticky scroll-reactive glassmorphic header, accessible mobile drawer (Escape to close), dark-charcoal editorial footer, and dynamic `AnnouncementBar` (completely hidden when 0 upcoming published events exist; auto-slides when >1; prev/next, hover/visibility pause, keyboard ArrowLeft/ArrowRight, reduced-motion respect, localized event detail navigation).
  - **8 Public Website Pages & Adapters**:
    - `client/src/data/content/mandalContent.js`: Schema-aligned content adapters (`Persons`, `PresidentTenures`, `CommitteeTerms`, `CommitteeMemberships`, `Events`, `GalleryAlbums`, `GalleryImages`, `Announcements`, `siteSettings`, `aboutPageContent`) with zero fabricated Mandal records.
    - `client/src/pages/public/HomePage.jsx` (+ `components/home/HomeHero.jsx`, `HomeSections.jsx`)
    - `client/src/pages/public/AboutPage.jsx`
    - `client/src/pages/public/PresidentsPage.jsx` (+ `components/leadership/PresidentCard.jsx`)
    - `client/src/pages/public/CommitteePage.jsx` (+ `components/leadership/CommitteeMemberCard.jsx`)
    - `client/src/pages/public/EventsPage.jsx`, `EventDetailPage.jsx` (+ `components/events/EventCard.jsx`)
    - `client/src/pages/public/GalleryPage.jsx` (+ `components/gallery/GalleryLightbox.jsx`)
    - `client/src/pages/public/AnnouncementsPage.jsx`, `AnnouncementDetailPage.jsx`
    - `client/src/pages/public/ContactPage.jsx` (+ `client/src/services/enquiryService.js`)
    - `client/src/pages/public/NotFoundPage.jsx`
- **Tests Executed & Actual Results**:
  - `npm run test:run --workspace=client`: **8 test files passed, 47 tests passed** (covering UI primitives, `localization.js`, routing & language switching across all 8 EN/GU routes, `AnnouncementBar` conditional/carousel/pause/keyboard/Gujarati/date-only local calendar parsing, mobile nav, `PresidentsPage` multi-tenure grouping, `EventsPage` upcoming/past filtering & demo separation, `GalleryLightbox` navigation/Escape, `ResponsiveImage` fallback, `ContactPage` validation, and default empty Leadership/Gallery verification).
  - Runtime HTTP & Headless Chrome Visual QA: Verified all 9 views (`/en`, `/gu`, `/en/about`, `/en/presidents`, `/en/committee`, `/en/events`, `/en/gallery`, `/en/announcements`, `/en/contact`) + `/system-status` (`database: "connected"`) via headless Google Chrome + CDP with `0` console errors, `0` page errors, `0` broken images (`brokenImages: []`), `hasAnnouncementBar: false` across all views, and `0` horizontal overflow across `320px`, `375px`, `430px`, `768px`, `1024px`, `1440px`, and `1920px`.
- **Gemini Image Asset Library & Content Separation (2026-12-22)**:
  - Generated 8 original Gemini images (no human faces, no gallery photos, no watermarks), converted and optimized to WebP inside `client/src/assets/images/` (`hero/`, `about/`, `backgrounds/`, `events/`, `decorative/`), and exported centrally via `client/src/assets/images/index.js`.
  - Separated `client/src/data/content/demoShowcaseContent.js` (`isDemo: true`) from `client/src/data/content/mandalContent.js` so `AnnouncementBar`, `PresidentsPage`, `CommitteePage`, and `GalleryPage` strictly keep zero fabricated records while `HomePage`, `EventsPage`, and `AnnouncementsPage` show clearly marked illustrative previews until real CMS content is published.
- **QA Corrections Applied (2026-12-22)**:
  1. `client/src/components/layout/Header.jsx`: Wrapped `<LanguageSwitcher />` in `<div className="hidden sm:block">` so the switcher hides cleanly below `640px` and the full Mandal brand name displays without truncation on `375px` mobile.
  2. `client/src/pages/public/ContactPage.jsx`, `client/src/translations/en.js`, `client/src/translations/gu.js`: Updated disabled submit label to `Send Message (Pending API)` / `સંદેશ મોકલો (API બાકી)` with `text-center leading-snug` while keeping the `StatusState` pending-backend explanation banner intact.
  3. `client/src/utils/eventsAdapter.js`: Updated `parseEventDate` to parse date-only `YYYY-MM-DD` strings in local calendar time (with invalid-date rollover guard) and added unit coverage in `AnnouncementBar.test.jsx`.
  4. `client/src/components/home/HomeHero.jsx` & `client/src/components/common/PageBanner.jsx`: Integrated generated WebP photography with refined dark charcoal/bronze overlays.
- **ESLint Result**: `npm run lint` passed with **0 errors and 0 warnings**.
- **Production Build Result**: `npm run build` passed in `3.04s`, bundling all 8 WebP assets cleanly (`dist/assets/*.webp`, `index.css` 42.03 kB, `index.js` 350.66 kB, plus lazy chunks for all secondary pages).
- **Git Commit Hash**: Pending commit (awaiting explicit user approval).
- **Git Push Status**: Not pushed (awaiting explicit user approval).

---

### 5. Current Development Status
- **Current Phase**: Phase 2 — Complete Bilingual Public Website
- **Current Milestone**: Phase 2 Complete (Awaiting commit approval and Phase 3 authorization)
- **Completed Tasks**:
  - Phase 1 monorepo setup, Express backend, React/Vite frontend, MongoDB Atlas connectivity verification, and GitHub synchronization (`37630d9`).
  - Phase 2 architectural audit and `devlog.md` creation.
  - Phase 2.1: Normalized `AGENTS.md`, configured Vitest + Testing Library, implemented 7 reusable UI components + `cn` utility.
  - Phase 2.2–2.7: Implemented bilingual `LanguageContext`, EN/GU dictionaries, localized routing, sticky glassmorphic header, mobile menu, dynamic `AnnouncementBar`, editorial footer, all 8 public pages + 2 detail views + 404 page, gallery lightbox, and contact validation service boundary.
- **Pending Tasks**:
  - Phase 3: Admin Authentication, RBAC (`Super Admin`, `Content Admin`, `Events & Gallery Admin`), Mongoose schemas, and public/admin REST API integration.
  - Phases 4–9: Leadership, Cloudinary & Gallery, Events/Announcements CMS, Bilingual CMS integration, Testing & Security hardening, Vercel/Render deployment.
- **Blocked Tasks**: None for code verification; official Mandal logo, photographs, and verified community records remain pending from the Mandal.

---

### 6. Architectural Decisions
1. **Separate `client/` and `server/` npm workspaces (ESM)**: Keeps frontend and backend cleanly decoupled for independent deployment (Vercel for `client/`, Render for `server/`), while allowing unified root scripts (`npm run dev`, `npm run build`, `npm run lint`).
2. **Tailwind CSS v4 `@theme` design tokens**: Defines `#F7F4EE` (Ivory), `#292820` (Charcoal), `#8B7355` (Bronze), `#E7E0D4` (Sandstone), and English/Gujarati font families directly in `client/src/index.css` for consistent token-based styling.
3. **IPv4 enforcement (`family: 4`) in Mongoose**: Prevents dual-stack IPv6 connection attempts on Windows from failing TLS handshakes against IPv4-allowlisted MongoDB Atlas clusters.
4. **Graceful DB degradation on startup**: `connectDatabase()` logs errors without crashing Express so `/api/health` remains diagnostic even when DB connectivity is unavailable.

5. **Vitest + React Testing Library in `client/vite.config.js`**: Reuses the single Vite configuration for React 19 + Tailwind CSS v4 testing with `jsdom` and explicit Vitest imports to avoid global ESLint overrides.
6. **Zero-dependency `cn()` helper and semantic polymorphic components**: Keeps UI components concise and avoids adding external class-merging packages while preserving `#F7F4EE`/`#292820`/`#8B7355`/`#E7E0D4` contrast compliance.

7. **Route-synchronized `LanguageContext` + EN/GU JSON dictionaries**: Keeps URL prefixes (`/en/*`, `/gu/*`) as the source of truth synced with `localStorage` and `document.documentElement.lang`, enabling page-preserving language switches and explicit missing-translation fallbacks.
8. **Strict non-fabrication content adapters (`mandalContent.js` & `eventsAdapter.js`)**: Models `Persons`, `PresidentTenures`, `CommitteeTerms`, `CommitteeMemberships`, `Events`, `GalleryAlbums`, `GalleryImages`, and `Announcements` cleanly without fake data, ensuring `AnnouncementBar` remains hidden when zero upcoming published events exist and `ContactPage` does not fake backend enquiry submission prior to Phase 3.

---

### 7. Known Issues
1. **Atlas Development Network Rule**: `0.0.0.0/0` is currently enabled in MongoDB Atlas Network Access for development testing; this must be narrowed to approved developer/production IPs prior to production launch.
2. **Populated CMS States**: Populated `PresidentsPage` timeline, `CommitteePage` grid, `EventsPage` real events, `GalleryPage` lightbox, and `AnnouncementBar` slider are verified in Vitest (`47` tests) using test fixtures; live pages keep Leadership and Gallery empty and clearly separate illustrative demo items until Phase 3–6 backend APIs and Mandal content are connected.
3. **Missing Official Assets & Content**: Official Mandal logo (`client/src/assets/images/` contains illustrative Gemini heritage/event WebP imagery only), verified Mandal history, establishment year, presidents, committee members, real events, real announcements, gallery photos, and contact details remain pending official Mandal verification.
4. **Backend Public & Enquiry APIs Pending (Phase 3+)**: Public content currently loads from schema-compatible client adapters (`mandalContent.js`), and the Contact Us enquiry form (`enquiryService.js`) keeps live submission disabled until `/api/enquiries` is built in Phase 3+.

---

### 8. Next Milestone
- **Phase 3 — Admin Authentication, RBAC & Core Backend APIs**
- **Objective**: Implement Mongoose models, JWT + bcrypt authentication, login rate limiting, role-based access control (`Super Admin`, `Content Admin`, `Events & Gallery Admin`), activity logging, and initial REST endpoints.
- **Prerequisites**: User review and commit approval for Phase 2 (`main`), followed by Phase 3 approval.

---

### 9. Development History
- **2026-12-22 (`dabd956`)**: Phase 1 initial MERN foundation created and pushed to `SvaraShah/shree-umreth-khadayta-mitra-mandal` (`main`).
- **2026-12-22 (`37630d9`)**: Added `family: 4` to Mongoose connection config and verified 5 consecutive `GET /api/health` checks returning `database: "connected"`, ESLint, and Vite production build; pushed to `origin/main`.
- **2026-12-22 (Pending Commit — Phase 2 Complete, Imagery Integrated & QA Verified)**: Completed Milestone 0 audit, Milestone 2.1 UI system + Vitest setup, Milestones 2.2–2.7 complete bilingual public website (8 modules), 4 QA/timezone corrections, and 8 optimized WebP Gemini assets in `client/src/assets/images/` with strict demo/CMS separation (47 passing Vitest tests, ESLint clean, Vite build passing, zero broken images or horizontal overflow in headless Chrome across 320px–1920px).
