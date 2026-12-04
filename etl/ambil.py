"""Mengambil data dari sumber resmi lalu menyimpannya ke data/mentah/ (asli) dan data/sumber/ (siap muat).

Sumber:
1. PIHPS Nasional, Bank Indonesia (https://www.bi.go.id/hargapangan)
   Harga harian pasar tradisional Kota Semarang (provinsi Jawa Tengah) untuk 21 komoditas.
   Endpoint JSON yang dipakai halaman "Tabel Harga": /WebSite/TabelHarga/GetGridDataDaerah
2. Open-Meteo Historical Weather API (https://open-meteo.com), data reanalisis ERA5 (Copernicus/ECMWF)
   Curah hujan harian titik Kota Semarang. Lisensi CC BY 4.0.

Cara pakai:
    python etl/ambil.py            # ambil ulang 60 hari terakhir dan gabungkan
    python etl/ambil.py --penuh    # ambil ulang semuanya sejak TANGGAL_AWAL

Skrip tidak memakai kunci API. Permintaan diberi jeda agar sopan terhadap server sumber.
"""
from __future__ import annotations

import argparse
import csv
import json
import sys
import time
from datetime import date, datetime, timedelta, timezone
from pathlib import Path

import requests

AKAR = Path(__file__).resolve().parent.parent
MENTAH = AKAR / "data" / "mentah"
SUMBER = AKAR / "data" / "sumber"

TANGGAL_AWAL = date(2024, 1, 1)
PIHPS_URL = "https://www.bi.go.id/hargapangan/WebSite/TabelHarga/GetGridDataDaerah"
PIHPS_PROVINSI = 14   # Jawa Tengah
PIHPS_KABKOTA = 35    # Kota Semarang
PIHPS_JENIS_PASAR = 1  # Pasar Tradisional
OPEN_METEO_URL = "https://archive-api.open-meteo.com/v1/archive"
SEMARANG_LAT, SEMARANG_LON = -6.9932, 110.4203

HEADER = {
    "User-Agent": "lds-k11-hargapekan/1.0 (tugas kuliah Lab Sains Data FEB Undip; github.com/dellaslvn/LabSainsData_Kelompok11)",
    "Accept": "application/json, text/javascript, */*; q=0.01",
    "X-Requested-With": "XMLHttpRequest",
    "Referer": "https://www.bi.go.id/hargapangan/TabelHarga/PasarTradisionalDaerah",
}
WIB = timezone(timedelta(hours=7))


def bulan_bulan(awal: date, akhir: date):
    d = date(awal.year, awal.month, 1)
    while d <= akhir:
        nxt = date(d.year + (d.month == 12), d.month % 12 + 1, 1)
        yield max(d, awal), min(nxt - timedelta(days=1), akhir)
        d = nxt


def minta(url: str, params: dict, percobaan: int = 4) -> dict:
    for i in range(percobaan):
        try:
            r = requests.get(url, params=params, headers=HEADER, timeout=90)
            if r.status_code == 200:
                return r.json()
            print(f"  HTTP {r.status_code}, coba lagi", file=sys.stderr)
        except (requests.RequestException, ValueError) as e:
            print(f"  galat {e!r}, coba lagi", file=sys.stderr)
        time.sleep(5 * (i + 1))
    raise RuntimeError(f"Gagal mengambil {url} {params}")


def ambil_pihps(awal: date, akhir: date) -> list[dict]:
    """Mengembalikan baris panjang: tanggal, kode_komoditas, nama_komoditas, harga_teks."""
    MENTAH.mkdir(parents=True, exist_ok=True)
    baris = []
    diambil = datetime.now(WIB).strftime("%Y-%m-%d %H:%M")
    for a, b in bulan_bulan(awal, akhir):
        params = {
            "price_type_id": PIHPS_JENIS_PASAR, "comcat_id": "", "province_id": PIHPS_PROVINSI,
            "regency_id": PIHPS_KABKOTA, "market_id": "", "tipe_laporan": 1,
            "start_date": a.isoformat(), "end_date": b.isoformat(),
        }
        js = minta(PIHPS_URL, params)
        (MENTAH / f"pihps_semarang_{a:%Y-%m}.json").write_text(json.dumps(js, ensure_ascii=False))
        n = 0
        for row in js.get("data", []):
            if not row or row.get("level") != 2:
                continue  # level 1 = rata-rata kategori, bukan komoditas
            nama = str(row.get("name", ""))
            for k, v in row.items():
                if len(k) == 10 and k[2] == "/" and k[5] == "/":
                    tgl = datetime.strptime(k, "%d/%m/%Y").date()
                    baris.append({"tanggal": tgl.isoformat(), "no_komoditas": row.get("no"),
                                  "nama_komoditas": nama, "harga_teks": "" if v is None else str(v),
                                  "diambil_pada": diambil})
                    n += 1
        print(f"PIHPS {a:%Y-%m}: {n} nilai")
        time.sleep(2)
    return baris


def ambil_cuaca(awal: date, akhir: date) -> list[dict]:
    params = {"latitude": SEMARANG_LAT, "longitude": SEMARANG_LON, "start_date": awal.isoformat(),
              "end_date": akhir.isoformat(), "daily": "precipitation_sum,temperature_2m_max",
              "timezone": "Asia/Jakarta"}
    js = minta(OPEN_METEO_URL, params)
    (MENTAH / "open_meteo_semarang.json").write_text(json.dumps(js))
    d = js["daily"]
    return [{"tanggal": t, "curah_hujan_mm": p, "suhu_maks_c": s}
            for t, p, s in zip(d["time"], d["precipitation_sum"], d["temperature_2m_max"])]


def baca(path: Path) -> list[dict]:
    if not path.exists():
        return []
    with path.open(newline="", encoding="utf-8") as f:
        return list(csv.DictReader(f))


def tulis(path: Path, rows: list[dict], kolom: list[str]):
    path.parent.mkdir(parents=True, exist_ok=True)
    with path.open("w", newline="", encoding="utf-8") as f:
        w = csv.DictWriter(f, fieldnames=kolom)
        w.writeheader()
        w.writerows(rows)


def jalankan(penuh: bool = False) -> dict:
    hari_ini = datetime.now(WIB).date()
    f_harga, f_cuaca = SUMBER / "harga_pihps_semarang.csv", SUMBER / "cuaca_semarang.csv"
    lama = baca(f_harga)
    awal = TANGGAL_AWAL if (penuh or not lama) else max(TANGGAL_AWAL, hari_ini - timedelta(days=60))
    baru = ambil_pihps(awal, hari_ini)
    # Ekspor terbaru menggantikan nilai lama pada tanggal yang sama (sumber kadang merevisi)
    batas = awal.isoformat()
    gabung = [r for r in lama if r["tanggal"] < batas] + baru
    kolom = ["tanggal", "no_komoditas", "nama_komoditas", "harga_teks", "diambil_pada"]
    tulis(f_harga, gabung, kolom)

    # ERA5 tersedia dengan jeda sekitar 5 hari
    cuaca = ambil_cuaca(TANGGAL_AWAL, hari_ini - timedelta(days=6))
    tulis(f_cuaca, cuaca, ["tanggal", "curah_hujan_mm", "suhu_maks_c"])
    hasil = {"baris_harga_baru": len(baru), "baris_harga_total": len(gabung), "baris_cuaca": len(cuaca),
             "rentang_diambil": f"{awal} s.d. {hari_ini}"}
    print(hasil)
    return hasil


if __name__ == "__main__":
    ap = argparse.ArgumentParser()
    ap.add_argument("--penuh", action="store_true")
    jalankan(ap.parse_args().penuh)
