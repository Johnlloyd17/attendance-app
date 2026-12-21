(function () {
  var $ = function (s, r) { return (r || document).querySelector(s); };
  var $$ = function (s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); };

  /* ---------- Flows: one at a time, with deep links ---------- */
  function showFlow(id) {
    $$(".flow").forEach(function (f) { f.hidden = f.id !== id; });
    $$("#flowtabs button").forEach(function (b) { b.setAttribute("aria-pressed", b.dataset.f === id ? "true" : "false"); });
  }
  $("#flowtabs").addEventListener("click", function (e) {
    var b = e.target.closest("button[data-f]");
    if (b) showFlow(b.dataset.f);
  });
  function goHash() {
    var h = decodeURIComponent(location.hash.slice(1));
    if (!h) return;
    var el = document.getElementById(h);
    if (!el) return;
    var fl = el.classList.contains("flow") ? el : el.closest(".flow");
    if (fl) showFlow(fl.id);
    var target = el.classList.contains("flow") ? $("#flowtabs") : el;
    requestAnimationFrame(function () {
      target.scrollIntoView({ block: "start" });
      if (target.tagName === "LI") { target.classList.remove("hit"); void target.offsetWidth; target.classList.add("hit"); }
    });
  }
  window.addEventListener("hashchange", goHash);
  goHash();

  /* ---------- Rules: search and filter ---------- */
  var cat = "all";
  function filterRules() {
    var q = $("#rsearch").value.trim().toLowerCase(), n = 0;
    $$(".rule").forEach(function (r) {
      var ok = (cat === "all" || r.dataset.c === cat) && (!q || r.textContent.toLowerCase().indexOf(q) > -1);
      r.hidden = !ok;
      if (ok) n++;
    });
    $("#rcount").textContent = n + (n === 1 ? " rule" : " rules");
    $("#rempty").hidden = n > 0;
  }
  $("#rchips").addEventListener("click", function (e) {
    var b = e.target.closest("button[data-c]");
    if (!b) return;
    cat = b.dataset.c;
    $$("#rchips button").forEach(function (x) { x.setAttribute("aria-pressed", x === b ? "true" : "false"); });
    filterRules();
  });
  $("#rsearch").addEventListener("input", filterRules);

  /* ---------- DTR calculator (version 1 defaults) ---------- */
  function mins(v) { if (!v) return null; var p = v.split(":"); return (+p[0]) * 60 + (+p[1]); }
  function calc() {
    var st = mins($("#c-start").value), en = mins($("#c-end").value), gr = Math.max(0, +$("#c-grace").value || 0),
      tin = mins($("#c-in").value), tout = mins($("#c-out").value), ot = Math.max(0, +$("#c-ot").value || 0);
    var s = $("#o-status");
    s.innerHTML = "";
    function chip(t, c) { var i = document.createElement("span"); i.className = "chip " + c; i.textContent = t; s.appendChild(i); }
    if (st === null || en === null || tin === null || tout === null) {
      $("#o-late").textContent = $("#o-ut").textContent = "0"; $("#o-ot").textContent = "0";
      chip("Fill in all the times", "mut"); return;
    }
    if (tout <= tin) {
      $("#o-late").textContent = $("#o-ut").textContent = "0"; $("#o-ot").textContent = "0";
      chip("Time out must be after time in", "bad"); return;
    }
    var late = Math.max(0, tin - st); if (late <= gr) late = 0;
    var ut = Math.max(0, en - tout);
    $("#o-late").textContent = late; $("#o-ut").textContent = ut; $("#o-ot").textContent = ot;
    chip(late > 0 ? "Late " + late + " min" : "On time", late > 0 ? "warn" : "ok");
    if (ut > 0) chip("Undertime " + ut + " min", "warn");
    if (ot > 0) chip("OT " + ot + " h approved", "ok");
  }
  $$("#calc input").forEach(function (i) { i.addEventListener("input", calc); });
  calc();

  /* ---------- Roadmap: expand and progress ---------- */
  var phases = $$(".ph");
  var done = phases.filter(function (p) { return p.hasAttribute("data-done"); }).length;
  $("#prog-n").textContent = done + " of " + phases.length;
  requestAnimationFrame(function () { $("#prog-bar").style.width = Math.round(done / phases.length * 100) + "%"; });
  function setOpen(p, open) {
    $(".ph-h", p).setAttribute("aria-expanded", open ? "true" : "false");
    $(".ph-b", p).hidden = !open;
  }
  $("#tl").addEventListener("click", function (e) {
    var h = e.target.closest(".ph-h");
    if (!h) return;
    var p = h.parentElement;
    setOpen(p, h.getAttribute("aria-expanded") !== "true");
  });
  $("#expall").addEventListener("click", function () {
    var on = this.getAttribute("aria-pressed") !== "true";
    this.setAttribute("aria-pressed", on ? "true" : "false");
    this.textContent = on ? "Hide all checks" : "Show all checks";
    phases.forEach(function (p) { setOpen(p, on); });
  });

  /* ---------- Kiosk checklist: remembered in this browser only ---------- */
  var KEY = "oras_plan_kiosk", saved = {};
  try { saved = JSON.parse(localStorage.getItem(KEY) || "{}") || {}; } catch (e) { saved = {}; }
  $$("#kcheck input").forEach(function (i) {
    i.checked = !!saved[i.dataset.k];
    i.addEventListener("change", function () {
      saved[i.dataset.k] = i.checked;
      try { localStorage.setItem(KEY, JSON.stringify(saved)); } catch (e) { /* ignore */ }
    });
  });

  /* ---------- Side menu follows the scroll ---------- */
  var links = $$("#pnav a"), secs = links.map(function (a) { return document.getElementById(a.getAttribute("href").slice(1)); });
  function mark(id) {
    links.forEach(function (a) {
      if (a.getAttribute("href") === "#" + id) a.setAttribute("aria-current", "true"); else a.removeAttribute("aria-current");
    });
  }
  if ("IntersectionObserver" in window) {
    var io = new IntersectionObserver(function (en) {
      en.forEach(function (x) { if (x.isIntersecting) mark(x.target.id); });
    }, { rootMargin: "-20% 0px -70% 0px" });
    secs.forEach(function (s) { if (s) io.observe(s); });
  }
})();
