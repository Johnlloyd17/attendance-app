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
// ---- rotating QR ----
function rotate() {
  counter++;
  t0 = Date.now();
  $("#qrbox").innerHTML = qrSvg("tok" + counter);
  const r = rng("c" + counter);
  $("#code").textContent = Array.from(
    { length: 8 },
    () => "ABCDEFGHJKMNPQRSTUVWXYZ23456789"[Math.floor(r() * 31)],
  )
    .join("")
    .replace(/(.{4})/, "$1-");
}
function tick() {
  const n = new Date();
  $("#clock").textContent = fmt(n.getHours() * 60 + n.getMinutes()).replace(
    " ",
    "\u00a0",
  );
  $("#date").textContent = n.toLocaleDateString("en-PH", {
    weekday: "long",
    month: "long",
    day: "numeric",
    year: "numeric",
  });
  if (!online) {
    $("#secs").textContent = "--";
    return;
  } // offline: the QR cannot be checked, so it stops
  let left = 20 - (Date.now() - t0) / 1000;
  if (left <= 0) {
    rotate();
    left = 20;
  }
  $("#secs").textContent = Math.ceil(Math.max(0, left));
  $("#arc").setAttribute("stroke-dasharray", 2 * Math.PI * 28);
  $("#arc").setAttribute(
    "stroke-dashoffset",
    (1 - Math.max(0, left) / 20) * 2 * Math.PI * 28,
  );
}
// ---- feed ----
const LBL = {
  in: ["Time in", "ok"],
  out: ["Time out", "ok"],
  far: ["Too far", "bad"],
  expired: ["Old QR", "warn"],
  newphone: ["New phone", "warn"],
  wrong: ["Wrong PIN", "bad"],
};
function feed() {
  const a = Scans.all().slice(0, 7);
  $("#feed").innerHTML = a.length
    ? a
        .map((s) => {
          const [l, c] = LBL[s.outcome] || ["", "mut"];
          return `<li><b>${esc(s.name)}</b><span class="t">${fmtS(new Date(s.time))}</span><small><span class="chip ${c}">${l}</span> ${s.via === "PIN" ? "via PIN" : "via QR"}${s.km ? `, ${s.km} km away` : ""}${s.late ? ", synced later, original time kept" : ""}</small></li>`;
        })
        .join("")
    : "<li><small>No scans yet. Use the prototype controls below.</small></li>";
}
function netUi() {
  const n = $("#net");
  n.textContent = online ? "Online" : "Offline";
  n.className = "chip " + (online ? "ok" : "bad");
  $("#p-net").textContent = online
    ? "Switch internet off"
    : "Switch internet on";
  $(".k-mid").classList.toggle("off", !online);
  $("#offnote").hidden = online;
  const p = $("#pending"),
    m = Math.floor(age());
  p.hidden = !queue.length;
  p.className = "chip " + (m >= 30 ? "warn" : "mut");
  p.textContent =
    queue.length + " waiting to sync" + (m >= 30 ? `. Oldest: ${m} min` : "");
}
const age = () =>
  queue.length ? (Date.now() - Date.parse(queue[0].time) + skew) / 60000 : 0; // minutes the oldest entry has waited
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
  const n = Scans.all().filter(
    (s) =>
      s.emp === id &&
      (s.outcome === "in" || s.outcome === "out") &&
      s.time.slice(0, 10) === today(),
  ).length;
  return n % 2 === 0 ? "in" : "out";
}
function record(id, outcome, via, extra = {}) {
  const e = emp(id);
  const s = {
    emp: id,
    name: e ? e.name : "Unknown ID",
    time: new Date().toISOString(),
    outcome,
    via,
    ...extra,
  };
  Scans.add(s);
  feed();
  return s;
}
// ---- simulate a phone scan ----
EMP.forEach((e) =>
  $("#p-emp").insertAdjacentHTML(
    "beforeend",
    `<option value="${e.id}">${e.name}</option>`,
  ),
);
$("#p-scan").onclick = () => {
  const id = $("#p-emp").value,
    e = emp(id),
    o = $("#p-out").value;
  if (!online)
    return showResult(
      "warn",
      "Offline. Please use your PIN",
      "QR scans cannot be checked without internet.",
    );
  if (o === "far") {
    record(id, "far", "QR", { km: "16.4" });
    showResult(
      "bad",
      "You're outside the office area",
      `${e.name.split(" ")[0]}, you're about 16.4 km from ${OFFICE}. Time in at the office, or ask your manager if you're on field work today. Nothing was recorded.`,
    );
  } else if (o === "expired") {
    record(id, "expired", "QR");
    showResult(
      "warn",
      "That code is old",
      "Scan the new code shown on the kiosk.",
    );
  } else if (o === "newphone") {
    record(id, "newphone", "QR");
    showResult(
      "warn",
      "New phone detected",
      `${e.name}'s phone needs HR approval first. Please use your PIN today.`,
    );
  } else {
    const k = nextKind(id),
      s = record(id, k, "QR");
    showResult(
      "ok",
      `${e.name}: ${k === "in" ? "Time in" : "Time out"} ${fmtS(new Date(s.time))}`,
      "Recorded. Thank you!",
    );
  }
};
// ---- network ----
$("#p-net").onclick = () => {
  online = !online;
  if (online) {
    t0 = Date.now();
    rotate();
  }
  if (online && queue.length) {
    const n = queue.length;
    queue.forEach((q) =>
      Scans.add({
        ...q,
        late: true,
        waited: Math.floor((Date.now() - Date.parse(q.time) + skew) / 60000),
      }),
    );
    queue = [];
    skew = 0;
    feed();
    toast(
      `Back online. Synced ${n} PIN record${n > 1 ? "s" : ""} with their original scan times.`,
    );
  }
  netUi();
};
// ---- PIN flow ----
const dlg = $("#pin");
let pst = {};
function pinStep1(msg = "") {
  pst = { id: "", pin: "" };
  const b = $("#pbody");
  b.innerHTML = `<h3 id="pt">Use your PIN</h3><p>Sample: E001 with PIN 1234</p><div class="f"><label for="pid">Employee ID</label><input id="pid" autocomplete="off" placeholder="E001" value=""></div><label>PIN</label><div class="dots" id="dots"><i></i><i></i><i></i><i></i></div>
  <div class="pad">${[1, 2, 3, 4, 5, 6, 7, 8, 9].map((n) => `<button type="button" data-k="${n}">${n}</button>`).join("")}<button type="button" data-k="c" aria-label="Clear">C</button><button type="button" data-k="0">0</button><button type="button" data-k="ok" aria-label="Continue">OK</button></div><div class="err" id="perr" role="alert">${msg}</div><div class="row2"><button class="btn s" type="button" id="pcancel">Cancel</button></div>`;
  $("#pcancel").onclick = () => dlg.close();
  b.querySelector(".pad").onclick = (e) => {
    const k = e.target.closest("button")?.dataset.k;
    if (k === undefined) return;
    if (k === "c") pst.pin = "";
    else if (k === "ok") return pinCheck();
    else if (pst.pin.length < 4) pst.pin += k;
    b.querySelectorAll("#dots i").forEach((d, i) =>
      d.classList.toggle("on", i < pst.pin.length),
    );
  };
}
function pinCheck() {
  const id = $("#pid").value.trim().toUpperCase(),
    e = emp(id);
  if (!e || e.pin !== pst.pin) {
    record(e ? id : "E000", "wrong", "PIN");
    return pinStep1("Wrong ID or PIN. Try again.");
  }
  pst.id = id;
  const p = pose();
  $("#pbody").innerHTML =
    `<h3 id="pt">Quick selfie, ${esc(e.name.split(" ")[0])}</h3><p>Pose: <b>${p}</b></p><div class="cam"><div class="face"></div></div><div class="row2"><button class="btn s" type="button" id="pcancel">Cancel</button><button class="btn p" type="button" id="pshot">Take selfie</button></div>`;
  $("#pcancel").onclick = () => dlg.close();
  $("#pshot").onclick = () => {
    const k = nextKind(id),
      time = new Date().toISOString();
    if (online) {
      record(id, k, "PIN");
      $("#pbody").innerHTML =
        `<h3 id="pt">${k === "in" ? "Time in" : "Time out"} recorded</h3><p>${fmtS(new Date())}. Thank you, ${esc(e.name)}!</p><div class="row2"><button class="btn p" id="pdone">Done</button></div>`;
    } else {
      queue.push({ emp: id, name: e.name, time, outcome: k, via: "PIN" });
      netUi();
      $("#pbody").innerHTML =
        `<h3 id="pt">Saved on this kiosk</h3><p>No internet right now. Your ${k === "in" ? "time in" : "time out"} (${fmtS(new Date(time))}) will sync when internet returns.</p><div class="row2"><button class="btn p" id="pdone">Done</button></div>`;
    }
    $("#pdone").onclick = () => dlg.close();
  };
}
$("#pinbtn").onclick = () => {
  pinStep1();
  dlg.showModal();
};
$("#p-age").onclick = () => {
  if (!queue.length)
    return toast("First switch the internet off and make a PIN entry.");
  skew = 45 * 60000;
  netUi();
};
rotate();
feed();
netUi();
tick();
setInterval(tick, 100);
setInterval(netUi, 30000);
