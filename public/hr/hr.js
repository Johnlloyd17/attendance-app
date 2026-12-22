const $ = (s) => document.querySelector(s);
const DAY = "2026-12-17";
const ICONS = {
  edit: '<svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="M12 20h9"/><path d="M16.5 3.5a2.1 2.1 0 1 1 3 3L7 19l-4 1 1-4Z"/></svg>',
  del: '<svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="M3 6h18"/><path d="M8 6V4h8v2"/><path d="M7 6l1 14h8l1-14"/><path d="M10 11v5M14 11v5"/></svg>',
  key: '<svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><circle cx="8" cy="10" r="3.5"/><path d="M11.3 11.8 20 20M16 16l2 2M18 14l2 2"/></svg>',
  on: '<svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="M12 3v7"/><path d="M7.5 5.5a7 7 0 1 0 9 0"/></svg>'
};
const IDLE_LOGOUT_MS = 20 * 60 * 1000;
let idleTimer = null;
let idleBound = false;
function clearIdleLogout() { if (idleTimer) { clearTimeout(idleTimer); idleTimer = null; } }
async function doIdleLogout() {
  clearIdleLogout();
  if (!(typeof DB !== "undefined" && DB.ready())) return;
  const sess = await DB.session().catch(() => null);
  if (!sess) return;
  await DB.signOut().catch(() => {});
  await refreshSetup().catch(() => {});
  show("today");
  toast("Signed out after 20 minutes of no activity.");
}
function armIdleLogout() {
  clearIdleLogout();
  idleTimer = setTimeout(() => { doIdleLogout(); }, IDLE_LOGOUT_MS);
}
async function syncIdleLogout() {
  if (!(typeof DB !== "undefined" && DB.ready())) { clearIdleLogout(); return; }
  const sess = await DB.session().catch(() => null);
  if (!sess) { clearIdleLogout(); return; }
  if (!idleBound) {
    ["click","keydown","mousemove","scroll","touchstart"].forEach((ev) => document.addEventListener(ev, armIdleLogout, { passive: true }));
    idleBound = true;
  }
  armIdleLogout();
}
const FLAGS_DEFAULT = [
  {
    id: "F1",
    emp: "E006",
    text: "New phone waiting for approval",
    sev: "warn",
  },
  {
    id: "F2",
    emp: "E004",
    text: "Scanned at 11:47 PM yesterday, outside shift hours",
    sev: "bad",
  },
  {
    id: "F3",
    emp: "E009",
    text: "Selfie pose did not match twice",
    sev: "bad",
  },
  {
    id: "F4",
    emp: "E002",
    text: "Same phone used by two employees",
    sev: "bad",
  },
  {
    id: "F5",
    label: "Kiosk 1",
    text: "Kiosk clock drift: 2 min 10 s behind server time",
    sev: "warn",
  },
  {
    id: "F6",
    emp: "E005",
    text: "Synced late: entry waited 42 min on the kiosk, original time kept",
    sev: "warn",
  },
];
const FLAGS = () => (typeof Demo !== "undefined" && Demo.cleared && Demo.cleared() ? [] : FLAGS_DEFAULT);
let filter = "All",
  reviewed = Store.get("oras_rev", {}),
  who = "E001";
const flaggedSet = () => new Set(FLAGS().map((f) => f.emp));
function derivedFlags() {
  return Scans.all()
    .filter((s) => s.late || ["far", "newphone", "wrong"].includes(s.outcome))
    .slice(0, 5)
    .map((s, i) => ({
      id: "L" + s.time,
      emp: s.emp,
      text: s.late
        ? `Synced late: entry waited ${s.waited ?? "?"} min on the kiosk, original time kept`
        : s.outcome === "far"
          ? `Scanned ${s.km || "?"} km from the office, not recorded`
          : s.outcome === "newphone"
            ? "New phone tried to scan"
            : "Wrong PIN at the kiosk",
      sev: !s.late && s.outcome === "far" ? "bad" : "warn",
    }));
}
function today() {
  return demoEmployees().map((e) => {
    const r = dtr(e.id, DAY, DAY)[0] || { status: "Absent" };
    return { e, r };
  });
}
function renderToday() {
  const rows = today();
  const c = (s) => rows.filter((x) => x.r.status === s).length;
  const bo = Blackout.on(DAY),
    bn = $("#bo");
  bn.hidden = !bo;
  bn.className = "ready bo";
  if (bo)
    bn.innerHTML = `<span class="chip warn">Blackout</span> Kiosk down today: ${esc(bo.reason)}. Late and Absent are not counted.`;
  $("#n-pre").textContent = c("Present");
  $("#n-late").textContent = c("Late");
  $("#n-abs").textContent = c("Absent");
  $("#n-lv").textContent = c("On leave");
  const fl = [...derivedFlags(), ...FLAGS()];
  $("#flags").innerHTML = fl.length ? fl
    .map(
      (f) =>
        `<li class="${reviewed[f.id] ? "done" : ""}"><div><b>${esc(f.label || emp(f.emp)?.name || "Unknown ID")}</b> <span class="chip ${f.sev}">${f.sev === "bad" ? "Check" : "Review"}</span></div><button class="btn s sm" data-rv="${esc(f.id)}">${reviewed[f.id] ? "Reviewed" : "Mark reviewed"}</button><small>${esc(f.text)}</small></li>`,
    )
    .join("") : '<li class="empty">No flagged items.</li>';
  const sc = Scans.all().slice(0, 6);
  $("#live").innerHTML = sc.length
    ? sc
        .map(
          (s) =>
            `<li><span>${esc(s.name)}</span><span>${fmtS(new Date(s.time))}</span><small>${{ in: "Time in", out: "Time out", far: "Too far", expired: "Old QR", newphone: "New phone", wrong: "Wrong PIN" }[s.outcome] || ""} via ${s.via}${s.late ? ", synced later" : ""}</small></li>`,
        )
        .join("")
    : "<li><small>No live scans yet. Use the kiosk or phone prototype.</small></li>";
  const F = ["All", "Present", "Late", "Absent", "On leave", "Flagged"];
  $("#chips").innerHTML = F.map(
    (f) => `<button data-f="${f}" aria-pressed="${f === filter}">${f}</button>`,
  ).join("");
  const flagged = flaggedSet();
  const list = rows.filter(
    (x) =>
      filter === "All" ||
      (filter === "Flagged" ? flagged.has(x.e.id) : x.r.status === filter),
  );
  $("#rows").innerHTML = list.length
    ? list
        .map(
          ({ e, r }) =>
            `<tr><td><b>${esc(e.name)}</b>${flagged.has(e.id) ? '<span class="fl">Flagged</span>' : ""}</td><td class="hm">${e.dept}</td><td>${fmt(r.in)}</td><td class="hm">${fmt(r.out)}</td><td>${stChip(r.status)}</td></tr>`,
        )
        .join("")
    : '<tr><td colspan="5" class="empty">No one matches.</td></tr>';
}
let deviceReqs = [];
async function loadDeviceReqs() {
  if (!DB.ready()) { deviceReqs = []; return; }
  try {
    const sess = await DB.session();
    if (!sess) { deviceReqs = []; return; }
    const { data, error } = await DB.listDevices();
    deviceReqs = (!error && data) ? data.map(d => ({
      id: "DEV-" + d.id,
      devId: d.id,
      emp: d.employee_id,
      type: "Phone",
      detail: `New phone: ${d.label || "Device"} (${String(d.id).slice(0,8)})`,
      date: (d.created_at || "").slice(0,10),
      status: d.status === "approved" ? "Approved" : d.status === "revoked" ? "Rejected" : "Pending",
      source: "db"
    })) : [];
  } catch (e) { deviceReqs = []; }
}

async function renderAppr() {
  await loadDeviceReqs();
  const local = Req.all().slice();
  const a = [...deviceReqs, ...local]
    .sort((x, y) => (x.status === "Pending" ? 0 : 1) - (y.status === "Pending" ? 0 : 1));
  const pending = a.filter((r) => r.status === "Pending").length;
  $("#badge").textContent = pending;
  $("#badge").hidden = pending === 0;
  $("#menu-badge").textContent = pending;
  $("#menu-badge").hidden = pending === 0;
  $("#appr").innerHTML =
    a
      .map(
        (r) => {
          const dev = deviceReqs.find(x => x.id === r.id);
          const name = r.source === "db" ? (dev?.employee?.name || dev?.emp || r.emp) : (emp(r.emp)?.name || r.emp);
          return `<li><span class="chip mut">${r.type === "Phone" ? "New phone" : esc(r.type)}</span><div><b>${esc(name)}</b><small>${esc(r.detail || "")}</small></div>${r.status === "Pending" ? `<div class="btns"><button class="btn s sm" data-rej="${esc(r.id)}" data-src="${r.source||"local"}">Reject</button><button class="btn p sm" data-ok="${esc(r.id)}" data-src="${r.source||"local"}">Approve</button></div>` : `<span class="chip ${r.status === "Approved" ? "ok" : "bad"}">${r.status}</span>`}</li>`;
        }
      )
      .join("") || '<li class="empty">Nothing to approve.</li>';
}
const short = (t) => (t.length > 24 ? t.slice(0, 23) + "..." : t);
// ---- Blackout and manual entry ----
const dlong = (d) =>
  new Date(d + "T00:00").toLocaleDateString("en-PH", {
    month: "short",
    day: "numeric",
    year: "numeric",
  });
function fillManualEmployees() {
  const el = $("#m-emp");
  if (!el) return;
  const list = demoEmployees();
  el.innerHTML = list.length
    ? list.map((e) => `<option value="${esc(e.id)}">${esc(e.name)}</option>`).join("")
    : '<option value="">No employees</option>';
}
fillManualEmployees();
$("#b-from").value = $("#b-to").value = $("#m-date").value = DAY;
function renderBlack() {
  const b = Blackout.all(),
    m = Manual.all();
  $("#blist").innerHTML = b.length
    ? b
        .map(
          (x) =>
            `<li><div><b>${x.from === x.to ? dlong(x.from) : dlong(x.from) + " to " + dlong(x.to)}</b></div><button class="btn s sm" data-rm="${x.id}">Remove</button><small>${esc(x.reason)}. No Late or Absent counted.</small></li>`,
        )
        .join("")
    : '<li class="empty">No blackout marked.</li>';
  $("#mlist").innerHTML = m.length
    ? m
        .map(
          (x) =>
            `<li><span>${esc(emp(x.emp).name)}</span><span>${dlong(x.date)}</span><small>${fmt(toMin(x.in))} to ${fmt(toMin(x.out))}. Entered by HR (${esc(x.reason)})</small></li>`,
        )
        .join("")
    : '<li class="empty">No manual entries.</li>';
}
$("#fb").onsubmit = (e) => {
  e.preventDefault();
  const f = $("#b-from").value,
    t = $("#b-to").value,
    r = $("#b-why").value.trim(),
    er = $("#b-err");
  if (!f || !t) return (er.textContent = "Choose the first and last day.");
  if (t < f)
    return (er.textContent = "The last day cannot be before the first day.");
  if (!r) return (er.textContent = "Write a reason.");
  er.textContent = "";
  Blackout.add({ from: f, to: t, reason: r });
  renderBlack();
  renderToday();
  toast("Blackout marked. Late and Absent are not counted on those days.");
};
$("#blist").onclick = (e) => {
  const b = e.target.closest("[data-rm]");
  if (b) {
    Blackout.remove(b.dataset.rm);
    renderBlack();
    renderToday();
    toast("Blackout removed.");
  }
};
$("#fm").onsubmit = (e) => {
  e.preventDefault();
  const id = $("#m-emp").value,
    d = $("#m-date").value,
    i = $("#m-in").value,
    o = $("#m-out").value,
    r = $("#m-why").value.trim(),
    er = $("#m-err");
  if (!d) return (er.textContent = "Choose the date.");
  if (d > DAY) return (er.textContent = "The date cannot be in the future.");
  const w = new Date(d + "T00:00").getDay();
  if (w === 0 || w === 6)
    return (er.textContent = "That day is a weekend, not a working day.");
  if (!i || !o) return (er.textContent = "Enter the time in and the time out.");
  if (toMin(o) <= toMin(i))
    return (er.textContent = "Time out must be after time in.");
  if (!r) return (er.textContent = "Write a reason.");
  if (Manual.find(id, d))
    return (er.textContent =
      "This person already has a manual entry for that day.");
  er.textContent = "";
  Manual.add({ emp: id, date: d, in: i, out: o, reason: r, by: "HR" });
  $("#m-in").value = $("#m-out").value = "";
  renderBlack();
  renderToday();
  toast("Manual entry added. It shows as entered by HR.");
};
const per = () => $("#per").value.split("|");
function renderDtr() {
  const [f, t] = per();
  const list = demoEmployees();
  if (list.length && !list.find((e) => e.id === who)) who = list[0].id;
  $("#sum").innerHTML = list.length ? list.map((e) => {
    const x = totals(dtr(e.id, f, t));
    return `<tr data-w="${e.id}" class="${e.id === who ? "sel" : ""}"><td><b>${esc(e.name)}</b></td><td class="n">${x.present}</td><td class="n">${x.late}</td><td class="n">${x.ut}</td><td class="n">${x.ot}</td><td class="n">${x.abs}</td><td class="n hm">${x.leave}</td><td class="n hm">${x.hol}</td><td class="n hm">${x.holwork}</td><td class="n hm">${x.bo}</td></tr>`;
  }).join("") : '<tr><td colspan="11" class="empty">No employees.</td></tr>';
  $("#who").innerHTML = list.length ? list.map(
    (e) =>
      `<option value="${e.id}" ${e.id === who ? "selected" : ""}>${esc(e.name)}</option>`,
  ).join("") : '<option value="">No employees</option>';
  const person = list.find((e) => e.id === who);
  $("#dh").textContent = "Daily record: " + (person ? person.name : "No employee");
  $("#day").innerHTML = person ? dtr(who, f, t)
    .map(
      (r) =>
        `<tr><td>${dayName(r.date)}${r.holiday ? ` <span class="chip mut">${r.holiday.name}</span>` : ""}</td><td>${r.old ? `<s>${fmt(r.old.in)}</s> ` : ""}${fmt(r.in)}</td><td>${r.old ? `<s>${fmt(r.old.out)}</s> ` : ""}${fmt(r.out)}</td><td class="n">${r.late || "-"}</td><td class="n">${r.ut || "-"}</td><td class="n">${r.ot || "-"}</td><td>${stChip(r.status)}${r.corrected ? ' <span class="chip mut">Corrected</span>' : ""}${r.manual ? ` <span class="chip mut" title="Entered by HR: ${esc(r.manual.reason)}">Entered by HR (${esc(short(r.manual.reason))})</span>` : ""}</td></tr>`,
    )
    .join("") : '<tr><td colspan="7" class="empty">No daily record.</td></tr>';
}
function exportXlsx() {
  const [f, t] = per();
  const rows = [[
    "Employee ID","Employee","Department","Date","Status","Time in","Time out",
    "Old time in","Old time out","Late (min)","Undertime (min)","OT (hours)","Holiday","Note"
  ]];
  demoEmployees().forEach((e) =>
    dtr(e.id, f, t).forEach((r) =>
      rows.push([
        e.id, e.name, e.dept, r.date, r.status,
        r.in != null ? fmt(r.in) : "",
        r.out != null ? fmt(r.out) : "",
        r.old ? fmt(r.old.in) : "",
        r.old ? fmt(r.old.out) : "",
        r.late, r.ut, r.ot,
        r.holiday ? r.holiday.name : "",
        r.manual ? "Entered by HR: " + r.manual.reason : r.blackout ? "Blackout: " + r.blackout.reason : "",
      ]),
    ),
  );
  if (typeof XLSX === "undefined") { toast("Excel export is not available."); return; }
  const ws = XLSX.utils.aoa_to_sheet(rows);
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, "DTR");
  XLSX.writeFile(wb, `DTR_${f}_to_${t}.xlsx`);
  toast("DTR exported as Excel (.xlsx).");
}
function show(v) {
  if (document.getElementById("v-" + v)) {
    try { localStorage.setItem("oras_hr_tab", v); } catch (e) { /* ignore */ }
  }
  ["today", "appr", "dtr", "black", "setup"].forEach(
    (n) => { const el = $("#v-" + n); if (el) el.hidden = n !== v; },
  );
  document
    .querySelectorAll("#menu button[data-v]")
    .forEach((b) =>
      b.dataset.v === v
        ? b.setAttribute("aria-current", "page")
        : b.removeAttribute("aria-current"),
    );
  $("#menu-cur").textContent = $(`#menu button[data-v="${v}"]`).firstChild.textContent.trim();
  setMenu(false);
  if (v === "today") renderToday();
  if (v === "appr") renderAppr();
  if (v === "dtr") renderDtr();
  if (v === "black") renderBlack();
  if (v === "setup") refreshSetup();
}
function setMenu(open) {
  $("#menu").classList.toggle("open", open);
  $("#menu-btn").setAttribute("aria-expanded", String(open));
}
$("#menu-btn").onclick = () => setMenu(!$("#menu").classList.contains("open"));
document.addEventListener("keydown", (e) => {
  if (e.key === "Escape" && $("#menu").classList.contains("open")) {
    setMenu(false);
    $("#menu-btn").focus();
  }
});
matchMedia("(max-width: 860px)").addEventListener("change", () => setMenu(false));
$("#menu").onclick = (e) => {
  const b = e.target.closest("button[data-v]");
  if (b) show(b.dataset.v);
};
$("#chips").onclick = (e) => {
  const b = e.target.closest("button");
  if (b) {
    filter = b.dataset.f;
    renderToday();
  }
};
$("#flags").onclick = (e) => {
  const b = e.target.closest("[data-rv]");
  if (b) {
    reviewed[b.dataset.rv] = !reviewed[b.dataset.rv];
    Store.set("oras_rev", reviewed);
    renderToday();
  }
};
$("#appr").onclick = async (e) => {
  const b = e.target.closest("button");
  if (!b) return;
  const id = b.dataset.ok || b.dataset.rej;
  const src = b.dataset.src || "local";
  const approve = !!b.dataset.ok;
  if (src === "db") {
    const dev = deviceReqs.find(x => x.id === id);
    if (!dev) return;
    const res = approve ? await DB.approveDevice(dev.devId) : await DB.rejectDevice(dev.devId);
    if (res.error) { toast(res.error.message || "Action failed."); return; }
    toast(approve ? "Phone approved." : "Phone rejected.");
  } else {
    if (approve) { Req.set(id, "Approved"); toast("Approved."); }
    else { Req.set(id, "Rejected"); toast("Rejected."); }
  }
  renderAppr();
};
$("#per").onchange = renderDtr;
$("#who").onchange = (e) => {
  who = e.target.value;
  renderDtr();
};
$("#sum").onclick = (e) => {
  const r = e.target.closest("tr");
  if (r) {
    who = r.dataset.w;
    renderDtr();
  }
};
$("#xl").onclick = exportXlsx;
window.addEventListener("storage", () => {
  renderAppr();
  renderToday();
});
document.addEventListener("visibilitychange", () => {
  if (!document.hidden) {
    renderAppr();
    renderToday();
  }
});
renderAppr();
renderToday();
setStatus("Ready.","mut");
/* ---- Phase 1: Supabase setup/auth (HR) ---- */
// Show the sign-in screen alone (no menu, no pages) when HR is signed out.
function setGate(on) {
  $("#gate").hidden = !on;
  $(".nav").hidden = on;
  $("#app-main").hidden = on;
}
async function refreshSetup() {
  const status = $("#db-status");
  const ready = DB.ready();
  $("#setup-noconfig").hidden = ready;
  document.querySelectorAll(".db-only").forEach((el) => { el.hidden = !ready; });
  if (!ready) {
    status.textContent = "Not connected";
    status.className = "chip warn";
    setGate(false);
    $("#acct").hidden = true;
    $("#whoami").textContent = "HR Dashboard - Sample data";
    clearIdleLogout();
    return;
  }
  const sess = await DB.session();
  if (!sess) {
    status.textContent = "Sign in needed";
    status.className = "chip warn";
    setGate(true);
    $("#acct").hidden = true;
    $("#whoami").textContent = "HR Dashboard - Sign in";
    clearIdleLogout();
    return;
  }
  status.textContent = "Connected";
  status.className = "chip ok";
  setGate(false);
  $("#acct").hidden = false;
  $("#acct-mail").textContent = sess.user.email || "HR";
  $("#whoami").textContent = "HR Dashboard";
  await loadSetupData();
  await syncIdleLogout();
}

async function loadSetupData() {
  const [sched, emps, hols, kiosks] = await Promise.all([DB.listSchedules(), DB.listEmployees(), DB.listHolidays(), DB.listKiosks()]);
  const err = sched.error || emps.error || hols.error || kiosks.error;
  if (err) { toast(err.message || "Could not load data."); }
  scheduleList = sched.data || [];
  renderSchedules();
  const sel = $("#emp-sched");
  sel.innerHTML = '<option value="">No schedule</option>' + scheduleList.map(s => `<option value="${esc(s.id)}">${esc(s.id)} - ${esc(s.name)}</option>`).join("");
  employeeList = emps.data || [];
  renderEmployees();
  holidayList = hols.data || [];
  renderHolidays();
  const klist = kiosks.data || [];
  kioskList = klist;
  renderKiosks();
}

// ---- Holiday CRUD ----
let holidayList = [];
let holidayEditDay = null;
function renderHolidays() {
  const hrows = $("#hol-rows");
  if (!hrows) return;
  hrows.innerHTML = holidayList.length ? holidayList.map(h => `<tr>
    <td>${esc(h.day)}</td><td>${esc(h.name)}</td><td>${esc(h.type)}</td>
    <td><div class="btns" style="display:flex;gap:6px;flex-wrap:wrap">
      <button class="btn s sm icon-btn" type="button" data-hedit="${esc(h.day)}" aria-label="Edit holiday" title="Edit">${ICONS.edit}</button>
      <button class="btn s sm icon-btn danger" type="button" data-hdel="${esc(h.day)}" aria-label="Delete holiday" title="Delete">${ICONS.del}</button>
    </div></td>
  </tr>`).join("") : '<tr><td colspan="4" class="empty">No holidays yet.</td></tr>';
}
function startHolidayEdit(h) {
  holidayEditDay = h.day;
  $("#hol-edit-day").value = h.day;
  $("#hol-day").value = h.day;
  $("#hol-day").readOnly = true;
  $("#hol-name").value = h.name || "";
  $("#hol-type").value = h.type || "Regular";
  $("#hol-title").textContent = "Edit holiday " + h.day;
  $("#hol-submit").textContent = "Save changes";
  $("#hol-cancel").hidden = false;
  $("#hol-err").textContent = "";
  $("#hol-form").scrollIntoView({ behavior: "smooth", block: "center" });
}
function cancelHolidayEdit() {
  holidayEditDay = null;
  const form = $("#hol-form"); if (form) form.reset();
  $("#hol-day").readOnly = false;
  $("#hol-title").textContent = "Add holiday";
  $("#hol-submit").textContent = "Add holiday";
  $("#hol-cancel").hidden = true;
  $("#hol-err").textContent = "";
}

// ---- Schedule CRUD ----
let scheduleList = [];
let scheduleEditId = null;
function renderSchedules() {
  const srows = $("#sched-rows");
  if (!srows) return;
  srows.innerHTML = scheduleList.length ? scheduleList.map(s => `<tr>
    <td>${esc(s.id)}</td><td>${esc(s.name)}</td><td>${esc(String(s.start_time||"").slice(0,5))}</td><td>${esc(String(s.end_time||"").slice(0,5))}</td><td class="n">${s.break_minutes??""}</td><td class="n">${s.grace_min??""}</td>
    <td><div class="btns" style="display:flex;gap:6px;flex-wrap:wrap">
      <button class="btn s sm icon-btn" type="button" data-sedit="${esc(s.id)}" aria-label="Edit schedule" title="Edit">${ICONS.edit}</button>
      <button class="btn s sm icon-btn danger" type="button" data-sdel="${esc(s.id)}" aria-label="Delete schedule" title="Delete">${ICONS.del}</button>
    </div></td>
  </tr>`).join("") : '<tr><td colspan="7" class="empty">No schedules yet.</td></tr>';
}
function startScheduleEdit(s) {
  scheduleEditId = s.id;
  $("#sch-edit-id").value = s.id;
  $("#sch-id").value = s.id;
  $("#sch-id").readOnly = true;
  $("#sch-name").value = s.name || "";
  $("#sch-start").value = String(s.start_time || "08:00").slice(0,5);
  $("#sch-end").value = String(s.end_time || "17:00").slice(0,5);
  $("#sch-break").value = s.break_minutes ?? 60;
  $("#sch-grace").value = s.grace_min ?? 0;
  $("#sch-title").textContent = "Edit schedule " + s.id;
  $("#sch-submit").textContent = "Save changes";
  $("#sch-cancel").hidden = false;
  $("#sch-err").textContent = "";
  $("#sched-form").scrollIntoView({ behavior: "smooth", block: "center" });
}
function cancelScheduleEdit() {
  scheduleEditId = null;
  const form = $("#sched-form"); if (form) form.reset();
  $("#sch-id").readOnly = false;
  $("#sch-start").value = "08:00"; $("#sch-end").value = "17:00"; $("#sch-break").value = 60; $("#sch-grace").value = 0;
  $("#sch-title").textContent = "Add schedule";
  $("#sch-submit").textContent = "Add schedule";
  $("#sch-cancel").hidden = true;
  $("#sch-err").textContent = "";
}

// ---- Employee CRUD ----
let employeeList = [];
let employeeEditId = null;
function renderEmployees() {
  const erows = $("#emp-rows");
  if (!erows) return;
  erows.innerHTML = employeeList.length ? employeeList.map(e => `<tr>
    <td>${esc(e.id)}</td><td>${esc(e.name)}</td><td>${esc(e.department||"")}</td><td>${esc(e.schedule?.name || e.schedule_id || "-")}</td>
    <td><div class="btns" style="display:flex;gap:6px;flex-wrap:wrap">
      <button class="btn s sm icon-btn" type="button" data-eedit="${esc(e.id)}" aria-label="Edit employee" title="Edit">${ICONS.edit}</button>
      <button class="btn s sm icon-btn danger" type="button" data-edel="${esc(e.id)}" aria-label="Delete employee" title="Delete">${ICONS.del}</button>
    </div></td>
  </tr>`).join("") : '<tr><td colspan="5" class="empty">No employees yet.</td></tr>';
}
function startEmployeeEdit(e) {
  employeeEditId = e.id;
  $("#emp-edit-id").value = e.id;
  $("#emp-id").value = e.id;
  $("#emp-id").readOnly = true;
  $("#emp-name").value = e.name || "";
  $("#emp-dept").value = e.department || "";
  $("#emp-sched").value = e.schedule_id || "";
  $("#emp-pin").value = "";
  $("#emp-pin").placeholder = "Leave blank to keep current PIN";
  $("#emp-title").textContent = "Edit employee " + e.id;
  $("#emp-submit").textContent = "Save changes";
  $("#emp-cancel").hidden = false;
  $("#emp-err").textContent = "";
  $("#emp-form").scrollIntoView({ behavior: "smooth", block: "center" });
}
function cancelEmployeeEdit() {
  employeeEditId = null;
  const form = $("#emp-form"); if (form) form.reset();
  $("#emp-id").readOnly = false;
  $("#emp-pin").placeholder = "1234";
  $("#emp-title").textContent = "Add employee";
  $("#emp-submit").textContent = "Add employee";
  $("#emp-cancel").hidden = true;
  $("#emp-err").textContent = "";
}

// ---- Kiosk list: search, filter, edit, status, delete ----
let kioskList = [];
let kioskEditId = null;
function renderKiosks() {
  const krows = $("#kiosk-rows");
  if (!krows) return;
  const q = ($("#k-search")?.value || "").trim().toLowerCase();
  const st = $("#k-filter")?.value || "all";
  const list = kioskList.filter((k) =>
    (!q || String(k.id).toLowerCase().includes(q) || String(k.name).toLowerCase().includes(q)) &&
    (st === "all" || (st === "active" ? k.active : !k.active)),
  );
  krows.innerHTML = list.length
    ? list.map((k) => `<tr>
        <td><b>${esc(k.id)}</b></td>
        <td>${esc(k.name)}</td>
        <td>${k.latitude}, ${k.longitude}</td>
        <td class="n">${k.radius_m}</td>
        <td><button class="btn s sm icon-btn" type="button" data-pair="${esc(k.id)}" aria-label="Generate pairing code" title="Pairing code">${ICONS.key}</button></td>
        <td><span class="chip ${k.active ? "ok" : "mut"}">${k.active ? "Active" : "Inactive"}</span></td>
        <td><div class="btns" style="display:flex;gap:6px;flex-wrap:wrap">
          <button class="btn s sm icon-btn" type="button" data-edit="${esc(k.id)}" aria-label="Edit kiosk" title="Edit">${ICONS.edit}</button>
          <button class="btn s sm icon-btn" type="button" data-toggle="${esc(k.id)}" aria-label="${k.active ? "Deactivate kiosk" : "Activate kiosk"}" title="${k.active ? "Deactivate" : "Activate"}">${ICONS.on}</button>
          <button class="btn s sm icon-btn danger" type="button" data-del="${esc(k.id)}" aria-label="Delete kiosk" title="Delete">${ICONS.del}</button>
        </div></td>
      </tr>`).join("")
    : '<tr><td colspan="7" class="empty">No kiosks match.</td></tr>';
  const kn = $("#kiosk-note");
  if (kn) kn.textContent = kioskList.length
    ? "To set up a device: open the kiosk page on it, choose the kiosk ID, then type a pairing code. Click Pairing code on the row to make one. An inactive kiosk cannot get a QR."
    : "Add a kiosk first. Then make a pairing code for it.";
}
function startKioskEdit(k) {
  kioskEditId = k.id;
  $("#k-edit-id").value = k.id;
  $("#k-id").value = k.id;
  $("#k-id").readOnly = true;
  $("#k-name").value = k.name;
  $("#k-lat").value = k.latitude;
  $("#k-lng").value = k.longitude;
  $("#k-radius").value = k.radius_m;
  $("#k-title").textContent = "Edit kiosk " + k.id;
  $("#k-submit").textContent = "Save changes";
  $("#k-cancel").hidden = false;
  $("#k-err").textContent = "";
  $("#kiosk-form").scrollIntoView({ behavior: "smooth", block: "center" });
}
function cancelKioskEdit() {
  kioskEditId = null;
  const form = $("#kiosk-form");
  if (form) form.reset();
  $("#k-id").readOnly = false;
  $("#k-radius").value = 100;
  $("#k-title").textContent = "Add kiosk";
  $("#k-submit").textContent = "Add kiosk";
  $("#k-cancel").hidden = true;
  $("#k-err").textContent = "";
}

const loginForm = $("#login-form");
if (loginForm) loginForm.onsubmit = async (e) => {
  e.preventDefault();
  const err = $("#login-err"); err.textContent = "";
  const email = $("#login-email").value.trim();
  const password = $("#login-pass").value;
  if (!email || !password) { err.textContent = "Enter email and password."; return; }
  const { error } = await DB.signIn(email, password);
  if (error) { err.textContent = error.message; return; }
  toast("Signed in.");
  $("#login-pass").value = "";
  await refreshSetup();
  show("today");
};

const logoutBtn = $("#logout");
if (logoutBtn) logoutBtn.onclick = async () => { clearIdleLogout(); await DB.signOut(); toast("Signed out."); show("today"); await refreshSetup(); };

const schedForm = $("#sched-form");
if (schedForm) schedForm.onsubmit = async (e) => {
  e.preventDefault();
  const err = $("#sch-err"); err.textContent = "";
  const row = {
    id: $("#sch-id").value.trim(),
    name: $("#sch-name").value.trim(),
    start_time: $("#sch-start").value,
    end_time: $("#sch-end").value,
    break_minutes: Number($("#sch-break").value || 0),
    grace_min: Number($("#sch-grace").value || 0),
  };
  if (!row.id || !row.name || !row.start_time || !row.end_time) { err.textContent = "Fill all required fields."; return; }
  const { error } = scheduleEditId ? await DB.updateSchedule(scheduleEditId, row) : await DB.addSchedule(row);
  if (error) { err.textContent = error.message; return; }
  const msg = scheduleEditId ? "Schedule updated." : "Schedule added.";
  cancelScheduleEdit();
  toast(msg); await loadSetupData();
};

const empForm = $("#emp-form");
if (empForm) empForm.onsubmit = async (e) => {
  e.preventDefault();
  const err = $("#emp-err"); err.textContent = "";
  const row = {
    id: $("#emp-id").value.trim(),
    name: $("#emp-name").value.trim(),
    department: $("#emp-dept").value.trim(),
    schedule_id: $("#emp-sched").value || null,
    active: true,
    pin: $("#emp-pin").value.trim(),
  };
  if (!row.id || !row.name || !row.department) { err.textContent = "Fill all required fields."; return; }
  if (row.pin && !/^\d{4,8}$/.test(row.pin)) { err.textContent = "PIN must be 4-8 digits."; return; }
  if (employeeEditId) {
    const fields = { ...row };
    if (!fields.pin) delete fields.pin; // keep current PIN when blank
    const { error } = await DB.updateEmployee(employeeEditId, fields);
    if (error) { err.textContent = error.message; return; }
    cancelEmployeeEdit();
    toast("Employee updated."); await loadSetupData();
    return;
  }
  const { error } = await DB.addEmployee(row);
  if (error) { err.textContent = error.message; return; }
  empForm.reset();
  toast("Employee added."); await loadSetupData();
};

const holForm = $("#hol-form");
if (holForm) holForm.onsubmit = async (e) => {
  e.preventDefault();
  const err = $("#hol-err"); err.textContent = "";
  const row = {
    day: $("#hol-day").value,
    name: $("#hol-name").value.trim(),
    type: $("#hol-type").value || "Regular",
  };
  if (!row.day || !row.name || !row.type) { err.textContent = "Fill all required fields."; return; }
  const { error } = holidayEditDay ? await DB.updateHoliday(holidayEditDay, { name: row.name, type: row.type }) : await DB.addHoliday(row);
  if (error) { err.textContent = error.message; return; }
  const msg = holidayEditDay ? "Holiday updated." : "Holiday added.";
  cancelHolidayEdit();
  toast(msg); await loadSetupData();
};

const kioskForm = $("#kiosk-form");
if (kioskForm) kioskForm.onsubmit = async (e) => {
  e.preventDefault();
  const err = $("#k-err"); err.textContent = "";
  const name = $("#k-name").value.trim();
  const latitude = Number($("#k-lat").value);
  const longitude = Number($("#k-lng").value);
  const radius_m = Number($("#k-radius").value || 100);
  if (!name) { err.textContent = "Fill kiosk name."; return; }
  if (!Number.isFinite(latitude) || !Number.isFinite(longitude)) { err.textContent = "Latitude and longitude must be numbers."; return; }
  if (kioskEditId) {
    const { error } = await DB.updateKiosk(kioskEditId, { name, latitude, longitude, radius_m });
    if (error) { err.textContent = error.message; return; }
    cancelKioskEdit();
    toast("Kiosk updated."); await loadSetupData();
    return;
  }
  const row = {
    id: $("#k-id").value.trim().toUpperCase(),
    name, latitude, longitude, radius_m,
    secret: (crypto.randomUUID ? crypto.randomUUID() : String(Date.now()) + Math.random().toString(16).slice(2)),
    active: true,
  };
  if (!row.id) { err.textContent = "Fill kiosk ID."; return; }
  if (kioskList.some((k) => String(k.id).toLowerCase() === row.id.toLowerCase())) {
    err.textContent = "Kiosk ID already exists. Use a different ID.";
    return;
  }
  const { error } = await DB.addKiosk(row);
  if (error) {
    err.textContent = error.code === "23505" ? "Kiosk ID already exists. Use a different ID." : error.message;
    return;
  }
  kioskForm.reset(); $("#k-radius").value = 100;
  toast("Kiosk added."); await loadSetupData();
};
const kCancelBtn = $("#k-cancel");
if (kCancelBtn) kCancelBtn.onclick = cancelKioskEdit;
const kSearch = $("#k-search");
if (kSearch) kSearch.oninput = renderKiosks;
const kFilter = $("#k-filter");
if (kFilter) kFilter.onchange = renderKiosks;
// ---- Kiosk pairing code (one use, 10 minutes) ----
let pairTimer = null;
function stopPairTimer() { clearInterval(pairTimer); pairTimer = null; }
async function makePairing(id) {
  const n = new Uint32Array(1); crypto.getRandomValues(n);
  const code = String(n[0] % 1000000).padStart(6, "0");
  const res = await DB.createKioskPairing(id, code, 10);
  if (res.error) { toast(res.error.message || "Could not make a pairing code."); return; }
  const end = Date.parse(res.expires_at);
  $("#pair-for").textContent = "For kiosk " + id;
  $("#pair-code").textContent = code;
  const tick = () => {
    const left = Math.max(0, Math.round((end - Date.now()) / 1000));
    $("#pair-timer").textContent = left
      ? "Expires in " + Math.floor(left / 60) + ":" + String(left % 60).padStart(2, "0")
      : "Expired. Close this and make a new code.";
    if (!left) { stopPairTimer(); $("#pair-code").textContent = "------"; }
  };
  stopPairTimer(); tick(); pairTimer = setInterval(tick, 1000);
  $("#pair-dialog").showModal();
}
const kioskRowsEl = $("#kiosk-rows");
if (kioskRowsEl) kioskRowsEl.onclick = async (e) => {
  const b = e.target.closest("button");
  if (!b) return;
  const id = b.dataset.pair || b.dataset.edit || b.dataset.toggle || b.dataset.del;
  if (!id) return;
  const k = kioskList.find((x) => x.id === id);
  if (b.dataset.pair) return makePairing(id);
  if (b.dataset.edit) { if (k) startKioskEdit(k); return; }
  if (b.dataset.toggle) {
    if (!k) return;
    const { error } = await DB.updateKiosk(id, { active: !k.active });
    if (error) return toast(error.message);
    toast(k.active ? "Kiosk deactivated." : "Kiosk activated.");
    await loadSetupData();
    return;
  }
  if (b.dataset.del) {
    if (!confirm(`Delete kiosk ${id}? This cannot be undone.`)) return;
    const { error } = await DB.deleteKiosk(id);
    if (error) return toast(error.message);
    if (kioskEditId === id) cancelKioskEdit();
    toast("Kiosk deleted.");
    await loadSetupData();
  }
};
const pairDlg = $("#pair-dialog");
if (pairDlg) {
  $("#pair-close").onclick = () => pairDlg.close();
  pairDlg.addEventListener("close", () => { stopPairTimer(); $("#pair-code").textContent = ""; });
}

// ---- Schedule/Employee table actions ----
const schedRowsEl = $("#sched-rows");
if (schedRowsEl) schedRowsEl.onclick = async (e) => {
  const b = e.target.closest("button"); if (!b) return;
  const id = b.dataset.sedit || b.dataset.sdel; if (!id) return;
  const s = scheduleList.find((x) => x.id === id);
  if (b.dataset.sedit) { if (s) startScheduleEdit(s); return; }
  if (b.dataset.sdel) {
    if (!confirm(`Delete schedule ${id}? This cannot be undone.`)) return;
    const { error } = await DB.deleteSchedule(id);
    if (error) return toast(error.message || "Could not delete schedule.");
    if (scheduleEditId === id) cancelScheduleEdit();
    toast("Schedule deleted.");
    await loadSetupData();
  }
};
const empRowsEl = $("#emp-rows");
if (empRowsEl) empRowsEl.onclick = async (e) => {
  const b = e.target.closest("button"); if (!b) return;
  const id = b.dataset.eedit || b.dataset.edel; if (!id) return;
  const empRow = employeeList.find((x) => x.id === id);
  if (b.dataset.eedit) { if (empRow) startEmployeeEdit(empRow); return; }
  if (b.dataset.edel) {
    if (!confirm(`Delete employee ${id}? This cannot be undone.`)) return;
    const { error } = await DB.deleteEmployee(id);
    if (error) return toast(error.message || "Could not delete employee.");
    if (employeeEditId === id) cancelEmployeeEdit();
    toast("Employee deleted.");
    await loadSetupData();
  }
};
const holRowsEl = $("#hol-rows");
if (holRowsEl) holRowsEl.onclick = async (e) => {
  const b = e.target.closest("button"); if (!b) return;
  const day = b.dataset.hedit || b.dataset.hdel; if (!day) return;
  const h = holidayList.find((x) => String(x.day) === String(day));
  if (b.dataset.hedit) { if (h) startHolidayEdit(h); return; }
  if (b.dataset.hdel) {
    if (!confirm(`Delete holiday ${day}? This cannot be undone.`)) return;
    const { error } = await DB.deleteHoliday(day);
    if (error) return toast(error.message || "Could not delete holiday.");
    if (holidayEditDay === day) cancelHolidayEdit();
    toast("Holiday deleted.");
    await loadSetupData();
  }
};
const schCancelBtn = $("#sch-cancel"); if (schCancelBtn) schCancelBtn.onclick = cancelScheduleEdit;
const empCancelBtn = $("#emp-cancel"); if (empCancelBtn) empCancelBtn.onclick = cancelEmployeeEdit;
const holCancelBtn = $("#hol-cancel"); if (holCancelBtn) holCancelBtn.onclick = cancelHolidayEdit;
// ---- Settings (sync/refresh/export/import/clear local data) ----
const DATA_KEYS = ["oras_req", "oras_scans", "oras_black", "oras_manual", "oras_rev", "oras_phone_user", "oras_phone_device", "oras_kiosk_cfg", "oras_kiosk_offset", "oras_demo_cleared"];
function setStatus(msg, kind) {
  const el = $("#set-status"); if (el) el.textContent = msg;
  const chip = $("#set-state-chip");
  if (chip) {
    chip.className = "chip " + (kind || "mut");
    chip.textContent = kind === "ok" ? "OK" : kind === "bad" ? "Problem" : kind === "warn" ? "Check" : "Status";
  }
}

async function checkSyncStatus() {
  if (!DB.ready()) { setStatus("Sync: not connected (check config.js).","warn"); toast("Not connected."); return; }
  const sess = await DB.session();
  const t = new Date().toLocaleString("en-PH");
  if (!sess) { setStatus("Sync: connected, but not signed in. Checked " + t + ".","warn"); toast("Connected, not signed in."); return; }
  setStatus("Sync: connected as " + (sess.user.email || "HR") + ". Checked " + t + ".","ok");
  toast("Sync status checked.");
}

async function refreshData() {
  fillManualEmployees();
  renderAppr();
  renderToday();
  renderDtr();
  renderBlack();
  if (DB.ready()) {
    try { await refreshSetup(); } catch (e) { /* ignore */ }
  }
  setStatus("Refreshed data. " + new Date().toLocaleString("en-PH") + ".","ok");
  toast("Data refreshed.");
}

function exportData() {
  const out = { exported_at: new Date().toISOString(), app: "oras-prototype", data: {} };
  DATA_KEYS.forEach((k) => { out.data[k] = Store.get(k, null); });
  const blob = new Blob([JSON.stringify(out, null, 2)], { type: "application/json" });
  const a = document.createElement("a");
  a.href = URL.createObjectURL(blob);
  a.download = "oras-data-" + iso(new Date()) + ".json";
  a.click();
  URL.revokeObjectURL(a.href);
  setStatus("Exported local data. " + new Date().toLocaleString("en-PH") + ".","ok");
  toast("Data exported (JSON).");
}

function importData(file) {
  const reader = new FileReader();
  reader.onload = () => {
    try {
      const obj = JSON.parse(String(reader.result || "{}"));
      const data = obj && obj.data && typeof obj.data === "object" ? obj.data : obj;
      let n = 0;
      DATA_KEYS.forEach((k) => { if (Object.prototype.hasOwnProperty.call(data, k) && data[k] !== null) { Store.set(k, data[k]); n++; } });
      if (!n) { toast("No data found in file."); return; }
      setStatus("Imported " + n + " item(s). " + new Date().toLocaleString("en-PH") + ".","ok");
      toast("Data imported.");
      refreshData();
    } catch (e) { toast("Import failed: invalid JSON."); }
  };
  reader.readAsText(file);
}

function openClearDialog() {
  const dlg = $("#clear-dialog");
  if (!dlg) return;
  $("#clear-confirm").value = "";
  $("#clear-err").textContent = "";
  $("#clear-go").disabled = true;
  dlg.showModal();
}

async function downloadSupabaseBackup() {
  if (!DB.ready()) { toast("Supabase not connected."); return; }
  const sess = await DB.session();
  if (!sess) { toast("Sign in first."); return; }
  setStatus("Exporting Supabase backup...","warn");
  const { data, error, table } = await DB.exportAllData();
  if (error) { toast((table ? table + ": " : "") + (error.message || "Backup failed.")); setStatus("Backup failed.","bad"); return; }
  const blob = new Blob([JSON.stringify(data, null, 2)], { type: "application/json" });
  const a = document.createElement("a");
  a.href = URL.createObjectURL(blob);
  a.download = "oras-supabase-backup-" + iso(new Date()) + ".json";
  a.click();
  URL.revokeObjectURL(a.href);
  setStatus("Supabase backup downloaded. " + new Date().toLocaleString("en-PH") + ".","ok");
  toast("Backup downloaded.");
}

async function clearAllDataConfirmed() {
  const confirmText = ($("#clear-confirm").value || "").trim();
  const err = $("#clear-err");
  err.textContent = "";
  if (confirmText !== "DELETE") { err.textContent = "Type DELETE to confirm."; return; }
  const btn = $("#clear-go"); if (btn) btn.disabled = true;
  if (DB.ready()) {
    const sess = await DB.session();
    if (!sess) { err.textContent = "Sign in first."; if (btn) btn.disabled = false; return; }
    setStatus("Deleting Supabase data...","warn");
    const { error, table } = await DB.clearAllData();
    if (error) {
      err.textContent = (table ? table + ": " : "") + (error.message || "Delete failed. Run 004_delete_policies.sql in Supabase.");
      setStatus("Delete failed.","bad");
      if (btn) btn.disabled = false;
      return;
    }
  }
  DATA_KEYS.forEach((k) => { try { localStorage.removeItem(k); } catch (e) {} });
  if (typeof Demo !== "undefined" && Demo.clear) Demo.clear();
  try { indexedDB.deleteDatabase("oras-kiosk"); } catch (e) {}
  try { if ("caches" in window) { caches.keys().then((ks) => ks.filter((k) => k.startsWith("oras-kiosk")).forEach((k) => caches.delete(k))); } } catch (e) {}
  reviewed = {};
  deviceReqs = [];
  filter = "All";
  who = "E001";
  $("#clear-dialog").close();
  fillManualEmployees();
  renderToday();
  renderAppr();
  renderDtr();
  renderBlack();
  await refreshSetup().catch(() => {});
  setStatus("Deleted local/demo data" + (DB.ready() ? " + Supabase data" : "") + ". " + new Date().toLocaleString("en-PH") + ".","ok");
  toast("Local and demo data cleared.");
}

const syncBtn = $("#set-sync"); if (syncBtn) syncBtn.onclick = checkSyncStatus;
const refBtn = $("#set-refresh"); if (refBtn) refBtn.onclick = refreshData;
const expBtn = $("#set-export"); if (expBtn) expBtn.onclick = exportData;
const impBtn = $("#set-import"); if (impBtn) impBtn.onclick = () => $("#import-file").click();
const impFile = $("#import-file"); if (impFile) impFile.onchange = (e) => { const f = e.target.files && e.target.files[0]; if (f) importData(f); e.target.value = ""; };
const clrBtn = $("#set-clear"); if (clrBtn) clrBtn.onclick = openClearDialog;
const clearCancel = $("#clear-cancel"); if (clearCancel) clearCancel.onclick = () => $("#clear-dialog").close();
const clearGo = $("#clear-go"); if (clearGo) clearGo.onclick = clearAllDataConfirmed;
const clearDl = $("#clear-download"); if (clearDl) clearDl.onclick = downloadSupabaseBackup;
const clearInput = $("#clear-confirm"); if (clearInput) clearInput.oninput = () => { $("#clear-go").disabled = clearInput.value.trim() !== "DELETE"; };

// ---- Settings: one section at a time (side menu) ----
function showSet(n) {
  document.querySelectorAll(".set-pane").forEach((p) => { p.hidden = p.id !== "s-" + n; });
  document.querySelectorAll("#set-nav button[data-s]").forEach((b) =>
    b.dataset.s === n ? b.setAttribute("aria-current", "page") : b.removeAttribute("aria-current"));
  try { localStorage.setItem("oras_set_tab", n); } catch (e) { /* ignore */ }
}
$("#set-nav").onclick = (e) => {
  const b = e.target.closest("button[data-s]");
  if (b) showSet(b.dataset.s);
};
let lastSetTab = "sched";
try { lastSetTab = localStorage.getItem("oras_set_tab") || "sched"; } catch (e) { /* ignore */ }
showSet(document.getElementById("s-" + lastSetTab) ? lastSetTab : "sched");

// ---- Start: decide between the sign-in screen and the dashboard ----
try {
  const lastTab = localStorage.getItem("oras_hr_tab");
  if (lastTab && document.getElementById("v-" + lastTab)) show(lastTab);
} catch (e) { /* ignore */ }
refreshSetup()
  .catch((e) => { console.error(e); })
  .finally(() => document.body.classList.remove("gate-check"));
