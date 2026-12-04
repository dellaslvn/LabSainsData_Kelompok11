# Keputusan dan Empat Pertanyaan Analitik

## Pemilihan fokus
Laporan Week 1 menyisakan tiga rencana usaha. Setelah sumber data diperiksa satu per satu (lihat [sumber-data.md](sumber-data.md)), kelompok memilih **pemantau harga bahan baku (rencana no. 4)** sebagai fokus utama sistem database, dengan nama layanan **HargaPekan**.

| Rencana usaha | Sumber data yang benar-benar bisa diambil | Volume | Keputusan |
|---|---|---|---|
| 4. Pemantau harga bahan baku | PIHPS Nasional Bank Indonesia, harga harian Kota Semarang, publik | 765 hari × 21 komoditas (Jan 2024–Des 2026) | **Dipilih**: memenuhi ≥ 500 baris dan ≥ 24 periode |
| 3. Dasbor analitik ulasan | PRDECT-ID (Mendeley Data, CC BY 4.0) | 5.400 ulasan, tanpa dimensi waktu per toko | Ditunda: tidak ada keputusan mingguan yang bisa diuji pada data publik |
| 2. Prakiraan porsi harian | Catatan warung mitra | 0 (belum ada mitra) | Ditunda: tidak ada data |

Prototipe ketiga rencana tetap ada di folder `products/` sebagai jejak tahap awal.

## Pengguna
Pemilik warung makan atau katering kecil di sekitar kampus Undip Tembalang, Kota Semarang, yang berbelanja bahan baku sendiri ke pasar tradisional.

## Keputusan (satu kalimat)
**Setiap Senin pagi, pemilik warung memutuskan berapa banyak cabai merah keriting, bawang merah, bawang putih, telur ayam ras, dan minyak goreng curah yang dibeli minggu ini: (A) beli lebih banyak sekarang, (B) beli seperlunya, atau (C) tunda sebagian ke akhir minggu.**

## Empat pertanyaan
Keempatnya memakai satuan yang sama: **harga rata-rata mingguan (Rp/kg) per bahan** di pasar tradisional Kota Semarang.

| Jenis | Pertanyaan | Dijawab oleh |
|---|---|---|
| Deskriptif | Berapa harga rata-rata mingguan tiap bahan sejak Januari 2024, seberapa sering berubah, dan apakah minggu ini lebih mahal dari biasanya? | `sql/deskriptif/D1`–`D5` |
| Diagnostik | Mengapa harga melonjak pada minggu tertentu: apakah karena menjelang hari besar, hujan lebat, atau bulan tertentu? | `sql/diagnostik/G1`–`G3` |
| Prediktif | Berapa harga rata-rata tiap bahan minggu ini dan minggu depan? | `model/latih.py` |
| Preskriptif | Berapa kg tiap bahan sebaiknya dibeli Senin ini, bila daya simpan bahan dan stok maksimal 3 minggu membatasi, agar biaya bahan tidak lebih mahal daripada belanja rutin? | `preskriptif/saran_belanja.py` |

Jawaban pertanyaan deskriptif dipakai sebagai harga dasar model; jawaban diagnostik (hari besar, hujan) menjadi fitur model; jawaban prediktif menjadi masukan aturan preskriptif.
