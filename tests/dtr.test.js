// Hand-computed DTR test (Phase 7). Run: node tests/dtr.test.js
const assert = require("node:assert");
const { computeDtrFromScans } = require("../public/shared/dtr-rules.js");

// Week: Dec 1 (Mon) to Dec 5 (Fri), 2026. Schedule 8:00-17:00, no grace.
const employee = { id: "T1", name: "Test One" };
const schedule = { start_time: "08:00:00", end_time: "17:00:00", grace_min: 0 };
const scans = [
  // Dec 1: in 8:10, out 17:30 -> late 10, UT 0
  { employee_id: "T1", scanned_at: "2026-12-01T08:10:00", result: "in" },
  { employee_id: "T1", scanned_at: "2026-12-01T17:30:00", result: "out" },
  // Dec 2: in 7:55, out 16:30 -> late 0, UT 30
  { employee_id: "T1", scanned_at: "2026-12-02T07:55:00", result: "in" },
  { employee_id: "T1", scanned_at: "2026-12-02T16:30:00", result: "out" },
  // Dec 3: no scan -> absent
  // Dec 4: approved leave -> on leave
  // Dec 5: in 8:00, out 18:00, approved OT 2h -> present, OT 2
  { employee_id: "T1", scanned_at: "2026-12-05T08:00:00", result: "in" },
  { employee_id: "T1", scanned_at: "2026-12-05T18:00:00", result: "out" },
];
const requests = [
  { employee_id: "T1", type: "leave", status: "Approved", date_from: "2026-12-04", date_to: "2026-12-04" },
  { employee_id: "T1", type: "ot", status: "Approved", date_from: "2026-12-05", date_to: "2026-12-05", hours: 2 },
];
const timeEdits = [
  // Dec 1 corrected from 8:10 to 8:00 -> late 0, old time kept
  { employee_id: "T1", day: "2026-12-01", old_in: "08:10", old_out: "17:30", new_in: "08:00", new_out: "17:30", reason: "Forgot badge", approved_by: "hr@test" },
];

const rows = computeDtrFromScans({
  employee, scans, schedule, holidays: [], requests, timeEdits,
  blackouts: [], manuals: [], from: "2026-12-01", to: "2026-12-05",
});

const by = (d) => rows.find((r) => r.date === d);

// Dec 1: corrected, late 0 (new in 8:00), old time kept
assert.equal(by("2026-12-01").late, 0, "Dec 1 late after correction");
assert.equal(by("2026-12-01").in, 480, "Dec 1 new in");
assert.equal(by("2026-12-01").old.in, 490, "Dec 1 old in kept");
assert.equal(by("2026-12-01").corrected, true, "Dec 1 corrected");

// Dec 2: late 0, UT 30
assert.equal(by("2026-12-02").late, 0, "Dec 2 late");
assert.equal(by("2026-12-02").ut, 30, "Dec 2 UT");

// Dec 3: absent
assert.equal(by("2026-12-03").status, "Absent", "Dec 3 absent");

// Dec 4: on leave
assert.equal(by("2026-12-04").status, "On leave", "Dec 4 on leave");

// Dec 5: present, OT 2h
assert.equal(by("2026-12-05").status, "Present", "Dec 5 present");
assert.equal(by("2026-12-05").ot, 2, "Dec 5 OT hours");

console.log("DTR test passed: " + rows.length + " rows checked.");

// Phase 8: blackout and manual entry
const rows2 = computeDtrFromScans({
  employee, scans, schedule, holidays: [], requests: [], timeEdits: [],
  blackouts: [{ from: "2026-12-03", to: "2026-12-03", reason: "Blackout" }],
  manuals: [{ emp: "T1", date: "2026-12-02", in: "08:00", out: "17:00", reason: "Blackout" }],
  from: "2026-12-01", to: "2026-12-05",
});
const by2 = (d) => rows2.find((r) => r.date === d);
assert.equal(by2("2026-12-03").status, "Blackout", "Blackout day is not Absent");
assert.equal(by2("2026-12-03").late, 0, "Blackout day has no Late");
assert.equal(by2("2026-12-02").in, 480, "Manual entry time used");
assert.equal(by2("2026-12-02").ut, 0, "Manual entry removes UT");
console.log("Blackout/manual test passed.");
