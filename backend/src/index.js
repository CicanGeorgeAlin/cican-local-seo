/**
 * CICAN LOCAL SEO — enquiry and administration API.
 * Secrets are Worker secrets, never frontend files or repository contents.
 */
const JSON_HEADERS = { "content-type": "application/json; charset=utf-8" };
const TOKEN_TTL_SECONDS = 8 * 60 * 60;

function response(body, status = 200, origin = "", extra = {}) {
  const headers = new Headers(JSON_HEADERS);
  headers.set("cache-control", "no-store");
  headers.set("x-content-type-options", "nosniff");
  headers.set("x-frame-options", "DENY");
  headers.set("referrer-policy", "no-referrer");
  headers.set("permissions-policy", "camera=(), microphone=(), geolocation=()");
  headers.set("content-security-policy", "default-src 'none'; frame-ancestors 'none'; base-uri 'none'; form-action 'none'");
  if (origin) {
    headers.set("access-control-allow-origin", origin);
    headers.set("access-control-allow-credentials", "true");
    headers.set("vary", "Origin");
    headers.set("access-control-allow-methods", "GET, POST, PATCH, DELETE, OPTIONS");
    headers.set("access-control-allow-headers", "Content-Type, Authorization");
  }
  for (const [key, value] of Object.entries(extra)) headers.set(key, value);
  return new Response(JSON.stringify(body), { status, headers });
}
function clean(value, max = 180) {
  return String(value ?? "").trim().replace(/[\u0000-\u001f\u007f]/g, "").slice(0, max);
}
function validIsoDate(value) {
  const match = /^(\d{4})-(\d{2})-(\d{2})(?:T(?:[01]\d|2[0-3]):[0-5]\d(?::[0-5]\d(?:\.\d{1,3})?)?(?:Z|[+-](?:[01]\d|2[0-3]):[0-5]\d))?$/.exec(String(value || ""));
  if (!match || !Number.isFinite(Date.parse(value))) return false;
  const date = new Date(0);
  date.setUTCHours(0, 0, 0, 0);
  date.setUTCFullYear(Number(match[1]), Number(match[2]) - 1, Number(match[3]));
  return date.toISOString().slice(0, 10) === match[0].slice(0, 10);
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
async function verifyAdminPassword(password, encoded) {
  try {
    const [scheme, iterationText, saltHex, expectedHex, extra] = String(encoded || "").split("$");
    const iterations = Number(iterationText);
    if (scheme !== "pbkdf2" || extra !== undefined || !Number.isInteger(iterations) || iterations < 310000 || iterations > 1000000) return false;
    if (!/^[a-f0-9]{32}$/i.test(saltHex) || !/^[a-f0-9]{64}$/i.test(expectedHex)) return false;
    const salt = Uint8Array.from(saltHex.match(/../g), byte => parseInt(byte, 16));
    const material = await crypto.subtle.importKey("raw", new TextEncoder().encode(password), "PBKDF2", false, ["deriveBits"]);
    const bits = await crypto.subtle.deriveBits({ name: "PBKDF2", hash: "SHA-256", salt, iterations }, material, 256);
    const actual = new Uint8Array(bits);
    const expected = Uint8Array.from(expectedHex.match(/../g), byte => parseInt(byte, 16));
    let difference = 0;
    for (let i = 0; i < actual.length; i++) difference |= actual[i] ^ expected[i];
    return difference === 0;
  } catch { return false; }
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
    // Bound parsing work and require the exact unpadded base64url HMAC-SHA256 length.
    if (payload.length > 512 || signature.length !== 43 || !/^[A-Za-z0-9_-]+$/.test(payload) || !/^[A-Za-z0-9_-]{43}$/.test(signature)) return false;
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
const TOO_LARGE = Symbol("request-too-large");
async function readJson(request, maxBytes = 16000) {
  const mediaType = (request.headers.get("content-type") || "").split(";", 1)[0].trim().toLowerCase();
  if (mediaType !== "application/json") return null;
  const declaredLength = Number(request.headers.get("content-length") || 0);
  if (declaredLength > maxBytes) return TOO_LARGE;
  if (!request.body) return null;
  const reader = request.body.getReader();
  const chunks = [];
  let total = 0;
  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      total += value.byteLength;
      if (total > maxBytes) {
        await reader.cancel();
        return TOO_LARGE;
      }
      chunks.push(value);
    }
  } catch {
    return null;
  }
  try {
    const bytes = new Uint8Array(total);
    let offset = 0;
    for (const chunk of chunks) {
      bytes.set(chunk, offset);
      offset += chunk.byteLength;
    }
    return JSON.parse(new TextDecoder("utf-8", { fatal: true }).decode(bytes));
  } catch { return null; }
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
        "access-control-allow-methods": "GET, POST, PATCH, DELETE, OPTIONS",
        "access-control-allow-headers": "Content-Type, Authorization",
        "access-control-max-age": "86400", "vary": "Origin",
        "x-content-type-options": "nosniff",
        "x-frame-options": "DENY",
        "referrer-policy": "no-referrer",
        "permissions-policy": "camera=(), microphone=(), geolocation=()",
        "content-security-policy": "default-src 'none'; frame-ancestors 'none'; base-uri 'none'; form-action 'none'"
      }});
    }
    if (url.pathname === "/api/health" && request.method === "GET") {
      return response({ ok: true, service: "CICAN LOCAL SEO API", storage: env.DB ? "configured" : "not configured" }, 200, corsOrigin);
    }
    if (!env.DB && url.pathname.startsWith("/api/")) return response({ error: "Storage is not configured." }, 503, corsOrigin);

    if (url.pathname === "/api/enquiries" && request.method === "POST") {
      const data = await readJson(request, 10000);
      if (data === TOO_LARGE) return response({ error: "Request is too large." }, 413, corsOrigin);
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
      const data = await readJson(request, 2048);
      if (data === TOO_LARGE) return response({ error: "Request is too large." }, 413, corsOrigin);
      if (!data || typeof data.password !== "string" || data.password.length > 200) return response({ error: "Invalid login request." }, 400, corsOrigin);
      if (!(await verifyAdminPassword(data.password, env.ADMIN_PASSWORD_HASH))) return response({ error: "The password was not accepted." }, 401, corsOrigin);
      return response({ ok: true, token: await issueToken(env.SESSION_SECRET), expires_in: TOKEN_TTL_SECONDS }, 200, corsOrigin);
    }

    if (url.pathname.startsWith("/api/admin/")) {
      if (!env.SESSION_SECRET || !(await authorised(request, env))) return response({ error: "Authentication required." }, 401, corsOrigin);
      if (url.pathname === "/api/admin/enquiries" && request.method === "GET") {
        try {
          const limit = Math.min(100, Math.max(1, Number.parseInt(url.searchParams.get("limit") || "50", 10) || 50));
          const offset = Math.min(1000000, Math.max(0, Number.parseInt(url.searchParams.get("offset") || "0", 10) || 0));
          const count = await env.DB.prepare("SELECT COUNT(*) AS total FROM enquiries").first();
          const result = await env.DB.prepare("SELECT id, business, website, location, email, status, created_at FROM enquiries ORDER BY created_at DESC, id DESC LIMIT ? OFFSET ?").bind(limit, offset).all();
          const total = Number(count?.total || 0);
          return response({ ok: true, enquiries: result.results || [], pagination: { total, limit, offset, has_more: offset + (result.results || []).length < total } }, 200, corsOrigin);
        } catch { return response({ error: "Could not load enquiries." }, 500, corsOrigin); }
      }
      if (url.pathname === "/api/admin/prospects" && request.method === "GET") {
        const q = clean(url.searchParams.get("q"), 100);
        const verification = clean(url.searchParams.get("verification_status"), 40);
        const audit = clean(url.searchParams.get("audit_status"), 40);
        const contact = clean(url.searchParams.get("contact_review_status"), 40);
        const clauses = [], values = [];
        if (q) { clauses.push("(instr(lower(business_name), lower(?)) > 0 OR instr(lower(category), lower(?)) > 0 OR instr(lower(location), lower(?)) > 0)"); values.push(q, q, q); }
        for (const [field, value, allowed] of [
          ["verification_status", verification, ["unverified", "partially_verified", "verified"]],
          ["audit_status", audit, ["not_started", "in_progress", "completed", "not_applicable"]],
          ["contact_review_status", contact, ["not_reviewed", "eligible_for_human_review", "do_not_contact", "objection_recorded"]]
        ]) if (value) { if (!allowed.includes(value)) return response({ error: "Invalid " + field + "." }, 400, corsOrigin); clauses.push(field + " = ?"); values.push(value); }
        try {
          const where = clauses.length ? " WHERE " + clauses.join(" AND ") : "";
          const limit = Math.min(100, Math.max(1, Number.parseInt(url.searchParams.get("limit") || "50", 10) || 50));
          const offset = Math.min(1000000, Math.max(0, Number.parseInt(url.searchParams.get("offset") || "0", 10) || 0));
          const count = await env.DB.prepare("SELECT COUNT(*) AS total FROM prospects" + where).bind(...values).first();
          const result = await env.DB.prepare("SELECT id, business_name, category, location, website, public_business_email, public_business_phone, source_url, source_type, source_checked_at, verification_status, confidence, evidence_notes, audit_status, contact_review_status, created_at, updated_at FROM prospects" + where + " ORDER BY updated_at DESC, id DESC LIMIT ? OFFSET ?").bind(...values, limit, offset).all();
          const total = Number(count?.total || 0);
          return response({ ok: true, prospects: result.results || [], pagination: { total, limit, offset, has_more: offset + (result.results || []).length < total } }, 200, corsOrigin);
        } catch { return response({ error: "Could not load prospects. Confirm the prospects table migration has been applied." }, 500, corsOrigin); }
      }
      if (url.pathname === "/api/admin/prospects" && request.method === "POST") {
        const data = await readJson(request, 16000);
        if (data === TOO_LARGE) return response({ error: "Request is too large." }, 413, corsOrigin);
        if (!data || typeof data !== "object" || Array.isArray(data)) return response({ error: "Invalid JSON request." }, 400, corsOrigin);
        const fields = {
          business_name: clean(data.business_name,160), category: clean(data.category,100), location: clean(data.location,160),
          website: clean(data.website,1000), public_business_email: clean(data.public_business_email,254).toLowerCase(),
          public_business_phone: clean(data.public_business_phone,60), source_url: clean(data.source_url,1000),
          source_type: clean(data.source_type,40), source_checked_at: clean(data.source_checked_at,40),
          verification_status: clean(data.verification_status || "unverified",40), confidence: clean(data.confidence || "low",20),
          evidence_notes: clean(data.evidence_notes,4000), audit_status: clean(data.audit_status || "not_started",40),
          contact_review_status: clean(data.contact_review_status || "not_reviewed",40)
        };
        if (!fields.business_name || !fields.location || !fields.source_url || !fields.source_checked_at) return response({ error: "Business name, location, source URL and source checked date are required." },400,corsOrigin);
        const enums = {source_type:["official_website","official_register","licensed_provider","manual_field_check","other_permitted_source"],verification_status:["unverified","partially_verified","verified"],confidence:["low","medium","high"],audit_status:["not_started","in_progress","completed","not_applicable"],contact_review_status:["not_reviewed","eligible_for_human_review","do_not_contact","objection_recorded"]};
        for (const [key,allowed] of Object.entries(enums)) if (!allowed.includes(fields[key])) return response({error:"Invalid "+key+"."},400,corsOrigin);
        if (!validIsoDate(fields.source_checked_at)) return response({error:"Source checked date must be a valid ISO date or timestamp."},400,corsOrigin);
        if (fields.public_business_email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(fields.public_business_email)) return response({error:"Invalid public business email."},400,corsOrigin);
        for (const key of ["website","source_url"]) if (fields[key]) { try {const u=new URL(fields[key]);if(!["http:","https:"].includes(u.protocol))throw Error();}catch{return response({error:"Website and source URL must use http or https."},400,corsOrigin);} }
        const now=new Date().toISOString();
        try {
          const r=await env.DB.prepare("INSERT INTO prospects (business_name,category,location,website,public_business_email,public_business_phone,source_url,source_type,source_checked_at,verification_status,confidence,evidence_notes,audit_status,contact_review_status,created_at,updated_at) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)").bind(fields.business_name,fields.category||null,fields.location,fields.website||null,fields.public_business_email||null,fields.public_business_phone||null,fields.source_url,fields.source_type,fields.source_checked_at,fields.verification_status,fields.confidence,fields.evidence_notes,fields.audit_status,fields.contact_review_status,now,now).run();
          return response({ok:true,id:Number(r.meta?.last_row_id||0)},201,corsOrigin);
        } catch {return response({error:"Could not save prospect. Confirm the prospects table migration has been applied."},500,corsOrigin);}
      }
      const findingsMatch = url.pathname.match(/^\/api\/admin\/prospects\/(\d+)\/findings$/);
      if (findingsMatch && ["GET", "POST"].includes(request.method)) {
        const prospectId = Number(findingsMatch[1]);
        try {
          const parent = await env.DB.prepare("SELECT id FROM prospects WHERE id = ?").bind(prospectId).first();
          if (!parent) return response({ error: "Prospect not found." }, 404, corsOrigin);
          if (request.method === "GET") {
            const result = await env.DB.prepare("SELECT id, prospect_id, category, finding_status, summary, evidence_notes, source_url, checked_at, created_at, updated_at FROM audit_findings WHERE prospect_id = ? ORDER BY updated_at DESC, id DESC").bind(prospectId).all();
            return response({ ok: true, findings: result.results || [] }, 200, corsOrigin);
          }
          const data = await readJson(request, 6000);
          if (data === TOO_LARGE) return response({ error: "Request is too large." }, 413, corsOrigin);
          if (!data || typeof data !== "object" || Array.isArray(data)) return response({ error: "Invalid JSON request." }, 400, corsOrigin);
          const category = clean(data.category, 80);
          const status = clean(data.finding_status, 40);
          const summary = clean(data.summary, 240);
          const notes = clean(data.evidence_notes, 3000);
          const sourceUrl = clean(data.source_url, 1000);
          const checkedAt = clean(data.checked_at, 40);
          if (!category || !summary || !checkedAt) return response({ error: "Category, summary and checked date are required." }, 400, corsOrigin);
          if (!["verified_issue", "possible_opportunity", "not_checked", "not_applicable"].includes(status)) return response({ error: "Invalid finding status." }, 400, corsOrigin);
          if (!validIsoDate(checkedAt)) return response({ error: "Checked date must be a valid ISO date or timestamp." }, 400, corsOrigin);
          if (sourceUrl) { try { const parsed = new URL(sourceUrl); if (!["http:", "https:"].includes(parsed.protocol)) throw Error(); } catch { return response({ error: "Evidence source must use http or https." }, 400, corsOrigin); } }
          const now = new Date().toISOString();
          const saved = await env.DB.prepare("INSERT INTO audit_findings (prospect_id, category, finding_status, summary, evidence_notes, source_url, checked_at, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)").bind(prospectId, category, status, summary, notes, sourceUrl || null, checkedAt, now, now).run();
          return response({ ok: true, id: Number(saved.meta?.last_row_id || 0) }, 201, corsOrigin);
        } catch { return response({ error: "Could not access audit findings. Confirm the audit findings migration has been applied." }, 500, corsOrigin); }
      }
      const findingMatch = url.pathname.match(/^\/api\/admin\/prospects\/(\d+)\/findings\/(\d+)$/);
      if (findingMatch && request.method === "PATCH") {
        const prospectId = Number(findingMatch[1]);
        const findingId = Number(findingMatch[2]);
        const data = await readJson(request, 6000);
        if (data === TOO_LARGE) return response({ error: "Request is too large." }, 413, corsOrigin);
        if (!data || typeof data !== "object" || Array.isArray(data)) return response({ error: "Invalid JSON request." }, 400, corsOrigin);
        const allowed = ["category", "finding_status", "summary", "evidence_notes", "source_url", "checked_at"];
        if (Object.keys(data).some(key => !allowed.includes(key)) || !Object.keys(data).length) return response({ error: "Unsupported or empty finding update." }, 400, corsOrigin);
        const category = clean(data.category, 80);
        const status = clean(data.finding_status, 40);
        const summary = clean(data.summary, 240);
        const notes = clean(data.evidence_notes, 3000);
        const sourceUrl = clean(data.source_url, 1000);
        const checkedAt = clean(data.checked_at, 40);
        if (!category || !summary || !checkedAt) return response({ error: "Category, summary and checked date are required." }, 400, corsOrigin);
        if (!["verified_issue", "possible_opportunity", "not_checked", "not_applicable"].includes(status)) return response({ error: "Invalid finding status." }, 400, corsOrigin);
        if (!validIsoDate(checkedAt)) return response({ error: "Checked date must be a valid ISO date or timestamp." }, 400, corsOrigin);
        if (sourceUrl) { try { const parsed = new URL(sourceUrl); if (!["http:", "https:"].includes(parsed.protocol)) throw Error(); } catch { return response({ error: "Evidence source must use http or https." }, 400, corsOrigin); } }
        try {
          const parent = await env.DB.prepare("SELECT id FROM prospects WHERE id = ?").bind(prospectId).first();
          if (!parent) return response({ error: "Prospect not found." }, 404, corsOrigin);
          const updated = await env.DB.prepare("UPDATE audit_findings SET category = ?, finding_status = ?, summary = ?, evidence_notes = ?, source_url = ?, checked_at = ?, updated_at = ? WHERE id = ? AND prospect_id = ?").bind(category, status, summary, notes, sourceUrl || null, checkedAt, new Date().toISOString(), findingId, prospectId).run();
          if (!updated.meta?.changes) return response({ error: "Audit finding not found." }, 404, corsOrigin);
          return response({ ok: true, id: findingId }, 200, corsOrigin);
        } catch { return response({ error: "Could not update audit finding." }, 500, corsOrigin); }
      }
      if (findingMatch && request.method === "DELETE") {
        const prospectId = Number(findingMatch[1]);
        const findingId = Number(findingMatch[2]);
        try {
          const parent = await env.DB.prepare("SELECT id FROM prospects WHERE id = ?").bind(prospectId).first();
          if (!parent) return response({ error: "Prospect not found." }, 404, corsOrigin);
          const deleted = await env.DB.prepare("DELETE FROM audit_findings WHERE id = ? AND prospect_id = ?").bind(findingId, prospectId).run();
          if (!deleted.meta?.changes) return response({ error: "Audit finding not found." }, 404, corsOrigin);
          return response({ ok: true, id: findingId }, 200, corsOrigin);
        } catch { return response({ error: "Could not delete audit finding." }, 500, corsOrigin); }
      }
      const prospectMatch=url.pathname.match(/^\/api\/admin\/prospects\/(\d+)$/);
      if (prospectMatch && request.method === "PATCH") {
        const data=await readJson(request, 12000);
        if(data===TOO_LARGE)return response({error:"Request is too large."},413,corsOrigin);
        if(!data||typeof data!=="object"||Array.isArray(data))return response({error:"Invalid JSON request."},400,corsOrigin);
        const enums={source_type:["official_website","official_register","licensed_provider","manual_field_check","other_permitted_source"],verification_status:["unverified","partially_verified","verified"],confidence:["low","medium","high"],audit_status:["not_started","in_progress","completed","not_applicable"],contact_review_status:["not_reviewed","eligible_for_human_review","do_not_contact","objection_recorded"]};
        const limits={business_name:160,category:100,location:160,website:1000,public_business_email:254,public_business_phone:60,source_url:1000,source_checked_at:40,evidence_notes:4000};
        const nullable=["category","website","public_business_email","public_business_phone"];
        const updates=[],values=[];
        for(const [key,value] of Object.entries(data)){
          if(!Object.hasOwn(limits,key)&&!Object.hasOwn(enums,key))return response({error:"Field cannot be updated: "+key},400,corsOrigin);
          const v=nullable.includes(key)&&value===null?null:clean(value,limits[key]||100);
          if(enums[key]&&!enums[key].includes(v))return response({error:"Invalid "+key+"."},400,corsOrigin);
          if(["business_name","location","source_url","source_type","source_checked_at"].includes(key)&&!v)return response({error:key+" cannot be empty."},400,corsOrigin);
          if(["website","source_url"].includes(key)&&v){try{const u=new URL(v);if(!["http:","https:"].includes(u.protocol))throw Error();}catch{return response({error:"Website and source URL must use http or https."},400,corsOrigin);}}
          if(key==="public_business_email"&&v&&!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v))return response({error:"Invalid public business email."},400,corsOrigin);
          if(key==="source_checked_at"&&!validIsoDate(v))return response({error:"Invalid source checked date."},400,corsOrigin);
          updates.push(key+" = ?");values.push(v);
        }
        if(!updates.length)return response({error:"No prospect fields supplied."},400,corsOrigin);
        updates.push("updated_at = ?");values.push(new Date().toISOString(),Number(prospectMatch[1]));
        try{const r=await env.DB.prepare("UPDATE prospects SET "+updates.join(", ")+" WHERE id = ?").bind(...values).run();if(!r.meta?.changes)return response({error:"Prospect not found."},404,corsOrigin);return response({ok:true,id:Number(prospectMatch[1])},200,corsOrigin);}catch{return response({error:"Could not update prospect."},500,corsOrigin);}
      }
      const match = url.pathname.match(/^\/api\/admin\/enquiries\/(\d+)$/);
      if (match && request.method === "PATCH") {
        const id = Number(match[1]);
        const data = await readJson(request, 2048);
        if (data === TOO_LARGE) return response({ error: "Request is too large." }, 413, corsOrigin);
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
