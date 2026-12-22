import test from "node:test";
import assert from "node:assert/strict";
import worker from "../src/index.js";

const origin = "https://cicangeorgealin.github.io";
function envWithDb() {
  const calls = [];
  const DB = {
    prepare(sql) {
      return {
        bind(...values) {
          calls.push({ sql, values });
          return { async run() { return { meta: { last_row_id: 7 } }; } };
        }
      };
    }
  };
  return { env: { DB, ALLOWED_ORIGIN: origin }, calls };
}

test("health endpoint reports service availability", async () => {
  const { env } = envWithDb();
  const res = await worker.fetch(new Request("https://api.example/api/health"), env);
  assert.equal(res.status, 200);
  assert.equal((await res.json()).ok, true);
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
    body: JSON.stringify({
      business: "Test business",
      website: "https://example.ie",
      location: "Dublin",
      email: "owner@example.ie",
      privacy_consent: true
    })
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
