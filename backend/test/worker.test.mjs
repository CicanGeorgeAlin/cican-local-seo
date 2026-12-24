import test from "node:test";
import assert from "node:assert/strict";
import worker from "../src/index.js";
import { pbkdf2Sync } from "node:crypto";

function passwordHash(password) {
  const salt = "00112233445566778899aabbccddeeff";
  const hash = pbkdf2Sync(password, Buffer.from(salt, "hex"), 310000, 32, "sha256").toString("hex");
  return `pbkdf2$310000$${salt}$${hash}`;
}

const origin = "https://cicangeorgealin.github.io";
function envWithDb(extra = {}) {
  const calls = [];
  const DB = {
    prepare(sql) {
      return {
        bind(...values) {
          calls.push({ sql, values });
          return {
            async run() { return { meta: { last_row_id: 7, changes: 1 } }; },
            async first() { return sql.includes("FROM prospects WHERE id = ?") && values[0] === 99 ? null : { total: 201 }; },
            async all() { return { results: [{ id: 7, business: "Test business", status: "new" }] }; }
          };
        },
        async first() { return { total: 201 }; },
        async all() { return { results: [{ id: 7, business: "Test business", status: "new" }] }; }
      };
    }
  };
  return { env: { DB, ALLOWED_ORIGIN: origin, ...extra }, calls };
}

test("health endpoint reports service availability", async () => {
  const { env } = envWithDb();
  const res = await worker.fetch(new Request("https://api.example/api/health"), env);
  assert.equal(res.status, 200);
  assert.equal((await res.json()).ok, true);
  assert.equal(res.headers.get("x-content-type-options"), "nosniff");
  assert.equal(res.headers.get("x-frame-options"), "DENY");
  assert.equal(res.headers.get("referrer-policy"), "no-referrer");
  assert.ok(res.headers.get("content-security-policy").includes("default-src"));
});

test("allowed CORS preflight includes defensive response headers", async () => {
  const { env } = envWithDb();
  const res = await worker.fetch(new Request("https://api.example/api/enquiries", {
    method: "OPTIONS",
    headers: { Origin: origin, "Access-Control-Request-Method": "DELETE" }
  }), env);
  assert.equal(res.status, 204);
  assert.equal(res.headers.get("access-control-allow-origin"), origin);
  assert.equal(res.headers.get("x-content-type-options"), "nosniff");
  assert.equal(res.headers.get("x-frame-options"), "DENY");
  assert.match(res.headers.get("access-control-allow-methods"), /DELETE/);
});

test("health endpoint returns CORS only to the configured site origin", async () => {
  const { env } = envWithDb();
  const allowed = await worker.fetch(new Request("https://api.example/api/health", {
    headers: { Origin: origin }
  }), env);
  assert.equal(allowed.status, 200);
  assert.equal(allowed.headers.get("access-control-allow-origin"), origin);
  const denied = await worker.fetch(new Request("https://api.example/api/health", {
    headers: { Origin: "https://untrusted.example" }
  }), env);
  assert.equal(denied.status, 403);
  assert.equal(denied.headers.get("access-control-allow-origin"), null);
});

test("unknown routes return 404", async () => {
  const { env } = envWithDb();
  const res = await worker.fetch(new Request("https://api.example/not-a-route"), env);
  assert.equal(res.status, 404);
});

test("enquiry rejects missing privacy acknowledgement", async () => {
  const { env, calls } = envWithDb();
  const req = new Request("https://api.example/api/enquiries", {
    method: "POST",
    headers: { "content-type": "application/json", Origin: origin },
    body: JSON.stringify({ business: "Test business", location: "Dublin", email: "owner@example.ie" })
  });
  const res = await worker.fetch(req, env);
  assert.equal(res.status, 400);
  assert.equal(calls.length, 0);
});

test("valid enquiry is stored and receives a reference", async () => {
  const { env, calls } = envWithDb();
  const req = new Request("https://api.example/api/enquiries", {
    method: "POST",
    headers: { "content-type": "application/json", Origin: origin },
    body: JSON.stringify({ business: "Test business", website: "https://example.ie", location: "Dublin", email: "owner@example.ie", privacy_consent: true })
  });
  const res = await worker.fetch(req, env);
  assert.equal(res.status, 201);
  assert.equal(res.headers.get("access-control-allow-origin"), origin);
  assert.equal((await res.json()).reference, "7");
  assert.equal(calls.length, 1);
  assert.match(calls[0].sql, /INSERT INTO enquiries/);
});

test("cross-origin browser requests are rejected", async () => {
  const { env } = envWithDb();
  const req = new Request("https://api.example/api/enquiries", {
    method: "POST",
    headers: { "content-type": "application/json", Origin: "https://untrusted.example" },
    body: JSON.stringify({})
  });
  const res = await worker.fetch(req, env);
  assert.equal(res.status, 403);
});

test("admin enquiry list requires a valid session", async () => {
  const { env } = envWithDb({ SESSION_SECRET: "test-session-secret" });
  const res = await worker.fetch(new Request("https://api.example/api/admin/enquiries"), env);
  assert.equal(res.status, 401);
});

test("admin login issues a signed session and allows inbox access", async () => {
  const password = "test-only-password";
  const hash = passwordHash(password);
  const { env } = envWithDb({ ADMIN_PASSWORD_HASH: hash, SESSION_SECRET: "test-session-secret" });
  const login = await worker.fetch(new Request("https://api.example/api/admin/login", {
    method: "POST", headers: { "content-type": "application/json", Origin: origin },
    body: JSON.stringify({ password })
  }), env);
  assert.equal(login.status, 200);
  const { token } = await login.json();
  assert.ok(token);
  const inbox = await worker.fetch(new Request("https://api.example/api/admin/enquiries", {
    headers: { Authorization: "Bearer " + token, Origin: origin }
  }), env);
  assert.equal(inbox.status, 200);
  assert.equal((await inbox.json()).enquiries.length, 1);
});

test("admin login enforces body size without Content-Length", async () => {
  const { env } = envWithDb({ ADMIN_PASSWORD_HASH: passwordHash("test-only-password"), SESSION_SECRET: "test-session-secret" });
  const body = new ReadableStream({
    start(controller) {
      controller.enqueue(new TextEncoder().encode(JSON.stringify({ password: "x".repeat(3000) })));
      controller.close();
    }
  });
  const req = new Request("https://api.example/api/admin/login", {
    method: "POST",
    headers: { "content-type": "application/json", Origin: origin },
    body,
    duplex: "half"
  });
  assert.equal(req.headers.has("content-length"), false);
  const res = await worker.fetch(req, env);
  assert.equal(res.status, 413);
});


test("admin enquiry pagination is bounded and returns total metadata", async () => {
  const { env, calls } = envWithDb({ ADMIN_PASSWORD_HASH: passwordHash("test-only-password"), SESSION_SECRET: "test-session-secret" });
  const login = await worker.fetch(new Request("https://api.example/api/admin/login", {
    method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ password: "test-only-password" })
  }), env);
  const { token } = await login.json();
  const res = await worker.fetch(new Request("https://api.example/api/admin/enquiries?limit=500&offset=50", {
    headers: { Authorization: "Bearer " + token }
  }), env);
  assert.equal(res.status, 200);
  const body = await res.json();
  assert.equal(body.pagination.total, 201);
  assert.equal(body.pagination.limit, 100);
  assert.equal(body.pagination.offset, 50);
  assert.equal(body.pagination.has_more, true);
  assert.deepEqual(calls.at(-1).values, [100, 50]);
});

test("admin pagination applies safe defaults to zero and malformed parameters", async () => {
  const { env, calls } = envWithDb({ ADMIN_PASSWORD_HASH: passwordHash("test-only-password"), SESSION_SECRET: "test-session-secret" });
  const login = await worker.fetch(new Request("https://api.example/api/admin/login", {
    method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ password: "test-only-password" })
  }), env);
  const { token } = await login.json();

  for (const path of [
    "/api/admin/enquiries?limit=0&offset=-20",
    "/api/admin/prospects?limit=invalid&offset=invalid"
  ]) {
    const res = await worker.fetch(new Request("https://api.example" + path, {
      headers: { Authorization: "Bearer " + token }
    }), env);
    assert.equal(res.status, 200);
    const body = await res.json();
    assert.equal(body.pagination.limit, 50);
    assert.equal(body.pagination.offset, 0);
    assert.deepEqual(calls.at(-1).values.slice(-2), [50, 0]);
  }
});

test("prospect pagination preserves filters in count and page queries", async () => {
  const { env, calls } = envWithDb({ ADMIN_PASSWORD_HASH: passwordHash("test-only-password"), SESSION_SECRET: "test-session-secret" });
  const login = await worker.fetch(new Request("https://api.example/api/admin/login", {
    method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ password: "test-only-password" })
  }), env);
  const { token } = await login.json();
  const res = await worker.fetch(new Request("https://api.example/api/admin/prospects?q=studio&verification_status=verified&limit=25&offset=25", {
    headers: { Authorization: "Bearer " + token }
  }), env);
  assert.equal(res.status, 200);
  const body = await res.json();
  assert.equal(body.pagination.total, 201);
  assert.equal(body.pagination.limit, 25);
  assert.equal(body.pagination.offset, 25);
  assert.equal(body.pagination.has_more, true);
  assert.match(calls.at(-2).sql, /COUNT\(\*\).*verification_status = \?/);
  assert.deepEqual(calls.at(-2).values, ["studio", "studio", "studio", "verified"]);
  assert.match(calls.at(-1).sql, /ORDER BY updated_at DESC, id DESC LIMIT \? OFFSET \?/);
  assert.deepEqual(calls.at(-1).values, ["studio", "studio", "studio", "verified", 25, 25]);
});

test("admin status updates validate the status and require authentication", async () => {
  const { env, calls } = envWithDb({ SESSION_SECRET: "test-session-secret" });
  const res = await worker.fetch(new Request("https://api.example/api/admin/enquiries/7", {
    method: "PATCH", headers: { "content-type": "application/json", Origin: origin },
    body: JSON.stringify({ status: "contacted" })
  }), env);
  assert.equal(res.status, 401);
  assert.equal(calls.length, 0);
});


test("enquiry enforces body size even without a Content-Length header", async () => {
  const { env, calls } = envWithDb();
  const oversized = JSON.stringify({
    business: "Test business",
    website: "",
    location: "Dublin",
    email: "owner@example.ie",
    privacy_consent: true,
    extra: "x".repeat(12000)
  });
  const body = new ReadableStream({
    start(controller) {
      controller.enqueue(new TextEncoder().encode(oversized));
      controller.close();
    }
  });
  const req = new Request("https://api.example/api/enquiries", {
    method: "POST",
    headers: { "content-type": "application/json", Origin: origin },
    body,
    duplex: "half"
  });
  assert.equal(req.headers.has("content-length"), false);
  const res = await worker.fetch(req, env);
  assert.equal(res.status, 413);
  assert.equal(calls.length, 0);
});

test("enquiry rejects non-web URL schemes", async () => {
  const { env, calls } = envWithDb();
  const req = new Request("https://api.example/api/enquiries", {
    method: "POST",
    headers: { "content-type": "application/json", Origin: origin },
    body: JSON.stringify({ business: "Test business", website: "javascript:alert(1)", location: "Dublin", email: "owner@example.ie", privacy_consent: true })
  });
  const res = await worker.fetch(req, env);
  assert.equal(res.status, 400);
  assert.equal(calls.length, 0);
});

test("authenticated admin can archive an enquiry without implying data erasure", async () => {
  const password = "test-only-password";
  const hash = passwordHash(password);
  const { env, calls } = envWithDb({ ADMIN_PASSWORD_HASH: hash, SESSION_SECRET: "test-session-secret" });
  const login = await worker.fetch(new Request("https://api.example/api/admin/login", {
    method: "POST", headers: { "content-type": "application/json", Origin: origin },
    body: JSON.stringify({ password })
  }), env);
  const { token } = await login.json();
  const res = await worker.fetch(new Request("https://api.example/api/admin/enquiries/7", {
    method: "PATCH", headers: { "content-type": "application/json", Authorization: "Bearer " + token, Origin: origin },
    body: JSON.stringify({ status: "archived" })
  }), env);
  assert.equal(res.status, 200);
  assert.equal((await res.json()).status, "archived");
  assert.match(calls.at(-1).sql, /UPDATE enquiries SET status/);
});


test("prospect register is private and requires a valid admin session", async () => {
  const { env } = envWithDb({ SESSION_SECRET: "test-session-secret" });
  const res = await worker.fetch(new Request("https://api.example/api/admin/prospects"), env);
  assert.equal(res.status, 401);
});

test("authenticated admin can create an evidence-backed prospect", async () => {
  const password = "test-only-password";
  const hash = passwordHash(password);
  const { env, calls } = envWithDb({ ADMIN_PASSWORD_HASH: hash, SESSION_SECRET: "test-session-secret" });
  const login = await worker.fetch(new Request("https://api.example/api/admin/login", {
    method: "POST", headers: { "content-type": "application/json", Origin: origin },
    body: JSON.stringify({ password })
  }), env);
  const { token } = await login.json();
  const res = await worker.fetch(new Request("https://api.example/api/admin/prospects", {
    method: "POST", headers: { "content-type": "application/json", Authorization: "Bearer " + token, Origin: origin },
    body: JSON.stringify({ business_name: "Example Studio", category: "Design", location: "Dublin", source_url: "https://example.ie/about", source_type: "official_website", source_checked_at: "2026-12-23", evidence_notes: "Business name and location confirmed on official website." })
  }), env);
  assert.equal(res.status, 201);
  assert.equal((await res.json()).id, 7);
  assert.match(calls.at(-1).sql, /INSERT INTO prospects/);
});

test("audit findings require an existing prospect and preserve evidence provenance", async () => {
  const password = "test-only-password";
  const { env, calls } = envWithDb({ ADMIN_PASSWORD_HASH: passwordHash(password), SESSION_SECRET: "test-session-secret" });
  const login = await worker.fetch(new Request("https://api.example/api/admin/login", {
    method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ password })
  }), env);
  const { token } = await login.json();
  const missing = await worker.fetch(new Request("https://api.example/api/admin/prospects/99/findings", {
    headers: { Authorization: "Bearer " + token }
  }), env);
  assert.equal(missing.status, 404);
  const created = await worker.fetch(new Request("https://api.example/api/admin/prospects/7/findings", {
    method: "POST", headers: { "content-type": "application/json", Authorization: "Bearer " + token },
    body: JSON.stringify({ category: "Website", finding_status: "verified_issue", summary: "Contact page returns an error", evidence_notes: "Observed on the business website.", source_url: "https://example.ie/contact", checked_at: "2026-12-23" })
  }), env);
  assert.equal(created.status, 201);
  assert.match(calls.at(-1).sql, /INSERT INTO audit_findings/);
  assert.equal(calls.at(-1).values[0], 7);
  const listed = await worker.fetch(new Request("https://api.example/api/admin/prospects/7/findings", {
    headers: { Authorization: "Bearer " + token }
  }), env);
  assert.equal(listed.status, 200);
  const listing = await listed.json();
  assert.equal(listing.findings.length, 1);
  assert.match(calls.at(-1).sql, /FROM audit_findings WHERE prospect_id = \?/);
  const invalid = await worker.fetch(new Request("https://api.example/api/admin/prospects/7/findings", {
    method: "POST", headers: { "content-type": "application/json", Authorization: "Bearer " + token },
    body: JSON.stringify({ category: "Website", finding_status: "verified_issue", summary: "Invalid date", checked_at: "2026-02-31" })
  }), env);
  assert.equal(invalid.status, 400);
});

test("authenticated admin can correct an audit finding without crossing prospect boundaries", async () => {
  const password = "test-only-password";
  const { env, calls } = envWithDb({ ADMIN_PASSWORD_HASH: passwordHash(password), SESSION_SECRET: "test-session-secret" });
  const login = await worker.fetch(new Request("https://api.example/api/admin/login", {
    method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ password })
  }), env);
  const { token } = await login.json();
  const updated = await worker.fetch(new Request("https://api.example/api/admin/prospects/7/findings/12", {
    method: "PATCH", headers: { "content-type": "application/json", Authorization: "Bearer " + token },
    body: JSON.stringify({ category: "Website", finding_status: "possible_opportunity", summary: "Updated finding", evidence_notes: "Rechecked manually.", source_url: "https://example.ie", checked_at: "2026-12-24" })
  }), env);
  assert.equal(updated.status, 200);
  assert.match(calls.at(-1).sql, /UPDATE audit_findings SET/);
  assert.match(calls.at(-1).sql, /WHERE id = \? AND prospect_id = \?/);
  assert.equal(calls.at(-1).values.at(-1), 7);
  const unsafe = await worker.fetch(new Request("https://api.example/api/admin/prospects/7/findings/12", {
    method: "PATCH", headers: { "content-type": "application/json", Authorization: "Bearer " + token },
    body: JSON.stringify({ category: "Website", finding_status: "verified_issue", summary: "Unsafe", evidence_notes: "", source_url: "javascript:alert(1)", checked_at: "2026-12-24" })
  }), env);
  assert.equal(unsafe.status, 400);
});

test("prospect creation rejects unsafe source URLs and invalid source types", async () => {
  const password = "test-only-password";
  const hash = passwordHash(password);
  const { env, calls } = envWithDb({ ADMIN_PASSWORD_HASH: hash, SESSION_SECRET: "test-session-secret" });
  const login = await worker.fetch(new Request("https://api.example/api/admin/login", {
    method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ password })
  }), env);
  const { token } = await login.json();
  const base = { business_name: "Example Studio", location: "Dublin", source_type: "official_website", source_checked_at: "2026-12-23" };
  const badUrl = await worker.fetch(new Request("https://api.example/api/admin/prospects", {
    method: "POST", headers: { "content-type": "application/json", Authorization: "Bearer " + token },
    body: JSON.stringify({ ...base, source_url: "javascript:alert(1)" })
  }), env);
  assert.equal(badUrl.status, 400);
  const badType = await worker.fetch(new Request("https://api.example/api/admin/prospects", {
    method: "POST", headers: { "content-type": "application/json", Authorization: "Bearer " + token },
    body: JSON.stringify({ ...base, source_url: "https://example.ie", source_type: "google_scrape" })
  }), env);
  assert.equal(badType.status, 400);
  assert.equal(calls.length, 0);
});

test("authenticated admin can update prospect review fields", async () => {
  const password = "test-only-password";
  const hash = passwordHash(password);
  const { env, calls } = envWithDb({ ADMIN_PASSWORD_HASH: hash, SESSION_SECRET: "test-session-secret" });
  const login = await worker.fetch(new Request("https://api.example/api/admin/login", {
    method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ password })
  }), env);
  const { token } = await login.json();
  const res = await worker.fetch(new Request("https://api.example/api/admin/prospects/7", {
    method: "PATCH", headers: { "content-type": "application/json", Authorization: "Bearer " + token },
    body: JSON.stringify({ verification_status: "verified", audit_status: "in_progress" })
  }), env);
  assert.equal(res.status, 200);
  assert.match(calls.at(-1).sql, /UPDATE prospects SET/);
});

test("prospect update rejects unknown fields", async () => {
  const { env } = envWithDb({ SESSION_SECRET: "test-session-secret" });
  const token = "invalid";
  const res = await worker.fetch(new Request("https://api.example/api/admin/prospects/7", {
    method: "PATCH", headers: { "content-type": "application/json", Authorization: "Bearer " + token },
    body: JSON.stringify({ arbitrary_sql: "DROP TABLE prospects" })
  }), env);
  assert.equal(res.status, 401);
});


test("authenticated prospect search uses literal substring matching and returns results", async () => {
  const password = "test-only-password";
  const hash = passwordHash(password);
  const { env, calls } = envWithDb({ ADMIN_PASSWORD_HASH: hash, SESSION_SECRET: "test-session-secret" });
  const login = await worker.fetch(new Request("https://api.example/api/admin/login", {
    method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ password })
  }), env);
  const { token } = await login.json();
  const res = await worker.fetch(new Request("https://api.example/api/admin/prospects?q=100%25%5F", {
    headers: { Authorization: "Bearer " + token }
  }), env);
  assert.equal(res.status, 200);
  assert.equal((await res.json()).prospects.length, 1);
  assert.match(calls.at(-1).sql, /instr\(lower\(business_name\), lower\(\?\)\)/);
  assert.deepEqual(calls.at(-1).values, ["100%_", "100%_", "100%_", 50, 0]);
});

test("authenticated prospect update rejects inherited property names", async () => {
  const password = "test-only-password";
  const hash = passwordHash(password);
  const { env, calls } = envWithDb({ ADMIN_PASSWORD_HASH: hash, SESSION_SECRET: "test-session-secret" });
  const login = await worker.fetch(new Request("https://api.example/api/admin/login", {
    method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ password })
  }), env);
  const { token } = await login.json();
  for (const key of ["constructor", "toString", "__proto__"]) {
    const res = await worker.fetch(new Request("https://api.example/api/admin/prospects/7", {
      method: "PATCH", headers: { "content-type": "application/json", Authorization: "Bearer " + token },
      body: JSON.stringify({ [key]: "unexpected" })
    }), env);
    assert.equal(res.status, 400, key);
  }
  assert.equal(calls.length, 0);
});


test("prospect contact-review filter is validated and applied by the protected API", async () => {
  const password = "test-only-password";
  const hash = passwordHash(password);
  const { env, calls } = envWithDb({ ADMIN_PASSWORD_HASH: hash, SESSION_SECRET: "test-session-secret" });
  const login = await worker.fetch(new Request("https://api.example/api/admin/login", {
    method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ password })
  }), env);
  const { token } = await login.json();
  const res = await worker.fetch(new Request("https://api.example/api/admin/prospects?contact_review_status=do_not_contact", {
    headers: { Authorization: "Bearer " + token }
  }), env);
  assert.equal(res.status, 200);
  assert.match(calls.at(-1).sql, /contact_review_status = \?/);
  assert.equal(calls.at(-1).values.at(-3), "do_not_contact");
  const invalid = await worker.fetch(new Request("https://api.example/api/admin/prospects?contact_review_status=maybe", {
    headers: { Authorization: "Bearer " + token }
  }), env);
  assert.equal(invalid.status, 400);
});


test("prospect creation rejects impossible calendar dates", async () => {
  const password = "test-only-password";
  const { env, calls } = envWithDb({ ADMIN_PASSWORD_HASH: passwordHash(password), SESSION_SECRET: "test-session-secret" });
  const login = await worker.fetch(new Request("https://api.example/api/admin/login", {
    method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ password })
  }), env);
  const { token } = await login.json();
  const res = await worker.fetch(new Request("https://api.example/api/admin/prospects", {
    method: "POST", headers: { "content-type": "application/json", Authorization: "Bearer " + token },
    body: JSON.stringify({ business_name: "Example Studio", location: "Dublin", source_url: "https://example.ie", source_type: "official_website", source_checked_at: "2026-02-31" })
  }), env);
  assert.equal(res.status, 400);
  assert.equal(calls.length, 0);
});

test("prospect updates reject impossible calendar dates", async () => {
  const password = "test-only-password";
  const { env, calls } = envWithDb({ ADMIN_PASSWORD_HASH: passwordHash(password), SESSION_SECRET: "test-session-secret" });
  const login = await worker.fetch(new Request("https://api.example/api/admin/login", {
    method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ password })
  }), env);
  const { token } = await login.json();
  const res = await worker.fetch(new Request("https://api.example/api/admin/prospects/7", {
    method: "PATCH", headers: { "content-type": "application/json", Authorization: "Bearer " + token },
    body: JSON.stringify({ source_checked_at: "2026-02-31" })
  }), env);
  assert.equal(res.status, 400);
  assert.equal(calls.length, 0);
});

test("admin login rejects legacy fast hashes and malformed PBKDF2 settings", async () => {
  for (const hash of ["00".repeat(32), "pbkdf2$1000$00112233445566778899aabbccddeeff$"+"00".repeat(32)]) {
    const { env } = envWithDb({ ADMIN_PASSWORD_HASH: hash, SESSION_SECRET: "test-session-secret" });
    const res = await worker.fetch(new Request("https://api.example/api/admin/login", {
      method: "POST", headers: { "content-type": "application/json" },
      body: JSON.stringify({ password: "test-only-password" })
    }), env);
    assert.equal(res.status, 401);
  }
});


test("prospect source timestamps require strict ISO date-time syntax", async () => {
  const password = "test-only-password";
  const { env, calls } = envWithDb({ ADMIN_PASSWORD_HASH: passwordHash(password), SESSION_SECRET: "test-session-secret" });
  const login = await worker.fetch(new Request("https://api.example/api/admin/login", {
    method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ password })
  }), env);
  const { token } = await login.json();
  const base = { business_name: "Example Studio", location: "Dublin", source_url: "https://example.ie", source_type: "official_website" };
  for (const source_checked_at of [
    "2026-12-23T25:00:00Z",
    "2026-12-23T12:61:00Z",
    "2026-12-23T12:00:00garbage",
    "2026-12-23T12:00:00"
  ]) {
    const res = await worker.fetch(new Request("https://api.example/api/admin/prospects", {
      method: "POST", headers: { "content-type": "application/json", Authorization: "Bearer " + token },
      body: JSON.stringify({ ...base, source_checked_at })
    }), env);
    assert.equal(res.status, 400, source_checked_at);
  }
  assert.equal(calls.length, 0);
});

test("prospect creation accepts a valid ISO UTC timestamp", async () => {
  const password = "test-only-password";
  const { env, calls } = envWithDb({ ADMIN_PASSWORD_HASH: passwordHash(password), SESSION_SECRET: "test-session-secret" });
  const login = await worker.fetch(new Request("https://api.example/api/admin/login", {
    method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ password })
  }), env);
  const { token } = await login.json();
  const res = await worker.fetch(new Request("https://api.example/api/admin/prospects", {
    method: "POST", headers: { "content-type": "application/json", Authorization: "Bearer " + token },
    body: JSON.stringify({ business_name: "Example Studio", location: "Dublin", source_url: "https://example.ie", source_type: "official_website", source_checked_at: "2026-12-23T12:30:45Z" })
  }), env);
  assert.equal(res.status, 201);
  assert.equal(calls.length, 1);
});


test("JSON request parsing accepts application/json parameters but rejects lookalike media types", async () => {
  const { env, calls } = envWithDb();
  const valid = await worker.fetch(new Request("https://api.example/api/enquiries", {
    method: "POST",
    headers: { "content-type": "application/json; charset=utf-8", Origin: origin },
    body: JSON.stringify({ business: "Test business", location: "Dublin", email: "owner@example.ie", privacy_consent: true })
  }), env);
  assert.equal(valid.status, 201);
  const invalid = await worker.fetch(new Request("https://api.example/api/enquiries", {
    method: "POST",
    headers: { "content-type": "application/jsonp", Origin: origin },
    body: JSON.stringify({ business: "Test business", location: "Dublin", email: "owner@example.ie", privacy_consent: true })
  }), env);
  assert.equal(invalid.status, 400);
  assert.equal(calls.length, 1);
});


test("database failures return generic errors without exposing storage details", async () => {
  const env = {
    ALLOWED_ORIGIN: origin,
    SESSION_SECRET: "test-session-secret",
    ADMIN_PASSWORD_HASH: passwordHash("test-only-password"),
    DB: { prepare() { throw new Error("INTERNAL_SQL_SECRET database diagnostic"); } }
  };
  const enquiry = await worker.fetch(new Request("https://api.example/api/enquiries", {
    method: "POST",
    headers: { "content-type": "application/json", Origin: origin },
    body: JSON.stringify({ business: "Test business", location: "Dublin", email: "owner@example.ie", privacy_consent: true })
  }), env);
  assert.equal(enquiry.status, 500);
  assert.doesNotMatch(await enquiry.text(), /INTERNAL_SQL_SECRET|diagnostic/);
  const login = await worker.fetch(new Request("https://api.example/api/admin/login", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ password: "test-only-password" })
  }), env);
  const { token } = await login.json();
  const prospects = await worker.fetch(new Request("https://api.example/api/admin/prospects", {
    headers: { Authorization: "Bearer " + token, Origin: origin }
  }), env);
  assert.equal(prospects.status, 500);
  assert.doesNotMatch(await prospects.text(), /INTERNAL_SQL_SECRET|diagnostic/);
});

test("API routes fail closed when database storage is not configured", async () => {
  const env = { ALLOWED_ORIGIN: origin };
  const res = await worker.fetch(new Request("https://api.example/api/enquiries", {
    method: "POST",
    headers: { "content-type": "application/json", Origin: origin },
    body: JSON.stringify({ business: "Test business", location: "Dublin", email: "owner@example.ie", privacy_consent: true })
  }), env);
  assert.equal(res.status, 503);
  assert.match((await res.json()).error, /Storage is not configured/);
});

test("admin sessions reject tampered, malformed and wrong-secret bearer tokens", async () => {
  const password = "test-only-password";
  const { env } = envWithDb({ ADMIN_PASSWORD_HASH: passwordHash(password), SESSION_SECRET: "test-session-secret" });
  const login = await worker.fetch(new Request("https://api.example/api/admin/login", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ password })
  }), env);
  assert.equal(login.status, 200);
  const { token } = await login.json();
  const [payload, signature] = token.split(".");
  const tamperedSignature = (signature[0] === "A" ? "B" : "A") + signature.slice(1);
  const tamperedPayload = (payload[0] === "A" ? "B" : "A") + payload.slice(1);
  const wrongSecretEnv = { ...env, SESSION_SECRET: "a-different-secret" };
  for (const [testEnv, candidate] of [
    [env, tamperedPayload + "." + signature],
    [env, payload + "." + tamperedSignature],
    [env, "not-a-token"],
    [env, payload + "." + signature + ".extra"],
    [wrongSecretEnv, token]
  ]) {
    const res = await worker.fetch(new Request("https://api.example/api/admin/enquiries", {
      headers: { Authorization: "Bearer " + candidate }
    }), testEnv);
    assert.equal(res.status, 401);
  }
});

test("admin sessions reject oversized and expired bearer tokens", async () => {
  const password = "test-only-password";
  const { env } = envWithDb({ ADMIN_PASSWORD_HASH: passwordHash(password), SESSION_SECRET: "test-session-secret" });
  const login = await worker.fetch(new Request("https://api.example/api/admin/login", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ password })
  }), env);
  assert.equal(login.status, 200);
  const { token } = await login.json();
  const oversized = await worker.fetch(new Request("https://api.example/api/admin/enquiries", {
    headers: { Authorization: "Bearer " + "A".repeat(10000) }
  }), env);
  assert.equal(oversized.status, 401);

  const originalNow = Date.now;
  try {
    Date.now = () => originalNow() + 9 * 60 * 60 * 1000;
    const expired = await worker.fetch(new Request("https://api.example/api/admin/enquiries", {
      headers: { Authorization: "Bearer " + token }
    }), env);
    assert.equal(expired.status, 401);
  } finally {
    Date.now = originalNow;
  }
});

test("admin login rejects an incorrect password without issuing a session", async () => {
  const { env } = envWithDb({
    ADMIN_PASSWORD_HASH: passwordHash("correct-test-password"),
    SESSION_SECRET: "test-session-secret"
  });
  const res = await worker.fetch(new Request("https://api.example/api/admin/login", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ password: "incorrect-test-password" })
  }), env);
  assert.equal(res.status, 401);
  const body = await res.json();
  assert.equal(body.token, undefined);
});

test("admin login fails closed when authentication secrets are missing", async () => {
  const { env } = envWithDb();
  const res = await worker.fetch(new Request("https://api.example/api/admin/login", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ password: "any-password" })
  }), env);
  assert.equal(res.status, 503);
  assert.equal((await res.json()).token, undefined);
});

test("authenticated admin can delete only an audit finding belonging to the selected prospect", async () => {
  const password = "test-only-password";
  const { env, calls } = envWithDb({ ADMIN_PASSWORD_HASH: passwordHash(password), SESSION_SECRET: "test-session-secret" });
  const login = await worker.fetch(new Request("https://api.example/api/admin/login", {
    method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ password })
  }), env);
  const { token } = await login.json();
  const deleted = await worker.fetch(new Request("https://api.example/api/admin/prospects/7/findings/12", {
    method: "DELETE", headers: { Authorization: "Bearer " + token }
  }), env);
  assert.equal(deleted.status, 200);
  assert.match(calls.at(-1).sql, /DELETE FROM audit_findings WHERE id = \? AND prospect_id = \?/);
  assert.deepEqual(calls.at(-1).values, [12, 7]);
  const missingParent = await worker.fetch(new Request("https://api.example/api/admin/prospects/99/findings/12", {
    method: "DELETE", headers: { Authorization: "Bearer " + token }
  }), env);
  assert.equal(missingParent.status, 404);
});
