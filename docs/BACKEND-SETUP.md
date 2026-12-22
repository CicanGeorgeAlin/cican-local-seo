# CICAN LOCAL SEO — Backend setup

## Architecture

- Public website: GitHub Pages (static files only).
- Private API: Cloudflare Worker.
- Enquiry storage: Cloudflare D1 (SQLite).
- API routes: `GET /api/health`, `POST /api/enquiries`.
- Browser-to-API requests are restricted by the exact `ALLOWED_ORIGIN` value.

This repository contains the backend source and database schema. It is **not deployed yet**. No Cloudflare account credentials, database identifiers, API tokens or customer data are stored in Git.

## Deploy when the Cloudflare account is ready

1. Install Node.js and Wrangler locally: `npm install -g wrangler`.
2. Authenticate: `wrangler login`.
3. Create the D1 database: `wrangler d1 create cican-local-seo`.
4. Copy the returned database ID into `backend/wrangler.toml`, replacing the placeholder.
5. From the repository root, apply the schema: `wrangler d1 execute cican-local-seo --remote --file=backend/schema.sql`.
6. Deploy the Worker: `wrangler deploy --config backend/wrangler.toml`.
7. Set `ALLOWED_ORIGIN` to the exact production website origin. Do not use a wildcard.
8. Test `GET https://YOUR-WORKER.workers.dev/api/health`.
9. Add the deployed Worker URL to the website's `meta[name="cican-api-base"]` content value, then test a real enquiry with non-production test data.

The worker URL and public origin are not secrets. Never put Cloudflare API tokens or database credentials in frontend files.

## Enquiry privacy

The endpoint stores only the business name, optional website, town/area, email address, privacy acknowledgement and creation timestamp. It does not collect marketing consent or authorise promotional mailing. An enquiry is a request for a response, not permission for unrelated marketing.

Before accepting real customer data, publish a privacy notice explaining the controller identity, purpose, lawful basis, retention period, recipients/processors, rights and contact route. Set a documented retention/deletion process and restrict D1 access. Add rate limiting/abuse controls before promoting the form widely. Do not use this endpoint for bulk prospecting or store scraped personal contact details.

## Current limitations

- No admin dashboard or authenticated staff access yet.
- No email notification or automatic sending.
- No business discovery provider connected.
- No audit provider connected.
- No payment processing.
- The frontend retains its email-draft fallback until a Worker URL is configured.
- The health endpoint confirms Worker availability, not database read/write health.

## Local checks

From the repository root:
- `node --check backend/src/index.js`
- Review `backend/schema.sql` before applying to a production database.
