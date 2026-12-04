-- D2. Bagaimana kondisi laut tiap bulan sejak 2020: rata-rata gelombang dan angin maksimum harian,
-- serta persentase hari laik.
SELECT k.tahun, k.bulan,
       COUNT(*)                                                         AS hari,
       ROUND(AVG(h.gelombang_maks_m), 2)                                AS gelombang_maks_rata_m,
       ROUND(MAX(h.gelombang_maks_m), 2)                                AS gelombang_tertinggi_m,
       ROUND(AVG(h.angin_maks_kn), 1)                                   AS angin_maks_rata_kn,
       ROUND(100.0 * COUNT(*) FILTER (WHERE h.status = 'Laik') / COUNT(*), 1) AS persen_laik
FROM kondisi_harian h JOIN kalender k USING (tanggal)
GROUP BY k.tahun, k.bulan
ORDER BY k.tahun, k.bulan;
