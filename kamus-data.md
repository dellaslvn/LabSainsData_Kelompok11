# Kamus Data

Berkas sumber ada di `data/sumber/`; potongan kecil di `data/sampel/`. Kolom pribadi: tidak ada.

## harga_pihps_semarang.csv (sumber: PIHPS Nasional, BI)
| Kolom | Tipe | Arti | Contoh |
|---|---|---|---|
| tanggal | tanggal (YYYY-MM-DD) | hari pencatatan harga | 2026-12-04 |
| no_komoditas | teks | nomor urut komoditas di tabel PIHPS | 14 |
| nama_komoditas | teks | nama komoditas persis dari PIHPS (bisa berspasi berlebih) | `Cabai Merah Keriting ` |
| harga_teks | teks | harga rata-rata pasar tradisional Kota Semarang per kg, pemisah ribuan koma; `-` bila tidak tercatat | 62,500 |
| diambil_pada | teks | waktu pengambilan oleh `etl/ambil.py` (WIB) | 2026-12-04 12:43 |

## cuaca_semarang.csv (sumber: Open-Meteo, ERA5)
| Kolom | Tipe | Arti | Contoh |
|---|---|---|---|
| tanggal | tanggal | hari | 2026-11-28 |
| curah_hujan_mm | desimal | total curah hujan harian (mm) | 9.7 |
| suhu_maks_c | desimal | suhu maksimum 2 m (°C) | 32.8 |

## kalender_libur.csv (sumber: SKB 3 Menteri)
| Kolom | Tipe | Arti | Contoh |
|---|---|---|---|
| tanggal | tanggal | tanggal libur | 2026-12-25 |
| jenis | teks | `libur_nasional` atau `cuti_bersama` | libur_nasional |
| keterangan | teks | nama hari libur | Kelahiran Yesus Kristus (Hari Natal) |
| hari_besar | teks | penanda hari besar untuk analisis (idulfitri, iduladha, natal, imlek, tahun_baru) | natal |
| dasar_hukum | teks | nomor SKB | SKB 1497/2025; 2/2025; 5/2025 |
| sumber_url | teks | halaman tempat tanggal dicek | https://... |

## komoditas.csv (referensi buatan kelompok)
| Kolom | Tipe | Arti | Contoh |
|---|---|---|---|
| kode_komoditas | teks | kode singkat buatan kelompok, kunci utama | CMK |
| nama_pihps | teks | nama di PIHPS setelah TRIM, kunci untuk menyatukan ejaan | Cabai Merah Keriting |
| nama | teks | nama tampilan | Cabai merah keriting |
| kategori | teks | kategori PIHPS | Cabai Merah |
| satuan | teks | satuan harga | kg |
| dipantau | boolean | termasuk lima bahan yang dianalisis | true |
| daya_simpan_hari | bilangan | batas hari bahan layak disimpan (batasan preskriptif) | 7 |
| cara_simpan | teks | cara simpan yang diasumsikan | kulkas dalam kantong kertas |
| sumber_daya_simpan | teks | rujukan angka daya simpan | NMSU Extension Guide E-118 ... |

Tabel database hasil pembersihan dijelaskan di [skema/erd.md](skema/erd.md).
