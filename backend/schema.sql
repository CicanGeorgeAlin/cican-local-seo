-- CICAN LOCAL SEO data storage.
-- Apply with: wrangler d1 execute cican-local-seo --remote --file=backend/schema.sql

CREATE TABLE IF NOT EXISTS enquiries (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  business TEXT NOT NULL CHECK(length(business) <= 120),
  website TEXT CHECK(website IS NULL OR length(website) <= 300),
  location TEXT NOT NULL CHECK(length(location) <= 120),
  email TEXT NOT NULL CHECK(length(email) <= 254),
  privacy_acknowledged INTEGER NOT NULL DEFAULT 0 CHECK(privacy_acknowledged = 1),
  status TEXT NOT NULL DEFAULT 'new' CHECK(status IN ('new', 'reviewed', 'contacted', 'closed', 'archived')),
  created_at TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_enquiries_created_at ON enquiries(created_at);
CREATE INDEX IF NOT EXISTS idx_enquiries_status ON enquiries(status);

-- Prospect records are research notes about businesses, not customer enquiries.
-- Source provenance and review state are mandatory to support evidence-first work.
CREATE TABLE IF NOT EXISTS prospects (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  business_name TEXT NOT NULL CHECK(length(business_name) BETWEEN 1 AND 160),
  category TEXT CHECK(category IS NULL OR length(category) <= 100),
  location TEXT NOT NULL CHECK(length(location) BETWEEN 1 AND 160),
  website TEXT CHECK(website IS NULL OR length(website) <= 1000),
  public_business_email TEXT CHECK(public_business_email IS NULL OR length(public_business_email) <= 254),
  public_business_phone TEXT CHECK(public_business_phone IS NULL OR length(public_business_phone) <= 60),
  source_url TEXT NOT NULL CHECK(length(source_url) BETWEEN 1 AND 1000),
  source_type TEXT NOT NULL CHECK(source_type IN ('official_website', 'official_register', 'licensed_provider', 'manual_field_check', 'other_permitted_source')),
  source_checked_at TEXT NOT NULL CHECK(length(source_checked_at) BETWEEN 10 AND 40),
  verification_status TEXT NOT NULL DEFAULT 'unverified' CHECK(verification_status IN ('unverified', 'partially_verified', 'verified')),
  confidence TEXT NOT NULL DEFAULT 'low' CHECK(confidence IN ('low', 'medium', 'high')),
  evidence_notes TEXT NOT NULL DEFAULT '' CHECK(length(evidence_notes) <= 4000),
  audit_status TEXT NOT NULL DEFAULT 'not_started' CHECK(audit_status IN ('not_started', 'in_progress', 'completed', 'not_applicable')),
  contact_review_status TEXT NOT NULL DEFAULT 'not_reviewed' CHECK(contact_review_status IN ('not_reviewed', 'eligible_for_human_review', 'do_not_contact', 'objection_recorded')),
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_prospects_location ON prospects(location);
CREATE INDEX IF NOT EXISTS idx_prospects_category ON prospects(category);
CREATE INDEX IF NOT EXISTS idx_prospects_verification ON prospects(verification_status);
CREATE INDEX IF NOT EXISTS idx_prospects_audit_status ON prospects(audit_status);
CREATE INDEX IF NOT EXISTS idx_prospects_contact_review ON prospects(contact_review_status);


-- Individual audit findings retain their own evidence and check date.
CREATE TABLE IF NOT EXISTS audit_findings (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  prospect_id INTEGER NOT NULL REFERENCES prospects(id) ON DELETE CASCADE,
  category TEXT NOT NULL CHECK(length(category) BETWEEN 1 AND 80),
  finding_status TEXT NOT NULL CHECK(finding_status IN ('verified_issue', 'possible_opportunity', 'not_checked', 'not_applicable')),
  summary TEXT NOT NULL CHECK(length(summary) BETWEEN 1 AND 240),
  evidence_notes TEXT NOT NULL DEFAULT '' CHECK(length(evidence_notes) <= 3000),
  source_url TEXT CHECK(source_url IS NULL OR length(source_url) <= 1000),
  checked_at TEXT NOT NULL CHECK(length(checked_at) BETWEEN 10 AND 40),
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_audit_findings_prospect ON audit_findings(prospect_id, updated_at, id);
