// PIN time in/out at the kiosk, with offline-sync support (Phase 4).
import { createClient } from "npm:@supabase/supabase-js@2";

const cors = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};
const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { ...cors, "Content-Type": "application/json" } });

async function sha256(text: string) {
  const buf = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(text));
  return Array.from(new Uint8Array(buf)).map((b) => b.toString(16).padStart(2, "0")).join("");
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });
  try {
    const body = await req.json().catch(() => ({}));
    const { kiosk_id, employee_id, pin, pin_hash, client_ref, scanned_at, clock_offset_ms, pose, selfie_path } = body;
    if (!kiosk_id || !employee_id || (!pin && !pin_hash) || !client_ref || !scanned_at) {
      return json({ ok: false, reason: "missing_fields" }, 400);
    }

    const sb = createClient(Deno.env.get("SUPABASE_URL") ?? "", Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? "");
    const { data: kiosk } = await sb.from("kiosk").select("id,name,active").eq("id", kiosk_id).single();
    if (!kiosk || !kiosk.active) return json({ ok: false, reason: "unknown_kiosk" }, 404);

    const { data: employee } = await sb.from("employee").select("id,name,active,pin_hash").eq("id", employee_id).single();
    if (!employee || !employee.active) return json({ ok: false, reason: "unknown_employee" }, 404);

    const { data: attempt } = await sb.from("pin_attempt").select("fails,last_try").eq("kiosk_id", kiosk_id).eq("employee_id", employee_id).maybeSingle();
    if (attempt && attempt.fails >= 5 && Date.now() - new Date(attempt.last_try).getTime() < 15 * 60 * 1000) {
      return json({ ok: false, reason: "pin_locked" }, 423);
    }

    const offlineSync = !pin && !!pin_hash;
    const pinHash = pin_hash ? String(pin_hash) : await sha256(String(pin));
    if (!employee.pin_hash || pinHash !== employee.pin_hash) {
      await sb.from("pin_attempt").upsert({ kiosk_id, employee_id, fails: (attempt?.fails || 0) + 1, last_try: new Date().toISOString() });
      return json({ ok: false, reason: "wrong_pin" }, 401);
    }
    await sb.from("pin_attempt").upsert({ kiosk_id, employee_id, fails: 0, last_try: new Date().toISOString() });

    const { data: dup } = await sb.from("scan").select("id,result,scanned_at").eq("client_ref", client_ref).maybeSingle();
    if (dup) return json({ ok: true, reason: "already_synced", duplicate: true, scan: dup });

    const scannedAt = new Date(scanned_at);
    const skewMs = Math.abs(Date.now() - scannedAt.getTime());
    const flags: string[] = [];
    if (skewMs > 30 * 60 * 1000) flags.push("late_sync");
    if (Math.abs(Number(clock_offset_ms || 0)) > 60 * 1000) flags.push("clock_drift");
    if (offlineSync) flags.push("offline_sync");

    const start = new Date(); start.setHours(0, 0, 0, 0);
    const end = new Date(); end.setHours(23, 59, 59, 999);
    const { data: today } = await sb.from("scan").select("id,result").eq("employee_id", employee_id).gte("scanned_at", start.toISOString()).lte("scanned_at", end.toISOString()).in("result", ["in", "out"]).order("scanned_at", { ascending: false }).limit(1);
    const last = today && today[0];
    const result = !last || last.result === "out" ? "in" : "out";

    const row = {
      employee_id, kiosk_id, via: "pin", scanned_at: scannedAt.toISOString(), received_at: new Date().toISOString(),
      result, client_ref, clock_offset_ms: Number(clock_offset_ms || 0), synced_at: new Date().toISOString(),
      pose: pose || null, selfie_path: selfie_path || null, flags,
    };
    const { data: scan, error } = await sb.from("scan").insert(row).select().single();
    if (error) return json({ ok: false, reason: "save_failed", error: error.message }, 500);

    return json({ ok: true, reason: "recorded", result, scan, flags, employee: { id: employee.id, name: employee.name } });
  } catch (e) {
    return json({ ok: false, reason: "server_error", error: String(e?.message || e) }, 500);
  }
});
