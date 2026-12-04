"""Alur pembaruan lengkap MelautPekan. Dijalankan GitHub Actions (.github/workflows/perbarui.yml) setiap
Senin 05.00 WIB, atau manual:  python etl/perbarui.py   (--tanpa-ambil untuk memakai CSV yang ada)

1. Ambil data laut, cuaca, dan prakiraan dari Open-Meteo (etl/ambil.py)
2. Bangun ulang database dari nol dan cek mutu (etl/muat.py); berhenti dengan PERINGATAN bila batas dilanggar
3. Jalankan 5 query deskriptif dan 3 diagnostik (etl/jalankan_query.py)
4. Latih dan evaluasi ulang model (model/latih.py)
5. Susun jadwal melaut dan uji aturan (preskriptif/jadwal.py)
6. Ekspor data dasbor (dasbor/data/dasbor.json), arsipkan prakiraan, tulis laporan mutu
7. Buat memo, laporan, dan slide PDF (laporan/buat_pdf.py)
8. Tambah satu baris di log/pembaruan.md
"""
from __future__ import annotations

import csv
import json
import sys
import traceback
from datetime import datetime, timedelta, timezone
from pathlib import Path

AKAR = Path(__file__).resolve().parent.parent
sys.path[:0] = [str(AKAR / d) for d in ("etl", "model", "preskriptif", "laporan")]
WIB = timezone(timedelta(hours=7))

BATAS = {"ganda": 0, "tidak_sah": 0, "bukan_angka": 0, "di_luar_rentang": 0, "persen_kosong_maks": 0.02,
         "hari_hilang_maks": 7}

LOG = AKAR / "log" / "pembaruan.md"
KEPALA_LOG = """# Log Pembaruan Data

Setiap baris ditulis otomatis oleh `etl/perbarui.py` (GitHub Actions, Senin 05.00 WIB) atau saat dijalankan manual.
Batas mutu: tanggal ganda 0, tanggal tidak sah 0, nilai bukan angka 0, nilai di luar rentang wajar 0,
nilai gelombang/angin kosong paling banyak 2%, hari hilang paling banyak 7.

| waktu (WIB) | hari kondisi | data s.d. | ganda | kosong | MAE minggu terakhir (regresi / persistensi / klimatologi) | metode dipakai | jadwal minggu ini (laik/waspada/bahaya) | status |
|---|---|---|---|---|---|---|---|---|
"""


def tulis_log(baris: str):
    LOG.parent.mkdir(exist_ok=True)
    if not LOG.exists():
        LOG.write_text(KEPALA_LOG, encoding="utf-8")
    with LOG.open("a", encoding="utf-8") as f:
        f.write(baris + "\n")


def baca_csv(path: Path) -> list[dict]:
    return list(csv.DictReader(path.open(encoding="utf-8"))) if path.exists() else []


def angka(r: dict) -> dict:
    keluar = {}
    for k, v in r.items():
        try:
            keluar[k] = int(v) if v.lstrip("-").isdigit() else float(v)
        except (ValueError, AttributeError):
            keluar[k] = v
    return keluar


def periksa_mutu(m: dict) -> list[str]:
    p = []
    if m["Tanggal laut ganda"] + m["Tanggal cuaca ganda"] > BATAS["ganda"]:
        p.append("tanggal ganda")
    if m["Tanggal tidak sah"] > BATAS["tidak_sah"]:
        p.append("tanggal tidak sah")
    if m["Nilai bukan angka"] > BATAS["bukan_angka"]:
        p.append("nilai bukan angka")
    if m["Nilai di luar rentang wajar"] > BATAS["di_luar_rentang"]:
        p.append("nilai di luar rentang wajar")
    kosong = (m["Gelombang kosong"] + m["Angin kosong"]) / max(1, m["Baris laut (staging)"] + m["Baris cuaca (staging)"])
    if kosong > BATAS["persen_kosong_maks"]:
        p.append(f"nilai kosong {kosong:.1%}")
    if m["Hari hilang di rentang laut"] > BATAS["hari_hilang_maks"]:
        p.append(f"{m['Hari hilang di rentang laut']} hari hilang")
    return p


def arsipkan_prakiraan():
    """Prakiraan disimpan setiap minggu agar ketepatannya bisa dinilai kemudian terhadap reanalisis."""
    sumber = baca_csv(AKAR / "data" / "sumber" / "prakiraan_semarang.csv")
    f = AKAR / "data" / "arsip" / "arsip_prakiraan.csv"
    f.parent.mkdir(parents=True, exist_ok=True)
    lama = baca_csv(f)
    kunci = {(r["tanggal"], r["dibuat_pada"]) for r in lama}
    baru = [r for r in sumber if (r["tanggal"], r["dibuat_pada"]) not in kunci]
    if sumber:
        with f.open("w", newline="", encoding="utf-8") as fh:
            w = csv.DictWriter(fh, fieldnames=list(sumber[0].keys()))
            w.writeheader()
            w.writerows(lama + baru)


def ekspor_dasbor(info: dict, model: dict, pres: dict) -> dict:
    import duckdb
    con = duckdb.connect(str(AKAR / "melautpekan.duckdb"), read_only=True)
    harian = con.execute("""SELECT strftime(tanggal, '%Y-%m-%d'), ROUND(gelombang_maks_m, 2), ROUND(angin_maks_kn, 1),
                                   ROUND(hujan_mm, 1), status FROM kondisi_harian ORDER BY tanggal""").fetchall()
    prak = con.execute("""SELECT strftime(tanggal, '%Y-%m-%d'), ROUND(gelombang_maks_m, 2), ROUND(angin_maks_kn, 1),
                                 ROUND(hembusan_maks_kn, 1), ROUND(hujan_mm, 1), status, strftime(dibuat_pada, '%Y-%m-%d %H:%M')
                          FROM prakiraan_harian ORDER BY tanggal""").fetchall()
    con.close()
    hasil = AKAR / "sql" / "hasil"
    q = {p.stem: [angka(r) for r in baca_csv(p)] for p in sorted(hasil.glob("[DG]*.csv"))}
    data = {
        "meta": {"diperbarui": datetime.now(WIB).strftime("%Y-%m-%d %H:%M"), "data_awal": info["awal"],
                 "data_sampai": info["akhir"], "hari_kondisi": info["sesudah"]["kondisi_harian"],
                 "lokasi": "Laut Jawa di depan Tambak Lorok, Kota Semarang (-6,90; 110,42)",
                 "ambang": {"angin_kn": 15, "gelombang_m": 1.25, "sumber": "BMKG, risiko pelayaran perahu nelayan"},
                 "harga_solar": 6800},
        "harian": [list(r) for r in harian],
        "prakiraan_harian": [list(r) for r in prak],
        "query": q,
        "mutu": [angka(r) for r in baca_csv(hasil / "mutu.csv")],
        "evaluasi": [angka(r) for r in baca_csv(AKAR / "model" / "evaluasi.csv")],
        "evaluasi_rinci": [angka(r) for r in baca_csv(AKAR / "model" / "evaluasi-rinci.csv")],
        "evaluasi_ulang": [angka(r) for r in baca_csv(AKAR / "model" / "evaluasi-ulang.csv")],
        "prakiraan_model": model["prakiraan"],
        "metode_terpilih": model["terpilih"],
        "metode_dipakai": pres["metode"], "alasan_metode": pres["alasan"],
        "jadwal": [angka(r) for r in pres["jadwal"]],
        "uji_aturan": [angka(r) for r in pres["uji"]],
    }
    out = AKAR / "dasbor" / "data"
    out.mkdir(parents=True, exist_ok=True)
    (out / "dasbor.json").write_text(json.dumps(data, ensure_ascii=False, separators=(",", ":"), default=str), encoding="utf-8")
    return data


def tulis_laporan_mutu(info: dict):
    m = info["mutu"]
    baris = "\n".join(f"| {i + 1} | {k} | {v:,} |".replace(",", ".") for i, (k, v) in enumerate(m.items()))
    s, b = info["sebelum"], info["sesudah"]
    teks = f"""# Laporan Mutu Data

Dibuat otomatis oleh `etl/perbarui.py` pada {datetime.now(WIB).strftime('%Y-%m-%d %H:%M')} WIB dari `sql/mutu.sql`
(hasil lengkap: `sql/hasil/mutu.csv`). Rentang data kondisi harian: {info['awal']} s.d. {info['akhir']}.

## Pemeriksaan pada staging
| No | Pemeriksaan | Jumlah |
|---|---|---|
{baris}

## Sebelum dan sesudah dibersihkan
| Tabel | Baris |
|---|---|
| stg_laut | {s['stg_laut']} |
| stg_cuaca | {s['stg_cuaca']} |
| stg_prakiraan | {s['stg_prakiraan']} |
| laut_harian | {b['laut_harian']} |
| cuaca_harian | {b['cuaca_harian']} |
| kondisi_harian | {b['kondisi_harian']} |
| prakiraan_harian | {b['prakiraan_harian']} |

## Aturan pembersihan (`etl/bersihkan.sql`)
1. Teks diubah ke angka dengan `TRY_CAST`; nilai yang gagal menjadi kosong dan barisnya dibuang bila nilai utama
   (gelombang atau angin) kosong.
2. Tanggal ganda diambil satu.
3. Nilai di luar rentang wajar dibuang: gelombang di luar 0-15 m, angin di luar 0-150 knot, hujan negatif.
4. Tabel `kondisi_harian` hanya memuat tanggal yang punya data laut dan cuaca sekaligus.
5. CSV di `data/sumber/` tidak pernah diedit; semua perubahan terjadi di database.

## Batas yang menghentikan pembaruan (`etl/perbarui.py`)
Tanggal ganda 0, tanggal tidak sah 0, nilai bukan angka 0, nilai di luar rentang 0, nilai kosong paling banyak 2%,
hari hilang paling banyak 7. Bila dilanggar, dasbor tidak diperbarui dan `log/pembaruan.md` mencatat PERINGATAN.
"""
    (AKAR / "laporan-mutu-data.md").write_text(teks, encoding="utf-8")


def main(ambil_data: bool = True) -> int:
    waktu = datetime.now(WIB).strftime("%Y-%m-%d %H:%M")
    try:
        import ambil
        import jalankan_query
        import jadwal
        import latih
        import muat

        if ambil_data:
            ambil.jalankan()
        info = muat.bangun()
        pel = periksa_mutu(info["mutu"])
        kosong = info["mutu"]["Gelombang kosong"] + info["mutu"]["Angin kosong"]
        ganda = info["mutu"]["Tanggal laut ganda"] + info["mutu"]["Tanggal cuaca ganda"]
        tulis_laporan_mutu(info)
        if pel:
            tulis_log(f"| {waktu} | {info['sesudah']['kondisi_harian']} | {info['akhir']} | {ganda} | {kosong} | - | - | - "
                      f"| PERINGATAN: {', '.join(pel)}; dasbor tidak diperbarui |")
            return 1
        jalankan_query.jalankan()
        model = latih.jalankan()
        pres = jadwal.jalankan(model["terpilih"])
        arsipkan_prakiraan()
        data = ekspor_dasbor(info, model, pres)
        try:
            import buat_pdf
            buat_pdf.jalankan(data)
        except Exception:                      # PDF gagal tidak menghentikan pembaruan data
            traceback.print_exc()
        ul = model["evaluasi_ulang"]
        mae = " / ".join(f"{abs(float(ul[f'pred_{m}']) - ul['aktual_hari_laik']):.1f}"
                         for m in ("regresi", "persistensi", "klimatologi"))
        h = pres["hitung"]
        tulis_log(f"| {waktu} | {info['sesudah']['kondisi_harian']} | {info['akhir']} | {ganda} | {kosong} "
                  f"| {mae} (minggu {ul['minggu_target']}) | {pres['metode']} | {h['Laik']}/{h['Waspada']}/{h['Bahaya']} | OK |")
        print("Pembaruan selesai")
        return 0
    except Exception as e:
        traceback.print_exc()
        tulis_log(f"| {waktu} | - | - | - | - | - | - | - | GAGAL: {type(e).__name__}: {str(e)[:150]} |")
        return 2


if __name__ == "__main__":
    sys.exit(main(ambil_data="--tanpa-ambil" not in sys.argv))
