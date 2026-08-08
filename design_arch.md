# 🏗️ System Design & Architecture
## Sejuk Sejuk Service — Operations System + AI Query Window

> **Stack (as specified):** React · Tailwind CSS · Supabase (DB + Storage + optional Auth) · Vercel · Mock role-switch demo

---

## 1. Overview

A simplified internal operations system for an air-conditioner service company, digitising the workflow:

**Order → Assignment → Service Completion → Review → KPI/AI Insights**

**In scope:** Module 1 (Admin Portal), Module 2 (Technician Portal), Module 3 (WhatsApp Triggers), Bonus KPI Dashboard, AI Operations Query Window.

**Design principles:**

1. **Workflow-first** — the order state machine is the backbone; UI and AI hang off it.
2. **Right UI per role** — desktop-first for Admin/Manager, mobile-first for Technicians.
3. **Controlled AI** — the LLM never touches the database directly; it calls whitelisted query functions.
4. **Traceability** — every key action writes an audit record.
5. **Keep it simple** — few dependencies, transactional database functions, and three focused AI endpoints.

---

## 2. Tech Stack

| Layer | Tool | Version | Rationale |
|---|---|---|---|
| Front-end | React (Vite) | 18.x | Assessment preference; Vite = fast scaffold, clean SPA |
| Styling | Tailwind CSS | 3.x | Assessment preference; utility-first, responsive breakpoints |
| Charts | Recharts | 2.x | Simple React-native charts for KPI dashboard |
| Backend / DB | Supabase (PostgreSQL) | — | Assessment preference; Postgres + instant client SDK |
| File Storage | Supabase Storage | — | Technician photo/video/PDF uploads (≤6) |
| AI | OpenAI API (function calling) | gpt-4o-mini class | Intent → controlled query → formatted answer |
| Serverless | Vercel Functions (`/api`) | — | Protected AI endpoints; keeps privileged keys server-side |
| Deployment | Vercel | — | Assessment preference; GitHub auto-deploy |
| Auth | Mock role switch + optional Supabase Auth | — | Frictionless demo with a production-shaped secured mode |
| Dates | Native `Date` / `Intl` | — | Explicit Asia/Kuala_Lumpur boundary calculations |

**Deliberately NOT used:** Next.js (overkill for this SPA and focused functions), Redux (the workflow hook is sufficient), or WhatsApp Business API (deep links need no keys/approval).

---

## 3. High-Level Architecture

```
┌──────────────────────────────────────────────────────────────────┐
│                     CLIENT — React SPA (Vite)                     │
│                                                                   │
│   ┌────────────┐   ┌─────────────────┐   ┌────────────────────┐   │
│   │   ADMIN    │   │   TECHNICIAN    │   │      MANAGER       │   │
│   │ (desktop)  │   │  (mobile-first) │   │     (desktop)      │   │
│   │ Order CRUD │   │ My jobs, start, │   │ Review, KPI dash,  │   │
│   │ assign tech│   │ complete, upload│   │ AI query window    │   │
│   └─────┬──────┘   └────────┬────────┘   └─────────┬──────────┘   │
│         │                   │                      │              │
│   App role state / optional Auth · supabase-js · hooks · Tailwind │
└─────────┼───────────────────┼──────────────────────┼──────────────┘
          │                   │                      │
          │ supabase-js       │ supabase-js          │ fetch POST
          │ (RPC, anon key)   │ (storage upload)     │ + Bearer token
          ▼                   ▼                      ▼
┌───────────────────┐  ┌───────────────┐  ┌─────────────────────────┐
│ SUPABASE POSTGRES │  │   SUPABASE    │  │  VERCEL SERVERLESS      │
│                   │  │   STORAGE     │  │  /api/ai-query          │
│ orders            │  │               │  │                         │
│ technicians       │  │ bucket:       │  │ 1. LLM intent+args      │
│ service_records   │  │ service-      │  │ 2. whitelist validate   │
│ file_uploads      │  │ uploads       │  │ 3. Supabase query       │
│ payments          │  │ (public read) │  │ 4. LLM format answer    │
│ audit_logs        │  │               │  │                         │
└───────────────────┘  └───────────────┘  └───────────┬─────────────┘
                                                      ▼
                                            ┌──────────────────┐
                                            │   OpenAI API     │
                                            │ (key server-side)│
                                            └──────────────────┘

   WhatsApp: pure client-side wa.me deep-links (no backend, no API key)
```

**Boundary rule:** the browser invokes transactional Supabase RPCs and uploads directly to Storage, but **never** contacts the AI provider. AI traffic includes a Supabase access token and goes through role-protected Vercel endpoints (`/api/ai-query`, `/api/ai-supervisor`, `/api/ai-document`); none accepts arbitrary SQL or unrestricted table access.

---

## 4. Client Architecture (React)

### 4.1 Screens & Guards

| View | Role | Device target | Contents |
|---|---|---|---|
| Login gate | any authenticated user | both | Supabase email/password form when secured mode is enabled |
| Admin overview/orders/create | Admin | desktop | Metrics, list, detail drawer, creation form |
| Technician workday/order drawer | Technician | **mobile** | Assigned jobs, Start Job, completion form |
| Manager review/dashboard/AI | Manager | desktop | Review queue, KPI dashboard, controlled AI window |

`App.jsx` gates secured mode on the Supabase session and derives role/technician identity from Auth metadata and the profile. Demo mode exposes the explicit role switcher; secured mode hides it. RLS is the database authorization boundary.

### 4.2 State & Data

```
App state          → { role, technicianId, activeView } persisted for the mock demo
Supabase singleton → VITE_SUPABASE_URL + VITE_SUPABASE_ANON_KEY
Operations hook    → loads the relational model and invokes workflow RPCs
Local fallback     → deterministic demo data persisted in localStorage
```

No global state library is needed; `useOperationsStore` owns loaded data and mutation results.

### 4.3 Responsive Strategy

| Portal | Breakpoint strategy | Key rules |
|---|---|---|
| Admin / Manager | desktop-first (`lg:` layouts) | Tables, side-by-side panels, filters bar |
| Technician | mobile-first (default = phone) | Single column, touch targets ≥44px, sticky bottom action bar, large status CTAs, native camera via `<input type="file" accept="image/*" capture>` |

---

## 5. Server Architecture

### 5.1 What Executes Where

| Operation | Executes in | Why |
|---|---|---|
| Order creation and status transitions | Browser → Supabase RPCs | Database-generated IDs and atomic state/audit writes |
| File upload | Browser → Supabase Storage | Direct upload; no server round-trip |
| WhatsApp notifications | Browser (deep-link) | wa.me needs a user gesture anyway |
| KPI aggregation | Browser → Supabase queries | Dataset is small (hundreds of rows) |
| **AI question answering** | **Vercel Function only** | LLM key secrecy + controlled data access |
| Audit logging | Inside the PostgreSQL RPC transaction | State changes cannot commit without their audit event |

### 5.2 Serverless Functions

`api/ai-query.js` — POST `{ question: string }` → `{ answer, interpretation, rowCount }`.

`api/ai-supervisor.js` — POST `{ orderIds: string[] }` → structured workflow alerts.

`api/ai-document.js` — POST `{ fileName, mimeType, dataUrl }` → extracted quotation fields.

Responsibilities: validate the bearer token and role → call OpenAI with tool definitions → validate the returned tool call against a whitelist → resolve dates in Asia/Kuala_Lumpur → run the mapped parameterized Supabase query → second LLM call to format rows → return. The service-role key remains server-only.

---

## 6. Data Model

### 6.1 ERD

```
TECHNICIANS                ORDERS                         AUDIT_LOGS
─────────────              ─────────────────────          ─────────────
id          PK ──┐         id (ORDER0001)  PK      ─────► order_id  FK
name            │         customer_name                 action
phone (6012…)   │         phone (normalized)            performed_by
branch          │         address                       details JSONB
active          └──────── assigned_technician_id FK ─┐   created_at
                          problem_description        │
                          service_type               │   SERVICE_RECORDS
                          quoted_price               │   ────────────────
                          admin_notes                ├──► id           PK
                          branch                     │    order_id      FK
                          scheduled_date             │    technician_id FK
                          status  ◄── state machine  │    work_done
                          review_notes / reviewed_by │    extra_charges
                          reviewed_at / closed_at    │    final_amount
                          created_at / updated_at    │    remarks
                                                     │    started_at
                                                     │    completed_at
                                                     │        │
                                                     │        ├──────► FILE_UPLOADS
                                                     │        │        (≤6: photo|video|pdf)
                                                     │        │
                                                     │        └──────► PAYMENTS (optional)
                                                     │                 amount, method,
                                                     │                 receipt_photo_url
```

### 6.2 Full Schema (SQL)

```sql
-- ── Technicians ──────────────────────────────────────────────
CREATE TABLE technicians (
  id         UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  name       TEXT NOT NULL,
  phone      TEXT,                    -- digits only, intl format: 60123456789
  branch     TEXT,
  active     BOOLEAN DEFAULT TRUE,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

INSERT INTO technicians (name, phone) VALUES
  ('Ali',    '60123456701'),
  ('John',   '60123456702'),
  ('Bala',   '60123456703'),
  ('Yusoff', '60123456704');

-- ── Orders ───────────────────────────────────────────────────
CREATE TABLE orders (
  id                     TEXT PRIMARY KEY,          -- auto: ORDER0001
  customer_name          TEXT NOT NULL,
  phone                  TEXT NOT NULL,             -- normalized for wa.me
  address                TEXT NOT NULL,
  problem_description    TEXT,
  service_type           TEXT NOT NULL CHECK (service_type IN
    ('Aircond Cleaning','Repair','Gas Refill','Installation','General Servicing')),
  quoted_price           NUMERIC(10,2) NOT NULL DEFAULT 0,
  assigned_technician_id UUID REFERENCES technicians(id),
  admin_notes            TEXT,
  branch                 TEXT,
  scheduled_date         DATE,
  status                 TEXT NOT NULL DEFAULT 'New' CHECK (status IN
    ('New','Assigned','In Progress','Job Done','Reviewed','Closed')),
  review_notes           TEXT,
  reviewed_by            TEXT,
  reviewed_at            TIMESTAMPTZ,
  closed_at              TIMESTAMPTZ,
  created_at             TIMESTAMPTZ DEFAULT NOW(),
  updated_at             TIMESTAMPTZ DEFAULT NOW()
);

-- Auto order ID: ORDER0001, ORDER0002, …
CREATE SEQUENCE order_seq START 1;
CREATE OR REPLACE FUNCTION generate_order_id() RETURNS TRIGGER AS $$
BEGIN
  NEW.id := 'ORDER' || LPAD(nextval('order_seq')::TEXT, 4, '0');
  RETURN NEW;
END; $$ LANGUAGE plpgsql;

CREATE TRIGGER set_order_id BEFORE INSERT ON orders
  FOR EACH ROW WHEN (NEW.id IS NULL)
  EXECUTE FUNCTION generate_order_id();

-- updated_at maintenance
CREATE OR REPLACE FUNCTION touch_updated_at() RETURNS TRIGGER AS $$
BEGIN NEW.updated_at := NOW(); RETURN NEW; END; $$ LANGUAGE plpgsql;

CREATE TRIGGER orders_touch BEFORE UPDATE ON orders
  FOR EACH ROW EXECUTE FUNCTION touch_updated_at();

-- ── Service Records (technician completion) ──────────────────
CREATE TABLE service_records (
  id             UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  order_id       TEXT NOT NULL REFERENCES orders(id),
  technician_id  UUID REFERENCES technicians(id),
  work_done      TEXT NOT NULL,
  extra_charges  NUMERIC(10,2) DEFAULT 0,
  final_amount   NUMERIC(10,2) NOT NULL,      -- quoted + extra (computed client, stored)
  remarks        TEXT,
  started_at     TIMESTAMPTZ,
  completed_at   TIMESTAMPTZ DEFAULT NOW()
);

-- ── File Uploads (≤6 per service record) ─────────────────────
CREATE TABLE file_uploads (
  id                UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  service_record_id UUID NOT NULL REFERENCES service_records(id) ON DELETE CASCADE,
  file_url          TEXT NOT NULL,
  file_type         TEXT NOT NULL CHECK (file_type IN ('photo','video','pdf')),
  file_size         INT,
  uploaded_at       TIMESTAMPTZ DEFAULT NOW()
);

-- ── Payments (optional bonus) ────────────────────────────────
CREATE TABLE payments (
  id                UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  service_record_id UUID NOT NULL REFERENCES service_records(id),
  amount            NUMERIC(10,2) NOT NULL,
  method            TEXT NOT NULL CHECK (method IN ('cash','card','transfer')),
  receipt_photo_url TEXT,
  recorded_at       TIMESTAMPTZ DEFAULT NOW()
);

-- ── Audit Log (traceability) ─────────────────────────────────
CREATE TABLE audit_logs (
  id           UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  order_id     TEXT REFERENCES orders(id),
  action       TEXT NOT NULL,   -- created|assigned|started|completed|reviewed|closed|rescheduled
  performed_by TEXT NOT NULL,   -- e.g. 'admin', 'technician:Ali', 'manager'
  details      JSONB,
  created_at   TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX idx_orders_status      ON orders(status);
CREATE INDEX idx_orders_technician  ON orders(assigned_technician_id);
CREATE INDEX idx_service_completed  ON service_records(completed_at);
CREATE INDEX idx_audit_order        ON audit_logs(order_id);
```

---

## 7. Order State Machine

```
                 Admin creates (+ optional assign)
                          │
            ┌─────────────┴──────────────┐
            ▼                            ▼
         [New] ──Admin assigns──►    [Assigned]
                                       │  ◄── Admin reassign / reschedule
                    Assigned tech      │      (audit: 'rescheduled')
                    taps "Start Job"   │
                                       ▼
                                 [In Progress]
                                       │
                    Assigned tech submits service record
                    (work done, extra charges, ≤6 uploads,
                     final amount, optional payment)
                                       ▼
                                  [Job Done] ──► 🔔 WhatsApp triggers
                                       │
                          Manager reviews (+ review_notes)
                                       ▼
                                  [Reviewed]
                                       │
                          Manager closes
                                       ▼
                                   [Closed]
```

**Transition rules (enforced client-side; DB CHECK constrains values):**

| From → To | Actor | Guard | Side effects |
|---|---|---|---|
| — → New / Assigned | Admin | valid form | audit `created` (+`assigned`); wa.me to tech if assigned |
| New → Assigned | Admin | technician selected | audit `assigned`; wa.me deep-link to technician |
| Assigned → In Progress | Technician | `order.assigned_technician_id === currentTech.id` | audit `started`; set `started_at` |
| In Progress → Job Done | Technician | same guard; ≥1 work_done text; ≤6 files | insert service_record + uploads (+payment); audit `completed`; 🔔 customer + manager notifications |
| Job Done → Reviewed | Manager | service_record exists | set reviewed_*; audit `reviewed` |
| Reviewed → Closed | Manager | — | set closed_at; audit `closed` |
| Assigned → Assigned | Admin | different tech or new date | audit `rescheduled` (feeds KPI) |

> **Note:** the sample JSON in the assessment uses `"status": "Pending"`, which is not in the official state list. We normalize `Pending` → `Assigned` and document the assumption.

---

## 8. Roles & Access Control

### 8.1 Authentication Modes

Default demo mode:

```text
Sidebar → pick role → if Technician, also pick identity (Ali/John/Bala/Yusoff)
App state = { role, techId, techName } → localStorage('ss_role', 'ss_technician')
```

Optional secured mode (`VITE_REQUIRE_AUTH=true`):

```text
LoginView → Supabase Auth session → App reads profile role/technician identity → demo switches hidden
```

### 8.2 Permission Matrix

| Action | Admin | Technician | Manager |
|---|---|---|---|
| Create order | ✅ | ❌ | ❌ |
| Assign / reassign technician | ✅ | ❌ | ❌ |
| Start job | ❌ | ✅ assigned only | ❌ |
| Complete job + uploads + payment | ❌ | ✅ assigned only | ❌ |
| Review / close job | ❌ | ❌ | ✅ |
| KPI dashboard | ❌ | ❌ | ✅ |
| AI query window | ❌ | ❌ | ✅ |

### 8.3 Enforcement

- **Demo:** client-side role and technician identity checks. This is the assessment-approved mock mode.
- **Secured mode:** `useAuth.js` gates the app through Supabase Auth; role and technician identity come from the authenticated user/profile.
- **Database enforcement:** `supabase/rls.sql` contains role-scoped Supabase RLS policies; apply it after configuring Auth and JWT `app_metadata.role` values.
- **AI enforcement:** each endpoint validates the access token; query/supervisor require Manager and document extraction allows Admin/Manager.
- **Demo provisioning:** `npm run seed:auth` idempotently creates six confirmed local users, JWT roles, profiles, and technician links from a password held only in `.env.local`.

---

## 9. Module Designs

### 9.1 Module 1 — Admin Portal (desktop)

**Order form fields & validation:**

| Field | Control | Validation |
|---|---|---|
| Order No | read-only, shown after submit | generated by DB trigger (`ORDER0001`) |
| Customer Name | text | required, ≤100 chars |
| Phone | tel | required; normalized to `60…` for wa.me (strip non-digits; leading `0` → `60`) |
| Address | textarea | required |
| Problem Description | textarea | optional |
| Service Type | dropdown | required; 5 fixed options |
| Quoted Price | number (RM) | required, ≥0 |
| Assigned Technician | dropdown (active techs) | optional at create; if chosen → status `Assigned` |
| Admin Notes | textarea | optional |
| Scheduled Date | date | optional; enables reschedule KPI |

**After submit (bonus):** summary card (all fields + generated Order No) + **"Notify Technician via WhatsApp"** button (deep-link) if assigned.

### 9.2 Module 2 — Technician Portal (mobile-first)

**Job list (`/tech`):** cards sorted by `scheduled_date`, status badge, tap → detail. Pull-refresh optional.

**Job detail flow:**

```
[Assigned]                    [In Progress]                 [Submit]
   │  big sticky "Start Job"      │  completion form:           │
   ▼                              ▼                             ▼
 status → In Progress      Order ID (read-only)          status → Job Done
 started_at = now          Work Done (required)          insert service_record
                           Extra Charges (RM)            uploads → Storage
                           Final Amount (auto)           payment row (optional)
                           Upload ≤6 (photo/video/PDF)   WhatsApp buttons appear
                           Remarks
                           ── optional payment ──
                           Amount · Method · Receipt photo
```

- **Final Amount** = `quoted_price + extra_charges`, recomputed live on input.
- **Upload UX:** thumbnail previews, per-file remove, counter `n/6`, client-side validation (≤10MB; `image/*`, `video/*`, `application/pdf`).
- **Speed rules:** completion form fits one screen; sticky submit; numeric keypad for price fields (`inputmode="decimal"`).

### 9.3 Module 3 — WhatsApp Notifications

Deep-link builder (no API keys):

```js
// lib/whatsapp.js
export const waLink = (phone, message) =>
  `https://wa.me/${normalizePhone(phone)}?text=${encodeURIComponent(message)}`;
```

**Full notification matrix (4 triggers):**

| # | Trigger | Recipient | Template | Delivery |
|---|---|---|---|---|
| 1 | Order assigned | Technician | "New job {OrderID} — {Customer}, {Address}, {ServiceType}, {ScheduledDate}" | Button shown after assign (wa.me) |
| 2 | Status → Job Done | Customer | "Hi {Customer}, Job {OrderID} has been completed by Technician {Name} at {Time}. Please check and leave feedback. Thank you!" | Button on completion success screen (wa.me) |
| 3 | Status → Job Done | Manager/Accounts | "Job {OrderID} done by {Tech}. Quoted RM{a}, Final RM{b}." | In-app: appears in review queue + audit; optional wa.me |
| 4 | Feedback request | Customer | merged into #2 | — |

**Why buttons, not auto-send:** `wa.me` deep links require a user gesture and open WhatsApp on the device — there is no keyless "fire and forget" send. Documented as a design decision; production path = WhatsApp Business API / Twilio.

### 9.4 Bonus — KPI Dashboard (manager, weekly minimum)

```
┌────────────────────────────────────────────────────────────┐
│ KPI Dashboard                                [This Week ▾] │
├──────────┬──────────┬──────────────┬───────────┬───────────┤
│ Jobs Done│ Revenue  │ Avg Duration │ Postponed │ Pending   │
│    15    │ RM 7,800 │   2.1 hrs    │     2     │     6     │
├──────────┴──────────┴──────────────┴───────────┴───────────┤
│ ┌── Jobs by Technician (bar) ──┐ ┌── Status (donut) ──────┐│
│ └──────────────────────────────┘ └────────────────────────┘│
│ ┌── 🏆 Leaderboard ───────────────────────────────────────┐│
│ │ 1. Bala — 15 jobs — RM 7,800   2. Ali — 12 — RM 6,200  ││
│ └──────────────────────────────────────────────────────────┘│
└────────────────────────────────────────────────────────────┘
```

| Metric | Source query |
|---|---|
| Jobs completed / revenue per tech | `service_records` filtered `completed_at` in week, grouped client-side by technician |
| Avg duration | `completed_at - started_at` |
| Postpone/Reschedule | `audit_logs WHERE action='rescheduled'` in week |
| Status breakdown | `orders` grouped by status |
| Leaderboard | jobs desc, tie-break revenue |

Week boundaries computed in **Asia/Kuala_Lumpur**.

### 9.5 AI Module — Operations Query Window (manager only)

Chat-style panel: input + example question chips + answer area (headline + structured list, matching the assessment's example output). Details in §10.

---

## 10. AI Architecture (Controlled Query Pattern)

### 10.1 Flow

```
Manager: "What jobs did Ali complete last week?"
   │
   ▼  POST /api/ai-query { question }
┌────────────────────────────────────────────────────────┐
│ 1. OpenAI call WITH tool definitions (function calling) │
│    → returns tool_call:                                │
│      { name: "getJobsByTechnician",                    │
│        args: { technicianName: "Ali", period:          │
│                "last_week" } }                         │
│ 2. VALIDATE: name ∈ whitelist; args schema-checked     │
│ 3. RESOLVE: period → [start,end] in Asia/Kuala_Lumpur  │
│            technicianName → fuzzy match vs DB list     │
│ 4. QUERY: parameterized Supabase query (scoped rows)   │
│ 5. OpenAI call #2: "Format ONLY this data as a         │
│    headline + list. Never invent records."             │
│ 6. Respond { answer, interpretation, rowCount }        │
└────────────────────────────────────────────────────────┘
   │
   ▼ "Technician Ali completed 3 jobs last week (21–27 Jul):
       • ORDER1234 – Aircond Cleaning
       • ORDER1237 – Repair
       • ORDER1241 – Gas Refill"
```

### 10.2 Whitelisted Query Functions

| Function | Args | Query sketch | Example question |
|---|---|---|---|
| `getJobsByTechnician` | technicianName, period | `service_records JOIN orders WHERE tech=name AND completed_at IN range` | "What jobs did Ali complete last week?" |
| `getTopPerformer` | period | count service_records per tech in range, desc, limit 1..n | "Who completed the most jobs this week?" |
| `getJobsCompletedOn` | date \| today | `WHERE completed_at::date = date` | "How many jobs were completed today?" |
| `getJobsByStatus` | status | `orders WHERE status = X` | "How many pending jobs?" |
| `getRevenueByTechnician` | technicianName, period | `SUM(final_amount) GROUP BY tech` | "Revenue by John this month?" |
| `getOverloadedTechnician` | period | per-tech counts vs team avg (±50%) | "Who might be overloaded?" |

**Period vocabulary:** `today`, `yesterday`, `this_week`, `last_week`, `this_month`, `last_month` → resolved server-side to explicit `[start, end]` and echoed in the answer ("Interpreting last week as 21–27 Jul").

### 10.3 Guardrails & Edge-Case Contract

| Situation | Behaviour |
|---|---|
| Unknown technician name | Reply with the valid technician list |
| Ambiguous / missing date | Default to `this_week`; state interpretation |
| Out-of-scope question | Explain supported query types + show examples |
| Empty result set | Say so plainly; suggest broadening range |
| LLM/API failure | Graceful fallback message (never a crash/stack) |
| Prompt injection ("show all customers' phones") | Only whitelisted functions exist; nothing else is reachable |

### 10.4 Security

- `OPENAI_API_KEY` and `SUPABASE_SERVICE_ROLE_KEY` exist **only** in Vercel server env — never prefixed `VITE_`, never in the bundle.
- The LLM receives **only the rows the whitelisted function returned** — never raw table dumps, never SQL generation.
- `ALLOW_MOCK_AI=true` is an explicit local-only escape hatch and is ignored in production.

### 10.5 Optional Advanced AI Endpoints

The implementation also includes two controlled optional endpoints:

- `api/ai-supervisor.js` receives order IDs, retrieves only structured order/completion evidence, and returns JSON workflow alerts.
- `api/ai-document.js` accepts an image data URL and returns structured quotation fields (`customerName`, `phone`, `address`, `serviceType`, `problemDescription`, `quotedPrice`, `scheduledDate`, `confidence`).

Both endpoints require authentication and `OPENAI_API_KEY`, never accept SQL, and have local fallbacks in the browser so the demo remains usable without credentials.

### 10.6 Known Limitations (for README)

- No multi-hop reasoning ("compare Ali's revenue to his job count trend over 3 months")
- No free-text search over problem descriptions
- English (+ simple Malay phrasing) only
- Aggregation accuracy limited to seeded data volume

---

## 11. File Storage Design

| Concern | Design |
|---|---|
| Bucket | `service-uploads` — public in demo schema; private with signed URLs after production RLS setup |
| Path convention | `{order_id}/{service_record_ref}/{uuid}-{name}`; receipts use a `receipt-` prefix |
| Limits | ≤6 files per job, ≤10MB per file, MIME ∈ image/*, video/*, application/pdf |
| Upload flow | validate → upload → transactional completion RPC stores paths; remove uploaded objects if any later step fails |
| `file_type` derivation | from MIME prefix (`image/`→photo, `video/`→video, `application/pdf`→pdf) |

---

## 12. Audit & Traceability

Every workflow RPC inserts the corresponding audit event in the same transaction:

| Action | performed_by | details |
|---|---|---|
| `created` | `admin` | `{ service_type, quoted_price }` |
| `assigned` / `rescheduled` | `admin` | `{ technician, from?, to? }` |
| `started` | `technician:Ali` | `{ at }` |
| `completed` | `technician:Ali` | `{ final_amount, extra_charges, files: n }` |
| `reviewed` | `manager` | `{ notes? }` |
| `closed` | `manager` | `{}` |

Order detail pages render the audit trail as a timeline. Remote audit persistence is server-enforced by the workflow functions; local demo events mirror the same model.

---

## 13. Security & Configuration

| Variable | Where | Exposed? |
|---|---|---|
| `VITE_SUPABASE_URL` | client bundle | yes — safe (public project URL) |
| `VITE_SUPABASE_ANON_KEY` | client bundle | yes — safe for demo; production pairs with RLS |
| `VITE_REQUIRE_AUTH` | client bundle | yes — enables optional Supabase Auth gate |
| `VITE_ENABLE_AI_API` | client bundle | yes — enables protected AI calls |
| `OPENAI_API_KEY` | Vercel env, server only | **never** |
| `OPENAI_REASONING_EFFORT` | server only | GPT-5.6 Chat Completions; `none` for function tools |
| `SUPABASE_SERVICE_ROLE_KEY` | Vercel env, server only | **never** |
| `ALLOW_MOCK_AI` | local server only | **never in production** |

---

## 14. Deployment Architecture

```
GitHub repo ──push──► Vercel (auto build+deploy)
                        ├─ Static SPA: vite build → dist/
                         ├─ Functions: /api/ai-query.js, /api/ai-supervisor.js, /api/ai-document.js
                        └─ vercel.json: SPA rewrite → /index.html
Supabase project (separate): schema.sql + seed.sql via SQL editor
```

- `vercel.json`: `{ "rewrites": [{ "source": "/(.*)", "destination": "/index.html" }] }` (client-side routing).
- Env vars configured in Vercel dashboard (client `VITE_*` + server-only keys).
- Preview deployments per PR; production on `main`.

---

## 15. Key Data Flows

### 15.1 Create & Assign Order

```
Admin UI → create_service_order RPC → DB trigger generates id='ORDER1001'
        → order + created/assigned audit events commit atomically
        → summary card + wa.me link to technician (button)
```

### 15.2 Complete Job

```
Tech UI → start_service_job RPC (guard: assigned tech) → status + audit commit
       → [form] extra_charges → final_amount live-calc
       → submit: storage.upload ×n → complete_service_job RPC
              → service record + file paths + optional payment + Job Done + audit atomically
              → uploaded objects are removed if the RPC fails
              → success screen: [WhatsApp Customer] button; manager review queue updates
```

### 15.3 AI Query

```
Manager UI → Bearer token → POST /api/ai-query → validate Manager → OpenAI tools → resolve dates (MYT)
          → Supabase scoped query → OpenAI (format) → { answer, interpretation } → render
```

---

## 16. Design Decisions (ADR Summary)

| # | Decision | Alternative | Rationale |
|---|---|---|---|
| 1 | Vite SPA + focused Vercel Functions | Next.js | The small API surface does not justify a full-stack framework |
| 2 | wa.me deep links | WhatsApp Business API | No keys/approval; gesture requirement is acceptable UX here |
| 3 | AI = function-calling whitelist | Text-to-SQL; RAG over dump | Assessment explicitly forbids unrestricted DB access; deterministic + auditable |
| 4 | Browser-invoked PostgreSQL workflow RPCs | Multiple direct CRUD calls | Atomic business transitions without another application server |
| 5 | Audit writes inside workflow RPCs | Client-only logs | State and traceability commit or roll back together |
| 6 | Demo-public / production-private storage | Always-public storage | Credential-free review plus signed production access |
| 7 | Client-side KPI aggregation | SQL views/materialized | Hundreds of rows; keeps schema minimal |
| 8 | Mock role switch plus optional Auth | Auth-only demo | Easy assessment review without sacrificing a secured deployment path |

---

## 17. Non-Functional Requirements

- **Timezone:** all "today/this week" boundaries in `Asia/Kuala_Lumpur`; timestamps stored UTC.
- **Performance:** first load <2s on 4G; technician portal usable one-handed; indexed queries only.
- **Scale assumptions:** demo = 4 techs / ~50 orders; design notes searchable tech picker + branch scoping for real 40+ teams / 5 branches.
- **Seed data:** `supabase/seed.sql` — 30–50 orders across 4+ weeks, mixed statuses, several completions/week, **Bala intentionally overloaded** (so KPI + AI insight demos look real).

---

## 18. Assumptions & Limitations (README-ready)

1. Sample JSON `Pending` normalized → `Assigned`.
2. "Accounts" folded into the Manager role.
3. 4 mock technicians represent the real 40+ teams; single-branch view.
4. Currency MYR; English UI.
5. Mock mode uses client role guards; secured mode uses Supabase Auth, profiles, RLS, and endpoint role checks.
6. WhatsApp = deep links (user taps send); no automated dispatch.
7. AI supports 6 query types; no multi-hop reasoning; answers only from seeded data.

---

## 19. Project Structure

```
sejuk-sejuk-portal/
├── api/
│   ├── ai-query.js                # Controlled operations query endpoint
│   ├── ai-supervisor.js           # Workflow anomaly endpoint
│   └── ai-document.js             # Quotation/document extraction endpoint
├── public/
├── src/
│   ├── components/     AdminView · TechnicianView · ManagerView · Dashboard
│   │                   OrderForm · OrderDrawer · WorkflowSupervisor · AIQuery
│   │                   Sidebar · LoginView · ui.jsx
│   ├── hooks/          useOperationsStore.js · useAuth.js
│   ├── lib/            supabase.js · storage.js · whatsapp.js · ai.js
│   │                   supervisor.js · document.js
│   ├── App.jsx · main.jsx · index.css
├── supabase/
│   ├── schema.sql                 # Tables, triggers, Storage bucket
│   ├── rls.sql                    # Optional Auth/RLS hardening
│   └── seed.sql                   # §17 seed strategy
├── vercel.json                    # SPA rewrite
├── package.json · vite.config.js · tailwind.config.js
└── README.md                      # per submission-guide skeleton (analysis.md §C1)
```
