# MelautPekan · Kelompok 11 Lab Sains Data

Sistem database yang membantu nelayan perahu kecil di pesisir Kota Semarang (Tambak Lorok, Mangunharjo, Tugu)
memutuskan **setiap Senin pagi: hari apa saja melaut minggu ini, dan berapa hari solar yang disiapkan**. Datanya
gelombang, angin, dan hujan harian dari Open-Meteo (reanalisis ERA5 dan ERA5-Ocean, serta prakiraan 7 hari), dinilai
dengan ambang keselamatan BMKG untuk perahu nelayan: angin lebih dari 15 knot dan gelombang di atas 1,25 m.

- **Dasbor (situs final)**: https://dellaslvn.github.io/LabSainsData_Kelompok11/dasbor/
- **Halaman utama**: https://dellaslvn.github.io/LabSainsData_Kelompok11/
- Dosen pengampu: Nana Varian Januardi, S.E., MBA · Anggota dan peran: [00-admin/anggota.md](00-admin/anggota.md)

> Fokus sebelumnya, HargaPekan (harga bahan baku warung), dihentikan pada 4 Desember 2026. Isinya tetap ada di riwayat
> git (commit `7703a99`). Alasan pergantian: [01-riset/keputusan-dan-pertanyaan.md](01-riset/keputusan-dan-pertanyaan.md).

## Papan Status

| Tugas | Berkas | Penanggung jawab | Status |
|---|---|---|---|
| TK1 | [AGENTS.md](AGENTS.md), [HARNESS.md](HARNESS.md), [SKILL-TERPASANG.md](SKILL-TERPASANG.md), [LOG-AI.md](LOG-AI.md), [.gitignore](.gitignore), [00-admin/anggota.md](00-admin/anggota.md) | Semua | Selesai |
| TK1 | [01-riset/keputusan-dan-pertanyaan.md](01-riset/keputusan-dan-pertanyaan.md), [01-riset/riset-kreatif.md](01-riset/riset-kreatif.md) | Della | Selesai |
| TK1 | [01-riset/sumber-data.md](01-riset/sumber-data.md), [kamus-data.md](kamus-data.md) | Della | Selesai |
| TK2 | [skema/erd.md](skema/erd.md), [skema/skema.sql](skema/skema.sql) | Della | Selesai |
| TK2 | [etl/ambil.py](etl/ambil.py), [etl/muat.py](etl/muat.py), [etl/bersihkan.sql](etl/bersihkan.sql), [laporan-mutu-data.md](laporan-mutu-data.md) | Della | Selesai |
| TK2 | [sql/](sql/README.md): mutu, D1–D5, G1–G3, hasil di [sql/hasil/](sql/hasil/) | Della, Keyra | Selesai |
| TK3 | [model/latih.py](model/latih.py), [model/hasil-evaluasi.md](model/hasil-evaluasi.md) | Keyra | Selesai |
| TK3 | [preskriptif/jadwal.py](preskriptif/jadwal.py), [preskriptif/jadwal-melaut.md](preskriptif/jadwal-melaut.md) | Augustinus | Selesai |
| TK3 | [dasbor/](dasbor/) | Augustinus | Selesai |
| Tugas Besar | [etl/perbarui.py](etl/perbarui.py), [.github/workflows/perbarui.yml](.github/workflows/perbarui.yml), [log/pembaruan.md](log/pembaruan.md) | Della | Berjalan tiap Senin |
| Tugas Besar | [model/evaluasi-ulang.csv](model/evaluasi-ulang.csv) | Keyra | Diperbarui tiap Senin |
| Tugas Besar | [laporan/memo-keputusan.pdf](laporan/memo-keputusan.pdf), [laporan/laporan-akhir.pdf](laporan/laporan-akhir.pdf), [laporan/slide.pdf](laporan/slide.pdf) | Augustinus | Dibuat ulang tiap Senin |
| Semua | [KENAPA-KAMI.md](KENAPA-KAMI.md) | Semua | Selesai |

Penanggung jawab mengikuti usulan pembagian peran; sesuaikan bila berbeda.

## Data
| Sumber | Isi | Lisensi |
|---|---|---|
| [Open-Meteo Marine](https://open-meteo.com/en/docs/marine-weather-api) | Gelombang maksimum harian (ERA5-Ocean) dan prakiraan 7 hari | CC BY 4.0 |
| [Open-Meteo Historical Weather](https://open-meteo.com/en/docs/historical-weather-api) | Angin maksimum, arah angin, hujan harian (ERA5) | CC BY 4.0 |
| [Open-Meteo Forecast](https://open-meteo.com/en/docs) | Prakiraan angin dan hujan 7 hari | CC BY 4.0 |
| BMKG, peringatan dini gelombang tinggi | Ambang risiko perahu nelayan: angin > 15 knot, gelombang > 1,25 m | Informasi publik |

Titik pengamatan: Laut Jawa sekitar 6 km di utara Tambak Lorok (−6,90; 110,42), sejak 1 Januari 2020. Tidak ada data
pribadi di repo. Rincian: [01-riset/sumber-data.md](01-riset/sumber-data.md).

## Membangun database dari nol
Diuji dengan Python 3.12.

```bash
git clone https://github.com/dellaslvn/LabSainsData_Kelompok11.git
cd LabSainsData_Kelompok11
pip install -r requirements.txt
python etl/muat.py               # hapus database lama, buat tabel, muat CSV, cek mutu, bersihkan
python etl/jalankan_query.py     # 5 query deskriptif + 3 diagnostik -> sql/hasil/
python preskriptif/jadwal.py     # latih & evaluasi model, jadwal melaut, uji aturan
```

Hasil `etl/muat.py` untuk data s.d. 28 November 2026:

```
Sebelum dibersihkan (staging):
  stg_laut              2524
  stg_cuaca             2524
  stg_prakiraan           14
Sesudah dibersihkan:
  kalender              2536
  laut_harian           2524
  cuaca_harian          2524
  kondisi_harian        2524
  prakiraan_harian        14
```

Setelah pembaruan otomatis, angkanya bertambah sesuai data baru.

## Pembaruan terjadwal
`.github/workflows/perbarui.yml` menjalankan `python etl/perbarui.py` setiap **Senin 05.00 WIB** (cron `0 22 * * 0` UTC),
sebelum nelayan berangkat, dan bisa dijalankan manual dari **Actions → perbarui-data → Run workflow**. Alurnya: ambil data
Open-Meteo → bangun ulang database dan cek mutu (berhenti dengan PERINGATAN bila ada tanggal ganda, nilai bukan angka,
nilai di luar rentang, kosong > 2%, atau > 7 hari hilang) → 8 query → evaluasi ulang model → jadwal dan uji aturan →
arsip prakiraan → ekspor dasbor → memo, laporan, dan slide PDF → satu baris di [log/pembaruan.md](log/pembaruan.md).
Tidak ada kunci API.

## Dasbor
Dasbor di [`dasbor/`](dasbor/) membaca `dasbor/data/dasbor.json` (ekspor dari database) tanpa pustaka luar. Enam menu:
**Minggu ini** (jadwal 7 hari dan kalkulator solar), **Riwayat** (deskriptif), **Mengapa** (diagnostik), **Ketepatan**
(prediktif dan uji aturan), **Data dan mutu**, **Langganan**.

Menjalankan di komputer sendiri: `python -m http.server 8000`, lalu buka `http://localhost:8000/dasbor/`.

### Alur langganan (transaksi)
Pilih paket → isi data perahu (disimpan hanya di browser) → pembayaran QRIS/transfer dengan nomor pesanan dan kode unik
→ konfirmasi lewat WhatsApp tim → verifikasi → kuitansi dan paket aktif (unduh dan cetak jadwal terbuka). Sebelum
menerima pembayaran sungguhan, isi `waNumber` dan `pembayaran` di [`dasbor/config.js`](dasbor/config.js). Belum
tersambung ke payment gateway; tombol "Verifikasi (mode uji coba)" disediakan agar alur bisa dicoba sampai selesai.

## Struktur
```
00-admin/          anggota
01-dokumentasi/    laporan progres mingguan (Google Docs)
01-riset/          keputusan, pertanyaan, sumber data, riset kreatif
data/sumber/       CSV siap muat;  data/arsip/ arsip prakiraan;  data/mentah/ (tidak di-commit)
skema/             erd.md, skema.sql
etl/               ambil.py, muat.py, bersihkan.sql, jalankan_query.py, perbarui.py
sql/               mutu.sql, deskriptif/D1-D5, diagnostik/G1-G3, hasil/
model/             latih.py, hasil-evaluasi.md, evaluasi*.csv, prakiraan-terbaru.csv
preskriptif/       jadwal.py, jadwal-melaut.md, jadwal-minggu-ini.csv, uji-aturan.csv
dasbor/            situs final (index.html, app.js, style.css, config.js, data/)
log/               pembaruan.md
laporan/           memo-keputusan.pdf, laporan-akhir.pdf, slide.pdf, buat_pdf.py
```

## Release
Tag mengikuti aturan kelas: `tugas-1`, `tugas-2`, `tugas-3`, `tb-m1`–`tb-m3`, `final`. Tag tidak dipindah dan tanpa *force push*.
