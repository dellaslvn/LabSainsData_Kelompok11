/* PorsiPas: prakiraan porsi harian untuk warung makan dan katering sekitar kampus.
   Alur: Data → Deskriptif → Diagnostik → Prediktif → Preskriptif. Semua perhitungan di browser. */
(function () {
  const C = window.CONFIG, K = Kit;
  const db = K.store("porsipas_data_v1");
  let S = db.get({ rows: [], menus: C.menus.map((m) => Object.assign({}, m)), target: C.targetSisa, kuliah: C.liburKuliah.slice(), sel: C.menus[0].id, sample: false });
  const save = () => db.set(S);
  const main = K.$("#main");
  const NAS = new Set(C.liburNasional);
  const isLibur = (iso) => ({ nasional: NAS.has(iso), kuliah: S.kuliah.some((r) => iso >= r.from && iso <= r.to) });
  const menu = (id) => S.menus.find((m) => m.id === id) || { id, name: id, harga: 0, hpp: 0, kapasitas: 999 };
  const rowsOf = (id) => S.rows.filter((r) => r.m === id).sort((a, b) => a.d < b.d ? -1 : 1);
  const enrich = (r) => Object.assign({}, r, isLibur(r.d), { sisa: r.dibuat - r.terjual, habis: r.terjual >= r.dibuat, dow: K.parseDate(r.d).getDay() });

  /* ---------- Fungsi distribusi normal ---------- */
  const phi = (z) => Math.exp(-z * z / 2) / Math.sqrt(2 * Math.PI);
  const Phi = (z) => { const t = 1 / (1 + 0.2316419 * Math.abs(z)); const d = 0.3989423 * Math.exp(-z * z / 2); const p = d * t * (0.3193815 + t * (-0.3565638 + t * (1.781478 + t * (-1.821256 + t * 1.330274)))); return z > 0 ? 1 - p : p; };
  function invPhi(p) { // pendekatan Acklam
    const a = [-39.6968302866538, 220.946098424521, -275.928510446969, 138.357751867269, -30.6647980661472, 2.50662827745924], b = [-54.4760987982241, 161.585836858041, -155.698979859887, 66.8013118877197, -13.2806815528857], c = [-0.00778489400243029, -0.322396458041136, -2.40075827716184, -2.54973253934373, 4.37466414146497, 2.93816398269878], d = [0.00778469570904146, 0.32246712907004, 2.445134137143, 3.75440866190742];
    p = Math.min(Math.max(p, 1e-6), 1 - 1e-6); const pl = 0.02425;
    if (p < pl) { const q = Math.sqrt(-2 * Math.log(p)); return (((((c[0] * q + c[1]) * q + c[2]) * q + c[3]) * q + c[4]) * q + c[5]) / ((((d[0] * q + d[1]) * q + d[2]) * q + d[3]) * q + 1); }
    if (p > 1 - pl) { const q = Math.sqrt(-2 * Math.log(1 - p)); return -(((((c[0] * q + c[1]) * q + c[2]) * q + c[3]) * q + c[4]) * q + c[5]) / ((((d[0] * q + d[1]) * q + d[2]) * q + d[3]) * q + 1); }
    const q = p - 0.5, r = q * q; return (((((a[0] * r + a[1]) * r + a[2]) * r + a[3]) * r + a[4]) * r + a[5]) * q / (((((b[0] * r + b[1]) * r + b[2]) * r + b[3]) * r + b[4]) * r + 1);
  }

  /* ---------- Model prakiraan ----------
     Regresi linear: porsi terjual ~ hari (Senin–Sabtu) + libur kuliah + libur nasional + hujan + tren. */
  function feats(r, t0) {
    const f = [2, 3, 4, 5, 6].map((d) => r.dow === d ? 1 : 0); // Senin sebagai pembanding; Minggu dianggap Sabtu
    if (r.dow === 0) f[4] = 1;
    return f.concat([r.kuliah ? 1 : 0, r.nasional ? 1 : 0, r.hujan === true ? 1 : 0, (K.parseDate(r.d) - t0) / 864e5 / 100]);
  }
  function model(id) {
    const R = rowsOf(id).map(enrich); if (R.length < 28) return null;
    const t0 = K.parseDate(R[0].d), test = Math.min(14, Math.floor(R.length / 5));
    const tr = R.slice(0, -test), te = R.slice(-test);
    const m1 = K.ols(tr.map((r) => feats(r, t0)), tr.map((r) => r.terjual), 0.5);
    const predT = te.map((r) => Math.max(0, m1.predict(feats(r, t0))));
    const naiveT = te.map((r) => { const prev = R.filter((x) => x.d < r.d && x.dow === r.dow).slice(-1)[0]; return prev ? prev.terjual : K.mean(tr.map((x) => x.terjual)); });
    const act = te.map((r) => r.terjual);
    const m = K.ols(R.map((r) => feats(r, t0)), R.map((r) => r.terjual), 0.5);
    const resid = R.map((r) => r.terjual - m.predict(feats(r, t0)));
    const sd = Math.max(K.sd(resid), 1);
    return { R, t0, m, sd, test, maeModel: K.mae(act.map((a, i) => a - predT[i])), maeNaive: K.mae(act.map((a, i) => a - naiveT[i])), act, predT, te, habisShare: K.mean(R.map((r) => r.habis ? 1 : 0)) };
  }
  function nextOpen() { let d = K.addDays(new Date(), 1); if (d.getDay() === 0) d = K.addDays(d, 1); return d; }
  function predictFor(M, iso, hujan) {
    const L = isLibur(iso), r = { d: iso, dow: K.parseDate(iso).getDay(), kuliah: L.kuliah, nasional: L.nasional, hujan };
    if (hujan == null) { // tidak tahu: rata-rata tertimbang hari hujan dan tidak
      const p = K.mean(M.R.filter((x) => x.hujan != null).map((x) => x.hujan ? 1 : 0)) || 0;
      return Math.max(0, p * M.m.predict(feats(Object.assign({}, r, { hujan: true }), M.t0)) + (1 - p) * M.m.predict(feats(Object.assign({}, r, { hujan: false }), M.t0)));
    }
    return Math.max(0, M.m.predict(feats(r, M.t0)));
  }

  /* ---------- Tampilan bantu ---------- */
  const head = (t, sub, extra) => '<div class="app-top"><div><h1>' + t + '</h1><div class="sub">' + sub + "</div></div>" + (extra || "") + "</div>" +
    (S.sample ? '<p class="notice" style="margin-bottom:16px">Sedang memakai <b>data simulasi</b> buatan program, bukan catatan warung mitra. Hapus data simulasi sebelum mencatat penjualan asli.</p>' : "");
  const needData = () => '<div class="card empty"><p>Belum ada catatan penjualan. Isi di menu <b>Data</b> terlebih dahulu.</p><button class="btn" data-tab="data">Ke menu Data</button></div>';
  const menuTabs = () => '<div class="menu-tabs">' + S.menus.map((m) => '<button data-menu="' + m.id + '" aria-pressed="' + (S.sel === m.id) + '">' + K.esc(m.name) + "</button>").join("") + "</div>";
  const bindMenu = (fn) => K.$$("[data-menu]").forEach((b) => b.onclick = () => { S.sel = b.dataset.menu; save(); fn(); });
  const pctB = (x, t) => '<span class="badge ' + (x > (t || S.target) ? "bad" : "ok") + '">' + K.pct(x) + "</span>";

  /* ---------- Menu Data ---------- */
  function vData() {
    const last = S.rows.slice().sort((a, b) => a.d < b.d ? 1 : -1).slice(0, 30);
    const keys = S.rows.map((r) => r.m + r.d), dup = keys.length - new Set(keys).size;
    const bad = S.rows.filter((r) => r.terjual > r.dibuat || r.dibuat < 0).length;
    main.innerHTML = head("Catatan harian", "Isi setiap tutup warung: porsi dibuat dan porsi terjual per menu") +
      '<div class="panel-grid two"><div class="card"><h3>Catat hari ini</h3><form id="fAdd" novalidate><div class="form-grid">' +
      '<div class="field"><label for="aD">Tanggal</label><input id="aD" type="date" required data-type="date" max="' + K.iso(new Date()) + '" value="' + K.iso(new Date()) + '"></div>' +
      '<div class="field"><label for="aH">Cuaca siang</label><select id="aH"><option value="">Tidak dicatat</option><option value="0">Tidak hujan</option><option value="1">Hujan</option></select></div></div>' +
      S.menus.map((m) => '<div class="form-grid"><div class="field"><label for="mk_' + m.id + '">' + K.esc(m.name) + ': dibuat</label><input id="mk_' + m.id + '" data-type="int" min="0" max="' + m.kapasitas * 2 + '" inputmode="numeric" placeholder="porsi"></div>' +
        '<div class="field"><label for="sl_' + m.id + '">terjual</label><input id="sl_' + m.id + '" data-type="int" min="0" data-lte="#mk_' + m.id + '" data-lte-msg="Terjual tidak boleh melebihi porsi dibuat." inputmode="numeric" placeholder="porsi"></div></div>').join("") +
      '<p class="small muted">Kosongkan menu yang tidak dijual hari itu. Data yang disimpan hanya angka porsi; tidak ada data pembeli.</p><button class="btn">Simpan catatan</button></form></div>' +
      '<div class="card"><h3>Unggah atau coba</h3><p class="small muted">CSV dengan kolom <span class="mono">tanggal, menu, dibuat, terjual</span> dan opsional <span class="mono">hujan</span> (ya/tidak). Nama menu baru akan ditambahkan otomatis.</p>' +
      '<div class="btn-row"><label class="btn sm" style="margin:0">Pilih file CSV<input type="file" id="fCsv" accept=".csv,.txt,text/csv" hidden></label><button class="btn sm soft" id="bSample">Muat data simulasi</button></div>' +
      '<h3 style="margin-top:20px">Pemeriksaan awal data</h3>' + K.kpis([{ k: "Baris catatan", v: K.num(S.rows.length), d: "target ≥ 500 baris atau 24 minggu" }, { k: "Hari tercatat", v: K.num(new Set(S.rows.map((r) => r.d)).size) }, { k: "Data ganda", v: K.num(dup) }, { k: "Terjual > dibuat", v: K.num(bad) }]) +
      '<div class="btn-row">' + (dup || bad ? '<button class="btn sm soft" id="bClean">Bersihkan</button>' : "") + '<button class="btn sm ghost" id="bExp"' + (S.rows.length ? "" : " disabled") + '>Ekspor CSV</button><button class="btn sm danger" id="bClr"' + (S.rows.length ? "" : " disabled") + ">Hapus semua</button></div></div></div>" +

      '<div class="card" style="margin-top:16px"><h3>Menu dan batas dapur</h3><form id="fMenu" novalidate><div class="tbl-wrap"><table class="tbl stack set-tbl"><thead><tr><th>Menu</th><th>Harga jual (Rp)</th><th>Modal per porsi (Rp)</th><th>Kapasitas dapur (porsi)</th></tr></thead><tbody>' +
      S.menus.map((m) => '<tr><td data-l="Menu"><div class="field" style="margin:0"><input id="nm_' + m.id + '" required minlength="2" maxlength="40" value="' + K.esc(m.name) + '"></div></td><td data-l="Harga jual"><div class="field" style="margin:0"><input id="hj_' + m.id + '" data-type="int" min="1000" max="500000" required value="' + m.harga + '"></div></td><td data-l="Modal"><div class="field" style="margin:0"><input id="hp_' + m.id + '" data-type="int" min="0" data-lte="#hj_' + m.id + '" data-lte-msg="Modal tidak boleh melebihi harga jual." required value="' + m.hpp + '"></div></td><td data-l="Kapasitas"><div class="field" style="margin:0"><input id="kp_' + m.id + '" data-type="int" min="1" max="5000" required value="' + m.kapasitas + '"></div></td></tr>').join("") +
      '</tbody></table></div><div class="form-grid" style="margin-top:12px"><div class="field"><label for="tg">Target sisa maksimal (%)</label><input id="tg" data-type="dec" min="1" max="50" required value="' + K.num(S.target * 100, 1) + '"></div></div>' +
      '<div class="btn-row"><button class="btn sm">Simpan menu</button><button type="button" class="btn sm ghost" id="bAddMenu">Tambah menu</button></div></form></div>' +

      '<div class="card" style="margin-top:16px"><h3>Libur kuliah</h3><p class="small muted">Rentang di bawah masih contoh. Sesuaikan dengan kalender akademik resmi Undip. Libur nasional sudah tercatat di config.js.</p>' +
      K.table([{ label: "Keterangan", get: (r) => r.n }, { label: "Dari", get: (r) => K.date(r.from) }, { label: "Sampai", get: (r) => K.date(r.to) }, { label: "", html: (r, i) => '<button class="btn sm ghost" data-delk="' + K.esc(r.from) + '">Hapus</button>' }], S.kuliah) +
      '<form id="fK" class="form-grid cols-3" style="margin-top:12px" novalidate><div class="field"><label for="kn">Keterangan</label><input id="kn" required maxlength="60" placeholder="Libur semester"></div><div class="field"><label for="kf">Dari</label><input id="kf" type="date" required data-type="date"></div><div class="field"><label for="kt">Sampai</label><input id="kt" type="date" required data-type="date"></div></form><button class="btn sm soft" id="bK">Tambah rentang libur</button></div>' +

      '<div class="card" style="margin-top:16px"><h3>Catatan terakhir</h3>' + K.table([{ label: "Tanggal", get: (r) => K.date(r.d) + " · " + K.DAYS[K.parseDate(r.d).getDay()] }, { label: "Menu", get: (r) => menu(r.m).name }, { label: "Dibuat", num: true, key: "dibuat" }, { label: "Terjual", num: true, key: "terjual" }, { label: "Sisa", num: true, get: (r) => r.dibuat - r.terjual }, { label: "Keterangan", get: (r) => { const L = isLibur(r.d); return [L.nasional ? "libur nasional" : "", L.kuliah ? "libur kuliah" : "", r.hujan ? "hujan" : "", r.terjual >= r.dibuat ? "habis" : ""].filter(Boolean).join(", ") || "-"; } }, { label: "", html: (r) => '<button class="btn sm ghost" data-del="' + r.m + "|" + r.d + '">Hapus</button>' }], last) + "</div>";

    K.$("#fAdd").addEventListener("submit", (e) => {
      e.preventDefault(); if (!K.validate(e.target)) return;
      const d = K.$("#aD").value, h = K.$("#aH").value; let n = 0;
      const add = [];
      S.menus.forEach((m) => { const a = K.$("#mk_" + m.id).value, b = K.$("#sl_" + m.id).value; if (a !== "" && b !== "") add.push({ d, m: m.id, dibuat: K.toNum(a), terjual: K.toNum(b), hujan: h === "" ? null : h === "1" }); });
      if (!add.length) return K.toast("Isi minimal satu menu (dibuat dan terjual)");
      if (S.sample) { S.rows = []; S.sample = false; }
      add.forEach((x) => { S.rows = S.rows.filter((r) => !(r.m === x.m && r.d === x.d)); S.rows.push(x); n++; });
      save(); K.toast(n + " catatan disimpan"); vData();
    });
    K.$("#fCsv").onchange = async (e) => {
      const f = e.target.files[0]; if (!f) return;
      const { header, rows } = K.parseCSV(await K.readFile(f));
      const g = (re) => header.find((h) => re.test(h));
      const dc = g(/tanggal|date/), mc = g(/menu/), bc = g(/dibuat|produksi|buat/), tc = g(/terjual|laku|jual/), hc = g(/hujan|cuaca/);
      if (!dc || !mc || !bc || !tc) return K.toast("Kolom tanggal, menu, dibuat, dan terjual wajib ada");
      if (S.sample) { S.rows = []; S.sample = false; }
      let n = 0;
      rows.forEach((o) => {
        const d = K.parseDate(o[dc]), a = K.toNum(o[bc]), b = K.toNum(o[tc]); if (!d || !(a >= 0) || !(b >= 0) || b > a) return;
        const name = o[mc].trim(); let m = S.menus.find((x) => x.name.toLowerCase() === name.toLowerCase());
        if (!m) { m = { id: "m" + K.uid(), name, harga: 10000, hpp: 6000, kapasitas: Math.max(100, a * 2) }; S.menus.push(m); }
        const hv = hc ? String(o[hc]).toLowerCase() : ""; const hujan = /^(ya|y|1|hujan|true)$/.test(hv) ? true : /^(tidak|t|0|cerah|false)$/.test(hv) ? false : null;
        S.rows = S.rows.filter((r) => !(r.m === m.id && r.d === K.iso(d))); S.rows.push({ d: K.iso(d), m: m.id, dibuat: a, terjual: b, hujan }); n++;
      });
      save(); K.toast(n + " catatan ditambahkan. Periksa harga dan modal menu baru."); vData();
    };
    K.$("#bSample").onclick = () => { if (S.rows.length && !S.sample && !confirm("Data simulasi akan menggantikan catatan yang ada. Lanjutkan?")) return; loadSample(); vData(); };
    const bc = K.$("#bClean"); if (bc) bc.onclick = () => { const m = new Map(); S.rows.filter((r) => r.terjual <= r.dibuat && r.dibuat >= 0).forEach((r) => m.set(r.m + r.d, r)); S.rows = [...m.values()]; save(); vData(); };
    K.$("#bExp").onclick = () => K.download("porsipas_catatan.csv", K.toCSV(["tanggal", "menu", "dibuat", "terjual", "hujan"], S.rows.slice().sort((a, b) => a.d < b.d ? -1 : 1).map((r) => ({ tanggal: r.d, menu: menu(r.m).name, dibuat: r.dibuat, terjual: r.terjual, hujan: r.hujan == null ? "" : r.hujan ? "ya" : "tidak" }))));
    K.$("#bClr").onclick = () => { if (confirm("Hapus semua catatan di browser ini?")) { S.rows = []; S.sample = false; save(); vData(); } };
    K.$("#fMenu").addEventListener("submit", (e) => {
      e.preventDefault(); if (!K.validate(e.target)) return;
      S.menus.forEach((m) => { m.name = K.$("#nm_" + m.id).value.trim(); m.harga = K.toNum(K.$("#hj_" + m.id).value); m.hpp = K.toNum(K.$("#hp_" + m.id).value); m.kapasitas = K.toNum(K.$("#kp_" + m.id).value); });
      S.target = K.toNum(K.$("#tg").value) / 100; save(); K.toast("Menu disimpan"); vData();
    });
    K.$("#bAddMenu").onclick = () => { S.menus.push({ id: "m" + K.uid(), name: "Menu baru", harga: 10000, hpp: 6000, kapasitas: 50 }); save(); vData(); };
    K.$("#bK").onclick = () => {
      const f = K.$("#fK"); if (!K.validate(f)) return;
      const a = K.$("#kf").value, b = K.$("#kt").value; if (b < a) return K.toast("Tanggal akhir harus setelah tanggal mulai");
      S.kuliah.push({ n: K.$("#kn").value.trim(), from: a, to: b }); S.kuliah.sort((x, y) => x.from < y.from ? -1 : 1); save(); vData();
    };
    K.$$("[data-delk]").forEach((b) => b.onclick = () => { S.kuliah = S.kuliah.filter((r) => r.from !== b.dataset.delk); save(); vData(); });
    K.$$("[data-del]").forEach((b) => b.onclick = () => { const [m, d] = b.dataset.del.split("|"); S.rows = S.rows.filter((r) => !(r.m === m && r.d === d)); save(); vData(); });
  }
  function loadSample() { S.rows = window.makeSampleSales(isLibur); S.menus = C.menus.map((m) => Object.assign({}, m)); S.sample = true; save(); K.toast("Data simulasi dimuat"); }

  /* ---------- Menu Deskriptif ---------- */
  function vDesk() {
    if (!S.rows.length) { main.innerHTML = head("Deskriptif", "Porsi dibuat, terjual, dan sisa") + needData(); return; }
    const all = S.rows.map(enrich), R = rowsOf(S.sel).map(enrich).slice(-60);
    const tot = (a, k) => K.sum(a.map((r) => r[k]));
    const per = S.menus.map((m) => { const a = all.filter((r) => r.m === m.id); return { m, n: a.length, dib: tot(a, "dibuat"), jual: tot(a, "terjual"), sisa: tot(a, "sisa"), habis: a.filter((r) => r.habis).length }; }).filter((x) => x.n);
    const D = tot(all, "dibuat"), J = tot(all, "terjual"), sisaRp = K.sum(per.map((p) => p.sisa * p.m.hpp));
    main.innerHTML = head("Deskriptif", "Porsi dibuat, terjual, dan sisa") +
      K.kpis([{ k: "Porsi dibuat", v: K.num(D), d: new Set(all.map((r) => r.d)).size + " hari buka" }, { k: "Porsi terjual", v: K.num(J), d: K.pct(J / D) + " dari dibuat" }, { k: "Sisa makanan", v: K.pct((D - J) / D), d: "target < " + K.pct(S.target, 0) }, { k: "Modal terbuang (perkiraan)", v: K.rp(sisaRp), d: "sisa × modal per porsi" }]) +
      menuTabs() +
      '<div class="card"><h3>' + K.esc(menu(S.sel).name) + " · 60 hari buka terakhir</h3>" + (R.length ? K.lineChart([{ name: "Dibuat", data: R.map((r) => r.dibuat), color: "#94a3b8", width: 2 }, { name: "Terjual", data: R.map((r) => r.terjual), color: "#c2410c", width: 2.4 }], { labels: R.map((r) => K.date(r.d, { day: "numeric", month: "short" })), zero: true, title: "Porsi harian" }) : '<p class="empty">Belum ada catatan menu ini.</p>') + "</div>" +
      '<div class="card" style="margin-top:16px"><h3>Rekap per menu</h3>' + K.table([{ label: "Menu", get: (r) => r.m.name }, { label: "Hari", num: true, get: (r) => K.num(r.n) }, { label: "Dibuat", num: true, get: (r) => K.num(r.dib) }, { label: "Terjual", num: true, get: (r) => K.num(r.jual) }, { label: "Sisa", num: true, html: (r) => K.num(r.sisa) + " " + pctB(r.sisa / r.dib) }, { label: "Hari habis", num: true, get: (r) => K.num(r.habis) + " (" + K.pct(r.habis / r.n, 0) + ")" }], per) +
      '<p class="method">Hari habis = porsi terjual sama dengan porsi dibuat. Pada hari seperti ini permintaan sebenarnya bisa lebih tinggi dari yang tercatat, sehingga angka terjual menjadi batas bawah.</p></div>';
    bindMenu(vDesk);
  }

  /* ---------- Menu Diagnostik ---------- */
  function vDiag() {
    if (!S.rows.length) { main.innerHTML = head("Diagnostik", "Kapan sisa dan kekurangan terjadi") + needData(); return; }
    const R = rowsOf(S.sel).map(enrich);
    if (R.length < 14) { main.innerHTML = head("Diagnostik", "Kapan sisa dan kekurangan terjadi") + menuTabs() + '<div class="card empty">Diagnostik membutuhkan minimal 14 hari catatan untuk menu ini.</div>'; bindMenu(vDiag); return; }
    const grp = (f) => { const a = R.filter(f); return a.length ? { n: a.length, jual: K.mean(a.map((r) => r.terjual)), sisa: K.sum(a.map((r) => r.sisa)) / K.sum(a.map((r) => r.dibuat)), habis: K.mean(a.map((r) => r.habis ? 1 : 0)) } : null; };
    const days = [1, 2, 3, 4, 5, 6, 0].map((d) => ({ d, g: grp((r) => r.dow === d) })).filter((x) => x.g);
    const cmp = [
      ["Masa kuliah", grp((r) => !r.kuliah && !r.nasional)], ["Libur kuliah", grp((r) => r.kuliah && !r.nasional)], ["Libur nasional", grp((r) => r.nasional)],
      ["Tidak hujan", grp((r) => r.hujan === false)], ["Hujan", grp((r) => r.hujan === true)]
    ].filter((x) => x[1]);
    const worst = days.slice().sort((a, b) => b.g.sisa - a.g.sisa)[0], kul = cmp.find((x) => x[0] === "Masa kuliah"), lib = cmp.find((x) => x[0] === "Libur kuliah");
    main.innerHTML = head("Diagnostik", "Kapan sisa dan kekurangan terjadi") + menuTabs() +
      '<div class="panel-grid two"><div class="card"><h3>Rata-rata terjual per hari</h3>' + K.bars(days.map((x) => ({ label: K.DAYS[x.d], value: x.g.jual, color: "#c2410c" })), { fmt: (v) => K.num(v, 1) + " porsi" }) + "</div>" +
      '<div class="card"><h3>Persentase sisa per hari</h3>' + K.bars(days.map((x) => ({ label: K.DAYS[x.d], value: x.g.sisa, color: x.g.sisa > S.target ? "#b91c1c" : "#15803d" })), { fmt: (v) => K.pct(v) }) +
      '<p class="small">Sisa tertinggi pada hari <b>' + K.DAYS[worst.d] + "</b> (" + K.pct(worst.g.sisa) + ").</p></div></div>" +
      '<div class="card" style="margin-top:16px"><h3>Pengaruh libur dan cuaca</h3>' +
      K.table([{ label: "Kondisi", get: (r) => r[0] }, { label: "Hari", num: true, get: (r) => K.num(r[1].n) }, { label: "Rata-rata terjual", num: true, get: (r) => K.num(r[1].jual, 1) }, { label: "Sisa", num: true, html: (r) => pctB(r[1].sisa) }, { label: "Hari habis", num: true, get: (r) => K.pct(r[1].habis, 0) }], cmp) +
      (kul && lib ? '<p class="small" style="margin-top:10px">Saat libur kuliah, penjualan rata-rata ' + K.signPct(lib[1].jual / kul[1].jual - 1) + " dibanding masa kuliah, sedangkan sisa menjadi " + K.pct(lib[1].sisa) + ". " + (lib[1].sisa > kul[1].sisa + 0.05 ? "Produksi belum cukup disesuaikan saat libur." : "") + "</p>" : "") +
      '<p class="method">Perbandingan ini bersifat deskriptif-diagnostik: menunjukkan keterkaitan, belum membuktikan sebab. Pengaruh masing-masing faktor setelah dikendalikan satu sama lain dihitung di menu Prediktif.</p></div>';
    bindMenu(vDiag);
  }

  /* ---------- Menu Prediktif ---------- */
  function vPred() {
    if (!S.rows.length) { main.innerHTML = head("Prediktif", "Perkiraan porsi terjual") + needData(); return; }
    const M = model(S.sel);
    if (!M) { main.innerHTML = head("Prediktif", "Perkiraan porsi terjual") + menuTabs() + '<div class="card empty">Model membutuhkan minimal 28 hari catatan untuk menu ini (tercatat ' + rowsOf(S.sel).length + ").</div>"; bindMenu(vPred); return; }
    const nm = ["Selasa", "Rabu", "Kamis", "Jumat", "Sabtu", "Libur kuliah", "Libur nasional", "Hujan", "Tren per 100 hari"];
    const coef = M.m.beta.slice(1).map((b, i) => ({ f: nm[i], b })).filter((x, i) => i < 5 || M.R.some((r) => [r.kuliah, r.nasional, r.hujan === true][i - 5]) || i === 8);
    const nx = nextOpen(), week = [...Array(7).keys()].map((i) => K.addDays(nx, i)).filter((d) => d.getDay() !== 0).slice(0, 6);
    main.innerHTML = head("Prediktif", "Perkiraan porsi terjual") + menuTabs() +
      K.kpis([{ k: "Perkiraan " + K.DAYS[nx.getDay()] + ", " + K.date(K.iso(nx), { day: "numeric", month: "short" }), v: K.num(predictFor(M, K.iso(nx), null), 0) + " porsi" }, { k: "Galat rata-rata model (MAE)", v: K.num(M.maeModel, 1) + " porsi", d: M.test + " hari uji terakhir" }, { k: "Pembanding: sama dengan minggu lalu", v: K.num(M.maeNaive, 1) + " porsi" }, { k: "Hari habis dalam data", v: K.pct(M.habisShare, 0), d: M.habisShare > 0.2 ? "perkiraan cenderung terlalu rendah" : "" }]) +
      '<div class="panel-grid wide"><div class="card"><h3>Uji pada ' + M.test + " hari terakhir</h3>" + K.lineChart([{ name: "Terjual sebenarnya", data: M.act, color: "#0f172a", width: 2.2 }, { name: "Perkiraan model", data: M.predT, color: "#c2410c", width: 2.2, dash: true }], { labels: M.te.map((r) => K.date(r.d, { day: "numeric", month: "short" })), zero: true, title: "Uji model" }) +
      (M.maeModel < M.maeNaive ? '<p class="small">Model lebih tepat ' + K.pct(1 - M.maeModel / M.maeNaive, 0) + " dibanding cara sederhana (menyamakan dengan hari yang sama minggu lalu).</p>" : '<p class="notice">Model belum lebih tepat daripada cara sederhana. Tambah catatan dan isi kolom cuaca agar model bisa belajar lebih baik.</p>') + "</div>" +
      '<div class="card"><h3>Perkiraan 6 hari buka ke depan</h3>' + K.table([{ label: "Hari", get: (d) => K.DAYS[d.getDay()] + ", " + K.date(K.iso(d), { day: "numeric", month: "short" }) }, { label: "Perkiraan", num: true, get: (d) => K.num(predictFor(M, K.iso(d), null), 0) }, { label: "Catatan", get: (d) => { const L = isLibur(K.iso(d)); return [L.nasional ? "libur nasional" : "", L.kuliah ? "libur kuliah" : ""].filter(Boolean).join(", ") || "-"; } }], week) + '<p class="small muted">Cuaca belum diketahui, jadi perkiraan memakai peluang hujan rata-rata dari catatan.</p></div></div>' +
      '<div class="card" style="margin-top:16px"><h3>Pengaruh setiap faktor</h3>' + K.bars(coef.map((c) => ({ label: c.f, value: Math.abs(c.b), color: c.b < 0 ? "#b91c1c" : "#15803d" })), { fmt: (v, x) => (coef.find((c) => c.f === x.label).b < 0 ? "−" : "+") + K.num(v, 1) + " porsi" }) +
      '<p class="method">Metode: regresi linear berganda (dengan regularisasi ringan). Hari dibandingkan terhadap Senin; libur dan hujan bernilai 1 bila terjadi. Model diuji dengan melatihnya tanpa ' + M.test + " hari terakhir, lalu menebak hari-hari tersebut. Merah berarti mengurangi penjualan, hijau menambah.</p></div>";
    bindMenu(vPred);
  }

  /* ---------- Menu Preskriptif ---------- */
  function recommend(m, iso, hujan) {
    const M = model(m.id); if (!M) return null;
    const mu = predictFor(M, iso, hujan), sd = M.sd;
    const cr = m.harga > 0 ? (m.harga - m.hpp) / m.harga : 0.5; // rasio kritis newsvendor
    let q = Math.max(0, mu + invPhi(cr) * sd);
    const expSisa = (q) => { const z = (q - mu) / sd; return (q - mu) * Phi(z) + sd * phi(z); };
    let capped = false;
    while (q > 0 && expSisa(q) / q > S.target) q -= 1; // patuhi target sisa
    if (q > m.kapasitas) { q = m.kapasitas; capped = true; }
    q = Math.max(0, Math.round(q));
    const es = expSisa(q), pHabis = 1 - Phi((q - mu) / sd), expJual = q - es;
    const last = rowsOf(m.id).slice(-1)[0], prev = last ? last.dibuat : null;
    const dec = prev == null ? "B" : q > prev * 1.05 ? "A" : q < prev * 0.95 ? "C" : "B";
    return { m, M, mu, sd, cr, q, es, pHabis, expJual, laba: expJual * m.harga - q * m.hpp, prev, dec, capped };
  }
  function vPres() {
    if (!S.rows.length) { main.innerHTML = head("Preskriptif", "Berapa porsi yang dibuat besok") + needData(); return; }
    const nx = nextOpen(), iso = S.presDate && S.presDate >= K.iso(new Date()) ? S.presDate : K.iso(nx);
    const hj = S.presHujan == null ? null : S.presHujan;
    const P = S.menus.map((m) => recommend(m, iso, hj)).filter(Boolean);
    if (!P.length) { main.innerHTML = head("Preskriptif", "Berapa porsi yang dibuat besok") + '<div class="card empty">Rekomendasi membutuhkan minimal 28 hari catatan per menu.</div>'; return; }
    const sel = P.find((p) => p.m.id === S.sel) || P[0], L = isLibur(iso);
    const LB = { A: "Menambah porsi", B: "Mempertahankan porsi", C: "Mengurangi porsi" };
    main.innerHTML = head("Preskriptif", "Berapa porsi yang dibuat untuk hari buka berikutnya") +
      '<div class="card" style="margin-bottom:16px"><form id="fCtx" class="form-grid cols-3" novalidate><div class="field"><label for="pd">Tanggal produksi</label><input id="pd" type="date" data-type="date" min="' + K.iso(new Date()) + '" value="' + iso + '"></div>' +
      '<div class="field"><label for="ph">Perkiraan cuaca</label><select id="ph"><option value=""' + (hj == null ? " selected" : "") + '>Belum tahu</option><option value="0"' + (hj === false ? " selected" : "") + '>Tidak hujan</option><option value="1"' + (hj === true ? " selected" : "") + ">Hujan</option></select></div>" +
      '<div class="field"><label>Kalender</label><p style="margin:8px 0 0">' + K.DAYS[K.parseDate(iso).getDay()] + (L.kuliah ? ' <span class="badge warn">libur kuliah</span>' : "") + (L.nasional ? ' <span class="badge bad">libur nasional</span>' : "") + "</p></div></form></div>" +
      menuTabs() +
      '<div class="panel-grid wide"><div class="card"><h3>Keputusan ' + K.esc(sel.m.name.toLowerCase()) + '</h3><div class="decision">' +
      ["A", "B", "C"].map((d) => '<div class="opt' + (sel.dec === d ? " pick" : "") + '"><b class="l">' + d + "</b><div><b>" + LB[d] + "</b>" + (sel.dec === d ? '<br><span class="small">' + (sel.prev != null ? "Catatan terakhir membuat " + sel.prev + " porsi; saran " + sel.q + " porsi." : "Belum ada catatan pembanding.") + '</span><br><span class="badge ok">Disarankan</span>' : "") + "</div></div>").join("") + "</div></div>" +
      '<div class="card receipt"><div class="small muted">Saran produksi</div><div class="big">' + sel.q + ' porsi</div><hr>' +
      '<div class="ln"><span>Perkiraan terjual</span><b>' + K.num(sel.expJual, 0) + "</b></div>" +
      '<div class="ln"><span>Perkiraan sisa</span><b>' + K.num(sel.es, 1) + " (" + K.pct(sel.q ? sel.es / sel.q : 0) + ")</b></div>" +
      '<div class="ln"><span>Peluang habis</span><b>' + K.pct(sel.pHabis, 0) + "</b></div>" +
      '<div class="ln"><span>Perkiraan laba kotor</span><b>' + K.rp(sel.laba) + "</b></div><hr>" +
      '<div class="small muted">Permintaan rata-rata ' + K.num(sel.mu, 1) + " ± " + K.num(sel.sd, 1) + " porsi" + (sel.capped ? " · dibatasi kapasitas dapur " + sel.m.kapasitas : "") + "</div></div></div>" +
      '<div class="card" style="margin-top:16px"><h3>Daftar produksi semua menu</h3>' + K.table([{ label: "Menu", get: (r) => r.m.name }, { label: "Terakhir dibuat", num: true, get: (r) => r.prev == null ? "-" : r.prev }, { label: "Saran", num: true, html: (r) => "<b>" + r.q + "</b>" }, { label: "Keputusan", html: (r) => '<span class="badge ' + (r.dec === "A" ? "warn" : r.dec === "C" ? "bad" : "ok") + '">' + r.dec + " · " + LB[r.dec] + "</span>" }, { label: "Sisa", num: true, html: (r) => pctB(r.q ? r.es / r.q : 0) }, { label: "Peluang habis", num: true, get: (r) => K.pct(r.pHabis, 0) }], P) +
      '<div class="btn-row" style="margin-top:12px"><button class="btn sm" id="bCopy">Salin daftar masak</button></div>' +
      '<p class="method">Metode: model newsvendor. Jumlah awal = perkiraan permintaan + z × simpangan galat, dengan z dari rasio (harga − modal) ÷ harga: makin besar untung per porsi, makin berani membuat lebih. Jumlah lalu dikurangi sampai perkiraan sisa ≤ ' + K.pct(S.target, 0) + " dan tidak melebihi kapasitas dapur. Keputusan: tambah bila saran > 105% catatan terakhir, kurangi bila < 95%.</p></div>";
    bindMenu(vPres);
    K.$("#pd").onchange = (e) => { if (K.parseDate(e.target.value)) { S.presDate = e.target.value; save(); vPres(); } };
    K.$("#ph").onchange = (e) => { S.presHujan = e.target.value === "" ? null : e.target.value === "1"; save(); vPres(); };
    K.$("#bCopy").onclick = () => {
      const t = "Daftar masak " + K.DAYS[K.parseDate(iso).getDay()] + ", " + K.date(iso) + " (PorsiPas)\n" + P.map((p) => "- " + p.m.name + ": " + p.q + " porsi").join("\n");
      navigator.clipboard.writeText(t).then(() => K.toast("Daftar masak tersalin"), () => K.toast("Gagal menyalin"));
    };
  }

  const VIEWS = { data: vData, deskriptif: vDesk, diagnostik: vDiag, prediktif: vPred, preskriptif: vPres };
  if (new URLSearchParams(location.search).get("contoh") && !S.rows.length) loadSample();
  K.shell({ mark: "P", name: "PorsiPas", render: (id) => VIEWS[id]() });
})();
