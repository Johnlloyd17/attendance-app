const $ = (s) => document.querySelector(s);
const PERIOD = ["2026-12-01", "2026-12-15"],
  POSES = [
    "Turn your head left",
    "Turn your head right",
    "Look up",
    "Smile and blink twice",
  ];
let tab = "home",
  screen = "main",
  rtype = "Leave",
  scanAt = null,
  pose = "";
const ctl = () => ({
  loc: $("#c-loc").value,
  dev: $("#c-dev").value,
  net: $("#c-net").value,
});
const today = () => iso(new Date());
const myScans = () =>
  Scans.all().filter(
    (s) =>
      s.emp === ME &&
      (s.outcome === "in" || s.outcome === "out") &&
      s.time.slice(0, 10) === today(),
  );
const nextKind = () => (myScans().length % 2 === 0 ? "in" : "out");
function setTab(t) {
  tab = t;
  screen = "main";
  document
    .querySelectorAll("#tabs button")
    .forEach((b) =>
      b.dataset.t === t
        ? b.setAttribute("aria-current", "page")
        : b.removeAttribute("aria-current"),
    );
  render();
}
function render() {
  const a = $("#app");
  ({ home, scan, dtrView, req })[
    { home: "home", scan: "scan", dtr: "dtrView", req: "req" }[tab]
  ]();
}
function home() {
  const c = ctl(),
    sc = myScans(),
    last = sc[0],
    t = totals(dtr(ME, ...PERIOD)),
    h = new Date().getHours();
  $("#app").innerHTML =
    `<h1 class="s">${h < 12 ? "Good morning" : h < 18 ? "Good afternoon" : "Good evening"}, Maria</h1><p class="sub">${new Date().toLocaleDateString("en-PH", { weekday: "long", month: "long", day: "numeric" })}</p>
  <div class="p-card"><h3>Today</h3><p>${last ? `${last.outcome === "in" ? "Timed in" : "Timed out"} at <b>${fmtS(new Date(last.time))}</b>` : "You have not timed in yet."}</p></div>
  <button class="btn p big" id="go">Scan kiosk QR</button>
  ${c.net === "weak" ? '<div class="note" style="margin-top:14px"><b>Weak internet?</b> You can still time in at the kiosk using your PIN. It syncs later.</div>' : ""}
  ${c.dev === "new" ? '<div class="note" style="margin-top:14px"><b>New phone.</b> HR must approve it before you can scan.</div>' : ""}
  <div class="p-card" style="margin-top:14px"><h3>Cut-off Dec 1 to 15</h3><div class="stat"><div><b>${t.present}</b><span>days present</span></div><div><b>${t.late}</b><span>late minutes</span></div><div><b>${t.ot}</b><span>OT hours</span></div></div></div>`;
  $("#go").onclick = () => setTab("scan");
}
function scan() {
  const c = ctl();
  if (screen === "main") {
    $("#app").innerHTML =
      `<h1 class="s">Scan the kiosk</h1><p class="sub">Point your camera at the code on the office kiosk.</p><div class="vf"><div class="line"></div><span>Camera preview (prototype)</span></div><button class="btn p big" id="sim">Simulate scanning the kiosk QR</button>${c.net === "weak" ? '<div class="note" style="margin-top:14px">Internet is weak. If the scan fails, use your PIN at the kiosk.</div>' : ""}`;
    $("#sim").onclick = () => {
      scanAt = new Date();
      screen = "check";
      scan();
    };
  } else if (screen === "check") {
    if (c.dev === "new") {
      Scans.add({
        emp: ME,
        name: emp(ME).name,
        time: new Date().toISOString(),
        outcome: "newphone",
        via: "QR",
      });
      return blocked();
    }
    $("#app").innerHTML =
      `<div class="center"><div class="icon warn" aria-hidden="true">...</div><h1 class="s">Checking location</h1><p class="sub">Making sure you are in the office.</p></div>`;
    setTimeout(() => {
      if (screen !== "check") return;
      screen = ctl().loc === "far" ? "far" : "selfie";
      pose = POSES[Math.floor(Math.random() * 4)];
      scan();
    }, 1100);
  } else if (screen === "far") {
    $("#app").innerHTML =
      `<div class="center"><div class="icon bad" aria-hidden="true">!</div><h1 class="s">You're outside the office area</h1><p class="sub">You're about <b>16.4 km</b> from ${esc(OFFICE)}. Time in at the office, or ask your manager if you're on field work today. Nothing was recorded.</p><button class="btn s big" id="back">Back to Home</button></div>`;
    Scans.add({
      emp: ME,
      name: emp(ME).name,
      time: new Date().toISOString(),
      outcome: "far",
      via: "QR",
      km: "16.4",
    });
    $("#back").onclick = () => setTab("home");
  } else if (screen === "selfie") {
    $("#app").innerHTML =
      `<h1 class="s">Quick selfie</h1><p class="sub">To confirm it is you, do this pose:</p><div class="pose">${pose}</div><div class="vf" id="vf"><div class="face"></div></div><button class="btn p big" id="shot">Take selfie</button>`;
    $("#shot").onclick = () => {
      let n = 3;
      const vf = $("#vf"),
        o = document.createElement("div");
      o.className = "count";
      vf.appendChild(o);
      $("#shot").disabled = true;
      const iv = setInterval(() => {
        o.textContent = n;
        n--;
        if (n < -0.5) {
          clearInterval(iv);
          o.remove();
          finish();
        }
      }, 550);
      o.textContent = n;
      n--;
    };
  } else if (screen === "done") {
    const k = window._k;
    $("#app").innerHTML =
      `<div class="center"><div class="icon ok" aria-hidden="true">&#10003;</div><h1 class="s">${k === "in" ? "Time in recorded" : "Time out recorded"}</h1><div class="time">${fmtS(scanAt)}</div><p class="sub">Your time is the moment you scanned, not when you finished the selfie. A queue never makes you late.</p><button class="btn p big" id="back">Back to Home</button></div>`;
    $("#back").onclick = () => setTab("home");
  }
}
function finish() {
  window._k = nextKind();
  Scans.add({
    emp: ME,
    name: emp(ME).name,
    time: scanAt.toISOString(),
    outcome: window._k,
    via: "QR",
  });
  screen = "done";
  scan();
}
function blocked() {
  const pend = Req.all().some(
    (r) => r.emp === ME && r.type === "Phone" && r.status === "Pending",
  );
  $("#app").innerHTML =
    `<div class="center"><div class="icon warn" aria-hidden="true">!</div><h1 class="s">New phone detected</h1><p class="sub">HR must approve this phone before it can time you in. Until then, use your PIN at the kiosk.</p><span class="chip warn">${pend ? "Waiting for HR approval" : "Not requested yet"}</span><br><br>${pend ? "" : '<button class="btn p big" id="ask">Ask HR to approve this phone</button><br><br>'}<button class="btn s big" id="back">Back to Home</button></div>`;
  if (!pend)
    $("#ask").onclick = () => {
      Req.add({
        emp: ME,
        type: "Phone",
        detail: "New phone: this device",
        date: today(),
      });
      toast("Request sent to HR.");
      blocked();
    };
  $("#back").onclick = () => setTab("home");
}
function dtrView() {
  const rows = dtr(ME, ...PERIOD).reverse();
  $("#app").innerHTML =
    `<h1 class="s">My DTR</h1><p class="sub">Cut-off Dec 1 to Dec 15, 2026</p><ul class="list">${rows.map((r) => `<li><b>${dayName(r.date)}</b>${stChip(r.status)}<small>${r.in != null ? `In ${r.old ? `<s>${fmt(r.old.in)}</s> ` : ""}${fmt(r.in)}, Out ${r.old ? `<s>${fmt(r.old.out)}</s> ` : ""}${fmt(r.out)}` : "No time record"}${r.corrected ? " · Corrected (old time kept)" : ""}${r.late ? ` · Late ${r.late} min` : ""}${r.ut ? ` · UT ${r.ut} min` : ""}${r.ot ? ` · OT ${r.ot} h` : ""}</small></li>`).join("")}</ul>`;
}
function req() {
  const mine = Req.all().filter((r) => r.emp === ME && r.type !== "Phone");
  const f = {
    Leave: `<div class="f"><label for="q1">Leave type</label><select id="q1"><option>Vacation</option><option>Sick</option><option>Emergency</option></select></div><div class="f"><label for="q2">From</label><input id="q2" type="date"></div><div class="f"><label for="q3">To</label><input id="q3" type="date"></div>`,
    OT: `<div class="f"><label for="q2">Date</label><input id="q2" type="date"></div><div class="f"><label for="q4">Hours</label><input id="q4" type="number" min="0.5" max="6" step="0.5"></div>`,
    Correction: `<div class="f"><label for="q2">Date to correct</label><input id="q2" type="date" min="${PERIOD[0]}" max="${PERIOD[1]}"></div><div class="f"><label for="q5">Correct time in</label><input id="q5" type="time"></div><div class="f"><label for="q6">Correct time out</label><input id="q6" type="time"></div>`,
  }[rtype];
  $("#app").innerHTML =
    `<h1 class="s">Requests</h1><div class="seg" id="seg">${["Leave", "OT", "Correction"].map((t) => `<button data-r="${t}" aria-pressed="${t === rtype}">${t}</button>`).join("")}</div>
  <form id="rf" novalidate>${f}<div class="f"><label for="q7">Reason</label><input id="q7" autocomplete="off"></div><div class="msg" id="m" role="alert"></div><button class="btn p big" type="submit">Send for approval</button></form>
  <h3 style="margin:22px 0 8px;font-size:24px">My requests</h3><ul class="list">${mine.length ? mine.map((r) => `<li><b>${r.type}</b><span class="chip ${r.status === "Approved" ? "ok" : r.status === "Rejected" ? "bad" : "warn"}">${r.status}</span><small>${esc(r.detail)}</small></li>`).join("") : "<li><small>No requests yet.</small></li>"}</ul>`;
  $("#seg").onclick = (e) => {
    const b = e.target.closest("button");
    if (b) {
      rtype = b.dataset.r;
      req();
    }
  };
  $("#rf").onsubmit = (e) => {
    e.preventDefault();
    const v = (id) => {
        const x = $("#" + id);
        return x ? x.value.trim() : "";
      },
      m = $("#m"),
      reason = v("q7"),
      d1 = v("q2");
    let r;
    if (!reason) return (m.textContent = "Please write a reason.");
    if (rtype === "Leave") {
      const d2 = v("q3");
      if (!d1 || !d2) return (m.textContent = "Choose the from and to dates.");
      if (d2 < d1)
        return (m.textContent = "The end date is before the start date.");
      r = {
        type: "Leave",
        date: d1,
        detail: `${v("q1")} leave, ${d1} to ${d2}. ${reason}`,
      };
    }
    if (rtype === "OT") {
      const h = Number(v("q4"));
      if (!d1) return (m.textContent = "Choose the date.");
      if (!(h > 0 && h <= 6))
        return (m.textContent = "Hours must be above 0 and up to 6.");
      r = {
        type: "OT",
        date: d1,
        hours: h,
        detail: `${h} hours overtime. ${reason}`,
      };
    }
    if (rtype === "Correction") {
      const a = v("q5"),
        b = v("q6");
      if (!d1 || d1 < PERIOD[0] || d1 > PERIOD[1])
        return (m.textContent = "Choose a date inside the current cut-off.");
      if (!a || !b) return (m.textContent = "Enter both times.");
      if (b <= a) return (m.textContent = "Time out must be after time in.");
      r = {
        type: "Correction",
        date: d1,
        newIn: a,
        newOut: b,
        detail: `Correct to ${a} - ${b}. ${reason}`,
      };
    }
    Req.add({ emp: ME, ...r });
    toast("Sent. Your manager or HR will review it.");
    req();
  };
}
$("#tabs").onclick = (e) => {
  const b = e.target.closest("button");
  if (b) setTab(b.dataset.t);
};
["c-loc", "c-dev", "c-net"].forEach(
  (i) =>
    ($("#" + i).onchange = () => {
      if (screen === "main" || tab === "home") render();
    }),
);
window.addEventListener("storage", () => {
  if (tab === "req" || tab === "dtr") render();
});
document.addEventListener("visibilitychange", () => {
  if (!document.hidden && (tab === "req" || tab === "dtr")) render();
});
render();
