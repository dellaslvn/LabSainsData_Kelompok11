# Produk Versi Uji Coba

Tiga website statis (HTML, CSS, dan JavaScript tanpa framework) yang dibangun dari tiga rencana usaha terpilih pada laporan Week 1. Semua bisa dibuka langsung di browser dan di-hosting gratis di GitHub Pages.

| Folder | Produk | Rencana usaha | Halaman |
|---|---|---|---|
| `ulasin/` | Ulasin, dasbor analitik ulasan | No. 3 | `index.html` (landing), `app.html` (dasbor) |
| `hargapekan/` | HargaPekan, pemantau harga bahan baku | No. 4 | `index.html`, `app.html` |
| `porsipas/` | PorsiPas, prakiraan porsi harian | No. 2 | `index.html`, `app.html` |
| `_shared/` | Komponen bersama | - | `base.css`, `kit.js`, `plans.js` |

Setiap folder produk berisi `config.js` (pengaturan dan harga usulan), `sample.js` (data contoh atau simulasi), `app.js` (logika analitik), dan `style.css` (gaya visual produk).

## Alur aplikasi

Setiap dasbor punya lima menu yang sama:

| Menu | Pertanyaan | Isi |
|---|---|---|
| Data | Data apa yang dipakai? | Isi manual, unggah CSV, pemeriksaan awal (kelengkapan, data ganda, nilai tidak wajar), ekspor CSV |
| Deskriptif | Apa yang terjadi? | Ringkasan angka dan grafik |
| Diagnostik | Mengapa terjadi? | Perbandingan antarkelompok dan pola |
| Prediktif | Apa yang mungkin terjadi? | Model, evaluasi terhadap pembanding sederhana, dan perkiraan |
| Preskriptif | Apa yang sebaiknya dilakukan? | Keputusan A/B/C sesuai laporan Week 1, beserta alasan dan rumusnya |

## Metode per produk

### Ulasin

- **Pengolahan teks:** huruf kecil, normalisasi singkatan (gak → tidak, brg → barang), pembuangan kata umum, penggabungan negasi (tidak_sesuai).
- **Sentimen:** dari rating (1–2 negatif, 3 netral, 4–5 positif). Ulasan tanpa rating ditebak dengan Naive Bayes yang dilatih dari ulasan berating.
- **Kategori keluhan:** label awal dari kata kunci di `config.js`. Setelah pengguna memeriksa minimal 10 label manual (minimal 3 label di 2 kategori), Naive Bayes dilatih dari label manual dan dipakai untuk ulasan lain.
- **Evaluasi:** validasi silang 5 lipatan, dibandingkan dengan pembanding "tebak kelas terbanyak", dan matriks kebingungan.
- **Skor prioritas:** (bobot frekuensi × porsi keluhan + bobot dampak × rata-rata (5 − rating)/4 + bobot urgensi × porsi keluhan mendesak) ÷ total bobot. Bobot awal 50:30:20, bisa diubah.
- **CSV:** kolom `ulasan`/`review`/`teks`/`customer review`, opsional `rating`/`customer rating`, `tanggal`, `kategori`.

### HargaPekan

- **Deskriptif:** harga harian, rata-rata bergerak 6 dan 26 hari tercatat (≈ 7 dan 30 hari kalender), perubahan 7 hari, selisih dari rata-rata 30 hari.
- **Diagnostik:** indeks musiman bulanan, perubahan 0–21 hari sebelum hari besar dibanding 36–56 hari sebelumnya, musim hujan (Nov–Mar) vs kemarau (Jun–Sep), lonjakan mingguan ≥ 10%, volatilitas (simpangan baku perubahan mingguan).
- **Prediktif:** rata-rata harga mingguan; pemulusan eksponensial Holt dengan α dan β dicari lewat grid search. Uji mundur 8 minggu terakhir; Holt hanya dipakai bila MAPE-nya lebih kecil dari model naif (harga minggu lalu).
- **Preskriptif:** naik ≥ 5% dan daya simpan ≥ 14 hari → A (stok untuk min(daya simpan, 3 minggu)); naik tetapi cepat rusak → B; turun ≤ −5% → C (beli 2–3 hari). Bila ada hari besar dalam 4 minggu dan riwayat minimal 2 hari besar menunjukkan kenaikan ≥ 5%, kenaikan historis itu dipakai sebagai arah.
- **CSV:** format panjang (`tanggal, komoditas, harga`), lebar (`tanggal` + satu kolom per komoditas), atau seperti ekspor PIHPS (kolom pertama komoditas, kolom berikutnya tanggal).

### PorsiPas

- **Diagnostik:** rata-rata terjual dan persentase sisa per hari, masa kuliah vs libur kuliah vs libur nasional, hujan vs tidak.
- **Prediktif:** regresi linear berganda per menu: terjual ~ hari (Senin sebagai pembanding) + libur kuliah + libur nasional + hujan + tren, dengan regularisasi ringan. Diuji pada 14 hari terakhir (MAE) dibanding cara sederhana "sama dengan hari yang sama minggu lalu".
- **Preskriptif:** model newsvendor. q = μ + z·σ dengan z = Φ⁻¹((harga − modal) ÷ harga). Lalu q dikurangi sampai perkiraan sisa ≤ target (awal 10%) dan dibatasi kapasitas dapur. Keputusan: tambah bila q > 105% produksi terakhir, kurangi bila < 95%.
- **Keterbatasan:** pada hari habis, permintaan sebenarnya tidak tercatat penuh (data tersensor). Aplikasi memberi tanda bila hari habis > 20%.
- **CSV:** `tanggal, menu, dibuat, terjual`, opsional `hujan` (ya/tidak).

## Tampilan HP, tablet, dan PC

| Layar | Lebar | Navigasi | Isi |
|---|---|---|---|
| HP | di bawah 768px | menu bawah (5 ikon) | satu kolom, tabel berubah jadi kartu |
| Tablet/iPad | 768–1179px | rel ikon di kiri | dua kolom |
| PC | 1180px ke atas | sidebar penuh dengan keterangan analitik | dua sampai empat kolom |

Gaya visual tiap produk: Ulasin seperti kertas catatan penjual (biru tinta dan stabilo kuning), HargaPekan seperti papan harga pasar (hijau daun), PorsiPas seperti nota dapur (oranye sambal).

## Validasi isian

Semua form memakai `Kit.validate` di `_shared/kit.js`:

| Atribut | Arti |
|---|---|
| `required` | wajib diisi |
| `data-type="int"` / `"dec"` | hanya angka (bulat atau desimal), menerima format Indonesia seperti 12.500 |
| `min`, `max`, `minlength`, `maxlength` | batas nilai dan panjang |
| `data-type="date"` | tanggal valid |
| `data-lte="#idLain"` | nilai tidak boleh melebihi isian lain (misalnya terjual ≤ dibuat, modal ≤ harga jual) |

## Sebelum dipasarkan

Isi di `config.js` tiap produk:

```js
waNumber: "6281234567890",   // nomor WhatsApp tim, kode negara tanpa +
metaPixelId: "",             // ID Meta Pixel (opsional)
ga4Id: ""                    // ID Google Analytics 4 (opsional)
```

Parameter UTM di tautan (misalnya `?utm_source=instagram&utm_medium=paid&utm_campaign=uji1`) disimpan di browser dan ditambahkan ke pesan WhatsApp sebagai sumber kunjungan. Harga paket di `config.js` masih **harga usulan**.

## Catatan versi uji coba

- Data disimpan di `localStorage` browser masing-masing; belum ada server atau database. Pemindahan ke sistem database kelompok direncanakan setelah satu rencana usaha dipilih.
- Tanggal libur nasional 2026, tanggal hari besar 2026, dan rentang libur kuliah di `config.js` sebagian masih perkiraan atau contoh. Sesuaikan dengan SKB Menteri dan kalender akademik resmi Undip.
- Daya simpan, kebutuhan per minggu, harga jual, modal, dan kapasitas adalah asumsi awal yang bisa diubah pengguna di menu Data.
