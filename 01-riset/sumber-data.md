# Inventaris Sumber Data

Semua tautan dibuka dan dicek langsung oleh kelompok pada 4 Desember 2026. Tidak ada data pribadi pada sumber yang dipakai.

| No | Sumber | Penerbit | Cara mengambil | Lisensi atau izin | Frekuensi | Baris yang diambil | Data pribadi |
|---|---|---|---|---|---|---|---|
| 1 | [PIHPS Nasional](https://www.bi.go.id/hargapangan) – harga pasar tradisional Kota Semarang (Jawa Tengah), 21 komoditas | Bank Indonesia | `etl/ambil.py` memanggil endpoint JSON halaman Tabel Harga (`/WebSite/TabelHarga/GetGridDataDaerah`, provinsi 14, kab/kota 35, jenis pasar 1, laporan harian), satu permintaan per bulan dengan jeda 2 detik | Data publik; sumber dicantumkan di dasbor dan laporan; tidak berafiliasi dengan BI | Harian (hari kerja) | 16.065 nilai (765 tanggal × 21 komoditas), 1 Jan 2024–4 Des 2026 | Tidak ada |
| 2 | [Open-Meteo Historical Weather API](https://open-meteo.com/en/docs/historical-weather-api) – curah hujan dan suhu harian titik Kota Semarang (-6,9932; 110,4203) | Open-Meteo, data reanalisis ERA5 (Copernicus/ECMWF) | `etl/ambil.py`, satu permintaan | CC BY 4.0, wajib atribusi | Harian, jeda ±5 hari | 1.063 hari | Tidak ada |
| 3 | SKB 3 Menteri tentang Hari Libur Nasional dan Cuti Bersama 2024 (855/2023; 3/2023; 4/2023), 2025 (1017/2024; 2/2024; 2/2024, diubah 933/2025; 1/2025; 3/2025), 2026 (1497/2025; 2/2025; 5/2025) | Kemenag, Kemnaker, KemenPANRB | Disalin manual ke `data/sumber/kalender_libur.csv`; tiap baris memuat URL sumbernya (setkab.go.id, kemenkopmk.go.id, dan detik.com yang mengutip lampiran SKB) | Dokumen publik | Tahunan | 80 tanggal | Tidak ada |
| 4 | Panduan penyimpanan pangan [NMSU Extension Guide E-118](https://pubs.nmsu.edu/_e/E118/) yang mengacu ke USDA FoodKeeper | New Mexico State University | Disalin manual ke kolom `daya_simpan_hari` di `data/sumber/komoditas.csv` | Publik | Tetap | 5 nilai | Tidak ada |

## Volume sumber utama
Sumber utama (no. 1) memenuhi syarat Tugas Kecil 1: lebih dari 500 baris (16.065) dan lebih dari 24 periode (152 minggu, 35 bulan).

## Sumber yang diperiksa tetapi tidak dipakai
| Sumber | Alasan |
|---|---|
| Panel Harga Pangan Badan Pangan Nasional | Halaman bisa dibuka, tetapi server datanya tidak menjawab dari server GitHub Actions menurut catatan proyek lain yang mencobanya; PIHPS sudah mencukupi |
| API BMKG prakiraan cuaca | Hanya prakiraan 3 hari, tidak ada riwayat untuk analisis diagnostik |
| Dataset harga di Google Drive (paket R `ifpd`) | Salinan pihak ketiga; lebih baik mengambil langsung dari sumber resmi |
