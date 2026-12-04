/* HargaPekan: pemantau harga bahan baku dan rekomendasi waktu belanja untuk usaha makanan.
   Alur: Data → Deskriptif → Diagnostik → Prediktif → Preskriptif. Semua perhitungan di browser. */
(function () {
  const C = window.CONFIG, K = Kit;
  const db = K.store("hargapekan_data_v1");
  const defSet = () => Object.fromEntries(C.commodities.map((c) => [c.id, { dayaSimpan: c.dayaSimpan, kebutuhan: c.kebutuhan }]));
  let S = db.get({ prices: [], set: defSet(), sel: C.commodities[0].id, sample: false });
  C.commodities.forEach((c) => { if (!S.set[c.id]) S.set[c.id] = { dayaSimpan: c.dayaSimpan, kebutuhan: c.kebutuhan }; });
  const save = () => db.set(S);
  const main = K.$("#main");
  const COM = Object.fromEntries(C.commodities.map((c) => [c.id, c]));

  /* ---------- Pengenalan nama komoditas dari file ---------- */
  function matchCom(name) {
    const n = String(name || "").toLowerCase();
    if (/cabai|cabe/.test(n) && /merah/.test(n)) return "cabai";
    if (/bawang/.test(n) && /merah/.test(n)) return "bawangmerah";
    if (/bawang/.test(n) && /putih/.test(n)) return "bawangputih";
    if (/telur/.test(n)) return "telur";
    if (/minyak/.test(n)) return "minyak";
    return C.commodities.find((c) => c.id === n) ? n : null;
  }

  /* ---------- Deret harga ---------- */
  function daily(k) { return S.prices.filter((x) => x.k === k).sort((a, b) => a.d < b.d ? -1 : 1); }
  const monday = (iso) => { const x = K.parseDate(iso); x.setDate(x.getDate() - ((x.getDay() + 6) % 7)); return K.iso(x); };
  function weekly(k) {
    const g = K.groupBy(daily(k), (x) => monday(x.d));
    return [...g.keys()].sort().map((w) => ({ w, p: K.mean(g.get(w).map((x) => x.p)), n: g.get(w).length }));
  }
  /* Uji mundur: pada 8 minggu terakhir, latih model dengan data sebelum minggu itu, lalu bandingkan dengan harga sebenarnya. */
  function backtest(y, h) {
    const errH = [], errN = [], T = y.length, start = Math.max(12, T - 8 - h + 1);
    for (let t = start; t + h - 1 < T; t++) {
      const tr = y.slice(0, t), m = K.holt(tr, h), actual = y[t + h - 1];
      errH.push(Math.abs(actual - m.forecast[h - 1]) / actual);
      errN.push(Math.abs(actual - tr[tr.length - 1]) / actual);
    }
    return { holt: K.mean(errH), naive: K.mean(errN), n: errH.length };
  }
  function forecast(k) {
    const W = weekly(k); if (W.length < 16) return null;
    // minggu berjalan yang belum lengkap tidak dipakai melatih model
    const full = W[W.length - 1].n < 4 && W.length > 16 ? W.slice(0, -1) : W;
    const y = full.map((x) => x.p), m = K.holt(y, 2);
    const bt1 = backtest(y, 1), bt2 = backtest(y, 2);
    const useNaive = bt2.holt > bt2.naive;
    const last = y[y.length - 1];
    const fc = useNaive ? [last, last] : m.forecast;
    return { W: full, y, fc, m, bt1, bt2, useNaive, last, chg: fc[1] / last - 1, err: useNaive ? bt2.naive : bt2.holt };
  }
  /* Kenaikan menjelang hari besar: rata-rata 0–21 hari sebelum hari H dibanding rata-rata 36–56 hari sebelumnya */
  function festEffect(k) {
    const D = daily(k);
    return C.hariBesar.map((h) => {
      const H = K.parseDate(h.d), pre = D.filter((x) => { const dd = (H - K.parseDate(x.d)) / 864e5; return dd >= 0 && dd <= 21; }).map((x) => x.p);
      const base = D.filter((x) => { const dd = (H - K.parseDate(x.d)) / 864e5; return dd > 35 && dd <= 56; }).map((x) => x.p);
      return pre.length >= 5 && base.length >= 5 ? { n: h.n, d: h.d, chg: K.mean(pre) / K.mean(base) - 1 } : null;
    }).filter(Boolean);
  }
  const arrow = (x) => x > 0.005 ? '<span class="arrow-up">▲ ' + K.signPct(x) + "</span>" : x < -0.005 ? '<span class="arrow-down">▼ ' + K.signPct(x) + "</span>" : '<span class="muted">■ ' + K.signPct(x) + "</span>";
  function summary(k) {
    const D = daily(k); if (!D.length) return null;
    const last = D[D.length - 1], ld = K.parseDate(last.d);
    const back = (n) => { const lim = K.iso(K.addDays(ld, -n)); const c = D.filter((x) => x.d <= lim); return c.length ? c[c.length - 1].p : null; };
    const in30 = D.filter((x) => x.d > K.iso(K.addDays(ld, -30))).map((x) => x.p);
    const in90 = D.filter((x) => x.d > K.iso(K.addDays(ld, -90))).map((x) => x.p);
    const p7 = back(7), ma30 = K.mean(in30);
    return { last, wk: p7 ? last.p / p7 - 1 : null, ma30, dev: last.p / ma30 - 1, min90: Math.min(...in90), max90: Math.max(...in90), n: D.length };
  }

  /* ---------- Tampilan bantu ---------- */
  const head = (t, sub, extra) => '<div class="app-top"><div><h1>' + t + '</h1><div class="sub">' + sub + "</div></div>" + (extra || "") + "</div>" +
    (S.sample ? '<p class="notice" style="margin-bottom:16px">Sedang memakai <b>data simulasi</b> buatan program, bukan harga PIHPS asli. Unggah data dari bi.go.id/hargapangan di menu Data untuk analisis sungguhan.</p>' : "");
  const needData = () => '<div class="card empty"><p>Belum ada data harga. Masukkan data di menu <b>Data</b> terlebih dahulu.</p><button class="btn" data-tab="data">Ke menu Data</button></div>';
  const comTabs = () => '<div class="com-tabs">' + C.commodities.map((c) => '<button data-com="' + c.id + '" aria-pressed="' + (S.sel === c.id) + '">' + K.esc(c.name) + "</button>").join("") + "</div>";
  const bindCom = (fn) => K.$$("[data-com]").forEach((b) => b.onclick = () => { S.sel = b.dataset.com; save(); fn(); });
  const unit = (k) => COM[k].unit;

  /* ---------- Menu Data ---------- */
  function vData() {
    const per = C.commodities.map((c) => { const D = daily(c.id); return { c, n: D.length, from: D[0] && D[0].d, to: D.length && D[D.length - 1].d, wk: weekly(c.id).length }; });
    const keys = S.prices.map((x) => x.k + x.d), dup = keys.length - new Set(keys).size;
    const bad = S.prices.filter((x) => !(x.p > 0)).length;
    main.innerHTML = head("Data harga", "Unggah data PIHPS atau catat harga belanja sendiri") +
      '<div class="panel-grid two"><div class="card"><h3>Catat harga</h3><form id="fAdd" novalidate><div class="form-grid">' +
      '<div class="field"><label for="aK">Komoditas</label><select id="aK" required>' + C.commodities.map((c) => '<option value="' + c.id + '">' + c.name + "</option>").join("") + "</select></div>" +
      '<div class="field"><label for="aD">Tanggal</label><input id="aD" type="date" required data-type="date" max="' + K.iso(new Date()) + '" value="' + K.iso(new Date()) + '"></div>' +
      '<div class="field"><label for="aP">Harga per satuan (Rp)</label><input id="aP" required data-type="int" min="100" max="1000000" inputmode="numeric" placeholder="45000"></div>' +
      '</div><button class="btn">Simpan harga</button></form></div>' +
      '<div class="card"><h3>Unggah CSV</h3><p class="small muted">Tiga format diterima:<br>1. Panjang: kolom <span class="mono">tanggal, komoditas, harga</span><br>2. Lebar: kolom <span class="mono">tanggal</span> lalu satu kolom per komoditas<br>3. Seperti ekspor PIHPS: kolom pertama nama komoditas, kolom berikutnya tanggal</p>' +
      '<div class="btn-row"><label class="btn sm" style="margin:0">Pilih file CSV<input type="file" id="fCsv" accept=".csv,.txt,text/csv" hidden></label><button class="btn sm soft" id="bSample">Muat data simulasi</button><a class="btn sm ghost" href="https://www.bi.go.id/hargapangan" target="_blank" rel="noopener">Buka PIHPS</a></div>' +
      '<p class="small muted" style="margin-top:10px">File Excel dari PIHPS perlu disimpan sebagai CSV terlebih dahulu (File → Save As → CSV). Pilih Provinsi Jawa Tengah, Kota Semarang, jenis pasar tradisional.</p></div></div>' +
      '<div class="card" style="margin-top:16px"><h3>Pemeriksaan awal data</h3>' +
      K.kpis([{ k: "Baris harga", v: K.num(S.prices.length) }, { k: "Data ganda (tanggal & komoditas sama)", v: K.num(dup) }, { k: "Harga kosong/nol", v: K.num(bad) }, { k: "Syarat model", v: "≥16 minggu", d: "per komoditas" }]) +
      K.table([{ label: "Komoditas", get: (r) => r.c.name }, { label: "Hari tercatat", num: true, get: (r) => K.num(r.n) }, { label: "Minggu", num: true, get: (r) => K.num(r.wk) }, { label: "Dari", get: (r) => r.from ? K.date(r.from) : "-" }, { label: "Sampai", get: (r) => r.to ? K.date(r.to) : "-" }, { label: "Siap diprediksi", html: (r) => r.wk >= 16 ? '<span class="badge ok">Ya</span>' : '<span class="badge warn">Belum</span>' }], per) +
      '<div class="btn-row" style="margin-top:12px">' + (dup || bad ? '<button class="btn sm soft" id="bClean">Bersihkan data ganda dan kosong</button>' : "") + '<button class="btn sm ghost" id="bExp"' + (S.prices.length ? "" : " disabled") + '>Ekspor CSV</button><button class="btn sm danger" id="bClr"' + (S.prices.length ? "" : " disabled") + ">Hapus semua data</button></div></div>" +
      '<div class="card" style="margin-top:16px"><h3>Pengaturan usaha</h3><p class="small muted">Daya simpan dan kebutuhan per minggu dipakai di menu Preskriptif. Angka awal adalah asumsi; sesuaikan dengan dapur Anda.</p>' +
      '<form id="fSet" novalidate><div class="tbl-wrap"><table class="tbl stack setting-tbl"><thead><tr><th>Komoditas</th><th>Daya simpan (hari)</th><th>Kebutuhan per minggu</th></tr></thead><tbody>' +
      C.commodities.map((c) => '<tr><td data-l="Komoditas">' + c.name + '</td><td data-l="Daya simpan"><div class="field" style="margin:0"><input id="ds_' + c.id + '" data-type="int" min="1" max="730" required value="' + S.set[c.id].dayaSimpan + '"></div></td><td data-l="Kebutuhan"><div class="field" style="margin:0"><input id="kb_' + c.id + '" data-type="dec" min="0" max="10000" required value="' + S.set[c.id].kebutuhan + '"> ' + c.unit + "</div></td></tr>").join("") +
      '</tbody></table></div><button class="btn sm" style="margin-top:12px">Simpan pengaturan</button></form></div>';

    K.$("#fAdd").addEventListener("submit", (e) => {
      e.preventDefault(); if (!K.validate(e.target)) return;
      if (S.sample) { S.prices = []; S.sample = false; }
      const k = K.$("#aK").value, d = K.$("#aD").value;
      S.prices = S.prices.filter((x) => !(x.k === k && x.d === d)).concat([{ d, k, p: K.toNum(K.$("#aP").value) }]);
      save(); K.toast("Harga disimpan"); vData();
    });
    K.$("#fCsv").onchange = async (e) => {
      const f = e.target.files[0]; if (!f) return;
      const { header, rows } = K.parseCSV(await K.readFile(f)); const add = [];
      const dateCols = header.slice(1).filter((h) => K.parseDate(h));
      if (dateCols.length >= 2) { // format PIHPS: baris = komoditas, kolom = tanggal
        rows.forEach((o) => { const k = matchCom(o[header[0]]); if (!k) return; dateCols.forEach((h) => { const p = K.toNum(o[h]); if (p > 0) add.push({ d: K.iso(K.parseDate(h)), k, p }); }); });
      } else {
        const dc = header.find((h) => /tanggal|date/.test(h));
        if (!dc) return K.toast("Kolom tanggal tidak ditemukan");
        const kc = header.find((h) => /komoditas|commodity|nama/.test(h)), pc = header.find((h) => /harga|price/.test(h));
        rows.forEach((o) => {
          const d = K.parseDate(o[dc]); if (!d) return;
          if (kc && pc) { const k = matchCom(o[kc]), p = K.toNum(o[pc]); if (k && p > 0) add.push({ d: K.iso(d), k, p }); }
          else header.forEach((h) => { const k = h === dc ? null : matchCom(h); const p = K.toNum(o[h]); if (k && p > 0) add.push({ d: K.iso(d), k, p }); });
        });
      }
      if (!add.length) return K.toast("Tidak ada harga yang dikenali. Periksa nama komoditas dan kolom.");
      if (S.sample) { S.prices = []; S.sample = false; }
      const m = new Map(S.prices.map((x) => [x.k + x.d, x])); add.forEach((x) => m.set(x.k + x.d, x));
      S.prices = [...m.values()]; save(); K.toast(add.length + " harga ditambahkan"); vData();
    };
    K.$("#bSample").onclick = () => { if (S.prices.length && !S.sample && !confirm("Data simulasi akan menggantikan data yang ada. Lanjutkan?")) return; loadSample(); vData(); };
    const bc = K.$("#bClean"); if (bc) bc.onclick = () => { const m = new Map(); S.prices.filter((x) => x.p > 0).forEach((x) => m.set(x.k + x.d, x)); S.prices = [...m.values()]; save(); vData(); };
    K.$("#bExp").onclick = () => K.download("hargapekan_harga.csv", K.toCSV(["tanggal", "komoditas", "harga"], S.prices.slice().sort((a, b) => a.d < b.d ? -1 : 1).map((x) => ({ tanggal: x.d, komoditas: COM[x.k].name, harga: x.p }))));
    K.$("#bClr").onclick = () => { if (confirm("Hapus semua data harga di browser ini?")) { S.prices = []; S.sample = false; save(); vData(); } };
    K.$("#fSet").addEventListener("submit", (e) => {
      e.preventDefault(); if (!K.validate(e.target)) return;
      C.commodities.forEach((c) => { S.set[c.id] = { dayaSimpan: Math.round(K.toNum(K.$("#ds_" + c.id).value)), kebutuhan: K.toNum(K.$("#kb_" + c.id).value) }; });
      save(); K.toast("Pengaturan disimpan");
    });
  }
  function loadSample() { S.prices = window.makeSamplePrices(); S.sample = true; save(); K.toast("Data simulasi dimuat"); }

  /* ---------- Menu Deskriptif ---------- */
  function vDesk() {
    if (!S.prices.length) { main.innerHTML = head("Deskriptif", "Pergerakan harga bahan baku") + needData(); return; }
    const k = S.sel, sm = summary(k), D = daily(k).slice(-180);
    const sums = C.commodities.map((c) => ({ c, s: summary(c.id) })).filter((x) => x.s);
    const p = D.map((x) => x.p), ma7 = K.movingAvg(p, 6), ma30 = K.movingAvg(p, 26);
    main.innerHTML = head("Deskriptif", "Pergerakan harga bahan baku") + comTabs() +
      (!sm ? '<div class="card empty">Belum ada data untuk ' + K.esc(COM[k].name) + ".</div>" :
        K.kpis([
          { k: "Harga terakhir", v: K.rp(sm.last.p), d: K.date(sm.last.d) + " · per " + unit(k) },
          { k: "Perubahan 7 hari", v: K.signPct(sm.wk) },
          { k: "Selisih dari rata-rata 30 hari", v: K.signPct(sm.dev), d: "rata-rata " + K.rp(sm.ma30) },
          { k: "Rentang 90 hari", v: K.rp(sm.min90) + "–" + K.rp(sm.max90).replace("Rp", "") }
        ]) +
        '<div class="card"><h3>' + K.esc(COM[k].name) + " · 180 hari tercatat terakhir</h3>" +
        K.lineChart([{ name: "Harga harian", data: p, color: "#94a3b8", width: 1.4 }, { name: "Rata-rata 7 hari", data: ma7, color: COM[k].color, width: 2.4 }, { name: "Rata-rata 30 hari", data: ma30, color: "#0f172a", width: 1.8, dash: true }], { labels: D.map((x) => K.date(x.d, { day: "numeric", month: "short" })), fmt: (v) => (v / 1000).toFixed(0) + "rb", title: "Harga harian" }) +
        '<p class="small muted">Rata-rata bergerak dihitung dari hari tercatat (hari Minggu dan libur pasar biasanya tidak tercatat): 6 hari tercatat ≈ 1 minggu, 26 hari tercatat ≈ 30 hari.</p></div>') +
      '<div class="card" style="margin-top:16px"><h3>Ringkasan semua komoditas</h3>' +
      K.table([
        { label: "Komoditas", get: (r) => r.c.name }, { label: "Harga terakhir", num: true, get: (r) => K.rp(r.s.last.p) + "/" + r.c.unit },
        { label: "7 hari", num: true, html: (r) => arrow(r.s.wk) }, { label: "vs rata-rata 30 hari", num: true, html: (r) => arrow(r.s.dev) },
        { label: "Status", html: (r) => r.s.dev > 0.1 ? '<span class="badge bad">Di atas biasa</span>' : r.s.dev < -0.05 ? '<span class="badge ok">Di bawah biasa</span>' : '<span class="badge">Wajar</span>' }
      ], sums) + "</div>";
    bindCom(vDesk);
  }

  /* ---------- Menu Diagnostik ---------- */
  function vDiag() {
    if (!S.prices.length) { main.innerHTML = head("Diagnostik", "Kapan dan mengapa harga melonjak") + needData(); return; }
    const k = S.sel, D = daily(k), W = weekly(k);
    if (D.length < 60) { main.innerHTML = head("Diagnostik", "Kapan dan mengapa harga melonjak") + comTabs() + '<div class="card empty">Diagnostik membutuhkan minimal 60 hari data untuk ' + K.esc(COM[k].name) + ".</div>"; bindCom(vDiag); return; }
    const avg = K.mean(D.map((x) => x.p));
    const byM = K.groupBy(D, (x) => K.parseDate(x.d).getMonth());
    const months = [...Array(12).keys()].filter((m) => byM.has(m)).map((m) => ({ label: K.MONTHS[m], value: K.mean(byM.get(m).map((x) => x.p)) / avg, n: new Set(byM.get(m).map((x) => x.d.slice(0, 4))).size }));
    const rainy = D.filter((x) => [10, 11, 0, 1, 2].includes(K.parseDate(x.d).getMonth())).map((x) => x.p), dry = D.filter((x) => [5, 6, 7, 8].includes(K.parseDate(x.d).getMonth())).map((x) => x.p);
    // Menjelang hari besar: rata-rata 3 minggu sebelum hari H dibanding rata-rata minggu ke-8 s.d. ke-5 sebelumnya
    const fest = festEffect(k);
    const chg = W.slice(1).map((x, i) => ({ w: x.w, c: x.p / W[i].p - 1 }));
    const spikes = chg.filter((x) => x.c >= 0.1).sort((a, b) => b.c - a.c).slice(0, 6);
    const vol = C.commodities.map((c) => { const w = weekly(c.id); const r = w.slice(1).map((x, i) => x.p / w[i].p - 1); return { c, sd: r.length > 3 ? K.sd(r) : null, mx: r.length ? Math.max(...r) : null }; }).filter((x) => x.sd != null).sort((a, b) => b.sd - a.sd);

    main.innerHTML = head("Diagnostik", "Kapan dan mengapa harga melonjak") + comTabs() +
      '<div class="panel-grid two"><div class="card"><h3>Pola bulanan ' + K.esc(COM[k].name.toLowerCase()) + "</h3>" +
      K.bars(months.map((m) => ({ label: m.label, value: m.value, color: m.value > 1.05 ? "#b91c1c" : m.value < 0.95 ? "#15803d" : COM[k].color })), { fmt: (v) => "indeks " + v.toFixed(2) }) +
      '<p class="method">Indeks = rata-rata harga bulan itu ÷ rata-rata seluruh data. Di atas 1 berarti biasanya lebih mahal. ' + (months.some((m) => m.n < 2) ? "Sebagian bulan baru punya data satu tahun, jadi polanya belum tentu berulang." : "") + "</p></div>" +
      '<div class="card"><h3>Menjelang hari besar</h3>' +
      (fest.length ? K.table([{ label: "Hari besar", get: (r) => r.n }, { label: "Tanggal", get: (r) => K.date(r.d) }, { label: "Perubahan 3 minggu sebelumnya", num: true, html: (r) => arrow(r.chg) }], fest) +
        '<p class="small" style="margin-top:10px">Rata-rata perubahan: <b>' + K.signPct(K.mean(fest.map((f) => f.chg))) + "</b></p>" : '<p class="empty">Data belum mencakup periode hari besar.</p>') +
      '<p class="method">Membandingkan rata-rata harga 0–21 hari sebelum hari besar dengan rata-rata 36–56 hari sebelumnya.</p>' +
      "<h4>Musim hujan dan kemarau</h4>" + (rainy.length && dry.length ? "<p>Rata-rata Nov–Mar " + K.rp(K.mean(rainy)) + " dibanding Jun–Sep " + K.rp(K.mean(dry)) + " (" + K.signPct(K.mean(rainy) / K.mean(dry) - 1) + ").</p>" : '<p class="muted small">Data belum mencakup kedua musim.</p>') + "</div></div>" +
      '<div class="panel-grid two" style="margin-top:16px"><div class="card"><h3>Lonjakan mingguan ≥ 10%</h3>' +
      K.table([{ label: "Minggu mulai", get: (r) => K.date(r.w) }, { label: "Kenaikan", num: true, html: (r) => arrow(r.c) }, { label: "Dekat hari besar", get: (r) => { const h = C.hariBesar.find((h) => Math.abs((K.parseDate(h.d) - K.parseDate(r.w)) / 864e5) <= 28); return h ? h.n : "-"; } }], spikes, { empty: "Tidak ada lonjakan mingguan 10% atau lebih." }) + "</div>" +
      '<div class="card"><h3>Komoditas paling bergejolak</h3>' + K.bars(vol.map((v) => ({ label: v.c.name, value: v.sd, color: v.c.color })), { fmt: (v) => K.pct(v) }) +
      '<p class="method">Simpangan baku perubahan harga mingguan. Makin besar, makin sulit diperkirakan dan makin penting dipantau.</p></div></div>';
    bindCom(vDiag);
  }

  /* ---------- Menu Prediktif ---------- */
  function vPred() {
    if (!S.prices.length) { main.innerHTML = head("Prediktif", "Arah harga 1–2 minggu ke depan") + needData(); return; }
    const k = S.sel, F = forecast(k);
    let body;
    if (!F) body = '<div class="card empty">Prakiraan membutuhkan minimal 16 minggu data untuk ' + K.esc(COM[k].name) + ".</div>";
    else {
      const T = F.W.slice(-26), y = T.map((x) => x.p), n = y.length;
      const lastW = K.parseDate(T[n - 1].w), labels = T.map((x) => K.date(x.w, { day: "numeric", month: "short" })).concat([1, 2].map((h) => K.date(K.addDays(lastW, 7 * h), { day: "numeric", month: "short" })));
      const fcLine = new Array(n - 1).fill(null).concat([F.last, F.fc[0], F.fc[1]]);
      const se = F.err * F.last;
      const hi = new Array(n - 1).fill(null).concat([F.last, F.fc[0] + 1.96 * se * 0.7, F.fc[1] + 1.96 * se]);
      const lo = new Array(n - 1).fill(null).concat([F.last, F.fc[0] - 1.96 * se * 0.7, F.fc[1] - 1.96 * se]);
      const dir = F.chg >= 0.03 ? "naik" : F.chg <= -0.03 ? "turun" : "relatif stabil";
      body = K.kpis([
        { k: "Rata-rata minggu terakhir", v: K.rp(F.last), d: "minggu mulai " + K.date(F.W[F.W.length - 1].w) },
        { k: "Perkiraan 1 minggu", v: K.rp(F.fc[0]), d: K.signPct(F.fc[0] / F.last - 1) },
        { k: "Perkiraan 2 minggu", v: K.rp(F.fc[1]), d: K.signPct(F.chg) + " · " + dir },
        { k: "Rata-rata galat uji mundur", v: K.pct(F.err), d: F.err > 0.1 ? "keyakinan rendah" : F.err > 0.05 ? "keyakinan sedang" : "keyakinan cukup" }
      ]) +
        '<div class="card"><h3>Harga mingguan dan perkiraan · ' + K.esc(COM[k].name) + "</h3>" +
        K.lineChart([{ name: "Rata-rata mingguan", data: y.concat([null, null]), color: COM[k].color, width: 2.4 }, { name: "Perkiraan", data: fcLine, color: "#0f172a", dash: true, width: 2.2 }], { labels, band: { hi, lo, color: COM[k].color }, fmt: (v) => (v / 1000).toFixed(0) + "rb", markLast: false, title: "Perkiraan harga" }) +
        '<p class="small muted">Area berwarna adalah rentang kira-kira 95% berdasarkan galat uji mundur. Harga bisa keluar dari rentang ini karena kebijakan atau kejadian yang tidak ada dalam pola data.</p></div>' +
        '<div class="card" style="margin-top:16px"><h3>Evaluasi model</h3>' +
        K.table([{ label: "Model", get: (r) => r.m }, { label: "Galat 1 minggu (MAPE)", num: true, get: (r) => K.pct(r.e1) }, { label: "Galat 2 minggu (MAPE)", num: true, get: (r) => K.pct(r.e2) }, { label: "Dipakai", html: (r) => r.u ? '<span class="badge ok">Ya</span>' : "" }],
          [{ m: "Holt (tren linear, α=" + F.m.alpha.toFixed(1) + ", β=" + F.m.beta.toFixed(2) + ")", e1: F.bt1.holt, e2: F.bt2.holt, u: !F.useNaive }, { m: "Naif (harga minggu lalu)", e1: F.bt1.naive, e2: F.bt2.naive, u: F.useNaive }]) +
        '<p class="method">Uji mundur pada ' + F.bt2.n + " minggu terakhir: model dilatih hanya dengan data sebelum minggu yang diuji, lalu tebakannya dibandingkan dengan harga sebenarnya. Model Holt hanya dipakai bila galatnya lebih kecil daripada model naif. Minggu berjalan yang belum lengkap tidak ikut dilatih.</p></div>";
    }
    const all = C.commodities.map((c) => ({ c, f: forecast(c.id) })).filter((x) => x.f);
    main.innerHTML = head("Prediktif", "Arah harga 1–2 minggu ke depan") + comTabs() + body +
      (all.length ? '<div class="card" style="margin-top:16px"><h3>Semua komoditas</h3>' + K.table([{ label: "Komoditas", get: (r) => r.c.name }, { label: "Minggu terakhir", num: true, get: (r) => K.rp(r.f.last) }, { label: "Perkiraan 2 minggu", num: true, get: (r) => K.rp(r.f.fc[1]) }, { label: "Arah", num: true, html: (r) => arrow(r.f.chg) }, { label: "Galat", num: true, get: (r) => K.pct(r.f.err) }], all) + "</div>" : "");
    bindCom(vPred);
  }

  /* ---------- Menu Preskriptif ---------- */
  function plan(c) {
    const f = forecast(c.id); if (!f) return null;
    const st = S.set[c.id], weeksStock = Math.min(C.maksMingguStok, Math.floor(st.dayaSimpan / 7));
    // Sinyal diagnostik: hari besar dalam 3 minggu ke depan dan riwayat kenaikan menjelang hari besar
    const lastD = K.parseDate(daily(c.id).slice(-1)[0].d);
    const next = C.hariBesar.find((h) => { const dd = (K.parseDate(h.d) - lastD) / 864e5; return dd > 0 && dd <= 28; });
    const fe = festEffect(c.id), festRise = fe.length >= 2 ? K.mean(fe.map((x) => x.chg)) : null;
    const festSignal = next && festRise != null && festRise >= C.naikBatas && festRise > f.chg;
    const chg = festSignal ? festRise : f.chg;
    const why = festSignal ? "Menjelang " + next.n + ", harga biasanya naik " + K.signPct(festRise) + " (rata-rata " + fe.length + " hari besar sebelumnya). " : "";
    let dec, qty, note, saving = 0;
    if (chg >= C.naikBatas && weeksStock >= 2) {
      dec = "A"; qty = st.kebutuhan * weeksStock;
      saving = st.kebutuhan * (weeksStock - 1) * f.last * chg;
      note = why + (festSignal ? "" : "Harga diperkirakan naik " + K.signPct(chg) + ". ") + "Bahan tahan " + st.dayaSimpan + " hari, jadi aman distok untuk " + weeksStock + " minggu.";
    } else if (chg >= C.naikBatas) {
      dec = "B"; qty = st.kebutuhan;
      note = why + "Harga cenderung naik, tetapi bahan hanya tahan " + st.dayaSimpan + " hari sehingga tidak bisa distok. Beli seperlunya dan cari pemasok alternatif.";
    } else if (f.chg <= C.turunBatas) {
      dec = "C"; qty = st.kebutuhan * 3 / 7;
      saving = (st.kebutuhan - qty) * (f.last - f.fc[0]);
      note = "Harga diperkirakan turun " + K.signPct(f.chg) + ". Beli untuk 2–3 hari saja, sisanya tunda ke minggu depan.";
    } else {
      dec = "B"; qty = st.kebutuhan; note = "Perubahan harga diperkirakan kecil (" + K.signPct(f.chg) + "). Beli sesuai kebutuhan mingguan.";
    }
    return { c, f, chg, festSignal, dec, qty, cost: qty * f.last, saving: Math.max(0, saving), note, low: f.err > 0.1 && !festSignal };
  }
  function vPres() {
    if (!S.prices.length) { main.innerHTML = head("Preskriptif", "Rencana belanja minggu ini") + needData(); return; }
    const P = C.commodities.map(plan).filter(Boolean);
    if (!P.length) { main.innerHTML = head("Preskriptif", "Rencana belanja minggu ini") + '<div class="card empty">Rekomendasi membutuhkan minimal 16 minggu data per komoditas.</div>'; return; }
    const sel = P.find((p) => p.c.id === S.sel) || P[0];
    const L = { A: "Membeli lebih banyak sekarang", B: "Membeli seperlunya", C: "Menunda pembelian" };
    main.innerHTML = head("Preskriptif", "Rencana belanja minggu ini") +
      K.kpis([{ k: "Perkiraan belanja minggu ini", v: K.rp(K.sum(P.map((p) => p.cost))), d: "dengan harga pasar terakhir" }, { k: "Perkiraan selisih biaya", v: K.rp(K.sum(P.map((p) => p.saving))), d: "dibanding membeli rutin" }, { k: "Disarankan stok", v: P.filter((p) => p.dec === "A").length + " bahan" }, { k: "Disarankan tunda", v: P.filter((p) => p.dec === "C").length + " bahan" }]) +
      comTabs() +
      '<div class="panel-grid wide"><div class="card"><h3>Keputusan untuk ' + K.esc(sel.c.name.toLowerCase()) + '</h3><div class="decision">' +
      ["A", "B", "C"].map((d) => '<div class="opt' + (sel.dec === d ? " pick" : "") + '"><b class="l">' + d + "</b><div><b>" + L[d] + "</b>" + (sel.dec === d ? '<br><span class="small">' + K.esc(sel.note) + '</span><br><span class="badge ok">Disarankan</span>' + (sel.low ? ' <span class="badge warn">Keyakinan rendah</span>' : "") : "") + "</div></div>").join("") +
      "</div></div>" +
      '<div class="card"><h3>Jumlah beli</h3><p style="font-size:1.8rem;font-weight:800;margin:0;font-family:var(--font-head)">' + K.num(sel.qty, 1) + " " + sel.c.unit + '</p><p class="muted">± ' + K.rp(sel.cost) + " dengan harga " + K.rp(sel.f.last) + "/" + sel.c.unit + "</p>" +
      '<p class="small">Kebutuhan ' + K.num(S.set[sel.c.id].kebutuhan, 1) + " " + sel.c.unit + "/minggu · daya simpan " + S.set[sel.c.id].dayaSimpan + ' hari</p><button class="btn sm soft" data-tab="data">Ubah kebutuhan</button></div></div>' +
      '<div class="card" style="margin-top:16px"><h3>Rencana belanja semua bahan</h3>' +
      K.table([{ label: "Bahan", get: (r) => r.c.name }, { label: "Arah 2 minggu", num: true, html: (r) => arrow(r.chg) + (r.festSignal ? '<span class="src">pola hari besar</span>' : "") }, { label: "Keputusan", html: (r) => '<span class="badge ' + (r.dec === "A" ? "bad" : r.dec === "C" ? "ok" : "") + '">' + r.dec + " · " + L[r.dec] + "</span>" + (r.low ? ' <span class="badge warn">keyakinan rendah</span>' : "") }, { label: "Jumlah", num: true, get: (r) => K.num(r.qty, 1) + " " + r.c.unit }, { label: "Perkiraan biaya", num: true, get: (r) => K.rp(r.cost) }], P) +
      '<div class="btn-row" style="margin-top:12px"><button class="btn sm" id="bCopy">Salin daftar belanja</button></div>' +
      '<p class="method">Aturan: bila perkiraan 2 minggu naik ≥ ' + K.pct(C.naikBatas, 0) + " dan bahan tahan ≥ 14 hari → stok untuk min(daya simpan, " + C.maksMingguStok + " minggu). Bila naik tetapi bahan cepat rusak → beli seperlunya. Bila turun ≤ " + K.pct(-C.turunBatas, 0) + " → beli untuk 2–3 hari dan tunda sisanya. Bila ada hari besar dalam 4 minggu dan riwayat (minimal 2 hari besar) menunjukkan kenaikan ≥ " + K.pct(C.naikBatas, 0) + ", kenaikan historis itu dipakai sebagai perkiraan arah. Selisih biaya adalah perkiraan, dihitung dari harga pasar tradisional yang bisa berbeda dengan harga pemasok Anda.</p></div>";
    bindCom(vPres);
    K.$("#bCopy").onclick = () => {
      const t = "Daftar belanja minggu ini (HargaPekan)\n" + P.map((p) => "- " + p.c.name + ": " + K.num(p.qty, 1) + " " + p.c.unit + " (" + L[p.dec].toLowerCase() + ")").join("\n");
      navigator.clipboard.writeText(t).then(() => K.toast("Daftar belanja tersalin"), () => K.toast("Gagal menyalin"));
    };
  }

  const VIEWS = { data: vData, deskriptif: vDesk, diagnostik: vDiag, prediktif: vPred, preskriptif: vPres };
  if (new URLSearchParams(location.search).get("contoh") && !S.prices.length) loadSample();
  K.shell({ mark: "H", name: "HargaPekan", render: (id) => VIEWS[id]() });
})();
