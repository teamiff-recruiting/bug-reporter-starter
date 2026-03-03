## Stats Page – Product Thinking Exercise


The approach for implementing the Stats page, including metrics, charting
library choice, and implementation plan, is documented here:

docs/Stats-Page-Approach.md

### Engineering Decisions / Trade-offs

Key engineering decisions, trade-offs, and future improvements are documented here:
docs/Stats-Page-Approach.md

### 1. Title & Context

The Stats page provides admins with a snapshot of the bug-report pipeline (refreshed on page load or manual retry): submission volume, workflow state, and issue distribution.

It is implemented as a self-contained analytics view that reuses the existing data-fetching infrastructure (GET /api/reports) without introducing new backend endpoints. This keeps the take-home scope controlled while still demonstrating product thinking around metrics, UX states, accessibility, and performance boundaries.

Architecturally, the stats layer is treated as a pure transformation stage: raw Report[] data flows in, typed derived datasets flow out, and the UI renders those projections. All aggregation logic is isolated in client/src/utils/stats.ts and implemented as side-effect-free helpers, making them deterministic and independently testable.

---

### 2. Goals & Users

**Primary user**: Admins (access enforced via client-side RBAC).

**The goals are:**

- **Triage awareness** — how many reports require attention?
- **Throughput visibility** — how is submission volume evolving over time?
- **Category signals** — which issue types dominate?

**Future scope (P2)**:  
A per-user stats view is straightforward. Since all helpers operate on arbitrary `Report[]`, filtering by `contactEmail === currentUser.email` before aggregation would enable user-scoped analytics without rewriting logic.

---

### 3. What’s Implemented Now

**4 KPI cards**

- **Total Reports**
- **Open** (`NEW + APPROVED`)
- **Resolved**
- **Avg. Approval Time**

**Status Donut (PieChart)**  
Proportional breakdown of `NEW / APPROVED / RESOLVED`. Zero-count slices are filtered out.

**Issue Type Bar (horizontal BarChart)**  
Sorted descending by count. Horizontal layout avoids label truncation or rotation hacks.

**Trend Line (LineChart)**  
Daily submission counts with selectable window: `7 / 14 / 30` days (default 14).

**Date range selector**  
Pill-button group (`7 / 14 / 30`), keyboard accessible with `aria-pressed`.

**Loading state**  
Animated skeletons for KPI cards and charts (`aria-hidden`, `animate-pulse`).

**Error state**  
`role="alert"` banner with inline Retry button (re-invokes `fetchReports`).

**Empty state**  
Clear explanatory card rendered when no reports exist.

**Accessibility**  
Charts are treated as decorative (`aria-hidden="true"`). Each chart card renders a visible textual summary conveying equivalent information.

**Responsive layout**

- KPI grid: `grid-cols-1 → sm:grid-cols-2 → lg:grid-cols-4`
- Charts: `grid-cols-1 → md:grid-cols-2`
- Trend spans full width

**Dark mode**  
Consistent `slate-950 / 900 / 800` surface hierarchy. Tooltip styles are defined at module level with explicit color values for stability across modes.

---

### 4. Data & Computation Model

#### Data Source

`apiClient.getReports()` calls `GET /api/reports` and returns all reports. The same endpoint powers the Reports list page. There is no dedicated `/api/stats` endpoint in this take-home.

#### Auth Model & RBAC (Client-Enforced)

- Users log in with email only.
- The client calls `POST /api/check-status`.
- The backend returns `'admin' | 'allowed' | 'blacklisted'`.
- The role is stored in `localStorage` via the Auth context.
- Access to `/stats` is enforced solely on the frontend through `ProtectedAdminRoute`, which checks `auth.status === 'admin'`.
- The backend does not enforce role-based access on `/api/reports` in this exercise. In production, server-side authorization would be mandatory.

#### Why Client-Side Aggregation Is Acceptable Here

The server uses an in-memory store with no persistence and a deliberately small dataset. Fetching the full `Report[]` payload and aggregating client-side:

- Avoids backend complexity
- Keeps logic transparent
- Demonstrates transformation correctness clearly

At scale, aggregation would move server-side (see §9 Tradeoffs).

#### Memoization Strategy

- All derived datasets (`kpis`, `statusData`, `trendData`, `issueData`) are wrapped in `useMemo`, keyed on `[reports]` or `[reports, trendDays]`.
- Chart style objects and helper components are defined at module level to avoid recreating new object/function references on each render.

This ensures stable render cost even when toggling unrelated UI state.

#### Date Bucketing (Trend)

`computeTrend(reports, days)`:

- Builds an ordered bucket list from `(today − (days−1))` to today
- Normalizes all dates to local midnight via `toLocalMidnight()`
- Filters reports using `r.createdAt >= cutoffMs`
- Uses an O(1) `Map` for bucket lookup instead of repeated `find`

This guarantees correct bucket placement even across timezone boundaries (e.g., 11:59 PM vs. 12:01 AM cases).

5. Metric Definitions
   Metric Formula
   Total reports.length
   Open `status === 'NEW'
   Resolved status === 'RESOLVED'
   Avg. Approval Time Mean of (approvedAt − createdAt) in hours over reports where approvedAt != null; diffs ≤ 0 excluded; displays — when no valid records exist

approvedAt is optional and set when an admin approves a report.

Approval time is rendered human-friendly:

< 1m

Xm

X.Xh

X.Xd

6. Charting & UI Decisions
   Why Recharts

React-native API

Declarative component model

No manual SVG plumbing

Lightweight for this scope

Introducing D3 or Chart.js would increase complexity without adding value in a take-home context.

Why Horizontal Bars

Issue type labels may be multi-word. layout="vertical" allows full-width labels without rotation or truncation.

Status Color Mapping

NEW → slate-400 (neutral)

APPROVED → emerald-400 (progress)

RESOLVED → sky-400 (complete)

These align with the badge system used in the Reports page.

Tooltip Strategy

A shared set of module-level style constants defines tooltip appearance (TOOLTIP_CONTENT_STYLE, etc.). Explicit color values avoid CSS-variable inconsistencies within Recharts.

7. Performance Considerations

Aggregations are O(n) single-pass over reports

Trend bucketing uses Map for O(1) lookups

useMemo prevents recomputation unless dependencies change

Trend window is capped at 30 buckets

No polling or WebSockets — page presents a snapshot at fetch time

8. Edge Cases & Error Handling
   Scenario Behavior
   No reports Empty state; KPIs show 0 / —; charts not rendered
   Missing approvedAt Excluded from average calculation
   Negative/zero diff Guarded via diff > 0
   Zero-count status Slice omitted from donut
   No activity in window UI renders explanatory message instead of empty chart
   Fetch error Alert with Retry
   Non-finite avg Number.isFinite guard → display —
9. Tradeoffs
   Client Aggregation (Current)

Low implementation cost

Sends full payload

O(n) browser aggregation

Tied to client-fetched dataset

Server Aggregation (Production)

Higher complexity

Smaller response payload

Database-level grouping

Cacheable

Enforceable authorization

For this take-home, client aggregation is the correct tradeoff. In production, a dedicated /api/stats endpoint with short-lived caching would be appropriate.

### 10. Next Steps / Prioritization

#### P1 (Correctness & Scale)

- Add `GET /api/stats` endpoint
- Move authorization enforcement to backend
- Replace in-memory storage with persistent DB

#### P2 (UX & Completeness)

- CSV/JSON export
- Accessible table fallback
- Per-user stats view
- Refined skeleton shimmer sizing

### 11. How to Access

**Item → Value**

- **Route**: `/stats`
- **Access Control**: Admin only (client-enforced via `ProtectedAdminRoute`)
- **Login**: Email-only login with `admin@example.com`
- **Role Assignment**: Determined via `POST /api/check-status`
- **Backend RBAC**: Not enforced for `/api/reports` in this take-home

Navigate to `http://localhost:5173/stats` after logging in with `admin@example.com`.

---

### Verification Checklist

- [x] `stats` route wrapped with `ProtectedAdminRoute` in `App.tsx`
- [x] Data fetched via `apiClient.getReports()` in `StatsPage.tsx`
- [x] Aggregation helpers implemented in `client/src/utils/stats.ts`
- [x] Charts implemented with Recharts (`Pie`, `Bar`, `Line`)
- [x] KPI cards: Total, Open, Resolved, Avg. Approval Time
- [x] Date range selector `[7, 14, 30]` (default 14)
- [x] Loading, error, and empty states implemented
- [x] Charts `aria-hidden` with textual summaries
- [x] Responsive grid layout implemented
- [x] Dark-mode tooltip constants defined at module level
- [x] `approvedAt` optional and guarded in aggregation
- [x] Admin email `admin@example.com` exists in server seed
