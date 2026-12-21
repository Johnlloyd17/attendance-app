// Creates a signed rotating QR token (Phase 2).
// Token format: kioskId.issuedAt.random.signature

import { createClient } from "npm:@supabase/supabase-js@2";

const cors = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

function b64(bytes: Uint8Array) {
  return btoa(String.fromCharCode(...bytes)).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/g, "");
}

async function sign(message: string, secret: string) {
  const key = await crypto.subtle.importKey(
    "raw",
    new TextEncoder().encode(secret),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"],
  );
  const sig = await crypto.subtle.sign("HMAC", key, new TextEncoder().encode(message));
  return b64(new Uint8Array(sig));
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });
  try {
    const { kiosk_id } = await req.json();
    if (!kiosk_id) return new Response(JSON.stringify({ error: "kiosk_id is required" }), { status: 400, headers: { ...cors, "Content-Type": "application/json" } });

    const sb = createClient(
      Deno.env.get("SUPABASE_URL") ?? "",
      Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? "",
    );
    const { data: kiosk, error } = await sb.from("kiosk").select("id, name, secret, active").eq("id", kiosk_id).single();
    if (error || !kiosk || !kiosk.active) {
      return new Response(JSON.stringify({ error: "Kiosk not found" }), { status: 404, headers: { ...cors, "Content-Type": "application/json" } });
    }

    const issuedAt = Date.now();
    const rand = b64(crypto.getRandomValues(new Uint8Array(9)));
    const payload = `${kiosk.id}.${issuedAt}.${rand}`;
    const signature = await sign(payload, kiosk.secret);
    const token = `${payload}.${signature}`;

    return new Response(JSON.stringify({ token, issued_at: issuedAt, expires_in: 20, kiosk: { id: kiosk.id, name: kiosk.name } }), {
      headers: { ...cors, "Content-Type": "application/json" },
    });
  } catch (e) {
    return new Response(JSON.stringify({ error: String(e?.message || e) }), { status: 500, headers: { ...cors, "Content-Type": "application/json" } });
  }
});
