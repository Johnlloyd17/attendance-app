const $ = (s) => document.querySelector(s);
const DAY = "2026-12-17";
const FLAGS = [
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
let filter = "All",
  reviewed = Store.get("oras_rev", {}),
  who = "E001";
const flagged = new Set(FLAGS.map((f) => f.emp));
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
  return EMP.map((e) => {
    const r = dtr(e.id, DAY, DAY)[0] || { status: "Absent" };
    return { e, r };
  });
}
async function renderToday() {
  const real = await loadHRToday();
  if (real) return renderTodayReal(real);
  const te = $("#today-eyebrow"), th = $("#today-h");
  if (te) te.textContent = "Sample day";
  if (th) th.textContent = "Today, Thu Dec 17";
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
  const fl = [...derivedFlags(), ...FLAGS];
  $("#flags").innerHTML = fl
    .map(
      (f) =>
        `<li class="${reviewed[f.id] ? "done" : ""}"><div><b>${esc(f.label || emp(f.emp)?.name || "Unknown ID")}</b> <span class="chip ${f.sev}">${f.sev === "bad" ? "Check" : "Review"}</span></div><button class="btn s sm" data-rv="${esc(f.id)}">${reviewed[f.id] ? "Reviewed" : "Mark reviewed"}</button><small>${esc(f.text)}</small></li>`,
    )
    .join("");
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
let requestReqs = [];
let timeEdits = [];
async function loadRequestReqs() {
  if (!DB.ready()) { requestReqs = []; return; }
  try {
    const sess = await DB.session();
    if (!sess) { requestReqs = []; return; }
    const { data, error } = await DB.listRequests();
    requestReqs = (!error && data) ? data.map(r => ({
      id: "REQ-" + r.id,
      reqId: r.id,
      emp: r.employee_id,
      empName: r.employee?.name,
      type: r.type === "ot" ? "OT" : r.type === "leave" ? "Leave" : r.type === "correction" ? "Correction" : r.type === "field" ? "Field work" : "Phone",
      detail: (r.detail || "") + (r.new_in ? ` (new ${r.new_in} to ${r.new_out})` : ""),
      date: r.date_from,
      status: r.status,
      source: "request",
    })) : [];
  } catch (e) { requestReqs = []; }
}
async function loadTimeEdits() {
  if (!DB.ready()) { timeEdits = []; return; }
  try {
    const sess = await DB.session();
    if (!sess) { timeEdits = []; return; }
    const { data } = await DB.listTimeEdits();
    timeEdits = data || [];
    window.ORAS_TIME_EDITS = timeEdits;
  } catch (e) { timeEdits = []; }
}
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
  await loadRequestReqs();
  const local = Req.all().slice();
  const a = [...deviceReqs, ...requestReqs, ...local]
    .sort((x, y) => (x.status === "Pending" ? 0 : 1) - (y.status === "Pending" ? 0 : 1));
  const pending = a.filter((r) => r.status === "Pending").length;
  $("#badge").textContent = pending;
  $("#badge").hidden = pending === 0;
  $("#appr").innerHTML =
    a
      .map(
        (r) => {
          const dev = deviceReqs.find(x => x.id === r.id);
          const name = r.source === "db" ? (dev?.employee?.name || dev?.emp || r.emp) : r.source === "request" ? (r.empName || r.emp) : (emp(r.emp)?.name || r.emp);
          return `<li><span class="chip mut">${r.type === "Phone" ? "New phone" : esc(r.type)}</span><div><b>${esc(name)}</b><small>${esc(r.detail)}</small></div>${r.status === "Pending" ? `<div class="btns"><button class="btn s sm" data-rej="${esc(r.id)}" data-src="${r.source||"local"}">Reject</button><button class="btn p sm" data-ok="${esc(r.id)}" data-src="${r.source||"local"}">Approve</button></div>` : `<span class="chip ${r.status === "Approved" ? "ok" : "bad"}">${r.status}</span>`}</li>`;
        }
      )
      .join("") || '<li class="empty">Nothing to approve.</li>';
}
const short = (t) => (t.length > 24 ? t.slice(0, 23) + "\u2026" : t);
// ---- Blackout and manual entry ----
const dlong = (d) =>
  new Date(d + "T00:00").toLocaleDateString("en-PH", {
    month: "short",
    day: "numeric",
    year: "numeric",
  });
EMP.forEach((e) =>
  $("#m-emp").insertAdjacentHTML(
    "beforeend",
    `<option value="${e.id}">${esc(e.name)}</option>`,
  ),
);
$("#b-from").value = $("#b-to").value = $("#m-date").value = DAY;
let blackLive = null, manualLive = null;
async function loadBlackData() {
  blackLive = null; manualLive = null;
  if (!DB.ready()) return;
  try {
    const sess = await DB.session();
    if (!sess) return;
    const [b, m] = await Promise.all([DB.listBlackouts(), DB.listManualEntries()]);
    if (!b.error) blackLive = b.data || [];
    if (!m.error) manualLive = m.data || [];
  } catch (e) { blackLive = null; manualLive = null; }
}
async function renderBlack() {
  await loadBlackData();
  const b = blackLive !== null
    ? blackLive.map((x) => ({ id: x.id, from: x.from_day, to: x.to_day, reason: x.reason, by: x.created_by }))
    : Blackout.all();
  const m = manualLive !== null
    ? manualLive.map((x) => ({ id: x.id, emp: x.employee_id, name: x.employee?.name, date: x.day, in: String(x.time_in).slice(0, 5), out: String(x.time_out).slice(0, 5), reason: x.reason, by: x.entered_by }))
    : Manual.all().map((x) => ({ ...x, name: emp(x.emp)?.name }));
  $("#blist").innerHTML = b.length
    ? b
        .map(
          (x) =>
            `<li><div><b>${x.from === x.to ? dlong(x.from) : dlong(x.from) + " to " + dlong(x.to)}</b></div><button class="btn s sm" data-rm="${x.id}">Remove</button><small>${esc(x.reason)}. No Late or Absent counted.${x.by ? " Marked by " + esc(x.by) : ""}</small></li>`,
        )
        .join("")
    : '<li class="empty">No blackout marked.</li>';
  $("#mlist").innerHTML = m.length
    ? m
        .map(
          (x) =>
            `<li><span>${esc(x.name || x.emp)}</span><span>${dlong(x.date)}</span><small>${fmt(toMin(x.in))} to ${fmt(toMin(x.out))}. Entered by ${esc(x.by || "HR")} (${esc(x.reason)})</small></li>`,
        )
        .join("")
    : '<li class="empty">No manual entries.</li>';
}
$("#fb").onsubmit = async (e) => {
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
  if (blackLive !== null) {
    const { error } = await DB.addBlackout(f, t, r);
    if (error) return (er.textContent = error.message);
  } else {
    Blackout.add({ from: f, to: t, reason: r });
  }
  renderBlack();
  renderToday();
  toast("Blackout marked. Late and Absent are not counted on those days.");
};
$("#blist").onclick = async (e) => {
  const b = e.target.closest("[data-rm]");
  if (b) {
    if (blackLive !== null) {
      const { error } = await DB.removeBlackout(Number(b.dataset.rm));
      if (error) return toast(error.message);
    } else {
      Blackout.remove(b.dataset.rm);
    }
    renderBlack();
    renderToday();
    toast("Blackout removed.");
  }
};
$("#fm").onsubmit = async (e) => {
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
  const exists = manualLive !== null
    ? manualLive.some((x) => x.employee_id === id && String(x.day) === d)
    : Manual.find(id, d);
  if (exists)
    return (er.textContent =
      "This person already has a manual entry for that day.");
  er.textContent = "";
  if (manualLive !== null) {
    const { error } = await DB.addManualEntry({ employee_id: id, day: d, time_in: i, time_out: o, reason: r });
    if (error) return (er.textContent = error.message);
  } else {
    Manual.add({ emp: id, date: d, in: i, out: o, reason: r, by: "HR" });
  }
  $("#m-in").value = $("#m-out").value = "";
  renderBlack();
  renderToday();
  toast("Manual entry added. It shows as entered by HR.");
};
const per = () => $("#per").value.split("|");
let dtrReal = null;
async function loadDtrReal(f, t) {
  if (!DB.ready()) return null;
  try {
    const sess = await DB.session();
    if (!sess) return null;
    const [emps, scans, hols, reqs, edits, bos, mans] = await Promise.all([
      DB.listEmployees(), DB.listScansRange(f, t), DB.listHolidays(), DB.listRequests(), DB.listTimeEdits(), DB.listBlackouts(), DB.listManualEntries(),
    ]);
    if (emps.error || scans.error) return null;
    const blackouts = (!bos.error && bos.data) ? bos.data.map((x) => ({ from: x.from_day, to: x.to_day, reason: x.reason })) : Blackout.all();
    const manuals = (!mans.error && mans.data) ? mans.data.map((x) => ({ emp: x.employee_id, date: x.day, in: String(x.time_in).slice(0, 5), out: String(x.time_out).slice(0, 5), reason: x.reason })) : Manual.all();
    const employees = emps.data || [];
    const byEmp = {};
    employees.forEach((e) => {
      byEmp[e.id] = computeDtrFromScans({
        employee: e,
        scans: scans.data || [],
        schedule: e.schedule || {},
        holidays: hols.data || [],
        requests: reqs.data || [],
        timeEdits: edits.data || [],
        blackouts,
        manuals,
        from: f,
        to: t,
      });
    });
    return { from: f, to: t, employees, byEmp };
  } catch (e) { return null; }
}
function buildPeriods() {
  const sel = $("#per");
  if (!sel) return;
  const now = new Date(), opts = [];
  for (let k = 0; k < 3; k++) {
    const d = new Date(now.getFullYear(), now.getMonth() - k, 1);
    const y = d.getFullYear(), m = d.getMonth(), last = new Date(y, m + 1, 0).getDate();
    const dd = (x) => iso(new Date(y, m, x));
    const lbl = (a, b) => new Date(y, m, a).toLocaleDateString("en-PH", { month: "short", day: "numeric" }) + " to " + new Date(y, m, b).toLocaleDateString("en-PH", { month: "short", day: "numeric", year: "numeric" });
    opts.push([dd(1), dd(15), lbl(1, 15)]);
    opts.push([dd(16), dd(last), lbl(16, last)]);
  }
  sel.innerHTML = opts.map(([a, b, l]) => `<option value="${a}|${b}">${l}</option>`).join("");
}
async function renderDtr() {
  const [f, t] = per();
  await loadTimeEdits();
  dtrReal = await loadDtrReal(f, t);
  const employees = dtrReal ? dtrReal.employees : EMP.map((e) => ({ id: e.id, name: e.name, department: e.dept }));
  const rowsFor = (id) => (dtrReal ? dtrReal.byEmp[id] || [] : dtr(id, f, t));
  const nameOf = (id) => (employees.find((e) => e.id === id) || {}).name || id;
  if (!employees.some((e) => e.id === who)) who = employees[0] ? employees[0].id : who;
  $("#sum").innerHTML = employees.map((e) => {
    const x = totals(rowsFor(e.id));
    return `<tr data-w="${e.id}" class="${e.id === who ? "sel" : ""}"><td><b>${esc(e.name)}</b></td><td class="n">${x.present}</td><td class="n">${x.late}</td><td class="n">${x.ut}</td><td class="n">${x.ot}</td><td class="n">${x.abs}</td><td class="n hm">${x.leave}</td><td class="n hm">${x.hol}</td><td class="n hm">${x.holwork}</td><td class="n hm">${x.bo}</td></tr>`;
  }).join("");
  $("#who").innerHTML = employees.map(
    (e) =>
      `<option value="${e.id}" ${e.id === who ? "selected" : ""}>${esc(e.name)}</option>`,
  ).join("");
  $("#dh").textContent = "Daily record: " + nameOf(who);
  $("#day").innerHTML = rowsFor(who)
    .map((r) => {
      const edit = timeEdits.find((x) => x.employee_id === who && String(x.day) === r.date);
      return `<tr><td>${dayName(r.date)}${r.holiday ? ` <span class="chip mut">${r.holiday.name}</span>` : ""}</td><td>${r.old ? `<s>${fmt(r.old.in)}</s> ` : ""}${fmt(r.in)}</td><td>${r.old ? `<s>${fmt(r.old.out)}</s> ` : ""}${fmt(r.out)}</td><td class="n">${r.late || "-"}</td><td class="n">${r.ut || "-"}</td><td class="n">${r.ot || "-"}</td><td>${stChip(r.status)}${r.corrected ? ' <span class="chip mut">Corrected</span>' : ""}${edit ? ` <span class="chip mut" title="${esc(edit.reason || "")}">Approved by ${esc(edit.approved_by || "HR")}</span>` : ""}${r.manual ? ` <span class="chip mut" title="Entered by HR: ${esc(r.manual.reason)}">Entered by HR (${esc(short(r.manual.reason))})</span>` : ""}</td></tr>`;
    })
    .join("");
}
async function exportXlsx() {
  const [f, t] = per();
  if (typeof XLSX === "undefined") { toast("Excel export is not available."); return; }
  const real = dtrReal && dtrReal.from === f && dtrReal.to === t ? dtrReal : await loadDtrReal(f, t);
  const head = [
    "Employee ID","Employee","Department","Date","Status","Time in","Time out",
    "Old time in","Old time out","Late (min)","Undertime (min)","OT (hours)","Holiday","Note"
  ];
  const rows = [head];
  const summary = [["Employee ID","Employee","Present","Late (min)","UT (min)","OT (h)","Absent","Leave","Holiday","Holiday work","Blackout"]];
  const line = (id, name, dept, r) => [
    id, name, dept, r.date, r.status,
    r.in != null ? fmt(r.in) : "",
    r.out != null ? fmt(r.out) : "",
    r.old ? fmt(r.old.in) : "",
    r.old ? fmt(r.old.out) : "",
    r.late, r.ut, r.ot,
    r.holiday ? r.holiday.name : "",
    r.manual ? "Entered by HR: " + r.manual.reason : r.blackout ? "Blackout: " + r.blackout.reason : r.corrected ? "Corrected" : "",
  ];
  if (real) {
    real.employees.forEach((e) => {
      const rs = real.byEmp[e.id] || [];
      rs.forEach((r) => rows.push(line(e.id, e.name, e.department || "", r)));
      const x = totals(rs);
      summary.push([e.id, e.name, x.present, x.late, x.ut, x.ot, x.abs, x.leave, x.hol, x.holwork, x.bo]);
    });
  } else {
    EMP.forEach((e) => {
      const rs = dtr(e.id, f, t);
      rs.forEach((r) => rows.push(line(e.id, e.name, e.dept, r)));
      const x = totals(rs);
      summary.push([e.id, e.name, x.present, x.late, x.ut, x.ot, x.abs, x.leave, x.hol, x.holwork, x.bo]);
    });
  }
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, XLSX.utils.aoa_to_sheet(summary), "Summary");
  XLSX.utils.book_append_sheet(wb, XLSX.utils.aoa_to_sheet(rows), "DTR");
  XLSX.writeFile(wb, `DTR_${f}_to_${t}.xlsx`);
  toast("DTR exported as Excel (.xlsx).");
}
function show(v) {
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
  if (v === "today") renderToday();
  if (v === "appr") renderAppr();
  if (v === "dtr") renderDtr();
  if (v === "black") renderBlack();
  if (v === "setup") refreshSetup();
}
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
$("#flags").onclick = async (e) => {
  const rs = e.target.closest("[data-rvs]");
  if (rs) {
    if (!DB.ready()) { toast("Supabase not connected."); return; }
    const { error } = await DB.markScanReviewed(Number(rs.dataset.rvs));
    if (error) { toast(error.message || "Could not save review."); return; }
    toast("Flag marked reviewed.");
    renderToday();
    return;
  }
  const go = e.target.closest("[data-goto]");
  if (go) { show(go.dataset.goto); return; }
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
  } else if (src === "request") {
    const req = requestReqs.find(x => x.id === id);
    if (!req) return;
    const res = await DB.decideRequest(req.reqId, approve ? "Approved" : "Rejected");
    if (res.error) { toast(res.error.message || "Action failed."); return; }
    toast(approve ? "Request approved." : "Request rejected.");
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
buildPeriods();
renderAppr();
renderToday();
setStatus("Ready.","mut");
setInterval(() => { const v = $("#v-today"); if (v && !v.hidden) renderToday(); }, 30000);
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
    return;
  }
  const sess = await DB.session();
  if (!sess) {
    status.textContent = "Sign in needed";
    status.className = "chip warn";
    setGate(true);
    $("#acct").hidden = true;
    $("#whoami").textContent = "HR Dashboard - Sign in";
    return;
  }
  status.textContent = "Connected";
  status.className = "chip ok";
  setGate(false);
  $("#acct").hidden = false;
  $("#acct-mail").textContent = sess.user.email || "HR";
  $("#whoami").textContent = "HR Dashboard";
  await loadSetupData();
}

async function loadSetupData() {
  const [sched, emps, hols, kiosks] = await Promise.all([DB.listSchedules(), DB.listEmployees(), DB.listHolidays(), DB.listKiosks()]);
  const srows = $("#sched-rows"), erows = $("#emp-rows"), hrows = $("#hol-rows"), krows = $("#kiosk-rows");
  const err = sched.error || emps.error || hols.error || kiosks.error;
  if (err) { toast(err.message || "Could not load data."); }
  const slist = sched.data || [];
  srows.innerHTML = slist.length ? slist.map(s => `<tr><td>${esc(s.id)}</td><td>${esc(s.name)}</td><td>${esc(String(s.start_time||"").slice(0,5))}</td><td>${esc(String(s.end_time||"").slice(0,5))}</td><td class="n">${s.break_minutes??""}</td><td class="n">${s.grace_min??""}</td></tr>`).join("") : '<tr><td colspan="6" class="empty">No schedules yet.</td></tr>';
  const sel = $("#emp-sched");
  sel.innerHTML = '<option value="">No schedule</option>' + slist.map(s => `<option value="${esc(s.id)}">${esc(s.id)} - ${esc(s.name)}</option>`).join("");
  const elist = emps.data || [];
  erows.innerHTML = elist.length ? elist.map(e => `<tr><td>${esc(e.id)}</td><td>${esc(e.name)}</td><td>${esc(e.department||"")}</td><td>${esc(e.schedule?.name || e.schedule_id || "-")}</td></tr>`).join("") : '<tr><td colspan="4" class="empty">No employees yet.</td></tr>';
  const meSel = $("#m-emp");
  if (meSel && elist.length) {
    const cur = meSel.value;
    meSel.innerHTML = elist.map(e => `<option value="${esc(e.id)}">${esc(e.name)}</option>`).join("");
    if (cur) meSel.value = cur;
  }
  const hlist = hols.data || [];
  hrows.innerHTML = hlist.length ? hlist.map(h => `<tr><td>${esc(h.day)}</td><td>${esc(h.name)}</td><td>${esc(h.type)}</td></tr>`).join("") : '<tr><td colspan="3" class="empty">No holidays yet.</td></tr>';
  const klist = kiosks.data || [];
  if (krows) krows.innerHTML = klist.length ? klist.map(k => `<tr><td>${esc(k.id)}</td><td>${esc(k.name)}</td><td>${k.latitude}</td><td>${k.longitude}</td><td class="n">${k.radius_m}</td></tr>`).join("") : '<tr><td colspan="5" class="empty">No kiosks yet.</td></tr>';
  const kn = $("#kiosk-note"); if (kn) kn.textContent = klist.length ? "Use this kiosk ID in the kiosk page: ?kiosk=" + klist[0].id : "Add a kiosk, then open kiosk page with ?kiosk=KIOSK_ID.";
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
if (logoutBtn) logoutBtn.onclick = async () => { await DB.signOut(); toast("Signed out."); show("today"); await refreshSetup(); };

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
  const { error } = await DB.addSchedule(row);
  if (error) { err.textContent = error.message; return; }
  schedForm.reset(); $("#sch-start").value="08:00"; $("#sch-end").value="17:00"; $("#sch-break").value=60; $("#sch-grace").value=0;
  toast("Schedule added."); await loadSetupData();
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
  const { error } = await DB.addEmployee(row);
  if (error) { err.textContent = error.message; return; }
  empForm.reset();
  toast("Employee added."); await loadSetupData();
};

const kioskForm = $("#kiosk-form");
if (kioskForm) kioskForm.onsubmit = async (e) => {
  e.preventDefault();
  const err = $("#k-err"); err.textContent = "";
  const row = {
    id: $("#k-id").value.trim(),
    name: $("#k-name").value.trim(),
    latitude: Number($("#k-lat").value),
    longitude: Number($("#k-lng").value),
    radius_m: Number($("#k-radius").value || 100),
    secret: (crypto.randomUUID ? crypto.randomUUID() : String(Date.now()) + Math.random().toString(16).slice(2)),
    active: true,
  };
  if (!row.id || !row.name) { err.textContent = "Fill kiosk ID and name."; return; }
  if (!Number.isFinite(row.latitude) || !Number.isFinite(row.longitude)) { err.textContent = "Latitude and longitude must be numbers."; return; }
  const { error } = await DB.addKiosk(row);
  if (error) { err.textContent = error.message; return; }
  kioskForm.reset(); $("#k-radius").value = 100;
  toast("Kiosk added."); await loadSetupData();
};
// ---- Settings (sync/refresh/export/import/clear local data) ----
const DATA_KEYS = ["oras_req", "oras_scans", "oras_black", "oras_manual", "oras_rev", "oras_phone_user", "oras_phone_device"];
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
  if (!DB.ready()) { err.textContent = "Supabase is not connected."; return; }
  const sess = await DB.session();
  if (!sess) { err.textContent = "Sign in first."; return; }
  setStatus("Deleting Supabase data...","warn");
  const { error, table } = await DB.clearAllData();
  if (error) {
    err.textContent = (table ? table + ": " : "") + (error.message || "Delete failed. Run 004_delete_policies.sql in Supabase.");
    setStatus("Delete failed.","bad");
    return;
  }
  DATA_KEYS.forEach((k) => localStorage.removeItem(k));
  $("#clear-dialog").close();
  setStatus("Deleted local + Supabase data. " + new Date().toLocaleString("en-PH") + ".","ok");
  toast("All data deleted.");
  await refreshData();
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
  try { sessionStorage.setItem("oras_set_tab", n); } catch (e) { /* ignore */ }
}
$("#set-nav").onclick = (e) => {
  const b = e.target.closest("button[data-s]");
  if (b) showSet(b.dataset.s);
};
let lastSetTab = "sched";
try { lastSetTab = sessionStorage.getItem("oras_set_tab") || "sched"; } catch (e) { /* ignore */ }
showSet(document.getElementById("s-" + lastSetTab) ? lastSetTab : "sched");

// ---- Start: decide between the sign-in screen and the dashboard ----
refreshSetup()
  .catch((e) => { console.error(e); })
  .finally(() => document.body.classList.remove("gate-check"));
// ---- Phase 5: real HR Today data from Supabase ----
async function loadHRToday() {
  if (!DB.ready()) return null;
  try {
    const sess = await DB.session();
    if (!sess) return null;
    const [emps, scans, devices, pins, hols, bos, reqs] = await Promise.all([
      DB.listEmployees(), DB.listTodayScans(), DB.listDevices(), DB.listPinAttempts(), DB.listHolidays(), DB.listBlackouts(), DB.listRequests(),
    ]);
    if (emps.error || scans.error) return null;
    return {
      employees: emps.data || [],
      scans: scans.data || [],
      devices: devices.data || [],
      pins: pins.data || [],
      holidays: hols.data || [],
      blackouts: bos.error ? null : bos.data || [],
      requests: reqs.error ? null : reqs.data || [],
    };
  } catch (e) { return null; }
}

const minOf = (d) => { const x = new Date(d); return x.getHours() * 60 + x.getMinutes(); };
const clockOf = (d) => { const x = new Date(d); return fmt(x.getHours() * 60 + x.getMinutes()); };

function renderTodayReal(d) {
  const dateStr = iso(new Date());
  const nowMin = new Date().getHours() * 60 + new Date().getMinutes();
  const nameOf = (id) => (d.employees.find((e) => e.id === id) || {}).name || id;
  const holiday = d.holidays.find((h) => h.day === dateStr);
  const leaves = Req.all().filter((r) => r.status === "Approved" && r.type === "Leave" && r.date === dateStr);
  const leaveIds = new Set(leaves.map((r) => r.emp));
  (d.requests || []).filter((r) => r.status === "Approved" && r.type === "leave" && String(r.date_from) <= dateStr && dateStr <= String(r.date_to || r.date_from)).forEach((r) => leaveIds.add(r.employee_id));

  $("#today-eyebrow").textContent = "Live day";
  $("#today-h").textContent = "Today, " + new Date().toLocaleDateString("en-PH", { weekday: "short", month: "short", day: "numeric" });

  const rows = d.employees.map((e) => {
    const mine = d.scans.filter((s) => s.employee_id === e.id && (s.result === "in" || s.result === "out")).sort((a, b) => String(a.scanned_at).localeCompare(String(b.scanned_at)));
    const ins = mine.filter((s) => s.result === "in"), outs = mine.filter((s) => s.result === "out");
    const firstIn = ins[0], lastOut = outs[outs.length - 1];
    const start = e.schedule?.start_time ? toMin(String(e.schedule.start_time).slice(0, 5)) : SHIFT.start;
    const end = e.schedule?.end_time ? toMin(String(e.schedule.end_time).slice(0, 5)) : SHIFT.end;
    const grace = e.schedule?.grace_min ?? SHIFT.grace;
    const onLeave = leaveIds.has(e.id);
    const late = firstIn ? Math.max(0, minOf(firstIn.scanned_at) - start - grace) : 0;
    let status = "Absent";
    if (holiday && !firstIn) status = "Holiday";
    else if (onLeave) status = "On leave";
    else if (firstIn && holiday) status = "Holiday work";
    else if (firstIn && late > 0) status = "Late";
    else if (firstIn) status = "Present";
    return { e, firstIn, lastOut, status, late, start, end };
  });

  const c = (s) => rows.filter((x) => x.status === s).length;
  $("#n-pre").textContent = c("Present") + c("Holiday work");
  $("#n-late").textContent = c("Late");
  $("#n-abs").textContent = c("Absent");
  $("#n-lv").textContent = c("On leave");

  const boLive = d.blackouts ? d.blackouts.find((b) => dateStr >= b.from_day && dateStr <= b.to_day) : null;
  const bo = boLive || Blackout.on(dateStr), bn = $("#bo");
  bn.hidden = !bo;
  bn.className = "ready bo";
  if (bo) bn.innerHTML = `<span class="chip warn">Blackout</span> Kiosk down today: ${esc(bo.reason)}. Late and Absent are not counted.`;

  // ---- flags ----
  const flags = [];
  const seen = new Set();
  const push = (f) => { if (!seen.has(f.id)) { seen.add(f.id); flags.push(f); } };
  d.scans.forEach((s) => {
    if (s.reviewed_at) return;
    const fl = Array.isArray(s.flags) ? s.flags : [];
    if (s.result === "far" || fl.includes("far")) push({ id: "S" + s.id, emp: s.employee_id, text: `Scanned ${s.distance_m ? (s.distance_m / 1000).toFixed(1) : "?"} km from the office, not recorded`, sev: "bad", scanId: s.id });
    if (fl.includes("late_sync")) push({ id: "LS" + s.id, emp: s.employee_id, text: "Synced late: entry waited on the kiosk, original time kept", sev: "warn", scanId: s.id });
    if (fl.includes("clock_drift")) push({ id: "CD" + s.id, emp: s.employee_id, text: "Kiosk clock drift on this entry", sev: "warn", scanId: s.id });
    if (fl.includes("offline_sync")) push({ id: "OS" + s.id, emp: s.employee_id, text: "Offline PIN entry synced from kiosk", sev: "warn", scanId: s.id });
    if (fl.includes("new_phone")) push({ id: "NP" + s.id, emp: s.employee_id, text: "New phone tried to scan", sev: "warn", scanId: s.id });
    if (fl.includes("field_work")) push({ id: "FW" + s.id, emp: s.employee_id, text: `Field work scan ${s.distance_m != null ? ((s.distance_m / 1000).toFixed(1) + " km") : "outside the office"}, approved for today`, sev: "warn", scanId: s.id });
  });
  d.devices.filter((x) => x.status === "pending").forEach((x) => push({ id: "D" + x.id, emp: x.employee_id, text: "New phone waiting for approval", sev: "warn", goto: "appr" }));
  d.pins.filter((p) => p.fails >= 5).forEach((p) => push({ id: "P" + p.kiosk_id + p.employee_id, emp: p.employee_id, text: `PIN locked: ${p.fails} wrong tries at ${p.kiosk_id}`, sev: "bad" }));
  // same phone used by two people today
  const byDevice = {};
  d.scans.forEach((s) => { const dev = s.device_id; if (!dev) return; (byDevice[dev] = byDevice[dev] || new Set()).add(s.employee_id); });
  Object.values(byDevice).forEach((set) => { if (set.size > 1) set.forEach((id) => push({ id: "SP" + id, emp: id, text: "Same phone used by two employees today", sev: "bad" })); });
  // missing time out after shift end
  rows.forEach((r) => { if (r.firstIn && !r.lastOut && nowMin > r.end) push({ id: "MO" + r.e.id, emp: r.e.id, text: "Missing time-out after shift end", sev: "warn" }); });

  $("#flags").innerHTML = flags.length ? flags.map((f) => `<li><div><b>${esc(nameOf(f.emp))}</b> <span class="chip ${f.sev}">${f.sev === "bad" ? "Check" : "Review"}</span></div>${f.scanId ? `<button class="btn s sm" data-rvs="${f.scanId}">Mark reviewed</button>` : f.goto ? `<button class="btn s sm" data-goto="${f.goto}">Open</button>` : `<span class="chip mut">Info</span>`}<small>${esc(f.text)}</small></li>`).join("") : '<li class="empty">No flags today.</li>';

  // ---- live scans ----
  $("#live").innerHTML = d.scans.length ? d.scans.slice(0, 6).map((s) => {
    const label = { in: "Time in", out: "Time out", far: "Too far", newphone: "New phone", expired: "Old QR" }[s.result] || s.result;
    const fl = Array.isArray(s.flags) ? s.flags : [];
    return `<li><span>${esc(nameOf(s.employee_id))}</span><span>${clockOf(s.scanned_at)}</span><small>${label} via ${s.via === "pin" ? "PIN" : "QR"}${fl.includes("late_sync") ? ", synced later" : ""}${s.distance_m != null && s.result !== "far" ? `, ${s.distance_m} m` : ""}</small></li>`;
  }).join("") : "<li><small>No live scans yet.</small></li>";

  // ---- table + filter ----
  const flaggedSet = new Set(flags.map((f) => f.emp));
  const F = ["All", "Present", "Late", "Absent", "On leave", "Flagged"];
  $("#chips").innerHTML = F.map((f) => `<button data-f="${f}" aria-pressed="${f === filter}">${f}</button>`).join("");
  const list = rows.filter((x) => filter === "All" || (filter === "Flagged" ? flaggedSet.has(x.e.id) : x.status === filter));
  $("#rows").innerHTML = list.length ? list.map(({ e, firstIn, lastOut, status }) => `<tr><td><b>${esc(e.name)}</b>${flaggedSet.has(e.id) ? '<span class="fl">Flagged</span>' : ""}</td><td class="hm">${esc(e.department || "")}</td><td>${firstIn ? clockOf(firstIn.scanned_at) : "-"}</td><td class="hm">${lastOut ? clockOf(lastOut.scanned_at) : "-"}</td><td>${stChip(status)}</td></tr>`).join("") : '<tr><td colspan="5" class="empty">No one matches.</td></tr>';
}
