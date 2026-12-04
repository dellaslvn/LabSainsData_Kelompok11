"""Membangun database MelautPekan dari nol:
hapus database lama -> buat tabel (skema/skema.sql) -> muat CSV ke staging -> cek mutu (sql/mutu.sql)
-> bersihkan (etl/bersihkan.sql) -> cetak jumlah baris.

Cara pakai:  python etl/muat.py
"""
from __future__ import annotations

import csv
from pathlib import Path

import duckdb

AKAR = Path(__file__).resolve().parent.parent
DB = AKAR / "melautpekan.duckdb"
SUMBER = AKAR / "data" / "sumber"
MUAT = {"stg_laut": "laut_semarang.csv", "stg_cuaca": "cuaca_laut_semarang.csv",
        "stg_prakiraan": "prakiraan_semarang.csv"}
BERSIH = ["kalender", "laut_harian", "cuaca_harian", "kondisi_harian", "prakiraan_harian"]


def bangun(cetak: bool = True) -> dict:
    for p in (DB, DB.with_suffix(".duckdb.wal")):
        p.unlink(missing_ok=True)
    con = duckdb.connect(str(DB))
    con.execute((AKAR / "skema" / "skema.sql").read_text(encoding="utf-8"))
    for tabel, berkas in MUAT.items():
        con.execute(f"INSERT INTO {tabel} SELECT * FROM read_csv('{SUMBER / berkas}', header=true, all_varchar=true)")

    mutu = con.execute((AKAR / "sql" / "mutu.sql").read_text(encoding="utf-8")).fetchall()
    (AKAR / "sql" / "hasil").mkdir(parents=True, exist_ok=True)
    with (AKAR / "sql" / "hasil" / "mutu.csv").open("w", newline="", encoding="utf-8") as f:
        w = csv.writer(f)
        w.writerow(["no", "pemeriksaan", "jumlah"])
        w.writerows(mutu)

    sebelum = {t: con.execute(f"SELECT COUNT(*) FROM {t}").fetchone()[0] for t in MUAT}
    con.execute((AKAR / "etl" / "bersihkan.sql").read_text(encoding="utf-8"))
    sesudah = {t: con.execute(f"SELECT COUNT(*) FROM {t}").fetchone()[0] for t in BERSIH}
    rentang = con.execute("SELECT MIN(tanggal), MAX(tanggal) FROM kondisi_harian").fetchone()
    con.close()
    if cetak:
        print("Sebelum dibersihkan (staging):")
        for t, n in sebelum.items():
            print(f"  {t:<18}{n:>8}")
        print("Sesudah dibersihkan:")
        for t, n in sesudah.items():
            print(f"  {t:<18}{n:>8}")
        print(f"Rentang kondisi harian: {rentang[0]} s.d. {rentang[1]}")
    return {"sebelum": sebelum, "sesudah": sesudah, "awal": str(rentang[0]), "akhir": str(rentang[1]),
            "mutu": {r[1]: r[2] for r in mutu}}


if __name__ == "__main__":
    bangun()
