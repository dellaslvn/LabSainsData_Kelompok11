-- G1: apakah harga naik lebih tinggi pada minggu menjelang hari besar keagamaan/tahun baru?
-- Membandingkan perubahan harga mingguan: minggu yang memuat hari 1-14 sebelum hari besar vs minggu lainnya.
WITH minggu_besar AS (
    SELECT minggu_mulai, BOOL_OR(menjelang_hari_besar) AS menjelang
    FROM kalender GROUP BY minggu_mulai
),
m AS (
    SELECT k.nama, v.minggu_mulai,
           v.harga_rata / LAG(v.harga_rata) OVER (PARTITION BY v.kode_komoditas ORDER BY v.minggu_mulai) - 1 AS perubahan
    FROM v_harga_mingguan v JOIN komoditas k USING (kode_komoditas)
    WHERE k.dipantau AND v.n_hari >= 3
)
SELECT m.nama AS bahan,
       CASE WHEN b.menjelang THEN 'Menjelang hari besar' ELSE 'Minggu biasa' END AS kelompok,
       COUNT(*)                                AS n_minggu,
       ROUND(100 * AVG(m.perubahan), 2)        AS rata_perubahan_persen,
       ROUND(100 * MEDIAN(m.perubahan), 2)     AS median_perubahan_persen,
       ROUND(100 * AVG(CASE WHEN m.perubahan >= 0.05 THEN 1 ELSE 0 END), 1) AS persen_minggu_naik_5persen
FROM m JOIN minggu_besar b USING (minggu_mulai)
WHERE m.perubahan IS NOT NULL
GROUP BY 1, 2
ORDER BY 1, 2;
