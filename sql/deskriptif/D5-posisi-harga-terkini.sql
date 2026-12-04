-- D5: harga minggu terakhir dibanding rata-rata 52 minggu sebelumnya (apakah sekarang mahal atau murah)
WITH m AS (
    SELECT v.*, k.nama FROM v_harga_mingguan v JOIN komoditas k USING (kode_komoditas)
    WHERE k.dipantau AND v.n_hari >= 3
),
akhir AS (SELECT MAX(minggu_mulai) AS minggu FROM m)
SELECT m.nama AS bahan,
       a.minggu                                                     AS minggu_terakhir,
       ROUND(MAX(m.harga_rata) FILTER (WHERE m.minggu_mulai = a.minggu)) AS harga_minggu_terakhir,
       ROUND(AVG(m.harga_rata) FILTER (WHERE m.minggu_mulai < a.minggu AND m.minggu_mulai >= a.minggu - INTERVAL 52 WEEK)) AS rata_52_minggu,
       ROUND(100 * (MAX(m.harga_rata) FILTER (WHERE m.minggu_mulai = a.minggu)
             / AVG(m.harga_rata) FILTER (WHERE m.minggu_mulai < a.minggu AND m.minggu_mulai >= a.minggu - INTERVAL 52 WEEK) - 1), 1) AS selisih_persen
FROM m, akhir a
GROUP BY m.nama, a.minggu
ORDER BY selisih_persen DESC;
