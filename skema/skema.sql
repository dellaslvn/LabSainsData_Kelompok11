-- Skema database HargaPekan (DuckDB)
-- Dijalankan oleh etl/muat.py setiap kali database dibangun ulang dari nol.

-- ===== Tabel staging: isi CSV di data/sumber/ apa adanya, semua kolom teks =====
CREATE TABLE stg_harga (
    tanggal        VARCHAR,
    no_komoditas   VARCHAR,
    nama_komoditas VARCHAR,
    harga_teks     VARCHAR,
    diambil_pada   VARCHAR
);
CREATE TABLE stg_cuaca (
    tanggal        VARCHAR,
    curah_hujan_mm VARCHAR,
    suhu_maks_c    VARCHAR
);
CREATE TABLE stg_libur (
    tanggal     VARCHAR,
    jenis       VARCHAR,
    keterangan  VARCHAR,
    hari_besar  VARCHAR,
    dasar_hukum VARCHAR,
    sumber_url  VARCHAR
);

-- ===== Tabel inti =====
CREATE TABLE komoditas (
    kode_komoditas     VARCHAR PRIMARY KEY,
    nama_pihps         VARCHAR NOT NULL UNIQUE,
    nama               VARCHAR NOT NULL,
    kategori           VARCHAR,
    satuan             VARCHAR NOT NULL,
    dipantau           BOOLEAN NOT NULL,
    daya_simpan_hari   INTEGER,
    cara_simpan        VARCHAR,
    sumber_daya_simpan VARCHAR
);

CREATE TABLE kalender (
    tanggal              DATE PRIMARY KEY,
    tahun                INTEGER NOT NULL,
    bulan                INTEGER NOT NULL,
    minggu_mulai         DATE NOT NULL,     -- Senin pada minggu itu
    hari_ke              INTEGER NOT NULL,  -- 1 = Senin ... 7 = Minggu
    libur                BOOLEAN NOT NULL,  -- libur nasional atau cuti bersama (SKB 3 Menteri)
    jenis_libur          VARCHAR,
    keterangan_libur     VARCHAR,
    hari_besar           VARCHAR,           -- idulfitri, iduladha, natal, imlek, tahun_baru
    menjelang_hari_besar BOOLEAN NOT NULL   -- 1 sampai 14 hari sebelum hari besar
);

CREATE TABLE cuaca_harian (
    tanggal        DATE PRIMARY KEY REFERENCES kalender (tanggal),
    curah_hujan_mm DOUBLE,
    suhu_maks_c    DOUBLE,
    hari_hujan     BOOLEAN               -- curah hujan >= 1 mm (definisi hari hujan WMO)
);

CREATE TABLE harga_harian (
    tanggal        DATE    NOT NULL REFERENCES kalender (tanggal),
    kode_komoditas VARCHAR NOT NULL REFERENCES komoditas (kode_komoditas),
    harga          INTEGER NOT NULL CHECK (harga > 0),   -- rupiah per kg, pasar tradisional Kota Semarang
    PRIMARY KEY (tanggal, kode_komoditas)
);

-- ===== Tabel keluaran analitik (diisi model/ dan preskriptif/) =====
CREATE TABLE prakiraan (
    dibuat_pada     TIMESTAMP NOT NULL,
    minggu_dasar    DATE    NOT NULL,   -- minggu terakhir yang datanya lengkap
    minggu_target   DATE    NOT NULL,
    horizon         INTEGER NOT NULL,   -- 1 = minggu ini, 2 = minggu depan
    kode_komoditas  VARCHAR NOT NULL REFERENCES komoditas (kode_komoditas),
    model           VARCHAR NOT NULL,
    harga_prakiraan DOUBLE  NOT NULL,
    batas_bawah     DOUBLE,
    batas_atas      DOUBLE,
    dipakai         BOOLEAN NOT NULL,   -- model yang dipakai untuk saran (hasil validasi + aturan tindak lanjut)
    PRIMARY KEY (minggu_dasar, horizon, kode_komoditas, model)
);

CREATE TABLE evaluasi_model (
    kode_komoditas VARCHAR NOT NULL REFERENCES komoditas (kode_komoditas),
    horizon        INTEGER NOT NULL,
    model          VARCHAR NOT NULL,
    periode        VARCHAR NOT NULL,    -- 'validasi' atau 'uji'
    n_minggu       INTEGER NOT NULL,
    mae_rp         DOUBLE  NOT NULL,
    mape           DOUBLE  NOT NULL,
    dipilih_validasi BOOLEAN NOT NULL,
    PRIMARY KEY (kode_komoditas, horizon, model, periode)
);

CREATE TABLE saran_belanja (
    minggu_dasar     DATE    NOT NULL,
    kode_komoditas   VARCHAR NOT NULL REFERENCES komoditas (kode_komoditas),
    harga_terakhir   DOUBLE  NOT NULL,
    perubahan_2mg    DOUBLE  NOT NULL,  -- perkiraan perubahan rata-rata 2 minggu ke depan
    keputusan        VARCHAR NOT NULL,  -- A = beli lebih banyak, B = seperlunya, C = tunda sebagian
    minggu_stok      DOUBLE  NOT NULL,  -- dibeli sekarang untuk berapa minggu kebutuhan
    alasan           VARCHAR NOT NULL,
    PRIMARY KEY (minggu_dasar, kode_komoditas)
);

-- ===== Tampilan bantu =====
CREATE VIEW v_harga_mingguan AS
SELECT k.minggu_mulai,
       h.kode_komoditas,
       AVG(h.harga)  AS harga_rata,
       MIN(h.harga)  AS harga_min,
       MAX(h.harga)  AS harga_maks,
       COUNT(*)      AS n_hari
FROM harga_harian h
JOIN kalender k USING (tanggal)
GROUP BY k.minggu_mulai, h.kode_komoditas;
