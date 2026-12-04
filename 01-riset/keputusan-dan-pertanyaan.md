# Keputusan dan Empat Pertanyaan Analitik

## Pemilihan fokus
Fokus awal kelompok, HargaPekan (pemantau harga bahan baku warung), dihentikan pada 4 Desember 2026 atas keputusan
kelompok; seluruh isinya tetap tersimpan di riwayat git (commit `7703a99`). Dari beberapa alternatif yang dibahas
(jadwal pengeringan laundry, jadwal penyemprotan pestisida, pemantau kurs, minat wisata), kelompok memilih
**MelautPekan** karena:

| Kriteria | MelautPekan |
|---|---|
| Masalah nyata | Keselamatan nelayan perahu kecil dan biaya solar |
| Data publik, ≥ 500 baris, ≥ 24 periode | Open-Meteo: data harian sejak 1 Jan 2020 (lebih dari 2.500 hari, lebih dari 350 minggu) |
| Bisa diperbarui otomatis tanpa kunci | Ya, Open-Meteo gratis untuk pemakaian nonkomersial |
| Ambang keputusan dari sumber resmi | BMKG: risiko perahu nelayan pada angin > 15 knot dan gelombang > 1,25 m |

## Pengguna
Nelayan perahu kecil dan kelompok usaha bersama (KUB) nelayan di pesisir Kota Semarang (Tambak Lorok, Mangunharjo,
Tugu) yang berangkat dan pulang di hari yang sama.

## Keputusan (satu kalimat)
**Setiap Senin pagi, nelayan memutuskan hari apa saja melaut minggu ini dan berapa hari solar yang disiapkan:
(A) melaut, (B) melaut terbatas dekat pantai, atau (C) tidak melaut, untuk setiap hari.**

## Empat pertanyaan
Satuan yang sama untuk keempatnya: **status harian (Laik / Waspada / Bahaya) dan jumlah hari laik per minggu**
di titik perairan depan Tambak Lorok.

| Jenis | Pertanyaan | Dijawab oleh |
|---|---|---|
| Deskriptif | Berapa hari laik per minggu dan per bulan sejak 2020, berapa lama rentetan hari buruk, dan apakah minggu terakhir lebih buruk daripada biasanya? | `sql/deskriptif/D1`–`D5` |
| Diagnostik | Mengapa ada minggu buruk: karena musim angin, arah angin, atau karena angin atau gelombang? | `sql/diagnostik/G1`–`G3` |
| Prediktif | Berapa hari laik minggu ini, bila data lengkap baru tersedia sampai dua minggu lalu? | `model/latih.py` |
| Preskriptif | Hari apa saja melaut dan untuk berapa hari solar disiapkan Senin ini? | `preskriptif/jadwal.py` |

Jawaban deskriptif menjadi pembanding (klimatologi) bagi model; jawaban diagnostik (musim) menjadi fitur musiman model;
prakiraan harian dan model menjadi masukan aturan preskriptif.
