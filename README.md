# CICAN LOCAL SEO

**Be Found. Be Chosen. Grow.**

CICAN LOCAL SEO is an independent local-business visibility and website improvement initiative founded by **CICAN GEORGE ALIN**.

## Product direction

1. Discover businesses using permitted, documented sources.
2. Record source-backed evidence and conduct local visibility and website audits.
3. Prepare visual website proposals and personalised outreach drafts for human review.
4. Manage enquiries and prospects in a protected private workspace.

## Project documents

- [Business and product strategy](docs/STRATEGY.md)
- [Approved visual design system](docs/DESIGN-SYSTEM.md)
- [Backend and deployment guide](docs/BACKEND-SETUP.md)
- [Business Finder record standard](docs/BUSINESS-FINDER-RECORD-STANDARD.md)

## Architecture

- Public marketing website: GitHub Pages.
- Private API: Cloudflare Worker (source prepared; not deployed).
- Enquiry and prospect storage: Cloudflare D1 (schema prepared; not deployed).
- Protected admin interface: `/admin/` (static interface prepared).
- API source: `backend/src/index.js`.

## Current implementation

- Public marketing homepage and responsive styling.
- Admin sign-in interface, enquiry inbox and status management.
- Protected prospect register with create, search, filters and review-state updates.
- Worker routes for health, enquiries, admin login, enquiry management and prospect management.
- D1 schema for enquiries and evidence-backed prospect records.
- Automated Node.js syntax and backend tests in GitHub Actions.

Backend checks are run for each commit. The PBKDF2 authentication update is committed, and its first automated test run exposed a malformed test-fixture hash string; a correction is now being verified. Check the Actions tab for the current run status. A passing unit-test job does not confirm a live Cloudflare deployment or end-to-end browser test.

## Principles and safeguards

- Findings must be evidence-based, dated and traceable to a source.
- Never promise Google rankings or invent performance metrics.
- Respect Google platform terms and every data provider's terms.
- Respect GDPR and applicable Irish electronic direct-marketing rules.
- A public business email is not automatically consent or permission to contact.
- Human review is required before external outreach; the system does not send outreach automatically.
- Keep API tokens and private credentials out of frontend files and Git.
- Archiving is not deletion; implement and follow an appropriate retention and erasure process.

## Deployment status and next work

The Worker and D1 database are **not deployed or connected to production**. The admin interface's API-base setting is blank, so it is not yet a working live workspace. Before launch:

1. Create and configure the Cloudflare Worker and D1 database, then apply `backend/schema.sql`.
2. Configure the exact Pages origin and Worker secrets outside the repository.
3. Add login and public endpoint rate limiting; strengthen administrator protection with Cloudflare Access/MFA and review password hashing.
4. Publish a privacy notice and implement retention, access and erasure procedures.
5. Connect and test the admin interface against the deployed API.
6. Add permitted-source integrations and an evidence-backed audit engine.
7. Perform browser, accessibility, security and production smoke tests.

No scraping of Google Search or Google Maps is part of the current implementation. Prospect discovery must use permitted sources and preserve provenance.
