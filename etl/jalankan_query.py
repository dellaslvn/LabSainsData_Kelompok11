"""Menjalankan semua query di sql/deskriptif dan sql/diagnostik terhadap hargapekan.duckdb
lalu menyimpan hasilnya sebagai CSV di sql/hasil/.

    python etl/jalankan_query.py
"""
from pathlib import Path

import duckdb

from muat import AKAR, DB, simpan_csv


def jalankan(cetak: bool = True):
    con = duckdb.connect(str(DB), read_only=True)
    for folder in ("deskriptif", "diagnostik"):
        for f in sorted((AKAR / "sql" / folder).glob("*.sql")):
            out = AKAR / "sql" / "hasil" / f"{f.stem}.csv"
            simpan_csv(con, f.read_text(), out)
            if cetak:
                print(f"{f.stem}: {sum(1 for _ in out.open()) - 1} baris -> {out.relative_to(AKAR)}")
    con.close()


if __name__ == "__main__":
    jalankan()
