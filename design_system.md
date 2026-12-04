# MAJOLIO Design System and Business Flows

Read this before touching the product. It is written for an AI or engineer joining the repo with no prior context. The business flows come first because they decide what the UI must show and which state transitions are legal. The visual system in Part 4 exists to serve those flows, not the other way around.

Source of truth is always the code. If this document and the code disagree, the code wins and this document gets fixed.

---

## 0. How to use this document

1. Read Part 1 and Part 2 before writing any screen or API route.
2. Find the flow you are changing, then check its side effects (status, ledger, notification, audit, permission).
3. Use only the tokens and components listed in Part 4. Do not invent colors, spacing, icons, or a parallel component.
4. Verify paths in Part 5 before assuming a file exists.

Hard rules from `AGENTS.md` still apply: schema changes only through Drizzle migrations, never migrate prod without explicit permission, no secrets in code, no em-dash, no AI slop.

---

## 1. Product and domain model

MAJOLIO is a connected business system for project-based service businesses. One organization owns the whole job:

```
Sales -> Projects -> Finance -> Books -> Reports
```

A won deal becomes a project. A project milestone becomes an invoice. A payment becomes a journal entry. A report reads the same ledger. Nothing is re-entered between modules.

Not a generic project tool (money is first-class). Not a full ERP (no manufacturing, inventory, payroll). Labour cost is not in the system yet, so profitability is labour-blind.

### 1.1 Core entities

| Domain | Main tables | Notes |
| --- | --- | --- |
| Tenancy | `organizations`, `memberships`, `invites`, `memberRoleTemplates`, `memberRoleTemplatePermissions`, `memberPermissions` | Every business row carries `organizationId` except child rows, which inherit via the parent FK |
| Identity | `user`, `session`, `account`, `verification` | Better Auth |
| Sales | `clients`, `contacts`, `deals`, `dealContacts`, `dealMembers`, `activities`, `quotations`, `quotationLineItems`, `quotationPaymentTerms` | `deal.stage` drives the pipeline |
| Projects | `projects`, `projectMembers`, `projectRoles`, `phases`, `projectTasks`, `taskDependencies`, `taskComments`, `budgets`, `budgetItems` | Project is the spine between sales and finance |
| Finance | `invoices`, `invoiceItems`, `payments`, `expenses`, `expenseProjects`, `otherIncomes`, `cashAccounts`, `cashTransactions`, `transfers`, `vendors`, `vendorTypes` | Invoice status is separate from payment rows |
| Accounting | `accounts`, `accountClasses`, `accountGroups`, `categories`, `manualEntries`, `manualEntryLines`, `manualEntryTemplates`, `assets`, `assetTransactions` | The journal is derived, see 2.10 |
| Governance | `documentShares`, `signatureRequests`, `signatures`, `auditLog`, `notificationOutbox`, `notifications`, `notificationRules`, `notificationPreferences` | |
| Billing | `subscriptions`, `subscriptionInvoices`, `planPrices` | Duitku is the payment provider |

### 1.2 Actors and permissions

Five role templates ship: Owner, Manager, Member (default), Sales, Finance. Roles are not `"admin"` or `"member"` strings. A membership points at a role template, and that template has per-feature `canAccess` plus a `visibility` of `own`, `team`, or `all`.

`FEATURE_PERMISSIONS` (24 keys, `lib/api/permissions.ts`):

```
dashboard, clients, deals, quotations, projects, tasks, calendar, budgets,
invoices, approvals, expenses, assets, other_income, vendors, bank_cash,
chart_of_accounts, journal, cash_flow, profitability, reports, members,
profile, billing, notifications
```

Gates on every server call:

1. `withAuth` validates the session and membership, then validates `organizationId` from the query string only.
2. `requireOrgAccess(organizations, organizationId)` confirms the user belongs to the org.
3. `requirePermission(feature, userId, organizationId, minimumVisibility?)` checks feature access and scope.
4. `requireAccess(feature, userId, organizationId, { mutates: true })` is the write variant.

Row scope rules:

- `own` narrows deals to `deals.assignedTo` and `dealMembers`, and documents to `projects.projectManagerId` and `projectMembers`.
- Never trust an org id from the body or headers.
- Pre-fetch with `and(eq(id), eq(organizationId))` before update or delete, return 404 if missing.

The privilege ceiling (`lib/api/privilege-ceiling.ts`) stops an actor from granting a feature or visibility above their own. Member role changes also enforce a self-role guard and a last-owner guard.

---

## 2. Business flows

Each flow lists the trigger, the steps, the data written, the side effects, and where the UI lives. Notifications, audit writes, and ledger effects are part of the flow, not decoration.

### 2.1 Signup, login, onboarding

Trigger: visitor registers or accepts an invite.

Steps:

1. `register` or `login` via Better Auth (`app/[locale]/(auth)`). Google social login and email/password are supported. Forgot and reset password use a token link.
2. A user with no organization is redirected to `onboarding/organization`.
3. Step 1 `onboarding/organization`: organization name, industry, size, optional address, phone, email, website, NPWP, logo. Slug is generated from the name.
4. Step 2 `onboarding/about-you`: how the buyer heard about the product and their biggest challenge. Stored as user preferences.
5. Step 3 `onboarding/invite-team`: optional email invites with a pre-assigned role template. Invited users go through `invitation/[token]` and `set-password`.
6. `post-auth` routes the user into the app at `/[organizationId]/dashboard`.

Multi-organization:

- A user can belong to many organizations. The header `OrgPicker` switches orgs.
- The URL segment accepts an id or a slug. `proxy.ts` resolves a slug to the org id and sets `x-resolved-org-id` plus `x-original-slug`.
- Read it with `useOrgParam()` and `useOrgSlug()` from `components/org-param-provider`. Never read the raw `[organizationId]` param.
- `last_org_id` cookie remembers the last org.

UI: `app/[locale]/(account)/onboarding/*`, `components/onboarding-step-indicator.tsx`.

### 2.2 Members, invitations, roles

Trigger: Owner or Manager invites a person or changes a role.

Steps:

1. Invite requires the `members` permission. An invite row stores email, role template, and token.
2. The invitee opens the email link, sees the org, accepts or declines. Accept creates a membership and default permissions from the role template.
3. Owner or Manager edits a member's role and per-feature access on `org-members/roles`.
4. Permission changes are validated against the actor's privilege ceiling. The last owner cannot be removed or demoted.

Data: `invites`, `memberships`, `memberPermissions`, `memberRoleTemplates`.

Side effects: audit `member.role_changed`, `member.removed`, `role_template.permissions_changed`; notifications `member_invited`, `member_joined`.

UI: `org-members`, `org-members/roles`, `components/settings/*`, invite dialogs.

### 2.3 Clients, contacts, deals (CRM-lite)

Trigger: sales user starts working a lead.

Steps:

1. Create a client. `clientType` is `organization` or `individual`. A client of type organization is the customer company, not the MAJOLIO tenant.
2. Add contacts under the client. Log activities (call, meeting, note) against client, contact, or deal.
3. Create a deal with client, title, value, expected close date, assigned owner, and optional contacts and team members.
4. Move the deal through the kanban pipeline:
   `lead -> follow_up -> quotation -> negotiation -> won | lost`.
5. Assigning a user also inserts a `dealMembers` row, so the deal is visible to them under `own` scope.

Data: `clients`, `contacts`, `activities`, `deals`, `dealContacts`, `dealMembers`.

Side effects: audit `deal.updated`, `deal.deleted`; notifications `deal_created`, `follow_up_reminder`, `deal_won`, `deal_lost`.

UI: `clients`, `clients/[clientId]`, `deals`, `deals/[dealId]`, `components/sales/*`. Pipeline is drag and drop with optimistic update.

### 2.4 Quotation lifecycle

Trigger: sales user sends a quote.

Statuses (`quotation_status`): `draft -> sent -> accepted | declined | expired`.

Steps:

1. Create a quotation, usually from a deal and client. Add line items, tax, discount, payment terms, notes, terms and conditions.
2. Optional e-signature setup: signature mode and signatories. NPWP and PPh withholding are supported.
3. Send. Status becomes `sent`, `sentAt` is set, a notification is emitted, and a public share link can be generated.
4. The client opens the public share page, reviews, and may sign.
5. Accepting a quotation:
   - Requires status not expired.
   - Sets `acceptedAt`, locks line items and payment terms, and blocks financial edits.
   - Auto-declines the other active quotations for the same deal.
   - Syncs the deal to `won` and copies the quotation total into the deal value. If the deal is already won, only the value is synced.
   - Cancels pending signature requests on the declined quotations.
6. `declined` and `expired` also cancel pending signature requests. Reverting an accepted quotation is possible only if downstream rules allow it; line items and terms are locked while accepted.

Data: `quotations`, `quotationLineItems`, `quotationPaymentTerms`, `signatureRequests`, `documentShares`.

Side effects: notifications `quotation_sent`, `quotation_accepted`, `quotation_declined`, `quotation_expired`; audit `quotation.deleted`; share audit.

UI: `quotations`, `quotations/new`, `quotations/[quotationId]`, `quotations/[quotationId]/edit`, public `share/quotation/[token]`, `components/sales/quotation-*`, `components/shared/signature-*`.

### 2.5 Deal won to project

There are two real paths. Know both before changing either.

Path A, automatic: `PATCH /api/deals/[dealId]` when stage transitions to `won`.

1. Sets `wonAt`.
2. Inside the same transaction, inserts a project if the deal has none:
   `organizationId`, `dealId`, `clientId`, `name = deal.title`, `status = planning`.
3. Emits `deal_won` and cleans stale deal notifications.
4. Un-winning is blocked when a non-draft invoice references the deal or its project. The user must cancel the invoice first.

Path B, guided: `WinDealDialog` (`components/sales/win-deal-dialog.tsx`).

1. Loads active quotations for the deal (`draft` or `sent`). The step indicator shows Quotation then Project only when a quotation exists.
2. If a quotation is selected, it is marked accepted and the other active quotations are declined.
3. Project step offers create, connect an existing project, or skip.
4. Create project posts a project linked to the deal. Connect links an existing project to the deal, unlinking any previous project.
5. Marking won calls the deal PATCH. Create and connect paths include rollback if a later step fails.
6. `onComplete` refreshes data and closes.

Data: `projects` (with an initial `Phase 1`), `projectMembers` for the PM role, `dealMembers`.

Side effects: project creation emits `project_created`. Audit records the deal update.

UI: `deals` kanban drop on `won` opens the dialog, `deals/[dealId]`, `components/sales/win-deal-dialog.tsx`, `connect-deal-dialog.tsx`, `connect-project-dialog.tsx`.

### 2.6 Project delivery

Trigger: a project exists, from a won deal or manual creation.

Status (`project status`): `planning`, `active`, `on_hold`, `completed`, `cancelled`. Terminal statuses are `completed`, `cancelled`, `on_hold`; a terminal status derives `completedAt` because the profitability engine relies on it. An explicit `completedAt` is rejected on a non-terminal status.

Steps:

1. Create project with client, optional deal, project manager, dates, color.
2. A default `Phase 1` is inserted.
3. Add phases. Reorder them. Phases carry milestones and tasks.
4. Add tasks and milestones (`taskType`: task, milestone) with priority (`low`, `medium`, `high`, `urgent`), assignee, dates.
5. Add dependencies with type `finish_to_start`, `start_to_start`, `finish_to_finish`, or `start_to_finish`.
6. Comment on tasks. Attach files to project, phase, task, and client.
7. Track presentation in kanban, task list, or timeline.
8. Share a live client timeline through a public token. The client sees progress without logging in.
9. Budget: create an open budget with line items. Expenses link to budget items. Closing a budget blocks new spend against it.
10. Budget vs actual compares budget items with real expenses.
11. Profitability per project comes from the ledger, see 2.11.

Data: `projects`, `phases`, `projectTasks`, `taskDependencies`, `taskComments`, `budgets`, `budgetItems`, `timelineShares`.

Side effects: notifications `project_created`, `phase_completed`, `milestone_due`, `project_at_risk`, `task_due`, `task_assigned`, `project_due`; audit on member changes and deletion.

UI: `projects`, `projects/[projectId]`, `tasks`, `tasks/share`, `budgets`, `budgets/[budgetId]`, `budgets/new`, `profitability/[projectId]`, `components/projects/*`, `components/timeline/*`.

### 2.7 Expenses, vendors, and budget link

Trigger: a user records a cost.

Steps:

1. Create an expense with number `EXP-YYYY-NNN`, date, amount, tax, category, vendor, notes, attachments.
2. `expenseType` is `direct` or `indirect`.
   - `direct` requires at least one project allocation and the allocations must sum to the amount.
   - Category group must match the type: direct uses `Direct Project Cost`, indirect uses `Operating`, `Other`, or `Tax`.
3. Optional `budgetItemId`. The budget must be `open`. Closing a budget blocks the write.
4. `paid` plus `paidToCashAccountId` records the cash side. Unpaid expenses form accounts payable.
5. Idempotency key prevents duplicate creation.
6. Date is checked against the organization's book lock date.
7. Vendor and vendor type records group payables and contact data. Vendor aging uses unpaid expenses.

Data: `expenses`, `expenseProjects`, `fileAttachments`, `vendors`, `vendorTypes`, `vendorContacts`.

Side effects: expense becomes a journal leg in 2.10; affects budget actual and project profitability; audit `expense.deleted`.

UI: `expenses`, `vendors`, `vendors/[vendorId]`, `components/finance/expense-dialog.tsx`, `components/shared/upload-file-section.tsx`.

### 2.8 Invoices and payments

Trigger: a project milestone or quotation is ready to bill.

Statuses (`invoice_status`): `draft -> sent -> paid | overdue`, plus `cancelled`. `paid` is only reached through a payment, never by a plain status edit.

Creation:

1. `invoices/new` or quick action. Invoice number `INV-YYYY-NNN` is generated under an advisory lock.
2. Optional `quotationId`. The quotation must exist in the org and be `accepted`.
3. `mode` is `build` (line items) or `upload` (a document uploaded as the invoice). `build` computes subtotal, tax (PPN), total, and optional PPh withholding.
4. Line items can point at a revenue category. The account is snapshotted onto the line at save time, so later category changes do not rewrite posted revenue.
5. `draft` can be edited. `sent` sets `sentAt` and can be shared publicly.
6. A paid invoice is immutable. Do not edit it; record a reversal instead.

Payments:

1. `POST /api/invoices/[invoiceId]/payments` records a payment against the net receivable (gross minus PPh withheld).
2. Rejects draft or cancelled invoices, zero or negative amounts, and overpayment beyond outstanding.
3. Payment date is checked against the book lock date.
4. Multiple partial payments are allowed. The invoice becomes `paid` once collected reaches net receivable.
5. PPh withheld is realized only when the invoice is fully collected. The journal posts the withholding leg on the completion date.
6. Reversal deletes the payment and returns the invoice to unpaid. Audit `invoice.payment_recorded`, `invoice.payment_reversed`.

Cancelling:

- Cancelling an invoice sets `status = cancelled`, cancels pending signature requests, and is blocked from being undone by ordinary edit.

Data: `invoices`, `invoiceItems`, `payments`, `documentShares`, `signatureRequests`.

Side effects: notifications `invoice_sent`, `invoice_paid`, `invoice_overdue`; audit `invoice.posted`, `invoice.status_changed`, `invoice.payment_recorded`, `invoice.payment_reversed`; journal legs in 2.10; AR aging and cash flow.

UI: `invoices`, `invoices/new`, `invoices/[invoiceId]`, `invoices/[invoiceId]/edit`, public `share/invoice/[token]`, `components/finance/invoice-*`, `components/shared/payment-*`.

### 2.9 Other income, bank and cash

Other income:

1. Number `INC-YYYY-NNN`, date, amount, category (income), optional due date.
2. `paid` requires a cash account.
3. Recognition is accrual on `incomeDate`, not on receipt. The AR bridge posts an accrual leg and a settlement leg.
4. Income generated by asset disposal is excluded from other income recognition because the disposal entry books its own proceeds.

Bank and cash:

1. Create cash accounts (bank, cash, e-wallet) with opening balance.
2. Transactions and transfers move money between accounts.
3. Opening balance is posted as a journal plug, with Paid-in Capital preferred as the counter account.
4. Cash accounts are blocked from deletion when linked invoices or expenses exist.

Cash flow forecast:

1. Actual cash comes from journal cash legs.
2. Expected cash comes from outstanding invoices (`sent`, `overdue`, using payment terms), unpaid expenses, other income, and manual cash entries.
3. It is a forecast, not the accounting cash flow statement. The statement lives in Reports.

UI: `other-income`, `bank-cash`, `bank-cash/[accountId]`, `cash-flow`, `cash-flow/detail`.

### 2.10 Accounting: chart of accounts, journal, manual entries, assets

Chart of accounts:

- Three levels: account class, account group, account.
- System accounts are keyed by `systemKey`: `ar`, `cash`, `sales_revenue`, `vat_output`, `pph_withheld`, and others. Categories map to accounts.
- Setup is seeded. Users manage classes, groups, and accounts.

Journal derivation (virtual, `lib/services/journal/get-journal.ts`):

| Source | Posting |
| --- | --- |
| Invoice | Dr AR gross, Cr revenue per line (snapshot account), Cr VAT output |
| Payment | Dr cash, Cr AR; when fully collected, Dr PPh withheld, Cr AR |
| Expense | Dr expense/category account, Cr cash if paid, else Cr AP |
| Other income | Accrual leg on income date, settlement leg on receipt |
| Asset | Acquisition, monthly depreciation, revaluation, disposal sale/removal |
| Manual entry | Posted lines from `manualEntries` |
| Opening balance | Cash opening plug |

Every line carries `sourceType`, `sourceId`, reference number, date, account group, and whether it touches a cash control account. An expense whose category has no backing account is reported as a post failure, not silently dropped.

Manual entries:

1. Draft a balanced entry with at least two lines.
2. `publish` moves `draft -> posted`. Only drafts can be published, and an entry needs at least one line.
3. `reverse` creates the offsetting entry. Audit `manual_entry.published`, `manual_entry.reversed`.
4. Templates speed up recurring entries.

Assets:

1. Create an asset with acquisition method `purchased`, `grant`, or other, cost, residual value, useful life months, monthly depreciation.
2. A purchased asset can create an expense for acquisition. A disposal sale can create other income.
3. Depreciation posts monthly until the useful life is exhausted.
4. Revaluation and disposal are recorded as asset transactions. Financial fields lock after a revaluation or disposal; reverse the event to edit.

Period lock:

- `organizations.lockDate` is the books-closed date. Any transaction dated before it is rejected by `assertDateNotLocked`. This applies to payments, expenses, other income, manual entries, and asset transactions.

UI: `chart-of-accounts`, `journal`, `assets`, `assets/[assetId]`, `components/accounting/*`, `components/finance/*`.

### 2.11 Profitability and cash-flow intelligence

Profitability (`lib/services/profitability.ts`):

- Reads the ledger, not module totals. Revenue and direct cost come from posted journal lines dated up to the as-of cutoff. Forward-dated rows are not actuals.
- Committed cost is optional and comes from open commitments.
- Overhead pool is org-wide un-attributed `operating_expense`, spread across projects by an allocation driver. The driver base stays org-wide even when the member only sees their own projects, so a project's share is stable.
- Labour is not included. Do not claim true profit.
- Visibility: `own` narrows returned projects and committed scope, but not the driver base. An org-level residual keeps the identity closed.
- Settings are per org (`profitability-settings`), including driver preference and overhead projection mode/rate.

Cash flow (`lib/services/cash-flow.ts`):

- Visibility `own` scopes to the member's projects.
- Summary distinguishes outstanding, paid, expected vs actual expenses, expected vs actual other income, and manual cash in/out.
- Monthly series supports a forecast view.

UI: `profitability`, `profitability/[projectId]`, `cash-flow`, `cash-flow/detail`, dashboard widgets.

### 2.12 Reports and sharing

Eleven reports (`lib/services/reports/catalog.ts`):

Accounting group:
- `profit-loss`
- `balance-sheet`
- `cash-flow-statement`
- `general-ledger`

Finance operations group:
- `cash-flow` (forecast)
- `profitability-breakdown`
- `profitability-projection`
- `wip-unbilled`
- `invoice-aging`
- `tax-summary`
- `vendor-aging`

Each report declares params (date range, as-of, project, client, vendor, account, statuses) and orientation. Report access is plan gated by `reportIds`.

Sharing:

1. A report or document can be shared with a token. Tokens are HMAC-SHA256 signed with `SHARE_RENDER_SECRET` and compared with `timingSafeEqual`.
2. Shares can be revoked, rotated, and can expire.
3. Share snapshots keep the shared output stable.
4. Public pages render without login: invoice, quotation, report, timeline. PDF endpoints are public when the token is valid.
5. Audit `share.create`, `share.revoke`, `share.rotate`.

UI: `reports`, `reports/[reportId]`, public `share/*`, `components/reports/*`, `components/shared/share-*`.

### 2.13 Approvals and signatures

Trigger: a document needs internal approval or a client signature.

Steps:

1. A signature request is created for a quotation or invoice, with signatories and signature mode.
2. State is `pending -> approved | rejected | cancelled`.
3. Bulk requests are supported.
4. Approve stores the signature image and updates the document `signatureState`.
5. Reject or cancel cancels the remaining pending requests.
6. Signature management lives in org settings for stored signatures.

Data: `signatureRequests`, `signatures`, document `signatureState`.

Side effects: notifications `signature_requested`, `signature_approved`, `signature_rejected`; approval completion is allowed even in read-only mode.

UI: `approvals`, `components/shared/signature-*`, `components/shared/manage-signatures-dialog.tsx`.

### 2.14 Notifications

Architecture:

```
emit(event) -> notification_outbox (pending)
  -> processPendingOutbox (lock with skipLocked)
  -> handleNotification (resolve recipients, apply rules)
  -> notifications rows (+ email when enabled)
```

- `EMAIL_NOTIFICATIONS_ENABLED = false`. In-app only for MVP.
- Recipients are resolved by feature permission and visibility, then org rules and per-user overrides.
- Daily checks run once per Jakarta day, claimed atomically on `organizations.lastDailyCheckAt`. Checks: follow-up reminders, milestone due, projects at risk, invoice overdue, quotation expired, task due, project due, event due.
- Two triggers: client visit (`DailyCheckTrigger`) and Vercel cron `/api/cron` at 01:00 with a secret.
- `NOTIFICATION_EVENT_TYPES` is the single registry (`lib/notification-definitions.ts`). Do not hardcode event names elsewhere.
- Required security events (for example `login_alert`) cannot be disabled.

UI: `org-notifications`, `user-notifications`, `user-notifications/settings`, `components/notifications/*`.

### 2.15 Billing and entitlements

Plans: `starter`, `growth`, `pro`. Trial is 14 days on `pro`.

Plan features add up:

- Base: dashboard, calendar, clients, deals, quotations, projects, tasks, budgets, invoices, expenses, other_income, profitability, approvals, reports, members, profile, billing, notifications.
- Growth adds: vendors, bank_cash, cash_flow.
- Pro adds: assets, chart_of_accounts, journal.

Reports are gated the same way. Starter has 5 finance reports; Growth adds cash-flow and vendor-aging; Pro adds the four accounting reports.

Lifecycle:

1. Trial starts on pro.
2. Checkout creates a Duitku subscription and redirects. `billing/return` reconciles.
3. Webhook `/api/webhooks/duitku` updates subscription state. It is not user-authenticated and must stay idempotent.
4. Status: `trialing`, `active`, `past_due`, `canceled`, `expired`, `comped`. Grace is 7 days.
5. Read-only mode blocks mutations but keeps reads, exports, sharing, approvals, auth, billing, webhooks, cron, and onboarding working.
6. Seats have soft limits. Over-seat shows a banner, not a hard block.

UI: `billing`, `billing/return`, `components/billing/*`, `lib/billing/plans.ts`, `lib/services/entitlements.ts`.

### 2.16 Public share surfaces

Public pages under `app/[locale]/(public)/share` render invoice, quotation, report, and timeline by token. They must:

- Work without a session.
- Stay scoped to the token's organization and document.
- Respect revocation and expiry, showing a gone state when invalid.
- Expose PDF through the matching public route.

---

## 3. End-to-end spine

```
Deal (lead -> ... -> won)
  |
  | WinDealDialog or deal PATCH
  v
Project (planning/active)
  |-- phase -> milestone/task -> comment
  |-- budget (open) -> budget items
  |-- expense (direct) -> budget actual + profitability
  |-- accepted quotation (optional source)
  v
Invoice (draft -> sent -> paid/overdue/cancelled)
  |-- payment (partial, PPh withholding)
  v
Journal (derived: AR, revenue, VAT, cash, PPh, expense, AP)
  v
Reports (P&L, balance sheet, cash flow, GL, aging, tax, WIP)
```

Branches:

- Expense: direct or indirect -> ledger -> budget and profitability.
- Other income: accrual on income date -> AR bridge -> cash on receipt.
- Asset: acquisition -> monthly depreciation -> revaluation or disposal -> ledger.
- Manual entry: draft -> posted -> reverse.
- Period lock blocks any back-dated write, including payments.

---

## 4. Design system reference

This part is deliberately terse. It tells you what exists so you do not build a parallel system.

### 4.1 Stack and tokens

- Tailwind CSS v4, CSS-first. No `tailwind.config` file. Tokens live in `app/globals.css`.
- shadcn style `radix-luma`, RSC on, base color neutral, CSS variables on, icon library Hugeicons.
- All colors are OKLCH. Never hardcode a color. Use token classes: `bg-background`, `text-foreground`, `bg-primary`, `text-muted-foreground`, `border-border`, `ring-ring`, `bg-card`, `text-destructive`.
- Radius: `--radius: 0.625rem`. Scale: sm 0.6x, md 0.8x, lg 1x, xl 1.4x, 2xl 1.8x, 3xl 2.2x, 4xl 2.6x.
- Primary is a blue at `oklch(0.5635 0.2408 260.82)`. Dark background is `oklch(0.13 0.02 250)`. Chart range `--chart-1..5` is a blue ramp.
- Fonts: Figtree (`--font-sans`, `font-sans`), Geist Mono (`--font-mono`) for data.
- Dark mode is class based: `@custom-variant dark (&:is(.dark *))`, driven by `next-themes`. An inline script prevents flash.
- Print and PDF overrides target `[data-app-shell]`, `[data-app-content]`, `[data-app-main]`, `[data-app-card]`, `.no-print`, `.print-only`, `.print-full-width`.

### 4.2 Typography and spacing

| Element | Class |
| --- | --- |
| Page title | `text-2xl font-semibold tracking-tight` |
| Card title | `font-heading text-base font-medium` |
| Stat value | `text-2xl font-bold` |
| Muted text | `text-sm text-muted-foreground` |
| Sidebar section label | `text-[11px] leading-none font-medium tracking-wide uppercase` |
| Page container | `space-y-6` |
| Card padding | `p-4 lg:p-6` |
| Buttons, cards, stat cards | `rounded-4xl` |
| App shell content card | `rounded-2xl` |

### 4.3 App shell

- `[locale]/(app)/layout.tsx`: server guard redirects to `/login?reason=session_expired` or `/onboarding/organization`.
- Shell: `flex h-screen bg-muted/30 pt-3 lg:pt-3`.
- Content card: `h-full overflow-auto rounded-2xl bg-muted/80 border p-4 lg:p-6 flex flex-col`.
- Sidebar (`components/layout/sidebar-wrapper.tsx`): fixed, inline width `collapsed ? "4rem" : "12rem"`. Collapsed state in cookie `sidebar_collapsed`; expanded sections in `localStorage` key `sidebar_expanded_sections`. Active item uses `bg-primary text-primary-foreground border-l-2 border-primary rounded-l-none font-medium`. Mobile uses a `Sheet` at `w-64`.
- Header (`components/layout/header.tsx`): `no-print flex h-10 items-center px-4 lg:px-5`. Contains MobileSidebar, SidebarTrigger, OrgPicker, QuickActions, ThemeToggle, NotificationPopover, UserMenu.
- Skip link and `main#main-content` exist. Keep both.
- Sidebar order: Home, Sales, Projects, Finance, Accounting, Reports, Organization. Items are gated by `requiredPermission` and plan entitlement locks.

### 4.4 Components

`components/ui/` primitives:

```
alert, alert-dialog, attachment-popover, avatar, badge, breadcrumb, button,
calendar, card, chart, checkbox, command, confirm-dialog, date-picker, dialog,
dropdown-menu, info-banner, input, input-group, label, money-input,
month-year-picker, multi-select-filter, navigation-menu, phone-input, popover,
progress, radio-group, scroll-area, select, separator, settings-card, sheet,
sidebar, sidebar-card, skeleton, sonner, stat-card, stat-card-classes, switch,
table, tabs, textarea, tooltip
```

Subdirectories: `data-table/`, `kanban/`, `skeletons/`.

Shared building blocks: `components/shared/*` for empty state, query error state, attachment card, document header, signature pieces, share toolbar, file picker, form sidebar, payment terms editor.

Layout building blocks: `components/layout/page-header.tsx`, `breadcrumbs.tsx`, `error-fallback.tsx`, `quick-actions.tsx`.

Key component contracts:

- `Button`: variants `default`, `outline`, `secondary`, `ghost`, `destructive`, `link`; sizes `xs`, `sm`, `default`, `lg`, `icon`, `icon-xs`, `icon-sm`, `icon-lg`. `rounded-4xl`, tall default `h-9`.
- `Card`: `rounded-4xl`, `shadow-md`, `ring-1 ring-foreground/5`, padding from the card, not the caller. `CardTitle` uses `font-heading`.
- `DataTable`: columns with `id`, `header`, `cell`, optional `sortable`, `align`; sorting, search, toolbar children, pagination, loading, empty props, row click, expanded row.
- `StatCard`: label, value, icon, icon color, trend, detail, tooltip, clickable. Sizes `sm`, `md`, `lg`. Use `StatRow` for a row.
- `WidgetCard`: dashboard sizes `HERO`, `WIDE`, `STANDARD`, `TALL`; handles loading and empty states. Grid is `lg:grid-cols-4 grid-flow-dense`.
- `PageHeader`: title, description, actions as children, optional back link.
- `EmptyState`: icon, title, description, action.
- `SettingsCard`: icon, title, description, actions, content.
- `Dialog` pattern: `<Dialog><DialogContent><form className="min-w-0 space-y-6">`.
- `ConfirmDialog` and `AlertDialog` for destructive actions.

### 4.5 Icons

- Hugeicons only. Do not mix icon libraries.

```tsx
import { HugeiconsIcon } from "@hugeicons/react";
import { XIcon } from "@hugeicons/core-free-icons";

<HugeiconsIcon icon={XIcon} className="h-4 w-4" strokeWidth={1.5} />
```

- `strokeWidth` 1.5 default, 2 for action or menu icons.
- Module icons live in `MODULE_ICONS` (`lib/constants/module-icons.ts`), keyed by `FeaturePermission`. Sidebar, permissions, dashboard widgets, quick actions, and account-source pills read from it. Do not pick a new module glyph ad hoc.
- The record is exhaustive on purpose. Adding a permission without an icon fails the build.

### 4.6 Page patterns

| Pattern | Structure |
| --- | --- |
| List | `div.space-y-6 > PageHeader > Card/CardContent` or `DataTable` |
| Detail | `PageHeader` with `backHref` > `grid gap-6 lg:grid-cols-3` |
| Form | `PageHeader > Card > form`, optional `FormSidebar` for notes and attachments |
| Settings | `SettingsCard` stack, often two columns |
| Dashboard | `DashboardStatCards` then `DashboardWidgets`, both permission gated |
| Document | `DocumentHeader`, line items, totals, signature and share controls, print hooks |

### 4.7 Loading, empty, error

- Every `(app)` route has a `loading.tsx` that returns the matching skeleton.
- Skeletons live only in `components/ui/skeletons/`, imported from the barrel. `scripts/check-skeletons.mjs` fails the lint if a `*Skeleton` is defined under `app/**` or raw `animate-pulse` plus `bg-muted` appears outside the skeleton kit.
- Empty: `EmptyState`, or `DataTable` empty props.
- Error: `QueryErrorState` in-page, plus route-level `error.tsx`, `not-found.tsx`, `forbidden.tsx`, `unauthorized.tsx`, `global-error.tsx`.
- Never ship a page without loading, empty, and error states.

### 4.8 Forms, dates, money, i18n

- No react-hook-form or formik. Forms use manual `useState` plus a `fieldErrors` record, then `mutateAsync`.
- Zod schemas live in `lib/validations/*`. Client imports types only. Server validates.
- Field error: `<p className="text-sm text-destructive">{fieldErrors.name}</p>`.
- Date-only columns use `YYYY-MM-DD` strings. Use `dateStringSchema(label)` from `lib/validations/date.ts`. Never use `.toISOString()` for a date-only field. Send with `format(date, "yyyy-MM-dd")`. Parse by splitting `"T"` and `"-"`, or transform in the `queryFn`.
- Timestamps use ISO strings and `z.string().datetime()`.
- Money helpers live in `lib/utils/money.ts` and formatters in `lib/format-currency.ts`. Do not hand-roll rounding.
- i18n uses next-intl, locales `en` and `id`, locale prefix `as-needed`. Navigate with `Link`, `useRouter`, `usePathname` from `i18n/navigation.ts`. Landing and legal pages are translated; most app UI is hardcoded English.

### 4.9 Data fetching

- Client helpers in `lib/api/client.ts`: `fetchAPI`, `postAPI`, `patchAPI`, `putAPI`, `deleteAPI`, `postFormDataAPI`.
- API envelope: success `{ success: true, data }`, error `{ error, message?, details? }`.
- Unwrap in hooks: `const res = await fetchAPI<ApiSuccessResponse<T>>(...); return res.data`.
- Hooks live in `hooks/api/useX.ts`, one file per domain, `"use client"`.
- Query keys are centralized in `lib/api/query-keys.ts`. Mutations invalidate list and detail keys and toast with Sonner.
- `QueryProvider` defaults: `staleTime` 5 minutes, `refetchOnWindowFocus` true, `retry` 1, global error toast.
- The client emits `majolio:write-failed` on network or outage failures.

### 4.10 Anti-patterns

| Do | Do not |
| --- | --- |
| Use token classes | Hardcode colors or spacing |
| Use Hugeicons and `MODULE_ICONS` | Mix icon libraries or invent a module glyph |
| Use `useOrgParam()` and `useOrgSlug()` | Read raw `[organizationId]` |
| Put skeletons in the kit | Define a skeleton under `app/**` |
| Unwrap `response.data` in hooks | Leak the API envelope into components |
| Use `dateStringSchema` | Use `.datetime()` or `.toISOString()` for date-only |
| Add loading, empty, error states | Ship a page without them |
| Add `sr-only` labels on icon-only buttons | Leave icon buttons unlabeled |
| Gate writes with permission checks | Trust an org id from the body |
| Write audit rows inside the transaction | Audit outside the tx |

---

## 5. File map

Use these paths to verify behavior before changing it.

| Concern | Path |
| --- | --- |
| Product scope | `docs/PRD.md` |
| Frontend rules | `docs/frontend-guide.md` |
| Backend rules | `docs/backend-guide.md` |
| DB workflow | `docs/db-workflow.md` |
| Tokens and print | `app/globals.css` |
| App shell | `app/[locale]/(app)/layout.tsx`, `app/[locale]/(app)/[organizationId]/layout.tsx` |
| Routing and locale | `proxy.ts`, `i18n/routing.ts`, `i18n/navigation.ts` |
| Permissions | `lib/api/permissions.ts`, `lib/api/centralized-permission.ts`, `lib/api/privilege-ceiling.ts`, `lib/api/row-scope.ts` |
| Auth | `lib/auth.ts`, `lib/api/auth.ts`, `lib/server-session.ts`, `lib/auth-client.ts` |
| API helpers | `lib/api/errors.ts`, `lib/api/client.ts`, `lib/types/api.ts` |
| Validation | `lib/validations/*` |
| Data schema | `db/schema/*`, relations in `db/schema/index.ts` |
| Deal to project | `app/api/deals/[dealId]/route.ts`, `components/sales/win-deal-dialog.tsx` |
| Quotation lifecycle | `app/api/quotations/[quotationId]/route.ts`, `components/sales/quotation-*` |
| Invoice and payments | `app/api/invoices/route.ts`, `app/api/invoices/[invoiceId]/payments/route.ts`, `components/finance/*` |
| Expenses | `app/api/expenses/route.ts`, `lib/guards/expense-scope.ts` |
| Journal | `lib/services/journal/*`, `lib/services/journal/get-journal.ts` |
| Period lock | `lib/services/period-lock.ts` |
| Profitability | `lib/services/profitability.ts`, `lib/services/profitability/*` |
| Cash flow | `lib/services/cash-flow.ts` |
| Reports | `lib/services/reports/*`, `lib/services/reports/catalog.ts` |
| Notifications | `lib/notification-definitions.ts`, `lib/services/notification-service.ts`, `lib/services/daily-checks.ts` |
| Billing | `lib/billing/plans.ts`, `lib/services/entitlements.ts`, `lib/services/billing-*` |
| File storage | `lib/r2.ts`, `app/api/file-attachments/*` |
| Share tokens | `lib/share-tokens.ts`, `app/api/share/*` |
| Skeletons | `components/ui/skeletons/*` |
| Data table | `components/ui/data-table/*` |
| Dashboard | `components/dashboard/*` |
| Sidebar nav | `components/layout/sidebar-wrapper.tsx` |

---

When a flow is not covered here, read the matching service and route, then update this document in the same change. Do not let this file drift.
