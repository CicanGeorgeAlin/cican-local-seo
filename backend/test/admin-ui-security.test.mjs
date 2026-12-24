import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const source = await readFile(new URL("../../admin/admin.js", import.meta.url), "utf8");

test("prospect links are restricted to HTTP and HTTPS before setting href", () => {
  assert.match(source, /function safeHttpUrl\(value\)/);
  assert.match(source, /\['http:',\s*'https:'\]\.includes\(url\.protocol\)\s*\?\s*url\.href\s*:\s*null/);
  assert.match(source, /function appendExternalLink\(container,label,value\)/);
  assert.match(source, /const safe=safeHttpUrl\(value\);if\(!safe\)return false;[\s\S]*?a\.href=safe/);
});

test("prospect website and evidence links use the validated link helper", () => {
  assert.match(source, /appendExternalLink\(details,'Website: ',item\.website\)/);
  assert.match(source, /appendExternalLink\(details,'Evidence: ',item\.source_url\)/);
  assert.doesNotMatch(source, /a\.href=item\.(?:website|source_url)/);
});

test("audit editor uses protected finding endpoints and safe text rendering", () => {
  assert.ok(source.includes("api('/api/admin/prospects/'+item.id+'/findings"));
  assert.match(source, /finding\.summary/);
  assert.match(source, /node\('h4',finding\.summary\)/);
  assert.match(source, /link\.rel='noopener noreferrer'/);
  assert.match(source, /finding_status/);
  assert.match(source, /checked_at/);
});

test("audit report labels coverage separately from SEO performance and supports printing", () => {
  assert.match(source, /function renderAuditSummary\(records,summary,report,item\)/);
  assert.match(source, /const checked=total-counts\.not_checked/);
  assert.match(source, /coverage\+'% coverage/);
  assert.match(source, /This is coverage only, not an SEO score or ranking prediction/);
  assert.match(source, /window\.print\(\)/);
  assert.match(source, /safeHttpUrl\(finding\.source_url\)/);
});

test("audit editor offers consistent local SEO review categories", () => {
  for (const category of ["Google Business Profile","Website","Reviews and reputation","Contact details and NAP","Local visibility","Content and relevance","Accessibility and usability","Performance","Other"]) {
    assert.ok(source.includes(category));
  }
  assert.match(source, /category\.name='category'/);
});


test("unchecked audit records are not presented as checked", () => {
  assert.match(source, /finding_status==='not_checked'\?'Review record date: ':'Checked: '/);
  assert.match(source, /Review record date \/ date checked/);
});


test("audit finding editor supports protected, validated corrections", () => {
  assert.match(source, /function buildFindingEditForm\(finding,item,host,trigger\)/);
  assert.ok(source.includes("'/findings/'+finding.id"));
  assert.match(source, /buildFindingEditForm\(finding,item,host,trigger\)/);
  assert.match(source, /finding\.source_url/);
  assert.match(source, /finding\.evidence_notes/);
});

test("standard audit checklist creates only unchecked, deduplicated review items", () => {
  assert.match(source, /Add standard review checklist/);
  assert.match(source, /finding_status:'not_checked'/);
  assert.match(source, /const current=await api\('\/api\/admin\/prospects\/'\+item\.id\+'\/findings'\)/);
  assert.match(source, /No audit result has been assumed/);
  assert.match(source, /Check that the business name matches its real-world branding/);
  assert.match(source, /Record any actual search observations with query, location and date/);
});

test("audit finding deletion requires confirmation and uses the prospect-scoped protected endpoint", () => {
  assert.match(source, /Delete finding/);
  assert.match(source, /window\.confirm\('Delete this audit finding permanently\?/);
  assert.match(source, /method:'DELETE'/);
  assert.match(source, /\/findings\/\'\+finding\.id/);
});

test("prospect details editor updates only through the protected prospect PATCH endpoint", () => {
  assert.ok(source.includes("function buildProspectEditForm(item)"));
  assert.ok(source.includes("Edit prospect details"));
  assert.ok(source.includes("public_business_email"));
  assert.ok(source.includes("source_checked_at"));
  assert.ok(source.includes("source_type"));
  assert.ok(source.includes("method:'PATCH',body:JSON.stringify(data)"));
  assert.ok(source.includes("buildProspectEditForm(item)"));
});
