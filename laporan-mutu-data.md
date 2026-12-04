# Laporan Mutu Data

Dibuat otomatis oleh `etl/perbarui.py` pada 2026-12-04 15:22 WIB dari `sql/mutu.sql`
(hasil lengkap: `sql/hasil/mutu.csv`). Rentang data kondisi harian: 2020-01-01 s.d. 2026-11-28.

## Pemeriksaan pada staging
| No | Pemeriksaan | Jumlah |
|---|---|---|
| 1 | Baris laut (staging) | 2.524 |
| 2 | Baris cuaca (staging) | 2.524 |
| 3 | Tanggal laut ganda | 0 |
| 4 | Tanggal cuaca ganda | 0 |
| 5 | Tanggal tidak sah | 0 |
| 6 | Gelombang kosong | 0 |
| 7 | Angin kosong | 0 |
| 8 | Nilai bukan angka | 0 |
| 9 | Nilai di luar rentang wajar | 0 |
| 10 | Hari hilang di rentang laut | 0 |
| 11 | Tanggal laut tanpa pasangan cuaca | 0 |

## Sebelum dan sesudah dibersihkan
| Tabel | Baris |
|---|---|
| stg_laut | 2524 |
| stg_cuaca | 2524 |
| stg_prakiraan | 14 |
| laut_harian | 2524 |
| cuaca_harian | 2524 |
| kondisi_harian | 2524 |
| prakiraan_harian | 14 |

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
