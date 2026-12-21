// Supabase connection (Phase 1). Reads values from config.js.
(function () {
  const cfg = window.ORAS_CONFIG || {};
  const url = (cfg.SUPABASE_URL || "").trim();
  const key = (cfg.SUPABASE_ANON_KEY || "").trim();
  window.SB = url && key && window.supabase ? window.supabase.createClient(url, key) : null;
  window.sbReady = function () { return !!window.SB; };
})();
