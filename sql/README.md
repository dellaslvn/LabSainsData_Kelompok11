# Query dan Tafsirannya

Semua query dijalankan dengan `python etl/jalankan_query.py` terhadap `hargapekan.duckdb`; hasilnya di `sql/hasil/`. Angka di bawah dari data s.d. 4 Desember 2026. Dasbor menjalankan berkas SQL yang sama, jadi angkanya sama.

## Deskriptif (apa yang terjadi)
| Query | Hasil | Tafsiran |
|---|---|---|
| [D1](deskriptif/D1-harga-bulanan.sql) harga rata-rata bulanan | [D1.csv](hasil/D1-harga-bulanan.csv), 180 baris (5 bahan × 36 bulan) | Bahan dasar grafik; dipakai juga untuk mengecek hasil D2 per tahun. |
| [D2](deskriptif/D2-ringkasan-per-bahan.sql) ringkasan per bahan | [D2.csv](hasil/D2-ringkasan-per-bahan.csv) | Cabai merah keriting paling tidak stabil (koefisien variasi harga mingguan 30,6%), disusul bawang merah (22,6%). Telur paling stabil (6,2%). Minyak goreng curah naik tiap tahun: Rp17.501 (2024) → Rp19.140 (2025) → Rp21.088 (2026). |
| [D3](deskriptif/D3-perubahan-mingguan.sql) perubahan mingguan | [D3.csv](hasil/D3-perubahan-mingguan.csv) | Harga cabai berubah rata-rata ±10,6% per minggu dan naik ≥ 5% pada 33,1% minggu. Minyak goreng hanya ±0,6%. Keputusan menimbun hanya relevan untuk bahan yang benar-benar bergerak. |
| [D4](deskriptif/D4-sepuluh-lonjakan-terbesar.sql) sepuluh lonjakan terbesar | [D4.csv](hasil/D4-sepuluh-lonjakan-terbesar.csv) | Tujuh dari sepuluh lonjakan adalah cabai (terbesar +45,8% pada minggu 29 Apr 2024). Beberapa jatuh dekat hari besar (Des 2024, Mar 2025), memicu dugaan G1. |
| [D5](deskriptif/D5-posisi-harga-terkini.sql) posisi harga terkini | [D5.csv](hasil/D5-posisi-harga-terkini.csv) | Minggu 30 Nov 2026: cabai Rp57.000/kg, 36,8% di atas rata-rata 52 minggu; bawang merah Rp31.050, 15,3% di bawahnya. |

## Diagnostik (mengapa)
Setiap query membandingkan dua kelompok minggu. Perbedaan belum tentu sebab.

| Query | Hasil | Tafsiran dan penjelasan lain |
|---|---|---|
| [G1](diagnostik/G1-menjelang-hari-besar.sql) menjelang hari besar vs minggu biasa | [G1.csv](hasil/G1-menjelang-hari-besar.csv) | Cabai rata-rata naik **+7,1% per minggu** pada minggu menjelang hari besar (32 minggu) dibanding **−0,8%** pada minggu biasa (119 minggu); separuh minggu menjelang hari besar naik ≥ 5%. Telur +0,6% vs −0,1%. Bawang dan minyak hampir tidak berbeda. Penjelasan lain: hari besar Desember–Januari bertepatan dengan musim hujan. |
| [G2](diagnostik/G2-curah-hujan.sql) 14 hari basah vs kering | [G2.csv](hasil/G2-curah-hujan.csv) | Pada sepertiga minggu terbasah (82,7–210,7 mm dalam 14 hari) cabai rata-rata naik +2,5% per minggu, dibanding +0,1% pada sepertiga terkering. Bawang merah +0,4% vs −1,2%. Penjelasan lain: tumpang-tindih dengan G1 (Natal dan Imlek jatuh di musim hujan). |
| [G3](diagnostik/G3-pola-bulanan.sql) pola bulanan | [G3.csv](hasil/G3-pola-bulanan.csv) | Cabai termahal Februari (indeks 1,39) dan termurah Agustus (0,74); bawang merah dan putih termahal April (sekitar Idulfitri 2024 dan 2025) dan termurah September. Hanya dua tahun data; pola cabai 2024 (Feb 1,75) jauh lebih kuat daripada 2025 (Feb 1,02), jadi belum tentu berulang. |

Hasil G1 dan G2 dipakai sebagai fitur model (`menjelang_hari_besar`, `hujan_14h`).
