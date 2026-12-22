# CICAN LOCAL SEO

**Be Found. Be Chosen. Grow.**

CICAN LOCAL SEO is an independent local-business visibility and website improvement initiative founded by **CICAN GEORGE ALIN**.

The platform is being developed around three practical engines:
1. Business discovery using permitted sources.
2. Evidence-based local visibility and website audits.
3. Visual website proposals and personalised, human-reviewed outreach.

## Project documents

- [Business and product strategy](docs/STRATEGY.md)
- [Approved visual design system](docs/DESIGN-SYSTEM.md)
- [Backend architecture and deployment](docs/BACKEND-SETUP.md)

## Architecture

- Public marketing website: GitHub Pages.
- Private enquiry API: Cloudflare Worker.
- Enquiry storage: Cloudflare D1.
- Backend source: `backend/src/index.js`.
- Database schema: `backend/schema.sql`.

The backend source and deployment configuration are committed, but the Worker and database have **not** been deployed or connected to production. The website keeps an email-draft fallback until the Worker URL is configured.

## Important principles

- Findings must be evidence-based and dated.
- Never promise Google rankings or invent performance metrics.
- Respect Google platform terms and every data provider's terms.
- Respect GDPR and applicable Irish electronic direct-marketing rules.
- Keep prospect and customer information private.
- Human review is required before external outreach.
- Clearly label sample data and proposed website mock-ups.
- Never store API tokens or private credentials in frontend files or Git.

## Current development stage

Stage 3 — backend foundation created: enquiry API, D1 schema, Cloudflare deployment configuration and setup documentation. Production deployment, database provisioning, privacy notice, rate limiting, authenticated administration, business discovery, live audits and preview generation remain outstanding.
