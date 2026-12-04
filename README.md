# Project Lab Sains Data: Kelompok 11

Repositori project kelompok mata kuliah Lab Sains Data. Project ini menyusun rencana usaha yang menjadikan sains data sebagai inti layanannya: nilai yang diterima pengguna berasal dari pengolahan data (ringkasan, prakiraan, atau rekomendasi), bukan sekadar aplikasi pencatatan.

Dosen pengampu: Nana Varian Januardi, S.E., MBA

## Dokumen Progres

Laporan progres ditulis dan diperbarui di Google Docs. Daftar tautan ada di [01-dokumentasi/readme.md](01-dokumentasi/readme.md).

- **[Laporan Progress Week 1 (Google Docs)](https://docs.google.com/document/d/1qD2KYvRHlX5UdEqt_ob4JIAh346sGb7m_THqDHAQZ9Q/edit?usp=sharing)**

## Anggota

- Della Selviana (12010223140018)
- Keyra Anantasya P (12010223140080)
- Augustinus Giovanni (12010223140023)

## Tahapan dan Progres

| No | Kegiatan | Status |
|---|---|---|
| 1 | Penyusunan 30 rencana usaha berbasis sains data | Selesai |
| 2 | Penilaian ulang lima kandidat terkuat | Selesai |
| 3 | Penetapan tiga rencana usaha yang dilanjutkan | Selesai |
| 4 | Penyusunan rumusan masalah dan tujuan proyek | Selesai |
| 5 | Penentuan keputusan dan alternatif keputusan bisnis | Selesai |
| 6 | Penyusunan rancangan empat jenis analitik | Selesai |
| 7 | Pemetaan kandidat sumber data | Selesai |
| 8 | Pembuatan versi uji coba tiga produk (website statis dengan empat jenis analitik) | Selesai (versi uji coba) |
| 9 | Pemeriksaan lisensi dan izin setiap sumber data | Belum |
| 10 | Pencarian mitra usaha makanan | Belum |
| 11 | Pengambilan sampel data dan penyusunan kamus data | Belum (templat tersedia di `data/`) |
| 12 | Pemilihan satu rencana usaha sebagai fokus utama | Belum |

## Ringkasan Week 1

Penyaringan mengikuti empat jenis analitik: deskriptif (apa yang terjadi), diagnostik (mengapa terjadi), prediktif (apa yang mungkin terjadi), dan preskriptif (apa yang sebaiknya dilakukan). Dari 30 rencana usaha, lima yang dinilai "kuat" dibandingkan kembali dengan lima kriteria Tugas Kecil 1 (skor 1–3):

| Rencana usaha | Keputusan berulang | Data boleh dipakai | Volume data | Risiko data pribadi rendah | Empat analitik | Jumlah |
|---|---|---|---|---|---|---|
| 3. Dasbor analitik ulasan marketplace | 3 | 3 | 3 | 2 | 3 | 14 |
| 4. Pemantau harga bahan baku | 3 | 2 | 3 | 3 | 3 | 14 |
| 2. Prakiraan porsi harian | 3 | 2 | 2 | 3 | 3 | 13 |
| 17. Sinkronisasi stok offline-online | 3 | 1 | 2 | 3 | 2 | 11 |
| 9. Segmentasi pelanggan UMKM fesyen | 2 | 1 | 2 | 1 | 3 | 9 |

Skor merupakan penilaian kelompok, bukan hasil pengukuran. Rencana nomor 9 dan 17 belum dipilih karena bergantung pada data internal toko yang belum dapat diakses, dan nomor 9 juga memuat data identitas pelanggan.

### Keputusan bisnis yang dibantu

| Rencana usaha | Keputusan | Alternatif keputusan |
|---|---|---|
| Dasbor analitik ulasan marketplace | Penjual menentukan aspek yang diperbaiki lebih dulu setiap minggu | A. Kualitas produk · B. Pengemasan dan pengiriman · C. Pelayanan pelanggan |
| Pemantau harga bahan baku | Pemilik usaha makanan menentukan pembelian bahan baku setiap awal minggu | A. Membeli lebih banyak sekarang · B. Membeli seperlunya · C. Menunda pembelian |
| Prakiraan porsi harian | Pemilik warung menentukan jumlah porsi per menu setiap sore untuk hari berikutnya | A. Menambah porsi · B. Mempertahankan porsi · C. Mengurangi porsi |

Batas awal yang masih perlu dievaluasi: pada dasbor ulasan, kategori yang mencakup setidaknya 30% keluhan menjadi perhatian utama; pada prakiraan porsi, target sisa makanan di bawah 10%.

## Tiga Produk Versi Uji Coba

Ketiga rencana usaha dibuat sebagai website statis (HTML, CSS, JavaScript tanpa framework) dengan tata letak berbeda untuk HP, tablet/iPad, dan PC. Setiap produk punya halaman landing untuk pemasaran dan aplikasi dengan lima menu yang mengikuti alur sains data: **Data → Deskriptif → Diagnostik → Prediktif → Preskriptif**. Semua perhitungan berjalan di browser pengguna.

Halaman utama: **https://dellaslvn.github.io/LabSainsData_Kelompok11/** (aktif setelah GitHub Pages dinyalakan: Settings → Pages → Deploy from a branch → `main` / root).

| Produk | Rencana usaha | Deskriptif | Diagnostik | Prediktif | Preskriptif | Website |
|---|---|---|---|---|---|---|
| Ulasin | Dasbor analitik ulasan (no. 3) | Sentimen, sebaran rating, kategori keluhan, tren mingguan | Tabulasi silang kategori × rating, kata dominan, keluhan mendesak | Naive Bayes untuk sentimen dan kategori, validasi silang 5 lipatan, matriks kebingungan | Skor prioritas (frekuensi, dampak ke rating, urgensi) → keputusan A/B/C | [Buka](https://dellaslvn.github.io/LabSainsData_Kelompok11/products/ulasin/) |
| HargaPekan | Pemantau harga bahan baku (no. 4) | Harga harian, rata-rata bergerak 7 dan 30 hari, perubahan mingguan | Indeks bulanan, kenaikan menjelang hari besar, musim hujan vs kemarau, volatilitas | Pemulusan eksponensial Holt vs model naif, uji mundur 8 minggu (MAPE) | Aturan beli berdasarkan perkiraan harga, pola hari besar, daya simpan, dan kebutuhan → A/B/C | [Buka](https://dellaslvn.github.io/LabSainsData_Kelompok11/products/hargapekan/) |
| PorsiPas | Prakiraan porsi harian (no. 2) | Porsi dibuat, terjual, sisa, modal terbuang, hari habis | Sisa per hari, libur kuliah, libur nasional, hujan | Regresi linear berganda per menu, uji pada 14 hari terakhir (MAE) vs cara sederhana | Model newsvendor dengan batas target sisa dan kapasitas dapur → A/B/C | [Buka](https://dellaslvn.github.io/LabSainsData_Kelompok11/products/porsipas/) |

Rincian teknis tiap produk ada di [products/README.md](products/README.md).

## Catatan Kejujuran Data

- Kelompok **belum** mengumpulkan data utama, belum memiliki mitra usaha, dan belum melakukan pemodelan dengan data asli.
- Tombol "data contoh" atau "data simulasi" di setiap aplikasi hanya untuk mencoba fitur:
  - Ulasin: 48 ulasan **ditulis sendiri oleh tim** (sebagian diberi label kategori oleh tim).
  - HargaPekan dan PorsiPas: angka **dibangkitkan program** dengan pola buatan.
- Data contoh dan simulasi tidak boleh dikutip sebagai hasil analisis. Aplikasi menampilkan peringatan selama data contoh dipakai.

## Sumber Data yang Direncanakan

| Rencana usaha | Sumber data | Lisensi atau izin | Status |
|---|---|---|---|
| Dasbor ulasan | Dataset PRDECT-ID (Mendeley Data), ulasan produk Tokopedia berbahasa Indonesia | CC BY 4.0 | Perlu dicek |
| Dasbor ulasan | Ulasan toko mitra melalui tangkapan layar bertanggal | Izin tertulis pemilik toko | Belum ada mitra |
| Harga bahan baku | PIHPS Nasional Bank Indonesia (bi.go.id/hargapangan) | Data publik; syarat pemakaian perlu dicek | Perlu dicek |
| Porsi harian | Catatan penjualan dan sisa harian warung mitra | Izin tertulis pemilik usaha | Belum ada mitra |
| Porsi harian | Hari libur nasional dan kalender akademik Undip | Dokumen publik | Perlu dicek |

Pengumpulan ulasan tidak dilakukan dengan scraping massal. Templat CSV dan kamus data ada di folder [`data/`](data/).

## Struktur Repositori

```
index.html          halaman utama yang menautkan ketiga produk
01-dokumentasi/     tautan laporan progres mingguan
data/               templat CSV dan kamus data untuk pengambilan sampel
products/
  _shared/          komponen bersama (base.css: tata letak HP/tablet/PC,
                    kit.js: CSV, statistik, grafik, validasi, pelacakan;
                    plans.js: kartu harga)
  ulasin/           dasbor analitik ulasan
  hargapekan/       pemantau harga bahan baku
  porsipas/         prakiraan porsi harian
LOG-AI.md           catatan penggunaan AI sesuai ketentuan tugas
```

## Menjalankan di Komputer Sendiri

Dari folder utama repo:

```bash
python3 -m http.server 8000
```

Lalu buka `http://localhost:8000/`.
