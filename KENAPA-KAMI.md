# KENAPA-KAMI.md (final)

Pertanyaan: **mengapa warung perlu HargaPekan, padahal sudah ada situs harga pangan, spreadsheet, dan aplikasi kasir?**

## Alternatif yang sudah ada
Biaya dicek 4 Desember 2026.

| Alternatif | Biaya | Kelebihan | Kelemahan dan celah |
|---|---|---|---|
| Tetap manual: tanya pedagang, ingatan, buku catatan | Rp0 | Tidak perlu belajar alat baru | Tidak tahu apakah harga sekarang mahal dibanding biasanya; tidak ada perkiraan |
| Situs [PIHPS Nasional](https://www.bi.go.id/hargapangan) atau aplikasi "PIHPS Nasional - Harga Pangan" | Gratis | Harga harian resmi per kab/kota, grafik fluktuasi | Hanya deskriptif: tidak menjelaskan mengapa naik, tidak memperkirakan minggu depan, tidak memberi jumlah beli |
| Google Sheets buatan sendiri | Gratis | Fleksibel, pemilik terbiasa | Harga harus diisi manual; tidak ada model atau saran |
| Aplikasi kasir dan stok, mis. [majoo](https://majoo.id/harga) Starter | Rp249.000 per outlet per bulan (belum PPN) | Stok dan penjualan internal | Tidak membaca harga pasar; tidak memberi waktu belanja |

## Alasan HargaPekan dibuat (dengan bukti dari sistem)
- **Diagnostik yang tidak tersedia di PIHPS** (TK2): menjelang hari besar, harga cabai di Kota Semarang rata-rata naik **+7,1% per minggu**, dibanding **−0,8%** pada minggu biasa (`sql/hasil/G1-menjelang-hari-besar.csv`). Pemilik bisa menyiapkan anggaran lebih awal.
- **Perkiraan yang diuji jujur** (TK3): perkiraan dibandingkan dengan baseline pada data uji Jul–Nov 2026. Regresi lebih tepat untuk bawang merah (MAE Rp796 vs Rp850) dan telur (Rp510 vs Rp581); untuk bahan lain sistem memakai baseline (`model/hasil-evaluasi.md`).
- **Saran berupa angka dengan batasan nyata** (TK3): jumlah kg per bahan, perkiraan biaya, dan anggaran aman, dengan daya simpan bahan dan stok maksimal 3 minggu (`preskriptif/saran-belanja.md`).
- **Berjalan sendiri** (Tugas Besar): data PIHPS diperbarui otomatis tiap Senin, mutu dicek, model dievaluasi ulang, dan hasilnya tercatat di `log/pembaruan.md`.

## Perubahan dari versi sebelumnya
- **v1 (TK1)**: memilih rencana pemantau harga bahan baku karena hanya rencana ini yang punya data publik ≥ 500 baris dan ≥ 24 periode.
- **v2 (TK2)**: menambahkan bukti diagnostik G1 dan G2; biaya alternatif dicek ulang.
- **v3 (TK3)**: bukti dari model dan preskriptif. Ternyata aturan "stok bila harga diperkirakan naik" hanya mengubah biaya −0,31% s.d. 0,00% pada uji; klaim "menghemat lewat menimbun" **dibatalkan** dan nilai utama diganti menjadi perkiraan anggaran dan peringatan harga.
- **Final (Tugas Besar)**: sistem diperbarui terjadwal, evaluasi ulang mingguan dengan aturan beralih ke baseline, memo keputusan, dan alur langganan di dasbor.

## Kapan alternatif lebih baik
- Pemilik hanya butuh **harga hari ini** → PIHPS gratis sudah cukup.
- Pemilik belanja ke **pemasok tetap dengan harga kontrak** → harga pasar tradisional tidak relevan.
- Masalah utamanya **pencatatan stok dan penjualan** → aplikasi kasir lebih tepat.
- Warung yang hanya memakai **bawang putih dan minyak goreng** → harga keduanya hampir tidak bergerak (±1,6% dan ±0,6% per minggu); tidak perlu sistem.
