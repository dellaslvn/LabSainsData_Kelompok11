# Jadwal Melaut dan Rencana Solar

Dibuat otomatis oleh `preskriptif/jadwal.py` pada 2026-12-21 07:54 WIB.

## Keputusan
Setiap Senin pagi, nelayan perahu kecil di pesisir Kota Semarang memutuskan **hari apa saja melaut minggu ini** dan
**berapa hari solar yang disiapkan**.

## Jadwal minggu ini (prakiraan harian Open-Meteo, ambang BMKG perahu nelayan)
| Hari | Gelombang maks (m) | Angin maks (knot) | Status | Saran |
|---|---|---|---|---|
| Senin 2026-12-21 | 0.42 | 4.4 | Laik | Melaut |
| Selasa 2026-12-22 | 0.66 | 4.6 | Laik | Melaut |
| Rabu 2026-12-23 | 0.62 | 4.9 | Laik | Melaut |
| Kamis 2026-12-24 | 0.32 | 6.0 | Laik | Melaut |
| Jumat 2026-12-25 | 0.32 | 7.2 | Laik | Melaut |
| Sabtu 2026-12-26 | 0.28 | 4.5 | Laik | Melaut |
| Minggu 2026-12-27 | 0.22 | 5.2 | Laik | Melaut |

Ringkasan: **7 hari laik**, 0 hari waspada, 0 hari bahaya.
Rencana solar: siapkan untuk **7 hari trip**. Kebutuhan = 7 x liter per trip perahu Anda;
dengan solar subsidi Rp6.800 per liter.

## Uji aturan pada 52 minggu uji (bila prakiraan harian belum tersedia)
Satuan: hari trip. Kalikan dengan liter per trip dan Rp6.800/liter untuk rupiah.

| Aturan | Kelebihan | Kekurangan | Rata-rata selisih per minggu |
|---|---|---|---|
| A. Isi untuk 7 hari | 13 | 0 | 0.25 |
| B. Persistensi (hari laik dua minggu lalu) | 10 | 10 | 0.38 |
| C. Model (persistensi) | 10 | 10 | 0.38 |

Metode model yang dipakai: **persistensi** (persistensi tetap dipakai: MAE 4 minggu terakhir 0.00 (terbaik)).

## Batasan
- Rencana tidak menggantikan peringatan dini resmi BMKG. Bila BMKG mengeluarkan peringatan untuk perairan utara
  Jawa Tengah, peringatan BMKG yang diikuti.
- Hari "Waspada" diberi saran bersyarat karena hanya satu dari dua ambang yang terlewati.
- Liter per trip berbeda tiap perahu; sistem tidak mengarang angka ini. Isi di dasbor.
