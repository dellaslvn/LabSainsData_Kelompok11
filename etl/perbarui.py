"""Alur pembaruan lengkap, dijalankan terjadwal oleh GitHub Actions (.github/workflows/perbarui.yml)
setiap Senin 06.00 WIB, atau manual: python etl/perbarui.py

1. Ambil data baru dari sumber resmi (etl/ambil.py)
2. Cek mutu staging; berhenti dan tulis PERINGATAN bila batas dilanggar
3. Bangun ulang database dari nol (etl/muat.py)
4. Jalankan 5 query deskriptif dan 3 diagnostik (etl/jalankan_query.py)
5. Evaluasi ulang model, buat prakiraan dan saran belanja (preskriptif/saran_belanja.py)
6. Ekspor tabel database ke dasbor/data/*.csv; dasbor web memuatnya ke DuckDB di browser
7. Tambah satu baris di log/pembaruan.md
"""
from __future__ import annotations

import csv
import sys
import traceback
from datetime import datetime, timedelta, timezone
from pathlib import Path

AKAR = Path(__file__).resolve().parent.parent
sys.path[:0] = [str(AKAR / "etl"), str(AKAR / "model"), str(AKAR / "preskriptif")]
WIB = timezone(timedelta(hours=7))

# Batas mutu: bila dilanggar, data minggu ini tidak dipakai dan log berisi PERINGATAN
BATAS = {"baris_ganda": 0, "nama_tak_dikenal": 0, "harga_bukan_angka": 0, "persen_kosong_maks": 0.05}

LOG = AKAR / "log" / "pembaruan.md"
KEPALA_LOG = """# Log Pembaruan Data

Setiap baris ditulis otomatis oleh `etl/perbarui.py` (GitHub Actions, Senin 06.00 WIB) atau saat dijalankan manual.
Batas mutu: baris ganda 0, nama komoditas tak dikenal 0, harga bukan angka 0, nilai kosong paling banyak 5%.

| waktu (WIB) | sumber | baris harga | data s.d. | ganda | kosong | MAPE model / baseline (minggu terakhir) | saran (A/B/C) | status |
|---|---|---|---|---|---|---|---|---|
"""


def tulis_log(baris: str):
    LOG.parent.mkdir(exist_ok=True)
    if not LOG.exists():
        LOG.write_text(KEPALA_LOG, encoding="utf-8")
    with LOG.open("a", encoding="utf-8") as f:
        f.write(baris + "\n")


def baca_mutu() -> dict:
    rows = {int(r["no"]): int(r["jumlah"]) for r in csv.DictReader((AKAR / "sql/hasil/mutu.csv").open())}
    return {"total": rows[1], "ganda": rows[2], "kosong": rows[3], "bukan_angka": rows[5], "tak_dikenal": rows[11]}


def ekspor_dasbor():
    import duckdb
    out = AKAR / "dasbor" / "data"
    out.mkdir(parents=True, exist_ok=True)
    con = duckdb.connect(str(AKAR / "hargapekan.duckdb"), read_only=True)
    for t in ("komoditas", "kalender", "cuaca_harian", "harga_harian", "prakiraan", "evaluasi_model", "saran_belanja"):
        con.execute(f"COPY {t} TO '{out / (t + '.csv')}' (HEADER, DELIMITER ',')")
    for nama, f in (("evaluasi_ulang", "model/evaluasi-ulang.csv"), ("uji_aturan", "preskriptif/uji-aturan.csv"),
                    ("saran_belanja_rinci", "preskriptif/saran-belanja.csv")):
        con.execute(f"COPY (SELECT * FROM read_csv('{AKAR / f}', header=true)) TO '{out / (nama + '.csv')}' (HEADER, DELIMITER ',')")
    meta = con.execute("SELECT MAX(tanggal), COUNT(*) FROM harga_harian").fetchone()
    con.close()
    (out / "meta.json").write_text(
        '{"diperbarui": "%s", "data_sampai": "%s", "baris_harga": %d}' % (datetime.now(WIB).strftime("%Y-%m-%d %H:%M"), meta[0], meta[1]))


def main(ambil_data: bool = True) -> int:
    waktu = datetime.now(WIB).strftime("%Y-%m-%d %H:%M")
    try:
        import ambil
        import jalankan_query
        import muat
        import saran_belanja

        if ambil_data:
            ambil.jalankan(penuh=not (AKAR / "data/sumber/harga_pihps_semarang.csv").exists())
        info = muat.bangun(cetak=False)
        mutu = baca_mutu()
        pelanggaran = []
        if mutu["ganda"] > BATAS["baris_ganda"]:
            pelanggaran.append(f"{mutu['ganda']} baris ganda")
        if mutu["tak_dikenal"] > BATAS["nama_tak_dikenal"]:
            pelanggaran.append(f"{mutu['tak_dikenal']} nama komoditas tak dikenal")
        if mutu["bukan_angka"] > BATAS["harga_bukan_angka"]:
            pelanggaran.append(f"{mutu['bukan_angka']} harga bukan angka")
        if mutu["kosong"] / mutu["total"] > BATAS["persen_kosong_maks"]:
            pelanggaran.append(f"nilai kosong {mutu['kosong'] / mutu['total']:.1%}")
        if pelanggaran:
            tulis_log(f"| {waktu} | PIHPS BI, Open-Meteo | {mutu['total']} | {info['harga_sampai']} | {mutu['ganda']} | {mutu['kosong']} | - | - "
                      f"| PERINGATAN: {', '.join(pelanggaran)}; dasbor tidak diperbarui, perlu dicek penanggung jawab data |")
            return 1

        jalankan_query.jalankan(cetak=False)
        r = saran_belanja.jalankan()
        ul = list(csv.DictReader((AKAR / "model/evaluasi-ulang.csv").open()))[-1]
        abc = {d: sum(1 for s in r["saran"] if s["keputusan"] == d) for d in "ABC"}
        ekspor_dasbor()
        alih = ", ".join(r["model"]["beralih"]) or "-"
        tulis_log(f"| {waktu} | PIHPS BI, Open-Meteo | {mutu['total']} | {info['harga_sampai']} | {mutu['ganda']} | {mutu['kosong']} "
                  f"| {float(ul['mape_model']):.1%} / {float(ul['mape_baseline']):.1%} (minggu {ul['minggu_target']}) "
                  f"| {abc['A']}/{abc['B']}/{abc['C']} | OK; beralih ke baseline: {alih} |")
        print("Pembaruan selesai")
        return 0
    except Exception as e:  # catat kegagalan agar terlihat di repo, bukan hanya di tab Actions
        traceback.print_exc()
        tulis_log(f"| {waktu} | - | - | - | - | - | - | - | GAGAL: {type(e).__name__}: {str(e)[:120]} |")
        return 2


if __name__ == "__main__":
    sys.exit(main(ambil_data="--tanpa-ambil" not in sys.argv))
