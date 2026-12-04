"""Membangun database hargapekan.duckdb dari nol.

Langkah: hapus database lama -> jalankan skema/skema.sql -> muat semua CSV di data/sumber/
ke tabel staging -> jalankan sql/mutu.sql (sebelum dibersihkan) -> jalankan etl/bersihkan.sql
-> cetak jumlah baris tiap tabel.

    python etl/muat.py
"""
from __future__ import annotations

import csv
import os
from pathlib import Path

import duckdb

AKAR = Path(__file__).resolve().parent.parent
DB = AKAR / "hargapekan.duckdb"
SUMBER = AKAR / "data" / "sumber"
HASIL = AKAR / "sql" / "hasil"


def simpan_csv(con, sql: str, path: Path):
    rel = con.sql(sql)
    path.parent.mkdir(parents=True, exist_ok=True)
    with path.open("w", newline="", encoding="utf-8") as f:
        w = csv.writer(f)
        w.writerow(rel.columns)
        w.writerows(rel.fetchall())


def bangun(cetak: bool = True) -> dict:
    for p in (DB, Path(str(DB) + ".wal")):
        if p.exists():
            os.remove(p)
    con = duckdb.connect(str(DB))
    con.execute((AKAR / "skema" / "skema.sql").read_text())

    con.execute(f"INSERT INTO stg_harga SELECT * FROM read_csv('{SUMBER / 'harga_pihps_semarang.csv'}', all_varchar=true, header=true)")
    con.execute(f"INSERT INTO stg_cuaca SELECT * FROM read_csv('{SUMBER / 'cuaca_semarang.csv'}', all_varchar=true, header=true)")
    con.execute(f"INSERT INTO stg_libur SELECT * FROM read_csv('{SUMBER / 'kalender_libur.csv'}', all_varchar=true, header=true)")
    con.execute(f"""INSERT INTO komoditas SELECT kode_komoditas, nama_pihps, nama, kategori, satuan,
                    CAST(dipantau AS BOOLEAN), TRY_CAST(daya_simpan_hari AS INTEGER), NULLIF(cara_simpan, ''),
                    NULLIF(sumber_daya_simpan, '')
                    FROM read_csv('{SUMBER / 'komoditas.csv'}', all_varchar=true, header=true)""")

    sebelum = {t: con.execute(f"SELECT COUNT(*) FROM {t}").fetchone()[0] for t in ("stg_harga", "stg_cuaca", "stg_libur", "komoditas")}

    # Kalender dibutuhkan oleh mutu.sql, jadi bersihkan.sql dijalankan bertahap: kalender dulu.
    tanpa_komentar = "\n".join(l.split("--")[0] for l in (AKAR / "etl" / "bersihkan.sql").read_text().splitlines())
    perintah = [p.strip() for p in tanpa_komentar.split(";") if p.strip()]
    con.execute(perintah[0])  # isi kalender
    simpan_csv(con, (AKAR / "sql" / "mutu.sql").read_text(), HASIL / "mutu.csv")
    for p in perintah[1:]:
        con.execute(p)

    sesudah = {t: con.execute(f"SELECT COUNT(*) FROM {t}").fetchone()[0] for t in ("komoditas", "kalender", "cuaca_harian", "harga_harian")}
    rentang = con.execute("SELECT MIN(tanggal), MAX(tanggal) FROM harga_harian").fetchone()
    con.close()
    hasil = {"sebelum": sebelum, "sesudah": sesudah, "harga_dari": str(rentang[0]), "harga_sampai": str(rentang[1])}
    if cetak:
        print("Sebelum dibersihkan (staging):")
        for k, v in sebelum.items():
            print(f"  {k:<14} {v:>7}")
        print("Sesudah dibersihkan:")
        for k, v in sesudah.items():
            print(f"  {k:<14} {v:>7}")
        print(f"Harga harian: {rentang[0]} s.d. {rentang[1]}")
        print(f"Hasil cek mutu: {HASIL / 'mutu.csv'}")
    return hasil


if __name__ == "__main__":
    bangun()
