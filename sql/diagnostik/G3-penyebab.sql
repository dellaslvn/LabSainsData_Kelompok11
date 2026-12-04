-- G3. Apa penyebab hari tidak laik: angin saja, gelombang saja, atau keduanya? Per musim.
SELECT m.nama_musim AS musim,
       COUNT(*) FILTER (WHERE h.angin_lewat AND NOT h.gelombang_lewat) AS hanya_angin,
       COUNT(*) FILTER (WHERE h.gelombang_lewat AND NOT h.angin_lewat) AS hanya_gelombang,
       COUNT(*) FILTER (WHERE h.angin_lewat AND h.gelombang_lewat)     AS keduanya,
       COUNT(*) FILTER (WHERE h.status <> 'Laik')                       AS total_tidak_laik
FROM kondisi_harian h JOIN kalender k USING (tanggal) JOIN musim m ON m.bulan = k.bulan
GROUP BY m.nama_musim
ORDER BY CASE m.nama_musim WHEN 'Barat' THEN 1 WHEN 'Peralihan I' THEN 2 WHEN 'Timur' THEN 3 ELSE 4 END;
