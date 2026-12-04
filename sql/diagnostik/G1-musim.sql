-- G1. Apakah musim angin menjelaskan hari tidak laik? Persentase status per musim.
SELECT m.nama_musim AS musim,
       COUNT(*) AS hari,
       ROUND(100.0 * COUNT(*) FILTER (WHERE h.status = 'Laik')    / COUNT(*), 1) AS persen_laik,
       ROUND(100.0 * COUNT(*) FILTER (WHERE h.status = 'Waspada') / COUNT(*), 1) AS persen_waspada,
       ROUND(100.0 * COUNT(*) FILTER (WHERE h.status = 'Bahaya')  / COUNT(*), 1) AS persen_bahaya,
       ROUND(AVG(h.gelombang_maks_m), 2) AS gelombang_maks_rata_m,
       ROUND(AVG(h.angin_maks_kn), 1)    AS angin_maks_rata_kn
FROM kondisi_harian h JOIN kalender k USING (tanggal) JOIN musim m ON m.bulan = k.bulan
GROUP BY m.nama_musim
ORDER BY CASE m.nama_musim WHEN 'Barat' THEN 1 WHEN 'Peralihan I' THEN 2 WHEN 'Timur' THEN 3 ELSE 4 END;
