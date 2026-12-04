-- G3: pada bulan apa harga biasanya lebih mahal? Indeks musiman = rata-rata harga bulan itu
-- dibagi rata-rata harga tahun yang sama (2024 dan 2025 dipakai karena lengkap 12 bulan).
WITH b AS (
    SELECT k.nama, YEAR(h.tanggal) AS tahun, MONTH(h.tanggal) AS bulan, AVG(h.harga) AS rata_bulan
    FROM harga_harian h JOIN komoditas k USING (kode_komoditas)
    WHERE k.dipantau AND YEAR(h.tanggal) IN (2024, 2025)
    GROUP BY 1, 2, 3
),
i AS (
    SELECT nama, tahun, bulan, rata_bulan / AVG(rata_bulan) OVER (PARTITION BY nama, tahun) AS indeks FROM b
)
SELECT nama AS bahan,
       bulan,
       ROUND(AVG(indeks) FILTER (WHERE tahun = 2024), 3) AS indeks_2024,
       ROUND(AVG(indeks) FILTER (WHERE tahun = 2025), 3) AS indeks_2025,
       ROUND(AVG(indeks), 3)                             AS indeks_rata
FROM i
GROUP BY nama, bulan
ORDER BY nama, bulan;
