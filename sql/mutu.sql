-- Pemeriksaan mutu data pada tabel staging (sebelum dibersihkan). Tidak mengubah data.
-- Dijalankan oleh etl/muat.py; hasilnya disimpan di sql/hasil/mutu.csv dan dirangkum di laporan-mutu-data.md.
WITH s AS (
    SELECT TRY_CAST(tanggal AS DATE) AS tgl,
           nama_komoditas            AS nama_asli,
           TRIM(nama_komoditas)      AS nama,
           TRIM(COALESCE(harga_teks, '')) AS teks,
           TRY_CAST(REPLACE(TRIM(harga_teks), ',', '') AS INTEGER) AS harga
    FROM stg_harga
),
angka AS (
    SELECT s.tgl, s.nama, s.harga, k.kode_komoditas, k.dipantau,
           LAG(harga) OVER (PARTITION BY s.nama ORDER BY tgl) AS harga_sebelum
    FROM s LEFT JOIN komoditas k ON k.nama_pihps = s.nama
    WHERE harga IS NOT NULL
),
tgl_data AS (SELECT DISTINCT tgl FROM s WHERE teks NOT IN ('', '-')),
hari_kerja AS (
    SELECT tanggal FROM kalender
    WHERE hari_ke <= 5 AND NOT libur
      AND tanggal BETWEEN (SELECT MIN(tgl) FROM s) AND (SELECT MAX(tgl) FROM s)
)
SELECT 1 AS no, 'jumlah baris' AS jenis, 'baris di stg_harga sebelum dibersihkan' AS temuan, COUNT(*) AS jumlah FROM s
UNION ALL
SELECT 2, 'baris ganda', 'kombinasi tanggal + komoditas yang muncul lebih dari sekali (kelebihan baris)',
       COUNT(*) - COUNT(DISTINCT (tgl, nama)) FROM s
UNION ALL
SELECT 3, 'nilai kosong', 'harga berisi "-" atau kosong', COUNT(*) FROM s WHERE teks IN ('', '-')
UNION ALL
SELECT 4, 'nilai kosong', 'tanggal yang seluruh komoditasnya kosong (pasar tidak tercatat)',
       COUNT(*) FROM (SELECT tgl FROM s GROUP BY tgl HAVING COUNT(*) FILTER (WHERE teks NOT IN ('', '-')) = 0)
UNION ALL
SELECT 5, 'nilai janggal', 'harga bukan angka setelah pemisah ribuan dibuang (selain "-")',
       COUNT(*) FROM s WHERE teks NOT IN ('', '-') AND harga IS NULL
UNION ALL
SELECT 6, 'nilai janggal', 'harga nol atau negatif', COUNT(*) FROM s WHERE harga <= 0
UNION ALL
SELECT 7, 'nilai janggal', 'tanggal di luar rentang 1 Jan 2024 sampai hari ini',
       COUNT(*) FROM s WHERE tgl IS NULL OR tgl < DATE '2024-01-01' OR tgl > CURRENT_DATE
UNION ALL
SELECT 8, 'nilai janggal', 'lonjakan harian lebih dari 30% pada 5 bahan dipantau (dibiarkan, lihat laporan)',
       COUNT(*) FROM angka WHERE dipantau AND harga_sebelum IS NOT NULL AND ABS(harga * 1.0 / harga_sebelum - 1) > 0.30
UNION ALL
SELECT 9, 'ejaan berbeda', 'baris dengan nama komoditas berspasi berlebih',
       COUNT(*) FROM s WHERE nama_asli <> nama
UNION ALL
SELECT 10, 'ejaan berbeda', 'nama komoditas berspasi berlebih (jumlah nama unik)',
       COUNT(DISTINCT nama_asli) FROM s WHERE nama_asli <> nama
UNION ALL
SELECT 11, 'ejaan berbeda', 'nama komoditas yang tidak cocok dengan tabel komoditas setelah TRIM',
       COUNT(DISTINCT nama) FROM s WHERE nama NOT IN (SELECT nama_pihps FROM komoditas)
UNION ALL
SELECT 12, 'kelengkapan', 'hari kerja (Senin-Jumat, bukan libur SKB) tanpa data harga sama sekali',
       COUNT(*) FROM hari_kerja WHERE tanggal NOT IN (SELECT tgl FROM tgl_data)
UNION ALL
SELECT 13, 'kelengkapan', 'tanggal libur nasional/cuti bersama yang tetap memiliki data harga',
       COUNT(*) FROM tgl_data d JOIN kalender k ON k.tanggal = d.tgl WHERE k.libur
UNION ALL
SELECT 14, 'nilai kosong', 'hari tanpa angka curah hujan di stg_cuaca',
       COUNT(*) FROM stg_cuaca WHERE TRY_CAST(curah_hujan_mm AS DOUBLE) IS NULL
ORDER BY no;
