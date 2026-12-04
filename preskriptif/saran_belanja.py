"""Analitik preskriptif HargaPekan: saran belanja bahan baku setiap Senin.

Keputusan per bahan (dari laporan Week 1):
    A = membeli lebih banyak sekarang (stok beberapa minggu)
    B = membeli seperlunya (kebutuhan 1 minggu)
    C = menunda sebagian (separuh kebutuhan dibeli hari pasar pertama, separuh hari pasar terakhir minggu itu)

Aturan:
    g = rata-rata prakiraan harga minggu ini dan minggu depan / harga minggu dasar - 1
    - g >= +ambang dan daya simpan >= 14 hari -> A, stok min(daya simpan // 7, 3) minggu
    - g >= +ambang tetapi daya simpan < 14 hari -> B (bahan cepat rusak, tidak boleh distok)
    - g <= -ambang -> C
    - selain itu -> B
Batasan nyata:
    - daya simpan tiap bahan dari panduan penyimpanan (komoditas.daya_simpan_hari, sumbernya di data/sumber/komoditas.csv)
    - stok paling banyak 3 minggu kebutuhan (modal dan ruang simpan warung kecil)
Ambang dipilih dari {2%, 3%, 5%} pada periode validasi (Jan-Jun 2026), lalu diuji pada Jul 2026 - sekarang.
Uji memakai harga HARIAN sebenarnya: beli pada hari pasar pertama minggu itu (C: separuh di hari pasar terakhir),
dibandingkan dengan kebiasaan "beli kebutuhan 1 minggu setiap Senin".

    python preskriptif/saran_belanja.py
"""
from __future__ import annotations

import math
import sys
from datetime import date, timedelta
from pathlib import Path

import duckdb

AKAR = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(AKAR / "model"))
import latih  # noqa: E402

AMBANG_CALON = (0.02, 0.03, 0.05)
MAKS_MINGGU_STOK = 3


def minggu_stok(daya_simpan: int | None) -> int:
    return min((daya_simpan or 0) // 7, MAKS_MINGGU_STOK)


def putuskan(g: float, daya_simpan: int | None, ambang: float, nama: str):
    k = minggu_stok(daya_simpan)
    if g >= ambang and k >= 2:
        return "A", k, f"Harga {nama} diperkirakan naik {g:+.1%} dalam 2 minggu; bahan tahan {daya_simpan} hari, aman distok {k} minggu."
    if g >= ambang:
        return "B", 1, f"Harga {nama} diperkirakan naik {g:+.1%}, tetapi bahan hanya tahan {daya_simpan} hari sehingga tidak disarankan distok."
    if g <= -ambang:
        return "C", 1, f"Harga {nama} diperkirakan turun {g:+.1%}; beli separuh kebutuhan di awal minggu, sisanya di akhir minggu."
    return "B", 1, f"Perubahan harga {nama} diperkirakan kecil ({g:+.1%}); beli sesuai kebutuhan minggu ini."


def prakiraan_bergulir(s: latih.Seri, pakai: dict, dari: date):
    """Untuk tiap minggu dasar t (target >= dari), prakiraan h1 dan h2 dengan model yang hanya melihat data s.d. t."""
    out = {}
    for t in range(9, len(s.minggu)):
        if s.minggu[t] + timedelta(weeks=1) < dari:
            continue
        g = []
        for h in (1, 2):
            if True:   # sinyal arah selalu dari regresi; dipakai hanya bila lolos validasi (lihat jalankan)
                X, y, _ = latih.contoh(s, h, target_sampai=s.minggu[t])
                m = latih.latih_regresi(X, y)
                g.append(s.harga[t] * math.exp(latih.prediksi_regresi(m, latih.fitur(s, t, h))))
        out[s.minggu[t] + timedelta(weeks=1)] = (sum(g) / 2) / s.harga[t] - 1   # kunci = minggu keputusan
    return out


def simulasi(con, kode: str, nama: str, daya: int | None, sinyal: dict, ambang: float, dari: date, sampai: date | None):
    hari = con.execute("""
        SELECT k.minggu_mulai, FIRST(h.harga ORDER BY h.tanggal), LAST(h.harga ORDER BY h.tanggal)
        FROM harga_harian h JOIN kalender k USING (tanggal)
        WHERE h.kode_komoditas = ? GROUP BY 1 ORDER BY 1""", [kode]).fetchall()
    stok, biaya, dasar, hitung = 0.0, 0.0, 0.0, {"A": 0, "B": 0, "C": 0}
    for mg, awal, akhir in hari:
        if mg < dari or (sampai and mg > sampai) or mg not in sinyal:
            continue
        dasar += awal                      # kebiasaan: beli 1 minggu tiap Senin
        if stok >= 1:
            stok -= 1
            continue
        d, k, _ = putuskan(sinyal[mg], daya, ambang, nama)
        hitung[d] += 1
        if d == "A":
            biaya += k * awal
            stok += k - 1
        elif d == "C":
            biaya += 0.5 * awal + 0.5 * akhir
        else:
            biaya += awal
    biaya += stok * 0  # sisa stok di akhir periode sudah dibayar; dihitung sebagai biaya (konservatif)
    return {"biaya_aturan": biaya, "biaya_kebiasaan": dasar, "hemat_persen": (dasar - biaya) / dasar if dasar else 0, **hitung}


def jalankan(simpan: bool = True):
    hasil_model = latih.evaluasi_dan_prakiraan(simpan=simpan)
    pakai = hasil_model["pilihan"]
    con = duckdb.connect(str(latih.DB))
    seri = latih.muat_seri(con)
    info = {k: (n, d) for k, n, d in con.execute("SELECT kode_komoditas, nama, daya_simpan_hari FROM komoditas WHERE dipantau").fetchall()}
    val_dari, val_sampai = latih.BATAS_LATIH + timedelta(days=1), latih.BATAS_VALIDASI
    uji_dari = latih.BATAS_VALIDASI + timedelta(days=1)

    sinyal = {s.kode: prakiraan_bergulir(s, pakai, val_dari) for s in seri}
    # Pilih ambang dari validasi; aturan hanya diaktifkan untuk bahan yang hemat di validasi
    skor, aktif_per_ambang = {}, {}
    for a in AMBANG_CALON:
        hemat, aktif = [], {}
        for s in seri:
            r = simulasi(con, s.kode, info[s.kode][0], info[s.kode][1], sinyal[s.kode], a, val_dari, val_sampai)
            aktif[s.kode] = r["hemat_persen"] > 0
            hemat.append(max(r["hemat_persen"], 0))
        skor[a], aktif_per_ambang[a] = sum(hemat) / len(hemat), aktif
    ambang = max(skor, key=lambda a: (round(skor[a], 6), a))
    aktif = aktif_per_ambang[ambang]

    uji = []
    for s in seri:
        for periode, dari, sampai in (("validasi", val_dari, val_sampai), ("uji", uji_dari, None)):
            r = simulasi(con, s.kode, info[s.kode][0], info[s.kode][1], sinyal[s.kode], ambang if aktif[s.kode] else 9.9, dari, sampai)
            uji.append({"kode_komoditas": s.kode, "bahan": info[s.kode][0], "periode": periode, "ambang": ambang,
                        "aturan_aktif": aktif[s.kode],
                        "biaya_aturan_per_kg_kebutuhan": round(r["biaya_aturan"]), "biaya_kebiasaan_per_kg_kebutuhan": round(r["biaya_kebiasaan"]),
                        "hemat_persen": round(r["hemat_persen"], 4), "keputusan_A": r["A"], "keputusan_B": r["B"], "keputusan_C": r["C"]})

    # saran untuk Senin berikutnya
    prak = [p for p in hasil_model["prakiraan"] if p["model"] == "regresi"]
    prak_pakai = [p for p in hasil_model["prakiraan"] if p["dipakai"]]
    saran = []
    for kode, (nama, daya) in info.items():
        ps = sorted([p for p in prak if p["kode_komoditas"] == kode], key=lambda p: p["horizon"])
        s = next(x for x in seri if x.kode == kode)
        base = s.harga[-1]
        g = (ps[0]["harga_prakiraan"] + ps[1]["harga_prakiraan"]) / 2 / base - 1
        if aktif[kode]:
            d, k, alasan = putuskan(g, daya, ambang, nama.lower())
        else:
            d, k, alasan = "B", 1, (f"Sinyal model untuk {nama.lower()} {g:+.1%} dalam 2 minggu, tetapi pada periode validasi "
                                    "mengikuti sinyal ini tidak menghemat biaya, jadi beli sesuai kebutuhan minggu ini.")
            if g >= ambang and minggu_stok(daya) < 2:
                alasan += f" Bahan hanya tahan {daya} hari sehingga tidak bisa distok; siapkan anggaran sampai batas atas prakiraan."
        pp = sorted([p for p in prak_pakai if p["kode_komoditas"] == kode], key=lambda p: p["horizon"])
        saran.append({"minggu_dasar": s.minggu[-1], "minggu_keputusan": s.minggu[-1] + timedelta(weeks=1), "kode_komoditas": kode,
                      "bahan": nama, "harga_minggu_dasar": round(base), "prakiraan_minggu_ini": round(pp[0]["harga_prakiraan"]),
                      "prakiraan_minggu_depan": round(pp[1]["harga_prakiraan"]), "batas_bawah_minggu_ini": round(pp[0]["batas_bawah"]),
                      "batas_atas_minggu_ini": round(pp[0]["batas_atas"]), "sinyal_regresi_2mg": round(g, 4), "aturan_aktif": aktif[kode],
                      "keputusan": d, "minggu_stok": k if d == "A" else (0.5 if d == "C" else 1), "daya_simpan_hari": daya,
                      "model": pakai[(kode, 1)], "alasan": alasan})

    if simpan:
        con.execute("DELETE FROM saran_belanja")
        con.executemany("INSERT INTO saran_belanja VALUES (?, ?, ?, ?, ?, ?, ?)",
                        [[x["minggu_dasar"], x["kode_komoditas"], x["harga_minggu_dasar"], x["sinyal_regresi_2mg"], x["keputusan"], x["minggu_stok"], x["alasan"]] for x in saran])
        latih.tulis_csv(AKAR / "preskriptif" / "saran-belanja.csv", saran)
        latih.tulis_csv(AKAR / "preskriptif" / "uji-aturan.csv", uji)
        latih.tulis_csv(AKAR / "preskriptif" / "pemilihan-ambang.csv",
                        [{"ambang": a, "rata_hemat_validasi": round(v, 4), "bahan_aktif": " ".join(k for k, v2 in aktif_per_ambang[a].items() if v2), "dipilih": a == ambang} for a, v in skor.items()])
    con.close()
    return {"saran": saran, "uji": uji, "ambang": ambang, "skor_ambang": skor, "aktif": aktif, "model": hasil_model}


if __name__ == "__main__":
    r = jalankan()
    print("Ambang dipilih:", r["ambang"], {k: round(v, 4) for k, v in r["skor_ambang"].items()})
    for u in r["uji"]:
        print(f"{u['bahan']:<22}{u['periode']:<9} hemat {u['hemat_persen']:+.2%}  A/B/C={u['keputusan_A']}/{u['keputusan_B']}/{u['keputusan_C']}")
    for s in r["saran"]:
        print(s["bahan"], s["keputusan"], s["sinyal_regresi_2mg"], s["alasan"])
