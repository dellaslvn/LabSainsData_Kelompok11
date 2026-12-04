-- D1: harga rata-rata bulanan lima bahan dipantau, pasar tradisional Kota Semarang (Rp/kg)
SELECT strftime(h.tanggal, '%Y-%m')   AS bulan,
       k.nama                          AS bahan,
       ROUND(AVG(h.harga))             AS harga_rata,
       MIN(h.harga)                    AS harga_min,
       MAX(h.harga)                    AS harga_maks,
       COUNT(*)                        AS hari_tercatat
FROM harga_harian h
JOIN komoditas k USING (kode_komoditas)
WHERE k.dipantau
GROUP BY 1, 2
ORDER BY 2, 1;
