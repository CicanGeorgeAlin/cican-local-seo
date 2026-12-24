# CICAN LOCAL SEO — Business Finder record standard

## Purpose

The Business Finder starts with a controlled, evidence-first prospect register. It is not a Google Maps scraper, a people-search database or an automatic outreach list. A record represents a business opportunity for research; it does not mean the business has a problem or that contact is permitted.

## Minimum record requirements

Every prospect must have:
- Business name and location.
- A source URL that supports the record.
- Source type and the date the source was checked.
- Verification status and confidence.
- A short evidence note describing what was actually observed.

Website and public business contact details are optional. Collect only details needed for a legitimate business research purpose. Prefer role-based business contact channels over personal contact details.

## Source types

| Source type | Meaning |
| --- | --- |
| `official_website` | Business-owned website or contact page |
| `official_register` | Relevant official public register |
| `licensed_provider` | Data obtained under a provider licence/API |
| `manual_field_check` | Direct manual observation or field verification |
| `other_permitted_source` | Another source whose terms have been checked and documented |

Do not treat search-result snippets as sufficient evidence for important claims. Do not scrape Google Search or Maps pages, bypass controls, or reuse provider data beyond its licence. Record the original source URL and check date.

## Verification definitions

- **unverified:** a lead or candidate record; material details have not yet been checked.
- **partially_verified:** some core details have been checked, but one or more material fields remain uncertain.
- **verified:** the business identity, location and key recorded details have been checked against reliable sources. This does not certify every claim about the business.

Confidence describes the strength of the available evidence, not the quality of the business:
- **low:** one weak, indirect or potentially stale source.
- **medium:** a relevant source supports the core details, with some uncertainty.
- **high:** current, direct and mutually consistent evidence supports the recorded details.

Never upgrade verification or confidence automatically merely because a field is populated.

## Audit states

- **not_started**
- **in_progress**
- **completed**
- **not_applicable**

An audit is completed only when its checks and findings are recorded. Each finding should separately use: verified issue, possible opportunity, not checked or not applicable. Record evidence and the check date for each finding.

## Contact review is not marketing permission

The `contact_review_status` field is an internal safeguard, not a legal determination:
- **not_reviewed:** no channel-specific contact assessment completed.
- **eligible_for_human_review:** a human has checked the relevant channel and documented why a proposed contact may be considered. It still requires a final pre-send check.
- **do_not_contact:** do not initiate contact.
- **objection_recorded:** an objection or opt-out has been recorded; do not contact for the relevant purpose.

Before any outreach, assess the channel, recipient type, lawful basis, Irish ePrivacy/direct-marketing requirements, transparency duties and suppression records. A public email address is not, by itself, consent or permission. No automated sending is permitted by this design.

## Data minimisation and retention

Do not store sensitive personal information, personal profiles, inferred financial distress, or speculative claims about owners. Store business contact details only when necessary and appropriately sourced. Set a documented retention schedule before using real prospect data. Honour objections and erasure requests through a verified process. Archiving is not deletion.

## Example of a properly written evidence note

> Official website contact page lists the business name and a Dublin service area. Checked 2026-12-23. The site has a working HTTPS connection. No claim is made about Google ranking or customer volume.

This is an illustrative format, not a real prospect record.

## Current implementation boundary

The protected API now supports listing and creating individual audit findings at `/api/admin/prospects/:id/findings`. Each finding is tied to a prospect and stores a category, controlled finding status, concise summary, evidence notes, optional HTTP(S) source URL and checked date. The endpoint does not independently verify the source or decide whether a business should be contacted. Provider discovery, automated Google ranking checks, automated site crawling and an outreach-permission engine are not implemented.

## Standard audit categories

Use the admin editor's controlled categories to keep records comparable:
- Google Business Profile
- Website
- Reviews and reputation
- Contact details and NAP
- Local visibility
- Content and relevance
- Accessibility and usability
- Performance
- Other

A category is only a filing label. Do not mark an issue as verified without recording what was observed and a source or evidence note. Checks that cannot be confirmed must remain `not_checked`.

## Audit coverage and printable report

The admin audit workspace calculates **coverage**, not an SEO score. A recorded finding with status `verified_issue`, `possible_opportunity` or `not_applicable` counts as checked; `not_checked` remains outstanding. Coverage is the share of recorded checklist items that have a recorded outcome. It is not a quality grade, Google ranking estimate or prediction of business results.

The printable report includes the business name and location, preparation date, status totals, finding summaries, evidence notes, checked dates and safe HTTP(S) source URLs. Reports must be reviewed by a person before being shared. A report with no findings is not evidence that a business has no issues; it means no checks have yet been recorded.


## Reusable standard review checklist

The admin workspace can add a standard set of review prompts to a prospect. The template covers profile completeness, reviews, website usability and content, contact consistency, accessibility, performance and local-search observations. Every item is created as `not_checked`; adding the template is not an audit and does not verify any issue. A reviewer must inspect each item, record evidence and deliberately update its status. Re-adding the template skips exact category-and-summary matches already present for that prospect. The date stored on an unchecked item is a review-record date, not proof that the check was completed.
