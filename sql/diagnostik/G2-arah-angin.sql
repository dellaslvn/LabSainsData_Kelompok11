-- G2. Dari arah mana angin bertiup pada hari tidak laik? Arah angin dominan harian dibagi delapan mata angin.
WITH a AS (
    SELECT *, CASE floor(((arah_angin_derajat + 22.5) % 360) / 45)::INT
                  WHEN 0 THEN 'Utara' WHEN 1 THEN 'Timur Laut' WHEN 2 THEN 'Timur' WHEN 3 THEN 'Tenggara'
                  WHEN 4 THEN 'Selatan' WHEN 5 THEN 'Barat Daya' WHEN 6 THEN 'Barat' ELSE 'Barat Laut' END AS arah,
              floor(((arah_angin_derajat + 22.5) % 360) / 45)::INT AS urut
    FROM kondisi_harian WHERE arah_angin_derajat IS NOT NULL
)
SELECT arah, COUNT(*) AS hari,
       ROUND(100.0 * COUNT(*) / SUM(COUNT(*)) OVER (), 1)                        AS persen_dari_semua_hari,
       ROUND(100.0 * COUNT(*) FILTER (WHERE status <> 'Laik') / COUNT(*), 1)     AS persen_tidak_laik,
       ROUND(AVG(angin_maks_kn), 1)                                             AS angin_maks_rata_kn,
       ROUND(AVG(gelombang_maks_m), 2)                                          AS gelombang_maks_rata_m
FROM a GROUP BY arah, urut ORDER BY urut;
