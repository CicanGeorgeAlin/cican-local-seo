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
  assert.match(source, /async function openAuditFindings\(item, host, trigger\)/);
  assert.match(source, /\/api\/admin\/prospects\/\'+item\.id\+\'\/findings/);
  assert.match(source, /finding\.summary/);
  assert.match(source, /node\('h4',finding\.summary\)/);
  assert.match(source, /source\.rel='noopener noreferrer'/);
  assert.match(source, /finding_status/);
  assert.match(source, /checked_at/);
});
