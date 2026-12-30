# CustomCRM (Prototype)

A minimalist, metadata-driven CRM prototype built with React, TypeScript, Vite, Tailwind CSS, and `shadcn/ui`. Businesses in any industry can customize objects, fields, pipelines, views, terminology, branding, and CRM modules visually—without writing code.

> **Prototype Status:** There is **no backend server or real authentication**. All data is persisted locally in your browser via `localStorage` behind an async `ICrmRepository` abstraction (`LocalStorageRepository`), designed so it can later be swapped for Supabase/Postgres.

> **Full User Guide:** For a complete feature-by-feature walkthrough, customization guide, industry workflows, analytics formulas, and troubleshooting, see **[USER_GUIDE.md](./USER_GUIDE.md)**.

---

## Architecture Overview

- **Metadata-Driven UI:** Sidebar navigation, tables, Kanban boards, calendars, record detail side panels, forms, and dashboard charts all render dynamically from each workspace's configuration (`ObjectDefinition`, `FieldDefinition`, `PipelineStage`, `SavedView`, `DashboardWidget`).
- **Repository Layer (`src/repositories/`):** Every read/write goes through `ICrmRepository` with strict `workspaceId` scoping and `schemaVersion` migrations (`src/lib/migrations.ts`).
- **Four Toggleable CRM Modules:**
  - **Operational:** Sales/service pipeline, Support Tickets, and loop-safe If-This-Then-That Automations.
  - **Analytical:** Live Recharts dashboard (KPIs, Bar, Line, Pie, historical Pipeline Funnel with stage transition tracking), date-range filtering, drag-and-drop widget reordering, and a custom chart builder.
  - **Collaborative:** Shared activity timeline, `@mentions`, assignees, and mocked team roles.
  - **Strategic:** Configurable customer segments, editable Lifetime Value (LTV) & Health Score rules with transparent breakdowns, and Goals.
- **Route-Level Code Splitting:** Heavy feature routes (`Analytics`, `Strategic`, `Settings`, `Tasks`, `Automations`, `Team`) are lazy-loaded via `React.lazy`.

---

## Prerequisites

- **Node.js** 18+ (tested on Node v26)
- **npm** 9+

---

## Getting Started

```bash
# 1. Install dependencies
npm install

# 2. Start the development server
npm run dev
```

Open the URL printed in your terminal (typically `http://localhost:5173`).

### Other Commands

```bash
# Run unit & integration tests (Vitest)
npx vitest run

# Type-check and build for production
npm run build

# Preview the production build locally
npm run preview

# Run linter
npm run lint
```

---

## Demo Login & Onboarding

1. **Try Demo Workspace:** Click **Try demo workspace** on `/login` to skip onboarding and immediately explore a preloaded sample workspace with all four CRM modules enabled and fictional Indian data (`₹` Lakh/Crore, `DD/MM/YYYY`, IST).
2. **New User Onboarding:** Choose **Create an account**, enter a name & email (mock auth—no password verification), and answer three questions:
   - Field of work (Real Estate, Education/Coaching, Clinic, Retail/E-commerce, Manufacturing/B2B, Services/Agency, or Other)
   - Primary goals (multi-select; preselects modules)
   - Team size (*Just me* hides team collaboration by default)
3. Choose **Use this** to launch the recommended template with sample data, or **Start blank** for a minimal workspace containing **only Contacts**, zero records, and all modules disabled.
4. **Returning Users:** Your active session and workspace persist in `localStorage` across refreshes.

---

## Customizing Your Workspace (No Code)

- **Objects & Fields (`Customize → Objects & Fields`):** Create new custom objects (e.g. *Property*, *Vehicle*, *Student*), hide/reorder/delete objects with dependency warnings, add/edit/drag-reorder fields (10 field types including `relation`, `select`, `multi_select`, `currency`, `date`), and control visibility in Table / Detail / Create Form.
- **Pipelines & Terms (`Customize → Pipelines & Terms`):** Rename singular/plural CRM terms (e.g. *Deal* → *Admission*), enable/disable Kanban pipelines, edit stage names/colours/order, delete stages safely with fallback reassignment, and pick the default calendar date field.
- **Sidebar Navigation:** Drag any object directly in the left sidebar to reorder navigation.
- **Modules (`Modules`):** Turn Operational, Analytical, Collaborative, or Strategic ON/OFF anytime. Disabling a module hides its UI **without deleting its data**.
- **Global Search:** Press `Ctrl+K` (or `Cmd+K`) to jump to objects, records, or toggle Light/Dark mode.

---

## Backup Export & Import

Go to **Customize → Branding & Backup**:
- **Export configuration:** Downloads a versioned JSON backup containing **all workspace data**—branding, objects, fields, pipelines, saved views, dashboard widgets, records & relationships, `stageHistory`, quote line items, tasks & reminders, activity logs (notes, calls, emails, meetings, attachment metadata), team members & roles, `@mentions`, automations, segments, goals, and LTV / Health / Lead Conversion rules.
- **Import backup file:** Validates the JSON before applying. Malformed or inconsistent files are rejected without modifying your existing workspace. When importing into a different workspace, all IDs (workspace, objects, records, relations, tasks, activities, team members, mentions) are safely remapped so no references point back to the source workspace.

---

## Known Limitations

- **Browser `localStorage` Limits:** Storage quotas vary by browser and profile (typically ~5–10 MB per origin). Very large datasets (e.g. thousands of records with rich activity logs) can trigger `QuotaExceededError`. When storage is full or corrupted, the app displays an alert banner, blocks overwrites of corrupted data, and lets you export the raw backup before resetting.
- **No Backend / Real Authentication:** Login, roles, and team members are mocked locally. Do not store real customer PII or passwords.
- **Mocked Attachments:** Attachment entries store metadata only (`name`, `sizeLabel`, `mime`); binary files are not uploaded or stored.
- **Legacy Stage History:** Records created before `stageHistory` tracking existed show an incomplete-history warning on the Pipeline Funnel; legacy lost records are counted in the first stage only.
