-- Pemeriksaan mutu data staging (sebelum dibersihkan). Hasil: sql/hasil/mutu.csv
-- Kolom: no, pemeriksaan, jumlah. Batas yang menghentikan pembaruan ada di etl/perbarui.py.
WITH
laut AS (SELECT * FROM stg_laut),
cuaca AS (SELECT * FROM stg_cuaca),
rentang AS (
    SELECT MIN(TRY_CAST(tanggal AS DATE)) AS a, MAX(TRY_CAST(tanggal AS DATE)) AS b FROM laut
)
SELECT 1 AS no, 'Baris laut (staging)' AS pemeriksaan, COUNT(*) AS jumlah FROM laut
UNION ALL SELECT 2, 'Baris cuaca (staging)', COUNT(*) FROM cuaca
UNION ALL SELECT 3, 'Tanggal laut ganda', COUNT(*) - COUNT(DISTINCT tanggal) FROM laut
UNION ALL SELECT 4, 'Tanggal cuaca ganda', COUNT(*) - COUNT(DISTINCT tanggal) FROM cuaca
UNION ALL SELECT 5, 'Tanggal tidak sah', (SELECT COUNT(*) FROM laut WHERE TRY_CAST(tanggal AS DATE) IS NULL)
                                       + (SELECT COUNT(*) FROM cuaca WHERE TRY_CAST(tanggal AS DATE) IS NULL)
UNION ALL SELECT 6, 'Gelombang kosong', COUNT(*) FILTER (WHERE gelombang_maks_m IS NULL OR gelombang_maks_m = '') FROM laut
UNION ALL SELECT 7, 'Angin kosong', COUNT(*) FILTER (WHERE angin_maks_kn IS NULL OR angin_maks_kn = '') FROM cuaca
UNION ALL SELECT 8, 'Nilai bukan angka', (SELECT COUNT(*) FROM laut WHERE gelombang_maks_m <> '' AND TRY_CAST(gelombang_maks_m AS DOUBLE) IS NULL)
                                       + (SELECT COUNT(*) FROM cuaca WHERE angin_maks_kn <> '' AND TRY_CAST(angin_maks_kn AS DOUBLE) IS NULL)
UNION ALL SELECT 9, 'Nilai di luar rentang wajar', (SELECT COUNT(*) FROM laut WHERE TRY_CAST(gelombang_maks_m AS DOUBLE) NOT BETWEEN 0 AND 15)
                                                 + (SELECT COUNT(*) FROM cuaca WHERE TRY_CAST(angin_maks_kn AS DOUBLE) NOT BETWEEN 0 AND 150)
                                                 + (SELECT COUNT(*) FROM cuaca WHERE TRY_CAST(hujan_mm AS DOUBLE) < 0)
UNION ALL SELECT 10, 'Hari hilang di rentang laut', (SELECT (b - a + 1) FROM rentang) - COUNT(DISTINCT TRY_CAST(tanggal AS DATE)) FROM laut
UNION ALL SELECT 11, 'Tanggal laut tanpa pasangan cuaca',
    (SELECT COUNT(*) FROM laut l WHERE NOT EXISTS (SELECT 1 FROM cuaca c WHERE c.tanggal = l.tanggal))
ORDER BY no;
