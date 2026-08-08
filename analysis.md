# 📋 Analysis: Programmer Assessment – Sejuk Sejuk Service

## 🎯 What They're Really Testing

This is a **full-stack developer assessment** for an air-conditioner service company's internal operations system. But more importantly, they're evaluating:

| Skill Area | What They Want to See |
|---|---|
| **Systems Thinking** | Can you design a coherent workflow, not just isolated pages? |
| **Data Modelling** | Proper entity relationships (Orders, Technicians, Jobs, Reviews) |
| **UI/UX Pragmatism** | Clean, practical interfaces — not flashy, but functional |
| **AI Integration** | Practical use of LLMs with structured data (not just a chatbot wrapper) |
| **Communication** | Can you explain *why* you made your decisions? |

> **IMPORTANT:**V
> They explicitly say: *"We care more about how you think and design the system than the number of modules completed."* Quality > Quantity.

---
<!--  -->
## 🧩 Module Breakdown & Priority Matrix
AI Operational Insight√
| Module | Difficulty | Impact | Recommendation |
|---|---|---|---|
| **Module 1** — Admin Order Submission | ⭐⭐ Medium | 🔥 High | **Must do** — Foundation of everything |
| **Module 2** — Technician Portal | ⭐⭐⭐ Medium-High | 🔥 High | **Must do** — Shows mobile-first thinking + file uploads |
| **Module 3** — WhatsApp Notification | ⭐ Easy | 🟡 Medium | **Quick win** — Simple deep-link, shows trigger logic |
| **Bonus** — KPI Dashboard | ⭐⭐ Medium | 🟡 Medium | **Nice to have** — Shows data aggregation skills |
| **AI Module** — Operations Query | ⭐⭐⭐ High | 🔥🔥 Very High | **Must do** — This is the differentiator |
| **Advanced AI** — Supervisor/Doc/Insight | ⭐⭐⭐⭐ Very High | 🟢 Bonus | **Cherry on top** — Only if time permits |

### Recommended Strategy: Do Modules 1 + 2 + AI Module + Dashboard

This covers the full workflow loop and demonstrates AI integration — the two things they care about most.

---

## 🏗️ System Architecture Overview

### Core Entities & Relationships

```
┌──────────────┐        ┌──────────────┐        ┌──────────────────┐
│   CUSTOMER   │        │  TECHNICIAN  │        │    AUDIT_LOG     │
│──────────────│        │──────────────│        │──────────────────│
│ name         │        │ id       PK  │        │ id           PK  │
│ phone        │        │ name         │        │ order_id     FK  │
│ address      │        │ phone        │        │ action           │
│              │        │ branch       │        │ performed_by     │
└──────┬───────┘        └──────┬───────┘        │ timestamp        │
       │ belongs to            │ assigned to    └──────────────────┘
       │                       │                         ▲
       ▼                       ▼                         │ tracked by
┌──────────────────────────────────────────────┐         │
│                    ORDER                      │─────────┘
│──────────────────────────────────────────────│
│ order_id          PK   (Auto-generated)      │
│ customer_name                                │
│ phone                                        │
│ address                                      │
│ problem_description                          │
│ service_type                                 │
│ quoted_price                                 │
│ assigned_technician   FK                     │
│ admin_notes                                  │
│ status   (New|Assigned|InProgress|JobDone|   │
│           Reviewed|Closed)                   │
│ created_at                                   │
└──────────────────┬───────────────────────────┘
                   │ completed by
                   ▼
┌──────────────────────────────────────────────┐
│              SERVICE_RECORD                   │
│──────────────────────────────────────────────│
│ id                PK                         │
│ order_id          FK                         │
│ work_done                                    │
│ extra_charges                                │
│ final_amount      (quoted + extra)           │
│ remarks                                      │
│ technician_name                              │
│ completed_at                                 │
└──────────┬───────────────────┬───────────────┘
           │ has attachments   │ optional payment
           ▼                   ▼
┌──────────────────┐  ┌──────────────────┐
│   FILE_UPLOAD    │  │     PAYMENT      │
│──────────────────│  │──────────────────│
│ id           PK  │  │ id           PK  │
│ service_id   FK  │  │ service_id   FK  │
│ file_url         │  │ amount           │
│ file_type        │  │ method           │
│ (photo|video|pdf)│  │ (cash|card|      │
│                  │  │  transfer)       │
└──────────────────┘  │ receipt_photo_url│
                      └──────────────────┘
```

### Order State Machine

```
                    ┌─────────────────────────────────────────────┐
                    │           ORDER STATUS FLOW                 │
                    │                                             │
                    │   [New] ──Admin assigns──► [Assigned]       │
                    │                               │             │
                    │                     Tech starts work        │
                    │                               │             │
                    │                               ▼             │
                    │                          [In Progress]      │
                    │                               │             │
                    │                    Tech completes & uploads  │
                    │                               │             │
                    │                               ▼             │
                    │                          [Job Done]         │
                    │                               │             │
                    │                      Manager reviews        │
                    │                               │             │
                    │                               ▼             │
                    │                          [Reviewed]         │
                    │                               │             │
                    │                        Final closure        │
                    │                               │             │
                    │                               ▼             │
                    │                           [Closed]          │
                    └─────────────────────────────────────────────┘
```

---

## 🔧 Recommended Tech Stack

Based on the assessment's **preferred stack**:

| Layer | Tool | Rationale |
|---|---|---|
| **Frontend** | React (Vite) | Fast setup, their preference |
| **Styling** | Tailwind CSS | Their explicit preference |
| **Backend/DB** | Supabase | PostgreSQL + realtime + auth + storage in one |
| **File Storage** | Supabase Storage | For technician photo/video/PDF uploads (≤6 files) |
| **AI** | OpenAI API (GPT-4) or Gemini | For the operations query module |
| **Deployment** | Vercel | Their preference, seamless with React |
| **Auth** | Simple role selector (mock) | They said real auth is not required |

---

## 🤖 AI Module — Deep Dive

This is where you can **stand out**. The assessment specifically states:

> *"AI should answer questions based on system data retrieved through **controlled queries**"*
> *"It should **not rely on unrestricted access** to the entire database"*

### Recommended Architecture

```
User Question
     │
     ▼
┌─────────────────────────┐
│  AI Interprets Intent   │  ← LLM with function-calling / tool-use
│  (OpenAI / Gemini)      │
└───────────┬─────────────┘
            │
            ▼
┌─────────────────────────┐
│  Maps to Predefined     │  ← Structured query functions
│  Query Functions        │     e.g. getJobsByTechnician(name, dateRange)
│                         │         getTopPerformers(period)
│                         │         getJobsCompletedToday()
└───────────┬─────────────┘
            │
            ▼
┌─────────────────────────┐
│  Supabase Query         │  ← Scoped, controlled data retrieval
│  (Scoped Data Only)     │     NOT full database access
└───────────┬─────────────┘
            │
            ▼
┌─────────────────────────┐
│  AI Formats Response    │  ← Human-readable, structured answer
│  for Display            │
└─────────────────────────┘
```

### Predefined Query Functions to Implement

| Function | Purpose | Example Question |
|---|---|---|
| `getJobsByTechnician(name, dateRange)` | List jobs for a specific tech | "What jobs did Ali complete last week?" |
| `getTopPerformers(period)` | Rank technicians by job count | "Who completed the most jobs this week?" |
| `getJobsCompletedByDate(date)` | Count/list jobs on a date | "How many jobs were completed today?" |
| `getJobsByStatus(status)` | Filter orders by status | "How many pending jobs are there?" |
| `getRevenueByTechnician(name, period)` | Revenue breakdown | "How much revenue did John generate?" |
| `getOverdueJobs()` | Jobs that took too long | "Are there any overdue jobs?" |

### Why This Approach Wins

1. **Security** — No unrestricted DB access (they explicitly want this)
2. **Reliability** — Structured queries return consistent results
3. **Auditability** — Every AI query maps to a known function
4. **Scalability** — Easy to add new query types

> **TIP:**
> This "controlled query" approach is much more impressive than dumping all data into a prompt. It shows you understand production AI architecture and data governance.

---

## 📱 Module 2 — Critical Design Notes

The technician portal has **specific requirements** that are easy to miss:

### Must Be Mobile-First

Technicians use **phones in the field**. This means:
- Large touch targets (min 44px)
- Single-column layout
- Minimal scrolling to complete a job
- Camera access for photo uploads
- Works on slow connections

### File Upload Requirements

- Upload up to **6 files** (photos, video, or PDF)
- Show preview thumbnails
- Store in Supabase Storage
- Link to the service record

### Auto-Calculated Final Amount

```
Final Amount = Quoted Price + Extra Charges
```

This should update in **real-time** as the technician enters extra charges.

### Optional Payment Recording

| Field | Type |
|---|---|
| Payment Amount | Decimal |
| Payment Method | Cash / Card / Transfer |
| Receipt Photo | File upload |

---

## 📣 Module 3 — WhatsApp Integration (Quick Win)

This is the **easiest module** to implement. It doesn't require a WhatsApp Business API — a **deep-link URL** is sufficient:

```
https://wa.me/{phone}?text={encoded_message}
```

### Trigger Logic

```
When order.status changes to "Job Done":
  1. Build message from template
  2. Generate WhatsApp deep-link URL
  3. Open link or display to user
```

### Message Template

```
Hi {Customer Name},
Job {Order ID} has been completed by Technician {Name} at {Time}.
Please check and leave feedback.
Thank you!
```

---

## 📊 KPI Dashboard — Suggested Metrics

| Metric | Visualization | Data Source |
|---|---|---|
| Jobs completed per technician | Bar chart | Count of SERVICE_RECORD per technician |
| Total revenue per technician | Bar chart | Sum of final_amount per technician |
| Average job completion time | Line chart | Diff between created_at and completed_at |
| Jobs by status | Pie/Donut chart | Count of ORDER grouped by status |
| Weekly performance trend | Line chart | Jobs per week over time |
| Postpone / Reschedule count | Card | Count of status changes |
| Top performer | Leaderboard card | Ranked technicians |

### Suggested Layout

```
┌───────────────────────────────────────────────────────┐
│  📊 KPI Dashboard                         [Weekly ▼]  │
├──────────────┬──────────────┬──────────────┬──────────┤
│  Total Jobs  │  Revenue     │  Avg Time    │  Pending │
│     47       │  RM 24,500   │  2.3 hrs     │    8     │
├──────────────┴──────────────┴──────────────┴──────────┤
│                                                       │
│  ┌─── Jobs by Technician ────┐  ┌── Status Breakdown ┐│
│  │  Ali    ████████ 12       │  │    ● Completed 60% ││
│  │  John   ██████ 10        │  │    ● In Progress 20%││
│  │  Bala   █████████████ 15 │  │    ● Pending 15%   ││
│  │  Yusoff ██████████ 10    │  │    ● Reviewed 5%   ││
│  └───────────────────────────┘  └────────────────────┘│
│                                                       │
│  ┌── 🏆 Leaderboard ─────────────────────────────────┐│
│  │  1. Bala   — 15 jobs — RM 7,800                   ││
│  │  2. Ali    — 12 jobs — RM 6,200                   ││
│  │  3. Yusoff — 10 jobs — RM 5,500                   ││
│  │  4. John   — 10 jobs — RM 5,000                   ││
│  └───────────────────────────────────────────────────┘│
└───────────────────────────────────────────────────────┘
```

---

## ⚠️ Common Pitfalls to Avoid

| Pitfall | Why It Matters |
|---|---|
| Building too many modules with poor quality | They explicitly prefer depth over breadth |
| Skipping the README / self-assessment | They want to see your thought process |
| Ignoring mobile-first for Module 2 | Technicians use phones in the field — this is a **core requirement** |
| Making AI access the entire DB | They specifically said **not** to do this |
| No audit trail / traceability | "Key actions should be traceable" is listed as a system rule |
| Over-engineering auth | Mock role switch is perfectly fine |
| Not deploying | They want a **live demo** (Vercel/Netlify/Firebase) |
| Forgetting auto-generated Order IDs | Explicitly mentioned in Module 1 |

---

## ✅ Scoring Checklist

### Tier 1 — Must Have
- [ ] Clean, working **Admin order form** with auto-generated IDs
- [ ] Proper **data model** in Supabase (tables, relationships)
- [ ] **Mobile-first** technician portal with file uploads
- [ ] **AI query window** with controlled data retrieval (function-calling approach)
- [ ] Proper **state management** (order status flow: New → Assigned → ... → Closed)
- [ ] Clear **README** with architecture decisions

### Tier 2 — Strong Differentiators
- [ ] **KPI Dashboard** with charts (even basic ones)
- [ ] **WhatsApp deep-link** trigger on job completion
- [ ] **Audit logging** for key actions (who did what, when)
- [ ] Responsive design across desktop (admin) and mobile (tech)
- [ ] Order summary after submission

### Tier 3 — Wow Factor
- [ ] AI Workflow Supervisor (flag anomalies like price mismatch, missing photos)
- [ ] AI Document Understanding (extract data from uploaded receipts/invoices)
- [ ] AI Operational Insight (predict overloaded technicians)
- [ ] Real-time updates via Supabase subscriptions
- [ ] Basic authentication implementation (beyond mock)

---

## 📂 Suggested Project Structure

```
sejuk-sejuk-portal/
├── public/
├── src/
│   ├── components/
│   │   ├── admin/
│   │   │   ├── OrderForm.jsx
│   │   │   ├── OrderList.jsx
│   │   │   └── OrderSummary.jsx
│   │   ├── technician/
│   │   │   ├── JobList.jsx
│   │   │   ├── ServiceForm.jsx
│   │   │   ├── FileUpload.jsx
│   │   │   └── PaymentForm.jsx
│   │   ├── manager/
│   │   │   ├── ReviewPanel.jsx
│   │   │   └── Dashboard.jsx
│   │   ├── ai/
│   │   │   ├── QueryWindow.jsx
│   │   │   └── ResponseDisplay.jsx
│   │   └── shared/
│   │       ├── RoleSelector.jsx
│   │       ├── StatusBadge.jsx
│   │       └── Navigation.jsx
│   ├── lib/
│   │   ├── supabase.js          # Supabase client
│   │   ├── ai.js                # AI query functions
│   │   └── whatsapp.js          # WhatsApp deep-link helper
│   ├── hooks/
│   │   ├── useOrders.js
│   │   ├── useTechnicians.js
│   │   └── useAIQuery.js
│   ├── utils/
│   │   ├── orderIdGenerator.js
│   │   └── formatters.js
│   ├── App.jsx
│   └── main.jsx
├── supabase/
│   └── schema.sql               # Database schema
├── api/                         # Serverless functions (Vercel)
│   └── ai-query.js              # AI endpoint
├── README.md
├── package.json
├── tailwind.config.js
└── vite.config.js
```

---

## 🗄️ Supabase Schema (SQL)

```sql
-- Technicians
CREATE TABLE technicians (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  name TEXT NOT NULL,
  phone TEXT,
  branch TEXT,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- Insert mock technicians
INSERT INTO technicians (name) VALUES
  ('Ali'), ('John'), ('Bala'), ('Yusoff');

-- Orders
CREATE TABLE orders (
  id TEXT PRIMARY KEY,                          -- Auto-generated e.g. ORDER0001
  customer_name TEXT NOT NULL,
  phone TEXT,
  address TEXT NOT NULL,
  problem_description TEXT,
  service_type TEXT NOT NULL,
  quoted_price DECIMAL(10,2),
  assigned_technician_id UUID REFERENCES technicians(id),
  admin_notes TEXT,
  status TEXT DEFAULT 'New'
    CHECK (status IN ('New','Assigned','In Progress','Job Done','Reviewed','Closed')),
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- Service Records (technician completion)
CREATE TABLE service_records (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  order_id TEXT REFERENCES orders(id) NOT NULL,
  work_done TEXT NOT NULL,
  extra_charges DECIMAL(10,2) DEFAULT 0,
  final_amount DECIMAL(10,2) NOT NULL,
  remarks TEXT,
  technician_name TEXT NOT NULL,
  completed_at TIMESTAMPTZ DEFAULT NOW()
);

-- File Uploads
CREATE TABLE file_uploads (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  service_record_id UUID REFERENCES service_records(id) NOT NULL,
  file_url TEXT NOT NULL,
  file_type TEXT CHECK (file_type IN ('photo','video','pdf')),
  uploaded_at TIMESTAMPTZ DEFAULT NOW()
);

-- Payments (optional)
CREATE TABLE payments (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  service_record_id UUID REFERENCES service_records(id) NOT NULL,
  amount DECIMAL(10,2) NOT NULL,
  method TEXT CHECK (method IN ('cash','card','transfer')),
  receipt_photo_url TEXT,
  recorded_at TIMESTAMPTZ DEFAULT NOW()
);

-- Audit Log
CREATE TABLE audit_logs (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  order_id TEXT REFERENCES orders(id),
  action TEXT NOT NULL,
  performed_by TEXT NOT NULL,
  details JSONB,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- Auto-generate order IDs
CREATE SEQUENCE order_seq START 1;

CREATE OR REPLACE FUNCTION generate_order_id()
RETURNS TRIGGER AS $$
BEGIN
  NEW.id := 'ORDER' || LPAD(nextval('order_seq')::TEXT, 4, '0');
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER set_order_id
  BEFORE INSERT ON orders
  FOR EACH ROW
  WHEN (NEW.id IS NULL)
  EXECUTE FUNCTION generate_order_id();
```

---

## ⏱️ Suggested Timeline (3–5 Days)

| Day | Focus | Deliverables |
|---|---|---|
| **Day 1** | Project setup + data model | Vite + React + Tailwind scaffold, Supabase project & schema, mock auth role selector |
| **Day 2** | Module 1 — Admin Portal | Order form, validation, auto-ID, write to DB, order list view |
| **Day 3** | Module 2 — Technician Portal | Mobile-first job list, service completion form, file uploads, status updates |
| **Day 4** | AI Module + WhatsApp | AI query functions, LLM integration, response formatting, WhatsApp deep-link trigger |
| **Day 5** | Dashboard + Polish + Deploy | KPI charts, leaderboard, README, deploy to Vercel, final testing |

---

## 💡 Key Takeaways

1. **Nail the data model** — everything flows from this. Get the Supabase schema right first.
2. **Build 2–3 modules well** rather than 5 modules poorly.
3. **Make the AI module impressive** — use function-calling for controlled queries, not raw DB dumps.
4. **Write a great README** — explain your thinking, tradeoffs, and what you'd improve.
5. **Deploy it live** — a working demo on Vercel shows professionalism.
6. **Mobile-first for technicians** — this is a real-world constraint they're testing for.
7. **Audit logging** — "key actions should be traceable" is a stated requirement.

---

# 🔍 Re-Analysis (2nd Pass): Gaps Found & Additions

Verdict: the first-pass analysis covers architecture, schema, AI pattern, and timeline well (~85%). But a careful re-read of the assessment reveals **details that were missed** — several of which are exactly the kind of thing reviewers notice.

## A. Missed Assessment Details

### A1. Notification Matrix — There Are 4 Triggers, Not 1

The first pass only covered Module 3 (notify customer on Job Done). The assessment actually defines four:

| # | Trigger | Recipient | Source | Method |
|---|---|---|---|---|
| 1 | Order created + technician assigned (status → Assigned) | **Technician** | Module 1 Bonus | `wa.me` deep-link to tech's phone |
| 2 | Status → Job Done | **Customer** | Module 3 | `wa.me` deep-link with feedback template |
| 3 | Status → Job Done | **Manager / Accounts** | Module 2 Bonus | In-app notification (optional wa.me) |
| 4 | Job completed | **Customer feedback request** | Module 2 Bonus | Same as #2 (merge them) |

### A2. "Pending" Status Discrepancy in Sample JSON

The Module 2 sample data uses `"status": "Pending"` — which is **not** in the official state machine (New → Assigned → In Progress → Job Done → Reviewed → Closed). Must normalize (likely `Pending` ≈ `Assigned`) and **document this as an explicit assumption in the README**. Reviewers included it deliberately or accidentally — either way, noticing it signals attention to detail.

### A3. Service Type Dropdown Values Never Defined

Module 1 requires a Service Type dropdown. Derive options from assessment text:
- Aircond Cleaning (sample data)
- Repair (AI example output)
- Gas Refill (AI example output)
- Installation (company overview)
- General Servicing (company overview)

Implement as a constant array or lookup table.

### A4. "Postpone / Reschedule" KPI Has No Data Model Support

The KPI dashboard explicitly lists *Postpone / Reschedule* as a metric — but the schema has no `scheduled_date` and no way to track reschedules. Schema additions required:

```sql
ALTER TABLE orders ADD COLUMN scheduled_date DATE;
ALTER TABLE orders ADD COLUMN branch TEXT;
ALTER TABLE orders ADD COLUMN review_notes TEXT;
ALTER TABLE orders ADD COLUMN reviewed_by TEXT;
ALTER TABLE orders ADD COLUMN reviewed_at TIMESTAMPTZ;
ALTER TABLE orders ADD COLUMN closed_at TIMESTAMPTZ;
```

Reschedule events can be counted from `audit_logs` (action = 'rescheduled') or by comparing `scheduled_date` changes.

### A5. "In Progress" Transition Has No UI Action

The state machine includes **In Progress**, but the Module 2 analysis jumped straight to the completion form. The technician portal needs an explicit **"Start Job"** button (status Assigned → In Progress). This also makes the audit trail meaningful.

### A6. Role × Action Permission Matrix Missing

The assessment lists explicit rules ("Only Admin can assign", "Only assigned technician can complete", "Managers may review"). These deserve a documented matrix:

| Action | Admin | Technician | Manager |
|---|---|---|---|
| Create order | ✅ | ❌ | ❌ |
| Assign technician | ✅ | ❌ | ❌ |
| Start job (→ In Progress) | ❌ | ✅ assigned only | ❌ |
| Complete job (→ Job Done) | ❌ | ✅ assigned only | ❌ |
| Review (→ Reviewed) | ❌ | ❌ | ✅ |
| Close (→ Closed) | ❌ | ❌ | ✅ |
| AI Query Window | ❌ | ❌ | ✅ |

Enforcement for the demo: client-side role gating (mock auth). README must state that production would use **Supabase RLS policies** per role — first pass never mentioned RLS.

### A7. "Accounts" Is Referenced but Not a Defined Role

The workflow says "Manager / Accounts Review" and Module 2 bonus says notify "manager/accounts" — but the role list only has Admin, Technician, Manager. **Assumption to document:** fold Accounts into the Manager role.

### A8. Manager Review & Close Actions Undefined

What does "review" actually do? Define minimal spec: Manager views completed job (photos, amounts, payment), adds optional `review_notes`, sets status → Reviewed, then → Closed (final closure actor = Manager/Accounts).

### A9. Branch Dimension Under-Analyzed

5 branches, 40+ teams. At minimum: add `branch` to orders/technicians, document as assumption that demo uses a single-branch view, and note the technician dropdown would become a searchable select at real scale.

## B. Technical / Implementation Gaps

### B1. Timezone Handling

"Today", "this week", "last week" (AI queries + weekly KPI) are timezone-sensitive. Store `TIMESTAMPTZ` in UTC; compute boundaries in **Asia/Kuala_Lumpur (UTC+8)**. State this in the README.

### B2. Phone Number Format for `wa.me`

Deep links require international format without `+` (e.g., `60123456789`). Need a normalization util + form validation for Malaysian numbers.

### B3. File Upload Constraints Unspecified

Define: ≤6 files, ≤10MB each, accept `image/*`, `video/*`, `application/pdf`. Storage path convention: `service-uploads/{order_id}/{uuid}.{ext}`. Client-side validation + preview thumbnails.

### B4. AI API Key Security Rule

The OpenAI/Gemini key must live in a **Vercel serverless env var**, called only from `api/ai-query.js` — never shipped to the client. State this explicitly in the README (it's an architecture decision they ask about).

### B5. AI Edge-Case Handling Contract

The assessment's stated focus: *"how limitations are handled."* Specify behavior:

| Situation | Handling |
|---|---|
| Unknown technician name | Reply with list of valid technicians |
| Ambiguous date phrase | State interpretation: "Interpreting 'last week' as 21–27 Jul" |
| Out-of-scope question | Explain supported query types, show examples |
| Empty result | Say so plainly; suggest broadening the range |
| LLM/API failure | Graceful fallback message, never a crash |

Also define the response format contract: headline sentence + structured list (mirroring the assessment's example output).

## C. Process / Submission Gaps

### C1. README Skeleton (Submission Guide Maps 1:1)

1. What was built (modules completed)
2. Tech stack
3. Architecture decisions (data model, state machine, why controlled AI queries)
4. Challenges / assumptions
5. How AI was integrated (flow + function list)
6. Supported AI query types + examples
7. AI limitations
8. Implementation limitations
9. Self-assessment: easiest module / hardest module / production improvements / how AI tools were used
10. Setup instructions + live demo link

### C2. Assumptions List to Document

- `Pending` in sample JSON normalized to official state machine
- "Accounts" folded into Manager role
- 4 mock technicians represent the 40+ real teams
- Single currency (MYR), single branch view
- Timezone: Asia/Kuala_Lumpur
- Mock auth → role rules enforced client-side only; RLS documented as production path

### C3. Seed Data Must Support the Demos

AI queries and KPI charts are unimpressive with 3 rows. Seed **30–50 orders across 4+ weeks**, all 4 technicians, mixed statuses, several Job Done/Reviewed per week — and make **Bala noticeably busier** so the "overloaded technician" insight demo works.

### C4. GitHub Hygiene

GitHub repo is the *preferred* submission. Init early, commit meaningfully per module, add the live demo URL to the repo description.
