// Sample data and localStorage API for the Oras prototype (no real backend yet).
const DEMO_CLEARED_KEY = "oras_demo_cleared";
const Demo = {
  cleared() { return Store.get(DEMO_CLEARED_KEY, false) === true; },
  clear() { Store.set(DEMO_CLEARED_KEY, true); },
  restore() { try { localStorage.removeItem(DEMO_CLEARED_KEY); } catch (e) {} },
};
const EMP_DEFAULT = [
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
const EMP = EMP_DEFAULT;
const ME = "E001",
  OFFICE = "Main Office",
  SHIFT = { start: 480, end: 1020, grace: 0 }; // minutes from midnight: 8:00 to 17:00
const HOL = {
  "2026-11-30": { name: "Bonifacio Day", type: "Regular" },
  "2026-12-08": { name: "Immaculate Conception", type: "Special" },
  "2026-12-25": { name: "Christmas Day", type: "Regular" },
};
const emp = (id) => EMP.find((e) => e.id === id);
const demoEmployees = () => (Demo.cleared() ? [] : EMP);
const demoHolidays = () => (Demo.cleared() ? {} : HOL);
// ---- Requests (shared by phone and HR through localStorage) ----
const SEED = [
  { id: "R1", emp: "E006", type: "Phone", detail: "New phone: Samsung A54", date: "2026-12-17", status: "Pending" },
  { id: "R2", emp: "E003", type: "Leave", detail: "Sick leave, Dec 18 to Dec 19", date: "2026-12-18", status: "Pending" },
  { id: "R3", emp: "E008", type: "OT", detail: "2 hours overtime, year-end report", date: "2026-12-10", hours: 2, status: "Approved" },
  { id: "R4", emp: "E007", type: "Correction", detail: "Forgot to scan in, was at the office", date: "2026-12-09", newIn: "08:00", newOut: "17:00", status: "Pending" },
  { id: "R5", emp: "E001", type: "OT", detail: "1.5 hours overtime, month-end closing", date: "2026-12-03", hours: 1.5, status: "Approved" },
];
const Req = {
  all() {
    let a = Store.get("oras_req", null);
    if (!a) {
      if (Demo.cleared()) return [];
      a = SEED.slice();
      Store.set("oras_req", a);
    }
    return a;
  },
  save(a) { Store.set("oras_req", a); },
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
  all() { return Store.get("oras_scans", []); },
  add(s) {
    const a = this.all();
    a.unshift(s);
    Store.set("oras_scans", a.slice(0, 30));
  },
};
// ---- Blackout marks and manual entries (HR), used when the kiosk could not record ----
const Blackout = {
  all() { return Store.get("oras_black", []); },
  add(b) {
    const a = this.all();
    b.id = "B" + (Date.now() % 1e6);
    a.unshift(b);
    Store.set("oras_black", a);
    return b;
  },
  remove(id) { Store.set("oras_black", this.all().filter((x) => x.id !== id)); },
  on(date) { return this.all().find((b) => date >= b.from && date <= b.to); },
};
const Manual = {
  all() { return Store.get("oras_manual", []); },
  add(m) {
    const a = this.all();
    m.id = "M" + (Date.now() % 1e6);
    a.unshift(m);
    Store.set("oras_manual", a);
    return m;
  },
  find(emp, date) { return this.all().find((m) => m.emp === emp && m.date === date); },
};