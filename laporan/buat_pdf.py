"""Membuat memo-keputusan.pdf, laporan-akhir.pdf, dan slide.pdf dari keluaran sistem.

Semua angka dibaca dari berkas hasil di repo (sql/hasil/, model/, preskriptif/, log/), bukan diketik tangan,
sehingga memo selalu cocok dengan dasbor setelah pembaruan terbaru.

    python laporan/buat_pdf.py
"""
from __future__ import annotations

import csv
import json
from datetime import date
from pathlib import Path

from reportlab.lib import colors
from reportlab.lib.enums import TA_CENTER
from reportlab.lib.pagesizes import A4, landscape
from reportlab.lib.styles import ParagraphStyle, getSampleStyleSheet
from reportlab.lib.units import cm
from reportlab.pdfbase import pdfmetrics
from reportlab.pdfbase.ttfonts import TTFont
from reportlab.platypus import (KeepTogether, PageBreak, Paragraph, SimpleDocTemplate, Spacer, Table,
                                TableStyle)

AKAR = Path(__file__).resolve().parent.parent
OUT = AKAR / "laporan"
HIJAU = colors.HexColor("#166534")

FONT, FONT_B = "Helvetica", "Helvetica-Bold"
_dv = Path("/usr/share/fonts/truetype/dejavu")
if (_dv / "DejaVuSans.ttf").exists():
    pdfmetrics.registerFont(TTFont("DejaVu", str(_dv / "DejaVuSans.ttf")))
    pdfmetrics.registerFont(TTFont("DejaVu-Bold", str(_dv / "DejaVuSans-Bold.ttf")))
    FONT, FONT_B = "DejaVu", "DejaVu-Bold"


def baca(p):
    with (AKAR / p).open(encoding="utf-8") as f:
        return list(csv.DictReader(f))


def rp(v):
    return "Rp" + f"{round(float(v)):,}".replace(",", ".")


def pct(v, d=1, tanda=True):
    s = f"{float(v):+.{d}f}" if tanda else f"{float(v):.{d}f}"
    return s.replace(".", ",") + "%"


def tgl(s):
    b = ["Januari", "Februari", "Maret", "April", "Mei", "Juni", "Juli", "Agustus", "September", "Oktober", "November", "Desember"]
    d = date.fromisoformat(str(s)[:10])
    return f"{d.day} {b[d.month - 1]} {d.year}"


# ---------- angka dari sistem ----------
D2 = {r["bahan"]: r for r in baca("sql/hasil/D2-ringkasan-per-bahan.csv")}
D3 = baca("sql/hasil/D3-perubahan-mingguan.csv")
D5 = {r["bahan"]: r for r in baca("sql/hasil/D5-posisi-harga-terkini.csv")}
G1 = baca("sql/hasil/G1-menjelang-hari-besar.csv")
G2 = baca("sql/hasil/G2-curah-hujan.csv")
EV = baca("model/evaluasi.csv")
UL = baca("model/evaluasi-ulang.csv")
SR = baca("preskriptif/saran-belanja.csv")
UJI = baca("preskriptif/uji-aturan.csv")
MUTU = {int(r["no"]): int(r["jumlah"]) for r in baca("sql/hasil/mutu.csv")}
META = json.loads((AKAR / "dasbor/data/meta.json").read_text())
KEB = {"CMK": 3, "BMS": 4, "BPS": 2, "TAR": 10, "MGC": 8}   # sama dengan dasbor/config.js


def g1(bahan, kel):
    return next(r for r in G1 if r["bahan"] == bahan and r["kelompok"] == kel)


def g2(bahan, kel):
    return next(r for r in G2 if r["bahan"] == bahan and r["kelompok_hujan"] == kel)


def ev(kode, model, periode="uji", h="1"):
    return next(r for r in EV if r["kode_komoditas"] == kode and r["model"] == model and r["periode"] == periode and r["horizon"] == h)


cabai = next(s for s in SR if s["kode_komoditas"] == "CMK")
minggu_keputusan = SR[0]["minggu_keputusan"]
total = sum(KEB[s["kode_komoditas"]] * float(s["prakiraan_minggu_ini"]) for s in SR)
anggaran = sum(KEB[s["kode_komoditas"]] * float(s["batas_atas_minggu_ini"]) for s in SR)
uji_u = [u for u in UJI if u["periode"] == "uji"]
hemat_maks = max(float(u["hemat_persen"]) for u in uji_u) * 100
hemat_min = min(float(u["hemat_persen"]) for u in uji_u) * 100
c_naik, c_biasa = g1("Cabai merah keriting", "Menjelang hari besar"), g1("Cabai merah keriting", "Minggu biasa")
menang = sum(1 for r in UL if float(r["mape_model"]) <= float(r["mape_baseline"]))

# ---------- gaya ----------
ss = getSampleStyleSheet()
N = ParagraphStyle("n", parent=ss["Normal"], fontName=FONT, fontSize=10.5, leading=14.5)
K = ParagraphStyle("k", parent=N, fontSize=9, leading=12, textColor=colors.HexColor("#475569"))
H1 = ParagraphStyle("h1", parent=N, fontName=FONT_B, fontSize=17, leading=21, spaceAfter=6, textColor=HIJAU)
H2 = ParagraphStyle("h2", parent=N, fontName=FONT_B, fontSize=12.5, leading=16, spaceBefore=10, spaceAfter=4)
B = ParagraphStyle("b", parent=N, fontName=FONT_B)


def tabel(data, lebar, kecil=False):
    sz = 8.5 if kecil else 9.5
    rows = [[Paragraph(str(c), ParagraphStyle("t", parent=N, fontSize=sz, leading=sz + 3, fontName=FONT_B if i == 0 else FONT))
             for c in r] for i, r in enumerate(data)]
    t = Table(rows, colWidths=lebar, repeatRows=1)
    t.setStyle(TableStyle([("BACKGROUND", (0, 0), (-1, 0), colors.HexColor("#ecfdf3")),
                           ("LINEBELOW", (0, 0), (-1, -1), 0.4, colors.HexColor("#e2e8f0")),
                           ("VALIGN", (0, 0), (-1, -1), "TOP"), ("TOPPADDING", (0, 0), (-1, -1), 3), ("BOTTOMPADDING", (0, 0), (-1, -1), 3)]))
    return t


# ---------- MEMO ----------
def memo():
    doc = SimpleDocTemplate(str(OUT / "memo-keputusan.pdf"), pagesize=A4, leftMargin=2 * cm, rightMargin=2 * cm, topMargin=1.6 * cm, bottomMargin=1.4 * cm,
                            title="Memo Keputusan HargaPekan", author="Kelompok 11 Lab Sains Data")
    s = [Paragraph("MEMO KEPUTUSAN", H1),
         Paragraph(f"<b>Untuk</b>: pemilik warung makan sekitar kampus Undip Tembalang<br/><b>Minggu</b>: belanja Senin, {tgl(minggu_keputusan)}<br/>"
                   f"<b>Dari</b>: HargaPekan, Kelompok 11 Lab Sains Data (data s.d. {tgl(META['data_sampai'])})", N), Spacer(1, 8),
         Paragraph("Saran", H2),
         Paragraph(f"<b>Belanja seperlunya untuk kelima bahan minggu ini; jangan menimbun.</b> Dengan kebutuhan contoh warung kecil "
                   f"(cabai 3 kg, bawang merah 4 kg, bawang putih 2 kg, telur 10 kg, minyak 8 kg per minggu) perkiraan belanja <b>{rp(total)}</b>. "
                   f"Siapkan anggaran sampai <b>{rp(anggaran)}</b>, terutama untuk cabai yang bisa naik sampai {rp(cabai['batas_atas_minggu_ini'])}/kg.", N),
         Spacer(1, 4)]
    s.append(tabel([["Bahan", "Beli Senin", "Perkiraan harga/kg", "Batas atas/kg"]] +
                   [[x["bahan"], f"{KEB[x['kode_komoditas']]} kg ({x['keputusan']})", rp(x["prakiraan_minggu_ini"]), rp(x["batas_atas_minggu_ini"])] for x in SR],
                   [5.2 * cm, 3.6 * cm, 4 * cm, 4 * cm]))
    s += [Paragraph("Dasar angka (satu dari tiap jenis analitik)", H2),
          Paragraph(f"<b>Yang terjadi</b>: harga cabai minggu {tgl(D5['Cabai merah keriting']['minggu_terakhir'])} {rp(D5['Cabai merah keriting']['harga_minggu_terakhir'])}/kg, "
                    f"{pct(D5['Cabai merah keriting']['selisih_persen'])} dibanding rata-rata 52 minggu (dasbor bagian Terjadi, query D5).", N),
          Paragraph(f"<b>Mengapa</b>: pada minggu menjelang hari besar, harga cabai rata-rata naik {pct(c_naik['rata_perubahan_persen'])} per minggu, "
                    f"dibanding {pct(c_biasa['rata_perubahan_persen'])} pada minggu biasa (bagian Mengapa, query G1). Natal 25 Desember tinggal dua setengah minggu.", N),
          Paragraph(f"<b>Minggu depan</b>: perkiraan cabai {rp(cabai['prakiraan_minggu_ini'])}/kg, rentang {rp(cabai['batas_bawah_minggu_ini'])}–{rp(cabai['batas_atas_minggu_ini'])}. "
                    f"Perkiraan cabai biasanya meleset sekitar {rp(ev('CMK', 'naif')['mae_rp'])}/kg (MAE uji Jul–Nov 2026; bagian Minggu depan).", N),
          Paragraph(f"<b>Saran</b>: aturan \"stok bila harga diperkirakan naik\" diuji pada harga harian Jul–Nov 2026; penghematannya hanya {pct(hemat_min, 2)} sampai "
                    f"{pct(hemat_maks, 2)} dibanding belanja rutin. Cabai hanya tahan sekitar 7 hari di kulkas, jadi tidak bisa distok (bagian Saran).", N),
          Paragraph("Keterbatasan", H2),
          Paragraph("Harga berasal dari rata-rata pasar tradisional Kota Semarang (PIHPS Bank Indonesia), bukan harga pemasok langganan Anda. "
                    "Saran tidak berlaku bila ada kebijakan atau gangguan pasokan mendadak yang tidak terlihat di data; pada minggu seperti itu, "
                    "bandingkan dulu harga di pasar sebelum belanja besar. Perkiraan cabai kurang tepat pada kenaikan yang tidak terkait hari besar.", N),
          Spacer(1, 8),
          Paragraph(f"Sumber: PIHPS Nasional Bank Indonesia; Open-Meteo (ERA5, CC BY 4.0); SKB 3 Menteri 2024–2026. Setiap angka dapat dicek di dasbor HargaPekan "
                    f"(diperbarui {META['diperbarui']} WIB) dan di repo github.com/dellaslvn/LabSainsData_Kelompok11.", K)]
    doc.build(s)


# ---------- LAPORAN ----------
def laporan():
    doc = SimpleDocTemplate(str(OUT / "laporan-akhir.pdf"), pagesize=A4, leftMargin=2.2 * cm, rightMargin=2.2 * cm, topMargin=2 * cm, bottomMargin=2 * cm,
                            title="Laporan Akhir HargaPekan", author="Kelompok 11 Lab Sains Data")
    W = A4[0] - 4.4 * cm
    s = [Spacer(1, 3 * cm), Paragraph("LAPORAN TUGAS BESAR LAB SAINS DATA", ParagraphStyle("c", parent=H1, alignment=TA_CENTER)),
         Paragraph("HargaPekan: Sistem Database Saran Belanja Bahan Baku untuk Warung Makan di Kota Semarang", ParagraphStyle("c2", parent=H2, alignment=TA_CENTER)),
         Spacer(1, 1.2 * cm),
         Paragraph("Dosen Pengampu: Nana Varian Januardi, S.E., MBA", ParagraphStyle("c3", parent=N, alignment=TA_CENTER)), Spacer(1, 0.8 * cm),
         Paragraph("Disusun oleh Kelompok 11:<br/>Della Selviana (12010223140018)<br/>Keyra Anantasya P (12010223140080)<br/>Augustinus Giovanni (12010223140023)",
                   ParagraphStyle("c4", parent=N, alignment=TA_CENTER)), Spacer(1, 2 * cm),
         Paragraph("PROGRAM STUDI BISNIS DIGITAL<br/>FAKULTAS EKONOMIKA DAN BISNIS<br/>UNIVERSITAS DIPONEGORO<br/>2026", ParagraphStyle("c5", parent=B, alignment=TA_CENTER)),
         PageBreak()]
    s += [Paragraph("1. Pengguna dan Keputusan", H2),
          Paragraph("Pengguna adalah pemilik warung makan atau katering kecil di sekitar kampus Undip Tembalang yang berbelanja sendiri ke pasar tradisional. "
                    "Setiap Senin pagi, pemilik memutuskan berapa banyak cabai merah keriting, bawang merah, bawang putih, telur ayam ras, dan minyak goreng curah yang dibeli: "
                    "(A) beli lebih banyak sekarang, (B) beli seperlunya, atau (C) tunda sebagian ke akhir minggu. Dari tiga rencana usaha di laporan Week 1, rencana ini dipilih "
                    "karena satu-satunya yang memiliki data publik resmi dengan volume cukup (lebih dari 500 baris dan 24 periode).", N),
          Paragraph("2. Data dan Database", H2),
          Paragraph(f"Data harga diambil otomatis dari PIHPS Nasional Bank Indonesia: harga harian pasar tradisional Kota Semarang untuk 21 komoditas sejak 1 Januari 2024 "
                    f"({MUTU[1]:,} nilai; {META['baris_harga']:,} baris setelah dibersihkan). Curah hujan harian dari Open-Meteo (ERA5), hari libur dari SKB 3 Menteri, "
                    "dan daya simpan bahan dari panduan penyimpanan NMSU Extension yang mengacu ke USDA FoodKeeper. Database DuckDB dibangun ulang dari nol dengan "
                    "<i>python etl/muat.py</i>; skema berisi tabel komoditas, kalender, cuaca_harian, harga_harian, serta tabel keluaran prakiraan, evaluasi_model, "
                    "dan saran_belanja.".replace(",", "."), N)]
    s.append(tabel([["Masalah mutu", "Temuan", "Penanganan"],
                    ["Nilai kosong", f"{MUTU[3]} harga \"-\"; {MUTU[4]} tanggal tanpa data", "Dibuang, bukan harga nol"],
                    ["Ejaan berbeda", f"{MUTU[10]} nama berspasi berlebih pada {MUTU[9]} baris", "TRIM lalu dipetakan ke kode komoditas"],
                    ["Lonjakan > 30% per hari", f"{MUTU[8]} kejadian pada 5 bahan", "Dibiarkan; lonjakan nyata"],
                    ["Baris ganda", f"{MUTU[2]}", "Tetap dijaga untuk pembaruan berikutnya"]], [4 * cm, 6 * cm, W - 10 * cm]))
    s += [Paragraph("3. Apa yang Terjadi (Deskriptif)", H2),
          Paragraph(f"Cabai merah keriting paling bergejolak: koefisien variasi harga mingguan {pct(D2['Cabai merah keriting']['koef_variasi_persen'], tanda=False)} dan rata-rata "
                    f"berubah {pct(D3[0]['rata_perubahan_absolut_persen'], tanda=False)} per minggu. Telur paling stabil ({pct(D2['Telur ayam ras']['koef_variasi_persen'], tanda=False)}). "
                    f"Minyak goreng curah naik dari {rp(D2['Minyak goreng curah']['rata_2024'])} (2024) ke {rp(D2['Minyak goreng curah']['rata_2026'])} (2026).", N)]
    s.append(tabel([["Bahan", "Harga minggu terakhir", "vs rata-rata 52 minggu", "Ubah rata-rata/minggu"]] +
                   [[b, rp(D5[b]["harga_minggu_terakhir"]), pct(D5[b]["selisih_persen"]), pct(next(d for d in D3 if d["bahan"] == b)["rata_perubahan_absolut_persen"], tanda=False)]
                    for b in D5], [5 * cm, 3.8 * cm, 4 * cm, W - 12.8 * cm]))
    s += [Paragraph("4. Mengapa (Diagnostik)", H2),
          Paragraph(f"Menjelang hari besar (1–14 hari sebelum Idulfitri, Iduladha, Natal, Imlek, Tahun Baru), harga cabai rata-rata naik {pct(c_naik['rata_perubahan_persen'])} "
                    f"per minggu ({c_naik['n_minggu']} minggu), dibanding {pct(c_biasa['rata_perubahan_persen'])} pada minggu biasa. Setelah dua minggu basah, cabai naik "
                    f"{pct(g2('Cabai merah keriting', '3 basah')['rata_perubahan_persen'])} per minggu, dibanding {pct(g2('Cabai merah keriting', '1 kering')['rata_perubahan_persen'])} "
                    "setelah dua minggu kering. Kedua temuan saling tumpang-tindih karena hari besar akhir tahun jatuh di musim hujan, sehingga belum bisa disebut sebab.", N),
          Paragraph("5. Minggu Depan (Prediktif)", H2),
          Paragraph(f"Model regresi pada log-perubahan harga dibandingkan dengan baseline \"sama dengan minggu lalu\". Data dibagi menurut waktu: latih s.d. 31 Desember 2025, "
                    f"validasi Januari–Juni 2026, uji Juli–November 2026. Dalam evaluasi ulang mingguan, model setara atau lebih baik daripada baseline pada {menang} dari {len(UL)} minggu.", N)]
    s.append(tabel([["Bahan", "MAE baseline (uji)", "MAE regresi (uji)", "Lebih baik"]] +
                   [[ev(k, "naif")["bahan"], rp(ev(k, "naif")["mae_rp"]), rp(ev(k, "regresi")["mae_rp"]),
                     "regresi" if float(ev(k, "regresi")["mae_rp"]) < float(ev(k, "naif")["mae_rp"]) else "baseline"] for k in ("BMS", "TAR", "CMK", "BPS", "MGC")],
                   [5 * cm, 4 * cm, 4 * cm, W - 13 * cm]))
    s += [Paragraph("Regresi hanya lebih baik untuk bawang merah dan telur. Untuk cabai, model kalah karena kenaikan September–Oktober 2026 tidak terkait hari besar. "
                    "Aturan tindak lanjut: bila model kalah dua minggu beruntun pada suatu bahan, bahan itu beralih ke baseline.", N),
          Paragraph("6. Saran Belanja (Preskriptif)", H2),
          Paragraph(f"Aturan: bila perkiraan harga 2 minggu naik melebihi ambang dan bahan tahan minimal 14 hari, stok untuk min(daya simpan, 3 minggu); bila turun, "
                    f"tunda separuh pembelian ke akhir minggu. Ambang ({float(UJI[0]['ambang']) * 100:.0f}%) dan bahan yang diaktifkan dipilih pada data validasi, lalu diuji "
                    f"dengan harga harian sebenarnya. Pada Juli–November 2026, penghematan dibanding belanja rutin hanya {pct(hemat_min, 2)} sampai {pct(hemat_maks, 2)}. "
                    "Kesimpulannya, untuk lima bahan ini menimbun hampir tidak menghemat; nilai utama sistem adalah perkiraan anggaran mingguan dan peringatan saat harga "
                    "di atas biasanya.", N),
          Paragraph("7. Sistem yang Berjalan Sendiri", H2),
          Paragraph("GitHub Actions menjalankan etl/perbarui.py setiap Senin 06.00 WIB: mengambil data baru, memeriksa mutu (berhenti dan menulis PERINGATAN bila batas "
                    "dilanggar), membangun ulang database, menjalankan 8 query, mengevaluasi ulang model, membuat saran, mengekspor data dasbor, dan menulis log/pembaruan.md. "
                    "Dasbor web membaca database langsung di browser (DuckDB) dan menjalankan berkas SQL yang sama dengan query TK2. Dasbor juga memiliki alur langganan "
                    "dari pilih paket, data usaha, pembayaran (QRIS/transfer dengan kode unik), konfirmasi, sampai kuitansi; verifikasi pembayaran pada versi ini manual "
                    "atau mode uji coba karena belum tersambung ke payment gateway.", N),
          Paragraph("8. Kapan Alternatif Lebih Baik", H2),
          Paragraph("Bila warung hanya membutuhkan harga hari ini, situs atau aplikasi PIHPS Nasional (gratis) sudah cukup. Bila pemilik berbelanja ke pemasok tetap dengan "
                    "harga kontrak, harga pasar tradisional tidak relevan. Bila yang dibutuhkan pencatatan stok dan penjualan, aplikasi kasir seperti majoo (paket Starter "
                    "Rp249.000 per outlet per bulan, dicek 4 Desember 2026) lebih tepat. HargaPekan berguna bila pemilik belanja sendiri ke pasar dan ingin tahu anggaran "
                    "minggu ini serta kapan harga di atas biasanya.", N),
          Paragraph("9. Keterbatasan", H2),
          Paragraph("Harga PIHPS adalah rata-rata pasar tradisional kota, bukan harga pemasok. Data baru mencakup sekitar tiga tahun, sehingga pola musiman belum kuat. "
                    "Model tidak mengetahui kebijakan pemerintah atau gangguan pasokan. Daya simpan memakai panduan umum, bukan uji di dapur warung. Belum ada pengguna "
                    "sungguhan, sehingga manfaat bagi warung belum diukur.", N),
          Paragraph("Rujukan", H2),
          Paragraph("Bank Indonesia. Pusat Informasi Harga Pangan Strategis Nasional. https://www.bi.go.id/hargapangan<br/>"
                    "Open-Meteo. Historical Weather API (ERA5). https://open-meteo.com<br/>"
                    "SKB Menteri Agama, Menteri Ketenagakerjaan, dan Menteri PANRB tentang Hari Libur Nasional dan Cuti Bersama 2024, 2025 (dan perubahannya), 2026.<br/>"
                    "New Mexico State University Extension. Guide E-118: Food Storage. https://pubs.nmsu.edu/_e/E118/<br/>"
                    "Hyndman, R. J., &amp; Athanasopoulos, G. (2021). Forecasting: Principles and Practice (3rd ed.). OTexts. https://otexts.com/fpp3/", K)]
    doc.build(s, onLaterPages=nomor)


def nomor(c, d):
    c.setFont(FONT, 8.5)
    c.drawRightString(A4[0] - 2.2 * cm, 1.2 * cm, f"HargaPekan · Kelompok 11 · halaman {d.page}")


# ---------- SLIDE ----------
def slide():
    PW, PH = landscape(A4)
    doc = SimpleDocTemplate(str(OUT / "slide.pdf"), pagesize=landscape(A4), leftMargin=2 * cm, rightMargin=2 * cm, topMargin=1.6 * cm, bottomMargin=1.4 * cm,
                            title="Slide HargaPekan", author="Kelompok 11 Lab Sains Data")
    T = ParagraphStyle("st", parent=H1, fontSize=26, leading=31)
    P = ParagraphStyle("sp", parent=N, fontSize=19, leading=27)
    S = ParagraphStyle("ss", parent=K, fontSize=13, leading=17)
    W = PW - 4 * cm

    def hal(judul, *isi):
        return [KeepTogether([Paragraph(judul, T), Spacer(1, 10), *isi]), PageBreak()]

    s = []
    s += hal("HargaPekan", Paragraph("Saran belanja bahan baku tiap Senin untuk warung makan di Kota Semarang", P), Spacer(1, 30),
             Paragraph("Kelompok 11 Lab Sains Data · Bisnis Digital FEB Undip<br/>Della Selviana · Keyra Anantasya P · Augustinus Giovanni", P))
    s += hal("1. Pengguna dan keputusan", Paragraph("<b>Pengguna</b>: pemilik warung makan sekitar Undip Tembalang yang belanja sendiri ke pasar.", P), Spacer(1, 8),
             Paragraph("<b>Keputusan tiap Senin</b>: berapa kg cabai, bawang merah, bawang putih, telur, dan minyak goreng yang dibeli: (A) stok lebih banyak, "
                       "(B) seperlunya, (C) tunda sebagian.", P))
    s += hal("2. Data dan database", Paragraph(f"PIHPS Bank Indonesia, Kota Semarang: <b>{MUTU[1]:,}</b> nilai harga harian, 21 komoditas, Jan 2024–{tgl(META['data_sampai'])}".replace(",", "."), P),
             Paragraph("Open-Meteo/ERA5 (hujan), SKB 3 Menteri (libur), NMSU/USDA FoodKeeper (daya simpan)", P), Spacer(1, 8),
             Paragraph(f"DuckDB dibangun ulang dari nol dengan satu perintah. Mutu: {MUTU[3]} nilai kosong dibuang, {MUTU[10]} ejaan disatukan, {MUTU[8]} lonjakan dibiarkan.", P))
    s += hal("3. Apa yang terjadi", tabel([["Bahan", "Minggu terakhir", "vs 52 minggu"]] + [[b, rp(D5[b]["harga_minggu_terakhir"]), pct(D5[b]["selisih_persen"])] for b in D5],
                                         [8 * cm, 6 * cm, 6 * cm]),
             Spacer(1, 8), Paragraph(f"Cabai berubah rata-rata {pct(D3[0]['rata_perubahan_absolut_persen'], tanda=False)} per minggu.", P))
    s += hal("4. Mengapa", Paragraph(f"Menjelang hari besar cabai naik <b>{pct(c_naik['rata_perubahan_persen'])}</b>/minggu vs {pct(c_biasa['rata_perubahan_persen'])} minggu biasa (G1).", P),
             Paragraph(f"Setelah 2 minggu basah cabai {pct(g2('Cabai merah keriting', '3 basah')['rata_perubahan_persen'])}/minggu vs {pct(g2('Cabai merah keriting', '1 kering')['rata_perubahan_persen'])} saat kering (G2).", P),
             Paragraph("Keduanya tumpang-tindih (Natal–Imlek di musim hujan): belum tentu sebab.", S))
    s += hal("5. Minggu depan", tabel([["Bahan", "MAE baseline", "MAE regresi", "Dipakai"]] +
                                      [[ev(k, "naif")["bahan"], rp(ev(k, "naif")["mae_rp"]), rp(ev(k, "regresi")["mae_rp"]),
                                        "regresi" if float(ev(k, "regresi")["mae_rp"]) < float(ev(k, "naif")["mae_rp"]) else "baseline"] for k in ("BMS", "TAR", "CMK", "BPS", "MGC")],
                                      [8 * cm, 5 * cm, 5 * cm, 5 * cm]),
             Paragraph("Uji Jul–Nov 2026, tidak dipakai melatih. Kalah 2 minggu beruntun → beralih ke baseline.", S))
    s += hal("6. Saran belanja", Paragraph(f"Senin {tgl(minggu_keputusan)}: <b>beli seperlunya</b> kelima bahan; perkiraan {rp(total)}, siapkan anggaran {rp(anggaran)}.", P),
             Paragraph(f"Uji aturan stok pada harga harian Jul–Nov 2026: hemat {pct(hemat_min, 2)} s.d. {pct(hemat_maks, 2)}. Menimbun hampir tidak menghemat; cabai hanya tahan 7 hari.", P))
    s += hal("7. Sistem berjalan sendiri", Paragraph("GitHub Actions tiap Senin 06.00 WIB: ambil data → cek mutu → bangun database → 8 query → evaluasi ulang → saran → dasbor → log.", P),
             Paragraph("Dasbor web membaca database di browser; alur langganan sampai kuitansi.", P),
             Paragraph("dellaslvn.github.io/LabSainsData_Kelompok11/dasbor/", S))
    s += hal("8. Kapan alternatif lebih baik", Paragraph("Hanya butuh harga hari ini → situs/aplikasi PIHPS (gratis).", P), Paragraph("Belanja ke pemasok kontrak → harga pasar tidak relevan.", P),
             Paragraph("Butuh stok dan kasir → aplikasi kasir (mis. majoo Starter Rp249.000/bulan, dicek 4 Des 2026).", P))
    s += [Paragraph("9. Pembagian kerja", T), Spacer(1, 10), tabel([["Anggota", "Bagian"], ["Della Selviana", "Data, ETL, mutu data, query"],
                                                                    ["Keyra Anantasya P", "Model prediktif dan evaluasi ulang"], ["Augustinus Giovanni", "Preskriptif, dasbor, memo"]],
                                                                   [9 * cm, W - 9 * cm])]
    doc.build(s)


if __name__ == "__main__":
    memo()
    laporan()
    slide()
    print("PDF dibuat di", OUT)
