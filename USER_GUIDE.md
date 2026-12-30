# CustomCRM V2 — Complete User Guide

Welcome to **CustomCRM V2**, a minimalist, metadata-driven CRM prototype designed so businesses in **any industry** can organize customers, sales pipelines, tasks, quotes, analytics, and team activity without writing code.

> **Important Prototype Notice:** CustomCRM V2 runs completely in your web browser with **no backend server**, **no real authentication**, and **no external email/telephony/payment integrations**. All data is stored locally in your browser's `localStorage`. Do not enter real passwords or sensitive customer data.

---

## Table of Contents

1. [Getting Started & Workspace Setup](#1-getting-started--workspace-setup)
2. [Understanding the CRM Architecture](#2-understanding-the-crm-architecture)
3. [Complete Feature-by-Feature User Guide](#3-complete-feature-by-feature-user-guide)
4. [No-Code Customization Guide](#4-no-code-customization-guide)
5. [Complete End-to-End Workflow Examples](#5-complete-end-to-end-workflow-examples)
6. [Analytics & Business Insights Explained](#6-analytics--business-insights-explained)
7. [Data Management, Backup & Recovery](#7-data-management-backup--recovery)
8. [Troubleshooting & Known Limitations](#8-troubleshooting--known-limitations)
9. [Practical Testing Checklist](#9-practical-testing-checklist)

---

## 1. Getting Started & Workspace Setup

### 1.1 Running the App Locally

**Prerequisites:** Node.js 18+ and npm 9+.

```bash
npm install   # Install dependencies (first time only)
npm run dev   # Start the development server
```

Open the URL printed in your terminal (by default `http://localhost:5173`).

Other useful commands:
| Command | Purpose |
| --- | --- |
| `npx vitest run` | Run all automated unit and integration tests |
| `npm run build` | Type-check (`tsc -b`) and build production files into `dist/` |
| `npm run preview` | Preview the production build locally |
| `npm run lint` | Run the linter (`oxlint`) |

### 1.2 Demo Login vs. New User Sign-Up

When you open the app without an active session, you land on **`/login`**:

- **Try demo workspace:** Click **Try demo workspace** to skip setup and immediately open a preloaded **Education / Coaching** sample workspace (*VidyaPath Academy CRM*) with all four CRM modules enabled and fictional Indian dummy data (`₹` Lakh/Crore formatting, `DD/MM/YYYY` dates, IST timestamps, `@example.com` emails, and fake `+91 98000 XXXXX` phone numbers).
- **Create an account (New User):** Click **Create an account**, enter a **Full name**, **Work email**, and any **Password** (password is not verified—this is mock authentication), then click **Continue** to start the 3-question onboarding wizard.
- **Sign in (Returning User):** Enter your email and click **Sign in**. If a matching team member email exists in a saved workspace, you go straight to that workspace. If you already have an active session, refreshing the browser keeps you logged in.
- **Sign out:** Click **Sign out** in the top-right header or inside the bottom-left user menu.

### 1.3 The 3-Question Onboarding Workflow

New users answer three questions, one screen at a time:

1. **Question 1 — What is your field of work?**
   Choose one of 7 options:
   - **Real Estate** — *Properties, site visits, buyers & bookings*
   - **Education / Coaching** — *Enquiries, students, courses & admissions*
   - **Clinic / Healthcare** — *Patients, appointments, treatments & billing*
   - **Retail / E-commerce** — *Customers, orders, catalog & support*
   - **Manufacturing / B2B** — *Accounts, RFQs, quotes & distributors*
   - **Services / Agency** — *Clients, projects, retainers & deliverables*
   - **Other** — Enter your own industry label (e.g., *Logistics*, *Legal*, *Hospitality*). The template uses generic terms labelled with your field name.

2. **Question 2 — What do you most want to do?** *(multi-select)*
   Preselects the four CRM modules (you can change any of them later):
   - **Manage daily sales & support** → Operational CRM
   - **Analyse customers & revenue** → Analytical CRM
   - **Coordinate with my team** → Collaborative CRM
   - **Build long-term loyalty** → Strategic CRM

3. **Question 3 — How big is your team?**
   - **Just me** — Hides Collaborative team features by default until you turn them on manually.
   - **2–10 people**, **11–50 people**, **50+ people** — Seeds additional sample team members (`Shruti Kulkarni`, `Karthik Subramanian`) and respects your Collaborative selection.

4. **Template Preview — Use this vs. Start blank**
   - Review the recommended workspace name, included objects, pipeline badges, and preselected modules.
   - **Use this:** Opens the workspace populated with sample Indian data and configured dashboards, tasks, automations, segments, goals, and scoring rules.
   - **Start blank:** Creates a clean, minimal workspace with **only `Contacts`**, **zero dummy records**, **zero widgets**, and **all four CRM modules turned off**.

### 1.4 Creating, Switching, Renaming & Managing Workspaces

- **Switch Workspace:** Click the workspace name at the top-left of the sidebar to open the workspace switcher dropdown and select any saved workspace.
- **Create Another Workspace:** Open the workspace switcher dropdown → click **New workspace** to run onboarding again.
- **Rename Workspace / Change Logo or Colour:** Go to **Customize** (`/app/settings`) → **Branding & Backup**.
- **Reset Demo Data:** Go to **Customize → Branding & Backup** → **Reset demo data** (replaces current objects and records with the template's fresh sample dataset after confirmation).

> **Note:** There is currently no delete-workspace button in the UI (workspace deletion exists in the repository layer only).

### 1.5 Navigating the App Shell

| Area | Location | Purpose |
| --- | --- | --- |
| **Left Sidebar** | Left edge (collapsible via top icon) | Shows **Home**, your visible **Records** objects (drag-to-reorder!), **Tasks**, enabled module pages (**Analytics**, **Strategic**, **Automations**, **Team & Timeline**), **Modules**, and **Customize**. |
| **Home** | `/app` | Summary cards showing record counts and field counts per visible object, active modules, and a quick **Analytics** button when Analytical CRM is enabled. |
| **Global Search** | Top bar or **`Ctrl+K` / `Cmd+K`** | Quickly jump to any page, object, up to 25 records, or toggle **Light / Dark mode**. |
| **Light / Dark Toggle** | Sun/Moon icon in top-right | Switches theme mode and persists it per workspace. |
| **Modules** | `/app/modules` | Turn any of the 4 CRM modules ON or OFF at any time. |
| **Customize** | `/app/settings` | Visual no-code studio for Objects, Fields, Pipelines, Terminology, Branding, and Backups. |

---

## 2. Understanding the CRM Architecture

### 2.1 Core Building Blocks

Think of CustomCRM V2 like a structured spreadsheet that adapts to your business:

| Term | Plain-English Meaning | Example |
| --- | --- | --- |
| **Object** | A category or table of things you track. | *Contacts*, *Deals*, *Students*, *Vehicles* |
| **Standard (Core) Object** | Built-in objects included with templates. | *Leads*, *Contacts*, *Companies*, *Deals*, *Products*, *Quotes*, *Tickets* |
| **Custom Object** | A brand-new object you create visually (or included by a template like *Properties* or *Batches*). | *Vehicle*, *Property*, *Batch* |
| **Field** | A column/attribute on an object. | *Name*, *Email*, *Value (`₹`)*, *Expected Close Date* |
| **Record** | One individual row/item inside an object. | *Aarav Sharma*, *Indiranagar 3BHK Booking* |
| **Relation** | A link from a record in one object to a record in another. | Linking an *Admission* (`Deal`) to a *Student* (`Contact`) |
| **Pipeline** | Ordered status stages an object moves through, powering Kanban and Funnels. | *Counselled → Demo Attended → Docs Submitted → Enrolled* |
| **View** | A saved way to look at an object (Table, Kanban, or Calendar with filters, sort, grouping, columns). | *High Value Deals*, *All Contacts* |

All objects—whether standard, renamed, or custom—automatically share the exact same **Table**, **Record Detail Side Panel**, **Kanban** (if pipeline is enabled), **Calendar** (if a date field exists), **Search**, **CSV**, **Automations**, and **Analytics** engines.

### 2.2 The Four Modular CRM Capabilities

All four CRM modules are **available to every workspace**, regardless of industry or onboarding answers. They share the exact same underlying objects and records.

| Module | Sidebar Page(s) | What It Provides |
| --- | --- | --- |
| **Operational CRM** | **Tickets** (object) & **Automations** (`/app/automations`) | Daily sales/service pipeline execution, Support Tickets, and loop-safe If-This-Then-That automation rules (triggered on record creation and stage changes). |
| **Analytical CRM** | **Analytics** (`/app/analytics`) | Live Recharts dashboard with KPI cards, Bar, Line, Pie/Donut, and historical Pipeline Funnel widgets, date-range filters, drag-and-drop widget reordering, and a custom chart builder. |
| **Collaborative CRM** | **Team & Timeline** (`/app/team`) | Shared workspace activity timeline, mocked team members & roles (`Admin`, `Manager`, `Member`), assignee dropdowns on records and tasks, and `@mention` chips when logging activities. |
| **Strategic CRM** | **Strategic** (`/app/strategic`) | Editable **LTV** (Lifetime Value) rules, editable **Health Score** rules with transparent breakdowns, dynamic filter-based **Segments**, **Goals** progress tracking, and a **Customer Insights** card inside customer record panels. |

**What happens when you disable a module?**
Disabling a module in **Modules** (`/app/modules`) **only hides its navigation and UI controls—it does NOT delete your data**.
- Turning **Operational** OFF hides **Tickets** and **Automations** and pauses automation execution; rules and tickets remain saved.
- Turning **Analytical** OFF hides **Analytics** and the Home button; widgets remain saved.
- Turning **Collaborative** OFF hides **Team & Timeline**, assignee pickers, and `@mention` chips; members, assignments, and mentions remain saved.
- Turning **Strategic** OFF hides **Strategic** and the **Customer Insights** card inside record panels; segments, goals, and rules remain saved.

---

## 3. Complete Feature-by-Feature User Guide

### 3.1 Objects & Records (Leads, Contacts, Companies, Deals, Custom Objects)
- **What it is:** The core data tables of your CRM, each labelled according to your industry template or custom names.
- **Why it is useful:** Keeps every customer, company, opportunity, product, ticket, and custom entity cleanly structured and linked.
- **Where to find it:** Left sidebar under **RECORDS** (e.g., `/app/objects/:objectId`).
- **How to use it:**
  1. Click an object in the sidebar.
  2. Click **New [Object]** to open the creation dialog and fill in the required fields (marked with `*`).
  3. Click a record's primary name to open its **Record Detail Side Panel**.
  4. Hover over any cell and click the pencil icon to **inline edit** it, then click **Save**.
  5. Click the **`...`** menu on any row → **Open details** or **Delete** (opens a confirmation dialog).
- **Connections:** Records feed Kanban boards, Calendar events, Quote line items, Tasks, Activity timelines, Automations, Segments, Goals, and Analytics charts.
- **Example (Education):** Open **Students** → click **New Student** → enter `Siddharth Verma`, `siddharth.v@example.com`, `+91 98000 30001`, `Jaipur`, link Partner School `Nalanda Junior College`.

### 3.2 Dynamic Table View (Search, Filter, Sort, Group, Columns, Saved Views)
- **What it is:** A metadata-driven data grid powered by **TanStack Table v8**.
- **Why it is useful:** Lets you slice large lists quickly without exporting to Excel.
- **Where to find it:** Default **Table** tab inside any object page.
- **How to use it:**
  - **Search:** Type in the `Search [object]...` box to match text across all fields on that object.
  - **Filter:** Click **Filter** → choose a field, operator (`Contains`, `Equals`, `Not equals`, `Greater than`, `Less than`, `Is empty`, `Is not empty`), and value → **Apply filter**. Remove active filter pills with `×`.
  - **Sort:** Click any column header to toggle ascending/descending sort.
  - **Group by:** Open the **Group by** dropdown (supports `select`, `text`, `checkbox`, and `relation` fields). Click any group header row to collapse/expand it.
  - **Columns:** Click **Columns** to toggle column visibility.
  - **Saved Views:** Click **Save view** above the toolbar to store your current view mode, filters, sort, grouping, and columns. Click the star icon next to a selected view to mark it as default, or the trash icon to delete it.
  - **Pagination:** Appears automatically when more than 15 records match.
- **Connections:** Inline edits that change a pipeline stage automatically update `stageHistory` and trigger Operational automations.

### 3.3 Kanban View (Pipeline Board)
- **What it is:** A drag-and-drop board organized by pipeline stages, built with `dnd-kit`.
- **Why it is useful:** Lets you visually move sales, admissions, orders, or tickets across stages and immediately see stage totals.
- **Where to find it:** Inside any object with a pipeline enabled (e.g., **Leads/Enquiries**, **Deals/Admissions**, **Tickets**, or custom objects with pipeline turned on) → click **Kanban** in the top-right view switcher.
- **How to use it:**
  1. **Move a record:** Drag any card and drop it into another stage column. This updates the record, appends a `stageHistory` timestamp, and fires stage-change automations.
  2. **Reorder stages:** Drag the grip handle (`⋮⋮`) next to a column title to reorder pipeline columns.
  3. **Add in a stage:** Click **+ Add [object]** at the bottom of any column to open the create dialog prefilled with that stage.
  4. **Stage totals:** Each column header shows the record count and, if the object has a currency field, the compact `₹` Lakh/Crore total.
- **Connections:** Every move persists to `localStorage` and updates Analytics funnels and Goals immediately.

### 3.4 Calendar View
- **What it is:** A monthly and weekly schedule grid displaying records by date field alongside tasks and reminders.
- **Why it is useful:** Gives visibility into upcoming close dates, batch starts, follow-up tasks, and reminders in one view.
- **Where to find it:** Inside any object that has at least one `date` field → click **Calendar** in the view switcher.
- **How to use it:**
  1. Switch between **Month** and **Week** views.
  2. Use **Prev (`<`)**, **Today**, and **Next (`>`)** to navigate dates.
  3. Use the **Date:** dropdown to choose which date field drives the calendar (if the object has multiple date fields).
  4. Click **Tasks & reminders** to toggle workspace task/reminder overlays.
  5. Click any record event to open its side panel; click any task event to mark it complete.

### 3.5 Record Detail Side Panel & Related Records
- **What it is:** A slide-over panel that lets you inspect and edit a record without leaving your current view.
- **Why it is useful:** Keeps all context—fields, assignee, Customer Insights, Quote items, linked records, activity history, and tasks—in one place.
- **Where to find it:** Click any record title in Table, Kanban, or Calendar.
- **Tabs inside the panel:**
  - **Details:** Edit all supported field types (auto-saved immediately), assign a team member (when Collaborative is ON), view **Customer Insights** (when Strategic is ON), edit **Quote Line Items** (for Quotes), and click any **Related Records** pointing to this record.
  - **Activity:** Log manual **Notes**, **Calls**, **Emails**, **Meetings**, or **Attachments (mocked metadata)**, with optional `@mention` chips (when Collaborative is ON).
  - **Tasks:** Create tasks linked directly to this record with due date and optional assignee, and check them off.
  - **Delete:** Trash icon at the top-right opens a confirmation dialog before permanently deleting the record and its activity history.

### 3.6 Lead Conversion
- **What it is:** A configurable one-click action converting a Lead record into a Contact (and optionally a linked Deal).
- **Why it is useful:** Eliminates manual re-typing when an enquiry qualifies.
- **Where to find it:** Open any **Lead / Enquiry** record side panel → click **Convert to [Contact] + [Deal]**.
- **How it works:**
  - Uses `leadConversionConfig` (source object ID, target Contact/Deal IDs, and field mappings), so it **continues working even after objects are renamed**.
  - Copies mapped fields to a new Contact and linked Deal (setting the Deal's initial stage and `stageHistory`).
  - Marks the original Lead's status as converted and disables the button to prevent accidental re-conversion.
  - Logs a `Converted from lead` system activity on the new Contact and opens it.
- **Note:** Currently, field mappings are pre-configured by each template; there is no dedicated visual editor UI for `leadConversionConfig` yet.

### 3.7 Tasks & Reminders
- **What it is:** A workspace-wide to-do list for follow-ups, due dates, priorities, and reminders.
- **Where to find it:** Left sidebar → **Tasks** (`/app/tasks`), or inside any record's **Tasks** tab.
- **How to use it:**
  1. Enter **Title**, **Due date**, optional **Reminder** date, **Priority** (`Low`, `Medium`, `High`), and optional **Assignee** (shown when Collaborative is ON).
  2. Click **Add**.
  3. Filter by **Open**, **Completed**, or **All**.
  4. Click the circle icon to toggle completion, or the trash icon to delete.
- **Connections:** Tasks with due dates or reminders automatically appear on **Calendar** views. Automations can also create tasks automatically.

### 3.8 Activities (Notes, Calls, Emails, Meetings, Attachments)
- **What it is:** A manual log of every interaction tied to a record.
- **Where to find it:** Inside a record's **Activity** tab, or aggregated in **Team & Timeline** (`/app/team`) when Collaborative is ON.
- **Important:** Email, call, and attachment logging are **manual/mocked**—the app does not send emails, place calls, or upload binary files (attachments store file name, mocked size `245 KB (mocked)`, and MIME type only).

### 3.9 Team Members, Roles & `@mentions` *(Collaborative CRM)*
- **What it is:** Persisted team roster with mocked roles (`Admin`, `Manager`, `Member`) and a shared activity feed.
- **Where to find it:** Left sidebar → **Team & Timeline** (`/app/team`).
- **How to use it:**
  1. **Team & Roles tab:** Add a member (`Full name`, `email@example.com`, optional `Title`, `Role`), change roles via dropdown, or remove members (removing unassigns them safely from records and tasks).
  2. **Shared Timeline tab:** View all workspace activities across all records with author, linked record, IST timestamp, and `@mention` badges.
  3. **Mentions:** When logging a Note/Call/Email/Meeting on any record, click `@FirstName` chips to tag teammates.
- **Note:** Roles are mocked for display and organization—there is no real permission enforcement or login restriction per role.

### 3.10 Products & Quotes (Line Items, Discounts, GST & Totals)
- **What it is:** A product catalog paired with an interactive line-item quote builder.
- **Where to find it:** Open **Products** (or renamed equivalent like *Courses* or *Unit Packages*) to manage catalog items. Open **Quotes** → click a quote record to see the **Quote Line Items** editor inside its **Details** tab.
- **How to use it:**
  1. Pick a product from the dropdown (or leave as `Custom line item`) and click **Add item**.
  2. Adjust **Qty**, **Price (`₹`)**, **Disc %**, and **Tax %** (defaults to `18%` GST).
  3. Formula per line item: `(Qty × Price) × (1 − Disc% / 100) × (1 + Tax% / 100)`.
  4. The editor live-calculates **Subtotal**, **Discount**, **Tax (GST)**, and **Grand Total (`₹`)**, automatically persisting the Grand Total to the quote record's `total_amount` field.

### 3.11 Automations *(Operational CRM)*
- **What it is:** Simple If-This-Then-That rules that react to record creation or pipeline stage changes.
- **Where to find it:** Left sidebar → **Automations** (`/app/automations`).
- **Supported Triggers:** `Stage changes` (for a chosen object & stage) or `Record is created`.
- **Supported Actions:** `Create a task` (with custom task title) or `Update a field` (set a field to a specific value).
- **Built-in Safeguards:**
  - **No infinite loops:** Automation-triggered writes never re-trigger other automations (`automationDepth > 0` guard).
  - **No duplicate tasks:** Skips creating a task if the same record already has a task with that exact title.
  - **Deleted field/stage safety:** Gracefully skips rules pointing to deleted fields or stages without crashing.
  - **Works with renamed & custom objects.**

### 3.12 Analytics Dashboard *(Analytical CRM)*
- **What it is:** A live, configurable dashboard built with **Recharts**.
- **Where to find it:** Left sidebar → **Analytics** (`/app/analytics`), or the **Analytics** button on Home.
- **Widget Types:** **KPI Card** (`count`, `sum`, `avg`), **Bar Chart**, **Line Chart**, **Pie / Donut Chart**, and **Pipeline Funnel**.
- **How to use it:**
  - **Date range filter:** Switch between `All time`, `Last 7 days`, `Last 30 days`, `Last 90 days`, and `Last 365 days` (filters by object's default date field if set, else `createdAt`).
  - **Reorder widgets:** Drag the grip handle (`⋮⋮`) on any card to reorder; order persists across refreshes.
  - **Create custom widget:** Click **Add chart widget** → set Title, Chart type, Object, Metric, Value field / Group by, and Width (`Half` or `Full`).
  - **Missing-field resilience:** If a field or object used by a widget is deleted, the card shows a safe amber warning instead of crashing.

### 3.13 Strategic CRM (LTV, Health Scores, Segments & Goals)
- **Where to find it:** Left sidebar → **Strategic** (`/app/strategic`).
- **Tabs:**
  1. **LTV & Health Scores:** Live customer leaderboard showing computed **LTV (`₹`)**, **Health Score (`0–100`)**, and **exact calculation breakdown badges**. Directly below are editable **LTV Rule** and **Health Score Rule** cards.
  2. **Segments:** Define dynamic customer lists using filter rules (`Equals`, `Contains`, `>`, `<`) on any object and field. Shows live matching counts and preview chips.
  3. **Goals:** Create count or revenue goals with a target value and due date. Tracks live progress bars (`current / target` and `%`).
- **Inside Record Panels:** When Strategic is ON, opening a target customer record (e.g., *Student* or *Buyer*) displays a **Customer Insights** card with live LTV, Health Score, and breakdown pills right inside the **Details** tab.

---

## 4. No-Code Customization Guide

Open **Customize** in the left sidebar (`/app/settings`). It has three tabs:

### 4.1 Objects & Fields (`Customize → Objects & Fields`)

- **Create a custom object:** Click **New object** → enter **Singular name** (e.g. `Vehicle`) and **Plural name** (`Vehicles`), choose an icon, optionally toggle **Include pipeline / Kanban board**, and click **Create object**. It immediately appears in the sidebar and works with Table, Kanban (if enabled), Calendar (once a date field is added), Search, CSV, Automations, and Analytics.
- **Reorder objects:** Use the **↑ / ↓** buttons in the Objects list, OR simply **drag objects directly in the left sidebar**.
- **Hide / Show object:** Click the eye icon to hide an object from the sidebar without deleting its data.
- **Delete object:** Click the trash icon. A **Dependency Warning** dialog shows how many records, relation fields, widgets, automations, and segments will be affected before you confirm.
- **Add / Edit fields:** Select an object on the left → click **Add field** (or pencil icon on an existing field).
  - **Supported field types (10):** `Text`, `Number`, `Currency (₹)`, `Date`, `Select (Single)`, `Multi-select`, `Phone`, `Email`, `Checkbox`, and `Relation (Link to object)`.
  - **Visibility controls:** Toggle `Required`, `Show in table`, `Show in detail panel`, and `Show in create form`.
  - **Drag to reorder fields:** Use the grip handle (`⋮⋮`) on each field row.
  - **Protected primary field:** Every object's primary title field (locked badge) cannot be hidden or deleted, and its type cannot be changed.
  - **Safe field-type changes:** If you try to change a field's type (e.g., `Text` → `Number`) and existing records hold incompatible values (like `"abc"`), the change is **blocked with an error message** to prevent data loss. Compatible values (like `"₹1,250"` → `1250`) are converted safely.
  - **Stable internal keys:** Renaming a field's display label keeps all saved data safely connected.

### 4.2 Pipelines & Terms (`Customize → Pipelines & Terms`)

- **Rename CRM Terminology:** Edit any object's Singular or Plural name (e.g., change *Deal* / *Deals* to *Admission* / *Admissions*). Internal links, automations, lead conversion, and dashboards continue working seamlessly.
- **Enable / Disable Kanban Pipeline:** Select an object from the dropdown and toggle **Enable pipeline (Kanban view)**.
- **Edit Pipeline Stages:** Add a new stage, rename any stage, change its colour with the color picker, reorder with **↑ / ↓**, or delete a stage.
  - When deleting a stage that holds records, a **fallback stage selector** lets you safely move those records instead of losing them.
- **Default Calendar Date Field:** Pick which `date` field drives that object's Calendar view.

### 4.3 Branding & Backup (`Customize → Branding & Backup`)

- **Workspace Branding:** Update **Workspace name**, **Logo mark** (up to 2 characters), and **Accent colour** (7 presets or custom color picker) → click **Save branding**.
- **Configuration Backup:** Export or import a full versioned JSON backup (covered in [Section 7](#7-data-management-backup--recovery)).
- **Reset Demo Data:** Restores the default template objects and sample records after confirmation.

---

## 5. Complete End-to-End Workflow Examples

| Workflow | Status | How to Execute |
| --- | --- | --- |
| **Real Estate:** Lead → Site Visit → Deal → Closure | **Built-in** (Real Estate template) | 1. Open **Enquiries** → create or select `Ananya Iyer` (`₹1.75 Cr`).<br>2. Click **Convert to Buyer + Site Visit & Booking**.<br>3. Open **Bookings** → **Kanban** → drag from `Shortlisted` → `Site Visit Scheduled` → `Price Negotiation` → `Token Paid (Won)`.<br>4. Automation creates an onboarding task in **Tasks**.<br>5. Track *Properties* in the included custom **Properties** object. |
| **Education:** Enquiry → Counselling → Admission → Fee tracking | **Built-in** (Education template) | 1. Open **Enquiries** → convert `Nikhil Joshi` to **Student** + **Admission**.<br>2. Open **Admissions** Kanban → move through `Counselled` → `Demo Attended` → `Docs Submitted` → `Enrolled (Won)`.<br>3. Open **Quotes** → create/open quote → add **Course** line item (`JEE 2-Year Classroom + Online`, `₹1,45,000`) + discount/GST.<br>4. Track batches in **Batches** and total fee revenue in **Analytics**. |
| **Clinic:** Patient enquiry → Appointment → Follow-up | **Built-in** (Clinic template) | 1. Open **Appointment Requests** → convert `Karan Kapoor` to **Patient** + **Treatment Plan**.<br>2. Open the **Patient** side panel → log a **Call** or **Meeting** and add a follow-up **Task** with a due date & reminder.<br>3. View upcoming procedures and follow-ups in **Calendar**. |
| **Retail:** Customer → Product → Quote → Sale | **Built-in** (Retail template) | 1. Create or open a **Customer** (`Pooja Agarwal`).<br>2. Manage SKU prices in **Products** (`Jaipuri Block-Print Gift Box`, `₹2,500`).<br>3. Create a **Quote** linked to the customer → add product line items with Qty, Discount %, and GST %.<br>4. Track order fulfillment in **Orders** Kanban (`Cart / Quote` → `Confirmed` → `Dispatched` → `Delivered (Won)`). |
| **Services / Agency:** Lead → Proposal → Deal → Task follow-up | **Built-in** (Services template) | 1. Convert `Tanvi Shah` from **Inbound Leads** to **Client Contact** + **Project**.<br>2. Move the project through `Discovery` → `Proposal Sent` → `Contract Review` → `Signed (Won)`.<br>3. Use **Automations** to auto-create onboarding tasks and `@mention` teammates in **Activity**. |

*Need something else (e.g., Fleet/Vehicle servicing)?* Start with a **Blank** workspace (or any template) and build your own custom object in **Customize → Objects & Fields**.

---

## 6. Analytics & Business Insights Explained

### 6.1 KPI Cards
- **Count:** Number of records matching the selected date range.
- **Sum:** Total of all valid numeric values in the chosen field (`₹` formatted in Lakh/Crore when currency).
- **Average:** Sum divided by the count of records that have a numeric value in that field.

### 6.2 Historical Pipeline Funnel
Unlike snapshot charts, the Pipeline Funnel uses **actual recorded stage transitions (`stageHistory`)**:
- Every record creation, inline edit, side-panel edit, Kanban drag-and-drop, lead conversion, and automation-driven stage change logs `{ stageId, enteredAt }`.
- **Distinct counting:** Each record is counted **once** per non-lost stage it actually reached—even if it moved backwards or revisited a stage.
- **Lost records with history:** Included in every non-lost stage they actually reached before being marked Lost.
- **Step conversion (`% step`):** `(reachedCount[i] / reachedCount[i - 1]) * 100`.
- **Single overall metric — `Win rate (won / all records)`:** `(wonCount / totalRecords) * 100` (includes open, won, lost, and unassigned records in the denominator).

**Legacy Records & Incomplete History Warning:**
If a record has no `stageHistory` (for example, created before stage-history tracking was added):
- Legacy **lost** records are counted in the **first funnel stage only**.
- Legacy non-lost records are counted in their **current stage only**.
- An amber banner warns: *"Historical stage data is incomplete for X legacy record(s). Legacy lost records are counted in the first stage only."*

### 6.3 LTV (Lifetime Value)
Configured in **Strategic → Editable LTV Rule**:
- **Sum related records mode (default):** Sums the `amountFieldKey` of all records in `sourceObjectId` (e.g. *Deals*) linked to the customer via `relationFieldKey` (e.g. `contact`). When **Only count Won pipeline stage** is ON, only Won deals are summed.
- **Direct field mode:** Reads the numeric value directly from `amountFieldKey` on the customer record itself.

### 6.4 Health Score (0–100)
Configured in **Strategic → Editable Health Score Rule** and clamped between `0` and `100`:
```
Score = Base Score
      + Recent Activity Bonus (if any activity in last N days)
      + High LTV Bonus        (if LTV ≥ High LTV threshold)
      - Open Ticket Penalty   (per linked ticket NOT in a closed stage)
```
Every customer card and **Customer Insights** box shows the exact breakdown pills (e.g., `Base: 50`, `Recent activity (14d): +20`, `High LTV: +25`, `Open tickets (1): -15`).

### 6.5 Segments & Goals
- **Segments:** Evaluate your configured filter rules against all records of the target object in real time.
- **Goals:** `percent = min(100, (current / target) * 100)`, where `current` is either record count or sum of the chosen value field.

---

## 7. Data Management, Backup & Recovery

### 7.1 CSV vs. Full JSON Backup

| Feature | Where | What It Includes | Use Case |
| --- | --- | --- | --- |
| **CSV Export / Import** | Object Table toolbar (**Export** / **Import**) | Visible fields for the **current object's records only** (validates numbers, emails, dates `YYYY-MM-DD` / `DD/MM/YYYY`, select options, and required fields). | Move contact/lead lists to/from Excel or Google Sheets. |
| **Full Workspace Backup (JSON)** | **Customize → Branding & Backup** | **Everything:** workspace branding & module toggles, objects, fields, pipelines, saved views, dashboard widgets, records & relationships, `stageHistory`, quote `lineItems`, tasks & reminders, activity logs (notes, calls, emails, meetings, attachment metadata), team members & roles, `@mentions`, automations, segments, goals, and LTV / Health / Lead Conversion rules. | Full backup, moving a setup to another workspace, or disaster recovery. |

### 7.2 Restoring Into a Fresh Workspace
1. Export a backup `.json` file from the source workspace.
2. Create or switch to the destination workspace.
3. Go to **Customize → Branding & Backup** → **Import backup file** and choose the `.json` file.
4. Review the validated summary preview (schema version, object, record, task, activity log, and team member counts).
5. Click **Apply configuration**.

**Cross-workspace ID remapping & safety:**
- Invalid or inconsistent JSON files are **rejected before touching your existing workspace**.
- During restore, fresh IDs are generated for objects, fields, team members, records, quote line items, tasks, activities, views, widgets, automations, goals, and segments—and all relations, assignees, linked tasks, and `@mentions` are remapped so **zero references point back to the source workspace**.
- `stageHistory` timestamps and entries are preserved intact.

### 7.3 Storage Errors & Corrupted Data Recovery
If browser `localStorage` fills up (`QuotaExceededError`) or saved JSON becomes corrupted:
- A red alert banner appears at the top of the workspace explaining the issue.
- **Corrupted data is never silently overwritten**—further writes are blocked, and an **Export raw backup** button lets you save the raw string before resetting storage.
- **Failed quota writes leave existing saved data intact.** Export a backup and remove unused records/workspaces before retrying.

---

## 8. Troubleshooting & Known Limitations

| Issue / Limitation | Explanation & Practical Solution |
| --- | --- |
| **Mock authentication only** | Passwords are not checked, and roles (`Admin`/`Manager`/`Member`) are mocked labels with no access control enforcement. |
| **`localStorage`-only persistence** | Data lives in a single browser/device profile. Quotas vary by browser (typically ~5–10 MB per origin). **Measured 5,000-record benchmark:** `5,002` deals with `stageHistory` + `501` activities used ~`4.02 MB` UTF-16 (`3.03 MB` export JSON). Always keep JSON backups. |
| **Mocked attachments** | No real files are uploaded or stored—only metadata (`name`, `sizeLabel`, `mime`). |
| **No real email / telephony / payments** | Call, email, and meeting entries are logged manually. There are no external integrations (WhatsApp, Gmail, Razorpay, etc.). |
| **No UI to edit lead conversion mappings** | `leadConversionConfig` is pre-seeded by templates and preserved on object rename/backup, but editing mappings requires a future UI screen. |
| **No workspace delete button in UI** | Workspaces can be created, switched, and reset, but not deleted through the interface. |
| **Incomplete funnel history warning** | Appears when records lack `stageHistory`. Move records through stages or create a fresh seeded workspace to track full history. |
| **Invalid CSV rows skipped** | Check the red error box in the **Import** dialog for exact row numbers and column issues (`email`, `number`, `date`, `select` option, or required field). |
| **Page looks blank after manual storage edit** | Check the red `role="alert"` banner, click **Export raw backup**, then clear `customed_crm_db_v1` in DevTools → Application → Local Storage and reload. |

---

## 9. Practical Testing Checklist

Use this checklist to verify the app end-to-end with dummy data:

- [ ] **Onboarding:** Click **Create an account** → answer all 3 questions → click **Use this** → confirm industry terminology and Indian sample data load.
- [ ] **Blank Workspace:** Create a new workspace → click **Start blank** → verify **only `Contacts`**, `0` records, and all 4 modules OFF.
- [ ] **Module Toggling:** In **Modules**, turn Operational, Analytical, Collaborative, and Strategic OFF and back ON → verify UI hides/restores cleanly without deleting data.
- [ ] **Custom Object & Views:** In **Customize → Objects & Fields**, create a custom object (with pipeline + a `date` field + a `relation` field) → drag it in the sidebar → verify **Table**, **Kanban**, and **Calendar** views all work.
- [ ] **Field Safety:** Try changing a `Text` field holding `"abc"` to `Number` → confirm it is blocked safely. Rename a field label → confirm existing record data stays intact.
- [ ] **Record Side Panel:** Edit fields, log a note with `@mention`, add a mocked attachment, add a task, and test **Delete** confirmation dialog (**Cancel** keeps record; **Delete** removes it).
- [ ] **Lead Conversion:** Open a Lead → click **Convert to [Contact] + [Deal]** → confirm linked Contact & Deal are created.
- [ ] **Quotes:** Open a Quote → add a Product line item → edit Qty / Discount % / Tax % → confirm `₹` Grand Total updates and persists.
- [ ] **Automations:** Move a Deal to Won → verify a task is created in **Tasks** and moving it again does **not** create a duplicate.
- [ ] **Analytics & Historical Funnel:** Open **Analytics** → reorder widgets via drag-and-drop → create a custom chart → test date-range filter → verify Funnel shows **Win rate (won / all records)** only (no Chained conversion) and tracks backwards/Lost transitions.
- [ ] **Strategic:** Open **Strategic** → edit `Base score` or toggle `Only count Won pipeline stage` → verify LTV & Health breakdown pills update both there and inside the customer's **Customer Insights** card.
- [ ] **Full Backup & Restore:** Export a backup JSON → import into a fresh blank workspace → confirm objects, records, relations, `stageHistory`, tasks, activities, `@mentions`, and team members survive a browser refresh (`F5`).
- [ ] **Light/Dark & Responsive:** Toggle Sun/Moon mode and check narrow-screen layout (~375px–768px) and `Ctrl+K` command search.
