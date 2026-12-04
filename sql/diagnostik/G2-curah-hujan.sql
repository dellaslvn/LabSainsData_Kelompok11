-- G2: apakah hujan lebat dua minggu sebelumnya diikuti kenaikan harga?
-- Minggu dikelompokkan menurut total curah hujan 14 hari sebelum minggu itu (sepertiga terendah vs tertinggi).
WITH hujan AS (
    SELECT k.minggu_mulai,
           (SELECT CASE WHEN COUNT(c.curah_hujan_mm) = 14 THEN SUM(c.curah_hujan_mm) END  -- hanya bila 14 hari lengkap
              FROM cuaca_harian c
             WHERE c.tanggal >= k.minggu_mulai - INTERVAL 14 DAY AND c.tanggal < k.minggu_mulai) AS hujan_14_hari
    FROM (SELECT DISTINCT minggu_mulai FROM kalender) k
),
kelas AS (
    SELECT minggu_mulai, hujan_14_hari, NTILE(3) OVER (ORDER BY hujan_14_hari) AS tertil
    FROM hujan WHERE hujan_14_hari IS NOT NULL
),
m AS (
    SELECT k.nama, v.minggu_mulai,
           v.harga_rata / LAG(v.harga_rata) OVER (PARTITION BY v.kode_komoditas ORDER BY v.minggu_mulai) - 1 AS perubahan
    FROM v_harga_mingguan v JOIN komoditas k USING (kode_komoditas)
    WHERE k.dipantau AND v.n_hari >= 3
)
SELECT m.nama AS bahan,
       CASE c.tertil WHEN 1 THEN '1 kering' WHEN 2 THEN '2 sedang' ELSE '3 basah' END AS kelompok_hujan,
       COUNT(*)                         AS n_minggu,
       ROUND(MIN(c.hujan_14_hari), 1)   AS hujan_14h_min_mm,
       ROUND(MAX(c.hujan_14_hari), 1)   AS hujan_14h_maks_mm,
       ROUND(100 * AVG(m.perubahan), 2) AS rata_perubahan_persen
FROM m JOIN kelas c USING (minggu_mulai)
WHERE m.perubahan IS NOT NULL AND c.tertil IN (1, 3)
GROUP BY 1, 2
ORDER BY 1, 2;
