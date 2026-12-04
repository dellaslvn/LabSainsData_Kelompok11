-- D5. Apakah minggu lengkap terakhir lebih buruk daripada biasanya?
-- Pembanding: minggu dengan nomor minggu ISO yang sama pada tahun-tahun sebelumnya.
WITH mg AS (
    SELECT k.minggu_mulai, weekofyear(k.minggu_mulai) AS no_minggu,
           COUNT(*) FILTER (WHERE h.status = 'Laik') AS hari_laik,
           AVG(h.gelombang_maks_m) AS gel, AVG(h.angin_maks_kn) AS ang
    FROM kondisi_harian h JOIN kalender k USING (tanggal)
    GROUP BY k.minggu_mulai HAVING COUNT(*) = 7
),
akhir AS (SELECT * FROM mg ORDER BY minggu_mulai DESC LIMIT 1)
SELECT a.minggu_mulai, a.no_minggu,
       a.hari_laik                              AS hari_laik_minggu_ini,
       ROUND(AVG(m.hari_laik), 1)               AS hari_laik_biasanya,
       ROUND(a.gel, 2)                          AS gelombang_minggu_ini_m,
       ROUND(AVG(m.gel), 2)                     AS gelombang_biasanya_m,
       ROUND(a.ang, 1)                          AS angin_minggu_ini_kn,
       ROUND(AVG(m.ang), 1)                     AS angin_biasanya_kn,
       COUNT(m.minggu_mulai)                    AS tahun_pembanding
FROM akhir a LEFT JOIN mg m ON m.no_minggu = a.no_minggu AND m.minggu_mulai < a.minggu_mulai
GROUP BY ALL;
