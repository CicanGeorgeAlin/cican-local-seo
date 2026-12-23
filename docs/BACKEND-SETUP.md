# CICAN LOCAL SEO — Backend setup

## Audit findings API

Authenticated admin endpoints:
- `GET /api/admin/prospects/:id/findings` — list findings for one prospect.
- `POST /api/admin/prospects/:id/findings` — create a finding with category, finding status, summary, evidence notes, optional HTTP(S) source URL and strict ISO checked date.
- Finding statuses: `verified_issue`, `possible_opportunity`, `not_checked`, `not_applicable`.
- A finding must belong to an existing prospect. The endpoint records supplied evidence; it does not independently verify claims.

Apply the updated `backend/schema.sql` to create the `audit_findings` table before using these endpoints. The schema includes a foreign key to prospects and an index for prospect-level retrieval.

## Architecture

- Public website: GitHub Pages (static files only).
- Private API: Cloudflare Worker.
- Enquiry storage: Cloudflare D1 (SQLite).
- Public API routes: `GET /api/health`, `POST /api/enquiries`.
- Protected admin routes: `POST /api/admin/login`, `GET /api/admin/enquiries` (paged), `PATCH /api/admin/enquiries/:id`, `GET/POST /api/admin/prospects`, and `PATCH /api/admin/prospects/:id`.
- Browser requests are restricted to the exact `ALLOWED_ORIGIN` value.

The Worker source and admin interface are committed, but the Worker and database are **not deployed**. The admin interface is a static shell until the API URL and authentication secrets are configured.

## Deploy

1. Install Node.js and Wrangler: `npm install -g wrangler`.
2. Authenticate: `wrangler login`.
3. Create D1: `wrangler d1 create cican-local-seo`.
4. Put the returned database ID into `backend/wrangler.toml`, replacing the placeholder.
5. Apply schema: `wrangler d1 execute cican-local-seo --remote --file=backend/schema.sql`.
6. Deploy: `wrangler deploy --config backend/wrangler.toml`.
7. Set the exact production origin in `ALLOWED_ORIGIN`; never use a wildcard.
8. Generate a salted PBKDF2-SHA-256 password record locally (310,000 iterations; do not put the password itself in Git):
   `node -e "const c=require('node:crypto');const p=process.argv[1];const s=c.randomBytes(16);const h=c.pbkdf2Sync(p,s,310000,32,'sha256');process.stdout.write('pbkdf2$310000$'+s.toString('hex')+'$'+h.toString('hex'))" "YOUR-STRONG-ADMIN-PASSWORD"`
9. Add the complete generated record as a Worker secret: `wrangler secret put ADMIN_PASSWORD_HASH`. The current Worker accepts PBKDF2 records only; legacy fast SHA-256 hashes are rejected.
10. Generate a separate random signing secret and add it: `openssl rand -hex 32`, then `wrangler secret put SESSION_SECRET`.
11. Add the deployed Worker URL to the `meta[name="cican-api-base"]` content value in both `index.html` and `admin/index.html`.
12. Test the health route, a test enquiry, admin login, inbox loading and status updates before using real customer information.

The admin session is signed, expires after eight hours and is held in browser memory only. Enquiry status `archived` is an organisational label, not erasure of the underlying personal data; honour deletion requests through a separately documented, verified retention/erasure process. Password and signing secret must never be committed to Git or placed in frontend JavaScript. The dashboard path is not a security boundary; API authentication is.

### Production configuration gate

Before enabling the public form or admin workspace:

- Confirm `ALLOWED_ORIGIN` is exactly `https://cicangeorgealin.github.io` (an origin contains no repository path and no trailing slash). Do not use `*`.
- Replace the D1 database ID placeholder with the ID returned by Cloudflare. Do not commit credentials or secrets.
- Configure the deployed Worker URL in the API-base meta setting in both `index.html` and `admin/index.html`; verify that browser requests use HTTPS and the intended Worker.
- Configure Cloudflare edge rate-limiting/WAF rules for `POST /api/admin/login` and `POST /api/enquiries`. Set thresholds based on observed legitimate traffic, apply a temporary block or managed challenge to repeated abuse, and test that ordinary form submissions and admin login remain usable. Do not treat an in-memory Worker counter as reliable distributed rate limiting.
- Put the admin route behind Cloudflare Access with MFA where feasible. Keep the PBKDF2 password record and independent session signing secret as Worker secrets.
- Publish the privacy notice and approve a retention/deletion schedule before storing real enquiries or prospect contact details. Test erasure against the actual D1 records; changing a status to `archived` is not erasure.
- Use synthetic records for acceptance tests. Verify health, database binding, enquiry creation, admin login, list and update, prospect create/search/update, rejected origins, invalid sessions, and rate-limit behaviour before launch.

Do not launch until each item has been completed and verified in the Cloudflare account. The repository currently contains no deployed Worker URL, D1 database ID or configured edge security rules.

## Enquiry inbox API (protected)

`GET /api/admin/enquiries` returns 50 records by default, newest first. It accepts `limit` (1–100) and `offset` (0–1,000,000) and returns `pagination.total`, `limit`, `offset` and `has_more`.

## Prospect register API (protected)

After applying the current `backend/schema.sql` migration, an authenticated admin session can use:

- `GET /api/admin/prospects` — returns 50 records by default, newest updated first. Optional pagination parameters: `limit` (1–100) and `offset` (0–1,000,000); response includes `pagination.total`, `limit`, `offset` and `has_more`. Optional filters: `q`, `verification_status`, `audit_status`, `contact_review_status`.
- `POST /api/admin/prospects` — creates a prospect with business name, location, source URL, source type and source-checked date required. Optional fields include category, website, public business email/phone, evidence notes, verification, confidence, audit and contact-review states.
- `PATCH /api/admin/prospects/:id` — updates supplied allow-listed fields only. URLs must use HTTP or HTTPS; enumerated states are validated.

All prospect routes require the same signed bearer session as the enquiry inbox. The API does not discover or scrape businesses, verify facts independently, decide whether outreach is lawful, or send messages. `eligible_for_human_review` is only an internal review label, never proof of consent or legal permission. The `/admin/` interface now includes a Prospects tab with manual prospect entry, evidence source display, search and verification/audit/contact-review controls. It remains a static interface and cannot connect until the Worker, D1 migration and API URL are deployed.

## Privacy and security

The endpoint stores business name, optional website, town/area, email, privacy acknowledgement and timestamp. It does not collect marketing consent. An enquiry is a request for a response, not permission for unrelated marketing.

Before accepting real customer data, publish a privacy notice explaining controller identity, purpose, lawful basis, retention, recipients/processors, rights and contact route. Set a documented deletion schedule and restrict D1 access. Add Cloudflare rate limiting/WAF protection to the public enquiry and admin login routes before promoting the form. Consider MFA or Cloudflare Access for stronger administrator protection. Do not use this endpoint for bulk prospecting or store scraped personal contact details.

## Current limitations

- Worker and D1 remain undeployed; no production API is connected.
- Admin dashboard supports paginated enquiry review and a manually maintained prospect register; it is not a full CRM.
- No email notification or automatic sending.
- Archiving an enquiry does not delete its database record.
- No business discovery provider, live audit provider or payment processing.
- The public form retains an email-draft fallback until the API URL is configured.
- Health endpoint confirms Worker availability and reports whether a DB binding exists, not full database integrity.

## Checks

From the repository root:
- `npm run check`
- `npm test`

Review schema and test with non-production data before going live.
