-- D4. Sepuluh hari dengan gelombang tertinggi sejak 2020, beserta angin dan status.
SELECT h.tanggal, h.gelombang_maks_m, h.angin_maks_kn, h.hujan_mm, h.status, m.nama_musim AS musim
FROM kondisi_harian h JOIN kalender k USING (tanggal) JOIN musim m ON m.bulan = k.bulan
ORDER BY h.gelombang_maks_m DESC, h.tanggal DESC
LIMIT 10;
