// Checks QR token, device, location; saves scan (Phase 3).
import { createClient } from "npm:@supabase/supabase-js@2";

const cors = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};
const json = (body, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { ...cors, "Content-Type": "application/json" } });

function b64(bytes: Uint8Array) {
  return btoa(String.fromCharCode(...bytes)).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/g, "");
}
async function sign(message: string, secret: string) {
  const key = await crypto.subtle.importKey("raw", new TextEncoder().encode(secret), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  const sig = await crypto.subtle.sign("HMAC", key, new TextEncoder().encode(message));
  return b64(new Uint8Array(sig));
}
async function sha256(text: string) {
  const buf = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(text));
  return Array.from(new Uint8Array(buf)).map((b) => b.toString(16).padStart(2, "0")).join("");
}
function haversineM(lat1: number, lon1: number, lat2: number, lon2: number) {
  const R = 6371000, toRad = (d: number) => d * Math.PI / 180;
  const dLat = toRad(lat2 - lat1), dLon = toRad(lon2 - lon1);
  const a = Math.sin(dLat / 2) ** 2 + Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLon / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(a));
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });
  try {
    const body = await req.json().catch(() => ({}));
    const { token, employee_id, device_token, lat, lng } = body;
    if (!token) return json({ ok: false, reason: "missing_token" }, 400);

    const parts = String(token).split(".");
    if (parts.length !== 4) return json({ ok: false, reason: "bad_format" }, 400);
    const [kioskId, issuedAtStr, rand, sig] = parts;
    const issuedAt = Number(issuedAtStr);
    if (!kioskId || !Number.isFinite(issuedAt)) return json({ ok: false, reason: "bad_format" }, 400);

    const sb = createClient(Deno.env.get("SUPABASE_URL") ?? "", Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? "");
    const { data: kiosk, error: kerr } = await sb.from("kiosk").select("id,name,latitude,longitude,radius_m,secret,active").eq("id", kioskId).single();
    if (kerr || !kiosk || !kiosk.active) return json({ ok: false, reason: "unknown_kiosk" }, 404);

    const expected = await sign(`${kioskId}.${issuedAtStr}.${rand}`, kiosk.secret);
    if (expected !== sig) return json({ ok: false, reason: "bad_signature" }, 401);
    const ageMs = Date.now() - issuedAt;
    if (ageMs < -10_000 || ageMs > 25_000) return json({ ok: false, reason: "expired", age_ms: ageMs }, 200);

    // Phase 2 check mode: token-only verification
    if (!employee_id && !device_token) {
      return json({ ok: true, reason: "accepted", age_ms: ageMs, kiosk: { id: kiosk.id, name: kiosk.name } });
    }

    if (!employee_id || !device_token) return json({ ok: false, reason: "missing_fields" }, 400);
    if (typeof lat !== "number" || typeof lng !== "number") return json({ ok: false, reason: "missing_location" }, 400);

    const tokenHash = await sha256(token);
    // Save refused attempts as flags for HR (result is not in/out, so they never count as attendance).
    async function saveRefused(deviceId: string | null, result: string, flags: string[], distanceM?: number) {
      try {
        await sb.from("scan").insert({
          employee_id, device_id: deviceId, kiosk_id: kiosk.id, via: "qr",
          scanned_at: new Date().toISOString(), received_at: new Date().toISOString(),
          lat, lng, distance_m: distanceM != null ? Math.round(distanceM) : null,
          result, token_hash: tokenHash, flags,
        });
      } catch (e) { /* never block the response */ }
    }

    const { data: device } = await sb.from("device").select("id,employee_id,status").eq("token", String(device_token)).maybeSingle();
    if (!device) return json({ ok: false, reason: "unknown_device" }, 403);
    if (device.employee_id !== employee_id) return json({ ok: false, reason: "device_mismatch" }, 403);
    if (device.status !== "approved") {
      await saveRefused(device.id, "newphone", ["new_phone"]);
      return json({ ok: false, reason: "device_not_approved", device_status: device.status }, 403);
    }

    const distanceM = haversineM(Number(lat), Number(lng), Number(kiosk.latitude), Number(kiosk.longitude));
    const distanceKm = Math.round((distanceM / 1000) * 10) / 10;
    let fieldWork = false;
    if (distanceM > Number(kiosk.radius_m)) {
      // Phase 10: approved field work for today (Asia/Manila date) allows an outside scan.
      const day = new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Manila" }).format(new Date());
      const { data: fields } = await sb.from("request").select("id,date_from,date_to").eq("employee_id", employee_id).eq("type", "field").eq("status", "Approved").lte("date_from", day);
      fieldWork = !!(fields || []).find((r) => !r.date_to || r.date_to >= day);
      if (!fieldWork) {
        await saveRefused(device.id, "far", ["far"], distanceM);
        return json({ ok: false, reason: "too_far", distance_m: Math.round(distanceM), distance_km: distanceKm, office: kiosk.name, radius_m: kiosk.radius_m });
      }
    }

    const { data: existing } = await sb.from("scan").select("id,result,scanned_at").eq("employee_id", employee_id).eq("token_hash", tokenHash).in("result", ["in","out"]).maybeSingle();
    if (existing) {
      return json({ ok: true, reason: "already_scanned", duplicate: true, scan: existing, distance_m: Math.round(distanceM) });
    }

    const start = new Date(); start.setHours(0,0,0,0);
    const end = new Date(); end.setHours(23,59,59,999);
    const { data: today } = await sb.from("scan").select("id,result").eq("employee_id", employee_id).gte("scanned_at", start.toISOString()).lte("scanned_at", end.toISOString()).in("result", ["in","out"]).order("scanned_at", { ascending: false }).limit(1);
    const last = today && today[0];
    const result = !last || last.result === "out" ? "in" : "out";

    const row = {
      employee_id,
      device_id: device.id,
      kiosk_id: kiosk.id,
      via: "qr",
      scanned_at: new Date().toISOString(),
      received_at: new Date().toISOString(),
      lat, lng,
      distance_m: Math.round(distanceM),
      result,
      token_hash: tokenHash,
      flags: fieldWork ? ["field_work"] : [],
    };
    const { data: scan, error: insErr } = await sb.from("scan").insert(row).select().single();
    if (insErr) return json({ ok: false, reason: "save_failed", error: insErr.message }, 500);

    return json({ ok: true, reason: "recorded", result, scan, distance_m: Math.round(distanceM), office: kiosk.name, field_work: fieldWork });
  } catch (e) {
    return json({ ok: false, reason: "server_error", error: String(e?.message || e) }, 500);
  }
});
