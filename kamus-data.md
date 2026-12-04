# Kamus Data

Database: `melautpekan.duckdb` (dibangun ulang oleh `etl/muat.py`, tidak di-commit). Skema lengkap: [skema/skema.sql](skema/skema.sql), diagram: [skema/erd.md](skema/erd.md).

## Berkas sumber (`data/sumber/`)
| Berkas | Kolom | Satuan | Asal |
|---|---|---|---|
| `laut_semarang.csv` | tanggal, gelombang_maks_m, gelombang_angin_maks_m, alun_maks_m, periode_gelombang_maks_s, arah_gelombang_derajat | m, m, m, detik, derajat | Open-Meteo Marine, ERA5-Ocean (`wave_height_max` dst.) |
| `cuaca_laut_semarang.csv` | tanggal, angin_maks_kn, hembusan_maks_kn, arah_angin_derajat, hujan_mm | knot, knot, derajat (asal angin), mm | Open-Meteo Historical Weather, ERA5 |
| `prakiraan_semarang.csv` | gabungan kolom di atas + dibuat_pada | sama | Open-Meteo Marine dan Forecast, 7 hari lalu s.d. 7 hari ke depan |
| `data/arsip/arsip_prakiraan.csv` | sama dengan prakiraan | sama | Arsip mingguan prakiraan |

## Tabel bersih
| Tabel | Kunci | Isi |
|---|---|---|
| `ambang` | jenis_kapal | Ambang BMKG: perahu nelayan angin 15 knot, gelombang 1,25 m |
| `musim` | bulan | Nama musim angin per bulan |
| `kalender` | tanggal | tahun, bulan, minggu_mulai (Senin), hari_ke (1 = Senin) |
| `laut_harian` | tanggal | Gelombang harian bersih |
| `cuaca_harian` | tanggal | Angin dan hujan harian bersih |
| `kondisi_harian` | tanggal | gelombang_maks_m, angin_maks_kn, hujan_mm, arah_angin_derajat, angin_lewat, gelombang_lewat, status |
| `prakiraan_harian` | tanggal | Prakiraan dengan status yang dihitung dengan ambang yang sama |

## Definisi status
| Status | Syarat | Saran |
|---|---|---|
| Laik | angin_maks_kn ≤ 15 dan gelombang_maks_m ≤ 1,25 | Melaut |
| Waspada | salah satu melewati ambang | Hanya bila perlu: dekat pantai, berombongan, pantau peringatan BMKG |
| Bahaya | keduanya melewati ambang | Jangan melaut |

"Hari laik per minggu" = jumlah hari berstatus Laik pada Senin–Minggu, hanya untuk minggu dengan 7 hari data.
