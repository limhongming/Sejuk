# Codebase Guide
## Sejuk Sejuk Operations

This document is a practical walkthrough for a developer who is opening the project for the first time.

## 1. Start Here

Install dependencies and start the Vite development server:

```bash
npm install
npm run dev
```

Build the production bundle:

```bash
npm run build
npm test
```

The application works without external credentials. In that mode, it uses demo data and browser `localStorage`.

To connect Supabase, create `.env.local` with values based on `.env.example`:

```text
VITE_SUPABASE_URL=https://your-project.supabase.co
VITE_SUPABASE_ANON_KEY=your-public-anon-key
VITE_REQUIRE_AUTH=false
VITE_ENABLE_AI_API=false
```

The Vercel AI endpoints require server-only variables:

```text
OPENAI_API_KEY=...
OPENAI_MODEL=gpt-5.6-luna
OPENAI_VISION_MODEL=gpt-5.6-luna
OPENAI_REASONING_EFFORT=none
SUPABASE_URL=...
SUPABASE_SERVICE_ROLE_KEY=...
DEMO_AUTH_PASSWORD=...
```

Never expose `OPENAI_API_KEY` or `SUPABASE_SERVICE_ROLE_KEY` with the `VITE_` prefix. GPT-5.6 Chat Completions read `OPENAI_REASONING_EFFORT`; keep it at `none` while using function tools.

Protected AI calls require a Supabase session. For an explicit local mock-role demo only, set `ALLOW_MOCK_AI=true`; production ignores this override.

For the secured local demo, apply `schema.sql`, `seed.sql`, and `rls.sql`, then run `npm run seed:auth`. This idempotently provisions Admin, Manager, and four technician Auth users, sets JWT roles, creates profile mappings, and links each field identity. An empty `DEMO_AUTH_PASSWORD` is generated into `.env.local` without being printed.

`supabase/rls.sql` is idempotent and can be rerun when policies change. It grants technicians both insert access and scoped read access to their own payment rows because the completion RPC uses `INSERT ... RETURNING`.

During `npm run dev`, `vite.config.js` mounts the three Vercel-style handlers under `/api/*`, so local AI testing does not require `vercel dev`. The key must be in a root `.env.local` file; `.env.example` is only a template.

## 2. Mental Model

The project has four main layers:

```text
React UI components
        │
        ▼
App.jsx + useOperationsStore
        │
        ├── localStorage fallback for a credential-free demo
        ├── Supabase PostgreSQL for persistent operational data
        ├── Supabase Storage for service evidence
        └── Vercel /api/ai-query.js for server-side AI queries
```

The browser owns the role-switching demo and normal workflow interactions. The AI provider is never called directly from the browser.

## 3. Folder Structure

```text
api/
├── ai-query.js                 Vercel serverless operations query endpoint
├── ai-supervisor.js            Vercel workflow anomaly endpoint
└── ai-document.js              Vercel document extraction endpoint

src/
├── App.jsx                     Application shell and screen switching
├── main.jsx                    React entry point
├── index.css                   Tailwind directives and global styles
├── components/
│   ├── AdminView.jsx            Admin order overview and filters
│   ├── AIQuery.jsx              Manager AI query interface
│   ├── Dashboard.jsx            KPI charts and leaderboard
│   ├── ManagerView.jsx          Completed-job review queue
│   ├── OrderDrawer.jsx          Order details and technician/manager actions
│   ├── OrderForm.jsx            Admin order creation form
│   ├── Sidebar.jsx               Navigation and mock role switcher
│   ├── TechnicianView.jsx       Mobile-first technician job list
│   └── ui.jsx                   Shared badges, cards, rows, and visual helpers
├── data/
│   └── demoData.js               Mock technicians, orders, and service records
├── hooks/
│   └── useOperationsStore.js     Workflow state, persistence, and mutations
└── lib/
    ├── ai.js                    Controlled local AI fallback and API client
    ├── document.js               Optional quotation/document extraction client
    ├── storage.js                File validation and Supabase Storage upload
    ├── supervisor.js              Workflow anomaly rules and AI fallback
    ├── supabase.js               Optional Supabase client
    └── whatsapp.js               Malaysian phone normalization and wa.me links

supabase/
├── schema.sql                   Tables, indexes, triggers, and Storage policies
├── rls.sql                      Production Supabase Auth policies
└── seed.sql                     Basic remote seed data

analysis.md                      Assessment analysis and gap review
design_arch.md                   Full system architecture
CODEBASE_GUIDE.md                Developer walkthrough of this repository
README.md                        Setup and submission notes
```

## 4. Application Startup

The application starts in `src/main.jsx`:

```text
main.jsx
  └── renders <App />
        ├── <Sidebar />
        ├── role-specific view
        ├── <OrderForm /> when creating an order
        └── <OrderDrawer /> when inspecting an order
```

There is no React Router in the current demo. Navigation is intentionally simple: `App.jsx` stores the active screen in `activeView` and renders the corresponding view.

## 5. Role Switching

The role switcher is in `Sidebar.jsx`.

```text
Admin
  ├── Overview
  ├── All orders
  └── New service order

Technician
  └── My workday

Manager
  ├── Review queue
  ├── KPI dashboard
  └── Operations AI
```

The selected role and technician identity are saved in `localStorage`:

```text
ss_role
ss_technician
```

This is mock authentication. It is suitable for the assessment demo, but it is not a security boundary.

For secured mode, set `VITE_REQUIRE_AUTH=true`. `src/hooks/useAuth.js` then uses Supabase email/password sessions and `LoginView.jsx` replaces the workspace until a session exists. Role and technician identity come from Auth metadata/the `profiles` row, and demo identity switches are hidden. Self-signup is intentionally unavailable because every internal account requires an approved role/profile mapping. The matching database policies are in `supabase/rls.sql`.

## 6. Main State Store

`src/hooks/useOperationsStore.js` is the central workflow store.

It exposes:

```text
orders
technicians
createOrder()
startJob()
completeJob()
reviewOrder()
closeOrder()
assignOrder()
resetDemo()
```

### Local mode

When Supabase variables are absent:

```text
demoData.js → useOperationsStore → localStorage
```

The local dataset is intentionally rich enough to demonstrate the KPI dashboard and AI questions.

### Supabase mode

When Supabase variables are available, the store:

1. Loads orders, technicians, service records, files, payments, and audit logs from Supabase.
2. Maps database `snake_case` fields to the frontend `camelCase` model.
3. Awaits transactional workflow RPCs and surfaces database errors.
4. Keeps `localStorage` as a browser-side cache/fallback.

## 7. Order Lifecycle

The workflow is enforced in the store and represented in `OrderDrawer.jsx`:

```text
New
  ↓ Admin assigns technician
Assigned
  ↓ Assigned technician taps Start job
In Progress
  ↓ Assigned technician submits completion
Job Done
  ↓ Manager approves
Reviewed
  ↓ Manager closes
Closed
```

Important guards:

```text
Admin       → creates and assigns orders
Technician  → can start/complete only their assigned orders
Manager     → reviews and closes completed orders
```

Every local action adds an entry to the order's `audit` list. In Supabase mode, each workflow RPC writes the state change and `audit_logs` entry in one transaction.

## 8. Admin Flow

```text
AdminView.jsx
      ↓ clicks New service order
OrderForm.jsx
      ↓ submits validated form
App.handleCreate()
      ↓
useOperationsStore.createOrder()
      ├── generates ORDER#### locally or receives the database-generated ID
      ├── sets New or Assigned status
      ├── records created/assigned audit events
      ├── persists locally or remotely
      └── returns order summary
```

The form includes customer data, service type, quoted price, assignment, branch, schedule, and internal notes.

## 9. Technician Flow

```text
TechnicianView.jsx
      ↓ selects assigned job
OrderDrawer.jsx
      ├── Assigned → Start job
      │                ↓
      │           status = In Progress
      │
      └── In Progress → completion form
                         ├── work done
                         ├── extra charges
                         ├── auto-calculated final amount
                         ├── ≤6 photos/video/PDF files
                         ├── optional payment
                         └── status = Job Done
```

`src/lib/storage.js` validates files. If Supabase Storage is configured, files are uploaded to the `service-uploads` bucket and hydrated to signed/public display URLs. Partial uploads and failed completion RPCs remove already-uploaded objects. In local mode, blob previews and metadata keep the workflow demonstrable.

## 10. Manager Flow

### Review

`ManagerView.jsx` filters orders with `Job Done` status. Clicking an order opens `OrderDrawer.jsx`, where the manager can:

1. Read the work completed.
2. Inspect final amount and evidence count.
3. Add review notes.
4. Mark the order as `Reviewed`.
5. Close a reviewed order.

### Dashboard

`Dashboard.jsx` derives:

- completed jobs
- final revenue
- open work
- reschedules
- status breakdown
- weekly completion trend
- technician leaderboard

The current demo aggregates the loaded dataset in the browser. The database indexes in `supabase/schema.sql` prepare the same queries for a larger implementation.

`WorkflowSupervisor.jsx` runs the optional workflow supervisor. It flags missing evidence, quote overruns, payment mismatches, empty work summaries, and overdue visits. The local rule engine works without credentials; `api/ai-supervisor.js` adds structured OpenAI review when enabled.

`OrderForm.jsx` includes the optional document-assist control. `src/lib/document.js` uses a local filename fallback without credentials and calls `api/ai-document.js` for image extraction when AI is enabled.

## 11. AI Flow

The project has three separate AI features:

1. Operations AI answers a Manager's questions about service data.
2. Workflow Supervisor points out records that may need attention.
3. Document Assist reads a quotation image and proposes form values.

The browser never calls OpenAI directly. It calls an application `/api/*` endpoint with the current Supabase access token. The endpoint checks the user's role and keeps the OpenAI and Supabase service keys on the server.

### 11.1 Operations AI

**Purpose:** let a Manager ask a supported operational question in normal language without giving the model direct database access.

```text
Manager types a question in AIQuery.jsx
      ↓
src/lib/ai.js sends the question and Supabase token to /api/ai-query
      ↓
The API confirms that the user is a Manager
      ↓
OpenAI chooses one approved query function and its arguments
      ↓
The API validates the function name, technician, status, date, and period
      ↓
The server runs a fixed Supabase query
      ↓
OpenAI formats only the returned rows into a short answer
      ↓
AIQuery.jsx displays the answer and its source
```

OpenAI performs two small jobs here: first it interprets the question, then it explains the structured result. It never writes SQL and never queries Supabase itself.

The six approved query functions are:

```text
getJobsByTechnician        completed jobs for one technician and period
getTopPerformer            technician ranking by completed jobs
getJobsCompletedOn         jobs completed on one Malaysia date
getJobsByStatus            orders in an official status or Pending group
getRevenueByTechnician     final service value for one technician and period
getOverloadedTechnician    completed-job count compared with the team average
```

If `VITE_ENABLE_AI_API` is disabled or the endpoint is unavailable, `src/lib/ai.js` answers the documented patterns from the loaded `orders` array using deterministic rules.

### 11.2 Workflow Supervisor

**Purpose:** give the Manager a short list of orders that may need checking before approval or closure.

```text
ManagerView.jsx renders WorkflowSupervisor.jsx
      ↓
src/lib/supervisor.js first calculates rule-based alerts locally
      ↓
When AI is enabled, the browser sends only the visible order IDs to /api/ai-supervisor
      ↓
The API confirms that the user is a Manager
      ↓
The server loads limited order, service-record, evidence-count, and payment fields
      ↓
OpenAI reviews that structured data and returns an alerts array
      ↓
The API removes alerts with unknown order IDs or invalid severity values
      ↓
WorkflowSupervisor.jsx displays up to five alerts that open the related order
```

The supervisor checks for overdue visits, missing evidence, large quote overruns, payment mismatches, and empty work summaries. A missing payment is not automatically treated as an issue because payment is optional.

If OpenAI is disabled or the request fails, the already-calculated local rules are returned instead. The source label in the UI shows whether the result came from AI, local rules, or the fallback.

### 11.3 Document Assist

**Purpose:** save Admin data-entry time by reading visible fields from a quotation image. It proposes values but never creates an order automatically.

```text
Admin selects an image in OrderForm.jsx
      ↓
src/lib/document.js checks JPG/PNG/WebP and the 4 MB limit
      ↓
FileReader converts the image to a Base64 data URL
      ↓
The browser sends fileName, mimeType, dataUrl, and the Supabase token to /api/ai-document
      ↓
The API confirms that the user is an Admin or Manager
      ↓
OpenAI receives the extraction instructions, filename, and image data
      ↓
OpenAI returns one JSON object containing the visible service-order fields
      ↓
The API trims text, validates the date, converts the price, and removes invalid values
      ↓
OrderForm.jsx merges valid values into the form for the Admin to review
```

The returned fields are:

```text
customerName
phone
address
serviceType
problemDescription
quotedPrice
scheduledDate
confidence
```

The image is carried inside JSON as a string such as `data:image/png;base64,...`; it is not uploaded to Supabase Storage during extraction. Missing AI values do not erase fields the Admin already entered, and the Admin must review the result before submitting the order.

Without an AI endpoint, the local document fallback can only recover an amount encoded in the filename, for example `quotation-RM180.png`.

### Shared AI boundaries

- Operations AI and Workflow Supervisor require a Manager role; Document Assist allows Admin or Manager.
- Server-only secrets are never sent to the browser.
- Operations AI can use only the six functions above and cannot submit SQL or read arbitrary tables.
- Supervisor alerts and extracted document fields are suggestions that must be checked by a person.
- Model-backed features require configured credentials and network access; deterministic fallbacks keep the main demo usable without them.

## 12. WhatsApp Flow

`src/lib/whatsapp.js` creates links such as:

```text
https://wa.me/60123456789?text=encoded-message
```

The system uses deep links instead of the WhatsApp Business API because the assessment allows a pre-filled message and no API credentials are required.

## 13. Database Files

Run `supabase/schema.sql` first. It creates:

```text
technicians
orders
service_records
file_uploads
payments
audit_logs
```

It also creates:

- order ID generation (`ORDER1001`, `ORDER1002`, etc.)
- `updated_at` maintenance
- indexes for status, technician, completion time, and audit lookups
- the `service-uploads` Storage bucket
- transactional RPCs for create, assign, start, complete, review, and close

The frontend uses camelCase while SQL uses snake_case. The conversion is handled in `useOperationsStore.js`.

## 14. How To Add A Feature

For a new workflow feature:

1. Add or update fields in `supabase/schema.sql`.
2. Add the frontend model mapping in `useOperationsStore.js`.
3. Add or update a transactional RPC with its status/actor guard and audit event.
4. Invoke and await that RPC from the store.
5. Build the role-specific UI component.
6. Wire the component through `App.jsx`.
7. Add a local demo example in `demoData.js`.
8. Update `README.md` and this guide if the architecture changes.
9. Run `npm run build`.

## 15. Current Limitations

- The default review mode is an intentionally client-side role switch; secured mode must be configured explicitly.
- `supabase/rls.sql` must be applied and Auth roles/profiles populated for production identity enforcement.
- WhatsApp links open a pre-filled message; they do not silently send messages.
- The local AI fallback is deterministic and supports only the documented query patterns.
- The KPI dashboard currently aggregates the loaded dataset in the browser.
- The base schema uses public demo storage; applying `supabase/rls.sql` makes the bucket private and the client resolves signed URLs.

## 16. Where To Look First

| Question | File |
|---|---|
| How does the app start? | `src/main.jsx` |
| Which view is shown? | `src/App.jsx` |
| Where is workflow state changed? | `src/hooks/useOperationsStore.js` |
| How are jobs completed? | `src/components/OrderDrawer.jsx` |
| How is Supabase configured? | `src/lib/supabase.js` |
| How are uploads handled? | `src/lib/storage.js` |
| How does AI reach the backend? | `src/lib/ai.js` and `api/ai-query.js` |
| Where are optional AI features? | `src/lib/supervisor.js`, `src/lib/document.js`, and `api/ai-supervisor.js` / `api/ai-document.js` |
| What is the database schema? | `supabase/schema.sql` |
| What is the full architecture? | `design_arch.md` |
