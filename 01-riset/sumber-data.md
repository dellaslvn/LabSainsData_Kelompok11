# Sumber Data

Dicek 4 Desember 2026. Semua sumber publik; tidak ada data pribadi.

| Sumber | Isi yang dipakai | Rentang dan frekuensi | Lisensi dan syarat | Cara ambil |
|---|---|---|---|---|
| [Open-Meteo Marine Weather API](https://open-meteo.com/en/docs/marine-weather-api) | Tinggi gelombang maksimum harian, gelombang angin, alun, periode, arah | Reanalisis ERA5-Ocean (Copernicus/ECMWF) sejak 1940, jeda sekitar 5 hari; prakiraan 7 hari | CC BY 4.0; tanpa kunci untuk nonkomersial | `etl/ambil.py`, model `era5_ocean`, `cell_selection=sea` |
| [Open-Meteo Historical Weather API](https://open-meteo.com/en/docs/historical-weather-api) | Angin maksimum 10 m (knot), hembusan, arah angin dominan, hujan harian | Reanalisis ERA5, harian | CC BY 4.0 | `etl/ambil.py`, `wind_speed_unit=kn` |
| [Open-Meteo Forecast API](https://open-meteo.com/en/docs) | Prakiraan angin dan hujan 7 hari | Diperbarui beberapa kali sehari | CC BY 4.0 | `etl/ambil.py` |
| BMKG, peringatan dini gelombang tinggi | Ambang risiko pelayaran: perahu nelayan angin > 15 knot dan gelombang > 1,25 m | Dicantumkan pada setiap peringatan dini | Informasi publik | Dicatat di tabel `ambang` (`etl/bersihkan.sql`) |
| Pertamina, daftar harga BBM | Solar subsidi Rp6.800 per liter (tidak berubah sejak 2 Sep 2026) | Dicek 4 Des 2026 | Informasi publik | Nilai awal kalkulator di dasbor |
| BMKG, pembagian musim angin | Barat (Des–Feb), Peralihan I (Mar–Mei), Timur (Jun–Agu), Peralihan II (Sep–Nov) | Tetap | Informasi publik | Tabel `musim` |

Titik pengamatan: lintang −6,90, bujur 110,42 (Laut Jawa sekitar 6 km di utara Tambak Lorok). Open-Meteo memilih sel
model terdekat; koordinat sel yang benar-benar dipakai tercatat di berkas JSON mentah (`data/mentah/`, tidak di-commit).

## Keterbatasan
- ERA5-Ocean beresolusi sekitar 0,5 derajat; halaman Open-Meteo menyatakan akurasi di wilayah pesisir terbatas.
- Angin adalah angin rata-rata 10 m dari model, bukan pengukuran di perahu.
- Prakiraan harian berasal dari model berbeda dengan riwayat (reanalisis); sejak 4 Des 2026 setiap prakiraan diarsipkan di
  `data/arsip/arsip_prakiraan.csv` agar ketepatannya bisa dinilai.
