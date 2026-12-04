-- D2: ringkasan per bahan: harga terakhir, rata-rata per tahun, rentang, dan koefisien variasi harga mingguan
WITH m AS (
    SELECT v.*, k.nama FROM v_harga_mingguan v JOIN komoditas k USING (kode_komoditas) WHERE k.dipantau
),
terakhir AS (
    SELECT kode_komoditas, harga AS harga_terakhir, tanggal AS tanggal_terakhir
    FROM harga_harian
    QUALIFY ROW_NUMBER() OVER (PARTITION BY kode_komoditas ORDER BY tanggal DESC) = 1
)
SELECT m.nama                                                         AS bahan,
       t.tanggal_terakhir,
       t.harga_terakhir,
       ROUND(AVG(m.harga_rata) FILTER (WHERE YEAR(m.minggu_mulai) = 2024)) AS rata_2024,
       ROUND(AVG(m.harga_rata) FILTER (WHERE YEAR(m.minggu_mulai) = 2025)) AS rata_2025,
       ROUND(AVG(m.harga_rata) FILTER (WHERE YEAR(m.minggu_mulai) = 2026)) AS rata_2026,
       ROUND(MIN(m.harga_rata))                                       AS mingguan_min,
       ROUND(MAX(m.harga_rata))                                       AS mingguan_maks,
       ROUND(100 * STDDEV_SAMP(m.harga_rata) / AVG(m.harga_rata), 1) AS koef_variasi_persen
FROM m JOIN terakhir t USING (kode_komoditas)
GROUP BY m.nama, t.tanggal_terakhir, t.harga_terakhir
ORDER BY koef_variasi_persen DESC;
