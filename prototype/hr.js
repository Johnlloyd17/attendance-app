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
function renderAppr() {
  const a = Req.all()
    .slice()
    .sort(
      (x, y) =>
        (x.status === "Pending" ? 0 : 1) - (y.status === "Pending" ? 0 : 1),
    );
  $("#badge").textContent = a.filter((r) => r.status === "Pending").length;
  $("#badge").hidden = !a.some((r) => r.status === "Pending");
  $("#appr").innerHTML =
    a
      .map(
        (r) =>
          `<li><span class="chip mut">${r.type === "Phone" ? "New phone" : r.type}</span><div><b>${esc(emp(r.emp)?.name || r.emp)}</b><small>${esc(r.detail)}</small></div>${r.status === "Pending" ? `<div class="btns"><button class="btn s sm" data-rej="${r.id}">Reject</button><button class="btn p sm" data-ok="${r.id}">Approve</button></div>` : `<span class="chip ${r.status === "Approved" ? "ok" : "bad"}">${r.status}</span>`}</li>`,
      )
      .join("") || '<li class="empty">Nothing to approve.</li>';
}
const short = (t) => (t.length > 24 ? t.slice(0, 23) + "…" : t);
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
  $("#sum").innerHTML = EMP.map((e) => {
    const x = totals(dtr(e.id, f, t));
    return `<tr data-w="${e.id}" class="${e.id === who ? "sel" : ""}"><td><b>${esc(e.name)}</b></td><td class="n">${x.present}</td><td class="n">${x.late}</td><td class="n">${x.ut}</td><td class="n">${x.ot}</td><td class="n">${x.abs}</td><td class="n hm">${x.leave}</td><td class="n hm">${x.hol}</td><td class="n hm">${x.holwork}</td><td class="n hm">${x.bo}</td></tr>`;
  }).join("");
  $("#who").innerHTML = EMP.map(
    (e) =>
      `<option value="${e.id}" ${e.id === who ? "selected" : ""}>${esc(e.name)}</option>`,
  ).join("");
  $("#dh").textContent = "Daily record: " + emp(who).name;
  $("#day").innerHTML = dtr(who, f, t)
    .map(
      (r) =>
        `<tr><td>${dayName(r.date)}${r.holiday ? ` <span class="chip mut">${r.holiday.name}</span>` : ""}</td><td>${r.old ? `<s>${fmt(r.old.in)}</s> ` : ""}${fmt(r.in)}</td><td>${r.old ? `<s>${fmt(r.old.out)}</s> ` : ""}${fmt(r.out)}</td><td class="n">${r.late || "-"}</td><td class="n">${r.ut || "-"}</td><td class="n">${r.ot || "-"}</td><td>${stChip(r.status)}${r.corrected ? ' <span class="chip mut">Corrected</span>' : ""}${r.manual ? ` <span class="chip mut" title="Entered by HR: ${esc(r.manual.reason)}">Entered by HR (${esc(short(r.manual.reason))})</span>` : ""}</td></tr>`,
    )
    .join("");
}
function exportCsv() {
  const [f, t] = per();
  const q = (v) => `"${String(v).replace(/"/g, '""')}"`;
  const lines = [
    [
      "Employee ID",
      "Employee",
      "Department",
      "Date",
      "Status",
      "Time in",
      "Time out",
      "Old time in",
      "Old time out",
      "Late (min)",
      "Undertime (min)",
      "OT (hours)",
      "Holiday",
      "Note",
    ]
      .map(q)
      .join(","),
  ];
  EMP.forEach((e) =>
    dtr(e.id, f, t).forEach((r) =>
      lines.push(
        [
          e.id,
          e.name,
          e.dept,
          r.date,
          r.status,
          r.in != null ? fmt(r.in) : "",
          r.out != null ? fmt(r.out) : "",
          r.old ? fmt(r.old.in) : "",
          r.old ? fmt(r.old.out) : "",
          r.late,
          r.ut,
          r.ot,
          r.holiday ? r.holiday.name : "",
          r.manual
            ? "Entered by HR: " + r.manual.reason
            : r.blackout
              ? "Blackout: " + r.blackout.reason
              : "",
        ]
          .map(q)
          .join(","),
      ),
    ),
  );
  const b = new Blob(["\ufeff" + lines.join("\r\n")], {
      type: "text/csv;charset=utf-8",
    }),
    a = document.createElement("a");
  a.href = URL.createObjectURL(b);
  a.download = `DTR_${f}_to_${t}.csv`;
  a.click();
  URL.revokeObjectURL(a.href);
  toast("DTR exported. Open the CSV in Excel.");
}
function show(v) {
  ["today", "appr", "dtr", "black"].forEach(
    (n) => ($("#v-" + n).hidden = n !== v),
  );
  document
    .querySelectorAll("#menu>button")
    .forEach((b) =>
      b.dataset.v === v
        ? b.setAttribute("aria-current", "page")
        : b.removeAttribute("aria-current"),
    );
  if (v === "today") renderToday();
  if (v === "appr") renderAppr();
  if (v === "dtr") renderDtr();
  if (v === "black") renderBlack();
}
$("#menu").onclick = (e) => {
  const b = e.target.closest("button");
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
$("#appr").onclick = (e) => {
  const b = e.target.closest("button");
  if (!b) return;
  if (b.dataset.ok) {
    Req.set(b.dataset.ok, "Approved");
    toast("Approved.");
  }
  if (b.dataset.rej) {
    Req.set(b.dataset.rej, "Rejected");
    toast("Rejected.");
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
$("#xl").onclick = exportCsv;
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
