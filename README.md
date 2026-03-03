# Bug Reporter – Production-Oriented Implementation

## 1. Overview

Bug Reporter is a A production-oriented full-stack bug reporting platform built with React, TypeScript, Express, and Vite, It serves two user types: **standard users** who submit and track their own bug reports, and **admins** who triage, approve, and resolve all incoming reports. The system is designed around a clean separation of concerns — validation, API communication, aggregation logic, and UI components each live in their own layer — making it straightforward to extend or replace any part. While the backend is intentionally in-memory for this assignment, every architectural decision is framed around what production deployment would require.

---

## 2. Architecture & Design Decisions

**Frontend structure** follows a flat but intentional layer model:

| Layer      | Location                   | Responsibility                                                      |
| ---------- | -------------------------- | ------------------------------------------------------------------- |
| API        | `src/api/client.ts`        | All HTTP calls, URL resolution, error normalization                 |
| Validation | `src/validation/`          | Zod schemas for forms; file type/size rules                         |
| Auth       | `src/auth/AuthContext.tsx` | Role state, persistence, login/logout                               |
| Utils      | `src/utils/`               | Pure functions — aggregation (`stats.ts`), formatting (`format.ts`) |
| Pages      | `src/pages/`               | UI only — no business logic inline                                  |

**RBAC** is enforced at the router level via two guards: `ProtectedRoute` (any authenticated user) and `ProtectedAdminRoute` (admin only). Both redirect to the appropriate page with a notice message that auto-clears from the URL after display.

**Tailwind CSS v4** (Vite plugin) was chosen over a CSS-in-JS solution to eliminate runtime style computation, produce a smaller production bundle, and enforce a consistent design token system through `index.css` component classes (`.card`, `.btn-primary`, `.badge-status`, etc.).

**Client-side aggregation for Stats** is appropriate here because the data store is in-memory and the full `Report[]` payload is already fetched for the reports list. Moving aggregation server-side would add backend complexity with no practical benefit at this scale. The tradeoffs and production upgrade path are documented in [`docs/Stats-Page-Approach.md`](./docs/Stats-Page-Approach.md).

## The goal was to keep business logic deterministic and testable while keeping UI components declarative and minimal.

## 3. Implemented Features

### Login & Status Check

- `POST /api/check-status` accepts an email and returns `allowed`, `admin`, or `blacklisted` with an optional reason.
- Blacklisted users see the reason inline; they cannot proceed.
- Auth state (email + role) is persisted to `localStorage` via `AuthContext` and used for all subsequent RBAC decisions.
- Zod validates the email field client-side before any network call is made.
- Session survives page refresh; logout clears state and redirects to `/login`.

### Bug Report Form (`/report`)

- Issue type is a dropdown restricted to: Bug, Feature Request, Improvement, Documentation, Other.
- Inline Zod validation on all required fields; errors appear per-field without full form submission.
- File attachment is optional. Accepted types: PNG, JPG, PDF. Max size: 5 MB. Both enforced client-side before upload and server-side via multer.
- Submit button is disabled during in-flight requests; form resets on success.
- **Bonus:** Screen capture via `getDisplayMedia` — captures a screenshot, scales it to ≤ 1280 px on the longest side to stay within the 5 MB limit, converts to PNG, and attaches it as a file. Stream tracks are stopped immediately after capture. Permission denial is handled gracefully with a specific error message.

### Admin Reports Page (`/reports`) — Admin only

- Fetches all reports on mount; displays animated skeletons during load.
- Loading, error (with inline Retry), and empty states are all handled.
- **Desktop (≥ lg):** full table with issue, reporter, status, created/approved timestamps, attachment link, and action buttons per row.
- **Mobile (< lg):** card stack layout with all the same data.
- Actions: **Approve** (`POST .../approve`), **Resolve** (`POST .../resolve`), **Reopen** (`POST .../reopen`) — all idempotent on the server. Local state is updated optimistically on success; errors surface inline.
- Clicking a row navigates to `/reports/:id` which opens a route-driven detail modal (scroll-safe on mobile).
- Paginated at 10 rows per page.
- **Export:** one-click CSV download of all currently loaded reports, with BOM prefix for Excel compatibility.

### My Reports (`/my-reports`) — All authenticated users

- Fulfils the standard user requirement: "View a list of their submitted reports and view the status and full details of each."
- Reports are filtered client-side by `auth.email` using `useMemo` — no extra API endpoint needed.
- Same loading / error / empty / pagination / responsive layout pattern as the admin page.
- Detail modal is read-only (no admin actions exposed).
- **Export:** one-click CSV download of the user's own reports.

### Stats Page (`/stats`) — Admin only

See full design rationale in [`docs/Stats-Page-Approach.md`](./docs/Stats-Page-Approach.md).

Implemented metrics:

| Metric             | Definition                                                                                          |
| ------------------ | --------------------------------------------------------------------------------------------------- |
| Total Reports      | `reports.length`                                                                                    |
| Open               | `status === 'NEW' \| 'APPROVED'`                                                                    |
| Resolved           | `status === 'RESOLVED'`                                                                             |
| Avg. Approval Time | Mean of `(approvedAt − createdAt)` in hours; diffs ≤ 0 excluded; displays `—` when no valid records |

Charts (Recharts): status donut (PieChart), issue type horizontal bar (BarChart), daily submission trend (LineChart) with a 7 / 14 / 30-day selector persisted in the `?days=` query param.

All aggregation helpers are pure functions in `src/utils/stats.ts` — single-pass O(n), independently testable. All derived datasets are wrapped in `useMemo` keyed on `[reports]` or `[reports, trendDays]`. Chart style constants are defined at module level to prevent reference churn on re-renders. Charts are `aria-hidden`; each card renders an equivalent textual summary for accessibility.

### Responsive Design (Bonus)

- Desktop: persistent sidebar, full table layout.
- Mobile: slide-in sidebar with overlay backdrop, card stack replacing tables, proper stacking on report form.
- All interactive elements meet a minimum 44 px touch target.
- Dark mode persisted to `localStorage`, toggled from the header.

---

## 4. Performance Improvement

**The bottleneck:** The starter project included `App.css` — a runtime CSS file loaded and applied at page load. Combined with the absence of memoization on any derived data, every state change in a parent component would trigger full re-evaluation of all aggregations and re-allocation of all style objects passed as props to chart components.

**Identification:** The issue was validated using React DevTools Profiler, which showed unnecessary re-renders of chart components due to unstable style object references and repeated aggregation computation.

**Changes made:**

1. **Removed `App.css`** and migrated entirely to Tailwind CSS v4 via the Vite plugin. Styles are compiled at build time with no runtime overhead.
2. **Moved chart style constants to module level** (`TOOLTIP_CONTENT_STYLE`, `AXIS_TICK`, etc.) — allocated once, stable references across renders.
3. **Wrapped all derived datasets in `useMemo`** — `kpis`, `statusData`, `trendData`, `issueData` are only recomputed when `reports` or `trendDays` changes.
4. **`computeTrend` uses a `Map` for bucket lookup** instead of `Array.find` — reduces complexity from O(n × days) to O(n + days).

**Impact:** The Stats page goes from recomputing all aggregations and reallocating all chart style references on every render to computing them exactly once per data change, with stable object references passed to chart components on every subsequent render.

---

## 5. Product Thinking & Prioritization

**Roadmap:**

| Priority | Item                                                             |
| -------- | ---------------------------------------------------------------- |
| P1       | Server-side authorization (JWT + protected endpoints)            |
| P1       | Persistent storage (SQLite via Drizzle ORM)                      |
| P1       | Search, filter, and sort on report lists                         |
| P2       | Dedicated `GET /api/stats` endpoint with server-side aggregation |
| P2       | Real-time updates (SSE or WebSocket for status changes)          |
| P2       | Per-user analytics view in Stats page                            |
| P3       | Email notifications on status change                             |
| P3       | Accessible table fallback for chart data                         |

---

## 6. Security & Tradeoffs

**RBAC is client-enforced in this assignment.** `ProtectedRoute` and `ProtectedAdminRoute` prevent unauthorized UI access, but no endpoint on the server validates a token or session. Any caller with knowledge of the API can read or mutate data directly. This is an explicit, intentional tradeoff for a local take-home assignment.

**In production:**

- `POST /api/check-status` would issue a short-lived signed JWT.
- All state-mutating endpoints (`approve`, `resolve`, `reopen`) would require that token and verify the caller's role server-side.
- `GET /api/reports` would be scoped by role — admins receive all reports; standard users receive only their own.
- The in-memory store would be replaced with a persistent database behind a DAO layer, making the storage backend swappable without touching route logic.

**Attachment URLs** are resolved through `apiClient.resolveAttachmentUrl()`, which reads `VITE_API_BASE_URL` from the environment. No URLs are hardcoded in the application.

---

## 7. Tests

- **What’s covered:** frontend stats utils (`computeKPIs`, `computeStatusBreakdown`, `computeTrend`), login validation flow, and backend `/api/check-status` behavior.
- **How to run:** `cd client` then `npm test`; for server `cd server` then `npm test`. If you see a path/Set-Location error (e.g. folder name with special characters), open the terminal already inside `client` or `server` and run `npm test` there.
- **What to expect:** all tests pass with no TypeScript or lint errors. React Router future flags are set in tests to avoid console warnings.

## 8. Setup & Run

**Prerequisites:** Node.js ≥ 18

**Install all dependencies from the repo root:**

```bash
npm install
```

**Run both server and client concurrently:**

```bash
npm run dev
```

Or run them separately:

```bash
# Terminal 1 — backend (http://localhost:4000)
cd server
npm run dev

# Terminal 2 — frontend (http://localhost:5173)
cd client
npm run dev
```

**Access the app:** http://localhost:5173

| Email                 | Role                                     |
| --------------------- | ---------------------------------------- |
| `admin@example.com`   | Admin — full access                      |
| Any other email       | Standard user — report form + my reports |
| `blocked@example.com` | Blacklisted — login denied with reason   |

**Key routes:**

| Route          | Description                                   |
| -------------- | --------------------------------------------- |
| `/login`       | Entry point                                   |
| `/report`      | Submit a bug report                           |
| `/my-reports`  | View your submitted reports                   |
| `/reports`     | Admin — all reports (triage)                  |
| `/stats`       | Admin — analytics dashboard                   |
| `/report-test` | Admin — seed test data (1–100 random reports) |

---

## 9. Future Improvements

In priority order:

1. **Server-side auth** — JWT issued on login, verified as Express middleware on all protected routes. Eliminates the current client-only RBAC gap.
2. **Persistent database** — SQLite (Drizzle ORM) as a zero-infrastructure first step; straightforward to migrate to Postgres.
3. **Search, filter, and sort** — debounced text search and status filter on report lists. Essential for real triage at any meaningful volume.
4. **Dedicated stats endpoint** — `GET /api/stats` with database-level grouping, cacheable responses, and enforceable authorization.
5. **Real-time status updates** — Server-Sent Events for status change notifications, eliminating the need to manually refresh.
