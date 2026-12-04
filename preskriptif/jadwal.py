"""Preskriptif MelautPekan: hari apa saja melaut minggu ini, dan berapa hari solar yang disiapkan Senin ini?

Aturan harian (dari prakiraan harian Open-Meteo dan ambang BMKG perahu nelayan):
  Laik    -> "Melaut"
  Waspada -> "Hanya bila perlu: dekat pantai, berangkat berombongan, pantau peringatan BMKG"
  Bahaya  -> "Jangan melaut"

Rencana solar Senin: siapkan solar untuk N hari melaut, N = jumlah hari Laik pada prakiraan minggu ini.
Uji aturan (52 minggu uji model): membandingkan tiga cara menentukan N bila prakiraan harian belum tersedia,
  A. isi untuk 7 hari  B. persistensi (hari laik dua minggu lalu)  C. metode model terpilih
dan menghitung kelebihan serta kekurangan solar dalam satuan "hari trip". Kalikan dengan liter per trip
perahu masing-masing dan harga solar subsidi untuk mendapatkan rupiah.

Keluaran: preskriptif/jadwal-minggu-ini.csv, preskriptif/uji-aturan.csv, preskriptif/jadwal-melaut.md
"""
from __future__ import annotations

import csv
import sys
from datetime import datetime, timedelta, timezone
from pathlib import Path

import duckdb

AKAR = Path(__file__).resolve().parent.parent
OUT = AKAR / "preskriptif"
sys.path.insert(0, str(AKAR / "model"))
WIB = timezone(timedelta(hours=7))

HARGA_SOLAR = 6800   # Rp/liter, Solar subsidi Pertamina; tidak berubah sejak 2 Sep 2026 (dicek 4 Des 2026)
HARI = ["Senin", "Selasa", "Rabu", "Kamis", "Jumat", "Sabtu", "Minggu"]
SARAN = {"Laik": "Melaut",
         "Waspada": "Hanya bila perlu: dekat pantai, berombongan, pantau peringatan BMKG",
         "Bahaya": "Jangan melaut"}


def tulis_csv(path: Path, rows: list[dict]):
    with path.open("w", newline="", encoding="utf-8") as f:
        w = csv.DictWriter(f, fieldnames=list(rows[0].keys()))
        w.writeheader()
        w.writerows(rows)


def pilih_metode(terpilih: str) -> tuple[str, str]:
    """Aturan beralih: bila MAE metode terpilih pada 8 evaluasi ulang terakhir lebih buruk dari pembanding terbaik."""
    f = AKAR / "model" / "evaluasi-ulang.csv"
    rows = list(csv.DictReader(f.open(encoding="utf-8")))[-8:] if f.exists() else []
    if len(rows) < 4:
        return terpilih, f"metode terpilih dipakai (baru {len(rows)} catatan evaluasi ulang; minimal 4 untuk menilai)"
    mae = {m: sum(abs(float(r[f'pred_{m}']) - float(r['aktual_hari_laik'])) for r in rows) / len(rows)
           for m in ("persistensi", "klimatologi", "regresi")}
    terbaik = min(mae, key=mae.get)
    if mae[terpilih] > mae[terbaik]:
        return terbaik, f"beralih ke {terbaik}: MAE {len(rows)} minggu terakhir {mae[terbaik]:.2f} vs {terpilih} {mae[terpilih]:.2f}"
    return terpilih, f"{terpilih} tetap dipakai: MAE {len(rows)} minggu terakhir {mae[terpilih]:.2f} (terbaik)"


def jadwal_minggu_ini() -> list[dict]:
    hari_ini = datetime.now(WIB).date()
    senin = hari_ini - timedelta(days=hari_ini.weekday())
    con = duckdb.connect(str(AKAR / "melautpekan.duckdb"), read_only=True)
    rows = con.execute("""
        SELECT tanggal, gelombang_maks_m, angin_maks_kn, hembusan_maks_kn, hujan_mm, status
        FROM prakiraan_harian WHERE tanggal BETWEEN ? AND ? ORDER BY tanggal""",
                       [senin, senin + timedelta(days=6)]).fetchall()
    con.close()
    keluar = []
    for t, g, a, hb, hj, st in rows:
        keluar.append({"tanggal": t.isoformat(), "hari": HARI[t.weekday()],
                       "gelombang_maks_m": "" if g is None else round(g, 2),
                       "angin_maks_kn": "" if a is None else round(a, 1),
                       "hembusan_maks_kn": "" if hb is None else round(hb, 1),
                       "hujan_mm": "" if hj is None else round(hj, 1),
                       "status": st or "", "saran": SARAN.get(st, "Data prakiraan tidak lengkap"),
                       "sudah_lewat": "ya" if t < hari_ini else ""})
    return keluar


def uji_aturan(metode: str) -> list[dict]:
    rinci = list(csv.DictReader((AKAR / "model" / "evaluasi-rinci.csv").open(encoding="utf-8")))
    aturan = {"A. Isi untuk 7 hari": lambda r: 7,
              "B. Persistensi (hari laik dua minggu lalu)": lambda r: round(float(r["pred_persistensi"])),
              f"C. Model ({metode})": lambda r: round(float(r[f"pred_{metode}"]))}
    keluar = []
    for nama, fn in aturan.items():
        lebih = kurang = 0
        for r in rinci:
            n, y = fn(r), int(r["aktual_hari_laik"])
            lebih += max(n - y, 0)
            kurang += max(y - n, 0)
        keluar.append({"aturan": nama, "minggu_uji": len(rinci),
                       "kelebihan_hari_trip": lebih, "kekurangan_hari_trip": kurang,
                       "total_selisih_hari_trip": lebih + kurang,
                       "rata_selisih_per_minggu": round((lebih + kurang) / len(rinci), 2),
                       "kelebihan_rp_per_liter_trip": lebih * HARGA_SOLAR})
    return keluar


def jalankan(terpilih: str) -> dict:
    metode, alasan = pilih_metode(terpilih)
    jadwal = jadwal_minggu_ini()
    uji = uji_aturan(metode)
    if jadwal:
        tulis_csv(OUT / "jadwal-minggu-ini.csv", jadwal)
    tulis_csv(OUT / "uji-aturan.csv", uji)
    n = {s: sum(1 for j in jadwal if j["status"] == s) for s in ("Laik", "Waspada", "Bahaya")}
    tulis_md(jadwal, uji, n, metode, alasan)
    return {"jadwal": jadwal, "uji": uji, "hitung": n, "metode": metode, "alasan": alasan}


def rp(x: float) -> str:
    return f"{x:,.0f}".replace(",", ".")


def tulis_md(jadwal, uji, n, metode, alasan):
    tabel = "\n".join(f"| {j['hari']} {j['tanggal']} | {j['gelombang_maks_m']} | {j['angin_maks_kn']} | {j['status']} | {j['saran']} |"
                      for j in jadwal) or "| - | - | - | - | Prakiraan belum tersedia |"
    tu = "\n".join(f"| {u['aturan']} | {u['kelebihan_hari_trip']} | {u['kekurangan_hari_trip']} | {u['rata_selisih_per_minggu']} |"
                   for u in uji)
    teks = f"""# Jadwal Melaut dan Rencana Solar

Dibuat otomatis oleh `preskriptif/jadwal.py` pada {datetime.now(WIB).strftime('%Y-%m-%d %H:%M')} WIB.

## Keputusan
Setiap Senin pagi, nelayan perahu kecil di pesisir Kota Semarang memutuskan **hari apa saja melaut minggu ini** dan
**berapa hari solar yang disiapkan**.

## Jadwal minggu ini (prakiraan harian Open-Meteo, ambang BMKG perahu nelayan)
| Hari | Gelombang maks (m) | Angin maks (knot) | Status | Saran |
|---|---|---|---|---|
{tabel}

Ringkasan: **{n['Laik']} hari laik**, {n['Waspada']} hari waspada, {n['Bahaya']} hari bahaya.
Rencana solar: siapkan untuk **{n['Laik']} hari trip**. Kebutuhan = {n['Laik']} x liter per trip perahu Anda;
dengan solar subsidi Rp{rp(HARGA_SOLAR)} per liter.

## Uji aturan pada 52 minggu uji (bila prakiraan harian belum tersedia)
Satuan: hari trip. Kalikan dengan liter per trip dan Rp{rp(HARGA_SOLAR)}/liter untuk rupiah.

| Aturan | Kelebihan | Kekurangan | Rata-rata selisih per minggu |
|---|---|---|---|
{tu}

Metode model yang dipakai: **{metode}** ({alasan}).

## Batasan
- Rencana tidak menggantikan peringatan dini resmi BMKG. Bila BMKG mengeluarkan peringatan untuk perairan utara
  Jawa Tengah, peringatan BMKG yang diikuti.
- Hari "Waspada" diberi saran bersyarat karena hanya satu dari dua ambang yang terlewati.
- Liter per trip berbeda tiap perahu; sistem tidak mengarang angka ini. Isi di dasbor.
"""
    (OUT / "jadwal-melaut.md").write_text(teks, encoding="utf-8")


if __name__ == "__main__":
    import latih
    r = latih.jalankan()
    hasil = jalankan(r["terpilih"])
    print(hasil["hitung"], hasil["metode"], hasil["alasan"])
    for u in hasil["uji"]:
        print(u)
