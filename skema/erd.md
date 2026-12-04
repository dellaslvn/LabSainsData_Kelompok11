# ERD MelautPekan

```mermaid
erDiagram
    musim ||--o{ kalender : "bulan"
    kalender ||--o| laut_harian : "tanggal"
    kalender ||--o| cuaca_harian : "tanggal"
    kalender ||--o| kondisi_harian : "tanggal"
    ambang ||--o{ kondisi_harian : "diterapkan pada"
    musim { int bulan PK  varchar nama_musim }
    kalender { date tanggal PK  int tahun  int bulan FK  date minggu_mulai  int hari_ke }
    ambang { varchar jenis_kapal PK  double angin_maks_kn  double gelombang_maks_m  varchar sumber }
    laut_harian { date tanggal PK  double gelombang_maks_m  double gelombang_angin_maks_m  double alun_maks_m  double periode_gelombang_maks_s  double arah_gelombang_derajat }
    cuaca_harian { date tanggal PK  double angin_maks_kn  double hembusan_maks_kn  double arah_angin_derajat  double hujan_mm }
    kondisi_harian { date tanggal PK  double gelombang_maks_m  double angin_maks_kn  double hujan_mm  bool angin_lewat  bool gelombang_lewat  varchar status }
    prakiraan_harian { date tanggal PK  double gelombang_maks_m  double angin_maks_kn  double hembusan_maks_kn  double hujan_mm  varchar status  timestamp dibuat_pada }
```

Alur: CSV `data/sumber/` → staging (`stg_laut`, `stg_cuaca`, `stg_prakiraan`, semua teks) → `sql/mutu.sql` →
`etl/bersihkan.sql` → tabel bersih. `kondisi_harian` adalah gabungan `laut_harian` dan `cuaca_harian` pada tanggal yang
sama, ditambah status dari `ambang`.
