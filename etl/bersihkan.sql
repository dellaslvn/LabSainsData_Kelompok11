-- Membersihkan tabel staging lalu mengisi tabel inti.
-- Setiap langkah di sini tercatat di laporan-mutu-data.md beserta jumlah barisnya.

-- 1. Komoditas: referensi dari data/sumber/komoditas.csv (dimuat langsung oleh muat.py)

-- 2. Kalender: setiap tanggal dari 1 Jan 2024 sampai 31 Jan 2027
INSERT INTO kalender
WITH tgl AS (
    SELECT CAST(d AS DATE) AS tanggal
    FROM generate_series(DATE '2024-01-01', DATE '2027-01-31', INTERVAL 1 DAY) AS g(d)
),
libur AS (   -- satu tanggal bisa muncul sekali saja
    SELECT CAST(tanggal AS DATE) AS tanggal,
           FIRST(jenis ORDER BY jenis DESC)                 AS jenis,
           FIRST(keterangan)                                AS keterangan,
           MAX(NULLIF(TRIM(hari_besar), ''))                AS hari_besar
    FROM stg_libur
    GROUP BY 1
),
besar AS (
    SELECT tanggal FROM libur WHERE hari_besar IS NOT NULL
)
SELECT t.tanggal,
       YEAR(t.tanggal),
       MONTH(t.tanggal),
       CAST(t.tanggal - (ISODOW(t.tanggal) - 1) * INTERVAL 1 DAY AS DATE),
       ISODOW(t.tanggal),
       l.tanggal IS NOT NULL,
       l.jenis,
       l.keterangan,
       l.hari_besar,
       EXISTS (SELECT 1 FROM besar b WHERE b.tanggal - t.tanggal BETWEEN 1 AND 14)
FROM tgl t
LEFT JOIN libur l USING (tanggal);

-- 3. Cuaca: ubah teks ke angka; hari hujan bila >= 1 mm
INSERT INTO cuaca_harian
SELECT CAST(tanggal AS DATE),
       TRY_CAST(curah_hujan_mm AS DOUBLE),
       TRY_CAST(suhu_maks_c AS DOUBLE),
       TRY_CAST(curah_hujan_mm AS DOUBLE) >= 1
FROM stg_cuaca
WHERE CAST(tanggal AS DATE) IN (SELECT tanggal FROM kalender);

-- 4. Harga:
--    a. nama komoditas di-TRIM (sumber memuat spasi berlebih, mis. "Cabai Merah Keriting ")
--    b. "-" dan isian kosong dibuang (hari tanpa pencatatan, bukan harga nol)
--    c. pemisah ribuan "62,500" diubah ke 62500
--    d. baris ganda (tanggal + komoditas sama) disatukan dengan mengambil ekspor terbaru
INSERT INTO harga_harian
WITH bersih AS (
    SELECT CAST(s.tanggal AS DATE)                                          AS tanggal,
           k.kode_komoditas,
           TRY_CAST(REPLACE(REPLACE(TRIM(s.harga_teks), ',', ''), '.', '') AS INTEGER) AS harga,
           s.diambil_pada
    FROM stg_harga s
    JOIN komoditas k ON k.nama_pihps = TRIM(s.nama_komoditas)
    WHERE TRIM(COALESCE(s.harga_teks, '')) NOT IN ('', '-')
)
SELECT tanggal, kode_komoditas, harga
FROM bersih
WHERE harga > 0
QUALIFY ROW_NUMBER() OVER (PARTITION BY tanggal, kode_komoditas ORDER BY diambil_pada DESC) = 1;
