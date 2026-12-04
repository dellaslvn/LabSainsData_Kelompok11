"""Membuat memo keputusan (1 halaman), laporan akhir, dan slide presentasi dalam PDF dari data dasbor.
Semua angka diambil dari dasbor/data/dasbor.json, hasil query dan skrip di repo; tidak ada angka yang diketik tangan
kecuali ambang BMKG dan harga solar yang sumbernya disebut.

Cara pakai:  python laporan/buat_pdf.py   (dipanggil otomatis oleh etl/perbarui.py)
"""
from __future__ import annotations

import json
from datetime import date
from pathlib import Path

from reportlab.lib import colors
from reportlab.lib.enums import TA_LEFT
from reportlab.lib.pagesizes import A4, landscape
from reportlab.lib.styles import ParagraphStyle
from reportlab.lib.units import cm
from reportlab.platypus import (KeepTogether, PageBreak, Paragraph, SimpleDocTemplate, Spacer, Table,
                                TableStyle)

AKAR = Path(__file__).resolve().parent.parent
OUT = AKAR / "laporan"
LAUT, TINTA, ABU, GARIS = colors.HexColor("#0b4f5c"), colors.HexColor("#10242c"), colors.HexColor("#55666b"), colors.HexColor("#d6e0e0")
WARNA = {"Laik": colors.HexColor("#e3f5e5"), "Waspada": colors.HexColor("#fff3d6"), "Bahaya": colors.HexColor("#fde6e6")}
BULAN = ["Januari", "Februari", "Maret", "April", "Mei", "Juni", "Juli", "Agustus", "September", "Oktober", "November", "Desember"]
ANGGOTA = "Della Selviana (12010223140018), Keyra Anantasya P (12010223140080), Augustinus Giovanni (12010223140023)"

gaya = {
    "judul": ParagraphStyle("judul", fontName="Helvetica-Bold", fontSize=18, leading=22, textColor=LAUT, spaceAfter=6),
    "sub": ParagraphStyle("sub", fontName="Helvetica", fontSize=9.5, leading=13, textColor=ABU, spaceAfter=10),
    "h2": ParagraphStyle("h2", fontName="Helvetica-Bold", fontSize=12.5, leading=16, textColor=TINTA, spaceBefore=10, spaceAfter=4),
    "isi": ParagraphStyle("isi", fontName="Helvetica", fontSize=10.5, leading=14.5, textColor=TINTA, alignment=TA_LEFT, spaceAfter=5),
    "kecil": ParagraphStyle("kecil", fontName="Helvetica", fontSize=8.5, leading=11.5, textColor=ABU, spaceAfter=3),
    "sel": ParagraphStyle("sel", fontName="Helvetica", fontSize=9, leading=11.5, textColor=TINTA),
    "slj": ParagraphStyle("slj", fontName="Helvetica-Bold", fontSize=26, leading=31, textColor=LAUT, spaceAfter=14),
    "sli": ParagraphStyle("sli", fontName="Helvetica", fontSize=16, leading=23, textColor=TINTA, spaceAfter=8),
}


def tgl(s: str) -> str:
    d = date.fromisoformat(str(s)[:10])
    return f"{d.day} {BULAN[d.month - 1]} {d.year}"


def n(x, dp=1) -> str:
    return f"{float(x):,.{dp}f}".replace(",", "#").replace(".", ",").replace("#", ".")


def tabel(data, lebar, warna_baris=None, ukuran=9):
    t = Table([[Paragraph(str(c), gaya["sel"]) for c in r] for r in data], colWidths=lebar, repeatRows=1)
    st = [("BACKGROUND", (0, 0), (-1, 0), colors.HexColor("#e8f1f1")), ("LINEBELOW", (0, 0), (-1, -1), 0.5, GARIS),
          ("VALIGN", (0, 0), (-1, -1), "TOP"), ("TOPPADDING", (0, 0), (-1, -1), 3), ("BOTTOMPADDING", (0, 0), (-1, -1), 3)]
    for i, w in (warna_baris or {}).items():
        st.append(("BACKGROUND", (0, i), (-1, i), w))
    t.setStyle(TableStyle(st))
    return t


def ringkasan(D: dict) -> dict:
    q = D["query"]
    h = D["harian"]
    laik = sum(1 for r in h if r[4] == "Laik")
    g1 = {r["musim"]: r for r in q["G1-musim"]}
    g3 = q["G3-penyebab"]
    tot = {k: sum(r[k] for r in g3) for k in ("hanya_angin", "hanya_gelombang", "keduanya", "total_tidak_laik")}
    j = D["jadwal"]
    hit = {s: sum(1 for x in j if x["status"] == s) for s in ("Laik", "Waspada", "Bahaya")}
    uji = {e["metode"]: e for e in D["evaluasi"] if e["periode"] == "uji"}
    return {"hari": len(h), "laik": laik, "persen": 100 * laik / len(h), "g1": g1, "tot": tot, "jadwal": j, "hit": hit,
            "uji": uji, "d3": q["D3-rentetan-tidak-laik"][0], "d4": q["D4-sepuluh-hari-gelombang-tertinggi"][0],
            "ua": D["uji_aturan"]}


def kaki(canvas, doc):
    canvas.saveState()
    canvas.setFont("Helvetica", 7.5)
    canvas.setFillColor(ABU)
    canvas.drawString(doc.leftMargin, 1.1 * cm, "MelautPekan · Kelompok 11 Lab Sains Data, Bisnis Digital FEB Undip · "
                      "Data Open-Meteo (CC BY 4.0), ambang BMKG")
    canvas.drawRightString(doc.pagesize[0] - doc.rightMargin, 1.1 * cm, f"Halaman {doc.page}")
    canvas.restoreState()


def jadwal_tabel(R, lebar):
    data = [["Hari", "Gelombang maks (m)", "Angin maks (knot)", "Status", "Saran"]]
    warna = {}
    for i, x in enumerate(R["jadwal"], start=1):
        data.append([f"{x['hari']}, {tgl(x['tanggal'])}", n(x["gelombang_maks_m"], 2), n(x["angin_maks_kn"], 1), x["status"], x["saran"]])
        if x["status"] in WARNA:
            warna[i] = WARNA[x["status"]]
    return tabel(data, lebar, warna)


def memo(D, R):
    doc = SimpleDocTemplate(str(OUT / "memo-keputusan.pdf"), pagesize=A4, leftMargin=2 * cm, rightMargin=2 * cm,
                            topMargin=1.8 * cm, bottomMargin=1.8 * cm, title="Memo Keputusan MelautPekan")
    j, h = R["jadwal"], R["hit"]
    minggu = f"{tgl(j[0]['tanggal'])} s.d. {tgl(j[-1]['tanggal'])}" if j else "-"
    pm = D["prakiraan_model"]
    isi = [
        Paragraph("Memo keputusan: jadwal melaut minggu ini", gaya["judul"]),
        Paragraph(f"Untuk nelayan perahu kecil di pesisir Kota Semarang · Minggu {minggu} · Diperbarui {D['meta']['diperbarui']} WIB", gaya["sub"]),
        Paragraph("Keputusan", gaya["h2"]),
        Paragraph(f"Melaut pada hari berstatus <b>Laik</b> ({h['Laik']} hari), batasi pelayaran pada hari <b>Waspada</b> "
                  f"({h['Waspada']} hari), dan tidak melaut pada hari <b>Bahaya</b> ({h['Bahaya']} hari). Siapkan solar untuk "
                  f"<b>{h['Laik']} hari trip</b>: kebutuhan = {h['Laik']} x liter per trip perahu, dengan solar subsidi Rp6.800 per liter.", gaya["isi"]),
        Paragraph("Jadwal 7 hari", gaya["h2"]),
        jadwal_tabel(R, [3.6 * cm, 2.6 * cm, 2.5 * cm, 1.9 * cm, 6.4 * cm]),
        Spacer(1, 6),
        Paragraph("Dasar", gaya["h2"]),
        Paragraph(f"Status dihitung dari prakiraan harian Open-Meteo dengan ambang BMKG untuk perahu nelayan: angin lebih dari 15 knot "
                  f"dan gelombang di atas 1,25 m. Laik berarti keduanya di bawah ambang, Waspada berarti salah satu terlewati, "
                  f"Bahaya berarti keduanya terlewati. Model mingguan ({pm['metode']}) memperkirakan {n(pm['hari_laik_diperkirakan'], 1)} "
                  f"hari laik untuk minggu ini, dari data reanalisis sampai minggu {tgl(pm['data_sampai_minggu'])}.", gaya["isi"]),
        Paragraph(f"Sejak {tgl(D['meta']['data_awal'])}, {n(R['persen'], 0)}% hari di titik pengamatan berstatus laik. Hari tidak laik "
                  f"terkumpul pada musim Barat (Desember-Februari): hanya {n(R['g1']['Barat']['persen_laik'], 0)}% hari laik, dibanding "
                  f"{n(R['g1']['Timur']['persen_laik'], 0)}% pada musim Timur. Karena itu memo ini paling berguna dari Desember sampai Maret.", gaya["isi"]),
        Paragraph("Batasan", gaya["h2"]),
        Paragraph("Data gelombang berasal dari model beresolusi kasar (ERA5-Ocean sekitar 0,5 derajat); kondisi di dekat pantai bisa "
                  "berbeda. Bila BMKG mengeluarkan peringatan dini gelombang tinggi untuk perairan utara Jawa Tengah, ikuti peringatan "
                  "BMKG walaupun memo ini menyatakan laik.", gaya["isi"]),
        Paragraph(f"Disusun oleh Kelompok 11: {ANGGOTA}. Dasbor: dellaslvn.github.io/LabSainsData_Kelompok11/dasbor/", gaya["kecil"]),
    ]
    doc.build(isi, onFirstPage=kaki, onLaterPages=kaki)


def laporan(D, R):
    doc = SimpleDocTemplate(str(OUT / "laporan-akhir.pdf"), pagesize=A4, leftMargin=2.2 * cm, rightMargin=2.2 * cm,
                            topMargin=2 * cm, bottomMargin=2 * cm, title="Laporan Akhir MelautPekan")
    m, u, tot, ua = D["meta"], R["uji"], R["tot"], R["ua"]
    q = D["query"]
    isi = [
        Paragraph("MelautPekan: jadwal melaut mingguan untuk nelayan perahu kecil di Kota Semarang", gaya["judul"]),
        Paragraph(f"Laporan akhir Lab Sains Data · Kelompok 11 · {ANGGOTA} · Dosen pengampu: Nana Varian Januardi, S.E., MBA · "
                  f"Data s.d. {tgl(m['data_sampai'])}", gaya["sub"]),
        Paragraph("1. Pengguna dan keputusan", gaya["h2"]),
        Paragraph("Pengguna adalah nelayan perahu kecil dan kelompok usaha bersama (KUB) nelayan di pesisir Kota Semarang, seperti "
                  "Tambak Lorok dan Mangunharjo. Setiap Senin pagi mereka memutuskan hari apa saja melaut minggu ini dan berapa hari "
                  "solar yang disiapkan. Salah memutuskan berarti dua kerugian: berangkat pada hari berbahaya, atau membeli solar "
                  "untuk trip yang batal.", gaya["isi"]),
        Paragraph("2. Data", gaya["h2"]),
        Paragraph(f"Sumber publik tanpa kunci API: Open-Meteo Marine (gelombang, reanalisis ERA5-Ocean dan prakiraan), Open-Meteo "
                  f"Historical Weather (angin, arah angin, hujan, reanalisis ERA5), dan Open-Meteo Forecast (prakiraan 7 hari); "
                  f"lisensi CC BY 4.0. Titik pengamatan: {m['lokasi']}. Rentang: {tgl(m['data_awal'])} s.d. {tgl(m['data_sampai'])}, "
                  f"{m['hari_kondisi']:,} hari kondisi harian. Ambang keselamatan: BMKG, risiko pelayaran perahu nelayan pada angin "
                  f"lebih dari 15 knot dan gelombang di atas 1,25 m.".replace(",", "."), gaya["isi"]),
        Paragraph("Database DuckDB berlapis dua: staging (teks apa adanya) dan tabel bersih (kalender, musim, ambang, laut_harian, "
                  "cuaca_harian, kondisi_harian, prakiraan_harian). Pemeriksaan mutu (sql/mutu.sql) menghentikan pembaruan bila ada "
                  "tanggal ganda, nilai bukan angka, nilai di luar rentang, nilai kosong lebih dari 2%, atau lebih dari 7 hari hilang.", gaya["isi"]),
        tabel([["Pemeriksaan", "Jumlah"]] + [[r["pemeriksaan"], n(r["jumlah"], 0)] for r in D["mutu"]], [11 * cm, 3 * cm]),
        Paragraph("3. Deskriptif: apa yang terjadi", gaya["h2"]),
        Paragraph(f"{n(R['persen'], 0)}% hari ({n(R['laik'], 0)} dari {n(R['hari'], 0)}) berstatus laik. Rentetan tidak laik terpanjang "
                  f"{R['d3']['lama_hari']} hari ({tgl(R['d3']['mulai'])} s.d. {tgl(R['d3']['selesai'])}). Gelombang tertinggi "
                  f"{n(R['d4']['gelombang_maks_m'], 2)} m pada {tgl(R['d4']['tanggal'])}. Query D1-D5 ada di sql/deskriptif.", gaya["isi"]),
        Paragraph("4. Diagnostik: mengapa", gaya["h2"]),
        tabel([["Musim", "Hari", "Laik (%)", "Waspada (%)", "Bahaya (%)", "Gelombang maks rata-rata (m)", "Angin maks rata-rata (kn)"]] +
              [[r["musim"], r["hari"], n(r["persen_laik"]), n(r["persen_waspada"]), n(r["persen_bahaya"]), n(r["gelombang_maks_rata_m"], 2), n(r["angin_maks_rata_kn"])]
               for r in q["G1-musim"]], [2.4 * cm, 1.4 * cm, 1.8 * cm, 2 * cm, 1.8 * cm, 3 * cm, 3 * cm]),
        Spacer(1, 4),
        Paragraph(f"Musim angin menjelaskan hampir seluruh hari tidak laik (G1). Dari {tot['total_tidak_laik']} hari tidak laik, "
                  f"{tot['hanya_angin']} karena angin saja, {tot['hanya_gelombang']} karena gelombang saja, dan {tot['keduanya']} karena "
                  f"keduanya (G3), jadi angin adalah penghalang yang paling sering. Hari tidak laik terkumpul saat angin dominan dari "
                  f"barat (G2).", gaya["isi"]),
        Paragraph("5. Prediktif: berapa hari laik minggu ini", gaya["h2"]),
        Paragraph("Pada Senin, data reanalisis lengkap baru tersedia sampai dua minggu sebelumnya. Tiga metode dibandingkan pada "
                  "pembagian waktu latih, validasi (memilih metode), dan uji (hanya dilaporkan).", gaya["isi"]),
        tabel([["Metode", "MAE uji (hari)", "RMSE uji (hari)", "Tepat +-1 hari", "Dipilih pada validasi"]] +
              [[k, n(v["mae_hari"], 2), n(v["rmse_hari"], 2), n(v["persen_tepat_pm1_hari"], 0) + "%", "ya" if v["terpilih"] else ""] for k, v in u.items()],
              [3.5 * cm, 2.8 * cm, 2.8 * cm, 2.8 * cm, 3.5 * cm]),
        Spacer(1, 4),
        Paragraph("Karena sebagian besar minggu bernilai 7 hari laik, semua metode tampak tepat; perbedaannya hanya terlihat pada "
                  "musim Barat. Untuk jadwal harian minggu berjalan, sistem memakai prakiraan harian Open-Meteo, dan prakiraan itu "
                  "diarsipkan setiap minggu (data/arsip) agar ketepatannya bisa dinilai kemudian.", gaya["isi"]),
        Paragraph("6. Preskriptif: jadwal dan solar", gaya["h2"]),
        Paragraph("Aturan harian: Laik berarti melaut, Waspada berarti hanya bila perlu (dekat pantai, berombongan, pantau BMKG), "
                  "Bahaya berarti tidak melaut. Solar disiapkan untuk jumlah hari Laik. Uji aturan pada 52 minggu uji, bila "
                  "prakiraan harian belum tersedia:", gaya["isi"]),
        tabel([["Aturan", "Kelebihan (hari trip)", "Kekurangan (hari trip)", "Selisih per minggu"]] +
              [[r["aturan"], r["kelebihan_hari_trip"], r["kekurangan_hari_trip"], n(r["rata_selisih_per_minggu"], 2)] for r in ua],
              [6.5 * cm, 3 * cm, 3 * cm, 3 * cm]),
        Spacer(1, 4),
        Paragraph("Hasil uji ini jujur: di luar musim Barat, menyiapkan solar untuk 7 hari hampir selalu benar, sehingga nilai "
                  "MelautPekan terutama ada pada Desember-Maret, ketika hari tidak laik muncul dan prakiraan harian menentukan "
                  "hari mana yang dilewati.", gaya["isi"]),
        Paragraph("7. Sistem yang berjalan sendiri", gaya["h2"]),
        Paragraph("GitHub Actions menjalankan etl/perbarui.py setiap Senin 05.00 WIB: ambil data, cek mutu, bangun ulang database, "
                  "8 query, evaluasi ulang model (beralih ke pembanding bila metode terpilih kalah pada 8 catatan terakhir), jadwal, "
                  "ekspor dasbor, PDF ini, dan satu baris di log/pembaruan.md.", gaya["isi"]),
        Paragraph("8. Keterbatasan", gaya["h2"]),
        Paragraph("Resolusi data gelombang kasar dan akurasinya terbatas di pesisir; ambang BMKG adalah imbauan umum, bukan batas "
                  "untuk setiap perahu; belum ada validasi lapangan dengan nelayan; liter per trip tidak diketahui dan harus diisi "
                  "pengguna. Langkah berikutnya: wawancara nelayan Tambak Lorok untuk mencocokkan status dengan pengalaman mereka.", gaya["isi"]),
    ]
    doc.build(isi, onFirstPage=kaki, onLaterPages=kaki)


def slide(D, R):
    ukuran = landscape(A4)
    doc = SimpleDocTemplate(str(OUT / "slide.pdf"), pagesize=ukuran, leftMargin=2 * cm, rightMargin=2 * cm,
                            topMargin=1.8 * cm, bottomMargin=1.8 * cm, title="Slide MelautPekan")
    h, g1, tot, u = R["hit"], R["g1"], R["tot"], R["uji"]
    pilih = D["metode_terpilih"]
    s = []

    def hal(judul, *butir, extra=None):
        s.append(Paragraph(judul, gaya["slj"]))
        for b in butir:
            s.append(Paragraph(b, gaya["sli"]))
        if extra is not None:
            s.append(Spacer(1, 6))
            s.append(extra)
        s.append(PageBreak())

    hal("MelautPekan", "Jadwal melaut mingguan untuk nelayan perahu kecil di pesisir Kota Semarang",
        f"Kelompok 11 Lab Sains Data, Bisnis Digital FEB Undip<br/>{ANGGOTA}", f"Data s.d. {tgl(D['meta']['data_sampai'])}")
    hal("Pengguna dan keputusan", "Nelayan perahu kecil dan KUB nelayan di Tambak Lorok dan Mangunharjo.",
        "Setiap Senin pagi: hari apa saja melaut minggu ini, dan berapa hari solar yang disiapkan?",
        "Salah memutuskan: berangkat pada hari berbahaya, atau membeli solar untuk trip yang batal.")
    hal("Data", "Open-Meteo Marine dan Historical Weather (ERA5, ERA5-Ocean), prakiraan 7 hari; CC BY 4.0, tanpa kunci API.",
        f"{D['meta']['hari_kondisi']:,} hari kondisi harian sejak {tgl(D['meta']['data_awal'])}.".replace(",", "."),
        "Ambang BMKG perahu nelayan: angin lebih dari 15 knot, gelombang di atas 1,25 m.")
    hal("Apa yang terjadi", f"{n(R['persen'], 0)}% hari berstatus laik.",
        f"Rentetan tidak laik terpanjang {R['d3']['lama_hari']} hari ({tgl(R['d3']['mulai'])}).",
        f"Gelombang tertinggi {n(R['d4']['gelombang_maks_m'], 2)} m ({tgl(R['d4']['tanggal'])}).")
    hal("Mengapa", f"Musim Barat: {n(g1['Barat']['persen_laik'], 0)}% hari laik; musim Timur: {n(g1['Timur']['persen_laik'], 0)}%.",
        f"Penyebab hari tidak laik: angin saja {tot['hanya_angin']}, gelombang saja {tot['hanya_gelombang']}, keduanya {tot['keduanya']}.",
        "Hari buruk datang bersama angin dari barat.")
    hal("Seberapa tepat", f"Metode dipilih pada validasi: {pilih}.",
        "MAE uji: " + ", ".join(f"{k} {n(v['mae_hari'], 2)} hari" for k, v in u.items()) + ".",
        "Sebagian besar minggu bernilai 7 hari laik; perbedaan metode terlihat pada musim Barat.")
    hal("Jadwal minggu ini", f"{h['Laik']} hari laik, {h['Waspada']} waspada, {h['Bahaya']} bahaya. Siapkan solar untuk {h['Laik']} hari trip.",
        extra=jadwal_tabel(R, [5 * cm, 3.5 * cm, 3.5 * cm, 2.5 * cm, 10 * cm]))
    hal("Sistem berjalan sendiri", "GitHub Actions setiap Senin 05.00 WIB: ambil data, cek mutu, database, 8 query, evaluasi ulang, jadwal, dasbor, PDF, log.",
        "Dasbor: dellaslvn.github.io/LabSainsData_Kelompok11/dasbor/ dengan alur langganan sampai kuitansi.")
    hal("Kapan berguna, kapan tidak", "Paling berguna Desember-Maret, saat hari tidak laik muncul.",
        "Di luar musim itu, hampir semua hari laik; pembanding sederhana sudah cukup.",
        "Selalu dahulukan peringatan dini resmi BMKG.")
    s.append(Paragraph("Pembagian kerja", gaya["slj"]))
    s.append(Paragraph("Della: data, database, ETL, mutu, query, pembaruan otomatis.", gaya["sli"]))
    s.append(Paragraph("Keyra: model prediktif dan evaluasi ulang.", gaya["sli"]))
    s.append(Paragraph("Augustinus: preskriptif, dasbor, memo, dan slide.", gaya["sli"]))
    doc.build(s, onFirstPage=kaki, onLaterPages=kaki)


def jalankan(D: dict | None = None):
    if D is None:
        D = json.loads((AKAR / "dasbor" / "data" / "dasbor.json").read_text(encoding="utf-8"))
    OUT.mkdir(exist_ok=True)
    R = ringkasan(D)
    memo(D, R)
    laporan(D, R)
    slide(D, R)
    print("PDF dibuat: memo-keputusan.pdf, laporan-akhir.pdf, slide.pdf")


if __name__ == "__main__":
    jalankan()
