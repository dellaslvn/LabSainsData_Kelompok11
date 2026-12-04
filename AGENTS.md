# AGENTS.md

Berkas instruksi untuk asisten AI yang bekerja di repo ini.

## Tujuan
Sistem database **MelautPekan** membantu nelayan perahu kecil di pesisir Kota Semarang memutuskan setiap Senin pagi
hari apa saja melaut minggu ini (melaut, melaut terbatas, atau tidak melaut) dan berapa hari solar yang disiapkan,
dari data gelombang, angin, dan hujan Open-Meteo dengan ambang keselamatan BMKG untuk perahu nelayan.

## Aturan
- Jangan menulis kunci, token, atau sandi ke berkas apa pun. Simpan di `.env` (sudah ada di `.gitignore`) atau di *secret* GitHub Actions.
- Data utama adalah data publik: Open-Meteo Marine, Historical Weather, dan Forecast (CC BY 4.0), serta ambang BMKG. Cantumkan sumbernya setiap kali dipakai.
- Jangan mengarang angka. Setiap angka di laporan, memo, dan dasbor harus berasal dari query atau skrip di repo dan bisa dihitung ulang. Angka yang bergantung pada perahu (liter per trip) diisi pengguna, bukan ditebak.
- Ambang keselamatan hanya dari BMKG. Jangan melonggarkan ambang untuk membuat hasil tampak lebih baik.
- Data pribadi tidak masuk repo. Data pelanggan di alur langganan hanya disimpan di browser pengguna.
- Jangan mengubah isi `data/mentah/`. Pembersihan dilakukan di `etl/bersihkan.sql`, bukan dengan mengedit CSV.
- Data uji tidak boleh dipakai untuk melatih atau memilih model. Pembagian latih/validasi/uji tertulis di `model/hasil-evaluasi.md`.
- Tag release (`tugas-1`, `tugas-2`, `tugas-3`, `tb-m1`–`tb-m3`, `final`) tidak dipindah dan tidak ada *force push*.

## Struktur
- `00-admin/` anggota
- `01-riset/` keputusan, pertanyaan, sumber data, riset kreatif
- `data/sumber/` CSV siap muat; `data/arsip/` arsip prakiraan; `data/mentah/` JSON asli (tidak di-commit)
- `skema/` ERD dan `skema.sql`; `etl/` skrip ambil, muat, bersihkan, perbarui
- `sql/` query mutu, deskriptif (D1–D5), diagnostik (G1–G3), dan hasilnya di `sql/hasil/`
- `model/`, `preskriptif/`, `dasbor/`, `log/`, `laporan/`

## Log AI
Setiap pekerjaan penting dicatat di `LOG-AI.md`: tanggal, anggota, perintah, hasil, dan apa yang dicek manusia.
