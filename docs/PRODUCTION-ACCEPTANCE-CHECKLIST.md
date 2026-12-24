# Production acceptance checklist

This checklist is the release gate for CICAN LOCAL SEO. Complete it only against the real Cloudflare account and the exact production GitHub Pages origin. Use synthetic records until every relevant check passes.

## 1. Before deployment

- [ ] Confirm the GitHub Pages site is published at `https://cicangeorgealin.github.io/cican-local-seo/`.
- [ ] Confirm the browser origin is exactly `https://cicangeorgealin.github.io` (no repository path and no trailing slash).
- [ ] Create the Cloudflare D1 database named `cican-local-seo`.
- [ ] Record the real D1 database ID in the deployment environment; never invent or commit it.
- [ ] Apply the current `backend/schema.sql` to the remote database.
- [ ] Inspect the created `enquiries` and `prospects` tables and indexes using D1 read-only queries.
- [ ] Deploy the Worker using `backend/wrangler.toml`.
- [ ] Set `ADMIN_PASSWORD_HASH` to a locally generated PBKDF2 record and set an independent random `SESSION_SECRET` as Worker secrets.
- [ ] Confirm `ALLOWED_ORIGIN` is the exact production origin.
- [ ] Configure Cloudflare edge rate limits or equivalent WAF protections for `POST /api/admin/login` and `POST /api/enquiries`.
- [ ] Configure Cloudflare Access with MFA for the admin path where feasible.
- [ ] Add the deployed HTTPS Worker base URL to the API-base meta element in both `index.html` and `admin/index.html`.
- [ ] Publish the privacy notice and approve a documented retention and erasure schedule before collecting real enquiries or prospect details.

## 2. API acceptance tests

Run these with synthetic data. Do not paste passwords, tokens, database IDs or personal data into tickets or public logs.

| Check | Expected result | Pass |
|---|---|---|
| `GET /api/health` | HTTP 200; service reports configured storage | [ ] |
| OPTIONS from exact site origin | HTTP 204 with exact CORS origin | [ ] |
| OPTIONS from an unrelated origin | Rejected | [ ] |
| Valid synthetic enquiry | HTTP 201 and one D1 row | [ ] |
| Enquiry missing privacy acknowledgement | HTTP 400; no row created | [ ] |
| Enquiry with unsafe URL scheme | HTTP 400; no row created | [ ] |
| Admin login with correct password | HTTP 200 and expiring signed session | [ ] |
| Admin login with wrong password | HTTP 401 | [ ] |
| Admin login when authentication secrets are missing | HTTP 503; no session issued | [ ] |
| Repeated login attempts | Edge protection activates as configured | [ ] |
| Admin inbox without token | HTTP 401 | [ ] |
| Admin inbox with valid token | HTTP 200 and synthetic enquiry visible | [ ] |
| Enquiry pagination | Page boundaries, total count and older records are correct | [ ] |
| Prospect pagination with active filters | Page boundaries and filtered total remain correct | [ ] |
| Zero, negative or malformed pagination parameters | Safe default page size and offset are applied | [ ] |
| Update enquiry status | HTTP 200 and status persists | [ ] |
| Create prospect with valid source evidence | HTTP 201 and record persists | [ ] |
| List audit findings for an existing prospect | HTTP 200; only that prospect's findings are returned | [ ] |
| Create audit finding with valid evidence | HTTP 201; category, status, source and checked date persist | [ ] |\n| Correct an audit finding | Authenticated PATCH updates only the selected finding under its prospect; invalid status/date/source is rejected | [ ] |
| Delete an audit finding | Authenticated DELETE removes only the selected finding under its prospect after explicit admin confirmation | [ ] |
| Audit category selection | Controlled categories are available for GBP, website, reviews, contact details, local visibility, content, accessibility, performance and other | [ ] |
| Audit coverage summary | Coverage counts exclude `not_checked` and are labelled as coverage, not an SEO score | [ ] |
| Printable audit report | Report includes findings, evidence notes, checked dates and safe source URLs | [ ] |
| Create audit finding for missing prospect or invalid date/source | HTTP 404 or HTTP 400; no finding created | [ ] |
| Prospect search and filters | Correct matching records returned | [ ] |
| Prospect update with unsupported field | HTTP 400; no unintended update | [ ] |
| Expired or invalid session | HTTP 401 | [ ] |
| Tampered, malformed or wrong-secret bearer token | HTTP 401 | [ ] |
| Oversized or expired admin bearer token | HTTP 401; rejected without database access | [ ] |
| Request from an unapproved origin | Rejected | [ ] |

## 3. Browser acceptance tests

- [ ] Public homepage loads over HTTPS on mobile and desktop.
- [ ] Navigation links and contact section work.
- [ ] Public form validates required fields and privacy acknowledgement.
- [ ] Successful submission displays a clear confirmation and does not expose internal errors.
- [ ] Form remains usable under the configured rate limit.
- [ ] Admin page is reachable only through the intended access path.
- [ ] Admin login, refresh, tab switching, search, filters and sign-out work.
- [ ] Admin session is not persisted in local storage or session storage.
- [ ] Prospect, enquiry and audit finding content is inserted as text, not interpreted as HTML.
- [ ] Audit editor can list findings, add a finding, correct an existing finding, delete an incorrect finding only after confirmation, and display its source and checked date.
- [ ] Standard checklist template adds only `not_checked` prompts, skips exact existing duplicates, and does not imply checks were performed.
- [ ] Audit coverage summary updates after saving and never presents coverage as an SEO performance score.
- [ ] Printable report contains only the selected prospect's findings and includes the evidence disclaimer.
- [ ] Unsafe links cannot be opened from stored records.
- [ ] No secrets or personal data appear in frontend source, URLs or browser console output.

## 4. Privacy and operational checks

- [ ] Privacy notice identifies the data controller, purposes, lawful basis, retention, recipients/processors, rights and contact route.
- [ ] Enquiry data is used only to respond to the enquiry unless a separate lawful basis exists.
- [ ] Publicly visible business contact details are not treated as consent to marketing.
- [ ] Prospect records have source URL, source type and source-checked date.
- [ ] Contact-review status is treated as an internal workflow label, not legal permission.
- [ ] A verified deletion procedure removes records from D1 and any relevant backups/exports according to the retention policy.
- [ ] Archiving is not represented as erasure.
- [ ] Access to Cloudflare, D1 and admin credentials is restricted and reviewed.
- [ ] Backup, incident response and account recovery responsibilities are documented.

## 5. Release decision

Do not launch or enter real customer data while any mandatory item above is incomplete. Record the date, tested Worker version, database migration version, test operator and evidence for each pass. A GitHub Actions success or static Pages deployment alone does not satisfy this checklist.

**Current repository state:** Worker source and automated tests exist, but Cloudflare Worker/D1 deployment and live acceptance tests have not been confirmed. All production checks remain pending until verified in the Cloudflare account.
