-- D3: seberapa sering dan seberapa besar harga berubah dari minggu ke minggu
WITH m AS (
    SELECT v.kode_komoditas, k.nama, v.minggu_mulai, v.harga_rata,
           v.harga_rata / LAG(v.harga_rata) OVER (PARTITION BY v.kode_komoditas ORDER BY v.minggu_mulai) - 1 AS perubahan
    FROM v_harga_mingguan v JOIN komoditas k USING (kode_komoditas)
    WHERE k.dipantau AND v.n_hari >= 3
)
SELECT nama                                                        AS bahan,
       COUNT(perubahan)                                            AS n_minggu,
       ROUND(100 * AVG(ABS(perubahan)), 1)                         AS rata_perubahan_absolut_persen,
       ROUND(100 * AVG(CASE WHEN perubahan >= 0.05 THEN 1 ELSE 0 END), 1)  AS persen_minggu_naik_5persen,
       ROUND(100 * AVG(CASE WHEN perubahan <= -0.05 THEN 1 ELSE 0 END), 1) AS persen_minggu_turun_5persen,
       ROUND(100 * MAX(perubahan), 1)                              AS kenaikan_terbesar_persen,
       ROUND(100 * MIN(perubahan), 1)                              AS penurunan_terbesar_persen
FROM m
WHERE perubahan IS NOT NULL
GROUP BY nama
ORDER BY rata_perubahan_absolut_persen DESC;
