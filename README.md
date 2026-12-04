# HargaPekan · Kelompok 11 Lab Sains Data

Sistem database yang membantu pemilik warung makan di sekitar Undip Tembalang memutuskan **berapa banyak bahan baku yang dibeli setiap Senin** (cabai merah keriting, bawang merah, bawang putih, telur ayam ras, minyak goreng curah), dari harga harian pasar tradisional Kota Semarang (PIHPS Bank Indonesia).

- **Dasbor (situs final)**: https://dellaslvn.github.io/LabSainsData_Kelompok11/dasbor/
- **Halaman utama**: https://dellaslvn.github.io/LabSainsData_Kelompok11/
- Dosen pengampu: Nana Varian Januardi, S.E., MBA · Anggota dan peran: [00-admin/anggota.md](00-admin/anggota.md)

## Papan Status

| Tugas | Berkas | Penanggung jawab | Status |
|---|---|---|---|
| TK1 | [AGENTS.md](AGENTS.md), [HARNESS.md](HARNESS.md), [SKILL-TERPASANG.md](SKILL-TERPASANG.md), [LOG-AI.md](LOG-AI.md), [.gitignore](.gitignore), [00-admin/anggota.md](00-admin/anggota.md) | Semua | selesai |
| TK1 | [01-riset/keputusan-dan-pertanyaan.md](01-riset/keputusan-dan-pertanyaan.md), [01-riset/riset-kreatif.md](01-riset/riset-kreatif.md) | Della | Selesai |
| TK1 | [01-riset/sumber-data.md](01-riset/sumber-data.md), [data/sampel/](data/sampel/), [kamus-data.md](kamus-data.md) | Della | Selesai |
| TK2 | [skema/erd.md](skema/erd.md), [skema/skema.sql](skema/skema.sql) | Della | Selesai |
| TK2 | [etl/muat.py](etl/muat.py), [etl/bersihkan.sql](etl/bersihkan.sql), [laporan-mutu-data.md](laporan-mutu-data.md) | Della | Selesai |
| TK2 | [sql/](sql/README.md): mutu, D1–D5, G1–G3, hasil di [sql/hasil/](sql/hasil/) | Della, Keyra | Selesai |
| TK3 | [model/latih.py](model/latih.py), [model/hasil-evaluasi.md](model/hasil-evaluasi.md) | Keyra | Selesai |
| TK3 | [preskriptif/saran_belanja.py](preskriptif/saran_belanja.py), [preskriptif/saran-belanja.md](preskriptif/saran-belanja.md) | Augustinus | Selesai |
| TK3 | [dasbor/](dasbor/) (web, membaca database) | Augustinus | Selesai |
| Tugas Besar | [etl/perbarui.py](etl/perbarui.py), [.github/workflows/perbarui.yml](.github/workflows/perbarui.yml), [log/pembaruan.md](log/pembaruan.md) | Della | Berjalan tiap Senin |
| Tugas Besar | [model/evaluasi-ulang.csv](model/evaluasi-ulang.csv) | Keyra | Diperbarui tiap Senin |
| Tugas Besar | [laporan/memo-keputusan.pdf](laporan/memo-keputusan.pdf), [laporan/laporan-akhir.pdf](laporan/laporan-akhir.pdf), [laporan/slide.pdf](laporan/slide.pdf) | Augustinus | Selesai |
| Semua | [KENAPA-KAMI.md](KENAPA-KAMI.md) (final, riwayat v1–v3 di dalamnya) | Semua | Selesai |

Penanggung jawab di atas mengikuti usulan pembagian peran; sesuaikan bila berbeda. Tautan papan status sebaiknya diarahkan ke versi tag (mis. `.../tree/final/...`) setelah release dibuat.

## Data
| Sumber | Isi | Lisensi |
|---|---|---|
| [PIHPS Nasional, Bank Indonesia](https://www.bi.go.id/hargapangan) | Harga harian pasar tradisional Kota Semarang, 21 komoditas, sejak 1 Jan 2024 | Data publik, sumber dicantumkan |
| [Open-Meteo](https://open-meteo.com) (ERA5) | Curah hujan dan suhu harian Kota Semarang | CC BY 4.0 |
| SKB 3 Menteri 2024–2026 | Libur nasional dan cuti bersama | Dokumen publik |
| [NMSU Extension Guide E-118](https://pubs.nmsu.edu/_e/E118/) (USDA FoodKeeper) | Daya simpan bahan | Publik |

Tidak ada data pribadi di repo. `data/mentah/` dan `.env` ada di `.gitignore`. Rincian: [01-riset/sumber-data.md](01-riset/sumber-data.md).

## Membangun database dari nol
Diuji dengan Python 3.12.

```bash
git clone https://github.com/dellaslvn/LabSainsData_Kelompok11.git
cd LabSainsData_Kelompok11
pip install -r requirements.txt
python etl/muat.py               # hapus database lama, buat tabel, muat CSV, cek mutu, bersihkan
python etl/jalankan_query.py     # 5 query deskriptif + 3 diagnostik -> sql/hasil/
python preskriptif/saran_belanja.py   # latih & evaluasi model, prakiraan, saran belanja
```

Hasil yang benar untuk data s.d. 4 Desember 2026:

```
Sebelum dibersihkan (staging):
  stg_harga        16065
  stg_cuaca         1063
  stg_libur           80
  komoditas           21
Sesudah dibersihkan:
  komoditas           21
  kalender          1127
  cuaca_harian      1063
  harga_harian     15561
```

Setelah pembaruan otomatis, angkanya bertambah sesuai data baru.

## Pembaruan terjadwal
`.github/workflows/perbarui.yml` menjalankan `python etl/perbarui.py` setiap **Senin 06.00 WIB** (cron `0 23 * * 0` UTC) dan bisa dijalankan manual dari tab **Actions → perbarui-data → Run workflow**. Alurnya: ambil data PIHPS dan Open-Meteo → cek mutu (berhenti dengan PERINGATAN bila ada baris ganda, nama tak dikenal, harga bukan angka, atau kosong > 5%) → bangun ulang database → 8 query → evaluasi ulang model → saran belanja → ekspor data dasbor → catat di [log/pembaruan.md](log/pembaruan.md). Tidak ada kunci API yang dibutuhkan. Di repo publik, GitHub menghentikan jadwal bila 60 hari tanpa aktivitas.

Untuk menjalankan alur lengkap secara lokal: `python etl/perbarui.py` (atau `--tanpa-ambil` untuk memakai CSV yang ada).

## Dasbor
Dasbor web di [`dasbor/`](dasbor/) memuat tabel database (`dasbor/data/*.csv`, ekspor dari `hargapekan.duckdb`) ke DuckDB yang berjalan di browser, lalu menjalankan **berkas SQL yang sama** dengan `sql/deskriptif/` dan `sql/diagnostik/`. Lima menu: Terjadi (deskriptif), Mengapa (diagnostik), Minggu depan (prediktif), Saran (preskriptif), Langganan.

Menjalankan di komputer sendiri: `python -m http.server 8000`, lalu buka `http://localhost:8000/dasbor/`.

### Alur langganan (transaksi)
Pilih paket → isi data usaha (disimpan hanya di browser) → pembayaran QRIS/transfer dengan nomor pesanan dan kode unik → konfirmasi lewat WhatsApp tim → verifikasi → kuitansi dan paket aktif (fitur simpan rencana dan unduh CSV terbuka). Sebelum menerima pembayaran sungguhan, isi `waNumber` dan `pembayaran` di [`dasbor/config.js`](dasbor/config.js). Versi ini belum tersambung ke payment gateway, jadi verifikasi dilakukan manual oleh tim; tombol "Verifikasi (mode uji coba)" disediakan agar alur bisa dicoba sampai selesai.

## Struktur
```
00-admin/          anggota, bukti
01-dokumentasi/    laporan progres mingguan (Google Docs)
01-riset/          keputusan, pertanyaan, sumber data, riset kreatif
data/sumber/       CSV siap muat;  data/sampel/ potongan kecil;  data/mentah/ (tidak di-commit)
skema/             erd.md, skema.sql
etl/               ambil.py, muat.py, bersihkan.sql, jalankan_query.py, perbarui.py
sql/               mutu.sql, deskriptif/D1-D5, diagnostik/G1-G3, hasil/
model/             latih.py, hasil-evaluasi.md, evaluasi.csv, evaluasi-ulang.csv, prakiraan-terbaru.csv
preskriptif/       saran_belanja.py, saran-belanja.md, uji-aturan.csv
dasbor/            situs final (index.html, app.js, data/)
log/               pembaruan.md
laporan/           memo-keputusan.pdf, laporan-akhir.pdf, slide.pdf, buat_pdf.py
products/          prototipe tahap awal (Week 1) tiga rencana usaha
```

## Release
Tag mengikuti aturan kelas: `tugas-1` (sudah ada), `tugas-2`, `tugas-3`, `tb-m1`–`tb-m3`, `final`. Tag tidak dipindah dan tanpa *force push*.
