# Sejuk Sejuk Operations

## Which module was easiest?
The system workflow/System rules are relatively easier to understand as this is a very common business workflow/requirement in our daily life.
This module complexity for me is: 5/10
(Order → Assignment → Service Completion → Manager / Accounts Review)

## Which module was hardest?

AI integration
It requires to read the api docs from AI, to know how to send a request to their server. It also requires to check a valid Supabase session. After that, it will only send back as JSON text and populate back the text to the form.
Complexity for me is 8/10
It also took me 2-3 hours to test on this part, to fine tune the AI document assist, and plus some comprehension on how it works.

## What would you improve in a real production system?
Use a real backend stack, a better database like PostgresSQL, with redis caching.
We can also use AWS for load balancing, if users are large or concurrent online users are large. But for a SME, it is an overkill, use OVH or any other reputable hosting provide to host.
Also, use a better authentication system, like keycloak
API security if have, we can set rate limiting.
For CI/CD, we can use Github Actions, Git is for version control.
For deployment part, we can use Docker to ensure all the dependencies versions are correct.

## How did you use AI tools while building this project?
I used AI to help me to plan, code review, archictecture review, debugging and documentation.
First, I downloaded the "Programmer Assessment" as markdown file, and I gave to the AI to read the file.
Personally, I use opencode, and sometimes Antigravity IDE. I find opencode very easy to use, and have been using for at least 8 months. Even before this, I used the opencode CLI version. But started with Gemini CLI.

Afterwards, I looked at the output, and then reprompt a bit until I get satisfied of the decision. For here, I used React with Vite + Supabase for faster development process.
The initial output of the website is very satisfying already, and the frontend design also. I continue to let the AI to finish the modules required from the requirements, and then debug due to some issues of the supabase.
I honestly have not used Supabase before, but I know this tool is very commonly used as vibe coding.
This is also one of the opportunities where I can explore and learn this new tool.

I have also spent some time to improve the AI modules, as it requires some time to setup, testing and debugging.
I also do agree there is plenty of rooms that I can improve to make this AI module to the next level. For now, it is considered OK.
Here, I did not use Google Stitch or Claude Design or any other tools to help me with frontend design. It is also because I saw the initial color/design of the project is very impressive already.
If you wonder what tools I used, it is only GPT 5.6 Luna / Terra
GPT 5.6 Luna is very smart, and also impressed me a lot as it could bring this much of work with only very less cost.

## What was built

Sejuk Sejuk Operations is a web application that keeps an air-conditioning service job in one place, from the first customer request until the manager closes the work.

- **Admin workspace:** create service orders, import details from a quotation image, assign or reschedule a technician, search all orders, and prepare a WhatsApp assignment message.
- **Technician workspace:** see only assigned jobs, start a visit, describe the work completed, upload service evidence, record optional payment details, and mark the job done.
- **Manager workspace:** review completed jobs, inspect evidence and payments, approve or close orders, view team KPIs, see workflow warnings, and ask operational questions in plain language.
- **Shared workflow:** every order follows `New → Assigned → In Progress → Job Done → Reviewed → Closed`, with an activity trail for each important action.
- **Secure data mode:** Supabase Auth and row-level security separate Admin, Manager, and technician access. Each technician can only access their own operational records.
- **Local demo mode:** the same workflow can run without cloud credentials by using prepared browser data and deterministic AI fallbacks.

## Run locally

```bash
npm install
npm run dev
```

The app runs in local demo mode by default. Orders persist in browser `localStorage`, so the assessment can be reviewed without Supabase credentials.

## Demo roles

Use the role switcher in the left rail:

- **Admin:** create and assign service orders.
- **Technician:** switch between Ali, John, Bala, and Yusoff; start assigned jobs and submit completion records.
- **Manager:** review completed jobs, close approved jobs, view KPIs, and ask the operations assistant.

## Tech stack

- Front-end: React + Vite
- Styling: Tailwind CSS
- Backend / database: Supabase PostgreSQL
- File storage: Supabase Storage
- Authentication / authorization: Supabase Auth + PostgreSQL RLS
- AI: OpenAI Chat Completions with tool calling and image understanding
- Charts: Recharts
- Icons: Lucide React
- Tests: Node.js built-in test runner
- Deployment: Vercel
- Local development: Vite middleware for the server-side API handlers

## Architecture decisions

- **One role-aware React application:** Admin, Technician, and Manager use the same application shell, but each role receives a focused workspace and allowed actions.
- **Supabase as the backend:** PostgreSQL stores operational data, Supabase Auth manages sessions and roles, and Supabase Storage holds service photos, videos, PDFs, and receipts.
- **Database-controlled workflow:** important state changes use PostgreSQL RPC functions instead of separate browser writes. An order update, service record, payment, file reference, and audit event therefore succeed together or roll back together.
- **Row-level security:** the browser uses the signed-in user's token. RLS policies limit what that identity can read or change, while server-only AI functions keep privileged keys outside the browser.
- **Controlled AI instead of generated SQL:** OpenAI chooses from a small list of approved functions. The server validates the arguments, runs a fixed Supabase query, and gives the model only structured results to format.
- **Malaysia-time business rules:** calendar dates and reporting periods use `Asia/Kuala_Lumpur`; database timestamps remain absolute instants. Half-open ranges prevent records at midnight from being counted twice.
- **Graceful fallback:** local demo data and rule-based answers keep the assessment usable when Supabase or OpenAI is not configured.

## Challenges and assumptions

### Challenges

- Keeping multi-table completion writes consistent was solved with transactional PostgreSQL RPCs and cleanup of uploaded files when a completion fails.
- Fresh Supabase sessions can briefly report a future/not-yet-valid JWT, so profile and data loads retry only that transient error with bounded backoff.
- Device-local dates can move reports to the wrong day, so date parsing, greetings, overdue checks, and dashboard periods were centralized in `src/lib/myt.js`.
- AI needed to understand natural language without receiving unrestricted database access, so the query assistant uses validated, whitelisted tools.

### Assumptions

- One service order has at most one assigned technician at a time.
- Scheduling uses a Malaysia calendar date, not an appointment time slot or route optimizer.
- Payment is optional during job completion and does not replace formal accounting or invoicing.
- Customers do not sign in; customer communication is initiated through a pre-filled WhatsApp link.
- Service types and workflow statuses come from fixed approved lists.
- "Overloaded" is a simple completed-job-count signal, not a full prediction of technician capacity.

## Supabase setup

1. Create a Supabase project.
2. Run `supabase/schema.sql` in the SQL editor.
3. Optionally run `supabase/seed.sql`. It creates a repeatable 36-order dataset across five weeks, including service records, evidence, payments, and audit events.
4. Copy `.env.example` to `.env.local` and set `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY`.
5. Restart Vite.

For production authentication and role enforcement, set `VITE_REQUIRE_AUTH=true`, configure Supabase Auth, and apply `supabase/rls.sql` after setting JWT `app_metadata.role` to `admin`, `technician`, or `manager`. The default remains the assessment-approved mock role switcher. Workflow writes use PostgreSQL RPCs so each state transition, service record, payment, file reference, and audit event succeeds or rolls back as one transaction.

### Authenticated demo accounts

After running `schema.sql`, `seed.sql`, and `rls.sql`, provision the six local Auth identities with:

```bash
npm run seed:auth
```

The command creates or updates these confirmed users and maps them to `public.profiles`:

| Email | Workspace |
|---|---|
| `admin@sejuk.local` | Admin |
| `manager@sejuk.local` | Manager |
| `ali@sejuk.local` | Technician · Ali |
| `john@sejuk.local` | Technician · John |
| `bala@sejuk.local` | Technician · Bala |
| `yusoff@sejuk.local` | Technician · Yusoff |

All six use the local-only `DEMO_AUTH_PASSWORD`. If it is empty, `seed:auth` generates a strong value and stores it in the ignored `.env.local` without printing it. Do not use these shared demo credentials in production. Set `VITE_REQUIRE_AUTH=true` and `ALLOW_MOCK_AI=false`, then restart Vite.

`supabase/rls.sql` is idempotent and includes the technician payment read policy required by the completion RPC's `INSERT ... RETURNING` step. Existing projects can rerun the complete RLS script safely to receive policy updates.

The upload boundary is implemented in `src/lib/storage.js`. Without Supabase variables, selected files are stored as local metadata for the demo. With variables, the completion flow uploads to the `service-uploads` bucket.

## General implementation limitations

- WhatsApp integration opens a pre-filled `wa.me` message; it does not send automatically or track delivery and replies.
- There are no real-time subscriptions, background jobs, push notifications, route planning, inventory, invoicing, or customer portal.
- The current interface loads the records visible to the signed-in role without server-side pagination, so larger production datasets would need paginated queries.
- Storage access is private to authenticated users, but production hardening should further restrict evidence paths to the related order or technician.
- Local demo uploads are browser-only metadata and are not shared between devices.
- Automated tests cover core rules, security helpers, AI boundaries, and time calculations; full browser end-to-end coverage is not included.
- The seeded accounts share a local demonstration password and must not be used as a production identity setup.

## How AI was integrated

AI is used in three focused places:

- **Operations AI:** converts a Manager's plain-language question into one approved query, runs that query on structured service data, and formats the result.
- **Workflow Supervisor:** checks orders for issues such as overdue work, missing evidence, large price changes, or payment mismatches. Local rules remain available if OpenAI is unavailable.
- **Document Assist:** reads a quotation image and proposes customer and service fields for the Admin to review before creating an order.

The UI also includes a deterministic controlled-query fallback so it works in local demo mode. To enable the Vercel AI functions:

1. Deploy with `api/ai-query.js`, `api/ai-supervisor.js`, and `api/ai-document.js`.
2. Set `VITE_ENABLE_AI_API=true` and `VITE_REQUIRE_AUTH=true` in Vercel.
3. Set server-only `OPENAI_API_KEY`, `SUPABASE_URL`, and `SUPABASE_SERVICE_ROLE_KEY` variables. Never expose the service-role or OpenAI keys through a `VITE_` variable.
4. Give each Supabase user a supported JWT `app_metadata.role`. Operations Query and Workflow Supervisor require `manager`; Document Extraction allows `admin` or `manager`.

The browser sends its Supabase access token to each function. The functions validate that token server-side before using privileged credentials. The query endpoint uses OpenAI tool/function calling and executes only the six whitelisted query functions in `api/ai-query.js`; it does not accept SQL or expose the whole database to the model. Date boundaries are calculated in Malaysia time (`Asia/Kuala_Lumpur`, UTC+8), and unsupported questions return the documented capability list instead of a generated answer.

### Supported Operations AI queries

The Manager can ask these types of questions in normal language:

- Completed jobs for a named technician, such as "What jobs did Ali complete last week?"
- Top technician by completed job count for a period.
- Jobs completed on a specific Malaysia date or today.
- Orders in an official status, including `Pending` as `New`, `Assigned`, and `In Progress` together.
- Final service value generated by a named technician for a period.
- Technicians whose completed-job count is at least 1.5 times the active-team average.

Supported periods are `today`, `yesterday`, `this week`, `last week`, `this month`, and `last month`.

Across the application, PostgreSQL `DATE` and browser `YYYY-MM-DD` values represent Malaysia calendar dates, while `TIMESTAMPTZ` values remain absolute UTC instants. Runtime ranges, overdue checks, greetings, messages, and displayed timestamps use `src/lib/myt.js`; ranges are half-open so records at midnight are counted only once.

The admin order form also includes optional document extraction. It can pre-fill customer name, phone, service address, service type, amount, date, and problem fields from an uploaded quotation image when the document endpoint is configured.

### AI-specific limitations

- The Operations AI supports only the six query types above and selects one approved tool per question; it cannot answer arbitrary business questions or execute generated SQL.
- Each question is handled independently. The visible chat history is not sent back as long-term conversation memory.
- "Revenue" means the final value recorded on completed service records, not reconciled invoices, refunds, tax, or confirmed bank settlement.
- The overload result is a basic workload heuristic. It does not consider job duration, travel distance, complexity, skills, future assignments, or technician availability.
- Document extraction accepts JPG, PNG, or WebP images under 4 MB. Model output can be incomplete or incorrect, so the Admin must review every populated field.
- Workflow supervisor alerts are decision support only. A Manager still reviews the source order, evidence, amount, and payment before approval.
- OpenAI features require configured credentials and network access. The local fallback is deterministic and more limited than model-backed interpretation.

Which six?
Jobs completed by a technician
“What jobs did Ali complete last week?”
Function: getJobsByTechnician

Top-performing technician
“Who completed the most jobs this week?”
Function: getTopPerformer

Jobs completed on a date
“How many jobs were completed today?”
Function: getJobsCompletedOn

Orders by status
“How many orders are pending?”
Function: getJobsByStatus

Revenue by technician
“How much revenue did Bala generate this month?”
Function: getRevenueByTechnician

Possible technician overload
“Who might be overloaded this week?”
Function: getOverloadedTechnician

Malicous code would not be run, and also ensure accuracy, and predictability.

For a local mock-role AI demo, create `.env.local` at the project root. Do not put a real key in `.env.example`:

```text
VITE_ENABLE_AI_API=true
OPENAI_API_KEY=your-key
OPENAI_MODEL=gpt-5.6-luna
OPENAI_VISION_MODEL=gpt-5.6-luna
OPENAI_REASONING_EFFORT=none
SUPABASE_URL=your-project-url
SUPABASE_SERVICE_ROLE_KEY=your-service-role-key
ALLOW_MOCK_AI=true
```

`OPENAI_REASONING_EFFORT=none` keeps GPT-5.6 Chat Completions compatible with the controlled function tools. It is ignored for older model families. `ALLOW_MOCK_AI` is an explicit development escape hatch and is ignored in production. Prefer `VITE_REQUIRE_AUTH=true` with real Supabase sessions when testing authorization. `npm run dev` mounts the Vercel-style functions locally; restart Vite after changing `.env.local`.

## Architecture notes

See `design_arch.md` for the system design, state machine, role matrix, data model, notification design, deployment boundary, and AI guardrails. Read `CODEBASE_GUIDE.md` for a developer walkthrough of the folders, data flow, and key files. `analysis.md` contains the assessment re-analysis and identified assumptions.

## Verification

```bash
npm run build
npm test
```
