import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const schema = await readFile(new URL("../schema.sql", import.meta.url), "utf8");

test("enquiry schema bounds optional website and required contact fields", () => {
  assert.match(schema, /website TEXT CHECK\(website IS NULL OR length\(website\) <= 300\)/);
  assert.match(schema, /business TEXT NOT NULL CHECK\(length\(business\) <= 120\)/);
  assert.match(schema, /email TEXT NOT NULL CHECK\(length\(email\) <= 254\)/);
});

test("prospect schema bounds URLs, source dates and evidence notes", () => {
  assert.match(schema, /website TEXT CHECK\(website IS NULL OR length\(website\) <= 1000\)/);
  assert.match(schema, /source_url TEXT NOT NULL CHECK\(length\(source_url\) BETWEEN 1 AND 1000\)/);
  assert.match(schema, /source_checked_at TEXT NOT NULL CHECK\(length\(source_checked_at\) BETWEEN 10 AND 40\)/);
  assert.match(schema, /evidence_notes TEXT NOT NULL DEFAULT '' CHECK\(length\(evidence_notes\) <= 4000\)/);
});

test("prospect schema constrains workflow enums and contact review states", () => {
  assert.match(schema, /source_type TEXT NOT NULL CHECK\(source_type IN \(/);
  assert.match(schema, /verification_status TEXT NOT NULL DEFAULT 'unverified' CHECK\(verification_status IN \(/);
  assert.match(schema, /audit_status TEXT NOT NULL DEFAULT 'not_started' CHECK\(audit_status IN \(/);
  assert.match(schema, /contact_review_status TEXT NOT NULL DEFAULT 'not_reviewed' CHECK\(contact_review_status IN \(/);
});


test("audit findings schema links each finding to a prospect and constrains evidence", () => {
  const sql = readFileSync(new URL("../schema.sql", import.meta.url), "utf8");
  assert.match(sql, /CREATE TABLE IF NOT EXISTS audit_findings/);
  assert.match(sql, /prospect_id INTEGER NOT NULL REFERENCES prospects\(id\) ON DELETE CASCADE/);
  assert.match(sql, /finding_status IN \('verified_issue', 'possible_opportunity', 'not_checked', 'not_applicable'\)/);
  assert.match(sql, /length\(summary\) BETWEEN 1 AND 240/);
  assert.match(sql, /length\(evidence_notes\) <= 3000/);
  assert.match(sql, /idx_audit_findings_prospect/);
});
