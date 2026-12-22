const $ = (s) => document.querySelector(s);
const app = $("#app");
const IDLE_LOGOUT_MS = 20 * 60 * 1000;
let idleTimer = null;
let idleBound = false;
function clearIdleLogout() { if (idleTimer) { clearTimeout(idleTimer); idleTimer = null; } }
function armIdleLogout() {
  if (!S.user) { clearIdleLogout(); return; }
  clearIdleLogout();
  idleTimer = setTimeout(() => { doIdleLogout(); }, IDLE_LOGOUT_MS);
}
async function doIdleLogout() {
  clearIdleLogout();
  if (!S.user) return;
  setUser(null);
  setDevice(null);
  S.pendingScan = null;
  S.lastScan = null;
  setTab("home");
  toast("Signed out after 20 minutes of no activity.");
}
function syncIdleLogout() {
  if (!S.user) { clearIdleLogout(); return; }
  if (!idleBound) {
    ["click","keydown","mousemove","scroll","touchstart"].forEach((ev) => document.addEventListener(ev, armIdleLogout, { passive: true }));
    idleBound = true;
  }
  armIdleLogout();
}
const S = {
  user: Store.get("oras_phone_user", null), // {id,name,department}
  device: Store.get("oras_phone_device", null), // {id,status,token,label}
  tab: "home",
  lastScan: null,
  pose: "",
  pendingScan: null,
};
const POSES = ["Turn your head left", "Turn your head right", "Look up", "Smile and blink twice"];
const pickPose = () => POSES[Math.floor(Math.random() * POSES.length)];

function setTab(t) {
  S.tab = t;
  Store.set("oras_phone_tab", t);
  document.querySelectorAll("#tabs button").forEach((b) => b.dataset.t === t ? b.setAttribute("aria-current", "page") : b.removeAttribute("aria-current"));
  render();
}
function initials(name) { return (name || "--").split(" ").filter(Boolean).slice(0,2).map(w=>w[0]).join("").toUpperCase(); }
function setUser(u) { S.user = u; u ? Store.set("oras_phone_user", u) : localStorage.removeItem("oras_phone_user"); $("#av").textContent = u ? initials(u.name) : "--"; syncIdleLogout(); }
function setDevice(d) { S.device = d; d ? Store.set("oras_phone_device", d) : localStorage.removeItem("oras_phone_device"); }

function locOverride() { return $("#c-loc") ? $("#c-loc").value : "real"; }
function netMode() { return $("#c-net") ? $("#c-net").value : "good"; }

async function getLocation() {
  const mode = locOverride();
  if (mode === "far") return { lat: 14.7995, lng: 120.9100, mocked: true }; // far sample
  if (mode === "in") {
    // try to use kiosk location from config-less default? use a Manila sample; real check uses kiosk location on server
    return { lat: 14.5995, lng: 120.9842, mocked: true };
  }
  return await new Promise((resolve, reject) => {
    if (!navigator.geolocation) return reject(new Error("Location is not available on this device."));
    navigator.geolocation.getCurrentPosition(
      (p) => resolve({ lat: p.coords.latitude, lng: p.coords.longitude, mocked: false }),
      (err) => reject(new Error(err.message || "Could not get location.")),
      { enableHighAccuracy: true, timeout: 10000, maximumAge: 0 }
    );
  });
}

function note(msg) { return `<p class="mut">${esc(msg)}</p>`; }
function errBox(id) { return `<div class="err" id="${id}" role="alert"></div>`; }

function renderLogin() {
  app.innerHTML = `
    <div class="card pad">
      <p class="eyebrow">Employee</p>
      <h1 style="margin:0 0 8px;font-size:1.8rem">Sign in</h1>
      <p class="mut">Use your Employee ID and PIN.</p>
      ${!DB.ready() ? note("Supabase is not connected. Set public/shared/config.js first.") : ""}
      <form id="login" novalidate>
        <div class="f"><label for="eid">Employee ID</label><input id="eid" autocomplete="username" placeholder="E001" required></div>
        <div class="f"><label for="epin">PIN</label><input id="epin" type="password" inputmode="numeric" autocomplete="current-password" placeholder="4-digit PIN" required></div>
        ${errBox("login-err")}
        <button class="btn p" type="submit" style="width:100%">Sign in</button>
      </form>
    </div>`;
  $("#login").onsubmit = async (e) => {
    e.preventDefault();
    const err = $("#login-err"); err.textContent = "";
    if (!DB.ready()) { err.textContent = "Supabase is not connected."; return; }
    const id = $("#eid").value.trim().toUpperCase();
    const pin = $("#epin").value.trim();
    if (!id || !pin) { err.textContent = "Enter Employee ID and PIN."; return; }
    const { data, error } = await DB.loginEmployee(id, pin);
    if (error || !data) { err.textContent = "Wrong ID or PIN."; return; }
    setUser(data);
    await refreshDevice();
    setTab("home");
  };
}

async function refreshDevice() {
  if (!DB.ready() || !S.user) return;
  const token = S.device && S.device.token;
  if (!token) { setDevice(null); return; }
  const { data } = await DB.getDeviceByToken(token);
  if (data) setDevice(data); else setDevice(null);
}

function renderHome() {
  const u = S.user;
  const d = S.device;
  const devStatus = !d ? "No device registered" : d.status === "approved" ? "Phone approved" : d.status === "pending" ? "Waiting for HR approval" : "Phone blocked";
  const chip = !d ? "warn" : d.status === "approved" ? "ok" : d.status === "pending" ? "warn" : "bad";
  app.innerHTML = `
    <div>
      <p class="eyebrow">Hello</p>
      <h1 style="margin:0 0 8px;font-size:1.8rem">${esc(u.name.split(" ")[0])}</h1>
      <p class="mut">${esc(u.id)} - ${esc(u.department || "")}</p>
      <div class="card pad" style="margin-top:14px">
        <div style="display:flex;justify-content:space-between;gap:10px;align-items:center"><b>This phone</b><span class="chip ${chip}">${esc(devStatus)}</span></div>
        <p class="mut" style="margin-top:8px">${!d ? "Register this phone before scanning QR." : d.status === "pending" ? "HR must approve this phone before you can time in by QR. You can use kiosk PIN for now." : d.status === "approved" ? "Ready to scan at the kiosk." : "Ask HR about this phone."}</p>
        ${!d ? `<button class="btn p" id="reg-dev">Ask HR to approve this phone</button>` : ""}
        ${d && d.status === "pending" ? `<button class="btn s" id="check-dev">Check approval status</button>` : ""}
      </div>
      <div class="card pad" style="margin-top:14px">
        <b>Scan QR</b>
        <p class="mut" style="margin-top:8px">Scan the kiosk QR to time in or out.</p>
        <button class="btn p" id="go-scan">Open scanner</button>
      </div>
      <button class="btn s" id="logout-phone" style="margin-top:14px">Sign out</button>
    </div>`;
  if ($("#reg-dev")) $("#reg-dev").onclick = registerDevice;
  if ($("#check-dev")) $("#check-dev").onclick = async () => { await refreshDevice(); render(); toast("Status updated."); };
  $("#go-scan").onclick = () => setTab("scan");
  $("#logout-phone").onclick = () => { clearIdleLogout(); QRScan.stop(); setUser(null); setDevice(null); S.pendingScan = null; S.lastScan = null; render(); };
}

async function registerDevice() {
  if (!DB.ready() || !S.user) return;
  const label = navigator.userAgent.slice(0, 60);
  const token = (crypto.randomUUID ? crypto.randomUUID() : "dev-" + Date.now() + "-" + Math.random().toString(16).slice(2));
  const { data, error } = await DB.registerDevice(S.user.id, label, token);
  if (error) { toast(error.message || "Could not register phone."); return; }
  setDevice(data);
  toast("Request sent. HR must approve this phone.");
  render();
}
function renderScan() {
  const u = S.user;
  const d = S.device;
  if (!d) {
    app.innerHTML = `<div class="card pad"><h1 style="margin:0 0 8px;font-size:1.6rem">New phone</h1><p class="mut">This phone is not registered yet. Ask HR to approve this phone first.</p><button class="btn p" id="reg-dev2">Ask HR to approve this phone</button></div>`;
    $("#reg-dev2").onclick = registerDevice;
    return;
  }
  if (d.status !== "approved") {
    app.innerHTML = `<div class="card pad"><h1 style="margin:0 0 8px;font-size:1.6rem">Phone not approved</h1><p class="mut">Status: <b>${esc(d.status)}</b>. HR must approve this phone before QR time in/out. Use kiosk PIN for now.</p><button class="btn s" id="check-dev2">Check again</button></div>`;
    $("#check-dev2").onclick = async () => { await refreshDevice(); render(); };
    return;
  }
  app.innerHTML = `
    <div>
      <p class="eyebrow">Scan QR</p>
      <h1 style="margin:0 0 8px;font-size:1.6rem">Point at kiosk QR</h1>
      <p class="mut">We check the QR, your phone, and your location.</p>
      <div id="reader" style="width:100%;min-height:260px;border-radius:12px;overflow:hidden;background:#111"></div>
      <div class="err" id="scan-err" role="alert"></div>
      <div style="display:flex;gap:8px;margin-top:10px;flex-wrap:wrap">
        <button class="btn p" id="start-scan">Start camera</button>
        <button class="btn s" id="stop-scan">Stop</button>
      </div>
      <div class="card pad" style="margin-top:14px">
        <label for="manual-token">Or paste QR token (test)</label>
        <input id="manual-token" placeholder="paste token">
        <button class="btn s" id="use-token" style="margin-top:8px">Use token</button>
      </div>
    </div>`;

  $("#start-scan").onclick = async () => {
    $("#scan-err").textContent = "";
    try {
      await QRScan.start("reader", async (text) => {
        await QRScan.stop();
        handleToken(text);
      });
    } catch (e) {
      $("#scan-err").textContent = "Camera error: " + (e?.message || e) + ". You can paste token for testing.";
    }
  };
  $("#stop-scan").onclick = () => QRScan.stop();
  $("#use-token").onclick = () => { const t = $("#manual-token").value.trim(); if (t) handleToken(t); };
}

async function handleToken(token) {
  const err = $("#scan-err");
  if (err) err.textContent = "";
  if (!DB.ready()) { showResultCard("warn", "Not connected", "Supabase config is missing."); return; }
  if (!S.user || !S.device || S.device.status !== "approved") { showResultCard("warn", "Phone not approved", "Ask HR to approve this phone first."); return; }
  showResultCard("mut", "Checking...", "Checking QR, phone and location.");
  let loc;
  try { loc = await getLocation(); }
  catch (e) { showResultCard("bad", "Location needed", e.message || "Allow location to scan."); return; }

  const payload = { token, employee_id: S.user.id, device_token: S.device.token, lat: loc.lat, lng: loc.lng };
  const { data, error } = await DB.verifyScan(payload);
  if (error) { showResultCard("bad", "Scan failed", error.message || "Could not verify scan."); return; }
  if (!data) { showResultCard("bad", "Scan failed", "No response from server."); return; }

  if (data.ok) {
    S.lastScan = data;
    S.pose = pickPose();
    S.pendingScan = { scanId: data.scan?.id, result: data.result, distance_m: data.distance_m, office: data.office, scanned_at: data.scan?.scanned_at };
    renderSelfie();
    return;
  }

  if (data.reason === "too_far") {
    const km = data.distance_km ?? (data.distance_m ? (data.distance_m/1000).toFixed(1) : "?");
    showResultCard("bad", "You're outside the office area", `You're about ${km} km from ${data.office || "the office"}. Time in at the office, or ask your manager if you're on field work today.`);
    const back = $("#back-scan");
    if (back) {
      const btn = document.createElement("button");
      btn.className = "btn s";
      btn.textContent = "I'm on field work today";
      btn.style.marginRight = "8px";
      btn.onclick = fileFieldWork;
      back.before(btn);
    }
    return;
  }
  if (data.reason === "expired") { showResultCard("warn", "That code is old", "Scan the new code shown on the kiosk."); return; }
  if (data.reason === "device_not_approved") { await refreshDevice(); showResultCard("warn", "New phone detected", "This phone needs HR approval first. Please use your PIN today."); render(); return; }
  if (data.reason === "unknown_device" || data.reason === "device_mismatch") { setDevice(null); showResultCard("warn", "Phone not registered", "Register this phone and ask HR to approve it."); return; }
  showResultCard("bad", "Scan not accepted", `Reason: ${data.reason || "unknown"}`);
}

function showResultCard(kind, title, text) {
  app.innerHTML = `<div class="card pad"><span class="chip ${kind}">${kind === "ok" ? "OK" : kind === "warn" ? "Check" : kind === "bad" ? "Problem" : "Info"}</span><h1 style="margin:10px 0 8px;font-size:1.6rem">${esc(title)}</h1><p class="mut">${esc(text)}</p><button class="btn p" id="back-scan" style="margin-top:12px">Back</button></div>`;
  $("#back-scan").onclick = () => render();
}

async function fileFieldWork() {
  const u = S.user;
  if (!u) return;
  const date = iso(new Date());
  if (DB.ready()) {
    const { error } = await DB.addRequest({ employee_id: u.id, type: "field", date_from: date, detail: "Field work today (requested " + fmtS(new Date()) + ")" });
    if (error) { toast(error.message || "Could not file field work."); return; }
  } else {
    Req.add({ emp: u.id, type: "Field work", date, detail: "Field work today" });
  }
  toast("Field work request sent. Ask your manager/HR to approve it, then scan again.");
  S.tab = "req";
  render();
}

function renderSelfie() {
  const p = S.pose || pickPose();
  S.pose = p;
  app.innerHTML = `
    <div class="card pad">
      <p class="eyebrow">Quick selfie</p>
      <h1 style="margin:0 0 8px;font-size:1.5rem">Do this pose</h1>
      <p class="mut"><b>${esc(p)}</b></p>
      <video id="cam" autoplay playsinline style="width:100%;border-radius:12px;background:#111;min-height:220px"></video>
      <canvas id="shot" style="display:none"></canvas>
      <div class="err" id="selfie-err" role="alert"></div>
      <div style="display:flex;gap:8px;margin-top:10px;flex-wrap:wrap">
        <button class="btn p" id="take-selfie">Take selfie</button>
        <button class="btn s" id="skip-selfie">Skip for now</button>
      </div>
    </div>`;
  startSelfieCam();
  $("#take-selfie").onclick = captureSelfie;
  $("#skip-selfie").onclick = () => { stopSelfieCam(); renderSuccess(null); };
}

let selfieStream = null;
async function startSelfieCam() {
  const err = $("#selfie-err");
  try {
    selfieStream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: "user" }, audio: false });
    const v = $("#cam"); if (v) v.srcObject = selfieStream;
  } catch (e) { if (err) err.textContent = "Camera not available: " + (e?.message || e); }
}
function stopSelfieCam() {
  if (selfieStream) { selfieStream.getTracks().forEach(t => t.stop()); selfieStream = null; }
}
async function captureSelfie() {
  const v = $("#cam"), c = $("#shot"), err = $("#selfie-err");
  if (!v || !c || !v.videoWidth) { if (err) err.textContent = "Camera not ready."; return; }
  c.width = v.videoWidth; c.height = v.videoHeight;
  c.getContext("2d").drawImage(v, 0, 0);
  const blob = await new Promise(r => c.toBlob(r, "image/jpeg", 0.85));
  stopSelfieCam();
  if (!blob) { renderSuccess(null); return; }
  try {
    const scanId = S.pendingScan?.scanId;
    const name = `${S.user.id}/${scanId || Date.now()}.jpg`;
    const up = await DB.uploadSelfie(name, blob);
    if (!up.error && scanId) await DB.updateScanSelfie(scanId, name, S.pose);
  } catch (e) { /* selfie upload failure should not block the scan */ }
  renderSuccess(true);
}

function renderSuccess(saved) {
  const r = S.pendingScan || {};
  const kind = r.result === "out" ? "Time out" : "Time in";
  const when = r.scanned_at ? fmtS(new Date(r.scanned_at)) : fmtS(new Date());
  app.innerHTML = `<div class="card pad"><span class="chip ok">${esc(kind)} recorded</span><h1 style="margin:10px 0 8px;font-size:1.8rem">${esc(when)}</h1><p class="mut">${r.distance_m != null ? `About ${r.distance_m} m from ${esc(r.office || "office")}.` : ""} ${saved ? "Selfie saved." : ""}</p><button class="btn p" id="done-scan" style="margin-top:12px">Done</button></div>`;
  $("#done-scan").onclick = () => { S.pendingScan = null; setTab("home"); };
}
function renderDtr() {
  const u = S.user;
  const rows = (typeof dtr === "function") ? dtr(u.id, "2026-12-01", "2026-12-15").slice(-7).reverse() : [];
  app.innerHTML = `<div><p class="eyebrow">My DTR</p><h1 style="margin:0 0 8px;font-size:1.6rem">Recent days</h1>
    <div class="card pad" style="padding:0;overflow:hidden"><table style="width:100%;border-collapse:collapse;font-size:.9rem">
      <thead><tr><th style="text-align:left;padding:10px">Date</th><th style="text-align:left;padding:10px">In</th><th style="text-align:left;padding:10px">Out</th><th style="text-align:left;padding:10px">Status</th></tr></thead>
      <tbody>${rows.map(r => `<tr><td style="padding:10px;border-top:1px solid #eee">${esc(dayName(r.date))}</td><td style="padding:10px;border-top:1px solid #eee">${fmt(r.in)}</td><td style="padding:10px;border-top:1px solid #eee">${fmt(r.out)}</td><td style="padding:10px;border-top:1px solid #eee">${stChip(r.status)}</td></tr>`).join("") || '<tr><td colspan="4" style="padding:10px">No records.</td></tr>'}</tbody>
    </table></div>
    <p class="mut" style="margin-top:10px">Sample DTR view (Phase 7 will use real records).</p></div>`;
}

async function renderReq() {
  const u = S.user;
  const live = DB.ready();
  let mine = Req.all().filter(r => r.emp === u.id);
  if (live) {
    const { data } = await DB.listMyRequests(u.id);
    if (data) mine = data.map(r => ({ id: r.id, type: r.type, date: r.date_from, detail: r.detail, status: r.status, live: true }));
  }
  app.innerHTML = `<div><p class="eyebrow">Requests</p><h1 style="margin:0 0 8px;font-size:1.6rem">My requests</h1>
    <div class="card pad">
      <form id="req-form" novalidate>
        <div class="f"><label for="rq-type">Type</label><select id="rq-type"><option>Leave</option><option>OT</option><option>Correction</option><option>Field work</option></select></div>
        <div class="f"><label for="rq-date">Date</label><input id="rq-date" type="date" value="${iso(new Date())}" required></div>
        <div class="f" id="rq-time-wrap" hidden><label>New time in / out (Correction)</label><div style="display:flex;gap:8px"><input id="rq-in" type="time"><input id="rq-out" type="time"></div></div>
        <div class="f"><label for="rq-detail">Details</label><input id="rq-detail" placeholder="Reason / details" required></div>
        <div class="err" id="rq-err" role="alert"></div>
        <button class="btn p" type="submit">Submit request</button>
      </form>
    </div>
    <h2 style="margin:14px 0 8px;font-size:1.1rem">History</h2>
    <ul style="list-style:none;padding:0;margin:0;display:grid;gap:8px">${mine.length ? mine.map(r => `<li class="card" style="padding:12px"><div style="display:flex;justify-content:space-between;gap:8px"><b>${esc(r.type)}</b><span class="chip ${r.status==='Approved'?'ok':r.status==='Rejected'?'bad':'warn'}">${esc(r.status)}</span></div><div class="mut">${esc(r.date)} - ${esc(r.detail||"")}</div></li>`).join("") : '<li class="mut">No requests yet.</li>'}</ul>
    <p class="mut" style="margin-top:10px">${live ? "Requests are saved in Supabase." : "Requests are saved locally (Supabase not connected)."}</p>
  </div>`;
  $("#rq-type").onchange = () => { $("#rq-time-wrap").hidden = $("#rq-type").value !== "Correction"; };
  $("#req-form").onsubmit = async (e) => {
    e.preventDefault();
    const err = $("#rq-err"); err.textContent = "";
    const type = $("#rq-type").value;
    const date = $("#rq-date").value;
    const detail = $("#rq-detail").value.trim();
    const tin = $("#rq-in").value, tout = $("#rq-out").value;
    if (!date || !detail) { err.textContent = "Fill date and details."; return; }
    if (type === "Correction" && (!tin || !tout)) { err.textContent = "Enter the new time in and time out."; return; }
    if (live) {
      const row = { employee_id: u.id, type: { "Leave": "leave", "OT": "ot", "Correction": "correction", "Field work": "field" }[type] || type.toLowerCase(), date_from: date, detail,
        new_in: type === "Correction" ? tin : null, new_out: type === "Correction" ? tout : null };
      const { error } = await DB.addRequest(row);
      if (error) { err.textContent = error.message; return; }
    } else {
      Req.add({ emp: u.id, type, date, detail, newIn: tin, newOut: tout });
    }
    toast("Request submitted.");
    renderReq();
  };
}

function render() {
  if (!S.user) { QRScan.stop(); renderLogin(); return; }
  if (S.tab === "home") renderHome();
  else if (S.tab === "scan") renderScan();
  else if (S.tab === "dtr") renderDtr();
  else if (S.tab === "req") renderReq();
  else renderHome();
}

$("#tabs").onclick = (e) => {
  const b = e.target.closest("button[data-t]");
  if (!b) return;
  if (!S.user) { toast("Sign in first."); return; }
  setTab(b.dataset.t);
};

(async function init() {
  if (S.user) $("#av").textContent = initials(S.user.name);
  const savedTab = Store.get("oras_phone_tab", "home");
  if (S.user && ["home", "scan", "dtr", "req"].includes(savedTab)) {
    S.tab = savedTab;
    document.querySelectorAll("#tabs button").forEach((b) => b.dataset.t === savedTab ? b.setAttribute("aria-current", "page") : b.removeAttribute("aria-current"));
  }
  if (S.user && DB.ready()) await refreshDevice();
  render();
})();
