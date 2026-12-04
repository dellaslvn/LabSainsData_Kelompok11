/* Kit: fungsi bantu bersama untuk ketiga produk Kelompok 11.
   - Penyimpanan lokal (localStorage), format angka, rupiah, dan tanggal
   - Pembaca dan penulis CSV (pemisah koma atau titik koma)
   - Statistik dasar: rata-rata, simpangan baku, kuantil, rata-rata bergerak,
     regresi linear berganda (OLS), dan pemulusan eksponensial Holt
   - Grafik SVG sederhana (garis dan batang) tanpa pustaka luar
   - Navigasi empat analitik (Data, Deskriptif, Diagnostik, Prediktif, Preskriptif)
   - Validasi isian, tautan WhatsApp, serta Meta Pixel dan GA4 bila ID diisi di config.js
*/
(function () {
  const cfg = () => window.CONFIG || {};

  const Kit = {
    /* ---------- Penyimpanan ---------- */
    store(key) {
      return {
        get(fallback) { try { const r = localStorage.getItem(key); return r ? JSON.parse(r) : fallback; } catch (e) { return fallback; } },
        set(v) { try { localStorage.setItem(key, JSON.stringify(v)); return true; } catch (e) { Kit.toast("Penyimpanan browser penuh atau diblokir"); return false; } },
        clear() { try { localStorage.removeItem(key); } catch (e) {} }
      };
    },
    uid() { return Date.now().toString(36) + Math.random().toString(36).slice(2, 7); },

    /* ---------- Format ---------- */
    rp(n) { return "Rp" + Math.round(Number(n) || 0).toLocaleString("id-ID"); },
    num(n, d) { return (Number(n) || 0).toLocaleString("id-ID", { maximumFractionDigits: d == null ? 0 : d, minimumFractionDigits: d == null ? 0 : Math.min(d, 1) }); },
    pct(x, d) { if (x == null || !isFinite(x)) return "-"; return (x * 100).toLocaleString("id-ID", { maximumFractionDigits: d == null ? 1 : d }) + "%"; },
    signPct(x) { if (x == null || !isFinite(x)) return "-"; return (x > 0 ? "+" : "") + Kit.pct(x); },
    parseDate(s) {
      if (s instanceof Date) return s;
      s = String(s || "").trim();
      let m = s.match(/^(\d{4})-(\d{1,2})-(\d{1,2})/);
      if (m) return new Date(+m[1], +m[2] - 1, +m[3]);
      m = s.match(/^(\d{1,2})[\/\-.](\d{1,2})[\/\-.](\d{4})/);
      if (m) return new Date(+m[3], +m[2] - 1, +m[1]);
      return null;
    },
    iso(d) { const p = (x) => String(x).padStart(2, "0"); return d.getFullYear() + "-" + p(d.getMonth() + 1) + "-" + p(d.getDate()); },
    addDays(d, n) { const x = new Date(d); x.setDate(x.getDate() + n); return x; },
    date(d, opts) { const dt = Kit.parseDate(d); if (!dt) return "-"; return dt.toLocaleDateString("id-ID", opts || { day: "numeric", month: "short", year: "numeric" }); },
    DAYS: ["Minggu", "Senin", "Selasa", "Rabu", "Kamis", "Jumat", "Sabtu"],
    MONTHS: ["Jan", "Feb", "Mar", "Apr", "Mei", "Jun", "Jul", "Agu", "Sep", "Okt", "Nov", "Des"],
    esc(s) { return String(s == null ? "" : s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c])); },

    /* ---------- DOM ---------- */
    $(sel, root) { return (root || document).querySelector(sel); },
    $$(sel, root) { return Array.from((root || document).querySelectorAll(sel)); },
    toast(msg, ms) {
      const old = document.querySelector(".toast"); if (old) old.remove();
      const el = document.createElement("div"); el.className = "toast"; el.setAttribute("role", "status"); el.textContent = msg;
      document.body.appendChild(el); setTimeout(() => el.remove(), ms || 2800);
    },
    download(filename, content, type) {
      const blob = new Blob([content], { type: type || "text/csv;charset=utf-8" });
      const a = document.createElement("a"); a.href = URL.createObjectURL(blob); a.download = filename;
      document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 1000);
    },
    modal(html, onMount) {
      const back = document.createElement("div"); back.className = "modal-backdrop";
      back.innerHTML = '<div class="modal" role="dialog" aria-modal="true">' + html + "</div>";
      const close = () => back.remove();
      back.addEventListener("click", (e) => { if (e.target === back || e.target.closest("[data-close]")) close(); });
      document.body.appendChild(back);
      if (onMount) onMount(back.querySelector(".modal"), close);
      return close;
    },
    readFile(file) { return new Promise((res, rej) => { const r = new FileReader(); r.onload = () => res(String(r.result)); r.onerror = rej; r.readAsText(file); }); },

    /* ---------- CSV ---------- */
    parseCSV(text) {
      text = String(text || "").replace(/^﻿/, "");
      const first = text.split(/\r?\n/)[0] || "";
      const sep = (first.split(";").length > first.split(",").length) ? ";" : (first.includes("\t") ? "\t" : ",");
      const rows = []; let row = [], cell = "", q = false;
      for (let i = 0; i < text.length; i++) {
        const c = text[i];
        if (q) {
          if (c === '"') { if (text[i + 1] === '"') { cell += '"'; i++; } else q = false; }
          else cell += c;
        } else if (c === '"') q = true;
        else if (c === sep) { row.push(cell); cell = ""; }
        else if (c === "\n" || c === "\r") {
          if (c === "\r" && text[i + 1] === "\n") i++;
          row.push(cell); cell = ""; if (row.some((x) => x.trim() !== "")) rows.push(row); row = [];
        } else cell += c;
      }
      row.push(cell); if (row.some((x) => x.trim() !== "")) rows.push(row);
      if (!rows.length) return { header: [], rows: [] };
      const header = rows[0].map((h) => h.trim().toLowerCase());
      return { header, rows: rows.slice(1).map((r) => { const o = {}; header.forEach((h, i) => { o[h] = (r[i] || "").trim(); }); return o; }) };
    },
    toCSV(header, rows) {
      const q = (v) => { v = v == null ? "" : String(v); return /[",\n;]/.test(v) ? '"' + v.replace(/"/g, '""') + '"' : v; };
      return [header.join(",")].concat(rows.map((r) => header.map((h) => q(r[h])).join(","))).join("\n");
    },
    /* Angka gaya Indonesia: "12.500" atau "12.500,50" atau "12500" */
    toNum(v) {
      if (typeof v === "number") return v;
      let s = String(v == null ? "" : v).replace(/[^\d,.\-]/g, "");
      if (!s) return NaN;
      if (s.includes(",") && s.includes(".")) s = s.replace(/\./g, "").replace(",", ".");
      else if (s.includes(",")) s = /,\d{1,2}$/.test(s) ? s.replace(",", ".") : s.replace(/,/g, "");
      else if (/^\-?\d{1,3}(\.\d{3})+$/.test(s)) s = s.replace(/\./g, "");
      return parseFloat(s);
    },

    /* ---------- Statistik ---------- */
    sum(a) { return a.reduce((s, x) => s + x, 0); },
    mean(a) { return a.length ? Kit.sum(a) / a.length : NaN; },
    sd(a) { if (a.length < 2) return 0; const m = Kit.mean(a); return Math.sqrt(Kit.sum(a.map((x) => (x - m) ** 2)) / (a.length - 1)); },
    quantile(a, p) {
      if (!a.length) return NaN; const s = a.slice().sort((x, y) => x - y);
      const i = (s.length - 1) * p, lo = Math.floor(i), hi = Math.ceil(i);
      return s[lo] + (s[hi] - s[lo]) * (i - lo);
    },
    median(a) { return Kit.quantile(a, 0.5); },
    movingAvg(a, w) { return a.map((_, i) => i + 1 < w ? null : Kit.mean(a.slice(i + 1 - w, i + 1))); },
    groupBy(arr, fn) { const m = new Map(); arr.forEach((x) => { const k = fn(x); if (!m.has(k)) m.set(k, []); m.get(k).push(x); }); return m; },
    mae(e) { return Kit.mean(e.map(Math.abs)); },
    mape(actual, pred) { const v = actual.map((a, i) => a ? Math.abs((a - pred[i]) / a) : null).filter((x) => x != null); return Kit.mean(v); },

    /* Regresi linear berganda dengan persamaan normal dan sedikit ridge agar stabil.
       X: array baris fitur (tanpa konstanta), y: target. Mengembalikan fungsi prediksi. */
    ols(X, y, ridge) {
      const n = X.length, k = X[0].length + 1, lam = ridge == null ? 1e-6 : ridge;
      const A = Array.from({ length: k }, () => new Array(k).fill(0)), b = new Array(k).fill(0);
      for (let r = 0; r < n; r++) {
        const x = [1].concat(X[r]);
        for (let i = 0; i < k; i++) { b[i] += x[i] * y[r]; for (let j = 0; j < k; j++) A[i][j] += x[i] * x[j]; }
      }
      for (let i = 1; i < k; i++) A[i][i] += lam;
      const beta = Kit.solve(A, b);
      return { beta, predict: (x) => beta[0] + x.reduce((s, v, i) => s + v * beta[i + 1], 0) };
    },
    solve(A, b) {
      const n = b.length, M = A.map((r, i) => r.concat([b[i]]));
      for (let c = 0; c < n; c++) {
        let p = c; for (let r = c + 1; r < n; r++) if (Math.abs(M[r][c]) > Math.abs(M[p][c])) p = r;
        [M[c], M[p]] = [M[p], M[c]];
        const d = M[c][c] || 1e-12;
        for (let j = c; j <= n; j++) M[c][j] /= d;
        for (let r = 0; r < n; r++) if (r !== c) { const f = M[r][c]; for (let j = c; j <= n; j++) M[r][j] -= f * M[c][j]; }
      }
      return M.map((r) => r[n]);
    },
    /* Holt (tren linear). Parameter alpha dan beta dicari dengan grid search
       yang meminimalkan galat prediksi satu langkah ke depan. */
    holt(y, horizon) {
      let best = null;
      for (let a = 0.1; a <= 0.91; a += 0.1) for (let b = 0.05; b <= 0.51; b += 0.05) {
        let L = y[0], T = y[1] - y[0], sse = 0;
        for (let t = 1; t < y.length; t++) {
          const f = L + T; sse += (y[t] - f) ** 2;
          const nL = a * y[t] + (1 - a) * (L + T); T = b * (nL - L) + (1 - b) * T; L = nL;
        }
        if (!best || sse < best.sse) best = { a, b, sse, L, T };
      }
      const rmse = Math.sqrt(best.sse / Math.max(1, y.length - 1));
      const fc = []; for (let h = 1; h <= horizon; h++) fc.push(best.L + h * best.T);
      return { forecast: fc, alpha: best.a, beta: best.b, rmse };
    },

    /* ---------- Grafik SVG ---------- */
    lineChart(series, opts) {
      opts = opts || {};
      const W = opts.w || 640, H = opts.h || 250, P = { l: 56, r: 12, t: 12, b: 28 };
      const labels = opts.labels || [];
      const all = series.flatMap((s) => s.data.filter((v) => v != null && isFinite(v)));
      if (!all.length) return '<p class="empty">Belum ada data untuk grafik.</p>';
      let lo = Math.min(...all), hi = Math.max(...all);
      if (opts.zero) lo = Math.min(0, lo);
      const pad = (hi - lo) * 0.08 || 1; lo -= opts.zero ? 0 : pad; hi += pad;
      const n = Math.max(...series.map((s) => s.data.length));
      const X = (i) => P.l + (n <= 1 ? 0 : i * (W - P.l - P.r) / (n - 1));
      const Y = (v) => P.t + (hi - v) * (H - P.t - P.b) / (hi - lo);
      const fmt = opts.fmt || ((v) => Kit.num(v));
      let g = "";
      for (let i = 0; i <= 4; i++) { const v = lo + (hi - lo) * i / 4; g += '<line class="grid-line" x1="' + P.l + '" x2="' + (W - P.r) + '" y1="' + Y(v) + '" y2="' + Y(v) + '"/><text x="' + (P.l - 6) + '" y="' + (Y(v) + 4) + '" text-anchor="end">' + Kit.esc(fmt(v)) + "</text>"; }
      const step = Math.max(1, Math.ceil(n / 6));
      for (let i = 0; i < n; i += step) if (labels[i] != null) g += '<text x="' + X(i) + '" y="' + (H - 8) + '" text-anchor="middle">' + Kit.esc(labels[i]) + "</text>";
      if (opts.band) {
        const up = [], dn = [];
        opts.band.hi.forEach((v, i) => { if (v != null) up.push(X(i) + "," + Y(v)); });
        opts.band.lo.forEach((v, i) => { if (v != null) dn.unshift(X(i) + "," + Y(v)); });
        if (up.length) g += '<polygon points="' + up.concat(dn).join(" ") + '" fill="' + (opts.band.color || "var(--brand)") + '" opacity=".14"/>';
      }
      series.forEach((s) => {
        let d = "", pen = false;
        s.data.forEach((v, i) => { if (v == null || !isFinite(v)) { pen = false; return; } d += (pen ? "L" : "M") + X(i).toFixed(1) + " " + Y(v).toFixed(1) + " "; pen = true; });
        g += '<path d="' + d + '" fill="none" stroke="' + s.color + '" stroke-width="' + (s.width || 2) + '"' + (s.dash ? ' stroke-dasharray="5 4"' : "") + ' stroke-linejoin="round" stroke-linecap="round"/>';
      });
      if (opts.markLast) series.forEach((s) => { const i = s.data.length - 1; if (s.data[i] != null) g += '<circle cx="' + X(i) + '" cy="' + Y(s.data[i]) + '" r="3.5" fill="' + s.color + '"/>'; });
      const leg = '<div class="legend">' + series.filter((s) => s.name).map((s) => '<span><i style="background:' + s.color + '"></i>' + Kit.esc(s.name) + "</span>").join("") + "</div>";
      return '<svg class="chart" viewBox="0 0 ' + W + " " + H + '" role="img" aria-label="' + Kit.esc(opts.title || "Grafik") + '">' + g + "</svg>" + leg;
    },
    bars(items, opts) {
      opts = opts || {};
      const max = Math.max(...items.map((x) => x.value), 0) || 1;
      return items.map((x) => '<div class="bar-row"><span>' + Kit.esc(x.label) + '</span><div class="bar-track"><div class="bar-fill" style="width:' + (Math.max(0, x.value) / max * 100).toFixed(1) + "%;" + (x.color ? "background:" + x.color : "") + '"></div></div><b>' + Kit.esc(opts.fmt ? opts.fmt(x.value, x) : Kit.num(x.value)) + "</b></div>").join("");
    },
    table(cols, rows, opts) {
      opts = opts || {};
      if (!rows.length) return '<p class="empty">' + (opts.empty || "Belum ada data.") + "</p>";
      const th = cols.map((c) => '<th class="' + (c.num ? "num" : "") + '">' + Kit.esc(c.label) + "</th>").join("");
      const tr = rows.map((r) => "<tr>" + cols.map((c) => '<td data-l="' + Kit.esc(c.label) + '" class="' + (c.num ? "num" : "") + '">' + (c.html ? c.html(r) : Kit.esc(c.get ? c.get(r) : r[c.key])) + "</td>").join("") + "</tr>").join("");
      return '<div class="tbl-wrap"><table class="tbl stack"><thead><tr>' + th + "</tr></thead><tbody>" + tr + "</tbody></table></div>";
    },
    kpis(list) { return '<div class="kpis">' + list.map((k) => '<div class="kpi"><div class="k">' + Kit.esc(k.k) + '</div><div class="v' + (/[a-z]{3,}\s/i.test(String(k.v)) ? " wrap" : "") + '">' + Kit.esc(k.v) + "</div>" + (k.d ? '<div class="d">' + Kit.esc(k.d) + "</div>" : "") + "</div>").join("") + "</div>"; },

    /* ---------- Navigasi aplikasi ---------- */
    ICONS: {
      data: '<path d="M4 6c0-1.7 3.6-3 8-3s8 1.3 8 3-3.6 3-8 3-8-1.3-8-3Zm0 0v12c0 1.7 3.6 3 8 3s8-1.3 8-3V6M4 12c0 1.7 3.6 3 8 3s8-1.3 8-3"/>',
      desk: '<path d="M4 20V10M10 20V4M16 20v-7M22 20H2"/>',
      diag: '<circle cx="10" cy="10" r="6"/><path d="m21 21-6.5-6.5M8 10h4M10 8v4"/>',
      pred: '<path d="M3 17l5-5 4 3 8-8M15 7h5v5"/>',
      pres: '<path d="M9 11l3 3 8-8M20 12v7a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h9"/>'
    },
    icon(name) { return '<svg class="ico" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + (Kit.ICONS[name] || "") + "</svg>"; },
    TABS: [
      { id: "data", label: "Data", sub: "Isi dan periksa data", icon: "data" },
      { id: "deskriptif", label: "Deskriptif", sub: "Apa yang terjadi", icon: "desk" },
      { id: "diagnostik", label: "Diagnostik", sub: "Mengapa terjadi", icon: "diag" },
      { id: "prediktif", label: "Prediktif", sub: "Apa yang mungkin terjadi", icon: "pred" },
      { id: "preskriptif", label: "Preskriptif", sub: "Apa yang sebaiknya dilakukan", icon: "pres" }
    ],
    /* Membangun sidebar/rel/menu bawah dan memanggil render(tab) saat berpindah. */
    shell(o) {
      const side = Kit.$(".app-side"), bottom = Kit.$(".bottom-nav");
      side.innerHTML = '<a class="brand" href="' + (o.brandHref || './') + '"><span class="logo-mark">' + Kit.esc(o.mark) + '</span><span class="name">' + Kit.esc(o.name) + "</span></a>" +
        Kit.TABS.map((t) => '<button class="side-link" data-tab="' + t.id + '">' + Kit.icon(t.icon) + '<span class="lbl">' + t.label + "<small>" + t.sub + "</small></span></button>").join("") +
        '<div class="side-foot">' + (o.foot || 'Versi uji coba · data tersimpan di browser ini') + '<br><a href="' + (o.home || '../../') + '">Semua produk</a></div>';
      bottom.style.gridTemplateColumns = "repeat(" + Kit.TABS.length + ", 1fr)";
      bottom.innerHTML = Kit.TABS.map((t) => '<button data-tab="' + t.id + '">' + Kit.icon(t.icon) + "<span>" + t.label + "</span></button>").join("");
      const go = (id) => {
        if (!Kit.TABS.some((t) => t.id === id)) id = Kit.TABS[0].id;
        Kit.$$("[data-tab]").forEach((b) => b.setAttribute("aria-current", b.dataset.tab === id ? "page" : "false"));
        if (location.hash !== "#" + id) history.replaceState(null, "", "#" + id);
        Promise.resolve(o.render(id)).catch(function (e) { console.error(e); }); window.scrollTo(0, 0);
        Kit.track("ViewContent", { content_name: o.name + " - " + id });
      };
      document.addEventListener("click", (e) => { const b = e.target.closest("[data-tab]"); if (b) go(b.dataset.tab); });
      window.addEventListener("hashchange", () => go(location.hash.slice(1)));
      Kit.go = go;
      go(location.hash.slice(1) || Kit.TABS[0].id);
    },

    /* ---------- Validasi isian ----------
       Aturan ditulis sebagai atribut: required, min, max, data-type="int|dec|date". */
    validate(form) {
      let ok = true;
      Kit.$$("input, select, textarea", form).forEach((el) => {
        const f = el.closest(".field"); if (!f) return;
        const old = f.querySelector(".err"); if (old) old.remove(); f.classList.remove("invalid");
        let msg = ""; const v = el.value.trim();
        if (el.required && !v) msg = "Wajib diisi.";
        else if (v && (el.dataset.type === "int" || el.dataset.type === "dec")) {
          const n = Kit.toNum(v);
          if (!isFinite(n)) msg = "Harus berupa angka.";
          else if (el.dataset.type === "int" && !Number.isInteger(n)) msg = "Harus bilangan bulat.";
          else if (el.min !== "" && n < +el.min) msg = "Minimal " + Kit.num(+el.min) + ".";
          else if (el.max !== "" && n > +el.max) msg = "Maksimal " + Kit.num(+el.max) + ".";
          else if (el.dataset.lte && n > Kit.toNum(Kit.$(el.dataset.lte, form).value)) msg = el.dataset.lteMsg || "Nilai terlalu besar.";
        } else if (v && el.dataset.type === "date" && !Kit.parseDate(v)) msg = "Tanggal tidak valid.";
        else if (v && el.minLength > 0 && v.length < el.minLength) msg = "Minimal " + el.minLength + " karakter.";
        if (msg) { ok = false; f.classList.add("invalid"); const e = document.createElement("div"); e.className = "err"; e.textContent = msg; f.appendChild(e); }
      });
      return ok;
    },

    /* ---------- WhatsApp dan pelacakan ---------- */
    captureUtm() {
      const q = new URLSearchParams(location.search), f = {};
      ["utm_source", "utm_medium", "utm_campaign"].forEach((k) => { if (q.get(k)) f[k] = q.get(k); });
      if (Object.keys(f).length) Kit.store("lsd_utm").set(f);
    },
    source() { const u = Kit.store("lsd_utm").get(null); return u ? [u.utm_source, u.utm_medium, u.utm_campaign].filter(Boolean).join(" / ") : "langsung"; },
    wa(text) {
      const n = cfg().waNumber;
      if (!n) { Kit.toast("Nomor WhatsApp tim belum diisi di config.js"); return; }
      Kit.track("Lead", { content_name: cfg().product });
      window.open("https://wa.me/" + n + "?text=" + encodeURIComponent(text + "\n\n(Sumber: " + Kit.source() + ")"), "_blank", "noopener");
    },
    initTracking() {
      const c = cfg();
      if (c.metaPixelId) {
        !function (f, b, e, v, n, t, s) { if (f.fbq) return; n = f.fbq = function () { n.callMethod ? n.callMethod.apply(n, arguments) : n.queue.push(arguments); }; if (!f._fbq) f._fbq = n; n.push = n; n.loaded = !0; n.version = "2.0"; n.queue = []; t = b.createElement(e); t.async = !0; t.src = v; s = b.getElementsByTagName(e)[0]; s.parentNode.insertBefore(t, s); }(window, document, "script", "https://connect.facebook.net/en_US/fbevents.js");
        window.fbq("init", c.metaPixelId); window.fbq("track", "PageView");
      }
      if (c.ga4Id) {
        const s = document.createElement("script"); s.async = true; s.src = "https://www.googletagmanager.com/gtag/js?id=" + c.ga4Id; document.head.appendChild(s);
        window.dataLayer = window.dataLayer || []; window.gtag = function () { window.dataLayer.push(arguments); };
        window.gtag("js", new Date()); window.gtag("config", c.ga4Id);
      }
    },
    track(ev, params) {
      try { if (window.fbq) window.fbq("track", ev, params || {}); if (window.gtag) window.gtag("event", ev, params || {}); } catch (e) {}
    }
  };

  /* Bilangan acak berbiji (untuk data simulasi yang selalu sama setiap kali dimuat) */
  Kit.rng = function (seed) { let s = seed >>> 0; return () => { s = (s + 0x6D2B79F5) >>> 0; let t = s; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; };
  Kit.gauss = function (r) { let u = 0, v = 0; while (u === 0) u = r(); while (v === 0) v = r(); return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v); };

  window.Kit = Kit;
  document.addEventListener("DOMContentLoaded", () => {
    Kit.captureUtm(); Kit.initTracking();
    Kit.$$("[data-wa]").forEach((b) => b.addEventListener("click", (e) => { e.preventDefault(); Kit.wa(b.dataset.wa); }));
  });
})();
