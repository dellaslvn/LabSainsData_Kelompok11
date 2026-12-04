# Laporan Mutu Data

Pemeriksaan dijalankan oleh `sql/mutu.sql` pada tabel staging sebelum dibersihkan (hasil: [sql/hasil/mutu.csv](sql/hasil/mutu.csv)). Pembersihan dilakukan oleh `etl/bersihkan.sql`, tanpa mengedit CSV sumber. Angka di bawah dari pembangunan ulang 4 Desember 2026 (data s.d. 4 Desember 2026).

## Jumlah baris
| Tabel | Sebelum dibersihkan | Sesudah dibersihkan |
|---|---|---|
| Harga (stg_harga → harga_harian) | 16.065 | 15.561 |
| Cuaca (stg_cuaca → cuaca_harian) | 1.063 | 1.063 |
| Libur (stg_libur → kalender) | 80 tanggal libur | 1.127 tanggal kalender, 80 di antaranya libur |
| Komoditas | 21 | 21 |

Selisih harga 16.065 − 15.561 = 504 baris, seluruhnya nilai kosong "-".

## Temuan dan penanganan
| Masalah | Temuan | Penanganan |
|---|---|---|
| Baris ganda | 0 kombinasi tanggal + komoditas ganda | Tetap dijaga: `QUALIFY ROW_NUMBER()` mengambil ekspor terbaru bila pembaruan berikutnya menimpa tanggal yang sama |
| Nilai kosong | 504 harga berisi "-"; 24 tanggal yang seluruh komoditasnya kosong (sebagian besar libur, mis. 1 Jan 2024, 10–11 Apr 2024, 16 Jan 2026) | Dibuang; bukan harga nol. Rata-rata mingguan dihitung dari hari yang tercatat saja |
| Nilai janggal: bukan angka, nol/negatif, tanggal di luar rentang | 0, 0, 0 | Tidak ada tindakan |
| Nilai janggal: lonjakan harian > 30% pada lima bahan dipantau | 7 kejadian (mis. cabai merah keriting +39,9% pada 27 Des 2024 menjelang Natal) | **Dibiarkan**: lonjakan wajar untuk cabai dan tercermin di sumber resmi; justru dianalisis di D4 dan G1 |
| Ejaan berbeda | 1 nama berspasi berlebih (`"Cabai Merah Keriting "`) pada 765 baris | Disatukan dengan `TRIM()` lalu dipetakan ke `kode_komoditas` CMK. Setelah TRIM, 0 nama tak dikenal |
| Format angka | Harga ditulis dengan pemisah ribuan koma ("62,500") | Koma dibuang lalu diubah ke INTEGER |
| Kelengkapan | 6 hari kerja (Senin–Jumat, bukan libur SKB) tanpa data; 47 tanggal libur/cuti bersama tetap memiliki harga | Dibiarkan dan dicatat; libur tidak menutup semua pasar |
| Cuaca kosong | 0 hari | — |

## Pengecekan manual satu angka
Harga rata-rata cabai merah keriting minggu 30 Nov 2026 di D5 = Rp57.000. Dicek dari CSV sumber: 52.000 (30/11), 53.250 (1/12), 57.250 (2/12), 60.000 (3/12), 62.500 (4/12); jumlah 285.000 ÷ 5 = 57.000. Cocok.

## Batas mutu untuk pembaruan otomatis
`etl/perbarui.py` berhenti dan menulis PERINGATAN di `log/pembaruan.md` bila: baris ganda > 0, nama komoditas tak dikenal > 0, harga bukan angka > 0, atau nilai kosong > 5%.
