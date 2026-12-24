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
- [Production acceptance checklist](docs/PRODUCTION-ACCEPTANCE-CHECKLIST.md)
- [Privacy notice implementation worksheet](docs/PRIVACY-NOTICE-IMPLEMENTATION-WORKSHEET.md)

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
- Prospect-level audit findings with controlled statuses, evidence notes, source URLs and checked dates; the admin interface can review, add and correct findings.
- Audit coverage summaries and printable evidence reports; coverage is explicitly not presented as an SEO score.
- Worker routes for health, enquiries, admin login, enquiry management, prospect management and authenticated audit-finding corrections.
- D1 schema for enquiries, evidence-backed prospect records and prospect-level audit findings.
- Automated Node.js syntax and backend tests in GitHub Actions.

GitHub Actions runs syntax checks and automated regression tests for the Worker and browser scripts, and builds the GitHub Pages site. These checks do not confirm a live Cloudflare deployment or end-to-end browser acceptance.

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

The Worker and D1 database are **not deployed or connected to production**. The audit findings table is included in the updated `backend/schema.sql` and must be applied as part of the initial D1 migration before using the audit editor. The admin interface's API-base setting is blank, so it is not yet a working live workspace. Before launch:

1. Create and configure the Cloudflare Worker and D1 database, then apply `backend/schema.sql`.
2. Configure the exact Pages origin and Worker secrets outside the repository.
3. Configure and verify edge rate limiting for login and enquiry routes; enable Cloudflare Access/MFA where feasible.
4. Publish a privacy notice and implement retention, access and erasure procedures.
5. Connect and test the admin interface against the deployed API using synthetic records.
6. Complete every mandatory item in the [production acceptance checklist](docs/PRODUCTION-ACCEPTANCE-CHECKLIST.md).
7. Add permitted-source integrations and an evidence-backed audit engine only after the production foundation is secure.

No scraping of Google Search or Google Maps is part of the current implementation. Prospect discovery must use permitted sources and preserve provenance.


The admin audit workspace includes a reusable standard review checklist. It creates prompts as `not_checked` only; human inspection and evidence are still required before recording any outcome.
