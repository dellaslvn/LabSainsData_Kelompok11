# SKILL-TERPASANG

Kandidat dicari di repo resmi [anthropics/skills](https://github.com/anthropics/skills) (commit `6e83444`, 1 Des 2026). Pemeriksaan: SKILL.md dan skrip dibaca, dicari perintah yang mengirim data ke alamat luar, membaca kunci/token, atau menghapus berkas.

| Skill | Sumber dan commit | Lisensi | Periksa keamanan | Hasil uji | Keputusan |
|---|---|---|---|---|---|
| pdf | anthropics/skills `skills/pdf`, 6e83444 | Apache-2.0 (LICENSE.txt di folder) | Tidak ada akses internet; skrip hanya mengolah berkas lokal | Memo, laporan, dan slide MelautPekan dibuat dengan reportlab (`laporan/buat_pdf.py`). Dengan skill: hasil diperiksa dengan pdfplumber (memo 1 halaman, slide 10 halaman) dan halaman memo dirender ke gambar untuk dicek tata letaknya | Dipakai (bawaan harness) |
| webapp-testing | anthropics/skills `skills/webapp-testing`, 6e83444 | Apache-2.0 | Menjalankan browser lokal (Playwright), tidak mengirim data | Dasbor MelautPekan diuji dengan Playwright di layar 1280 px dan 390 px: enam menu terbuka tanpa galat JavaScript, alur langganan selesai sampai kuitansi, validasi nomor WhatsApp menolak nomor salah, tombol unduh jadwal muncul setelah paket aktif | Dipakai sebagai acuan cara uji |
| xlsx | anthropics/skills `skills/xlsx`, 6e83444 | Apache-2.0 | Hanya `urllib.parse` untuk mengurai nama berkas, tidak ada akses internet | Tidak diuji | **Ditolak**: kelompok tidak memakai spreadsheet; semua data berbentuk CSV dan DuckDB, jadi skill tidak menambah apa pun |

Folder skill tidak di-commit ke repo; skill pdf sudah tersedia di harness.
