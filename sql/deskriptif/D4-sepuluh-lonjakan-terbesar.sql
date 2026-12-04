-- D4: sepuluh kenaikan harga mingguan terbesar pada lima bahan dipantau
WITH m AS (
    SELECT k.nama, v.minggu_mulai, v.harga_rata,
           LAG(v.harga_rata) OVER (PARTITION BY v.kode_komoditas ORDER BY v.minggu_mulai) AS harga_minggu_lalu
    FROM v_harga_mingguan v JOIN komoditas k USING (kode_komoditas)
    WHERE k.dipantau AND v.n_hari >= 3
)
SELECT nama AS bahan,
       minggu_mulai,
       ROUND(harga_minggu_lalu) AS harga_minggu_lalu,
       ROUND(harga_rata)        AS harga_minggu_ini,
       ROUND(100 * (harga_rata / harga_minggu_lalu - 1), 1) AS kenaikan_persen
FROM m
WHERE harga_minggu_lalu IS NOT NULL
ORDER BY kenaikan_persen DESC
LIMIT 10;
