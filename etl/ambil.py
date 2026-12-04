"""Mengambil data laut dan cuaca dari Open-Meteo, lalu menyimpannya ke data/mentah/ (asli, JSON)
dan data/sumber/ (CSV siap muat).

Titik pengamatan: perairan Laut Jawa di depan pesisir Tambak Lorok, Kota Semarang
(LINTANG, BUJUR di bawah). Open-Meteo memilih sel laut terdekat (cell_selection=sea).

Sumber (semua tanpa kunci API untuk pemakaian nonkomersial, lisensi CC BY 4.0):
1. Open-Meteo Marine Weather API  https://open-meteo.com/en/docs/marine-weather-api
   - Riwayat: reanalisis gelombang ERA5-Ocean (Copernicus/ECMWF), jeda sekitar 5 hari.
   - Prakiraan: model gelombang terbaik yang tersedia (best_match), 7 hari ke depan.
2. Open-Meteo Historical Weather API  https://open-meteo.com/en/docs/historical-weather-api
   - Reanalisis ERA5: angin maksimum, hembusan, arah angin dominan, hujan harian.
3. Open-Meteo Weather Forecast API  https://open-meteo.com/en/docs
   - Prakiraan angin dan hujan 7 hari ke depan.

Cara pakai:
    python etl/ambil.py
"""
from __future__ import annotations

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
WIB = timezone(timedelta(hours=7))

TANGGAL_AWAL = date(2020, 1, 1)
LINTANG, BUJUR = -6.90, 110.42          # Laut Jawa, sekitar 6 km di utara Tambak Lorok
HARI_PRAKIRAAN = 7

URL_LAUT = "https://marine-api.open-meteo.com/v1/marine"
URL_ARSIP = "https://archive-api.open-meteo.com/v1/archive"
URL_PRAKIRAAN = "https://api.open-meteo.com/v1/forecast"
HEADER = {"User-Agent": "lds-k11-melautpekan/1.0 (tugas kuliah Lab Sains Data FEB Undip; "
                        "github.com/dellaslvn/LabSainsData_Kelompok11)"}

VAR_LAUT = ["wave_height_max", "wind_wave_height_max", "swell_wave_height_max",
            "wave_period_max", "wave_direction_dominant"]
VAR_CUACA = ["wind_speed_10m_max", "wind_gusts_10m_max", "wind_direction_10m_dominant", "precipitation_sum"]
KOLOM_LAUT = ["tanggal", "gelombang_maks_m", "gelombang_angin_maks_m", "alun_maks_m",
              "periode_gelombang_maks_s", "arah_gelombang_derajat"]
KOLOM_CUACA = ["tanggal", "angin_maks_kn", "hembusan_maks_kn", "arah_angin_derajat", "hujan_mm"]


def minta(url: str, params: dict, nama: str, percobaan: int = 4) -> dict:
    MENTAH.mkdir(parents=True, exist_ok=True)
    for i in range(percobaan):
        try:
            r = requests.get(url, params=params, headers=HEADER, timeout=120)
            if r.status_code == 200:
                js = r.json()
                (MENTAH / f"{nama}.json").write_text(json.dumps(js))
                return js
            print(f"  {nama}: HTTP {r.status_code} {r.text[:200]}", file=sys.stderr)
        except (requests.RequestException, ValueError) as e:
            print(f"  {nama}: galat {e!r}", file=sys.stderr)
        time.sleep(5 * (i + 1))
    raise RuntimeError(f"Gagal mengambil {nama} dari {url}")


def ke_baris(daily: dict, var: list[str], kolom: list[str]) -> list[dict]:
    keluar = []
    for i, t in enumerate(daily["time"]):
        r = {"tanggal": t}
        for v, k in zip(var, kolom[1:]):
            x = daily.get(v, [None] * len(daily["time"]))[i]
            r[k] = "" if x is None else x
        keluar.append(r)
    return keluar


def dasar(**extra) -> dict:
    return {"latitude": LINTANG, "longitude": BUJUR, "timezone": "Asia/Jakarta", **extra}


def ambil_laut_riwayat(awal: date, akhir: date) -> list[dict]:
    """ERA5-Ocean per tahun agar tiap permintaan tetap kecil."""
    semua = []
    for th in range(awal.year, akhir.year + 1):
        a, b = max(awal, date(th, 1, 1)), min(akhir, date(th, 12, 31))
        p = dasar(daily=",".join(VAR_LAUT), start_date=a.isoformat(), end_date=b.isoformat(),
                  models="era5_ocean", cell_selection="sea")
        js = minta(URL_LAUT, p, f"laut_riwayat_{th}")
        semua += ke_baris(js["daily"], VAR_LAUT, KOLOM_LAUT)
        print(f"Laut {th}: {len(js['daily']['time'])} hari (sel {js.get('latitude')}, {js.get('longitude')})")
        time.sleep(2)
    return semua


def ambil_cuaca_riwayat(awal: date, akhir: date) -> list[dict]:
    p = dasar(daily=",".join(VAR_CUACA), start_date=awal.isoformat(), end_date=akhir.isoformat(),
              wind_speed_unit="kn")
    js = minta(URL_ARSIP, p, "cuaca_riwayat")
    print(f"Cuaca: {len(js['daily']['time'])} hari (sel {js.get('latitude')}, {js.get('longitude')})")
    return ke_baris(js["daily"], VAR_CUACA, KOLOM_CUACA)


def ambil_prakiraan() -> list[dict]:
    """Prakiraan 7 hari mulai hari ini; juga 7 hari terakhir untuk menutup jeda reanalisis."""
    laut = minta(URL_LAUT, dasar(daily=",".join(VAR_LAUT), forecast_days=HARI_PRAKIRAAN, past_days=7,
                                 cell_selection="sea"), "laut_prakiraan")
    cuaca = minta(URL_PRAKIRAAN, dasar(daily=",".join(VAR_CUACA), forecast_days=HARI_PRAKIRAAN, past_days=7,
                                       wind_speed_unit="kn"), "cuaca_prakiraan")
    bl = {r["tanggal"]: r for r in ke_baris(laut["daily"], VAR_LAUT, KOLOM_LAUT)}
    bc = {r["tanggal"]: r for r in ke_baris(cuaca["daily"], VAR_CUACA, KOLOM_CUACA)}
    dibuat = datetime.now(WIB).strftime("%Y-%m-%d %H:%M")
    keluar = []
    for t in sorted(set(bl) & set(bc)):
        keluar.append({"tanggal": t, **{k: bl[t][k] for k in KOLOM_LAUT[1:]},
                       **{k: bc[t][k] for k in KOLOM_CUACA[1:]}, "dibuat_pada": dibuat})
    return keluar


def tulis(path: Path, rows: list[dict], kolom: list[str]):
    path.parent.mkdir(parents=True, exist_ok=True)
    with path.open("w", newline="", encoding="utf-8") as f:
        w = csv.DictWriter(f, fieldnames=kolom)
        w.writeheader()
        w.writerows(rows)


def jalankan() -> dict:
    hari_ini = datetime.now(WIB).date()
    akhir = hari_ini - timedelta(days=6)   # reanalisis ERA5 / ERA5-Ocean tersedia dengan jeda sekitar 5 hari
    laut = ambil_laut_riwayat(TANGGAL_AWAL, akhir)
    cuaca = ambil_cuaca_riwayat(TANGGAL_AWAL, akhir)
    prak = ambil_prakiraan()
    tulis(SUMBER / "laut_semarang.csv", laut, KOLOM_LAUT)
    tulis(SUMBER / "cuaca_laut_semarang.csv", cuaca, KOLOM_CUACA)
    tulis(SUMBER / "prakiraan_semarang.csv", prak, KOLOM_LAUT + KOLOM_CUACA[1:] + ["dibuat_pada"])
    hasil = {"baris_laut": len(laut), "baris_cuaca": len(cuaca), "baris_prakiraan": len(prak),
             "rentang": f"{TANGGAL_AWAL} s.d. {akhir}"}
    print(hasil)
    return hasil


if __name__ == "__main__":
    jalankan()
