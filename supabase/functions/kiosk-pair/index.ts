// kiosk-pair: lets a kiosk device pick its kiosk ID and pair with a one-use code.
// Deploy:  npx supabase functions deploy kiosk-pair --no-verify-jwt
// (--no-verify-jwt because the kiosk device is not signed in.)
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const cors = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};
const json = (body: unknown) =>
  new Response(JSON.stringify(body), { headers: { ...cors, "Content-Type": "application/json" } });

const MAX_TRIES = 5;

async function sha256Hex(text: string) {
  const buf = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(text));
  return Array.from(new Uint8Array(buf)).map((b) => b.toString(16).padStart(2, "0")).join("");
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });

  let body: any = {};
  try { body = await req.json(); } catch { return json({ ok: false, reason: "bad_request" }); }

  const db = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!);

  // 1) List kiosks (ID and name only) for the setup dropdown.
  if (body.action === "list") {
    const { data, error } = await db.from("kiosk").select("id,name").eq("active", true).order("id");
    if (error) return json({ ok: false, reason: "server_error" });
    return json({ ok: true, kiosks: data });
  }

  // 2) Pair with a code.
  if (body.action === "pair") {
    const kioskId = String(body.kiosk_id || "");
    const code = String(body.code || "");
    if (!kioskId || !/^\d{6}$/.test(code)) return json({ ok: false, reason: "bad_request" });

    const { data: kiosk } = await db.from("kiosk").select("id,name,secret,active").eq("id", kioskId).maybeSingle();
    if (!kiosk || !kiosk.active) return json({ ok: false, reason: "unknown_kiosk" });

    // Newest unused, not-expired code for this kiosk.
    const { data: p } = await db.from("kiosk_pairing")
      .select("id,code_hash,attempts")
      .eq("kiosk_id", kioskId).is("used_at", null).gt("expires_at", new Date().toISOString())
      .order("created_at", { ascending: false }).limit(1).maybeSingle();
    if (!p) return json({ ok: false, reason: "invalid_or_expired" });
    if (p.attempts >= MAX_TRIES) return json({ ok: false, reason: "locked" });

    if ((await sha256Hex(kioskId + ":" + code)) !== p.code_hash) {
      await db.from("kiosk_pairing").update({ attempts: p.attempts + 1 }).eq("id", p.id);
      return json({ ok: false, reason: p.attempts + 1 >= MAX_TRIES ? "locked" : "wrong_code" });
    }

    // Mark used. The "is null" check makes sure only one device can win.
    const { data: used } = await db.from("kiosk_pairing")
      .update({ used_at: new Date().toISOString() }).eq("id", p.id).is("used_at", null).select("id");
    if (!used || !used.length) return json({ ok: false, reason: "invalid_or_expired" });

    await db.from("audit_log").insert({ actor: "kiosk:" + kioskId, action: "kiosk_paired", detail: { kiosk_id: kioskId } });
    return json({ ok: true, kiosk: { id: kiosk.id, name: kiosk.name }, secret: kiosk.secret });
  }

  return json({ ok: false, reason: "bad_request" });
});
