-- Membersihkan staging ke tabel bersih. Dijalankan oleh etl/muat.py setelah sql/mutu.sql.
-- Aturan: teks diubah ke angka dengan TRY_CAST; baris tanpa tanggal sah atau tanpa nilai utama dibuang;
-- tanggal ganda diambil satu (nilai pertama setelah diurutkan); CSV sumber tidak pernah diedit.

INSERT INTO ambang VALUES
    ('Perahu nelayan', 15, 1.25, 'BMKG, imbauan keselamatan pelayaran pada setiap peringatan dini gelombang tinggi');

INSERT INTO musim VALUES
    (12, 'Barat'), (1, 'Barat'), (2, 'Barat'),
    (3, 'Peralihan I'), (4, 'Peralihan I'), (5, 'Peralihan I'),
    (6, 'Timur'), (7, 'Timur'), (8, 'Timur'),
    (9, 'Peralihan II'), (10, 'Peralihan II'), (11, 'Peralihan II');

INSERT INTO kalender
SELECT d::DATE, year(d), month(d), (d - INTERVAL ((isodow(d) - 1)) DAY)::DATE, isodow(d)
FROM range(
    (SELECT MIN(TRY_CAST(tanggal AS DATE)) FROM (SELECT tanggal FROM stg_laut UNION ALL SELECT tanggal FROM stg_cuaca
                                                UNION ALL SELECT tanggal FROM stg_prakiraan))::TIMESTAMP,
    (SELECT MAX(TRY_CAST(tanggal AS DATE)) FROM (SELECT tanggal FROM stg_laut UNION ALL SELECT tanggal FROM stg_cuaca
                                                UNION ALL SELECT tanggal FROM stg_prakiraan))::TIMESTAMP + INTERVAL 1 DAY,
    INTERVAL 1 DAY) AS t(d);

INSERT INTO laut_harian
SELECT tanggal, g, ga, al, pr, ar FROM (
    SELECT TRY_CAST(tanggal AS DATE) AS tanggal, TRY_CAST(gelombang_maks_m AS DOUBLE) AS g,
           TRY_CAST(gelombang_angin_maks_m AS DOUBLE) AS ga, TRY_CAST(alun_maks_m AS DOUBLE) AS al,
           TRY_CAST(periode_gelombang_maks_s AS DOUBLE) AS pr, TRY_CAST(arah_gelombang_derajat AS DOUBLE) AS ar,
           ROW_NUMBER() OVER (PARTITION BY TRY_CAST(tanggal AS DATE) ORDER BY tanggal) AS rn
    FROM stg_laut
) WHERE rn = 1 AND tanggal IS NOT NULL AND g IS NOT NULL AND g >= 0 AND g < 15;

INSERT INTO cuaca_harian
SELECT tanggal, a, h, ar, hj FROM (
    SELECT TRY_CAST(tanggal AS DATE) AS tanggal, TRY_CAST(angin_maks_kn AS DOUBLE) AS a,
           TRY_CAST(hembusan_maks_kn AS DOUBLE) AS h, TRY_CAST(arah_angin_derajat AS DOUBLE) AS ar,
           TRY_CAST(hujan_mm AS DOUBLE) AS hj,
           ROW_NUMBER() OVER (PARTITION BY TRY_CAST(tanggal AS DATE) ORDER BY tanggal) AS rn
    FROM stg_cuaca
) WHERE rn = 1 AND tanggal IS NOT NULL AND a IS NOT NULL AND a >= 0 AND a < 150 AND (hj IS NULL OR hj >= 0);

INSERT INTO kondisi_harian
SELECT l.tanggal, l.gelombang_maks_m, c.angin_maks_kn, c.hujan_mm, c.arah_angin_derajat,
       c.angin_maks_kn > a.angin_maks_kn, l.gelombang_maks_m > a.gelombang_maks_m,
       CASE (c.angin_maks_kn > a.angin_maks_kn)::INT + (l.gelombang_maks_m > a.gelombang_maks_m)::INT
            WHEN 0 THEN 'Laik' WHEN 1 THEN 'Waspada' ELSE 'Bahaya' END
FROM laut_harian l
JOIN cuaca_harian c USING (tanggal)
CROSS JOIN (SELECT * FROM ambang WHERE jenis_kapal = 'Perahu nelayan') a;

INSERT INTO prakiraan_harian
SELECT tanggal, g, an, hb, ar, hj,
       CASE WHEN g IS NULL OR an IS NULL THEN NULL
            ELSE CASE (an > 15)::INT + (g > 1.25)::INT WHEN 0 THEN 'Laik' WHEN 1 THEN 'Waspada' ELSE 'Bahaya' END END,
       dib
FROM (
    SELECT TRY_CAST(tanggal AS DATE) AS tanggal, TRY_CAST(gelombang_maks_m AS DOUBLE) AS g,
           TRY_CAST(angin_maks_kn AS DOUBLE) AS an, TRY_CAST(hembusan_maks_kn AS DOUBLE) AS hb,
           TRY_CAST(arah_angin_derajat AS DOUBLE) AS ar, TRY_CAST(hujan_mm AS DOUBLE) AS hj,
           TRY_CAST(dibuat_pada AS TIMESTAMP) AS dib,
           ROW_NUMBER() OVER (PARTITION BY TRY_CAST(tanggal AS DATE) ORDER BY tanggal) AS rn
    FROM stg_prakiraan
) WHERE rn = 1 AND tanggal IS NOT NULL;
