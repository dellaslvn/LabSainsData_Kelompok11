# Jadwal Melaut dan Rencana Solar

Dibuat otomatis oleh `preskriptif/jadwal.py` pada 2026-12-04 15:22 WIB.

## Keputusan
Setiap Senin pagi, nelayan perahu kecil di pesisir Kota Semarang memutuskan **hari apa saja melaut minggu ini** dan
**berapa hari solar yang disiapkan**.

## Jadwal minggu ini (prakiraan harian Open-Meteo, ambang BMKG perahu nelayan)
| Hari | Gelombang maks (m) | Angin maks (knot) | Status | Saran |
|---|---|---|---|---|
| Senin 2026-11-30 | 0.24 | 10.7 | Laik | Melaut |
| Selasa 2026-12-01 | 0.12 | 5.9 | Laik | Melaut |
| Rabu 2026-12-02 | 0.2 | 6.4 | Laik | Melaut |
| Kamis 2026-12-03 | 0.14 | 6.2 | Laik | Melaut |
| Jumat 2026-12-04 | 0.18 | 7.8 | Laik | Melaut |
| Sabtu 2026-12-05 | 0.16 | 6.2 | Laik | Melaut |
| Minggu 2026-12-06 | 0.1 | 6.7 | Laik | Melaut |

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

Metode model yang dipakai: **persistensi** (metode terpilih dipakai (baru 1 catatan evaluasi ulang; minimal 4 untuk menilai)).

## Batasan
- Rencana tidak menggantikan peringatan dini resmi BMKG. Bila BMKG mengeluarkan peringatan untuk perairan utara
  Jawa Tengah, peringatan BMKG yang diikuti.
- Hari "Waspada" diberi saran bersyarat karena hanya satu dari dua ambang yang terlewati.
- Liter per trip berbeda tiap perahu; sistem tidak mengarang angka ini. Isi di dasbor.
