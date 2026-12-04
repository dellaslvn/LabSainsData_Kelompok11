"""Model prediktif MelautPekan: berapa hari laik melaut (0-7) pada minggu target?

Waktu keputusan: Senin pagi. Reanalisis ERA5 tersedia dengan jeda sekitar 5 hari, jadi minggu lengkap
terakhir yang pasti tersedia pada Senin adalah dua minggu sebelum minggu target (lag 2).

Pembanding (baseline):
  - persistensi : jumlah hari laik dua minggu sebelumnya
  - klimatologi : rata-rata hari laik pada minggu ISO yang sama (+-1 minggu) di tahun-tahun sebelumnya
Model:
  - regresi linear (kuadrat terkecil, numpy) dengan fitur lag2, lag3, rata-rata 4 minggu (lag2-lag5),
    klimatologi, serta sin/cos minggu dalam setahun; hasil dibatasi 0-7.

Pembagian waktu (tidak acak, tidak ada data uji dalam pelatihan):
  - latih    : semua minggu sebelum periode validasi
  - validasi : 52 minggu sebelum periode uji  -> dipakai untuk MEMILIH metode
  - uji      : 52 minggu lengkap terakhir      -> hanya dilaporkan
Metode terpilih lalu dilatih ulang dengan latih + validasi untuk prakiraan minggu ini.

Keluaran: model/evaluasi.csv, model/evaluasi-rinci.csv, model/evaluasi-ulang.csv, model/prakiraan-terbaru.csv,
model/hasil-evaluasi.md
"""
from __future__ import annotations

import csv
from datetime import date, datetime, timedelta, timezone
from pathlib import Path

import duckdb
import numpy as np

AKAR = Path(__file__).resolve().parent.parent
OUT = AKAR / "model"
WIB = timezone(timedelta(hours=7))
N_UJI, N_VAL = 52, 52
METODE = ["persistensi", "klimatologi", "regresi"]


def muat_mingguan() -> list[dict]:
    con = duckdb.connect(str(AKAR / "melautpekan.duckdb"), read_only=True)
    rows = con.execute("""
        SELECT k.minggu_mulai, COUNT(*) FILTER (WHERE h.status = 'Laik') AS laik
        FROM kondisi_harian h JOIN kalender k USING (tanggal)
        GROUP BY 1 HAVING COUNT(*) = 7 ORDER BY 1""").fetchall()
    con.close()
    return [{"minggu": r[0], "laik": float(r[1])} for r in rows]


def isoweek(d: date) -> int:
    return d.isocalendar()[1]


def klimatologi(peta: dict, target: date, sebelum: date) -> float | None:
    """Rata-rata minggu ISO yang sama (+-1) dari tahun-tahun sebelum `sebelum`."""
    w = isoweek(target)
    nilai = [v for d, v in peta.items() if d < sebelum and d.year < target.year
             and min(abs(isoweek(d) - w), 52 - abs(isoweek(d) - w)) <= 1]
    return float(np.mean(nilai)) if nilai else None


def fitur(peta: dict, target: date) -> list[float] | None:
    lag = [peta.get(target - timedelta(weeks=k)) for k in (2, 3, 4, 5)]
    batas = target - timedelta(weeks=1)                  # data yang diketahui: sampai minggu lag 2
    kl = klimatologi(peta, target, batas)
    if any(v is None for v in lag) or kl is None:
        return None
    sudut = 2 * np.pi * isoweek(target) / 52.18
    return [lag[0], lag[1], float(np.mean(lag)), kl, float(np.sin(sudut)), float(np.cos(sudut))]


def latih_regresi(peta: dict, minggu_latih: list[date]):
    X, y = [], []
    for m in minggu_latih:
        f = fitur(peta, m)
        if f is not None:
            X.append([1.0] + f)
            y.append(peta[m])
    X, y = np.array(X), np.array(y)
    beta, *_ = np.linalg.lstsq(X, y, rcond=None)
    return beta, len(y)


def prediksi(metode: str, peta: dict, target: date, beta=None) -> float | None:
    if metode == "persistensi":
        return peta.get(target - timedelta(weeks=2))
    if metode == "klimatologi":
        return klimatologi(peta, target, target - timedelta(weeks=1))
    f = fitur(peta, target)
    if f is None or beta is None:
        return None
    return float(np.clip(np.dot(beta, [1.0] + f), 0, 7))


def nilai(pasangan: list[tuple[float, float]]) -> dict:
    e = np.array([p - a for p, a in pasangan])
    return {"mae": float(np.mean(np.abs(e))), "rmse": float(np.sqrt(np.mean(e ** 2))),
            "tepat_pm1": float(np.mean(np.abs(e) <= 1)), "n": len(e)}


def tulis_csv(path: Path, rows: list[dict]):
    with path.open("w", newline="", encoding="utf-8") as f:
        w = csv.DictWriter(f, fieldnames=list(rows[0].keys()))
        w.writeheader()
        w.writerows(rows)


def jalankan() -> dict:
    data = muat_mingguan()
    peta = {r["minggu"]: r["laik"] for r in data}
    minggu = [r["minggu"] for r in data]
    uji, val = minggu[-N_UJI:], minggu[-(N_UJI + N_VAL):-N_UJI]
    latih = [m for m in minggu if m < val[0]]

    # 1) Pilih metode pada validasi (model dilatih hanya dengan data latih)
    beta_l, n_l = latih_regresi(peta, latih)
    skor_val = {}
    for mt in METODE:
        ps = [(prediksi(mt, peta, m, beta_l), peta[m]) for m in val]
        skor_val[mt] = nilai([p for p in ps if p[0] is not None])
    terpilih = min(METODE, key=lambda mt: skor_val[mt]["mae"])

    # 2) Laporkan pada uji (model dilatih dengan latih + validasi; data uji tidak dipakai)
    beta_lv, n_lv = latih_regresi(peta, latih + val)
    rinci, skor_uji = [], {}
    for mt in METODE:
        ps = []
        for m in uji:
            p = prediksi(mt, peta, m, beta_lv)
            if p is not None:
                ps.append((p, peta[m]))
        skor_uji[mt] = nilai(ps)
    for m in uji:
        rinci.append({"minggu_mulai": m.isoformat(), "aktual_hari_laik": int(peta[m]),
                      **{f"pred_{mt}": round(prediksi(mt, peta, m, beta_lv), 2) for mt in METODE}})

    evaluasi = []
    for bag, skor in (("validasi", skor_val), ("uji", skor_uji)):
        for mt in METODE:
            s = skor[mt]
            evaluasi.append({"periode": bag, "metode": mt, "mae_hari": round(s["mae"], 3), "rmse_hari": round(s["rmse"], 3),
                             "persen_tepat_pm1_hari": round(100 * s["tepat_pm1"], 1), "jumlah_minggu": s["n"],
                             "terpilih": "ya" if mt == terpilih else ""})

    # 3) Prakiraan minggu ini (Senin terakhir <= hari ini) dengan metode terpilih
    hari_ini = datetime.now(WIB).date()
    senin = hari_ini - timedelta(days=hari_ini.weekday())
    beta_semua, _ = latih_regresi(peta, minggu)
    prak = {mt: prediksi(mt, peta, senin, beta_semua) for mt in METODE}
    if prak[terpilih] is None:          # minggu lag 2 belum lengkap: mundur ke metode yang bisa dihitung
        cadangan = next(mt for mt in ("klimatologi", "persistensi") if prak[mt] is not None)
    else:
        cadangan = terpilih
    prakiraan = [{"minggu_mulai": senin.isoformat(), "metode": cadangan,
                  "hari_laik_diperkirakan": round(prak[cadangan], 2),
                  **{f"pred_{mt}": "" if prak[mt] is None else round(prak[mt], 2) for mt in METODE},
                  "data_sampai_minggu": minggu[-1].isoformat()}]

    # 4) Evaluasi ulang: minggu lengkap terakhir, prediksi dibuat hanya dari data sebelum minggu itu
    akhir = minggu[-1]
    beta_ul, _ = latih_regresi(peta, [m for m in minggu if m < akhir - timedelta(weeks=1)])
    ul = {"minggu_target": akhir.isoformat(), "aktual_hari_laik": int(peta[akhir]),
          **{f"pred_{mt}": round(prediksi(mt, peta, akhir, beta_ul), 2) for mt in METODE},
          "metode_terpilih": terpilih, "dievaluasi_pada": datetime.now(WIB).strftime("%Y-%m-%d %H:%M")}
    f_ul = OUT / "evaluasi-ulang.csv"
    lama = list(csv.DictReader(f_ul.open(encoding="utf-8"))) if f_ul.exists() else []
    lama = [r for r in lama if r["minggu_target"] != ul["minggu_target"]] + [{k: str(v) for k, v in ul.items()}]
    tulis_csv(f_ul, lama)

    tulis_csv(OUT / "evaluasi.csv", evaluasi)
    tulis_csv(OUT / "evaluasi-rinci.csv", rinci)
    tulis_csv(OUT / "prakiraan-terbaru.csv", prakiraan)
    tulis_md(evaluasi, terpilih, latih, val, uji, n_l, n_lv, beta_lv, prakiraan[0])
    return {"terpilih": terpilih, "evaluasi": evaluasi, "prakiraan": prakiraan[0], "evaluasi_ulang": ul}


def tulis_md(evaluasi, terpilih, latih, val, uji, n_l, n_lv, beta, prak):
    def baris(bag):
        return "\n".join(f"| {e['metode']}{' (terpilih)' if e['terpilih'] else ''} | {e['mae_hari']:.2f} | "
                         f"{e['rmse_hari']:.2f} | {e['persen_tepat_pm1_hari']:.1f}% | {e['jumlah_minggu']} |"
                         for e in evaluasi if e["periode"] == bag)
    nama = ["konstanta", "lag2", "lag3", "rata-rata lag2-lag5", "klimatologi", "sin minggu", "cos minggu"]
    koef = "\n".join(f"| {n} | {b:+.3f} |" for n, b in zip(nama, beta))
    uji_t = {e["metode"]: e for e in evaluasi if e["periode"] == "uji"}
    terbaik_baseline = min(("persistensi", "klimatologi"), key=lambda m: uji_t[m]["mae_hari"])
    kalimat = (f"Pada data uji, regresi {'lebih' if uji_t['regresi']['mae_hari'] < uji_t[terbaik_baseline]['mae_hari'] else 'tidak lebih'} "
               f"tepat daripada pembanding terbaik ({terbaik_baseline}): MAE {uji_t['regresi']['mae_hari']:.2f} vs "
               f"{uji_t[terbaik_baseline]['mae_hari']:.2f} hari.")
    teks = f"""# Hasil Evaluasi Model

Dibuat otomatis oleh `model/latih.py` pada {datetime.now(WIB).strftime('%Y-%m-%d %H:%M')} WIB.

**Target**: jumlah hari laik melaut (0-7) untuk perahu nelayan dalam satu minggu Senin-Minggu, di perairan depan
Tambak Lorok, Kota Semarang. "Laik" berarti angin maksimum harian <= 15 knot dan gelombang maksimum harian <= 1,25 m
(ambang risiko BMKG untuk perahu nelayan).

**Waktu keputusan**: Senin pagi. Karena reanalisis tersedia dengan jeda sekitar 5 hari, data minggu lengkap terakhir
yang diketahui adalah dua minggu sebelum minggu target (lag 2). Semua metode hanya memakai informasi tersebut.

## Pembagian data (urut waktu, tidak acak)
| Bagian | Rentang minggu (Senin) | Jumlah minggu | Kegunaan |
|---|---|---|---|
| Latih | {latih[0]} s.d. {latih[-1]} | {len(latih)} | Melatih regresi ({n_l} minggu dengan fitur lengkap) |
| Validasi | {val[0]} s.d. {val[-1]} | {len(val)} | Memilih metode |
| Uji | {uji[0]} s.d. {uji[-1]} | {len(uji)} | Hanya dilaporkan; tidak dipakai melatih atau memilih |

## Validasi (dasar pemilihan metode)
| Metode | MAE (hari) | RMSE (hari) | Tepat +-1 hari | Minggu |
|---|---|---|---|---|
{baris('validasi')}

## Uji
| Metode | MAE (hari) | RMSE (hari) | Tepat +-1 hari | Minggu |
|---|---|---|---|---|
{baris('uji')}

{kalimat} Metode yang dipakai sistem adalah **{terpilih}** (dipilih pada validasi, bukan pada uji).

## Koefisien regresi (dilatih dengan latih + validasi)
| Fitur | Koefisien |
|---|---|
{koef}

## Prakiraan minggu {prak['minggu_mulai']}
Metode {prak['metode']}: **{prak['hari_laik_diperkirakan']:.1f} hari laik** dari 7 hari.
Untuk jadwal harian minggu ini, sistem memakai prakiraan harian Open-Meteo (lihat `preskriptif/jadwal-melaut.md`).

## Evaluasi ulang mingguan
Setiap pembaruan, minggu lengkap terakhir diprediksi ulang hanya dengan data sebelum minggu tersebut dan dicatat di
`model/evaluasi-ulang.csv`. Bila MAE regresi pada 8 catatan terakhir lebih buruk daripada pembanding terbaik,
`preskriptif/jadwal.py` beralih ke pembanding tersebut.

## Keterbatasan
- Data gelombang ERA5-Ocean beresolusi sekitar 0,5 derajat; akurasi di wilayah pesisir terbatas.
- Ambang BMKG adalah imbauan umum; kondisi perahu, muatan, dan pengalaman nelayan tetap menentukan.
"""
    (OUT / "hasil-evaluasi.md").write_text(teks, encoding="utf-8")


if __name__ == "__main__":
    r = jalankan()
    print("Metode terpilih:", r["terpilih"])
    for e in r["evaluasi"]:
        print(e)
    print(r["prakiraan"])
