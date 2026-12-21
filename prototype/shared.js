// Shared sample data + helpers for the Oras prototype (no real backend).
const Store = {
  get(k, d) {
    try {
      const v = localStorage.getItem(k);
      return v ? JSON.parse(v) : d;
    } catch (e) {
      return d;
    }
  },
  set(k, v) {
    try {
      localStorage.setItem(k, JSON.stringify(v));
    } catch (e) {}
  },
};
const EMP = [
  { id: "E001", name: "Maria Santos", dept: "Accounting", pin: "1234" },
  { id: "E002", name: "Juan Dela Cruz", dept: "Operations", pin: "2345" },
  { id: "E003", name: "Ana Reyes", dept: "HR", pin: "3456" },
  { id: "E004", name: "Pedro Bautista", dept: "IT", pin: "4567" },
  { id: "E005", name: "Liza Mendoza", dept: "Operations", pin: "5678" },
  { id: "E006", name: "Carlo Ramos", dept: "IT", pin: "6789" },
  { id: "E007", name: "Joy Villanueva", dept: "Accounting", pin: "7890" },
  { id: "E008", name: "Mark Aquino", dept: "Operations", pin: "8901" },
  { id: "E009", name: "Nina Castillo", dept: "HR", pin: "9012" },
  { id: "E010", name: "Ramon Flores", dept: "IT", pin: "0123" },
];
const ME = "E001",
  OFFICE = "Main Office",
  SHIFT = { start: 480, end: 1020, grace: 0 }; // minutes from midnight: 8:00 to 17:00
const HOL = {
  "2026-11-30": { name: "Bonifacio Day", type: "Regular" },
  "2026-12-08": { name: "Immaculate Conception", type: "Special" },
  "2026-12-25": { name: "Christmas Day", type: "Regular" },
};
const emp = (id) => EMP.find((e) => e.id === id);
const pad = (n) => String(n).padStart(2, "0");
const iso = (d) =>
  d.getFullYear() + "-" + pad(d.getMonth() + 1) + "-" + pad(d.getDate());
const fmt = (m) => {
  if (m == null) return "-";
  const h = Math.floor(m / 60),
    mm = m % 60;
  return ((h + 11) % 12) + 1 + ":" + pad(mm) + " " + (h < 12 ? "AM" : "PM");
};
const fmtS = (d) => {
  const h = d.getHours();
  return (
    ((h + 11) % 12) +
    1 +
    ":" +
    pad(d.getMinutes()) +
    ":" +
    pad(d.getSeconds()) +
    " " +
    (h < 12 ? "AM" : "PM")
  );
};
const toMin = (s) => {
  const [h, m] = s.split(":").map(Number);
  return h * 60 + m;
};
const dayName = (s) =>
  new Date(s + "T00:00").toLocaleDateString("en-PH", {
    weekday: "short",
    month: "short",
    day: "numeric",
  });
const esc = (s) =>
  String(s).replace(
    /[&<>"']/g,
    (c) =>
      ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[
        c
      ],
  );
function rng(seed) {
  let a = 0;
  for (const c of String(seed)) a = (a * 31 + c.charCodeAt(0)) >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
// ---- QR-like pattern (SAMPLE ONLY: the real app signs a short-lived token) ----
function qrSvg(seed, n = 25) {
  const r = rng(seed);
  let s = "";
  const fin = (x, y) =>
    (x < 8 && y < 8) || (x >= n - 8 && y < 8) || (x < 8 && y >= n - 8);
  const finder = (x, y) => {
    const f = (a, b) => {
      const dx = Math.min(a, 6 - a),
        dy = Math.min(b, 6 - b),
        m = Math.min(dx, dy);
      return m === 0 || m >= 2;
    };
    return f(x, y);
  };
  for (let y = 0; y < n; y++)
    for (let x = 0; x < n; x++) {
      let on;
      if (fin(x, y)) {
        const lx = x >= n - 8 ? x - (n - 7) : x,
          ly = y >= n - 8 ? y - (n - 7) : y;
        on = lx >= 0 && lx < 7 && ly >= 0 && ly < 7 && finder(lx, ly);
      } else on = r() > 0.52;
      if (on)
        s += `<rect x="${x + 2}" y="${y + 2}" width="1.02" height="1.02"/>`;
    }
  return `<svg class="qr" viewBox="0 0 ${n + 4} ${n + 4}" role="img" aria-label="Sample QR code" shape-rendering="crispEdges"><rect width="${n + 4}" height="${n + 4}" fill="#fff"/><g fill="#000">${s}</g></svg>`;
}
// ---- Requests (shared by phone and HR through localStorage) ----
const SEED = [
  {
    id: "R1",
    emp: "E006",
    type: "Phone",
    detail: "New phone: Samsung A54",
    date: "2026-12-17",
    status: "Pending",
  },
  {
    id: "R2",
    emp: "E003",
    type: "Leave",
    detail: "Sick leave, Dec 18 to Dec 19",
    date: "2026-12-18",
    status: "Pending",
  },
  {
    id: "R3",
    emp: "E008",
    type: "OT",
    detail: "2 hours overtime, year-end report",
    date: "2026-12-10",
    hours: 2,
    status: "Approved",
  },
  {
    id: "R4",
    emp: "E007",
    type: "Correction",
    detail: "Forgot to scan in, was at the office",
    date: "2026-12-09",
    newIn: "08:00",
    newOut: "17:00",
    status: "Pending",
  },
  {
    id: "R5",
    emp: "E001",
    type: "OT",
    detail: "1.5 hours overtime, month-end closing",
    date: "2026-12-03",
    hours: 1.5,
    status: "Approved",
  },
];
const Req = {
  all() {
    let a = Store.get("oras_req", null);
    if (!a) {
      a = SEED;
      Store.set("oras_req", a);
    }
    return a;
  },
  save(a) {
    Store.set("oras_req", a);
  },
  add(r) {
    const a = this.all();
    r.id = "R" + (Date.now() % 100000);
    r.status = "Pending";
    a.unshift(r);
    this.save(a);
    return r;
  },
  set(id, st) {
    const a = this.all();
    const r = a.find((x) => x.id === id);
    if (r) r.status = st;
    this.save(a);
  },
};
const Scans = {
  all() {
    return Store.get("oras_scans", []);
  },
  add(s) {
    const a = this.all();
    a.unshift(s);
    Store.set("oras_scans", a.slice(0, 30));
  },
};
// ---- Blackout marks and manual entries (HR), used when the kiosk could not record ----
const Blackout = {
  all() {
    return Store.get("oras_black", []);
  },
  add(b) {
    const a = this.all();
    b.id = "B" + (Date.now() % 1e6);
    a.unshift(b);
    Store.set("oras_black", a);
    return b;
  },
  remove(id) {
    Store.set(
      "oras_black",
      this.all().filter((x) => x.id !== id),
    );
  },
  on(date) {
    return this.all().find((b) => date >= b.from && date <= b.to);
  },
};
const Manual = {
  all() {
    return Store.get("oras_manual", []);
  },
  add(m) {
    const a = this.all();
    m.id = "M" + (Date.now() % 1e6);
    a.unshift(m);
    Store.set("oras_manual", a);
    return m;
  },
  find(emp, date) {
    return this.all().find((m) => m.emp === emp && m.date === date);
  },
};
// ---- DTR calculation (rules documented in PLAN.md) ----
function baseLog(id, date) {
  const d = new Date(date + "T00:00"),
    w = d.getDay();
  if (w === 0 || w === 6) return { off: true };
  const r = rng(id + date),
    h = HOL[date];
  if (h) {
    return id === "E002" || id === "E005"
      ? { date, in: 478, out: 1030, holiday: h }
      : { date, holiday: h };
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
      date,
      in: b.in,
      out: b.out,
      absent: b.absent,
      leave: b.leave,
      holiday: b.holiday,
    };
    const bo = Blackout.on(date),
      mn = Manual.find(id, date);
    if (bo && !b.holiday && !b.leave && !mn) {
      row.in = null;
      row.out = null;
      row.absent = false;
      row.blackout = bo;
    }
    if (mn) {
      row.in = toMin(mn.in);
      row.out = toMin(mn.out);
      row.absent = false;
      row.leave = false;
      row.manual = mn;
      if (bo) row.blackout = bo;
    }
    const c = reqs.find((r) => r.type === "Correction" && r.date === date);
    if (c) {
      row.old = { in: row.in, out: row.out };
      row.in = toMin(c.newIn);
      row.out = toMin(c.newOut);
      row.corrected = true;
      row.absent = false;
      row.leave = false;
    }
    const ot = reqs.find((r) => r.type === "OT" && r.date === date);
    row.ot = ot ? ot.hours : 0;
    const present = row.in != null && row.out != null;
    row.late =
      present && !row.holiday
        ? Math.max(0, row.in - SHIFT.start - SHIFT.grace)
        : 0;
    row.ut = present && !row.holiday ? Math.max(0, SHIFT.end - row.out) : 0;
    row.status =
      row.holiday && !present
        ? "Holiday"
        : row.holiday && present
          ? "Holiday work"
          : row.blackout && !present
            ? "Blackout"
            : row.absent
              ? "Absent"
              : row.leave
                ? "On leave"
                : row.late > 0
                  ? "Late"
                  : "Present";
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
  `<span class="chip ${{ Present: "ok", Late: "warn", Absent: "bad", "On leave": "mut", Holiday: "mut", Blackout: "mut", "Holiday work": "ok" }[s] || "mut"}">${s}</span>`;
function toast(t) {
  let e = document.getElementById("toast");
  if (!e) {
    e = document.createElement("div");
    e.id = "toast";
    e.className = "toast";
    e.setAttribute("role", "status");
    document.body.appendChild(e);
  }
  e.textContent = t;
  e.hidden = false;
  clearTimeout(e._t);
  e._t = setTimeout(() => (e.hidden = true), 3500);
}
