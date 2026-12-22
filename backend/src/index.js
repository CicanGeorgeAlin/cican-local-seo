/**
 * CICAN LOCAL SEO — private enquiry API
 * Cloudflare Worker + D1. Never place secrets in the GitHub Pages frontend.
 */
const JSON_HEADERS = { "content-type": "application/json; charset=utf-8" };

function response(body, status = 200, origin = "") {
  const headers = new Headers(JSON_HEADERS);
  headers.set("cache-control", "no-store");
  if (origin) {
    headers.set("access-control-allow-origin", origin);
    headers.set("vary", "Origin");
    headers.set("access-control-allow-methods", "POST, OPTIONS");
    headers.set("access-control-allow-headers", "Content-Type");
  }
  return new Response(JSON.stringify(body), { status, headers });
}

function clean(value, max = 180) {
  return String(value ?? "").trim().replace(/[\u0000-\u001f\u007f]/g, "").slice(0, max);
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    const origin = request.headers.get("Origin") || "";
    const allowedOrigin = env.ALLOWED_ORIGIN || "";

    if (origin && allowedOrigin && origin !== allowedOrigin) {
      return response({ error: "Origin not allowed." }, 403);
    }
    const corsOrigin = origin && origin === allowedOrigin ? origin : "";

    if (request.method === "OPTIONS") {
      if (!corsOrigin) return response({ error: "Origin not allowed." }, 403);
      return new Response(null, {
        status: 204,
        headers: {
          "access-control-allow-origin": corsOrigin,
          "access-control-allow-methods": "POST, OPTIONS",
          "access-control-allow-headers": "Content-Type",
          "access-control-max-age": "86400",
          "vary": "Origin"
        }
      });
    }

    if (url.pathname === "/api/health" && request.method === "GET") {
      return response({ ok: true, service: "CICAN LOCAL SEO enquiry API", storage: "configured" });
    }
    if (url.pathname !== "/api/enquiries" || request.method !== "POST") {
      return response({ error: "Not found." }, 404, corsOrigin);
    }
    if (!env.DB) return response({ error: "Storage is not configured." }, 503, corsOrigin);

    const contentType = request.headers.get("content-type") || "";
    if (!contentType.toLowerCase().includes("application/json")) {
      return response({ error: "Send JSON only." }, 415, corsOrigin);
    }
    const length = Number(request.headers.get("content-length") || 0);
    if (length > 10000) return response({ error: "Request is too large." }, 413, corsOrigin);

    let data;
    try {
      data = await request.json();
    } catch {
      return response({ error: "Invalid JSON." }, 400, corsOrigin);
    }
    if (!data || typeof data !== "object" || Array.isArray(data)) {
      return response({ error: "Invalid request." }, 400, corsOrigin);
    }

    // Quiet bot trap. Do not store or disclose the submitted value.
    if (clean(data.company_website, 200)) return response({ ok: true }, 202, corsOrigin);

    const business = clean(data.business, 120);
    const website = clean(data.website, 300);
    const location = clean(data.location, 120);
    const email = clean(data.email, 254).toLowerCase();
    const consent = data.privacy_consent === true;

    if (!business || !location || !email || !consent) {
      return response({ error: "Please complete the required fields and privacy acknowledgement." }, 400, corsOrigin);
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      return response({ error: "Please provide a valid email address." }, 400, corsOrigin);
    }
    if (website) {
      try {
        const parsed = new URL(website);
        if (!["http:", "https:"].includes(parsed.protocol)) throw new Error("scheme");
      } catch {
        return response({ error: "Please provide a valid website URL." }, 400, corsOrigin);
      }
    }

    try {
      const result = await env.DB.prepare(
        "INSERT INTO enquiries (business, website, location, email, privacy_acknowledged, created_at) VALUES (?, ?, ?, ?, 1, ?)"
      ).bind(business, website || null, location, email, new Date().toISOString()).run();
      return response({ ok: true, reference: String(result.meta?.last_row_id ?? "") }, 201, corsOrigin);
    } catch {
      return response({ error: "We couldn't save your enquiry. Please try again later." }, 500, corsOrigin);
    }
  }
};
