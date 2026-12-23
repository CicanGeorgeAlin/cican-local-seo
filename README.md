# CICAN LOCAL SEO

**Be Found. Be Chosen. Grow.**

CICAN LOCAL SEO is an independent local-business visibility and website improvement initiative founded by **CICAN GEORGE ALIN**.

## Product direction

1. Business discovery using permitted sources.
2. Evidence-based local visibility and website audits.
3. Visual website proposals and personalised, human-reviewed outreach.
4. A private workspace to manage enquiries and later customer workflows.

## Project documents

- [Business and product strategy](docs/STRATEGY.md)
- [Approved visual design system](docs/DESIGN-SYSTEM.md)
- [Backend and deployment guide](docs/BACKEND-SETUP.md)
- [Business Finder record standard](docs/BUSINESS-FINDER-RECORD-STANDARD.md)

## Architecture

- Public marketing website: GitHub Pages.
- Private API: Cloudflare Worker.
- Enquiry and prospect storage: Cloudflare D1.
- Protected admin interface: `/admin/`.
- API source: `backend/src/index.js`.

The Worker and D1 database are **not deployed or connected to production yet**. The admin interface and protected API routes are prepared in source, but remain unavailable until the Worker URL and Cloudflare secrets are configured.

## Principles

- Findings must be evidence-based and dated.
- Never promise Google rankings or invent performance metrics.
- Respect Google platform terms and every data provider's terms.
- Respect GDPR and applicable Irish electronic direct-marketing rules.
- Keep prospect and customer information private.
- Human review is required before external outreach.
- Clearly label sample data and proposed website mock-ups.
- Never store API tokens or private credentials in frontend files or Git.

## Current development stage

Stage 5 — Business Finder data foundation: a constrained D1 prospect record model now requires source provenance, source check date, verification state, confidence, audit state and a separate contact-review state. This is storage groundwork only; the live prospect interface, CRUD API, data-provider integration and audit engine are not yet implemented.

The latest backend checks passed for the preceding backend change. GitHub Pages deployment for the latest prior commit was still running when last checked.

Remaining: deploy Worker/D1, add login rate limiting and stronger administrator protection, publish privacy notice and retention workflow, implement protected prospect CRUD and UI, verify permitted-source integrations, build evidence-backed audits, proposal generation, outreach review workflow and launch.
