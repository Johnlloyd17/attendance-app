// Format and small helpers for the Oras prototype.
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