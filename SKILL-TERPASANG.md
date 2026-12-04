# SKILL-TERPASANG

Kandidat dicari di repo resmi [anthropics/skills](https://github.com/anthropics/skills) (commit `6e83444`, 1 Des 2026). Pemeriksaan: SKILL.md dan skrip dibaca, dicari perintah yang mengirim data ke alamat luar, membaca kunci/token, atau menghapus berkas.

| Skill | Sumber dan commit | Lisensi | Periksa keamanan | Hasil uji | Keputusan |
|---|---|---|---|---|---|
| pdf | anthropics/skills `skills/pdf`, 6e83444 | Apache-2.0 (LICENSE.txt di folder) | Tidak ada akses internet; skrip hanya mengolah berkas lokal | Memo, laporan, dan slide dibuat dengan reportlab (`laporan/buat_pdf.py`). Tanpa skill: PDF dibuat tanpa pemeriksaan hasil. Dengan skill: hasil diperiksa dengan pdfplumber sesuai panduan skill (memo 1 halaman, teks bisa disalin 2.170 karakter; laporan 4 halaman; slide 10 halaman) dan karakter subskrip/superskrip Unicode dihindari sesuai peringatan skill | Dipakai (bawaan harness) |
| webapp-testing | anthropics/skills `skills/webapp-testing`, 6e83444 | Apache-2.0 | Menjalankan browser lokal (Playwright), tidak mengirim data | Dasbor diuji di layar PC dan HP: lima menu terbuka tanpa galat, alur langganan selesai sampai kuitansi, unduh CSV berhasil | Dipakai sebagai acuan cara uji |
| xlsx | anthropics/skills `skills/xlsx`, 6e83444 | Apache-2.0 | Hanya `urllib.parse` untuk mengurai nama berkas, tidak ada akses internet | Tidak diuji | **Ditolak**: kelompok tidak memakai spreadsheet; semua data berbentuk CSV dan DuckDB, jadi skill tidak menambah apa pun |

Folder skill tidak di-commit ke repo; skill pdf sudah tersedia di harness.
