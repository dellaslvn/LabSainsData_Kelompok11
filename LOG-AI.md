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

Tambahkan entri baru setiap AI dipakai lagi.
