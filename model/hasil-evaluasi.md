# Hasil Evaluasi Model

Dibuat otomatis oleh `model/latih.py` pada 2026-12-04 15:01 WIB.

**Target**: jumlah hari laik melaut (0-7) untuk perahu nelayan dalam satu minggu Senin-Minggu, di perairan depan
Tambak Lorok, Kota Semarang. "Laik" berarti angin maksimum harian <= 15 knot dan gelombang maksimum harian <= 1,25 m
(ambang risiko BMKG untuk perahu nelayan).

**Waktu keputusan**: Senin pagi. Karena reanalisis tersedia dengan jeda sekitar 5 hari, data minggu lengkap terakhir
yang diketahui adalah dua minggu sebelum minggu target (lag 2). Semua metode hanya memakai informasi tersebut.

## Pembagian data (urut waktu, tidak acak)
| Bagian | Rentang minggu (Senin) | Jumlah minggu | Kegunaan |
|---|---|---|---|
| Latih | 2020-01-06 s.d. 2024-11-18 | 255 | Melatih regresi (203 minggu dengan fitur lengkap) |
| Validasi | 2024-11-25 s.d. 2025-11-17 | 52 | Memilih metode |
| Uji | 2025-11-24 s.d. 2026-11-16 | 52 | Hanya dilaporkan; tidak dipakai melatih atau memilih |

## Validasi (dasar pemilihan metode)
| Metode | MAE (hari) | RMSE (hari) | Tepat +-1 hari | Minggu |
|---|---|---|---|---|
| persistensi (terpilih) | 0.23 | 0.88 | 92.3% | 52 |
| klimatologi | 0.24 | 0.59 | 96.2% | 52 |
| regresi | 0.32 | 0.60 | 96.2% | 52 |

## Uji
| Metode | MAE (hari) | RMSE (hari) | Tepat +-1 hari | Minggu |
|---|---|---|---|---|
| persistensi (terpilih) | 0.39 | 1.14 | 88.5% | 52 |
| klimatologi | 0.31 | 0.81 | 92.3% | 52 |
| regresi | 0.39 | 0.83 | 94.2% | 52 |

Pada data uji, regresi tidak lebih tepat daripada pembanding terbaik (klimatologi): MAE 0.39 vs 0.31 hari. Metode yang dipakai sistem adalah **persistensi** (dipilih pada validasi, bukan pada uji).

## Koefisien regresi (dilatih dengan latih + validasi)
| Fitur | Koefisien |
|---|---|
| konstanta | +10.833 |
| lag2 | +0.003 |
| lag3 | +0.065 |
| rata-rata lag2-lag5 | -0.335 |
| klimatologi | -0.320 |
| sin minggu | -0.291 |
| cos minggu | -0.374 |

## Prakiraan minggu 2026-11-30
Metode persistensi: **7.0 hari laik** dari 7 hari.
Untuk jadwal harian minggu ini, sistem memakai prakiraan harian Open-Meteo (lihat `preskriptif/jadwal-melaut.md`).

## Evaluasi ulang mingguan
Setiap pembaruan, minggu lengkap terakhir diprediksi ulang hanya dengan data sebelum minggu tersebut dan dicatat di
`model/evaluasi-ulang.csv`. Bila MAE regresi pada 8 catatan terakhir lebih buruk daripada pembanding terbaik,
`preskriptif/jadwal.py` beralih ke pembanding tersebut.

## Keterbatasan
- Data gelombang ERA5-Ocean beresolusi sekitar 0,5 derajat; akurasi di wilayah pesisir terbatas.
- Ambang BMKG adalah imbauan umum; kondisi perahu, muatan, dan pengalaman nelayan tetap menentukan.
