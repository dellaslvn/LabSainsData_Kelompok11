# AGENTS.md

Berkas instruksi untuk asisten AI yang bekerja di repo ini.

## Tujuan
Sistem database **HargaPekan** membantu pemilik usaha makanan kecil di sekitar kampus Undip Tembalang, Kota Semarang, memutuskan setiap Senin pagi berapa banyak bahan baku yang dibeli minggu ini (stok lebih banyak, beli seperlunya, atau tunda) untuk lima bahan: cabai merah keriting, bawang merah, bawang putih, telur ayam ras, dan minyak goreng curah.

## Aturan
- Jangan menulis kunci, token, atau sandi ke berkas apa pun. Simpan di `.env` (sudah ada di `.gitignore`) atau di *secret* GitHub Actions.
- Data utama adalah data publik: PIHPS Nasional Bank Indonesia (harga), Open-Meteo/ERA5 (cuaca), dan SKB 3 Menteri (libur). Cantumkan sumbernya setiap kali dipakai.
- Jangan mengarang angka. Setiap angka di laporan, memo, dan dasbor harus berasal dari query atau skrip di repo dan bisa dihitung ulang.
- Data pribadi tidak masuk repo. Data mitra (bila nanti ada) tidak ditempel ke layanan AI yang melatih model.
- Jangan mengubah isi `data/mentah/`. Pembersihan dilakukan di `etl/bersihkan.sql`, bukan dengan mengedit CSV.
- Data uji tidak boleh dipakai untuk melatih model. Batas latih/uji tertulis di `model/hasil-evaluasi.md`.
- Tag release (`tugas-1`, `tugas-2`, `tugas-3`, `tb-m1`–`tb-m3`, `final`) tidak dipindah dan tidak ada *force push*.

## Struktur
- `00-admin/` anggota dan bukti
- `01-riset/` keputusan, pertanyaan, sumber data, riset kreatif
- `data/sumber/` CSV siap muat; `data/sampel/` potongan kecil; `data/mentah/` asli (tidak di-commit)
- `skema/` ERD dan `skema.sql`; `etl/` skrip ambil, muat, bersihkan, perbarui
- `sql/` query mutu, deskriptif (D1–D5), diagnostik (G1–G3), dan hasilnya di `sql/hasil/`
- `model/`, `preskriptif/`, `dasbor/`, `log/`, `laporan/`

## Log AI
Setiap pekerjaan penting dicatat di `LOG-AI.md`: tanggal, anggota, perintah, hasil, dan apa yang dicek manusia.
