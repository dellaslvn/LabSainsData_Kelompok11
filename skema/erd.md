# ERD Database HargaPekan

Database: DuckDB (`hargapekan.duckdb`, dibangun ulang oleh `python etl/muat.py`). Definisi lengkap di [skema.sql](skema.sql).

```mermaid
erDiagram
    KOMODITAS ||--o{ HARGA_HARIAN : "dicatat harganya"
    KALENDER ||--o{ HARGA_HARIAN : "pada"
    KALENDER ||--o| CUACA_HARIAN : "cuaca"
    KOMODITAS ||--o{ PRAKIRAAN : "diperkirakan"
    KOMODITAS ||--o{ EVALUASI_MODEL : "dievaluasi"
    KOMODITAS ||--o{ SARAN_BELANJA : "disarankan"
    KOMODITAS {
        varchar kode_komoditas PK
        varchar nama_pihps
        varchar nama
        varchar kategori
        varchar satuan
        boolean dipantau
        int daya_simpan_hari
        varchar cara_simpan
        varchar sumber_daya_simpan
    }
    KALENDER {
        date tanggal PK
        int tahun
        int bulan
        date minggu_mulai
        int hari_ke
        boolean libur
        varchar jenis_libur
        varchar keterangan_libur
        varchar hari_besar
        boolean menjelang_hari_besar
    }
    CUACA_HARIAN {
        date tanggal PK, FK
        double curah_hujan_mm
        double suhu_maks_c
        boolean hari_hujan
    }
    HARGA_HARIAN {
        date tanggal PK, FK
        varchar kode_komoditas PK, FK
        int harga
    }
    PRAKIRAAN {
        date minggu_dasar PK
        int horizon PK
        varchar kode_komoditas PK, FK
        varchar model PK
        timestamp dibuat_pada
        date minggu_target
        double harga_prakiraan
        double batas_bawah
        double batas_atas
        boolean dipakai
    }
    EVALUASI_MODEL {
        varchar kode_komoditas PK, FK
        int horizon PK
        varchar model PK
        varchar periode PK
        int n_minggu
        double mae_rp
        double mape
        boolean dipilih_validasi
    }
    SARAN_BELANJA {
        date minggu_dasar PK
        varchar kode_komoditas PK, FK
        double harga_terakhir
        double perubahan_2mg
        varchar keputusan
        double minggu_stok
        varchar alasan
    }
```

## Kunci dan relasi
- `komoditas.kode_komoditas`: kunci buatan kelompok. `nama_pihps` dibuat UNIQUE dan dipakai untuk menyatukan ejaan nama dari sumber.
- `harga_harian`: satu harga per tanggal per komoditas (kunci gabungan). Merujuk `kalender` dan `komoditas`.
- `kalender`: setiap tanggal 2024-01-01 s.d. 2027-01-31 dengan tanda libur (SKB 3 Menteri), hari besar, dan `menjelang_hari_besar` (1–14 hari sebelum hari besar). Dipakai query diagnostik G1.
- `cuaca_harian`: satu baris per tanggal, dipakai query diagnostik G2.
- `prakiraan`, `evaluasi_model`, `saran_belanja`: keluaran analitik yang ditulis `model/latih.py` dan `preskriptif/saran_belanja.py`.
- Tabel `stg_*` (staging) menampung CSV apa adanya sebelum dibersihkan; tidak digambar.
- View `v_harga_mingguan`: rata-rata harga per minggu Senin–Minggu.

Setiap kolom kamus data TK1 ([kamus-data.md](../kamus-data.md)) ada di skema; kolom `kode_komoditas`, `minggu_mulai`, `hari_ke`, `menjelang_hari_besar`, dan `hari_hujan` adalah kolom turunan yang dibuat oleh `etl/bersihkan.sql`.
