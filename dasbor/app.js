/* Dasbor MelautPekan. Membaca data/dasbor.json (ekspor dari melautpekan.duckdb oleh etl/perbarui.py).
   Tanpa pustaka luar: grafik digambar sebagai SVG. */
(function () {
  "use strict";
  const C = window.CONFIG;
  const $ = (s, el = document) => el.querySelector(s);
  const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const BULAN = ["Jan", "Feb", "Mar", "Apr", "Mei", "Jun", "Jul", "Agu", "Sep", "Okt", "Nov", "Des"];
  const BULAN_P = ["Januari", "Februari", "Maret", "April", "Mei", "Juni", "Juli", "Agustus", "September", "Oktober", "November", "Desember"];
  const HARI = ["Minggu", "Senin", "Selasa", "Rabu", "Kamis", "Jumat", "Sabtu"];
  const STATUS = {
    Laik: { ikon: "✓", teks: "Laik melaut", warna: "#0aac23" },
    Waspada: { ikon: "!", teks: "Waspada", warna: "#fbb315" },
    Bahaya: { ikon: "✕", teks: "Bahaya", warna: "#dc3c3d" },
  };
  const S1 = "#257de0", S2 = "#f47230", S3 = "#00b894";

  const tgl = (s) => { const [y, m, d] = String(s).slice(0, 10).split("-").map(Number); return new Date(y, m - 1, d); };
  const iso = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
  const tPendek = (s) => { const d = tgl(s); return `${d.getDate()} ${BULAN[d.getMonth()]}`; };
  const tPanjang = (s) => { const d = tgl(s); return `${d.getDate()} ${BULAN_P[d.getMonth()]} ${d.getFullYear()}`; };
  const n = (x, dp = 1) => (x === null || x === undefined || x === "" || Number.isNaN(+x)) ? "–" :
    (+x).toLocaleString("id-ID", { minimumFractionDigits: dp, maximumFractionDigits: dp });
  const rp = (x) => "Rp" + Math.round(x).toLocaleString("id-ID");

  const simpan = {
    get(k, awal) { try { return JSON.parse(localStorage.getItem(k)) ?? awal; } catch (e) { return awal; } },
    set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) { /* penyimpanan browser tidak tersedia */ } },
  };
  let D = null;

  /* ---------- Tooltip ---------- */
  const tip = $("#tip");
  function tunjuk(html, ev) {
    tip.innerHTML = html; tip.hidden = false;
    const w = tip.offsetWidth, h = tip.offsetHeight;
    let x = ev.clientX + 14, y = ev.clientY - h - 12;
    if (x + w > innerWidth - 8) x = ev.clientX - w - 14;
    if (y < 8) y = ev.clientY + 16;
    tip.style.left = x + "px"; tip.style.top = y + "px";
  }
  const sembunyi = () => { tip.hidden = true; };

  /* ---------- Grafik garis (satu sumbu y) ---------- */
  function grafikGaris(el, { seri, xLabel, yMin = 0, yMax, ambang, tinggi = 260, yFormat = (v) => n(v, 0), tipFn }) {
    const W = Math.max(320, el.clientWidth || 640), H = tinggi, kiri = 40, kanan = 14, atas = 14, bawah = 28;
    const N = seri[0].nilai.length;
    const semua = seri.flatMap((s) => s.nilai.filter((v) => v !== null));
    const maks = yMax ?? Math.max(...semua, ambang ? ambang.y : 0) * 1.12;
    const X = (i) => kiri + (N <= 1 ? 0 : (i * (W - kiri - kanan)) / (N - 1));
    const Y = (v) => atas + (1 - (v - yMin) / (maks - yMin)) * (H - atas - bawah);
    const langkah = langkahBulat((maks - yMin) / 4);
    let g = "";
    for (let v = yMin; v <= maks + 1e-9; v += langkah)
      g += `<line x1="${kiri}" x2="${W - kanan}" y1="${Y(v)}" y2="${Y(v)}"/>`;
    let sb = "";
    for (let v = yMin; v <= maks + 1e-9; v += langkah)
      sb += `<text x="${kiri - 6}" y="${Y(v) + 4}" text-anchor="end">${yFormat(v)}</text>`;
    const tiap = Math.max(1, Math.ceil(N / Math.floor((W - kiri) / 78)));
    for (let i = 0; i < N; i += tiap) sb += `<text x="${X(i)}" y="${H - 8}" text-anchor="${i === 0 ? "start" : "middle"}">${esc(xLabel(i))}</text>`;
    let am = "";
    if (ambang) am = `<g class="ambang"><line x1="${kiri}" x2="${W - kanan}" y1="${Y(ambang.y)}" y2="${Y(ambang.y)}"/>` +
      `<text x="${W - kanan}" y="${Y(ambang.y) - 6}" text-anchor="end">${esc(ambang.label)}</text></g>`;
    let garis = "";
    for (const s of seri) {
      let d = "", baru = true;
      s.nilai.forEach((v, i) => { if (v === null) { baru = true; return; } d += `${baru ? "M" : "L"}${X(i).toFixed(1)},${Y(v).toFixed(1)}`; baru = false; });
      if (s.area) garis += `<path d="${d}L${X(N - 1)},${Y(yMin)}L${X(0)},${Y(yMin)}Z" fill="${s.warna}" opacity=".1"/>`;
      garis += `<path d="${d}" fill="none" stroke="${s.warna}" stroke-width="2" stroke-linejoin="round" stroke-linecap="round"/>`;
    }
    el.innerHTML = `<svg viewBox="0 0 ${W} ${H}" role="img" aria-label="${esc(el.dataset.label || "Grafik")}">
      <g class="grid">${g}</g><g class="sumbu">${sb}</g>${am}${garis}
      <line class="silang" y1="${atas}" y2="${H - bawah}" x1="-10" x2="-10" visibility="hidden"/>
      <g class="titik"></g>
      <rect x="${kiri}" y="0" width="${W - kiri - kanan}" height="${H}" fill="transparent" style="cursor:crosshair"/></svg>`;
    const svg = $("svg", el), silang = $(".silang", svg), titik = $(".titik", svg), r = $("rect", svg);
    const gerak = (ev) => {
      const b = svg.getBoundingClientRect(), px = ((ev.clientX - b.left) / b.width) * W;
      const i = Math.max(0, Math.min(N - 1, Math.round(((px - kiri) / (W - kiri - kanan)) * (N - 1))));
      silang.setAttribute("x1", X(i)); silang.setAttribute("x2", X(i)); silang.setAttribute("visibility", "visible");
      titik.innerHTML = seri.map((s) => s.nilai[i] === null ? "" :
        `<circle cx="${X(i)}" cy="${Y(s.nilai[i])}" r="5" fill="${s.warna}" stroke="#fff" stroke-width="2"/>`).join("");
      tunjuk(tipFn(i), ev);
    };
    r.addEventListener("pointermove", gerak);
    r.addEventListener("pointerdown", gerak);
    r.addEventListener("pointerleave", () => { silang.setAttribute("visibility", "hidden"); titik.innerHTML = ""; sembunyi(); });
  }
  function langkahBulat(x) {
    const p = Math.pow(10, Math.floor(Math.log10(x))), f = x / p;
    return (f <= 1 ? 1 : f <= 2 ? 2 : f <= 2.5 ? 2.5 : f <= 5 ? 5 : 10) * p;
  }

  /* ---------- Batang mendatar bertumpuk (persen atau jumlah) ---------- */
  function batangTumpuk(el, { baris, bagian, maks, satuan = "", tipFn }) {
    const W = Math.max(320, el.clientWidth || 640), kiri = 104, kanan = 46, tinggiB = 24, jarak = 18;
    const H = baris.length * (tinggiB + jarak);
    const lebar = W - kiri - kanan;
    let s = "";
    baris.forEach((b, i) => {
      const y = i * (tinggiB + jarak) + 4;
      s += `<text x="${kiri - 10}" y="${y + tinggiB / 2 + 5}" text-anchor="end" class="lbl">${esc(b.nama)}</text>`;
      let x = kiri, total = 0;
      bagian.forEach((bg, j) => {
        const v = +b[bg.kunci] || 0; total += v;
        const w = (v / maks) * lebar;
        if (w <= 0) return;
        const akhir = j === bagian.length - 1 || bagian.slice(j + 1).every((q) => !(+b[q.kunci]));
        const rx = akhir ? 4 : 0;
        s += `<path data-i="${i}" data-j="${j}" d="${pathBatang(x, y, Math.max(0, w - 2), tinggiB, rx)}" fill="${bg.warna}"/>`;
        if (w > 44) s += `<text x="${x + 8}" y="${y + tinggiB / 2 + 5}" class="isi" fill="${bg.teksTerang ? "#10242c" : "#fff"}" pointer-events="none">${n(v, satuan === "%" ? 0 : 0)}${satuan}</text>`;
        x += w;
      });
      if (satuan !== "%") s += `<text x="${x + 6}" y="${y + tinggiB / 2 + 5}" class="lbl">${n(total, 0)}</text>`;
      else if (bagian.length === 1 && (total / maks) * lebar <= 44) s += `<text x="${x + 6}" y="${y + tinggiB / 2 + 5}" class="lbl">${n(total, 0)}%</text>`;
    });
    el.innerHTML = `<svg viewBox="0 0 ${W} ${H}" role="img" aria-label="${esc(el.dataset.label || "Grafik batang")}"><style>.lbl{font-size:13px;fill:#10242c;font-family:Barlow,sans-serif}.isi{font-size:13px;font-weight:600;font-family:'Barlow Condensed',sans-serif}</style>${s}</svg>`;
    el.querySelectorAll("path").forEach((p) => {
      const f = (ev) => tunjuk(tipFn(baris[+p.dataset.i], bagian[+p.dataset.j]), ev);
      p.addEventListener("pointermove", f); p.addEventListener("pointerdown", f); p.addEventListener("pointerleave", sembunyi);
    });
  }
  function pathBatang(x, y, w, h, rx) {
    rx = Math.min(rx, w / 2);
    return `M${x},${y}H${x + w - rx}Q${x + w},${y} ${x + w},${y + rx}V${y + h - rx}Q${x + w},${y + h} ${x + w - rx},${y + h}H${x}Z`;
  }
  const legenda = (items, garis = false) => `<ul class="legenda">${items.map(([nm, c]) => `<li><i class="${garis ? "garis-l" : ""}" style="--c:${c}"></i>${esc(nm)}</li>`).join("")}</ul>`;
  const lbl = (st) => { const s = STATUS[st]; return s ? `<span class="label">${s.ikon} ${s.teks}</span>` : `<span class="label">Belum ada data</span>`; };

  function tabel(kolom, rows, { kelas = (r) => "" } = {}) {
    return `<div class="gulir"><table><thead><tr>${kolom.map((k) => `<th class="${k.n ? "n" : ""}" scope="col">${esc(k.j)}</th>`).join("")}</tr></thead><tbody>` +
      rows.map((r) => `<tr class="${kelas(r)}">${kolom.map((k) => `<td class="${k.n ? "n" : ""}">${k.f ? k.f(r) : esc(r[k.k])}</td>`).join("")}</tr>`).join("") +
      `</tbody></table></div>`;
  }
  const detailTabel = (judul, isi) => `<details class="tabel-data"><summary>${esc(judul)}</summary>${isi}</details>`;

  /* ---------- Langganan ---------- */
  const KUNCI_L = "melautpekan_langganan_v1";
  const langganan = () => simpan.get(KUNCI_L, { langkah: 1, status: "draf" });
  const paketAktif = () => { const L = langganan(); return L.status === "lunas" && L.paket !== "pantau" && L.aktifSampai >= iso(new Date()); };

  /* ---------- Tampilan: Minggu ini ---------- */
  function vMingguIni() {
    const j = D.jadwal || [];
    const hariIni = iso(new Date());
    const hit = { Laik: 0, Waspada: 0, Bahaya: 0 };
    j.forEach((h) => { if (hit[h.status] !== undefined) hit[h.status]++; });
    const senin = j.length ? j[0].tanggal : D.prakiraan_model.minggu_mulai;
    const minggu = j.length ? `${tPendek(j[0].tanggal)} – ${tPanjang(j[j.length - 1].tanggal)}` : tPanjang(senin);
    const sisa = j.filter((h) => h.tanggal >= hariIni);
    const sisaLaik = sisa.filter((h) => h.status === "Laik").map((h) => h.hari);
    const pm = D.prakiraan_model, d5 = (D.query["D5-minggu-terakhir-vs-biasanya"] || [])[0];
    const liter = simpan.get("melautpekan_liter", C.literPerTripAwal);
    const harga = simpan.get("melautpekan_harga", D.meta.harga_solar);

    const kartu = j.map((h, i) => {
      const lewat = h.tanggal < hariIni, ini = h.tanggal === hariIni;
      const st = STATUS[h.status] ? h.status : "kosong";
      return `<article class="hari st-${st}${lewat ? " lewat-hari" : ""}${ini ? " hari-ini" : ""}" style="--i:${i}" aria-label="${esc(h.hari)} ${tPanjang(h.tanggal)}: ${esc(STATUS[h.status]?.teks || "tanpa data")}">
        <div class="nama"><b>${esc(h.hari)}${ini ? " · hari ini" : ""}</b><span>${tPendek(h.tanggal)}${lewat ? ", sudah lewat" : ""}</span></div>
        <div class="ukur">
          <div><strong class="${+h.gelombang_maks_m > 1.25 ? "lewat" : ""}">${n(h.gelombang_maks_m, 1)} m</strong>gelombang maks</div>
          <div><strong class="${+h.angin_maks_kn > 15 ? "lewat" : ""}">${n(h.angin_maks_kn, 0)} kn</strong>angin maks</div>
        </div>
        ${lbl(h.status)}
        <p class="saran">${h.status === "Laik" ? "" : esc(h.saran) + ". "}Hembusan ${n(h.hembusan_maks_kn, 0)} kn, hujan ${n(h.hujan_mm, 0)} mm</p>
      </article>`;
    }).join("");

    const judul = j.length ? `<span class="angka">${hit.Laik}</span> dari 7 hari laik melaut` : "Prakiraan minggu ini belum tersedia";
    const sub = j.length ? (hit.Waspada + hit.Bahaya ? `${hit.Waspada} hari waspada, ${hit.Bahaya} hari bahaya untuk perahu nelayan. ` : "Tidak ada hari waspada atau bahaya untuk perahu nelayan. ") +
      (sisa.length ? (sisaLaik.length ? `Hari laik yang tersisa: ${sisaLaik.join(", ")}.` : "Tidak ada hari laik tersisa minggu ini.") : "") : "Coba lagi setelah pembaruan Senin 05.00 WIB.";

    $("#halaman").innerHTML = `
      <section class="putusan">
        <p class="minggu">Minggu ini, ${minggu}</p>
        <h1>${judul}</h1>
        <p class="sub">${sub}</p>
      </section>
      <section aria-label="Jadwal 7 hari"><div class="papan">${kartu}</div>
        <p class="kecil redup" style="margin-top:10px">Status dari prakiraan Open-Meteo, dibuat ${esc(j.length ? (D.prakiraan_harian.find((p) => p[0] === j[0].tanggal) || [])[6] || "-" : "-")} WIB. Angka merah melewati ambang BMKG: angin di atas 15 knot atau gelombang di atas 1,25 m.</p>
      </section>
      <section class="dua lebar-kiri">
        <div class="panel kalk">
          <h2>Rencana solar minggu ini</h2>
          <p class="redup" style="margin:0">Siapkan solar hanya untuk hari laik. Isi sesuai perahu Anda; isian tersimpan di browser ini.</p>
          <div style="display:flex;gap:14px;flex-wrap:wrap">
            <label>Liter per trip<input id="liter" type="number" min="0" step="0.5" inputmode="decimal" value="${esc(liter)}"></label>
            <label>Harga solar (Rp/liter)<input id="harga" type="number" min="0" step="100" inputmode="numeric" value="${esc(harga)}"></label>
          </div>
          <div id="hasilSolar" aria-live="polite"></div>
          <p class="kecil redup" style="margin:0">Harga awal: solar subsidi Pertamina Rp6.800 per liter, belum berubah sejak 2 September 2026 (dicek 4 Desember 2026).</p>
        </div>
        <div class="panel">
          <h2>Pembanding</h2>
          <div class="ringkas" style="grid-template-columns:1fr 1fr">
            <div><div class="nilai">${n(pm.hari_laik_diperkirakan, 1)}</div><p>hari laik menurut model (${esc(pm.metode)}), dari data s.d. minggu ${tPendek(pm.data_sampai_minggu)}</p></div>
            ${d5 ? `<div><div class="nilai">${d5.hari_laik_minggu_ini} <span class="redup" style="font-size:1.1rem">vs ${n(d5.hari_laik_biasanya, 1)}</span></div><p>hari laik minggu ${tPendek(d5.minggu_mulai)} dibanding rata-rata minggu yang sama ${d5.tahun_pembanding} tahun sebelumnya</p></div>` : ""}
          </div>
          <div style="margin-top:14px;display:flex;gap:8px;flex-wrap:wrap" id="aksiJadwal"></div>
        </div>
      </section>
      <section class="catatan">
        <p><b>Selalu dahulukan peringatan resmi.</b> Bila BMKG mengeluarkan peringatan dini gelombang tinggi untuk perairan utara Jawa Tengah, ikuti peringatan itu walaupun jadwal di sini menyatakan laik. Data gelombang berasal dari model dengan resolusi kasar; kondisi di dekat pantai bisa berbeda.</p>
      </section>`;

    const hitungSolar = () => {
      const L = Math.max(0, parseFloat($("#liter").value) || 0), H = Math.max(0, parseFloat($("#harga").value) || 0);
      simpan.set("melautpekan_liter", L); simpan.set("melautpekan_harga", H);
      const trip = sisa.length ? sisa.filter((h) => h.status === "Laik").length : hit.Laik;
      const tidak = (sisa.length ? sisa.length : 7) - trip;
      $("#hasilSolar").innerHTML = `<div class="hasil">${n(trip * L, 1)} liter</div>
        <p style="margin:6px 0 0">${trip} hari trip × ${n(L, 1)} liter = <b>${rp(trip * L * H)}</b>.
        ${tidak > 0 ? `Tidak menyiapkan solar untuk ${tidak} hari yang tidak laik menghemat ${n(tidak * L, 1)} liter (${rp(tidak * L * H)}) dibanding menyiapkan untuk setiap hari${sisa.length < 7 ? " yang tersisa" : ""}.` : ""}</p>`;
    };
    $("#liter").addEventListener("input", hitungSolar); $("#harga").addEventListener("input", hitungSolar); hitungSolar();

    const aksi = $("#aksiJadwal");
    if (paketAktif()) {
      aksi.innerHTML = `<button class="btn kecil" id="unduh">Unduh jadwal (CSV)</button><button class="btn kecil garis" id="cetak">Cetak jadwal</button>`;
      $("#unduh").onclick = () => unduhCSV(`jadwal-melaut-${senin}.csv`, j);
      $("#cetak").onclick = () => print();
    } else {
      aksi.innerHTML = `<p class="kecil redup" style="margin:0 0 6px;width:100%">Unduh dan cetak jadwal tersedia di paket Kabar Senin.</p><button class="btn kecil garis" data-ke="langganan">Lihat paket</button>`;
    }
  }

  function unduhCSV(nama, rows) {
    const k = Object.keys(rows[0]);
    const isi = [k.join(","), ...rows.map((r) => k.map((x) => `"${String(r[x] ?? "").replace(/"/g, '""')}"`).join(","))].join("\n");
    const a = document.createElement("a");
    a.href = URL.createObjectURL(new Blob([isi], { type: "text/csv" })); a.download = nama; a.click();
  }

  /* ---------- Tampilan: Riwayat (deskriptif) ---------- */
  function vRiwayat() {
    const q = D.query, d1 = q["D1-hari-laik-mingguan"], d2 = q["D2-ringkasan-bulanan"], d3 = q["D3-rentetan-tidak-laik"], d4 = q["D4-sepuluh-hari-gelombang-tertinggi"];
    const total = D.harian.length, laik = D.harian.filter((h) => h[4] === "Laik").length;
    const rataMinggu = d1.reduce((a, r) => a + r.hari_laik, 0) / d1.length;
    $("#halaman").innerHTML = `
      <section class="kepala-bagian"><h2>Apa yang terjadi di laut sejak ${tPanjang(D.meta.data_awal)}</h2>
        <p>${n(total, 0)} hari kondisi laut di perairan depan Tambak Lorok, sampai ${tPanjang(D.meta.data_sampai)}.</p></section>
      <section class="ringkas">
        <div class="panel"><p>Hari laik dari seluruh hari</p><div class="nilai">${n((100 * laik) / total, 0)}%</div><p>${n(laik, 0)} dari ${n(total, 0)} hari</p></div>
        <div class="panel"><p>Rata-rata hari laik per minggu</p><div class="nilai">${n(rataMinggu, 1)}</div><p>dari ${d1.length} minggu lengkap</p></div>
        <div class="panel"><p>Rentetan tidak laik terpanjang</p><div class="nilai">${d3[0].lama_hari} hari</div><p>${tPendek(d3[0].mulai)} – ${tPanjang(d3[0].selesai)}</p></div>
        <div class="panel"><p>Gelombang tertinggi</p><div class="nilai">${n(d4[0].gelombang_maks_m, 2)} m</div><p>${tPanjang(d4[0].tanggal)}, musim ${esc(d4[0].musim)}</p></div>
      </section>
      <section class="panel">
        <div class="kepala-bagian"><h3>Hari laik per minggu</h3><div class="pilihan" role="group" aria-label="Rentang waktu">
          <button data-r="52">1 tahun</button><button data-r="156" aria-pressed="true">3 tahun</button><button data-r="0">Semua</button></div></div>
        <div class="grafik" id="gMinggu" data-label="Jumlah hari laik melaut per minggu"></div>
        ${detailTabel("Lihat tabel 12 minggu terakhir", tabel([{ j: "Minggu (Senin)", f: (r) => tPanjang(r.minggu_mulai) }, { j: "Laik", k: "hari_laik", n: 1 }, { j: "Waspada", k: "hari_waspada", n: 1 }, { j: "Bahaya", k: "hari_bahaya", n: 1 }, { j: "Gelombang maks rata-rata (m)", f: (r) => n(r.gelombang_maks_rata_m, 2), n: 1 }, { j: "Angin maks rata-rata (kn)", f: (r) => n(r.angin_maks_rata_kn, 1), n: 1 }], d1.slice(-12).reverse()))}
        <p class="kecil redup" style="margin:8px 0 0">Sumber: <a href="../sql/deskriptif/D1-hari-laik-mingguan.sql">D1</a>, hasil lengkap <a href="../sql/hasil/D1-hari-laik-mingguan.csv">CSV</a>.</p>
      </section>
      <section class="dua">
        <div class="panel"><h3>Gelombang maksimum harian, 90 hari terakhir</h3><div class="grafik" id="gGel" data-label="Gelombang maksimum harian"></div></div>
        <div class="panel"><h3>Angin maksimum harian, 90 hari terakhir</h3><div class="grafik" id="gAng" data-label="Angin maksimum harian"></div></div>
      </section>
      <section class="panel">
        <div class="kepala-bagian"><h3>Persentase hari laik per bulan</h3><p>Makin gelap, makin banyak hari laik. Sorot kotak untuk rinciannya.</p></div>
        <div class="panas" id="panas"></div>
        <div class="skala"><span>0%</span><span class="bar"></span><span>100%</span></div>
        <p class="kecil redup" style="margin:8px 0 0">Sumber: <a href="../sql/deskriptif/D2-ringkasan-bulanan.sql">D2</a>.</p>
      </section>
      <section class="dua">
        <div class="panel"><h3>Rentetan hari tidak laik terpanjang</h3>${tabel([{ j: "Mulai", f: (r) => tPanjang(r.mulai) }, { j: "Selesai", f: (r) => tPanjang(r.selesai) }, { j: "Lama (hari)", k: "lama_hari", n: 1 }], d3)}<p class="kecil redup" style="margin:8px 0 0">Sumber: <a href="../sql/deskriptif/D3-rentetan-tidak-laik.sql">D3</a>.</p></div>
        <div class="panel"><h3>Sepuluh hari gelombang tertinggi</h3>${tabel([{ j: "Tanggal", f: (r) => tPanjang(r.tanggal) }, { j: "Gelombang (m)", f: (r) => n(r.gelombang_maks_m, 2), n: 1 }, { j: "Angin (kn)", f: (r) => n(r.angin_maks_kn, 1), n: 1 }, { j: "Status", k: "status" }], d4)}<p class="kecil redup" style="margin:8px 0 0">Sumber: <a href="../sql/deskriptif/D4-sepuluh-hari-gelombang-tertinggi.sql">D4</a>.</p></div>
      </section>`;

    const gambarMinggu = (r) => {
      const data = r ? d1.slice(-r) : d1;
      grafikGaris($("#gMinggu"), {
        seri: [{ nilai: data.map((x) => x.hari_laik), warna: S1, area: true }], yMax: 7,
        yFormat: (v) => n(v, 0), xLabel: (i) => { const d = tgl(data[i].minggu_mulai); return `${BULAN[d.getMonth()]} ${String(d.getFullYear()).slice(2)}`; },
        tipFn: (i) => `Minggu ${tPanjang(data[i].minggu_mulai)}<br><b>${data[i].hari_laik} hari laik</b>, ${data[i].hari_waspada} waspada, ${data[i].hari_bahaya} bahaya`,
      });
      document.querySelectorAll(".pilihan button").forEach((b) => b.setAttribute("aria-pressed", String(+b.dataset.r === r)));
    };
    document.querySelectorAll(".pilihan button").forEach((b) => (b.onclick = () => gambarMinggu(+b.dataset.r)));
    gambarMinggu(156);

    const h90 = D.harian.slice(-90);
    const xl = (i) => tPendek(h90[i][0]);
    const tipH = (i) => `${HARI[tgl(h90[i][0]).getDay()]}, ${tPanjang(h90[i][0])}<br>Gelombang <b>${n(h90[i][1], 2)} m</b>, angin <b>${n(h90[i][2], 0)} kn</b><br>${STATUS[h90[i][4]].ikon} ${STATUS[h90[i][4]].teks}`;
    grafikGaris($("#gGel"), { seri: [{ nilai: h90.map((h) => h[1]), warna: S1 }], ambang: { y: 1.25, label: "ambang 1,25 m" }, xLabel: xl, yFormat: (v) => n(v, 1), tipFn: tipH, tinggi: 220 });
    grafikGaris($("#gAng"), { seri: [{ nilai: h90.map((h) => h[2]), warna: S2 }], ambang: { y: 15, label: "ambang 15 kn" }, xLabel: xl, yFormat: (v) => n(v, 0), tipFn: tipH, tinggi: 220 });

    const tahun = [...new Set(d2.map((r) => r.tahun))];
    const peta = Object.fromEntries(d2.map((r) => [`${r.tahun}-${r.bulan}`, r]));
    const warna = (p) => { const s = ["#cce3fd", "#9dc8f7", "#6aabf1", "#338ced", "#2370cd", "#1757ac", "#0e3d7e"]; return s[Math.min(6, Math.floor(p / 100 * 6.999))]; };
    let ph = `<div class="kepala"></div>${BULAN.map((b) => `<div class="kepala">${b}</div>`).join("")}`;
    tahun.forEach((t) => {
      ph += `<div class="th">${t}</div>`;
      for (let b = 1; b <= 12; b++) {
        const r = peta[`${t}-${b}`];
        ph += r ? `<div data-k="${t}-${b}" style="background:${warna(r.persen_laik)};color:${r.persen_laik > 45 ? "#fff" : "#10242c"}" tabindex="0" aria-label="${BULAN_P[b - 1]} ${t}: ${n(r.persen_laik, 0)} persen hari laik">${n(r.persen_laik, 0)}</div>` : `<div></div>`;
      }
    });
    $("#panas").innerHTML = ph;
    $("#panas").querySelectorAll("[data-k]").forEach((c) => {
      const r = peta[c.dataset.k];
      const f = (ev) => tunjuk(`${BULAN_P[r.bulan - 1]} ${r.tahun}<br><b>${n(r.persen_laik, 1)}% hari laik</b> (${r.hari} hari)<br>Gelombang maks rata-rata ${n(r.gelombang_maks_rata_m, 2)} m<br>Angin maks rata-rata ${n(r.angin_maks_rata_kn, 1)} kn`, ev);
      c.addEventListener("pointermove", f); c.addEventListener("pointerdown", f); c.addEventListener("pointerleave", sembunyi);
    });
  }

  /* ---------- Tampilan: Mengapa (diagnostik) ---------- */
  function vMengapa() {
    const g1 = D.query["G1-musim"], g2 = D.query["G2-arah-angin"], g3 = D.query["G3-penyebab"];
    const urut = [...g1].sort((a, b) => a.persen_laik - b.persen_laik);
    const buruk = urut[0], baik = urut[urut.length - 1];
    const tot = g3.reduce((a, r) => ({ a: a.a + r.hanya_angin, g: a.g + r.hanya_gelombang, k: a.k + r.keduanya }), { a: 0, g: 0, k: 0 });
    const semua = tot.a + tot.g + tot.k;
    const penyebabUtama = tot.a >= tot.g ? "angin" : "gelombang";
    const g2u = [...g2].sort((a, b) => b.persen_tidak_laik - a.persen_tidak_laik);
    $("#halaman").innerHTML = `
      <section class="kepala-bagian"><h2>Mengapa ada minggu yang buruk untuk melaut</h2>
        <p>Tiga dugaan diuji pada data harian: musim angin, arah angin, dan mana yang lebih sering melewati ambang (angin atau gelombang).</p></section>
      <section class="panel">
        <h3>Musim angin menentukan</h3>
        <p>Pada musim ${esc(buruk.musim)} hanya <b>${n(buruk.persen_laik, 0)}%</b> hari laik, sedangkan pada musim ${esc(baik.musim)} <b>${n(baik.persen_laik, 0)}%</b>. Musim mengikuti pembagian BMKG: Barat (Des–Feb), Peralihan I (Mar–Mei), Timur (Jun–Agu), Peralihan II (Sep–Nov).</p>
        ${legenda([["✓ Laik", STATUS.Laik.warna], ["! Waspada", STATUS.Waspada.warna], ["✕ Bahaya", STATUS.Bahaya.warna]])}
        <div class="grafik" id="gMusim" data-label="Persentase status hari per musim"></div>
        ${detailTabel("Lihat tabel", tabel([{ j: "Musim", k: "musim" }, { j: "Hari", k: "hari", n: 1 }, { j: "Laik (%)", f: (r) => n(r.persen_laik, 1), n: 1 }, { j: "Waspada (%)", f: (r) => n(r.persen_waspada, 1), n: 1 }, { j: "Bahaya (%)", f: (r) => n(r.persen_bahaya, 1), n: 1 }, { j: "Gelombang maks rata-rata (m)", f: (r) => n(r.gelombang_maks_rata_m, 2), n: 1 }, { j: "Angin maks rata-rata (kn)", f: (r) => n(r.angin_maks_rata_kn, 1), n: 1 }], g1))}
        <p class="kecil redup" style="margin:8px 0 0">Sumber: <a href="../sql/diagnostik/G1-musim.sql">G1</a>.</p>
      </section>
      <section class="dua">
        <div class="panel">
          <h3>Penyebab hari tidak laik</h3>
          <p>Dari ${n(semua, 0)} hari tidak laik, ${n((100 * tot.a) / semua, 0)}% karena angin saja, ${n((100 * tot.g) / semua, 0)}% karena gelombang saja, dan ${n((100 * tot.k) / semua, 0)}% karena keduanya. Yang paling sering menjadi penghalang adalah <b>${penyebabUtama}</b>.</p>
          ${legenda([["Angin saja", S1], ["Gelombang saja", S2], ["Keduanya", S3]])}
          <div class="grafik" id="gSebab" data-label="Penyebab hari tidak laik per musim"></div>
          <p class="kecil redup" style="margin:8px 0 0">Sumber: <a href="../sql/diagnostik/G3-penyebab.sql">G3</a>.</p>
        </div>
        <div class="panel">
          <h3>Arah angin pada hari tidak laik</h3>
          <p>Saat angin dominan bertiup dari ${esc(g2u[0].arah.toLowerCase())}, ${n(g2u[0].persen_tidak_laik, 0)}% harinya tidak laik. ${g2u.filter((r) => r.persen_tidak_laik < 1).length ? `Dari arah ${g2u.filter((r) => r.persen_tidak_laik < 1).map((r) => r.arah.toLowerCase()).join(", ")}, hari tidak laik kurang dari 1%.` : ""}</p>
          <div class="grafik" id="gArah" data-label="Persentase hari tidak laik menurut arah angin"></div>
          ${detailTabel("Lihat tabel", tabel([{ j: "Arah", k: "arah" }, { j: "Hari", k: "hari", n: 1 }, { j: "Porsi hari (%)", f: (r) => n(r.persen_dari_semua_hari, 1), n: 1 }, { j: "Tidak laik (%)", f: (r) => n(r.persen_tidak_laik, 1), n: 1 }, { j: "Angin maks (kn)", f: (r) => n(r.angin_maks_rata_kn, 1), n: 1 }], g2))}
          <p class="kecil redup" style="margin:8px 0 0">Sumber: <a href="../sql/diagnostik/G2-arah-angin.sql">G2</a>.</p>
        </div>
      </section>`;

    batangTumpuk($("#gMusim"), {
      baris: g1.map((r) => ({ ...r, nama: r.musim })), maks: 100, satuan: "%",
      bagian: [{ kunci: "persen_laik", warna: STATUS.Laik.warna, nama: "Laik" }, { kunci: "persen_waspada", warna: STATUS.Waspada.warna, nama: "Waspada", teksTerang: true }, { kunci: "persen_bahaya", warna: STATUS.Bahaya.warna, nama: "Bahaya" }],
      tipFn: (b, bg) => `Musim ${esc(b.musim)}<br><b>${n(b[bg.kunci], 1)}%</b> hari ${bg.nama.toLowerCase()}`,
    });
    const maksS = Math.max(...g3.map((r) => r.total_tidak_laik)) * 1.08;
    batangTumpuk($("#gSebab"), {
      baris: g3.map((r) => ({ ...r, nama: r.musim })), maks: maksS,
      bagian: [{ kunci: "hanya_angin", warna: S1, nama: "Angin saja" }, { kunci: "hanya_gelombang", warna: S2, nama: "Gelombang saja" }, { kunci: "keduanya", warna: S3, nama: "Keduanya" }],
      tipFn: (b, bg) => `Musim ${esc(b.musim)}<br>${bg.nama}: <b>${n(b[bg.kunci], 0)} hari</b>`,
    });
    batangTumpuk($("#gArah"), {
      baris: g2.map((r) => ({ ...r, nama: r.arah })), maks: 100, satuan: "%",
      bagian: [{ kunci: "persen_tidak_laik", warna: S1, nama: "Tidak laik" }],
      tipFn: (b) => `Angin dari ${esc(b.arah.toLowerCase())}<br><b>${n(b.persen_tidak_laik, 1)}%</b> hari tidak laik<br>${n(b.hari, 0)} hari (${n(b.persen_dari_semua_hari, 1)}% dari semua hari)`,
    });
  }

  /* ---------- Tampilan: Ketepatan (prediktif) ---------- */
  function vKetepatan() {
    const ev = D.evaluasi, r = D.evaluasi_rinci, ul = D.evaluasi_ulang.slice(-8).reverse();
    const uji = ev.filter((e) => e.periode === "uji"), val = ev.filter((e) => e.periode === "validasi");
    const pilih = D.metode_terpilih;
    const ujiP = uji.find((e) => e.metode === pilih);
    const nama = { persistensi: "Persistensi (2 minggu lalu)", klimatologi: "Klimatologi (minggu sama, tahun lalu)", regresi: "Regresi" };
    const kol = [{ j: "Metode", f: (e) => esc(nama[e.metode]) + (e.terpilih ? " · dipilih" : "") }, { j: "MAE (hari)", f: (e) => n(e.mae_hari, 2), n: 1 }, { j: "RMSE (hari)", f: (e) => n(e.rmse_hari, 2), n: 1 }, { j: "Tepat ±1 hari", f: (e) => n(e.persen_tepat_pm1_hari, 0) + "%", n: 1 }];
    const ua = D.uji_aturan;
    $("#halaman").innerHTML = `
      <section class="kepala-bagian"><h2>Seberapa tepat perkiraan hari laik</h2>
        <p>Setiap Senin, data yang pasti tersedia baru sampai dua minggu sebelumnya. Tiga cara memperkirakan jumlah hari laik dibandingkan pada minggu-minggu yang tidak dipakai untuk melatih.</p></section>
      <section class="ringkas">
        <div class="panel"><p>Metode dipakai</p><div class="nilai" style="font-size:1.6rem">${esc(nama[D.metode_dipakai])}</div><p>${esc(D.alasan_metode)}</p></div>
        <div class="panel"><p>Rata-rata meleset (uji, ${ujiP.jumlah_minggu} minggu)</p><div class="nilai">${n(ujiP.mae_hari, 2)} hari</div><p>Tepat ±1 hari pada ${n(ujiP.persen_tepat_pm1_hari, 0)}% minggu</p></div>
      </section>
      <section class="panel">
        <h3>Perkiraan vs kenyataan, 52 minggu uji</h3>
        ${legenda([["Kenyataan", S1], [nama[pilih] + " (dipilih)", S2], ...(pilih !== "klimatologi" ? [["Klimatologi", S3]] : [["Persistensi", S3]])], true)}
        <div class="grafik" id="gUji" data-label="Hari laik aktual dan perkiraan per minggu uji"></div>
      </section>
      <section class="dua">
        <div class="panel"><h3>Validasi (dasar memilih)</h3>${tabel(kol, val, { kelas: (e) => e.terpilih ? "terpilih" : "" })}</div>
        <div class="panel"><h3>Uji (hanya dilaporkan)</h3>${tabel(kol, uji, { kelas: (e) => e.terpilih ? "terpilih" : "" })}</div>
      </section>
      <section class="dua">
        <div class="panel"><h3>Evaluasi ulang tiap Senin</h3>
          <p class="redup kecil">Minggu lengkap terakhir diperkirakan ulang hanya dengan data sebelum minggu itu. Bila metode terpilih kalah pada 8 catatan terakhir, sistem beralih otomatis.</p>
          ${tabel([{ j: "Minggu", f: (x) => tPanjang(x.minggu_target) }, { j: "Aktual", k: "aktual_hari_laik", n: 1 }, { j: "Regresi", f: (x) => n(x.pred_regresi, 1), n: 1 }, { j: "Persistensi", f: (x) => n(x.pred_persistensi, 1), n: 1 }, { j: "Klimatologi", f: (x) => n(x.pred_klimatologi, 1), n: 1 }], ul)}
        </div>
        <div class="panel"><h3>Uji aturan solar (52 minggu)</h3>
          <p class="redup kecil">Bila prakiraan harian belum ada, berapa hari solar disiapkan? Selisih dalam hari trip; kali liter per trip untuk volume.</p>
          ${tabel([{ j: "Aturan", k: "aturan" }, { j: "Kelebihan", k: "kelebihan_hari_trip", n: 1 }, { j: "Kekurangan", k: "kekurangan_hari_trip", n: 1 }, { j: "Selisih per minggu", f: (x) => n(x.rata_selisih_per_minggu, 2), n: 1 }], ua)}
        </div>
      </section>
      <p class="kecil redup">Rincian metode: <a href="../model/hasil-evaluasi.md">model/hasil-evaluasi.md</a> dan <a href="../preskriptif/jadwal-melaut.md">preskriptif/jadwal-melaut.md</a>.</p>`;
    const pemb = pilih !== "klimatologi" ? "klimatologi" : "persistensi";
    grafikGaris($("#gUji"), {
      seri: [{ nilai: r.map((x) => x.aktual_hari_laik), warna: S1 }, { nilai: r.map((x) => x[`pred_${pilih}`]), warna: S2 }, { nilai: r.map((x) => x[`pred_${pemb}`]), warna: S3 }],
      yMax: 7, xLabel: (i) => tPendek(r[i].minggu_mulai),
      tipFn: (i) => `Minggu ${tPanjang(r[i].minggu_mulai)}<br>Kenyataan <b>${r[i].aktual_hari_laik}</b> hari<br>${esc(nama[pilih])}: <b>${n(r[i][`pred_${pilih}`], 1)}</b><br>${esc(nama[pemb])}: <b>${n(r[i][`pred_${pemb}`], 1)}</b>`,
    });
  }

  /* ---------- Tampilan: Data dan mutu ---------- */
  function vData() {
    const m = D.mutu, p = D.prakiraan_harian;
    $("#halaman").innerHTML = `
      <section class="kepala-bagian"><h2>Data, mutu, dan cara kerja</h2><p>Semua angka di dasbor berasal dari query dan skrip di repositori, dan bisa dihitung ulang.</p></section>
      <section class="dua">
        <div class="panel"><h3>Sumber</h3>
          <ul>
            <li><a href="https://open-meteo.com/en/docs/marine-weather-api">Open-Meteo Marine</a>: tinggi gelombang maksimum harian, reanalisis ERA5-Ocean (riwayat) dan prakiraan.</li>
            <li><a href="https://open-meteo.com/en/docs/historical-weather-api">Open-Meteo Historical Weather</a>: angin maksimum, arah angin dominan, dan hujan harian dari reanalisis ERA5.</li>
            <li><a href="https://open-meteo.com/en/docs">Open-Meteo Forecast</a>: prakiraan angin dan hujan 7 hari.</li>
            <li>BMKG: ambang risiko pelayaran perahu nelayan, angin lebih dari 15 knot dan gelombang di atas 1,25 m, yang dicantumkan pada setiap peringatan dini gelombang tinggi.</li>
          </ul>
          <p class="kecil redup">Titik: ${esc(D.meta.lokasi)}. Lisensi data Open-Meteo CC BY 4.0. Data ${tPanjang(D.meta.data_awal)} s.d. ${tPanjang(D.meta.data_sampai)}; pembaruan otomatis tiap Senin 05.00 WIB.</p>
          <h3 style="margin-top:16px">Unduh</h3>
          <p class="kecil"><a href="../data/sumber/laut_semarang.csv">laut_semarang.csv</a> · <a href="../data/sumber/cuaca_laut_semarang.csv">cuaca_laut_semarang.csv</a> · <a href="../data/sumber/prakiraan_semarang.csv">prakiraan_semarang.csv</a> · <a href="../sql/hasil/">hasil query</a></p>
        </div>
        <div class="panel"><h3>Pemeriksaan mutu terakhir</h3>${tabel([{ j: "Pemeriksaan", k: "pemeriksaan" }, { j: "Jumlah", f: (r) => n(r.jumlah, 0), n: 1 }], m)}
          <p class="kecil redup" style="margin:8px 0 0">Aturan pembersihan dan batas penghenti: <a href="../laporan-mutu-data.md">laporan-mutu-data.md</a>.</p></div>
      </section>
      <section class="panel"><h3>Prakiraan harian terakhir</h3>
        ${tabel([{ j: "Tanggal", f: (r) => `${HARI[tgl(r[0]).getDay()]}, ${tPanjang(r[0])}` }, { j: "Gelombang (m)", f: (r) => n(r[1], 2), n: 1 }, { j: "Angin (kn)", f: (r) => n(r[2], 1), n: 1 }, { j: "Hembusan (kn)", f: (r) => n(r[3], 1), n: 1 }, { j: "Hujan (mm)", f: (r) => n(r[4], 1), n: 1 }, { j: "Status", f: (r) => esc(r[5] || "–") }], p)}
      </section>`;
  }

  /* ---------- Tampilan: Langganan (transaksi) ---------- */
  function vLangganan() {
    const L = langganan();
    const P = C.paket;
    const langkah = ["Pilih paket", "Data perahu", "Bayar", "Konfirmasi", "Selesai"];
    const bar = `<ol class="langkah">${langkah.map((s, i) => `<li class="${i + 1 === L.langkah ? "aktif" : i + 1 < L.langkah ? "selesai" : ""}">${i + 1}. ${s}</li>`).join("")}</ol>`;
    const simpanL = (x) => { simpan.set(KUNCI_L, x); vLangganan(); };
    const pk = P.find((p) => p.id === L.paket);
    let isi = "";
    if (L.langkah === 1) {
      isi = `<div class="paket">${P.map((p) => `<div class="panel${p.unggulan ? " unggulan" : ""}"><h3>${esc(p.nama)}</h3>
        <div class="harga">${p.harga ? rp(p.harga) : "Gratis"}<span class="redup" style="font-size:1rem;font-family:var(--huruf)"> ${esc(p.periode)}</span></div>
        <ul>${p.isi.map((x) => `<li>${esc(x)}</li>`).join("")}</ul>
        <button class="btn${p.unggulan ? "" : " garis"}" data-paket="${p.id}">${p.harga ? "Pilih " + esc(p.nama) : "Pakai gratis"}</button></div>`).join("")}</div>
        <p class="kecil redup" style="margin-top:12px">Harga usulan kelompok, belum diuji ke calon pengguna.</p>`;
    } else if (L.langkah === 2) {
      isi = `<form class="form panel" id="fData" novalidate>
        <h3>Data perahu untuk paket ${esc(pk.nama)}</h3>
        <label>Nama nelayan atau kelompok<input name="nama" required autocomplete="name" value="${esc(L.nama || "")}"></label>
        <label>Nama perahu atau jumlah perahu<input name="perahu" required value="${esc(L.perahu || "")}"></label>
        <label>Nomor WhatsApp penerima jadwal<input name="wa" required inputmode="tel" placeholder="08xxxxxxxxxx" value="${esc(L.wa || "")}"></label>
        <label>Tempat berlabuh<select name="labuh">${["Tambak Lorok", "Mangunharjo", "Tugu", "Lainnya di Kota Semarang"].map((x) => `<option${L.labuh === x ? " selected" : ""}>${x}</option>`).join("")}</select></label>
        <p class="galat" id="galat" role="alert"></p>
        <p class="kecil redup" style="margin:0">Data hanya disimpan di browser ini sampai Anda mengirim konfirmasi lewat WhatsApp.</p>
        <div style="display:flex;gap:8px"><button type="button" class="btn garis" data-mundur>Kembali</button><button class="btn">Lanjut ke pembayaran</button></div></form>`;
    } else if (L.langkah === 3) {
      const b = C.pembayaran, ada = b.qrisGambar || b.noRekening;
      isi = `<div class="panel struk"><h3>Bayar ${esc(pk.nama)}</h3>
        <dl><dt>Nomor pesanan</dt><dd>${esc(L.noPesanan)}</dd><dt>Jumlah</dt><dd class="angka" style="font-size:1.6rem">${rp(L.total)}</dd><dt></dt><dd class="kecil redup" style="font-weight:400">termasuk kode unik ${L.kodeUnik} agar pembayaran mudah dicocokkan</dd></dl>
        ${ada ? `${b.qrisGambar ? `<p><img src="${esc(b.qrisGambar)}" alt="QRIS pembayaran MelautPekan" width="220"></p>` : ""}${b.noRekening ? `<p>Transfer ke <b>${esc(b.bank)} ${esc(b.noRekening)}</b> a.n. ${esc(b.atasNama)}.</p>` : ""}`
          : `<p class="catatan" style="margin-top:12px">Tujuan pembayaran belum diisi tim di <code>dasbor/config.js</code>. Selama uji coba, lanjutkan tanpa membayar.</p>`}
        <div style="display:flex;gap:8px;flex-wrap:wrap;margin-top:12px"><button class="btn garis" data-mundur>Kembali</button><button class="btn" data-sudahbayar>Saya sudah membayar</button></div></div>`;
    } else if (L.langkah === 4) {
      const wa = C.waNumber;
      const pesan = encodeURIComponent(`Konfirmasi MelautPekan\nPesanan: ${L.noPesanan}\nPaket: ${pk.nama}\nJumlah: ${rp(L.total)}\nNama: ${L.nama}\nPerahu: ${L.perahu}\nWA: ${L.wa}\nLabuh: ${L.labuh}`);
      isi = `<div class="panel struk"><h3>Konfirmasi pembayaran</h3>
        <p><span class="lencana tunggu">! Menunggu verifikasi tim</span></p>
        <p>Kirim bukti bayar lewat WhatsApp. Tim mencocokkan nomor pesanan dan jumlah, lalu mengaktifkan paket.</p>
        <div style="display:flex;gap:8px;flex-wrap:wrap">${wa ? `<a class="btn" target="_blank" rel="noopener" href="https://wa.me/${esc(wa)}?text=${pesan}">Kirim konfirmasi lewat WhatsApp</a>` : `<span class="kecil redup">Nomor WhatsApp tim belum diisi di <code>dasbor/config.js</code>.</span>`}
        <button class="btn garis" data-verifikasi>Verifikasi (mode uji coba)</button></div></div>`;
    } else {
      isi = `<div class="panel struk"><h3>Kuitansi</h3>
        <p><span class="lencana ok">✓ ${L.paket === "pantau" ? "Paket gratis aktif" : "Lunas, paket aktif"}</span></p>
        <dl><dt>Nomor pesanan</dt><dd>${esc(L.noPesanan || "-")}</dd><dt>Paket</dt><dd>${esc(pk.nama)}</dd><dt>Jumlah</dt><dd>${rp(L.total || 0)}</dd>
        <dt>Atas nama</dt><dd>${esc(L.nama || "-")}</dd><dt>Perahu</dt><dd>${esc(L.perahu || "-")}</dd><dt>Aktif sampai</dt><dd>${L.aktifSampai ? tPanjang(L.aktifSampai) : "-"}</dd><dt>Dibayar</dt><dd>${esc(L.dibayarPada || "-")}</dd></dl>
        <div style="display:flex;gap:8px;flex-wrap:wrap;margin-top:14px"><button class="btn" data-ke="minggu">Buka jadwal minggu ini</button><button class="btn garis" onclick="print()">Cetak kuitansi</button><button class="btn garis" data-ulang>Ganti paket</button></div></div>`;
    }
    $("#halaman").innerHTML = `<section class="kepala-bagian"><h2>Langganan</h2><p>Jadwal tetap bisa dilihat gratis. Paket berbayar mengirim jadwal ke WhatsApp setiap Senin pagi dan membuka unduh serta cetak.</p></section>${bar}${isi}`;

    document.querySelectorAll("[data-paket]").forEach((b) => (b.onclick = () => {
      const p = P.find((x) => x.id === b.dataset.paket);
      if (!p.harga) return simpanL({ langkah: 5, status: "lunas", paket: p.id, total: 0, aktifSampai: "2999-12-31" });
      simpanL({ ...L, paket: p.id, langkah: 2 });
    }));
    document.querySelectorAll("[data-mundur]").forEach((b) => (b.onclick = () => simpanL({ ...L, langkah: L.langkah - 1 })));
    const f = $("#fData");
    if (f) f.onsubmit = (e) => {
      e.preventDefault();
      const d = Object.fromEntries(new FormData(f));
      const wa = d.wa.replace(/\D/g, "");
      if (!d.nama.trim() || !d.perahu.trim()) return ($("#galat").textContent = "Isi nama dan perahu.");
      if (!/^(08|628)\d{8,12}$/.test(wa)) return ($("#galat").textContent = "Nomor WhatsApp harus diawali 08 atau 628, 10–14 angka.");
      const kode = 100 + Math.floor(Math.random() * 900);
      const no = "MP-" + iso(new Date()).replace(/-/g, "") + "-" + Math.random().toString(36).slice(2, 6).toUpperCase();
      simpanL({ ...L, ...d, wa, langkah: 3, kodeUnik: kode, noPesanan: no, total: pk.harga + kode, status: "menunggu" });
    };
    const sb = $("[data-sudahbayar]"); if (sb) sb.onclick = () => simpanL({ ...L, langkah: 4 });
    const vf = $("[data-verifikasi]"); if (vf) vf.onclick = () => {
      const s = new Date(); s.setMonth(s.getMonth() + 1);
      simpanL({ ...L, langkah: 5, status: "lunas", aktifSampai: iso(s), dibayarPada: new Date().toLocaleString("id-ID") });
    };
    const ul = $("[data-ulang]"); if (ul) ul.onclick = () => simpanL({ langkah: 1, status: "draf" });
  }

  /* ---------- Navigasi ---------- */
  const MENU = [
    ["minggu", "Minggu ini", vMingguIni], ["riwayat", "Riwayat", vRiwayat], ["mengapa", "Mengapa", vMengapa],
    ["ketepatan", "Ketepatan", vKetepatan], ["data", "Data dan mutu", vData], ["langganan", "Langganan", vLangganan],
  ];
  function buka(id, fokus) {
    if (!D) return;
    const m = MENU.find((x) => x[0] === id) || MENU[0];
    document.querySelectorAll("#tab button").forEach((b) => b.setAttribute("aria-selected", String(b.dataset.ke === m[0])));
    sembunyi();
    try { m[2](); } catch (e) { console.error(e); $("#halaman").innerHTML = `<p class="catatan">Bagian ini gagal ditampilkan: ${esc(e.message)}. Muat ulang halaman; bila tetap gagal, laporkan ke tim lewat repositori.</p>`; }
    if (location.hash.slice(1) !== m[0]) history.replaceState(null, "", "#" + m[0]);
    if (fokus) { scrollTo({ top: 0 }); $("#isi").focus({ preventScroll: true }); }
  }
  $("#tab").innerHTML = MENU.map(([id, nm]) => `<button type="button" role="tab" data-ke="${id}">${nm}</button>`).join("");
  $("#tab").setAttribute("role", "tablist");
  document.addEventListener("click", (e) => { const b = e.target.closest("[data-ke]"); if (b) { e.preventDefault(); buka(b.dataset.ke, true); } });
  addEventListener("hashchange", () => buka(location.hash.slice(1)));
  let tunda; addEventListener("resize", () => { clearTimeout(tunda); tunda = setTimeout(() => buka(location.hash.slice(1)), 200); });

  fetch("data/dasbor.json", { cache: "no-cache" }).then((r) => { if (!r.ok) throw new Error("HTTP " + r.status); return r.json(); }).then((d) => {
    D = d;
    $("#diperbarui").textContent = `Diperbarui ${tPendek(d.meta.diperbarui)} ${d.meta.diperbarui.slice(11)} WIB`;
    buka(location.hash.slice(1));
  }).catch((e) => {
    $("#halaman").innerHTML = `<p class="catatan">Data dasbor tidak bisa dibuka (${esc(e.message)}). Bila membuka dari komputer sendiri, jalankan <code>python -m http.server 8000</code> di folder repositori lalu buka <code>http://localhost:8000/dasbor/</code>.</p>`;
    $("#diperbarui").textContent = "Data tidak termuat";
  });
})();
