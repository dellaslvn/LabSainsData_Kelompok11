-- Skema database MelautPekan (DuckDB)
-- Lapisan 1: staging (stg_*), isi CSV apa adanya sebagai teks.
-- Lapisan 2: tabel bersih, diisi oleh etl/bersihkan.sql.
-- Unit analisis: satu hari di titik perairan depan Tambak Lorok, Kota Semarang.

-- ---------- Staging ----------
CREATE TABLE stg_laut (
    tanggal VARCHAR, gelombang_maks_m VARCHAR, gelombang_angin_maks_m VARCHAR, alun_maks_m VARCHAR,
    periode_gelombang_maks_s VARCHAR, arah_gelombang_derajat VARCHAR
);
CREATE TABLE stg_cuaca (
    tanggal VARCHAR, angin_maks_kn VARCHAR, hembusan_maks_kn VARCHAR, arah_angin_derajat VARCHAR, hujan_mm VARCHAR
);
CREATE TABLE stg_prakiraan (
    tanggal VARCHAR, gelombang_maks_m VARCHAR, gelombang_angin_maks_m VARCHAR, alun_maks_m VARCHAR,
    periode_gelombang_maks_s VARCHAR, arah_gelombang_derajat VARCHAR,
    angin_maks_kn VARCHAR, hembusan_maks_kn VARCHAR, arah_angin_derajat VARCHAR, hujan_mm VARCHAR,
    dibuat_pada VARCHAR
);

-- ---------- Tabel acuan ----------
-- Ambang risiko pelayaran BMKG untuk perahu nelayan: angin > 15 knot dan gelombang > 1,25 m.
CREATE TABLE ambang (
    jenis_kapal VARCHAR PRIMARY KEY,
    angin_maks_kn DOUBLE NOT NULL,
    gelombang_maks_m DOUBLE NOT NULL,
    sumber VARCHAR NOT NULL
);

-- Musim angin di Indonesia menurut kebiasaan BMKG: Barat (Des-Feb), Peralihan I (Mar-Mei),
-- Timur (Jun-Agu), Peralihan II (Sep-Nov).
CREATE TABLE musim (
    bulan INTEGER PRIMARY KEY CHECK (bulan BETWEEN 1 AND 12),
    nama_musim VARCHAR NOT NULL
);

CREATE TABLE kalender (
    tanggal DATE PRIMARY KEY,
    tahun INTEGER NOT NULL,
    bulan INTEGER NOT NULL REFERENCES musim (bulan),
    minggu_mulai DATE NOT NULL,          -- Senin pada minggu tersebut
    hari_ke INTEGER NOT NULL             -- 1 = Senin ... 7 = Minggu
);

-- ---------- Tabel bersih ----------
CREATE TABLE laut_harian (
    tanggal DATE PRIMARY KEY REFERENCES kalender (tanggal),
    gelombang_maks_m DOUBLE NOT NULL CHECK (gelombang_maks_m >= 0 AND gelombang_maks_m < 15),
    gelombang_angin_maks_m DOUBLE,
    alun_maks_m DOUBLE,
    periode_gelombang_maks_s DOUBLE,
    arah_gelombang_derajat DOUBLE
);

CREATE TABLE cuaca_harian (
    tanggal DATE PRIMARY KEY REFERENCES kalender (tanggal),
    angin_maks_kn DOUBLE NOT NULL CHECK (angin_maks_kn >= 0 AND angin_maks_kn < 150),
    hembusan_maks_kn DOUBLE,
    arah_angin_derajat DOUBLE,
    hujan_mm DOUBLE CHECK (hujan_mm >= 0)
);

-- Status harian hasil penerapan ambang BMKG perahu nelayan
--   Laik    : angin dan gelombang di bawah ambang
--   Waspada : salah satu melewati ambang
--   Bahaya  : keduanya melewati ambang
CREATE TABLE kondisi_harian (
    tanggal DATE PRIMARY KEY REFERENCES kalender (tanggal),
    gelombang_maks_m DOUBLE NOT NULL,
    angin_maks_kn DOUBLE NOT NULL,
    hujan_mm DOUBLE,
    arah_angin_derajat DOUBLE,
    angin_lewat BOOLEAN NOT NULL,
    gelombang_lewat BOOLEAN NOT NULL,
    status VARCHAR NOT NULL CHECK (status IN ('Laik', 'Waspada', 'Bahaya'))
);

CREATE TABLE prakiraan_harian (
    tanggal DATE PRIMARY KEY,
    gelombang_maks_m DOUBLE,
    angin_maks_kn DOUBLE,
    hembusan_maks_kn DOUBLE,
    arah_angin_derajat DOUBLE,
    hujan_mm DOUBLE,
    status VARCHAR CHECK (status IN ('Laik', 'Waspada', 'Bahaya')),
    dibuat_pada TIMESTAMP
);
