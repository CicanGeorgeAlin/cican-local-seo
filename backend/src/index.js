/**
 * CICAN LOCAL SEO — enquiry and administration API.
 * Secrets are Worker secrets, never frontend files or repository contents.
 */
const JSON_HEADERS = { "content-type": "application/json; charset=utf-8" };
const TOKEN_TTL_SECONDS = 8 * 60 * 60;

function response(body, status = 200, origin = "", extra = {}) {
  const headers = new Headers(JSON_HEADERS);
  headers.set("cache-control", "no-store");
  if (origin) {
    headers.set("access-control-allow-origin", origin);
    headers.set("access-control-allow-credentials", "true");
    headers.set("vary", "Origin");
    headers.set("access-control-allow-methods", "GET, POST, PATCH, OPTIONS");
    headers.set("access-control-allow-headers", "Content-Type, Authorization");
  }
  for (const [key, value] of Object.entries(extra)) headers.set(key, value);
  return new Response(JSON.stringify(body), { status, headers });
}
function clean(value, max = 180) {
  return String(value ?? "").trim().replace(/[\u0000-\u001f\u007f]/g, "").slice(0, max);
}
function toBase64Url(bytes) {
  let binary = "";
  for (const byte of bytes) binary += String.fromCharCode(byte);
  return btoa(binary).replace(/=/g, "").replace(/\+/g, "-").replace(/\//g, "_");
}
function fromBase64Url(value) {
  const base = value.replace(/-/g, "+").replace(/_/g, "/");
  const padded = base + "=".repeat((4 - base.length % 4) % 4);
  return Uint8Array.from(atob(padded), char => char.charCodeAt(0));
}
async function hmacKey(secret) {
  return crypto.subtle.importKey("raw", new TextEncoder().encode(secret), { name: "HMAC", hash: "SHA-256" }, false, ["sign", "verify"]);
}
async function issueToken(secret) {
  const payload = toBase64Url(new TextEncoder().encode(JSON.stringify({ exp: Math.floor(Date.now() / 1000) + TOKEN_TTL_SECONDS })));
  const key = await hmacKey(secret);
  const signature = new Uint8Array(await crypto.subtle.sign("HMAC", key, new TextEncoder().encode(payload)));
  return payload + "." + toBase64Url(signature);
}
async function validToken(token, secret) {
  try {
    const [payload, signature, extra] = String(token || "").split(".");
    if (!payload || !signature || extra) return false;
    const key = await hmacKey(secret);
    const valid = await crypto.subtle.verify("HMAC", key, fromBase64Url(signature), new TextEncoder().encode(payload));
    if (!valid) return false;
    const data = JSON.parse(new TextDecoder().decode(fromBase64Url(payload)));
    return Number.isInteger(data.exp) && data.exp > Math.floor(Date.now() / 1000);
  } catch { return false; }
}
async function authorised(request, env) {
  const header = request.headers.get("authorization") || "";
  const token = header.startsWith("Bearer ") ? header.slice(7) : "";
  return Boolean(env.SESSION_SECRET && token && await validToken(token, env.SESSION_SECRET));
}
async function readJson(request) {
  if (!(request.headers.get("content-type") || "").toLowerCase().includes("application/json")) return null;
  try { return await request.json(); } catch { return null; }
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    const origin = request.headers.get("Origin") || "";
    const allowedOrigin = env.ALLOWED_ORIGIN || "";
    if (origin && allowedOrigin && origin !== allowedOrigin) return response({ error: "Origin not allowed." }, 403);
    const corsOrigin = origin && origin === allowedOrigin ? origin : "";

    if (request.method === "OPTIONS") {
      if (!corsOrigin) return response({ error: "Origin not allowed." }, 403);
      return new Response(null, { status: 204, headers: {
        "access-control-allow-origin": corsOrigin,
        "access-control-allow-credentials": "true",
        "access-control-allow-methods": "GET, POST, PATCH, OPTIONS",
        "access-control-allow-headers": "Content-Type, Authorization",
        "access-control-max-age": "86400", "vary": "Origin"
      }});
    }
    if (url.pathname === "/api/health" && request.method === "GET") {
      return response({ ok: true, service: "CICAN LOCAL SEO API", storage: env.DB ? "configured" : "not configured" });
    }
    if (!env.DB && url.pathname.startsWith("/api/")) return response({ error: "Storage is not configured." }, 503, corsOrigin);

    if (url.pathname === "/api/enquiries" && request.method === "POST") {
      const length = Number(request.headers.get("content-length") || 0);
      if (length > 10000) return response({ error: "Request is too large." }, 413, corsOrigin);
      const data = await readJson(request);
      if (!data || typeof data !== "object" || Array.isArray(data)) return response({ error: "Invalid JSON request." }, 400, corsOrigin);
      if (clean(data.company_website, 200)) return response({ ok: true }, 202, corsOrigin);
      const business = clean(data.business, 120);
      const website = clean(data.website, 300);
      const location = clean(data.location, 120);
      const email = clean(data.email, 254).toLowerCase();
      if (!business || !location || !email || data.privacy_consent !== true) return response({ error: "Please complete the required fields and privacy acknowledgement." }, 400, corsOrigin);
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return response({ error: "Please provide a valid email address." }, 400, corsOrigin);
      if (website) {
        try { const parsed = new URL(website); if (!["http:", "https:"].includes(parsed.protocol)) throw new Error("scheme"); }
        catch { return response({ error: "Please provide a valid website URL." }, 400, corsOrigin); }
      }
      try {
        const result = await env.DB.prepare("INSERT INTO enquiries (business, website, location, email, privacy_acknowledged, created_at) VALUES (?, ?, ?, ?, 1, ?)")
          .bind(business, website || null, location, email, new Date().toISOString()).run();
        return response({ ok: true, reference: String(result.meta?.last_row_id ?? "") }, 201, corsOrigin);
      } catch { return response({ error: "We couldn't save your enquiry. Please try again later." }, 500, corsOrigin); }
    }

    if (url.pathname === "/api/admin/login" && request.method === "POST") {
      if (!env.ADMIN_PASSWORD_HASH || !env.SESSION_SECRET) return response({ error: "Admin authentication is not configured." }, 503, corsOrigin);
      const data = await readJson(request);
      if (!data || typeof data.password !== "string" || data.password.length > 200) return response({ error: "Invalid login request." }, 400, corsOrigin);
      const digest = new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(data.password)));
      const supplied = Array.from(digest, b => b.toString(16).padStart(2, "0")).join("");
      if (supplied !== env.ADMIN_PASSWORD_HASH.toLowerCase()) return response({ error: "The password was not accepted." }, 401, corsOrigin);
      return response({ ok: true, token: await issueToken(env.SESSION_SECRET), expires_in: TOKEN_TTL_SECONDS }, 200, corsOrigin);
    }

    if (url.pathname.startsWith("/api/admin/")) {
      if (!env.SESSION_SECRET || !(await authorised(request, env))) return response({ error: "Authentication required." }, 401, corsOrigin);
      if (url.pathname === "/api/admin/enquiries" && request.method === "GET") {
        try {
          const result = await env.DB.prepare("SELECT id, business, website, location, email, status, created_at FROM enquiries ORDER BY created_at DESC LIMIT 200").all();
          return response({ ok: true, enquiries: result.results || [] }, 200, corsOrigin);
        } catch { return response({ error: "Could not load enquiries." }, 500, corsOrigin); }
      }
      const match = url.pathname.match(/^\/api\/admin\/enquiries\/(\d+)$/);
      if (match && request.method === "PATCH") {
        const id = Number(match[1]);
        const data = await readJson(request);
        const allowed = ["new", "reviewed", "contacted", "closed", "archived"];
        if (!data || !allowed.includes(data.status)) return response({ error: "Invalid enquiry status." }, 400, corsOrigin);
        try {
          const result = await env.DB.prepare("UPDATE enquiries SET status = ? WHERE id = ?").bind(data.status, id).run();
          if (!result.meta?.changes) return response({ error: "Enquiry not found." }, 404, corsOrigin);
          return response({ ok: true, id, status: data.status }, 200, corsOrigin);
        } catch { return response({ error: "Could not update enquiry." }, 500, corsOrigin); }
      }
    }
    return response({ error: "Not found." }, 404, corsOrigin);
  }
};
