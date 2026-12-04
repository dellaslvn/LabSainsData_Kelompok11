"""Model prediktif HargaPekan: perkiraan harga rata-rata mingguan 1 dan 2 minggu ke depan.

Target   : harga rata-rata mingguan (Rp/kg) tiap bahan dipantau, pasar tradisional Kota Semarang.
Waktu    : keputusan diambil Senin pagi. Minggu dasar = minggu terakhir yang datanya lengkap.
           Horizon 1 = minggu berjalan (Senin itu), horizon 2 = minggu berikutnya.
Model    : (1) naif / baseline = harga rata-rata minggu dasar ("sama dengan minggu lalu")
           (2) regresi linear pada log-perubahan harga dengan fitur:
               - perubahan 1 dan 2 minggu terakhir (momentum)
               - selisih harga terhadap rata-rata 8 minggu (kembali ke rata-rata)
               - minggu target memuat hari menjelang hari besar (dari kalender SKB, diketahui di muka)
               - curah hujan 14 hari terakhir minggu dasar (ERA5)
Pembagian menurut waktu, tidak diacak:
           latih    : minggu target s.d. 31 Des 2025
           validasi : minggu target 1 Jan - 30 Jun 2026  -> memilih model per bahan dan horizon
           uji      : minggu target 1 Jul 2026 - minggu terakhir -> dilaporkan, tidak dipakai melatih
Metrik   : MAE dalam Rp/kg (mudah dijelaskan ke pemilik usaha) dan MAPE.

    python model/latih.py
"""
from __future__ import annotations

import csv
import math
from dataclasses import dataclass
from datetime import date, datetime, timedelta
from pathlib import Path

import duckdb
import numpy as np

AKAR = Path(__file__).resolve().parent.parent
DB = AKAR / "hargapekan.duckdb"
BATAS_LATIH = date(2025, 12, 31)
BATAS_VALIDASI = date(2026, 6, 30)
HORIZON = (1, 2)
LAMBDA = 1.0  # regularisasi ridge kecil agar koefisien stabil
NAMA_FITUR = ["perubahan_1mg", "perubahan_2mg", "selisih_rata8", "menjelang_hari_besar", "hujan_14h_per100mm"]


@dataclass
class Seri:
    kode: str
    nama: str
    minggu: list[date]
    harga: np.ndarray
    besar: dict          # minggu -> bool menjelang hari besar
    hujan: dict          # minggu -> mm hujan 14 hari sampai akhir minggu itu


def muat_seri(con) -> list[Seri]:
    akhir = con.execute("SELECT MAX(tanggal) FROM harga_harian").fetchone()[0]
    # minggu lengkap: Jumat minggu itu sudah lewat atau sama dengan tanggal data terakhir
    rows = con.execute("""
        SELECT v.kode_komoditas, k.nama, v.minggu_mulai, v.harga_rata
        FROM v_harga_mingguan v JOIN komoditas k USING (kode_komoditas)
        WHERE k.dipantau AND v.n_hari >= 2 AND v.minggu_mulai + INTERVAL 4 DAY <= ?
        ORDER BY 1, 3""", [akhir]).fetchall()
    besar = dict(con.execute("SELECT minggu_mulai, BOOL_OR(menjelang_hari_besar) FROM kalender GROUP BY 1").fetchall())
    hujan = dict(con.execute("""
        SELECT k.minggu_mulai,
               (SELECT CASE WHEN COUNT(c.curah_hujan_mm) >= 10 THEN SUM(c.curah_hujan_mm) * 14.0 / COUNT(c.curah_hujan_mm) END
                  FROM cuaca_harian c
                 WHERE c.tanggal > k.minggu_mulai + INTERVAL 6 DAY - INTERVAL 14 DAY
                   AND c.tanggal <= k.minggu_mulai + INTERVAL 6 DAY)
        FROM (SELECT DISTINCT minggu_mulai FROM kalender) k""").fetchall())
    seri = {}
    for kode, nama, mg, h in rows:
        s = seri.setdefault(kode, {"nama": nama, "m": [], "h": []})
        s["m"].append(mg)
        s["h"].append(h)
    return [Seri(k, v["nama"], v["m"], np.array(v["h"], dtype=float), besar, hujan) for k, v in seri.items()]


def fitur(s: Seri, t: int, h: int) -> list[float] | None:
    """Fitur untuk minggu dasar indeks t dan horizon h. None bila riwayat belum cukup."""
    if t < 8:
        return None
    p = s.harga
    target = s.minggu[t] + timedelta(weeks=h)
    hujan = s.hujan.get(s.minggu[t])
    if hujan is None:
        hujan = np.nanmedian([v for v in s.hujan.values() if v is not None])
    return [math.log(p[t] / p[t - 1]), math.log(p[t - 1] / p[t - 2]),
            math.log(p[t] / p[t - 7:t + 1].mean()),
            1.0 if s.besar.get(target, False) else 0.0, hujan / 100.0]


def contoh(s: Seri, h: int, target_sampai: date | None = None, target_dari: date | None = None):
    X, y, idx = [], [], []
    for t in range(len(s.minggu) - h):
        tgt = s.minggu[t + h]
        if tgt != s.minggu[t] + timedelta(weeks=h):
            continue  # ada minggu bolong
        if target_sampai and tgt > target_sampai:
            continue
        if target_dari and tgt < target_dari:
            continue
        f = fitur(s, t, h)
        if f is None:
            continue
        X.append(f)
        y.append(math.log(s.harga[t + h] / s.harga[t]))
        idx.append(t)
    return np.array(X), np.array(y), idx


def latih_regresi(X: np.ndarray, y: np.ndarray):
    mu, sd = X.mean(0), X.std(0)
    sd[sd == 0] = 1
    Z = np.hstack([np.ones((len(X), 1)), (X - mu) / sd])
    A = Z.T @ Z + LAMBDA * np.diag([0] + [1] * X.shape[1])
    beta = np.linalg.solve(A, Z.T @ y)
    resid = y - Z @ beta
    return {"beta": beta, "mu": mu, "sd": sd, "q10": float(np.quantile(resid, 0.10)), "q90": float(np.quantile(resid, 0.90))}


def prediksi_regresi(m, f) -> float:
    z = np.concatenate([[1.0], (np.array(f) - m["mu"]) / m["sd"]])
    return float(z @ m["beta"])


def nilai(s: Seri, h: int, m, dari: date, sampai: date | None):
    """MAE (Rp) dan MAPE untuk model regresi m dan naif pada minggu target dalam rentang."""
    _, _, idx = contoh(s, h, target_sampai=sampai, target_dari=dari)
    act = np.array([s.harga[t + h] for t in idx])
    naif = np.array([s.harga[t] for t in idx])
    reg = np.array([s.harga[t] * math.exp(prediksi_regresi(m, fitur(s, t, h))) for t in idx])
    out = {}
    for nama, pred in (("naif", naif), ("regresi", reg)):
        out[nama] = {"n": len(idx), "mae": float(np.mean(np.abs(act - pred))) if len(idx) else float("nan"),
                     "mape": float(np.mean(np.abs(act - pred) / act)) if len(idx) else float("nan")}
    return out


def evaluasi_dan_prakiraan(simpan: bool = True) -> dict:
    con = duckdb.connect(str(DB))
    semua_seri = muat_seri(con)
    dibuat = datetime.now()
    evaluasi, prak, pilihan, eval_ulang, alih = [], [], {}, [], {}
    for s in semua_seri:
        for h in HORIZON:
            # 1) latih s.d. 2025, pilih model di validasi Jan-Jun 2026
            X, y, _ = contoh(s, h, target_sampai=BATAS_LATIH)
            m1 = latih_regresi(X, y)
            val = nilai(s, h, m1, BATAS_LATIH + timedelta(days=1), BATAS_VALIDASI)
            pakai = "regresi" if val["regresi"]["mae"] < val["naif"]["mae"] else "naif"
            # 2) latih ulang s.d. Juni 2026, uji Juli 2026 - terakhir
            X, y, _ = contoh(s, h, target_sampai=BATAS_VALIDASI)
            m2 = latih_regresi(X, y)
            uji = nilai(s, h, m2, BATAS_VALIDASI + timedelta(days=1), None)
            for periode, hasil in (("validasi", val), ("uji", uji)):
                for nama_model, r in hasil.items():
                    evaluasi.append({"kode_komoditas": s.kode, "bahan": s.nama, "horizon": h, "model": nama_model,
                                     "periode": periode, "n_minggu": r["n"], "mae_rp": round(r["mae"], 1),
                                     "mape": round(r["mape"], 4), "dipilih_validasi": nama_model == pakai})
            pilihan[(s.kode, h)] = "naif" if alih.get(s.kode) else pakai
            # 3) evaluasi ulang bergulir: tiap minggu uji, model dilatih hanya dengan data sebelum minggu itu
            for t in range(len(s.minggu) - h):
                tgt = s.minggu[t + h]
                if tgt <= BATAS_VALIDASI or h != 1:
                    continue
                Xr, yr, _ = contoh(s, h, target_sampai=s.minggu[t])
                mr = latih_regresi(Xr, yr)
                f = fitur(s, t, h)
                act = s.harga[t + h]
                p_reg = s.harga[t] * math.exp(prediksi_regresi(mr, f))
                p_pakai = p_reg if pakai == "regresi" else s.harga[t]
                eval_ulang.append({"minggu_target": tgt, "kode_komoditas": s.kode, "bahan": s.nama,
                                   "galat_regresi_persen": abs(act - p_reg) / act,
                                   "aktual": round(act), "naif": round(s.harga[t]), "model_dipakai": pakai,
                                   "prakiraan_model": round(p_pakai),
                                   "galat_model_persen": abs(act - p_pakai) / act,
                                   "galat_naif_persen": abs(act - s.harga[t]) / act})
            # Aturan tindak lanjut: bila regresi kalah dari baseline pada dua minggu uji terakhir, beralih ke baseline
            if h == 1:
                jejak = [e for e in eval_ulang if e["kode_komoditas"] == s.kode][-2:]
                if pakai == "regresi" and len(jejak) == 2 and all(e["galat_regresi_persen"] > e["galat_naif_persen"] for e in jejak):
                    pilihan[(s.kode, 1)] = pilihan[(s.kode, 2)] = "naif"
                    alih[s.kode] = True
            pakai = pilihan[(s.kode, h)]
            # 4) prakiraan produksi: latih dengan semua data sampai minggu dasar terakhir
            t = len(s.minggu) - 1
            X, y, _ = contoh(s, h)
            mp = latih_regresi(X, y)
            f = fitur(s, t, h)
            base = s.harga[t]
            for nama_model in ("naif", "regresi"):
                if nama_model == "naif":
                    est, lo, hi = base, base * math.exp(mp["q10"]), base * math.exp(mp["q90"])
                else:
                    r = prediksi_regresi(mp, f)
                    est, lo, hi = base * math.exp(r), base * math.exp(r + mp["q10"]), base * math.exp(r + mp["q90"])
                prak.append({"dibuat_pada": dibuat, "minggu_dasar": s.minggu[t], "minggu_target": s.minggu[t] + timedelta(weeks=h),
                             "horizon": h, "kode_komoditas": s.kode, "model": nama_model,
                             "harga_prakiraan": round(est, 1), "batas_bawah": round(lo, 1), "batas_atas": round(hi, 1),
                             "dipakai": nama_model == pilihan[(s.kode, h)]})

    if simpan:
        con.execute("DELETE FROM evaluasi_model")
        con.executemany("INSERT INTO evaluasi_model VALUES (?, ?, ?, ?, ?, ?, ?, ?)",
                        [[e["kode_komoditas"], e["horizon"], e["model"], e["periode"], e["n_minggu"], e["mae_rp"], e["mape"], e["dipilih_validasi"]] for e in evaluasi])
        con.execute("DELETE FROM prakiraan")
        con.executemany("INSERT INTO prakiraan VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)",
                        [[p["dibuat_pada"], p["minggu_dasar"], p["minggu_target"], p["horizon"], p["kode_komoditas"],
                          p["model"], p["harga_prakiraan"], p["batas_bawah"], p["batas_atas"], p["dipakai"]] for p in prak])
        tulis_csv(AKAR / "model" / "evaluasi.csv", evaluasi)
        tulis_csv(AKAR / "model" / "prakiraan-terbaru.csv", prak)
        tulis_csv(AKAR / "model" / "evaluasi-ulang.csv", ringkas_evaluasi_ulang(eval_ulang))
        tulis_csv(AKAR / "model" / "evaluasi-ulang-rinci.csv",
                  [{**e, "galat_model_persen": round(e["galat_model_persen"], 4), "galat_naif_persen": round(e["galat_naif_persen"], 4),
                    "galat_regresi_persen": round(e["galat_regresi_persen"], 4)} for e in eval_ulang])
    con.close()
    return {"evaluasi": evaluasi, "prakiraan": prak, "pilihan": pilihan, "evaluasi_ulang": eval_ulang, "beralih": alih}


def ringkas_evaluasi_ulang(rows):
    """Satu baris per minggu: MAPE rata-rata 5 bahan untuk model dipakai vs baseline, horizon 1."""
    per = {}
    for r in rows:
        per.setdefault(r["minggu_target"], []).append(r)
    out, kalah_beruntun = [], 0
    for mg in sorted(per):
        g = per[mg]
        m = float(np.mean([x["galat_model_persen"] for x in g]))
        b = float(np.mean([x["galat_naif_persen"] for x in g]))
        kalah_beruntun = kalah_beruntun + 1 if m > b else 0
        catatan = ("model kalah dua minggu beruntun: bahan yang kalah dialihkan ke baseline" if kalah_beruntun >= 2
                   else ("model kalah" if m > b else "model menang"))
        out.append({"minggu_target": mg, "n_bahan": len(g), "mape_model": round(m, 4), "mape_baseline": round(b, 4), "catatan": catatan})
    return out


def tulis_csv(path: Path, rows: list[dict]):
    path.parent.mkdir(parents=True, exist_ok=True)
    with path.open("w", newline="", encoding="utf-8") as f:
        w = csv.DictWriter(f, fieldnames=list(rows[0].keys()))
        w.writeheader()
        w.writerows(rows)


if __name__ == "__main__":
    r = evaluasi_dan_prakiraan()
    print("Beralih ke baseline:", r["beralih"] or "tidak ada")
    print(f"{'bahan':<22}{'h':>2} {'periode':<9}{'MAE naif':>10}{'MAE regresi':>12}  dipakai")
    ev = r["evaluasi"]
    for e in ev:
        if e["model"] != "naif":
            continue
        reg = next(x for x in ev if x["kode_komoditas"] == e["kode_komoditas"] and x["horizon"] == e["horizon"] and x["periode"] == e["periode"] and x["model"] == "regresi")
        print(f"{e['bahan']:<22}{e['horizon']:>2} {e['periode']:<9}{e['mae_rp']:>10.0f}{reg['mae_rp']:>12.0f}  {r['pilihan'][(e['kode_komoditas'], e['horizon'])]}")
