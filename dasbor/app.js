/* Dasbor HargaPekan.
   Semua angka diambil dengan query ke database: tabel database diekspor oleh etl/perbarui.py ke dasbor/data/*.csv,
   lalu dibaca oleh DuckDB yang berjalan di browser. Query deskriptif dan diagnostik memakai BERKAS SQL YANG SAMA
   dengan sql/deskriptif/ dan sql/diagnostik/, sehingga angka di dasbor sama dengan sql/hasil/. */
import * as duckdb from "https://cdn.jsdelivr.net/npm/@duckdb/duckdb-wasm@1.29.0/+esm";

const K = window.Kit, C = window.CONFIG;
const TABEL = ["komoditas", "kalender", "cuaca_harian", "harga_harian", "prakiraan", "evaluasi_model",
  "saran_belanja", "evaluasi_ulang", "uji_aturan", "saran_belanja_rinci"];
const VIEW_MINGGUAN = `CREATE VIEW v_harga_mingguan AS
  SELECT k.minggu_mulai, h.kode_komoditas, AVG(h.harga) AS harga_rata, MIN(h.harga) AS harga_min,
         MAX(h.harga) AS harga_maks, COUNT(*) AS n_hari
  FROM harga_harian h JOIN kalender k USING (tanggal) GROUP BY k.minggu_mulai, h.kode_komoditas`;
const WARNA = { CMK: "#dc2626", BMS: "#9333ea", BPS: "#64748b", TAR: "#d97706", MGC: "#ca8a04" };
const REPO = "https://github.com/dellaslvn/LabSainsData_Kelompok11/blob/main/";
const main = document.getElementById("main");
const st = K.store("hargapekan_dasbor_v1");
let S = st.get({ sel: "CMK", kebutuhan: C.kebutuhanAwal, rencana: [] });
const lg = K.store("hargapekan_langganan_v1");
let conn, META = {}, BAHAN = [];

/* ---------- Database ---------- */
async function bukaDB() {
  const bundle = await duckdb.selectBundle(duckdb.getJsDelivrBundles());
  const workerUrl = URL.createObjectURL(new Blob([`importScripts("${bundle.mainWorker}");`], { type: "text/javascript" }));
  const db = new duckdb.AsyncDuckDB(new duckdb.VoidLogger(), new Worker(workerUrl));
  await db.instantiate(bundle.mainModule, bundle.pthreadWorker);
  URL.revokeObjectURL(workerUrl);
  conn = await db.connect();
  for (const t of TABEL) {
    const url = new URL(`data/${t}.csv?v=${encodeURIComponent(META.diperbarui || "")}`, location.href).href;
    await db.registerFileURL(`${t}.csv`, url, duckdb.DuckDBDataProtocol.HTTP, false);
    await conn.query(`CREATE TABLE ${t} AS SELECT * FROM read_csv('${t}.csv', header = true, auto_detect = true)`);
  }
  await conn.query(VIEW_MINGGUAN);
}
function isoDari(v) {
  const d = v instanceof Date ? v : new Date(Number(v));
  return d.toISOString().slice(0, 10);
}
async function q(sql) {
  const res = await conn.query(sql);
  const f = res.schema.fields;
  return res.toArray().map((r) => {
    const o = {};
    for (const x of f) {
      let v = r[x.name];
      const tipe = String(x.type);
      if (typeof v === "bigint") v = Number(v);
      if (v != null && tipe.startsWith("Date")) v = isoDari(v);
      else if (v != null && tipe.startsWith("Timestamp")) v = new Date(Number(v)).toISOString().slice(0, 16).replace("T", " ");
      o[x.name] = v;
    }
    return o;
  });
}
const cacheSql = {};
async function qBerkas(path) {
  if (!cacheSql[path]) cacheSql[path] = (await fetch("../" + path)).text();
  return q(await cacheSql[path]);
}
const sumber = (path) => `<span class="src">Sumber angka: query <a href="${REPO}${path}" target="_blank" rel="noopener">${path}</a> pada database HargaPekan</span>`;

/* ---------- Bantu ---------- */
const rp = (v) => v == null ? "-" : K.rp(v);
const persen = (v, d) => v == null ? "-" : (v > 0 ? "+" : "") + Number(v).toLocaleString("id-ID", { maximumFractionDigits: d == null ? 1 : d }) + "%";
const tglPendek = (s) => K.date(s, { day: "numeric", month: "short" });
const tglPanjang = (s) => K.date(s, { day: "numeric", month: "long", year: "numeric" });
const namaBahan = (kode) => (BAHAN.find((b) => b.kode_komoditas === kode) || {}).nama || kode;
const pilihBahan = () => '<div class="com-tabs" role="group" aria-label="Pilih bahan">' + BAHAN.map((b) =>
  `<button data-com="${b.kode_komoditas}" aria-pressed="${S.sel === b.kode_komoditas}">${K.esc(b.nama)}</button>`).join("") + "</div>";
const ikatBahan = (fn) => K.$$("[data-com]").forEach((b) => b.onclick = () => { S.sel = b.dataset.com; st.set(S); fn(); });
const langganan = () => lg.get({ langkah: 1, status: "draft" });
const proAktif = () => { const L = langganan(); return L.status === "lunas" && L.paket !== "gratis" && L.aktifSampai >= K.iso(new Date()); };
function kepala(judul, sub) {
  return `<div class="app-top"><div><h1>${judul}</h1><div class="sub">${sub}</div></div>` +
    (proAktif() ? `<span class="badge ok">Paket ${K.esc(langganan().namaPaket)} aktif</span>` : `<button class="btn sm soft" data-tab="langganan">Berlangganan</button>`) + "</div>";
}

/* ---------- 1. Apa yang terjadi (deskriptif) ---------- */
async function vTerjadi() {
  const [d2, d3, d4, d5] = await Promise.all(["sql/deskriptif/D2-ringkasan-per-bahan.sql", "sql/deskriptif/D3-perubahan-mingguan.sql",
    "sql/deskriptif/D4-sepuluh-lonjakan-terbesar.sql", "sql/deskriptif/D5-posisi-harga-terkini.sql"].map(qBerkas));
  const mg = await q(`SELECT minggu_mulai, harga_rata, harga_min, harga_maks FROM v_harga_mingguan
                      WHERE kode_komoditas = '${S.sel}' AND n_hari >= 2 ORDER BY minggu_mulai`);
  const akhir = mg.slice(-78);
  const termahal = d3[0];
  main.innerHTML = kepala("Apa yang terjadi", "Harga lima bahan di pasar tradisional Kota Semarang, data PIHPS Bank Indonesia") +
    K.kpis(d5.map((r) => ({ k: r.bahan, v: rp(r.harga_minggu_terakhir), d: persen(r.selisih_persen) + " dibanding rata-rata 52 minggu" }))) +
    `<p class="small muted" style="margin-top:-6px">Harga rata-rata minggu ${tglPanjang(d5[0].minggu_terakhir)} per kg.</p>` + sumber("sql/deskriptif/D5-posisi-harga-terkini.sql") +
    `<div class="card" style="margin-top:16px"><h3>Harga rata-rata mingguan</h3>${pilihBahan()}` +
    K.lineChart([
      { name: "Rata-rata mingguan", data: akhir.map((r) => r.harga_rata), color: WARNA[S.sel], width: 2.4 },
      { name: "Terendah dalam minggu", data: akhir.map((r) => r.harga_min), color: "#94a3b8", width: 1, dash: true },
      { name: "Tertinggi dalam minggu", data: akhir.map((r) => r.harga_maks), color: "#94a3b8", width: 1, dash: true }
    ], { labels: akhir.map((r) => tglPendek(r.minggu_mulai)), fmt: (v) => Math.round(v / 1000) + "rb", title: "Harga mingguan" }) +
    `<span class="src">Query: v_harga_mingguan (rata-rata harga harian per minggu Senin–Minggu), 78 minggu terakhir</span></div>` +
    `<div class="panel-grid two" style="margin-top:16px"><div class="card"><h3>Ringkasan per bahan</h3>` +
    K.table([{ label: "Bahan", key: "bahan" }, { label: "2024", num: true, get: (r) => rp(r.rata_2024) }, { label: "2025", num: true, get: (r) => rp(r.rata_2025) },
      { label: "2026", num: true, get: (r) => rp(r.rata_2026) }, { label: "Variasi", num: true, get: (r) => persen(r.koef_variasi_persen).replace("+", "") }], d2) +
    sumber("sql/deskriptif/D2-ringkasan-per-bahan.sql") + `</div><div class="card"><h3>Seberapa sering harga berubah</h3>` +
    K.table([{ label: "Bahan", key: "bahan" }, { label: "Rata-rata ubah/minggu", num: true, get: (r) => persen(r.rata_perubahan_absolut_persen).replace("+", "±") },
      { label: "Minggu naik ≥5%", num: true, get: (r) => persen(r.persen_minggu_naik_5persen).replace("+", "") }], d3) +
    `<div class="tafsir">${K.esc(termahal.bahan)} paling bergejolak: rata-rata berubah ${persen(termahal.rata_perubahan_absolut_persen).replace("+", "")} per minggu dan naik 5% atau lebih pada ${persen(termahal.persen_minggu_naik_5persen).replace("+", "")} minggu.</div>` +
    sumber("sql/deskriptif/D3-perubahan-mingguan.sql") + `</div></div>` +
    `<div class="card" style="margin-top:16px"><h3>Sepuluh kenaikan mingguan terbesar</h3>` +
    K.table([{ label: "Bahan", key: "bahan" }, { label: "Minggu", get: (r) => tglPanjang(r.minggu_mulai) }, { label: "Minggu lalu", num: true, get: (r) => rp(r.harga_minggu_lalu) },
      { label: "Minggu itu", num: true, get: (r) => rp(r.harga_minggu_ini) }, { label: "Kenaikan", num: true, get: (r) => persen(r.kenaikan_persen) }], d4) +
    sumber("sql/deskriptif/D4-sepuluh-lonjakan-terbesar.sql") + "</div>";
  ikatBahan(vTerjadi);
}

/* ---------- 2. Mengapa (diagnostik) ---------- */
async function vMengapa() {
  const [g1, g2, g3] = await Promise.all(["sql/diagnostik/G1-menjelang-hari-besar.sql", "sql/diagnostik/G2-curah-hujan.sql",
    "sql/diagnostik/G3-pola-bulanan.sql"].map(qBerkas));
  const pivot = (rows, kolom, a, b) => BAHAN.map((x) => {
    const r = rows.filter((y) => y.bahan === x.nama);
    return { bahan: x.nama, a: (r.find((y) => y[kolom] === a) || {}), b: (r.find((y) => y[kolom] === b) || {}) };
  });
  const p1 = pivot(g1, "kelompok", "Menjelang hari besar", "Minggu biasa");
  const p2 = pivot(g2, "kelompok_hujan", "3 basah", "1 kering");
  const top1 = p1.slice().sort((x, y) => (y.a.rata_perubahan_persen - y.b.rata_perubahan_persen) - (x.a.rata_perubahan_persen - x.b.rata_perubahan_persen))[0];
  const top2 = p2.slice().sort((x, y) => (y.a.rata_perubahan_persen - y.b.rata_perubahan_persen) - (x.a.rata_perubahan_persen - x.b.rata_perubahan_persen))[0];
  const g3s = g3.filter((r) => r.bahan === namaBahan(S.sel));
  const pucak = g3s.slice().sort((a, b) => b.indeks_rata - a.indeks_rata)[0];
  main.innerHTML = kepala("Mengapa harga naik", "Setiap tabel membandingkan dua kelompok minggu; perbedaan belum tentu sebab") +
    `<div class="panel-grid two"><div class="card"><h3>Menjelang hari besar vs minggu biasa</h3>` +
    K.table([{ label: "Bahan", key: "bahan" }, { label: "Menjelang hari besar", num: true, get: (r) => persen(r.a.rata_perubahan_persen, 2) + " (" + r.a.n_minggu + " mg)" },
      { label: "Minggu biasa", num: true, get: (r) => persen(r.b.rata_perubahan_persen, 2) + " (" + r.b.n_minggu + " mg)" }], p1) +
    `<div class="tafsir">Rata-rata perubahan harga per minggu. ${K.esc(top1.bahan)} naik ${persen(top1.a.rata_perubahan_persen, 2)} per minggu pada 1–14 hari menjelang Idulfitri, Iduladha, Natal, Imlek, dan Tahun Baru, dibanding ${persen(top1.b.rata_perubahan_persen, 2)} pada minggu biasa. Hari besar dari SKB 3 Menteri 2024–2026.</div>` +
    sumber("sql/diagnostik/G1-menjelang-hari-besar.sql") + `</div><div class="card"><h3>Dua minggu basah vs kering</h3>` +
    K.table([{ label: "Bahan", key: "bahan" }, { label: "Basah", num: true, get: (r) => persen(r.a.rata_perubahan_persen, 2) }, { label: "Kering", num: true, get: (r) => persen(r.b.rata_perubahan_persen, 2) }], p2) +
    `<div class="tafsir">Minggu dibagi tiga menurut curah hujan 14 hari sebelumnya di Kota Semarang (ERA5). Sepertiga terbasah (${K.num(p2[0].a.hujan_14h_min_mm)}–${K.num(p2[0].a.hujan_14h_maks_mm)} mm): ${K.esc(top2.bahan)} rata-rata ${persen(top2.a.rata_perubahan_persen, 2)} per minggu, dibanding ${persen(top2.b.rata_perubahan_persen, 2)} saat kering. Penjelasan lain yang mungkin: musim hujan bertepatan dengan Natal–Tahun Baru.</div>` +
    sumber("sql/diagnostik/G2-curah-hujan.sql") + `</div></div>` +
    `<div class="card" style="margin-top:16px"><h3>Pola bulanan</h3>${pilihBahan()}` +
    K.bars(g3s.map((r) => ({ label: K.MONTHS[r.bulan - 1], value: r.indeks_rata, color: r.indeks_rata > 1.05 ? "#b91c1c" : r.indeks_rata < 0.95 ? "#15803d" : WARNA[S.sel] })), { fmt: (v) => "indeks " + v.toFixed(2) }) +
    `<div class="tafsir">Indeks = harga rata-rata bulan itu ÷ rata-rata tahunnya (2024 dan 2025). ${K.esc(namaBahan(S.sel))} paling mahal pada bulan ${K.MONTHS[pucak.bulan - 1]} (indeks ${pucak.indeks_rata.toFixed(2)}). Hanya dua tahun data, jadi pola ini belum tentu berulang.</div>` +
    sumber("sql/diagnostik/G3-pola-bulanan.sql") + "</div>";
  ikatBahan(vMengapa);
}

/* ---------- 3. Minggu depan (prediktif) ---------- */
async function vDepan() {
  const prak = await q(`SELECT p.*, k.nama FROM prakiraan p JOIN komoditas k USING (kode_komoditas) WHERE p.dipakai ORDER BY k.nama, p.horizon`);
  const ev = await q(`SELECT e.*, k.nama FROM evaluasi_model e JOIN komoditas k USING (kode_komoditas) WHERE e.periode = 'uji' AND e.horizon = 1 ORDER BY k.nama, e.model`);
  const ul = await q(`SELECT minggu_target, mape_model, mape_baseline, catatan FROM evaluasi_ulang ORDER BY minggu_target`);
  const mg = await q(`SELECT minggu_mulai, harga_rata FROM v_harga_mingguan WHERE kode_komoditas = '${S.sel}' AND n_hari >= 2 ORDER BY minggu_mulai`);
  const dasar = prak[0].minggu_dasar;
  const riwayat = mg.filter((r) => r.minggu_mulai <= dasar).slice(-26);
  const ps = prak.filter((p) => p.kode_komoditas === S.sel);
  const n = riwayat.length;
  const isi = (f) => new Array(n - 1).fill(null).concat([riwayat[n - 1].harga_rata], ps.map(f));
  const per = BAHAN.map((b) => {
    const p = prak.filter((x) => x.kode_komoditas === b.kode_komoditas);
    const e = ev.filter((x) => x.kode_komoditas === b.kode_komoditas);
    const naif = e.find((x) => x.model === "naif"), reg = e.find((x) => x.model === "regresi");
    return { nama: b.nama, model: p[0].model, h1: p[0], h2: p[1], naif, reg };
  });
  const ulAkhir = ul.slice(-6);
  const menang = ul.filter((r) => r.mape_model <= r.mape_baseline).length;
  main.innerHTML = kepala("Minggu depan", `Perkiraan harga rata-rata minggu ${tglPanjang(ps[0].minggu_target)} dan ${tglPanjang(ps[1].minggu_target)}`) +
    `<div class="card">${pilihBahan()}` +
    K.lineChart([{ name: "Harga rata-rata mingguan", data: riwayat.map((r) => r.harga_rata).concat([null, null]), color: WARNA[S.sel], width: 2.4 },
      { name: "Perkiraan", data: isi((p) => p.harga_prakiraan), color: "#0f172a", width: 2.2, dash: true }],
      { labels: riwayat.map((r) => tglPendek(r.minggu_mulai)).concat(ps.map((p) => tglPendek(p.minggu_target))),
        band: { lo: isi((p) => p.batas_bawah), hi: isi((p) => p.batas_atas), color: WARNA[S.sel] }, fmt: (v) => Math.round(v / 1000) + "rb", title: "Perkiraan harga" }) +
    `<p class="small muted">Area berwarna: rentang 10%–90% dari galat model di masa lalu. Harga bisa keluar dari rentang ini karena kebijakan atau kejadian yang tidak ada di data.</p></div>` +
    `<div class="card" style="margin-top:16px"><h3>Perkiraan semua bahan</h3>` +
    K.table([{ label: "Bahan", key: "nama" },
      { label: "Minggu ini", num: true, get: (r) => rp(r.h1.harga_prakiraan) }, { label: "Rentang", num: true, get: (r) => rp(r.h1.batas_bawah) + "–" + K.num(r.h1.batas_atas) },
      { label: "Minggu depan", num: true, get: (r) => rp(r.h2.harga_prakiraan) }, { label: "Model", get: (r) => r.model === "naif" ? "baseline (harga minggu lalu)" : "regresi" }], per) +
    `<span class="src">Query: tabel prakiraan (ditulis model/latih.py), dibuat ${K.esc(prak[0].dibuat_pada)} WIB</span></div>` +
    `<div class="panel-grid two" style="margin-top:16px"><div class="card"><h3>Uji model: Juli 2026–sekarang</h3>` +
    K.table([{ label: "Bahan", key: "nama" }, { label: "MAE baseline", num: true, get: (r) => rp(r.naif.mae_rp) }, { label: "MAE regresi", num: true, get: (r) => rp(r.reg.mae_rp) },
      { label: "Lebih baik", get: (r) => r.reg.mae_rp < r.naif.mae_rp ? "regresi" : "baseline" }], per) +
    `<div class="tafsir">MAE = rata-rata selisih perkiraan dengan harga sebenarnya (Rp/kg), horizon 1 minggu, ${per[0].naif.n_minggu} minggu uji yang tidak dipakai melatih. Model dipilih per bahan pada data Januari–Juni 2026. Bila model kalah dua minggu beruntun, sistem beralih ke baseline.</div>` +
    `<span class="src">Query: tabel evaluasi_model</span></div><div class="card"><h3>Evaluasi ulang mingguan</h3>` +
    K.lineChart([{ name: "Model dipakai", data: ul.map((r) => r.mape_model * 100), color: "#166534", width: 2.2 }, { name: "Baseline", data: ul.map((r) => r.mape_baseline * 100), color: "#94a3b8", width: 2, dash: true }],
      { labels: ul.map((r) => tglPendek(r.minggu_target)), fmt: (v) => v.toFixed(1) + "%", zero: true, title: "Evaluasi ulang" }) +
    `<div class="tafsir">Rata-rata galat persen lima bahan per minggu. Model setara atau lebih baik daripada baseline pada ${menang} dari ${ul.length} minggu. Catatan terakhir: ${K.esc(ulAkhir[ulAkhir.length - 1].catatan || "-")}.</div>` +
    `<span class="src">Query: tabel evaluasi_ulang (model/evaluasi-ulang.csv)</span></div></div>`;
  ikatBahan(vDepan);
}

/* ---------- 4. Saran belanja (preskriptif) ---------- */
async function vSaran() {
  const sr = await q(`SELECT * FROM saran_belanja_rinci ORDER BY bahan`);
  const uji = await q(`SELECT * FROM uji_aturan ORDER BY bahan, periode DESC`);
  const keb = S.kebutuhan;
  const hitung = sr.map((s) => {
    const k = Number(keb[s.kode_komoditas] || 0);
    const kaliStok = s.keputusan === "A" ? s.minggu_stok : 1;
    return { ...s, k, beliSenin: s.keputusan === "C" ? k / 2 : k * kaliStok, beliAkhir: s.keputusan === "C" ? k / 2 : 0,
      biaya: k * kaliStok * s.prakiraan_minggu_ini, anggaran: k * kaliStok * s.batas_atas_minggu_ini };
  });
  const tot = hitung.reduce((a, x) => ({ b: a.b + x.biaya, g: a.g + x.anggaran }), { b: 0, g: 0 });
  const ujiU = uji.filter((u) => u.periode === "uji");
  main.innerHTML = kepala("Saran belanja", `Untuk belanja Senin ${tglPanjang(sr[0].minggu_keputusan)}`) +
    K.kpis([{ k: "Perkiraan belanja 5 bahan", v: rp(tot.b), d: "dengan perkiraan harga minggu ini" }, { k: "Siapkan anggaran", v: rp(tot.g), d: "batas atas perkiraan (90%)" },
      { k: "Disarankan stok (A)", v: hitung.filter((x) => x.keputusan === "A").length + " bahan" }, { k: "Tunda sebagian (C)", v: hitung.filter((x) => x.keputusan === "C").length + " bahan" }]) +
    `<div class="card"><h3>Rencana belanja</h3><form id="fKeb" class="kebutuhan" novalidate>` +
    K.table([{ label: "Bahan", key: "bahan" }, { label: "Kebutuhan/minggu (kg)", html: (r) => `<div class="field" style="margin:0"><input id="kb_${r.kode_komoditas}" data-type="dec" min="0" max="1000" inputmode="decimal" value="${r.k}" aria-label="Kebutuhan ${K.esc(r.bahan)}"></div>` },
      { label: "Keputusan", html: (r) => `<span class="pill ${r.keputusan}">${r.keputusan} · ${{ A: "beli lebih banyak", B: "seperlunya", C: "tunda sebagian" }[r.keputusan]}</span>` },
      { label: "Beli Senin", num: true, get: (r) => K.num(r.beliSenin, 1) + " kg" + (r.beliAkhir ? " + " + K.num(r.beliAkhir, 1) + " kg akhir minggu" : "") },
      { label: "Perkiraan biaya", num: true, get: (r) => rp(r.biaya) }, { label: "Anggaran aman", num: true, get: (r) => rp(r.anggaran) }], hitung) +
    `<div class="btn-row" style="margin-top:12px"><button class="btn sm">Hitung ulang</button><button type="button" class="btn sm soft" id="bSimpan">Simpan rencana</button><button type="button" class="btn sm ghost" id="bUnduh">Unduh CSV</button></div></form>` +
    `<div id="lock"></div>` +
    `<h4 style="margin-top:18px">Alasan</h4>` + hitung.map((r) => `<p class="small"><b>${K.esc(r.bahan)}.</b> ${K.esc(r.alasan)}</p>`).join("") +
    `<span class="src">Query: tabel saran_belanja (preskriptif/saran_belanja.py). Batasan: daya simpan tiap bahan (panduan penyimpanan NMSU/USDA FoodKeeper) dan stok paling banyak 3 minggu.</span></div>` +
    `<div class="card" style="margin-top:16px"><h3>Apakah aturan ini menghemat? Uji pada harga harian sebenarnya</h3>` +
    K.table([{ label: "Bahan", key: "bahan" }, { label: "Periode", key: "periode" }, { label: "Aturan aktif", get: (r) => r.aturan_aktif ? "ya" : "tidak" },
      { label: "Hemat vs beli tiap Senin", num: true, get: (r) => persen(r.hemat_persen * 100, 2) }, { label: "A/B/C", num: true, get: (r) => `${r.keputusan_A}/${r.keputusan_B}/${r.keputusan_C}` }], uji) +
    `<div class="tafsir">Hasil jujur: pada Juli 2026–sekarang, penghematan dari mengikuti sinyal harga paling besar ${persen(Math.max(...ujiU.map((u) => u.hemat_persen * 100)), 2)} dan paling kecil ${persen(Math.min(...ujiU.map((u) => u.hemat_persen * 100)), 2)}. Untuk bahan yang cepat rusak, menimbun tidak bisa dilakukan, jadi manfaat utama sistem adalah perkiraan anggaran mingguan dan peringatan saat harga di atas biasanya.</div>` +
    `<span class="src">Query: tabel uji_aturan (preskriptif/uji-aturan.csv)</span></div>` + riwayatRencana();
  const kunci = () => { K.$("#lock").innerHTML = `<div class="lock" style="margin-top:12px"><b>Fitur paket Dapur.</b> Simpan rencana dan unduh CSV tersedia setelah berlangganan. <button class="btn sm" data-tab="langganan">Lihat paket</button></div>`; };
  K.$("#fKeb").addEventListener("submit", (e) => {
    e.preventDefault(); if (!K.validate(e.target)) return;
    sr.forEach((s) => { S.kebutuhan[s.kode_komoditas] = K.toNum(K.$("#kb_" + s.kode_komoditas).value) || 0; });
    st.set(S); vSaran();
  });
  K.$("#bSimpan").onclick = () => {
    if (!proAktif()) return kunci();
    S.rencana.unshift({ dibuat: new Date().toLocaleString("id-ID", { dateStyle: "medium", timeStyle: "short" }), minggu: sr[0].minggu_keputusan, total: Math.round(tot.b), anggaran: Math.round(tot.g),
      isi: hitung.map((x) => ({ bahan: x.bahan, keputusan: x.keputusan, beli: x.beliSenin + x.beliAkhir })) });
    S.rencana = S.rencana.slice(0, 12); st.set(S); K.toast("Rencana disimpan"); vSaran();
  };
  K.$("#bUnduh").onclick = () => {
    if (!proAktif()) return kunci();
    K.download(`rencana-belanja-${sr[0].minggu_keputusan}.csv`, K.toCSV(["bahan", "kebutuhan_kg", "keputusan", "beli_senin_kg", "beli_akhir_minggu_kg", "perkiraan_biaya", "anggaran_aman"],
      hitung.map((x) => ({ bahan: x.bahan, kebutuhan_kg: x.k, keputusan: x.keputusan, beli_senin_kg: x.beliSenin, beli_akhir_minggu_kg: x.beliAkhir, perkiraan_biaya: Math.round(x.biaya), anggaran_aman: Math.round(x.anggaran) }))));
  };
}
function riwayatRencana() {
  if (!proAktif() || !S.rencana.length) return "";
  return `<div class="card" style="margin-top:16px"><h3>Rencana tersimpan</h3>` + K.table([{ label: "Disimpan", key: "dibuat" }, { label: "Untuk minggu", get: (r) => tglPanjang(r.minggu) },
    { label: "Perkiraan", num: true, get: (r) => rp(r.total) }, { label: "Anggaran", num: true, get: (r) => rp(r.anggaran) }], S.rencana) + "</div>";
}

/* ---------- 5. Langganan (transaksi) ---------- */
const LANGKAH = ["Paket", "Data usaha", "Pembayaran", "Konfirmasi", "Selesai"];
function simpanL(L) { lg.set(L); }
function vLangganan() {
  const L = langganan();
  const bar = `<div class="steps-bar no-print">` + LANGKAH.map((n, i) => `<span class="${i + 1 === L.langkah ? "on" : i + 1 < L.langkah ? "done" : ""}">${i + 1}. ${n}</span>`).join("") + "</div>";
  const paket = C.plans.find((p) => p.id === L.paket);
  let isi = "";
  if (L.langkah === 1) {
    isi = `<form id="f1" novalidate><div class="plan-pick">` + C.plans.map((p) => `<label><input type="radio" name="paket" value="${p.id}" ${L.paket === p.id || (!L.paket && p.featured) ? "checked" : ""}>` +
      `<b>${K.esc(p.name)}</b><div style="font-size:1.5rem;font-weight:800;margin:6px 0">${p.price ? K.rp(p.price) + `<small class="muted">${p.period}</small>` : "Gratis"}</div>` +
      `<ul class="small">${p.items.map((i) => `<li>${K.esc(i)}</li>`).join("")}</ul></label>`).join("") +
      `</div><p class="small muted">Harga adalah harga usulan kelompok pada versi uji coba.</p><button class="btn">Lanjut</button></form>`;
  } else if (L.langkah === 2) {
    const d = L.data || {};
    isi = `<form id="f2" novalidate><div class="form-grid">
      <div class="field"><label for="nu">Nama usaha</label><input id="nu" required minlength="3" maxlength="60" value="${K.esc(d.usaha || "")}" placeholder="Warung Makan Sederhana"></div>
      <div class="field"><label for="np">Nama pemilik</label><input id="np" required minlength="3" maxlength="60" value="${K.esc(d.pemilik || "")}"></div>
      <div class="field"><label for="wa">Nomor WhatsApp</label><input id="wa" required inputmode="tel" value="${K.esc(d.wa || "")}" placeholder="08xxxxxxxxxx"><div class="hint">Untuk konfirmasi pembayaran dan pengingat Senin.</div></div>
      <div class="field"><label for="kc">Kecamatan</label><select id="kc" required>${["", "Tembalang", "Banyumanik", "Gunungpati", "Semarang Selatan", "Candisari", "Pedurungan", "Lainnya"].map((k) => `<option value="${k}" ${d.kec === k ? "selected" : ""}>${k || "Pilih kecamatan"}</option>`).join("")}</select></div>
      </div><p class="small muted">Data ini hanya disimpan di browser Anda. Data dikirim ke tim hanya bila Anda menekan tombol WhatsApp di langkah pembayaran.</p>
      <div class="btn-row"><button type="button" class="btn ghost" data-mundur>Kembali</button><button class="btn">Lanjut ke pembayaran</button></div></form>`;
  } else if (L.langkah === 3) {
    const P = C.pembayaran, adaTujuan = P.noRekening || P.qrisGambar;
    isi = `<div class="panel-grid wide"><div><h3>Pesanan ${K.esc(L.order.id)}</h3>
      <div class="receipt-box"><div class="ln"><span>Paket ${K.esc(paket.name)} (1 bulan)</span><span>${K.rp(paket.price)}</span></div>
      <div class="ln"><span>Kode unik transfer</span><span>${K.rp(L.order.kodeUnik)}</span></div><hr>
      <div class="ln"><b>Total dibayar</b><b>${K.rp(L.order.total)}</b></div></div>
      <form id="f3" novalidate style="margin-top:16px"><div class="field"><label>Metode pembayaran</label>
      <select id="mt"><option value="qris" ${L.order.metode === "qris" ? "selected" : ""}>QRIS (semua e-wallet dan m-banking)</option><option value="transfer" ${L.order.metode === "transfer" ? "selected" : ""}>Transfer bank</option></select></div>
      <div id="instruksi"></div>
      <div class="btn-row"><button type="button" class="btn ghost" data-mundur>Kembali</button><button class="btn">Saya sudah membayar</button></div></form></div>
      <div class="card flat"><h3>Cara kerja pembayaran</h3><ol class="small"><li>Bayar tepat sebesar total (kode unik membantu tim mencocokkan transfer).</li><li>Tekan "Saya sudah membayar"; pesan berisi nomor pesanan terkirim ke WhatsApp tim.</li><li>Tim memeriksa mutasi lalu mengaktifkan paket.</li></ol>
      ${adaTujuan ? "" : `<p class="notice small">Tujuan pembayaran tim belum diisi di <span class="mono">dasbor/config.js</span>. Selama itu, gunakan tombol verifikasi mode uji coba di langkah berikut untuk mencoba alur sampai selesai.</p>`}</div></div>`;
  } else if (L.langkah === 4) {
    isi = `<div class="card flat"><h3>Menunggu verifikasi pembayaran</h3><p>Pesanan <b>${K.esc(L.order.id)}</b> sebesar <b>${K.rp(L.order.total)}</b> lewat ${L.order.metode === "qris" ? "QRIS" : "transfer bank"} dicatat pada ${K.esc(L.order.dibayar)}.</p>
      <p class="small muted">Pada layanan sungguhan, tim memverifikasi mutasi rekening lalu paket aktif. Versi uji coba belum tersambung ke payment gateway, jadi verifikasi bisa disimulasikan agar alur bisa dicoba sampai selesai.</p>
      <div class="btn-row"><button class="btn" id="bVerif">Verifikasi pembayaran (mode uji coba)</button><button class="btn ghost" id="bWa2">Kirim ulang konfirmasi WhatsApp</button><button class="btn ghost" data-mundur>Kembali</button></div></div>`;
  } else {
    const d = L.data || {};
    isi = `<div class="receipt-box" id="kuitansi"><div style="text-align:center"><b>KUITANSI HARGAPEKAN</b><br><span class="small">Layanan saran belanja bahan baku · Kelompok 11 Lab Sains Data Undip</span></div><hr>
      <div class="ln"><span>No. pesanan</span><span>${K.esc(L.order ? L.order.id : "-")}</span></div>
      <div class="ln"><span>Tanggal lunas</span><span>${K.esc(L.lunasPada)}</span></div>
      <div class="ln"><span>Pelanggan</span><span>${K.esc(d.usaha || "-")}</span></div>
      <div class="ln"><span>Paket</span><span>${K.esc(L.namaPaket)}</span></div>
      <div class="ln"><span>Berlaku sampai</span><span>${tglPanjang(L.aktifSampai)}</span></div><hr>
      <div class="ln"><b>Dibayar</b><b>${K.rp(L.order ? L.order.total : 0)}</b></div>
      <div class="ln"><span>Metode</span><span>${L.order ? (L.order.metode === "qris" ? "QRIS" : "Transfer bank") : "-"}</span></div>
      <div class="ln"><span>Status</span><span>LUNAS${L.ujiCoba ? " (mode uji coba)" : ""}</span></div></div>
      <div class="btn-row no-print" style="margin-top:14px"><button class="btn" onclick="window.print()">Cetak / simpan PDF</button><button class="btn soft" data-tab="saran">Buka saran belanja</button><button class="btn ghost" id="bBaru">Ganti paket</button></div>`;
  }
  main.innerHTML = kepala("Langganan", L.langkah === 5 ? "Transaksi selesai" : "Pilih paket dan selesaikan pembayaran") + bar + `<div class="card">${isi}</div>`;

  K.$$("[data-mundur]").forEach((b) => b.onclick = () => { L.langkah = Math.max(1, L.langkah - 1); simpanL(L); vLangganan(); });
  const f1 = K.$("#f1"); if (f1) f1.onsubmit = (e) => {
    e.preventDefault();
    const p = C.plans.find((x) => x.id === K.$("input[name=paket]:checked", f1).value);
    Object.assign(L, { paket: p.id, namaPaket: p.name, langkah: 2 });
    K.track("InitiateCheckout", { value: p.price, currency: "IDR", content_name: "HargaPekan " + p.name });
    simpanL(L); vLangganan();
  };
  const f2 = K.$("#f2"); if (f2) f2.onsubmit = (e) => {
    e.preventDefault();
    let ok = K.validate(f2);
    const wa = K.$("#wa").value.replace(/[^\d]/g, "").replace(/^0/, "62");
    const fw = K.$("#wa").closest(".field");
    if (K.$("#wa").value && !/^62\d{9,12}$/.test(wa)) { ok = false; fw.classList.add("invalid"); fw.insertAdjacentHTML("beforeend", '<div class="err">Nomor WhatsApp Indonesia 10–13 digit, diawali 08 atau 62.</div>'); }
    if (!ok) return;
    L.data = { usaha: K.$("#nu").value.trim(), pemilik: K.$("#np").value.trim(), wa, kec: K.$("#kc").value };
    if (paket.price === 0) {   // paket gratis langsung aktif tanpa pembayaran
      Object.assign(L, { status: "lunas", langkah: 5, lunasPada: new Date().toLocaleString("id-ID"), aktifSampai: K.iso(K.addDays(new Date(), 3650)), order: { id: "HP-GRATIS", total: 0, metode: "qris" } });
      simpanL(L); return vLangganan();
    }
    const now = new Date();
    L.order = L.order && L.order.paket === paket.id ? L.order : {
      id: "HP-" + K.iso(now).replace(/-/g, "") + "-" + Math.random().toString(36).slice(2, 6).toUpperCase(),
      paket: paket.id, kodeUnik: 1 + Math.floor(Math.random() * 299), metode: "qris" };
    L.order.total = paket.price + L.order.kodeUnik;
    L.langkah = 3; simpanL(L); vLangganan();
  };
  const f3 = K.$("#f3"); if (f3) {
    const instr = () => {
      const P = C.pembayaran, m = K.$("#mt").value;
      K.$("#instruksi").innerHTML = m === "qris"
        ? (P.qrisGambar ? `<img src="${K.esc(P.qrisGambar)}" alt="QRIS HargaPekan" style="max-width:220px;border:1px solid var(--line);border-radius:12px">` : `<p class="small muted">Gambar QRIS tim belum diisi.</p>`)
        : (P.noRekening ? `<p>${K.esc(P.bank)} <b class="mono">${K.esc(P.noRekening)}</b> a.n. ${K.esc(P.atasNama)}</p>` : `<p class="small muted">Nomor rekening tim belum diisi.</p>`);
    };
    K.$("#mt").onchange = () => { L.order.metode = K.$("#mt").value; simpanL(L); instr(); };
    instr();
    f3.onsubmit = (e) => {
      e.preventDefault();
      L.order.metode = K.$("#mt").value; L.order.dibayar = new Date().toLocaleString("id-ID"); L.status = "menunggu"; L.langkah = 4; simpanL(L);
      kirimWa(L); vLangganan();
    };
  }
  const bv = K.$("#bVerif"); if (bv) bv.onclick = () => {
    Object.assign(L, { status: "lunas", langkah: 5, ujiCoba: true, lunasPada: new Date().toLocaleString("id-ID"), aktifSampai: K.iso(K.addDays(new Date(), 30)) });
    K.track("Purchase", { value: L.order.total, currency: "IDR", content_name: "HargaPekan " + L.namaPaket });
    simpanL(L); vLangganan(); K.toast("Pembayaran terverifikasi, paket aktif");
  };
  const bw = K.$("#bWa2"); if (bw) bw.onclick = () => kirimWa(L);
  const bb = K.$("#bBaru"); if (bb) bb.onclick = () => { simpanL({ langkah: 1, status: "draft", data: L.data }); vLangganan(); };
}
function kirimWa(L) {
  const t = `Halo tim HargaPekan, saya sudah membayar.\nNo. pesanan: ${L.order.id}\nPaket: ${L.namaPaket}\nTotal: ${K.rp(L.order.total)}\nMetode: ${L.order.metode === "qris" ? "QRIS" : "Transfer"}\nUsaha: ${L.data.usaha}`;
  if (C.waNumber) K.wa(t); else K.toast("Nomor WhatsApp tim belum diisi; konfirmasi dicatat di perangkat ini");
}

/* ---------- Jalankan ---------- */
K.ICONS.bayar = '<rect x="2" y="5" width="20" height="14" rx="2"/><path d="M2 10h20M6 15h4"/>';
K.TABS = [
  { id: "terjadi", label: "Terjadi", sub: "Deskriptif: harga lima bahan", icon: "desk" },
  { id: "mengapa", label: "Mengapa", sub: "Diagnostik: hari besar, hujan, bulan", icon: "diag" },
  { id: "depan", label: "Minggu depan", sub: "Prediktif: perkiraan 2 minggu", icon: "pred" },
  { id: "saran", label: "Saran", sub: "Preskriptif: rencana belanja", icon: "pres" },
  { id: "langganan", label: "Langganan", sub: "Paket dan pembayaran", icon: "bayar" }
];
const VIEWS = { terjadi: vTerjadi, mengapa: vMengapa, depan: vDepan, saran: vSaran, langganan: vLangganan };
const status = document.getElementById("status");
(async () => {
  try {
    META = await (await fetch("data/meta.json", { cache: "no-store" })).json();
    await bukaDB();
    BAHAN = await q("SELECT kode_komoditas, nama FROM komoditas WHERE dipantau ORDER BY nama");
    status.remove();
    document.getElementById("foot").innerHTML = `Data harga: <a href="https://www.bi.go.id/hargapangan" target="_blank" rel="noopener">PIHPS Nasional, Bank Indonesia</a> (pasar tradisional Kota Semarang), sampai ${tglPanjang(META.data_sampai)}, ${K.num(META.baris_harga)} baris. Curah hujan: <a href="https://open-meteo.com" target="_blank" rel="noopener">Open-Meteo</a> (ERA5, CC BY 4.0). Libur: SKB 3 Menteri. Diperbarui otomatis ${K.esc(META.diperbarui)} WIB. HargaPekan tidak berafiliasi dengan Bank Indonesia. <a href="${REPO.replace("/blob/main/", "")}" target="_blank" rel="noopener">Kode sumber</a>`;
    K.shell({ mark: "H", name: "HargaPekan", home: "../", brandHref: "../", foot: "Data: PIHPS Bank Indonesia<br>Diperbarui " + K.esc(META.diperbarui) + " WIB", render: (id) => VIEWS[id]() });
  } catch (e) {
    console.error(e);
    status.classList.add("err");
    status.innerHTML = `<div><b>Database gagal dibuka.</b><br><span class="small">${K.esc(e.message || e)}. Periksa koneksi internet lalu muat ulang halaman. Browser lama yang tidak mendukung WebAssembly tidak bisa membuka dasbor ini.</span></div>`;
  }
})();
