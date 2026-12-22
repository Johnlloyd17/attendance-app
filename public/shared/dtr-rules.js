// ---- DTR calculation (rules documented in PLAN.md) ----
function baseLog(id, date) {
  const d = new Date(date + "T00:00"),
    w = d.getDay();
  if (w === 0 || w === 6) return { off: true };
  const r = rng(id + date),
    hol = (typeof demoHolidays === "function") ? demoHolidays() : HOL;
  const h = hol[date];
  if (h) {
    return id === "E002" || id === "E005"
      ? { date, in: 478, out: 1030, holiday: h }
      : { date, holiday: h };
  }
  if (typeof Demo !== "undefined" && Demo.cleared && Demo.cleared()) {
    return { off: true };
  }
  const x = r();
  if (x < 0.04) return { date, absent: true };
  if (x < 0.08) return { date, leave: true };
  return {
    date,
    in: SHIFT.start + Math.round(r() * 45 - 12),
    out: SHIFT.end + Math.round(r() * 50 - 18),
  };
}
function dtr(id, from, to) {
  const reqs = Req.all().filter((r) => r.emp === id && r.status === "Approved");
  const rows = [];
  for (
    let d = new Date(from + "T00:00");
    iso(d) <= to;
    d.setDate(d.getDate() + 1)
  ) {
    const date = iso(d);
    const b = baseLog(id, date);
    if (b.off) continue;
    const row = {
      date, in: b.in, out: b.out, absent: b.absent, leave: b.leave, holiday: b.holiday,
    };
    const bo = Blackout.on(date),
      mn = Manual.find(id, date);
    if (bo && !b.holiday && !b.leave && !mn) {
      row.in = null; row.out = null; row.absent = false; row.blackout = bo;
    }
    if (mn) {
      row.in = toMin(mn.in); row.out = toMin(mn.out);
      row.absent = false; row.leave = false; row.manual = mn;
      if (bo) row.blackout = bo;
    }
    const c = reqs.find((r) => r.type === "Correction" && r.date === date);
    if (c) {
      row.old = { in: row.in, out: row.out };
      row.in = toMin(c.newIn); row.out = toMin(c.newOut);
      row.corrected = true; row.absent = false; row.leave = false;
    }
    // Approved corrections from Supabase time_edit (old time kept, new time used).
    const edits = (typeof window !== "undefined" && window.ORAS_TIME_EDITS) || [];
    const te = edits.find((x) => x.employee_id === id && String(x.day) === date);
    if (te) {
      row.old = row.old || { in: row.in, out: row.out };
      if (te.new_in) row.in = toMin(String(te.new_in));
      if (te.new_out) row.out = toMin(String(te.new_out));
      row.corrected = true;
      row.absent = false;
      row.leave = false;
      row.edit = te;
    }
    const ot = reqs.find((r) => r.type === "OT" && r.date === date);
    row.ot = ot ? ot.hours : 0;
    const present = row.in != null && row.out != null;
    row.late = present && !row.holiday ? Math.max(0, row.in - SHIFT.start - SHIFT.grace) : 0;
    row.ut = present && !row.holiday ? Math.max(0, SHIFT.end - row.out) : 0;
    row.status =
      row.holiday && !present ? "Holiday"
      : row.holiday && present ? "Holiday work"
      : row.blackout && !present ? "Blackout"
      : row.absent ? "Absent"
      : row.leave ? "On leave"
      : row.late > 0 ? "Late" : "Present";
    rows.push(row);
  }
  return rows;
}
function totals(rows) {
  return {
    present: rows.filter((r) => r.in != null).length,
    late: rows.reduce((a, r) => a + r.late, 0),
    ut: rows.reduce((a, r) => a + r.ut, 0),
    ot: rows.reduce((a, r) => a + r.ot, 0),
    hol: rows.filter((r) => r.status === "Holiday").length,
    holwork: rows.filter((r) => r.status === "Holiday work").length,
    abs: rows.filter((r) => r.status === "Absent").length,
    leave: rows.filter((r) => r.status === "On leave").length,
    bo: rows.filter((r) => r.status === "Blackout").length,
  };
}
const stChip = (s) =>
  `<span class="chip ${{ Present: "ok", Late: "warn", Absent: "bad", "On leave": "mut", Holiday: "mut", Blackout: "mut", "Holiday work": "ok" }[s] || "mut"}">${s}</span>`;// Compute a DTR from real records (Phase 7). Pure: all inputs are passed in.
// opts = {
//   employee: {id, name, schedule_id},
//   scans: [{employee_id, scanned_at, result}],   // result is 'in' or 'out'
//   schedule: {start_time:"08:00:00", end_time:"17:00:00", grace_min:0},
//   holidays: [{day, name, type}],
//   requests: [{type:'leave'|'ot', status:'Approved', date_from, date_to, hours}],
//   timeEdits: [{employee_id, day, old_in, old_out, new_in, new_out, reason, approved_by}],
//   blackouts: [{from, to, reason}],
//   manuals: [{emp, date, in:"08:00", out:"17:00", reason}],
//   from: "YYYY-MM-DD", to: "YYYY-MM-DD",
// }
function computeDtrFromScans(opts) {
  const o = opts || {};
  const schedule = o.schedule || {};
  const _min = (s) => { const [h, m] = String(s).split(":").map(Number); return h * 60 + m; };
  const isoDay = (d) => d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0") + "-" + String(d.getDate()).padStart(2, "0");
  const startMin = o.startMin != null ? o.startMin : (schedule.start_time ? _min(String(schedule.start_time).slice(0, 5)) : 480);
  const endMin = o.endMin != null ? o.endMin : (schedule.end_time ? _min(String(schedule.end_time).slice(0, 5)) : 1020);
  const grace = schedule.grace_min != null ? Number(schedule.grace_min) : 0;
  const empId = o.employee?.id;
  const scans = (o.scans || []).filter((s) => s.employee_id === empId && (s.result === "in" || s.result === "out"));
  const holidays = o.holidays || [];
  const requests = (o.requests || []).filter((r) => r.employee_id === empId || r.employee_id == null);
  const edits = (o.timeEdits || []).filter((x) => x.employee_id === empId);
  const blackouts = o.blackouts || [];
  const manuals = (o.manuals || []).filter((m) => m.emp === empId);
  const covered = (r, date) => r.status === "Approved" && String(r.date_from) <= date && date <= String(r.date_to || r.date_from);

  const rows = [];
  for (let d = new Date(o.from + "T00:00"); isoDay(d) <= o.to; d.setDate(d.getDate() + 1)) {
    const date = isoDay(d);
    const dayScans = scans.filter((s) => String(s.scanned_at).slice(0, 10) === date).sort((a, b) => String(a.scanned_at).localeCompare(String(b.scanned_at)));
    const w = d.getDay();
    if ((w === 0 || w === 6) && !dayScans.length) continue;

    const holiday = holidays.find((h) => String(h.day) === date);
    const leave = requests.find((r) => r.type === "leave" && covered(r, date));
    const otReq = requests.find((r) => r.type === "ot" && covered(r, date));
    const edit = edits.find((x) => String(x.day) === date);
    const bo = blackouts.find((b) => date >= b.from && date <= b.to);
    const manual = manuals.find((m) => String(m.date) === date);

    const ins = dayScans.filter((s) => s.result === "in");
    const outs = dayScans.filter((s) => s.result === "out");
    let inMin = ins.length ? (() => { const x = new Date(ins[0].scanned_at); return x.getHours() * 60 + x.getMinutes(); })() : null;
    let outMin = outs.length ? (() => { const x = new Date(outs[outs.length - 1].scanned_at); return x.getHours() * 60 + x.getMinutes(); })() : null;
    let old = null;

    if (manual) { inMin = _min(manual.in); outMin = _min(manual.out); }
    if (edit) {
      old = { in: inMin, out: outMin };
      if (edit.new_in) inMin = _min(String(edit.new_in));
      if (edit.new_out) outMin = _min(String(edit.new_out));
    }

    const present = inMin != null && outMin != null;
    const late = present && !holiday ? Math.max(0, inMin - startMin - grace) : 0;
    const ut = present && !holiday ? Math.max(0, endMin - outMin) : 0;
    const ot = otReq ? Number(otReq.hours || 0) : 0;
    const missingOut = inMin != null && outMin == null;

    let status;
    if (holiday && !present) status = "Holiday";
    else if (holiday && present) status = "Holiday work";
    else if (leave && !present) status = "On leave";
    else if (bo && !present) status = "Blackout";
    else if (present) status = late > 0 ? "Late" : "Present";
    else status = "Absent";

    rows.push({ date, in: inMin, out: outMin, old, corrected: !!edit, edit, holiday, leave: !!leave, blackout: bo || null, manual: manual || null, ot, late, ut, status, missingOut });
  }
  return rows;
}

if (typeof module !== "undefined" && module.exports) {
  module.exports = { computeDtrFromScans };
}
