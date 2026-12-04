-- D1. Berapa hari laik, waspada, dan bahaya untuk perahu nelayan setiap minggu (Senin-Minggu)?
-- Hanya minggu lengkap (7 hari data).
SELECT k.minggu_mulai,
       COUNT(*) FILTER (WHERE h.status = 'Laik')    AS hari_laik,
       COUNT(*) FILTER (WHERE h.status = 'Waspada') AS hari_waspada,
       COUNT(*) FILTER (WHERE h.status = 'Bahaya')  AS hari_bahaya,
       ROUND(AVG(h.gelombang_maks_m), 2)            AS gelombang_maks_rata_m,
       ROUND(AVG(h.angin_maks_kn), 1)               AS angin_maks_rata_kn
FROM kondisi_harian h JOIN kalender k USING (tanggal)
GROUP BY k.minggu_mulai
HAVING COUNT(*) = 7
ORDER BY k.minggu_mulai;
