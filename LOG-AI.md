# LOG-AI

Catatan penggunaan AI. Format: tanggal dan anggota, perintah, hasil, yang dicek manusia. Harness: lihat [HARNESS.md](HARNESS.md).

## 4 Des 2026, Della
Perintah: "Buatkan tugas sains data berbentuk dashboard, dengan pilihan sesuai usaha di laporan Week 1."
Hasil  : prototipe tiga produk di `products/` (Ulasin, HargaPekan, PorsiPas) dengan data contoh buatan tim dan simulasi; README; PR #1.
Dicek  : PR #1 di-merge ke main. Ditemukan bahwa data contoh bukan data asli; diminta mengganti dengan sumber kredibel.

## 4 Des 2026, Della
Perintah: "Buat tugas final sesuai semua ketentuan materi dosen (TK1, TK2, TK3, Tugas Besar). Berikan referensi data eksternal. Data eksternal harus dari sumber kredibel. Situs final harus bisa dipakai sampai transaksi selesai."
Hasil  :
- Fokus dipilih: pemantau harga bahan baku (HargaPekan), karena satu-satunya dengan data publik resmi yang cukup.
- `etl/ambil.py` mengambil PIHPS Bank Indonesia (Kota Semarang) dan Open-Meteo lewat GitHub Actions; 16.065 nilai harga diambil.
- Tanggal libur 2024–2026 dicari dan dicocokkan dengan SKB 3 Menteri (setkab.go.id untuk 2024; kemenkopmk.go.id untuk perubahan 2025; media yang mengutip lampiran SKB untuk 2025 dan 2026).
- Skema DuckDB, ETL, cek mutu, 5 query deskriptif, 3 diagnostik, model regresi vs baseline, preskriptif, pembaruan terjadwal, dasbor web dengan alur langganan, memo/laporan/slide PDF.
Dicek  :
- Rata-rata cabai minggu 30 Nov 2026 (Rp57.000) dihitung manual dari 5 harga harian di CSV sumber: cocok.
- MAE baseline bawang putih di uji (Rp152) dihitung ulang dari `model/evaluasi-ulang-rinci.csv`: cocok.
- Database dihapus lalu dibangun ulang dengan `python etl/muat.py`: jumlah baris sama (15.561 harga).
- Dasbor diuji di layar PC dan HP: angka D2–D5 dan G1–G3 sama dengan `sql/hasil/`; alur langganan selesai sampai kuitansi.
- AI awalnya mengusulkan alasan uji skill yang tidak pernah dijalankan; dikoreksi agar hanya menulis uji yang benar-benar dilakukan.
- AI menemukan aturan preskriptif tidak menghemat biaya; klaim di KENAPA-KAMI diubah sesuai hasil uji.
Perlu dicek anggota lain: tafsiran G1–G3, angka di memo terhadap dasbor, dan tanggal libur 2026 terhadap PDF SKB resmi.

## 4 Des 2026, Della
Perintah: "Ubah semua, jangan pakai ide HargaPekan; beri saran lain dulu." Lalu: "Ubah semua susunan dan isi GitHub menjadi dashboard untuk MelautPekan, rapi, mudah, dan enak dibaca."
Hasil  :
- AI mengusulkan beberapa ide pengganti; kelompok memilih MelautPekan (jadwal melaut nelayan perahu kecil di Kota Semarang).
- Seluruh isi HargaPekan dihapus dari cabang `melautpekan` (tetap ada di riwayat git, commit `7703a99`).
- Pipeline baru: `etl/ambil.py` (Open-Meteo Marine ERA5-Ocean, Historical Weather ERA5, Forecast), skema DuckDB, pembersihan, cek mutu, D1–D5, G1–G3, model hari laik mingguan (persistensi, klimatologi, regresi; dipilih pada validasi), jadwal melaut dan uji aturan solar, pembaruan Senin 05.00 WIB, dasbor enam menu dengan alur langganan, memo/laporan/slide PDF.
- Ambang keputusan dari BMKG (perahu nelayan: angin > 15 knot, gelombang > 1,25 m); harga solar subsidi Rp6.800/liter dicek pada berita 1 Des 2026.
- Data diambil lewat GitHub Actions karena sesi AI tidak dapat mengakses Open-Meteo langsung: 2.524 hari (1 Jan 2020 s.d. 28 Nov 2026).
Dicek  :
- Pipeline diuji dulu dengan data buatan di folder sementara (tidak di-commit), lalu dijalankan dengan data asli di Actions.
- AI menemukan galat pada G2 (presedensi operator `//` dan pembulatan CAST membuat arah "Barat Laut" muncul dua kali) dan memperbaikinya dengan `floor(...)`.
- AI menemukan 98% hari laik, sehingga model hampir tidak lebih baik dari "siapkan solar 7 hari" di luar musim Barat; klaim di KENAPA-KAMI diubah sesuai hasil uji.
- Riset kreatif menemukan aplikasi Laut Nusantara (KKP dan XL Axiata) yang sudah memberi status aman/waspada/bahaya; dicatat sebagai pesaing terdekat.
- Dasbor diuji dengan Playwright (1280 px dan 390 px), tanpa galat JavaScript; alur langganan selesai sampai kuitansi.
Perlu dicek anggota lain: cocokkan status beberapa hari musim Barat dengan pengalaman nelayan Tambak Lorok; tinjau harga paket langganan; isi `waNumber` dan tujuan pembayaran di `dasbor/config.js`.

Tambahkan entri baru setiap AI dipakai lagi.
