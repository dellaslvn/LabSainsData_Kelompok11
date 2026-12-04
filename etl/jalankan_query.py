"""Menjalankan 5 query deskriptif (sql/deskriptif) dan 3 diagnostik (sql/diagnostik) terhadap
melautpekan.duckdb, lalu menyimpan hasilnya ke sql/hasil/<nama>.csv.

Cara pakai:  python etl/jalankan_query.py
"""
from __future__ import annotations

import csv
from pathlib import Path

import duckdb

AKAR = Path(__file__).resolve().parent.parent


def jalankan(cetak: bool = True) -> dict:
    con = duckdb.connect(str(AKAR / "melautpekan.duckdb"), read_only=True)
    keluar = {}
    for berkas in sorted((AKAR / "sql").glob("*/[DG]*.sql")):
        cur = con.execute(berkas.read_text(encoding="utf-8"))
        kolom = [d[0] for d in cur.description]
        rows = cur.fetchall()
        with (AKAR / "sql" / "hasil" / f"{berkas.stem}.csv").open("w", newline="", encoding="utf-8") as f:
            w = csv.writer(f)
            w.writerow(kolom)
            w.writerows(rows)
        keluar[berkas.stem] = len(rows)
        if cetak:
            print(f"{berkas.stem:<42}{len(rows):>6} baris")
    con.close()
    return keluar


if __name__ == "__main__":
    jalankan()
