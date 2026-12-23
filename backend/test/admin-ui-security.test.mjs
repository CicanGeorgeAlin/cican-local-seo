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
