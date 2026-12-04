/* Ulasin: dasbor analitik ulasan untuk prioritas perbaikan penjual marketplace.
   Alur: Data → Deskriptif → Diagnostik → Prediktif → Preskriptif.
   Semua perhitungan berjalan di browser; data disimpan di localStorage. */
(function () {
  const C = window.CONFIG, K = Kit;
  const CATS = Object.keys(C.categories);
  const db = K.store("ulasin_data_v1");
  let S = db.get({ reviews: [], weights: { freq: 50, impact: 30, urgent: 20 }, period: "all", sample: false });
  const save = () => db.set(S);
  const main = K.$("#main");
  let showN = 60, filter = "semua";

  /* ---------- Pengolahan teks ---------- */
  const SLANG = { gak: "tidak", ga: "tidak", gk: "tidak", nggak: "tidak", enggak: "tidak", tdk: "tidak", tak: "tidak", engga: "tidak", bgt: "banget", brg: "barang", udh: "sudah", sdh: "sudah", udah: "sudah", blm: "belum", krn: "karena", dgn: "dengan", yg: "yang", sy: "saya", aja: "saja", dr: "dari", trs: "terus", jg: "juga", bln: "bulan", hr: "hari", sm: "sama", bngt: "banget", mantul: "mantap", ori: "original" };
  const STOP = new Set("yang dan di ke dari ini itu dengan untuk pada juga saya aku kami kita sudah saja ada karena jadi atau tapi tetapi sih kok deh nya lah kah pun bisa akan sangat banget sekali lagi masih agak cuma hanya terus sama buat oleh dalam seperti waktu kalau kalo jika ya iya the".split(" "));
  function tokens(text) {
    const w = String(text).toLowerCase().replace(/[^a-z0-9\s]/g, " ").split(/\s+/).filter(Boolean).map((x) => SLANG[x] || x);
    const out = [];
    for (let i = 0; i < w.length; i++) {
      if (w[i] === "tidak" && w[i + 1]) { out.push("tidak_" + w[i + 1]); continue; }
      if (!STOP.has(w[i]) && w[i].length > 1) out.push(w[i]);
    }
    return out;
  }
  function ruleCat(text) {
    const t = " " + String(text).toLowerCase() + " ", tk = new Set(tokens(text).concat(String(text).toLowerCase().split(/[^a-z]+/)));
    let best = "lainnya", bestN = 0;
    CATS.forEach((c) => { const n = C.categories[c].words.filter((w) => w.includes(" ") ? t.includes(w) : tk.has(w)).length; if (n > bestN) { best = c; bestN = n; } });
    return best;
  }
  const isUrgent = (text) => { const t = String(text).toLowerCase(); return C.urgentWords.some((w) => t.includes(w)); };
  const sentOfRating = (r) => r == null ? null : r <= 2 ? "negatif" : r === 3 ? "netral" : "positif";

  /* ---------- Naive Bayes multinomial ---------- */
  function nbTrain(docs, labels) {
    const m = { classes: {}, vocab: new Set(), n: docs.length };
    docs.forEach((d, i) => {
      const c = labels[i]; const k = m.classes[c] || (m.classes[c] = { docs: 0, words: {}, total: 0 });
      k.docs++; d.forEach((w) => { k.words[w] = (k.words[w] || 0) + 1; k.total++; m.vocab.add(w); });
    });
    return m;
  }
  function nbPredict(m, d) {
    const V = m.vocab.size || 1; let best = null, bestS = -Infinity; const scores = {};
    Object.keys(m.classes).forEach((c) => {
      const k = m.classes[c]; let s = Math.log(k.docs / m.n);
      d.forEach((w) => { if (m.vocab.has(w)) s += Math.log(((k.words[w] || 0) + 1) / (k.total + V)); });
      scores[c] = s; if (s > bestS) { bestS = s; best = c; }
    });
    const mx = Math.max(...Object.values(scores)), ex = Object.fromEntries(Object.entries(scores).map(([c, s]) => [c, Math.exp(s - mx)]));
    const tot = K.sum(Object.values(ex));
    return { label: best, prob: ex[best] / tot };
  }
  function crossVal(docs, labels, folds) {
    const idx = docs.map((_, i) => i), r = K.rng(42);
    for (let i = idx.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [idx[i], idx[j]] = [idx[j], idx[i]]; }
    const f = Math.min(folds, docs.length), pred = new Array(docs.length);
    for (let k = 0; k < f; k++) {
      const test = idx.filter((_, i) => i % f === k), train = idx.filter((_, i) => i % f !== k);
      const m = nbTrain(train.map((i) => docs[i]), train.map((i) => labels[i]));
      test.forEach((i) => { pred[i] = nbPredict(m, docs[i]).label; });
    }
    const acc = K.mean(labels.map((l, i) => l === pred[i] ? 1 : 0));
    const counts = {}; labels.forEach((l) => { counts[l] = (counts[l] || 0) + 1; });
    const baseline = Math.max(...Object.values(counts)) / labels.length;
    return { acc, pred, baseline };
  }

  /* ---------- Analisis utama ---------- */
  function analyze() {
    const R = S.reviews.map((r) => Object.assign({}, r, { tok: tokens(r.text) }));
    // Model sentimen: dilatih dari ulasan yang punya rating, dipakai untuk ulasan tanpa rating
    const rated = R.filter((r) => r.rating != null);
    let sentModel = null, sentCV = null;
    if (rated.length >= 10 && new Set(rated.map((r) => sentOfRating(r.rating))).size >= 2) {
      sentModel = nbTrain(rated.map((r) => r.tok), rated.map((r) => sentOfRating(r.rating)));
      sentCV = crossVal(rated.map((r) => r.tok), rated.map((r) => sentOfRating(r.rating)), 5);
    }
    R.forEach((r) => {
      r.sent = sentOfRating(r.rating); r.sentSrc = "rating";
      if (!r.sent) { if (sentModel) { r.sent = nbPredict(sentModel, r.tok).label; r.sentSrc = "model"; } else { r.sent = "netral"; r.sentSrc = "default"; } }
    });
    // Model kategori: dilatih dari label manual keluhan (bukan "lainnya")
    const manual = R.filter((r) => r.catSrc === "manual" && r.cat !== "lainnya");
    const perClass = {}; manual.forEach((r) => { perClass[r.cat] = (perClass[r.cat] || 0) + 1; });
    const ready = manual.length >= 10 && Object.values(perClass).filter((n) => n >= 3).length >= 2;
    let catModel = null, catCV = null;
    if (ready) {
      catModel = nbTrain(manual.map((r) => r.tok), manual.map((r) => r.cat));
      catCV = crossVal(manual.map((r) => r.tok), manual.map((r) => r.cat), 5);
    }
    R.forEach((r) => {
      if (r.catSrc === "manual") { r.catUsed = r.cat; r.catUsedSrc = "manual"; return; }
      const rule = ruleCat(r.text);
      if (catModel && rule !== "lainnya") { const p = nbPredict(catModel, r.tok); r.catUsed = p.label; r.catProb = p.prob; r.catUsedSrc = "model"; }
      else { r.catUsed = rule; r.catUsedSrc = "aturan"; }
    });
    return { R, sentModel, sentCV, catModel, catCV, manual, perClass, ready };
  }
  const complaints = (R) => R.filter((r) => r.sent === "negatif");

  /* ---------- Tampilan bantu ---------- */
  const catLabel = (c) => c === "lainnya" ? "Lainnya" : C.categories[c].label;
  const catColor = (c) => c === "lainnya" ? "#64748b" : C.categories[c].color;
  const chip = (c) => '<span class="chip-cat" style="background:' + catColor(c) + '">' + K.esc(catLabel(c)) + "</span>";
  const stars = (r) => r == null ? '<span class="muted">-</span>' : '<span style="color:#f59e0b">' + "★".repeat(r) + '</span><span style="color:#cbd5e1">' + "★".repeat(5 - r) + "</span>";
  const sentBadge = (s) => '<span class="badge ' + (s === "negatif" ? "bad" : s === "positif" ? "ok" : "warn") + '">' + s + "</span>";
  const head = (title, sub, extra) => '<div class="app-top"><div><h1>' + title + '</h1><div class="sub">' + sub + "</div></div>" + (extra || "") + "</div>" +
    (S.sample ? '<p class="notice" style="margin-bottom:16px">Sedang memakai <b>ulasan contoh buatan tim</b>, bukan data asli toko. Hapus data contoh sebelum memasukkan ulasan toko Anda.</p>' : "");
  const needData = () => '<div class="card empty"><p>Belum ada ulasan. Masukkan data di menu <b>Data</b> terlebih dahulu.</p><button class="btn" data-tab="data">Ke menu Data</button></div>';

  /* ---------- Menu Data ---------- */
  function vData() {
    const A = analyze(), R = A.R;
    const texts = R.map((r) => r.text.trim().toLowerCase());
    const dup = texts.length - new Set(texts).size;
    const noRating = R.filter((r) => r.rating == null).length, noDate = R.filter((r) => !r.date).length;
    let rows = R;
    if (filter === "negatif") rows = R.filter((r) => r.sent === "negatif");
    if (filter === "belum") rows = R.filter((r) => r.catSrc !== "manual" && r.sent === "negatif");
    if (filter === "manual") rows = R.filter((r) => r.catSrc === "manual");
    const shown = rows.slice(0, showN);

    main.innerHTML = head("Data ulasan", "Masukkan, periksa, dan beri label ulasan toko") +
      '<div class="panel-grid two">' +
      '<div class="card"><h3>Tambah ulasan</h3><form id="fAdd" novalidate><div class="form-grid">' +
      '<div class="field"><label for="aR">Rating</label><select id="aR"><option value="">Tanpa rating</option>' + [5, 4, 3, 2, 1].map((n) => '<option value="' + n + '">' + n + " bintang</option>").join("") + "</select></div>" +
      '<div class="field"><label for="aD">Tanggal</label><input id="aD" type="date" data-type="date" max="' + K.iso(new Date()) + '"></div></div>' +
      '<div class="field"><label for="aT">Isi ulasan</label><textarea id="aT" required minlength="5" maxlength="1000" style="min-height:80px" placeholder="Contoh: barang sampai tapi kardusnya penyok"></textarea></div>' +
      '<button class="btn">Tambah</button></form></div>' +
      '<div class="card"><h3>Tempel atau unggah banyak ulasan</h3><div class="field"><label for="bulk">Satu ulasan per baris. Awali dengan rating dan tanda | bila ada.</label><textarea id="bulk" style="min-height:80px" placeholder="2 | Pengiriman lama sekali\n5 | Barang bagus sesuai foto"></textarea></div>' +
      '<div class="btn-row"><button class="btn sm" id="bBulk">Tambahkan</button><label class="btn sm ghost" style="margin:0">Unggah CSV<input type="file" id="fCsv" accept=".csv,.txt,text/csv" hidden></label>' +
      '<button class="btn sm soft" id="bSample">Muat ulasan contoh</button></div>' +
      '<p class="small muted" style="margin:10px 0 0">Kolom CSV yang dikenali: <span class="mono">ulasan / review / teks / customer review</span>, <span class="mono">rating / customer rating</span>, <span class="mono">tanggal</span>, dan opsional <span class="mono">kategori</span>. Hapus nama akun pembeli sebelum mengunggah.</p></div></div>' +

      '<div class="card" style="margin-top:16px"><h3>Pemeriksaan awal data</h3>' +
      K.kpis([{ k: "Jumlah ulasan", v: K.num(R.length) }, { k: "Data ganda (isi sama)", v: K.num(dup) }, { k: "Tanpa rating", v: K.num(noRating), d: noRating ? "sentimen ditebak model" : "" }, { k: "Tanpa tanggal", v: K.num(noDate), d: noDate ? "tidak ikut tren mingguan" : "" }]) +
      '<div class="btn-row">' + (dup ? '<button class="btn sm soft" id="bDedup">Hapus data ganda</button>' : "") + '<button class="btn sm ghost" id="bExp"' + (R.length ? "" : " disabled") + '>Ekspor CSV berlabel</button><button class="btn sm danger" id="bClr"' + (R.length ? "" : " disabled") + ">Hapus semua data</button></div></div>" +

      '<div class="card" style="margin-top:16px"><div class="app-top" style="margin-bottom:8px"><h3 style="margin:0">Daftar ulasan</h3><select id="flt" style="width:auto">' +
      [["semua", "Semua"], ["negatif", "Keluhan (negatif)"], ["belum", "Keluhan belum diperiksa"], ["manual", "Sudah diperiksa manual"]].map(([v, l]) => '<option value="' + v + '"' + (filter === v ? " selected" : "") + ">" + l + "</option>").join("") + "</select></div>" +
      '<p class="small muted">Ubah kategori pada ulasan yang labelnya keliru. Label yang Anda ubah tercatat sebagai <b>manual</b> dan dipakai melatih model di menu Prediktif.</p>' +
      K.table([
        { label: "Rating", html: (r) => stars(r.rating) },
        { label: "Ulasan", html: (r) => '<div class="rv-text">' + K.esc(r.text) + '</div><span class="src">' + (r.date ? K.date(r.date) : "tanpa tanggal") + "</span>" },
        { label: "Sentimen", html: (r) => sentBadge(r.sent) + (r.sentSrc === "model" ? '<span class="src">tebakan model</span>' : "") },
        { label: "Kategori", html: (r) => '<select class="cat-sel" data-id="' + r.id + '">' + CATS.concat(["lainnya"]).map((c) => '<option value="' + c + '"' + (r.catUsed === c ? " selected" : "") + ">" + catLabel(c) + "</option>").join("") + '</select><span class="src">sumber: ' + r.catUsedSrc + "</span>" },
        { label: "", html: (r) => '<button class="btn sm ghost" data-del="' + r.id + '" aria-label="Hapus">Hapus</button>' }
      ], shown, { empty: "Belum ada ulasan pada filter ini." }) +
      (rows.length > showN ? '<div style="text-align:center;margin-top:12px"><button class="btn sm soft" id="bMore">Tampilkan lebih banyak (' + (rows.length - showN) + " lagi)</button></div>" : "") + "</div>";

    K.$("#fAdd").addEventListener("submit", (e) => {
      e.preventDefault(); if (!K.validate(e.target)) return;
      if (S.sample) { S.reviews = []; S.sample = false; }
      S.reviews.unshift({ id: K.uid(), rating: K.$("#aR").value ? +K.$("#aR").value : null, text: K.$("#aT").value.trim(), date: K.$("#aD").value || "", cat: null, catSrc: null });
      save(); K.toast("Ulasan ditambahkan"); vData();
    });
    K.$("#bBulk").onclick = () => {
      const lines = K.$("#bulk").value.split(/\n/).map((l) => l.trim()).filter((l) => l.length >= 5);
      if (!lines.length) return K.toast("Tidak ada baris yang bisa ditambahkan");
      if (S.sample) { S.reviews = []; S.sample = false; }
      lines.forEach((l) => { const m = l.match(/^([1-5])\s*\|\s*(.+)$/); S.reviews.push({ id: K.uid(), rating: m ? +m[1] : null, text: m ? m[2] : l, date: "", cat: null, catSrc: null }); });
      save(); K.toast(lines.length + " ulasan ditambahkan"); vData();
    };
    K.$("#fCsv").onchange = async (e) => {
      const f = e.target.files[0]; if (!f) return;
      const { header, rows: rr } = K.parseCSV(await K.readFile(f));
      const pick = (names) => header.find((h) => names.includes(h));
      const tc = pick(["ulasan", "review", "teks", "text", "customer review", "isi ulasan", "komentar"]);
      if (!tc) return K.toast("Kolom isi ulasan tidak ditemukan");
      const rc = pick(["rating", "customer rating", "bintang", "nilai"]), dc = pick(["tanggal", "date", "waktu"]), kc = pick(["kategori", "category_label", "label kategori"]);
      if (S.sample) { S.reviews = []; S.sample = false; }
      let n = 0;
      rr.forEach((o) => {
        const t = (o[tc] || "").trim(); if (t.length < 3) return;
        let rt = rc ? Math.round(K.toNum(o[rc])) : NaN; rt = rt >= 1 && rt <= 5 ? rt : null;
        const d = dc ? K.parseDate(o[dc]) : null;
        const kc2 = kc && CATS.concat(["lainnya"]).includes((o[kc] || "").toLowerCase()) ? o[kc].toLowerCase() : null;
        S.reviews.push({ id: K.uid(), rating: rt, text: t, date: d ? K.iso(d) : "", cat: kc2, catSrc: kc2 ? "manual" : null }); n++;
      });
      save(); K.toast(n + " ulasan dari CSV ditambahkan"); vData();
    };
    K.$("#bSample").onclick = () => {
      if (S.reviews.length && !S.sample && !confirm("Data contoh akan menggantikan ulasan yang sudah ada. Lanjutkan?")) return;
      loadSample(); vData();
    };
    const bd = K.$("#bDedup"); if (bd) bd.onclick = () => { const seen = new Set(); S.reviews = S.reviews.filter((r) => { const k = r.text.trim().toLowerCase(); if (seen.has(k)) return false; seen.add(k); return true; }); save(); vData(); };
    K.$("#bExp").onclick = () => K.download("ulasin_ulasan_berlabel.csv", K.toCSV(["tanggal", "rating", "ulasan", "sentimen", "kategori", "sumber_label"], R.map((r) => ({ tanggal: r.date, rating: r.rating == null ? "" : r.rating, ulasan: r.text, sentimen: r.sent, kategori: r.catUsed, sumber_label: r.catUsedSrc }))));
    K.$("#bClr").onclick = () => { if (confirm("Hapus semua ulasan di browser ini?")) { S.reviews = []; S.sample = false; save(); vData(); } };
    K.$("#flt").onchange = (e) => { filter = e.target.value; showN = 60; vData(); };
    const bm = K.$("#bMore"); if (bm) bm.onclick = () => { showN += 60; vData(); };
    K.$$(".cat-sel").forEach((s) => s.onchange = () => { const r = S.reviews.find((x) => x.id === s.dataset.id); r.cat = s.value; r.catSrc = "manual"; save(); K.toast("Label disimpan sebagai manual"); });
    K.$$("[data-del]").forEach((b) => b.onclick = () => { S.reviews = S.reviews.filter((x) => x.id !== b.dataset.del); save(); vData(); });
  }
  function loadSample() {
    const today = new Date();
    S.reviews = window.SAMPLE_REVIEWS.map(([rt, t, d, c]) => ({ id: K.uid(), rating: rt, text: t, date: K.iso(K.addDays(today, -d)), cat: c || null, catSrc: c ? "manual" : null }));
    S.sample = true; save(); K.toast("Ulasan contoh dimuat");
  }

  /* ---------- Menu Deskriptif ---------- */
  function vDesk() {
    if (!S.reviews.length) { main.innerHTML = head("Deskriptif", "Apa yang terjadi pada ulasan toko") + needData(); return; }
    const A = analyze(), R = A.R, N = complaints(R);
    const cnt = (arr, f) => { const o = {}; arr.forEach((x) => { const k = f(x); o[k] = (o[k] || 0) + 1; }); return o; };
    const sc = cnt(R, (r) => r.sent), cc = cnt(N, (r) => r.catUsed);
    const rated = R.filter((r) => r.rating != null);
    const top = Object.entries(cc).sort((a, b) => b[1] - a[1])[0];
    // Tren mingguan keluhan
    const dated = R.filter((r) => r.date).sort((a, b) => a.date < b.date ? -1 : 1);
    let trend = "";
    if (dated.length >= 5) {
      const wk = (d) => { const x = K.parseDate(d); x.setDate(x.getDate() - ((x.getDay() + 6) % 7)); return K.iso(x); };
      const weeks = [...new Set(dated.map((r) => wk(r.date)))].sort();
      const tot = weeks.map((w) => dated.filter((r) => wk(r.date) === w).length);
      const neg = weeks.map((w) => dated.filter((r) => wk(r.date) === w && r.sent === "negatif").length);
      trend = '<div class="card" style="margin-top:16px"><h3>Jumlah ulasan per minggu</h3>' + K.lineChart([{ name: "Semua ulasan", data: tot, color: "#94a3b8" }, { name: "Keluhan (negatif)", data: neg, color: "#b91c1c", width: 2.5 }], { labels: weeks.map((w) => K.date(w, { day: "numeric", month: "short" })), zero: true, title: "Tren ulasan mingguan" }) + "</div>";
    }
    main.innerHTML = head("Deskriptif", "Apa yang terjadi pada ulasan toko") +
      K.kpis([
        { k: "Total ulasan", v: K.num(R.length) },
        { k: "Ulasan negatif", v: K.pct(N.length / R.length), d: K.num(N.length) + " keluhan" },
        { k: "Rating rata-rata", v: rated.length ? K.num(K.mean(rated.map((r) => r.rating)), 2) : "-", d: K.num(rated.length) + " ulasan berating" },
        { k: "Keluhan terbanyak", v: top ? catLabel(top[0]) : "-", d: top ? K.pct(top[1] / N.length) + " dari keluhan" : "" }
      ]) +
      '<div class="panel-grid two">' +
      '<div class="card"><h3>Sentimen</h3>' + K.bars(["positif", "netral", "negatif"].map((s) => ({ label: s[0].toUpperCase() + s.slice(1), value: sc[s] || 0, color: s === "negatif" ? "#b91c1c" : s === "positif" ? "#15803d" : "#a16207" })), { fmt: (v) => K.num(v) + " (" + K.pct(v / R.length) + ")" }) +
      '<p class="small muted">Sentimen ditentukan dari rating: 1–2 negatif, 3 netral, 4–5 positif. Ulasan tanpa rating ditebak oleh model.</p></div>' +
      '<div class="card"><h3>Kategori keluhan</h3>' + (N.length ? K.bars(CATS.concat(["lainnya"]).map((c) => ({ label: catLabel(c), value: cc[c] || 0, color: catColor(c) })), { fmt: (v) => K.num(v) + " (" + K.pct(v / N.length) + ")" }) : '<p class="empty">Belum ada ulasan negatif.</p>') + "</div>" +
      '<div class="card"><h3>Sebaran rating</h3>' + K.bars([5, 4, 3, 2, 1].map((n) => ({ label: n + " bintang", value: rated.filter((r) => r.rating === n).length, color: "#f59e0b" })), { fmt: (v) => K.num(v) }) + "</div>" +
      '<div class="card"><h3>Keluhan terbaru</h3>' + K.table([{ label: "Rating", html: (r) => stars(r.rating) }, { label: "Ulasan", html: (r) => K.esc(r.text) }, { label: "Kategori", html: (r) => chip(r.catUsed) }], N.slice().sort((a, b) => (b.date || "") < (a.date || "") ? -1 : 1).slice(0, 5)) + "</div>" +
      "</div>" + trend;
  }

  /* ---------- Menu Diagnostik ---------- */
  function vDiag() {
    if (!S.reviews.length) { main.innerHTML = head("Diagnostik", "Mengapa rating turun") + needData(); return; }
    const A = analyze(), R = A.R.filter((r) => r.rating != null);
    const cats = CATS.concat(["lainnya"]);
    const rowsX = cats.map((c) => {
      const g = R.filter((r) => r.catUsed === c);
      const o = { c, n: g.length, avg: g.length ? K.mean(g.map((r) => r.rating)) : NaN, low: g.filter((r) => r.rating <= 2).length };
      [1, 2, 3, 4, 5].forEach((k) => { o["r" + k] = g.filter((r) => r.rating === k).length; });
      return o;
    }).filter((o) => o.n);
    const low = R.filter((r) => r.rating <= 2);
    // Kata yang paling sering muncul di ulasan negatif per kategori
    const topWords = (arr) => { const f = {}; arr.forEach((r) => new Set(r.tok).forEach((w) => { f[w] = (f[w] || 0) + 1; })); return Object.entries(f).sort((a, b) => b[1] - a[1]).slice(0, 6); };
    // Ulasan negatif yang menyentuh lebih dari satu kategori
    const multi = complaints(A.R).filter((r) => CATS.filter((c) => C.categories[c].words.some((w) => r.tok.includes(w) || r.text.toLowerCase().includes(" " + w + " "))).length >= 2);
    const urg = complaints(A.R).filter((r) => isUrgent(r.text));

    main.innerHTML = head("Diagnostik", "Kategori keluhan apa yang paling sering datang bersama rating rendah") +
      '<div class="card"><h3>Tabulasi silang kategori dan rating</h3>' +
      (R.length ? K.table([
        { label: "Kategori", html: (o) => chip(o.c) },
        { label: "★1", num: true, key: "r1" }, { label: "★2", num: true, key: "r2" }, { label: "★3", num: true, key: "r3" }, { label: "★4", num: true, key: "r4" }, { label: "★5", num: true, key: "r5" },
        { label: "Rating rata-rata", num: true, get: (o) => K.num(o.avg, 2) },
        { label: "Porsi dari rating 1–2", num: true, get: (o) => low.length ? K.pct(o.low / low.length) : "-" }
      ], rowsX) : '<p class="empty">Diagnostik membutuhkan ulasan yang memiliki rating.</p>') +
      '<p class="method">Kolom terakhir menjawab: dari seluruh ulasan berbintang 1 dan 2, berapa persen yang termasuk kategori ini. Kategori ditentukan dari label manual, model, atau kata kunci (lihat sumber label di menu Data).</p></div>' +
      '<div class="panel-grid two" style="margin-top:16px">' +
      '<div class="card"><h3>Kata yang sering muncul di keluhan</h3>' + CATS.map((c) => { const g = complaints(A.R).filter((r) => r.catUsed === c); return g.length ? "<p>" + chip(c) + " " + topWords(g).map(([w, n]) => '<span class="badge">' + K.esc(w.replace("_", " ")) + " · " + n + "</span>").join(" ") + "</p>" : ""; }).join("") +
      '<p class="small muted">Membantu melihat penyebab spesifik di dalam setiap kategori, misalnya "penyok" atau "lama" pada pengiriman.</p></div>' +
      '<div class="card"><h3>Keluhan mendesak dan campuran</h3>' + K.kpis([{ k: "Keluhan mendesak", v: K.num(urg.length), d: "memuat kata seperti rusak, hilang, palsu" }, { k: "Menyentuh 2+ kategori", v: K.num(multi.length), d: "perlu dibaca manual" }]) +
      K.table([{ label: "Ulasan", html: (r) => K.esc(r.text) }, { label: "Kategori", html: (r) => chip(r.catUsed) }], urg.slice(0, 5), { empty: "Tidak ada keluhan mendesak." }) + "</div></div>";
  }

  /* ---------- Menu Prediktif ---------- */
  function vPred() {
    if (!S.reviews.length) { main.innerHTML = head("Prediktif", "Memperkirakan sentimen dan kategori ulasan baru") + needData(); return; }
    const A = analyze();
    const need = Math.max(0, 10 - A.manual.length);
    let catBox;
    if (A.ready) {
      const labs = Object.keys(A.perClass);
      const lbl = A.manual.map((r) => r.cat);
      const cm = labs.map((t) => { const o = { t }; labs.forEach((p) => { o[p] = lbl.filter((l, i) => l === t && A.catCV.pred[i] === p).length; }); return o; });
      catBox = K.kpis([{ k: "Akurasi validasi silang", v: K.pct(A.catCV.acc), d: "5 lipatan" }, { k: "Pembanding (tebak kelas terbanyak)", v: K.pct(A.catCV.baseline) }, { k: "Data latih manual", v: K.num(A.manual.length) }, { k: "Diprediksi model", v: K.num(A.R.filter((r) => r.catUsedSrc === "model").length) }]) +
        "<h4>Matriks kebingungan (baris: label manual, kolom: tebakan model)</h4>" +
        K.table([{ label: "Label", html: (o) => chip(o.t) }].concat(labs.map((p) => ({ label: catLabel(p), num: true, key: p }))), cm) +
        (A.catCV.acc <= A.catCV.baseline ? '<p class="notice" style="margin-top:12px">Akurasi model belum lebih baik dari pembanding. Tambah dan seimbangkan label manual sebelum memakai hasil model.</p>' : "");
    } else {
      catBox = '<p class="notice">Model kategori belum dilatih. Dibutuhkan minimal 10 keluhan yang diperiksa manual, dengan minimal 3 label di setidaknya 2 kategori. ' +
        (need ? "Kurang " + need + " label lagi. " : "") + 'Saat ini kategori ditentukan dari kata kunci.</p><div class="btn-row" style="margin-top:12px"><button class="btn sm" id="goLabel">Periksa label keluhan</button></div>' +
        (A.manual.length ? "<p class='small muted' style='margin-top:10px'>Label manual saat ini: " + Object.entries(A.perClass).map(([c, n]) => catLabel(c) + " " + n).join(", ") + "</p>" : "");
    }
    const sentBox = A.sentModel ? K.kpis([{ k: "Akurasi validasi silang", v: K.pct(A.sentCV.acc), d: "5 lipatan" }, { k: "Pembanding", v: K.pct(A.sentCV.baseline), d: "tebak kelas terbanyak" }, { k: "Data latih (berating)", v: K.num(A.R.filter((r) => r.rating != null).length) }, { k: "Ulasan tanpa rating", v: K.num(A.R.filter((r) => r.sentSrc === "model").length), d: "sentimennya ditebak" }])
      : '<p class="notice">Model sentimen membutuhkan minimal 10 ulasan berating dengan minimal dua jenis sentimen.</p>';

    main.innerHTML = head("Prediktif", "Memperkirakan sentimen dan kategori ulasan baru") +
      '<div class="card"><h3>Coba ulasan baru</h3><div class="field"><label for="tryT">Tulis atau tempel satu ulasan</label><textarea id="tryT" style="min-height:70px" placeholder="Contoh: paketnya datang telat dan dusnya basah"></textarea></div><button class="btn sm" id="bTry">Prediksi</button><div id="tryOut" style="margin-top:12px"></div></div>' +
      '<div class="panel-grid two" style="margin-top:16px"><div class="card"><h3>Model kategori keluhan</h3>' + catBox + '</div><div class="card"><h3>Model sentimen</h3>' + sentBox + "</div></div>" +
      '<p class="method">Metode: Naive Bayes multinomial dengan penghalusan Laplace. Teks diubah ke huruf kecil, singkatan umum dinormalkan (gak → tidak, brg → barang), kata umum dibuang, dan frasa negasi digabung (tidak_sesuai). Akurasi diukur dengan validasi silang 5 lipatan: model dilatih pada 4/5 data dan diuji pada 1/5 sisanya secara bergiliran.</p>';

    const gl = K.$("#goLabel"); if (gl) gl.onclick = () => { filter = "belum"; K.go("data"); };
    K.$("#bTry").onclick = () => {
      const t = K.$("#tryT").value.trim(); if (t.length < 5) return K.toast("Tulis ulasan minimal 5 karakter");
      const tk = tokens(t), out = [];
      if (A.sentModel) { const p = nbPredict(A.sentModel, tk); out.push("Sentimen: " + sentBadge(p.label) + ' <span class="small muted">(keyakinan ' + K.pct(p.prob, 0) + ")</span>"); }
      if (A.catModel) { const p = nbPredict(A.catModel, tk); out.push("Kategori (model): " + chip(p.label) + ' <span class="small muted">(keyakinan ' + K.pct(p.prob, 0) + ")</span>"); }
      out.push("Kategori (kata kunci): " + chip(ruleCat(t)));
      if (isUrgent(t)) out.push('<span class="badge bad">Mendesak</span>');
      K.$("#tryOut").innerHTML = out.map((x) => "<p style='margin:4px 0'>" + x + "</p>").join("");
    };
  }

  /* ---------- Menu Preskriptif ---------- */
  function vPres() {
    if (!S.reviews.length) { main.innerHTML = head("Preskriptif", "Aspek yang sebaiknya diperbaiki lebih dulu") + needData(); return; }
    const A = analyze(); let R = A.R;
    const periods = { all: "Semua data", "7": "7 hari terakhir", "30": "30 hari terakhir" };
    if (S.period !== "all") { const lim = K.iso(K.addDays(new Date(), -(+S.period))); R = R.filter((r) => r.date && r.date >= lim); }
    const N = complaints(R), W = S.weights, wsum = (W.freq + W.impact + W.urgent) || 1;
    const rows = CATS.map((c) => {
      const g = N.filter((r) => r.catUsed === c), gr = g.filter((r) => r.rating != null);
      const share = N.length ? g.length / N.length : 0;
      const impact = gr.length ? K.mean(gr.map((r) => (5 - r.rating) / 4)) : 0;
      const urgent = g.length ? g.filter((r) => isUrgent(r.text)).length / g.length : 0;
      return { c, n: g.length, share, impact, urgent, score: (W.freq * share + W.impact * impact + W.urgent * urgent) / wsum, ex: g.slice(0, 3) };
    }).sort((a, b) => b.score - a.score);
    const best = rows[0], other = N.filter((r) => r.catUsed === "lainnya").length;
    const ACT = {
      kualitas: ["Cek ulang stok yang dikeluhkan (warna, ukuran, cacat) sebelum dikirim", "Perbarui foto dan deskripsi agar sesuai barang asli", "Tambahkan tabel ukuran dan catatan bahan"],
      pengiriman: ["Tambah lapisan pelindung (bubble wrap, kardus tebal, label fragile)", "Bandingkan ekspedisi berdasarkan keluhan keterlambatan", "Kirim nomor resi dan perkiraan tiba lebih awal"],
      pelayanan: ["Tetapkan batas waktu membalas chat, misalnya di bawah 2 jam pada jam kerja", "Siapkan template jawaban komplain dan alur retur yang jelas", "Hubungi kembali pembeli yang memberi bintang 1–2"]
    };
    main.innerHTML = head("Preskriptif", "Aspek yang sebaiknya diperbaiki lebih dulu",
      '<select id="per" style="width:auto">' + Object.entries(periods).map(([v, l]) => '<option value="' + v + '"' + (S.period === v ? " selected" : "") + ">" + l + "</option>").join("") + "</select>") +
      (!N.length ? '<div class="card empty">Tidak ada keluhan pada periode ini.</div>' :
        '<div class="panel-grid wide"><div class="card"><h3>Keputusan minggu ini</h3><div class="decision">' +
        CATS.map((c) => { const r = rows.find((x) => x.c === c); return '<div class="opt' + (c === best.c ? " pick" : "") + '"><b class="l">' + C.categories[c].decision + "</b><div><b>Perbaikan " + K.esc(catLabel(c).toLowerCase()) + "</b><br><span class='small muted'>Skor " + K.num(r.score * 100, 1) + " · " + K.pct(r.share) + " dari keluhan</span>" + (c === best.c ? '<br><span class="badge ok">Disarankan</span>' : "") + "</div></div>"; }).join("") +
        "</div>" + (best.share >= 0.3 ? '<p class="small" style="margin-top:12px">' + K.esc(catLabel(best.c)) + " mencakup " + K.pct(best.share) + " keluhan, melewati batas awal 30% yang ditetapkan kelompok.</p>" : '<p class="small muted" style="margin-top:12px">Belum ada kategori yang mencapai 30% keluhan; selisih antarkategori kecil, pertimbangkan juga biaya perbaikannya.</p>') +
        (other ? '<p class="small muted">' + other + " keluhan berkategori Lainnya tidak ikut dihitung; periksa manual di menu Data.</p>" : "") + "</div>" +
        '<div class="card"><h3>Langkah untuk ' + K.esc(catLabel(best.c).toLowerCase()) + "</h3><ul>" + ACT[best.c].map((a) => "<li>" + K.esc(a) + "</li>").join("") + "</ul><h4>Contoh ulasan pendukung</h4>" + best.ex.map((r) => "<p class='small'>" + stars(r.rating) + " " + K.esc(r.text) + "</p>").join("") + "</div></div>" +
        '<div class="card" style="margin-top:16px"><h3>Rincian skor prioritas</h3>' +
        K.table([
          { label: "Kategori", html: (r) => chip(r.c) }, { label: "Keluhan", num: true, get: (r) => K.num(r.n) },
          { label: "Frekuensi", num: true, get: (r) => K.pct(r.share) }, { label: "Dampak ke rating", num: true, get: (r) => K.pct(r.impact) },
          { label: "Urgensi", num: true, get: (r) => K.pct(r.urgent) }, { label: "Skor", num: true, html: (r) => "<b>" + K.num(r.score * 100, 1) + "</b>" }
        ], rows) +
        '<form id="fW" class="form-grid cols-3" style="margin-top:14px" novalidate>' +
        [["freq", "Bobot frekuensi"], ["impact", "Bobot dampak"], ["urgent", "Bobot urgensi"]].map(([k, l]) => '<div class="field"><label for="w_' + k + '">' + l + ' (%)</label><input id="w_' + k + '" data-type="int" min="0" max="100" required inputmode="numeric" value="' + W[k] + '"></div>').join("") +
        '</form><button class="btn sm soft" id="bW">Hitung ulang dengan bobot ini</button>' +
        '<p class="method">Skor = (bobot frekuensi × porsi keluhan + bobot dampak × rata-rata (5 − rating)/4 + bobot urgensi × porsi keluhan mendesak) ÷ total bobot. Dampak 100% berarti seluruh keluhan kategori itu berbintang 1. Bobot awal 50:30:20 adalah usulan kelompok dan dapat disesuaikan.</p></div>');
    K.$("#per").onchange = (e) => { S.period = e.target.value; save(); vPres(); };
    const bw = K.$("#bW"); if (bw) bw.onclick = () => { if (!K.validate(K.$("#fW"))) return; ["freq", "impact", "urgent"].forEach((k) => { S.weights[k] = Math.round(K.toNum(K.$("#w_" + k).value)); }); if (!(S.weights.freq + S.weights.impact + S.weights.urgent)) { S.weights = { freq: 50, impact: 30, urgent: 20 }; K.toast("Total bobot tidak boleh 0"); } save(); vPres(); };
  }

  const VIEWS = { data: vData, deskriptif: vDesk, diagnostik: vDiag, prediktif: vPred, preskriptif: vPres };
  if (new URLSearchParams(location.search).get("contoh") && !S.reviews.length) loadSample();
  if (!S.reviews.length) K.track("CompleteRegistration", { content_name: "Ulasin" });
  K.shell({ mark: "U", name: "Ulasin", render: (id) => VIEWS[id]() });
})();
