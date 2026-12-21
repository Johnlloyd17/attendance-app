const $ = (s) => document.querySelector(s);
let counter = Math.floor(Math.random() * 1e4),
  t0 = Date.now(),
  online = true,
  queue = [],
  skew = 0;
const POSES = [
  "Turn your head left",
  "Turn your head right",
  "Look up",
  "Smile and blink twice",
];
const pose = () => POSES[Math.floor(Math.random() * POSES.length)];

const KIOSK_ID = new URLSearchParams(location.search).get("kiosk") || "K1";
let currentToken = "";
let oldToken = "";
let lastIssuedAt = 0;

function showToken(text) {
  $("#qrbox").innerHTML = qrSvg(text || ("tok" + counter));
  const label = (text || "").slice(-8).toUpperCase().replace(/[^A-Z0-9]/g, "0");
  $("#code").textContent = (label.slice(0,4) + "-" + label.slice(4,8)).padEnd(9, "-");
}

async function rotate() {
  if (currentToken) oldToken = currentToken;
  t0 = Date.now();
  counter++;
  if (DB.ready()) {
    try {
      const { data, error } = await SB.functions.invoke("qr-token", { body: { kiosk_id: KIOSK_ID } });
      if (error) throw error;
      if (data && data.token) {
        currentToken = data.token;
        lastIssuedAt = data.issued_at || Date.now();
        localStorage.setItem(OFFSET_KEY, String(lastIssuedAt - Date.now()));
        showToken(currentToken);
        $("#kiosk-name").textContent = (data.kiosk?.name || "Kiosk") + " (" + (data.kiosk?.id || KIOSK_ID) + ")";
        return;
      }
      throw new Error((data && data.error) || "No token");
    } catch (e) {
      // fallback to sample token so prototype still shows
      currentToken = "sample." + Date.now() + "." + counter + ".nosig";
      showToken(currentToken);
      $("#kiosk-name").textContent = "Kiosk " + KIOSK_ID + " (sample QR)";
      const msg = String(e?.message || e || "");
      if (msg && !msg.includes("Failed to send")) console.warn("QR token:", msg);
      return;
    }
  }
  currentToken = "sample." + Date.now() + "." + counter + ".nosig";
  showToken(currentToken);
  $("#kiosk-name").textContent = "Kiosk " + KIOSK_ID + " (sample QR)";
}

function tick() {
  const n = new Date();
  $("#clock").textContent = fmt(n.getHours() * 60 + n.getMinutes()).replace(" ", "\u00a0");
  $("#date").textContent = n.toLocaleDateString("en-PH", {
    weekday: "long", month: "long", day: "numeric", year: "numeric",
  });
  if (!online) { $("#secs").textContent = "--"; return; }
  let left = 20 - (Date.now() - t0) / 1000;
  if (left <= 0) { rotate(); left = 20; }
  $("#secs").textContent = Math.ceil(Math.max(0, left));
  $("#arc").setAttribute("stroke-dasharray", 2 * Math.PI * 28);
  $("#arc").setAttribute("stroke-dashoffset", (1 - Math.max(0, left) / 20) * 2 * Math.PI * 28);
}
// ---- feed ----
const LBL = {
  in: ["Time in", "ok"], out: ["Time out", "ok"], far: ["Too far", "bad"],
  expired: ["Old QR", "warn"], newphone: ["New phone", "warn"], wrong: ["Wrong PIN", "bad"],
};
function feed() {
  const a = Scans.all().slice(0, 7);
  $("#feed").innerHTML = a.length
    ? a.map((s) => {
        const [l, c] = LBL[s.outcome] || ["", "mut"];
        return `<li><b>${esc(s.name)}</b><span class="t">${fmtS(new Date(s.time))}</span><small><span class="chip ${c}">${l}</span> ${s.via === "PIN" ? "via PIN" : "via QR"}${s.km ? `, ${s.km} km away` : ""}${s.late ? ", synced later, original time kept" : ""}</small></li>`;
      }).join("")
    : "<li><small>No scans yet. Use the prototype controls below.</small></li>";
}
const connected = () => typeof DB !== "undefined" && DB.ready();
const OFFSET_KEY = "oras_kiosk_offset";
let pendingCount = 0,
  oldestWaitMin = 0;
const clockOffset = () => Number(localStorage.getItem(OFFSET_KEY) || 0);
async function sha256Hex(text) {
  const buf = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(String(text)));
  return Array.from(new Uint8Array(buf)).map((b) => b.toString(16).padStart(2, "0")).join("");
}
async function updatePending() {
  if (connected()) {
    try {
      const all = await OfflineQueue.all();
      pendingCount = all.length;
      oldestWaitMin = all.length ? Math.max(0, (Date.now() + clockOffset() - Date.parse(all[0].time)) / 60000) : 0;
    } catch (e) { pendingCount = 0; oldestWaitMin = 0; }
  } else {
    pendingCount = queue.length;
    oldestWaitMin = queue.length ? Math.max(0, (Date.now() - Date.parse(queue[0].time) + skew) / 60000) : 0;
  }
}
function netUi() {
  const n = $("#net");
  n.textContent = online ? "Online" : "Offline";
  n.className = "chip " + (online ? "ok" : "bad");
  $("#p-net").textContent = online ? "Switch internet off" : "Switch internet on";
  $(".k-mid").classList.toggle("off", !online);
  $("#offnote").hidden = online;
  const p = $("#pending"), m = Math.floor(oldestWaitMin);
  p.hidden = !pendingCount;
  p.className = "chip " + (m >= 30 ? "warn" : "mut");
  p.textContent = pendingCount + " waiting to sync" + (m >= 30 ? `. Oldest: ${m} min` : "");
}
function showResult(cls, title, text) {
  const r = $("#result");
  r.hidden = false;
  r.className = "result " + cls;
  r.innerHTML = `<b>${esc(title)}</b>${esc(text)}`;
  clearTimeout(r._t);
  r._t = setTimeout(() => (r.hidden = true), 8000);
}
const today = () => iso(new Date());
function nextKind(id) {
  const n = Scans.all().filter((s) => s.emp === id && (s.outcome === "in" || s.outcome === "out") && s.time.slice(0, 10) === today()).length;
  return n % 2 === 0 ? "in" : "out";
}
function record(id, outcome, via, extra = {}) {
  const e = emp(id);
  const s = { emp: id, name: e ? e.name : "Unknown ID", time: new Date().toISOString(), outcome, via, ...extra };
  Scans.add(s); feed(); return s;
}
// ---- simulate a phone scan ----
EMP.forEach((e) => $("#p-emp").insertAdjacentHTML("beforeend", `<option value="${e.id}">${e.name}</option>`));
$("#p-scan").onclick = () => {
  const id = $("#p-emp").value, e = emp(id), o = $("#p-out").value;
  if (!online) return showResult("warn", "Offline. Please use your PIN", "QR scans cannot be checked without internet.");
  if (o === "far") {
    record(id, "far", "QR", { km: "16.4" });
    showResult("bad", "You're outside the office area", `${e.name.split(" ")[0]}, you're about 16.4 km from ${OFFICE}. Time in at the office, or ask your manager if you're on field work today. Nothing was recorded.`);
  } else if (o === "expired") {
    record(id, "expired", "QR");
    showResult("warn", "That code is old", "Scan the new code shown on the kiosk.");
  } else if (o === "newphone") {
    record(id, "newphone", "QR");
    showResult("warn", "New phone detected", `${e.name}'s phone needs HR approval first. Please use your PIN today.`);
  } else {
    const k = nextKind(id), s = record(id, k, "QR");
    showResult("ok", `${e.name}: ${k === "in" ? "Time in" : "Time out"} ${fmtS(new Date(s.time))}`, "Recorded. Thank you!");
  }
};
// ---- token verification (Phase 2) ----
async function verifyToken(token, label) {
  if (!DB.ready()) return showResult("warn", "Supabase not connected", "Set config.js and deploy the qr-token/verify-scan functions first.");
  if (!token) return showResult("warn", "No token yet", "Wait for the QR to load.");
  try {
    const { data, error } = await SB.functions.invoke("verify-scan", { body: { token } });
    if (error) throw error;
    if (data && data.ok) showResult("ok", label + ": accepted", `Token is valid (${Math.round((data.age_ms||0)/1000)}s old).`);
    else showResult("bad", label + ": rejected", `Reason: ${(data && data.reason) || "unknown"}. ${data && data.age_ms != null ? "Age: " + Math.round(data.age_ms/1000) + "s." : ""}`);
  } catch (e) {
    showResult("warn", "Verify failed", String(e?.message || e));
  }
}
$("#p-verify").onclick = () => verifyToken(currentToken, "Current QR");
$("#p-old").onclick = () => {
  if (!oldToken) return showResult("warn", "No old token yet", "Wait for the QR to change once, then try again.");
  verifyToken(oldToken, "Old QR");
};
// ---- network ----
$("#p-net").onclick = () => {
  online = !online;
  if (online) { t0 = Date.now(); rotate(); }
  if (online) {
    if (connected()) syncQueue();
    else if (queue.length) {
      const n = queue.length;
      queue.forEach((q) => Scans.add({ ...q, late: true, waited: Math.floor((Date.now() - Date.parse(q.time) + skew) / 60000) }));
      queue = []; skew = 0; feed();
      toast(`Back online. Synced ${n} PIN record${n > 1 ? "s" : ""} with their original scan times.`);
    }
  }
  updatePending().then(netUi);
};
// ---- PIN flow ----
const dlg = $("#pin");
let pst = {};
function pinStep1(msg = "") {
  pst = { id: "", pin: "" };
  const b = $("#pbody");
  b.innerHTML = `<h3 id="pt">Use your PIN</h3><p>Sample: E001 with PIN 1234</p><div class="f"><label for="pid">Employee ID</label><input id="pid" autocomplete="off" placeholder="E001" value=""></div><label>PIN</label><div class="dots" id="dots"><i></i><i></i><i></i><i></i></div>
  <div class="pad">${[1,2,3,4,5,6,7,8,9].map((n) => `<button type="button" data-k="${n}">${n}</button>`).join("")}<button type="button" data-k="c" aria-label="Clear">C</button><button type="button" data-k="0">0</button><button type="button" data-k="ok" aria-label="Continue">OK</button></div><div class="err" id="perr" role="alert">${msg}</div><div class="row2"><button class="btn s" type="button" id="pcancel">Cancel</button></div>`;
  $("#pcancel").onclick = () => dlg.close();
  b.querySelector(".pad").onclick = (e) => {
    const k = e.target.closest("button")?.dataset.k;
    if (k === undefined) return;
    if (k === "c") pst.pin = "";
    else if (k === "ok") return pinCheck();
    else if (pst.pin.length < 4) pst.pin += k;
    b.querySelectorAll("#dots i").forEach((d, i) => d.classList.toggle("on", i < pst.pin.length));
  };
}
async function pinCheck() {
  const id = $("#pid").value.trim().toUpperCase();
  let name = "", ok = false, known = false;
  if (connected()) {
    try {
      const list = await OfflineQueue.employees();
      const cached = list.find((e) => e.id === id && e.active !== false);
      if (list.length) {
        known = !!cached;
        if (cached) { ok = !!cached.pin_hash && cached.pin_hash === (await sha256Hex(pst.pin)); name = cached.name; }
        if (!cached) { record("E000", "wrong", "PIN"); return pinStep1("Unknown Employee ID. Try again."); }
        if (!ok) { record(id, "wrong", "PIN"); return pinStep1("Wrong PIN. Try again."); }
      }
    } catch (e) { /* fall back to sample */ }
  }
  if (!known) {
    if (connected()) {
      record("E000", "wrong", "PIN");
      return pinStep1("This kiosk has no saved employee list yet. Connect to the internet once, then try again.");
    }
    const e = emp(id);
    if (!e || e.pin !== pst.pin) { record(e ? id : "E000", "wrong", "PIN"); return pinStep1("Wrong ID or PIN. Try again."); }
    name = e.name;
  }
  pst.id = id;
  pst.name = name;
  const p = pose();
  pst.pose = p;
  $("#pbody").innerHTML = `<h3 id="pt">Quick selfie, ${esc(name.split(" ")[0])}</h3><p>Pose: <b>${p}</b></p><div class="cam"><div class="face"></div></div><div class="row2"><button class="btn s" type="button" id="pcancel">Cancel</button><button class="btn p" type="button" id="pshot">Take selfie</button></div>`;
  $("#pcancel").onclick = () => dlg.close();
  $("#pshot").onclick = async () => {
    const time = new Date().toISOString();
    if (connected()) {
      if (online) {
        const { data, error } = await invokePinScan({ kiosk_id: KIOSK_ID, employee_id: id, pin: pst.pin, client_ref: newRef(), scanned_at: time, clock_offset_ms: clockOffset(), pose: pst.pose });
        if (!error && data && data.ok) {
          record(id, data.result || "in", "PIN");
          $("#pbody").innerHTML = `<h3 id="pt">${data.result === "out" ? "Time out" : "Time in"} recorded</h3><p>${fmtS(new Date(time))}. Thank you, ${esc(name)}!</p><div class="row2"><button class="btn p" id="pdone">Done</button></div>`;
          $("#pdone").onclick = () => dlg.close();
          return;
        }
        if (data && (data.reason === "wrong_pin" || data.reason === "pin_locked")) {
          $("#pt").textContent = data.reason === "pin_locked" ? "PIN locked" : "Wrong PIN";
          $("#pbody").querySelector("p").textContent = data.reason === "pin_locked" ? "Too many wrong tries. Ask HR or wait 15 minutes." : "Try again.";
          return;
        }
      }
      await OfflineQueue.add({ employee_id: id, name, pin_hash: await sha256Hex(pst.pin), time, kiosk_id: KIOSK_ID, pose: pst.pose, clock_offset_ms: clockOffset() });
      await updatePending(); netUi();
      $("#pbody").innerHTML = `<h3 id="pt">Saved on this kiosk</h3><p>No internet right now. Your entry (${fmtS(new Date(time))}) will sync when internet returns.</p><div class="row2"><button class="btn p" id="pdone">Done</button></div>`;
    } else {
      const k = nextKind(id);
      if (online) {
        record(id, k, "PIN");
        $("#pbody").innerHTML = `<h3 id="pt">${k === "in" ? "Time in" : "Time out"} recorded</h3><p>${fmtS(new Date())}. Thank you, ${esc(name)}!</p><div class="row2"><button class="btn p" id="pdone">Done</button></div>`;
      } else {
        queue.push({ emp: id, name, time, outcome: k, via: "PIN" });
        await updatePending(); netUi();
        $("#pbody").innerHTML = `<h3 id="pt">Saved on this kiosk</h3><p>No internet right now. Your ${k === "in" ? "time in" : "time out"} (${fmtS(new Date(time))}) will sync when internet returns.</p><div class="row2"><button class="btn p" id="pdone">Done</button></div>`;
      }
    }
    $("#pdone").onclick = () => dlg.close();
  };
}
$("#pinbtn").onclick = () => { pinStep1(); dlg.showModal(); };
$("#p-age").onclick = async () => { await updatePending(); if (!pendingCount) return toast("First switch the internet off and make a PIN entry."); skew = 45 * 60000; await updatePending(); netUi(); };

// ---- offline sync (Phase 4) ----
const newRef = () => (crypto.randomUUID ? crypto.randomUUID() : "ref-" + Date.now() + "-" + Math.random().toString(16).slice(2));
async function invokePinScan(body) {
  try { return await SB.functions.invoke("pin-scan", { body }); }
  catch (e) { return { data: null, error: e }; }
}
async function cacheEmployeesFromServer() {
  if (!connected()) return;
  const { data } = await SB.from("employee").select("id,name,active,pin_hash");
  if (data) await OfflineQueue.saveEmployees(data);
}
let syncing = false;
async function syncQueue() {
  if (!online || !connected() || syncing) return;
  syncing = true;
  try {
    const all = await OfflineQueue.all();
    let done = 0;
    for (const q of all) {
      const { data, error } = await invokePinScan({ kiosk_id: q.kiosk_id || KIOSK_ID, employee_id: q.employee_id, pin_hash: q.pin_hash, client_ref: q.id, scanned_at: q.time, clock_offset_ms: q.clock_offset_ms || 0, pose: q.pose });
      if (error) break;
      if (data && (data.ok || data.reason === "wrong_pin" || data.reason === "unknown_employee")) {
        await OfflineQueue.remove(q.id);
        if (data.ok) {
          done++;
          Scans.add({ emp: q.employee_id, name: q.name, time: q.time, outcome: data.result || "in", via: "PIN", late: true });
        }
      } else break;
    }
    if (done) { feed(); toast(`Synced ${done} PIN record${done > 1 ? "s" : ""} with their original scan times.`); }
    await updatePending(); netUi();
  } finally { syncing = false; }
}

window.addEventListener("offline", () => { online = false; netUi(); });
window.addEventListener("online", () => { online = true; t0 = Date.now(); rotate(); if (connected()) syncQueue(); updatePending().then(netUi); });

(async function initOffline() {
  if (connected()) {
    OfflineQueue.persist();
    if ("serviceWorker" in navigator) navigator.serviceWorker.register("sw.js").catch(() => {});
    await cacheEmployeesFromServer();
    syncQueue();
    setInterval(syncQueue, 30000);
    setInterval(async () => { await updatePending(); netUi(); }, 5000);
  }
  await updatePending();
  netUi();
})();

rotate();
feed();
tick();
setInterval(tick, 100);
