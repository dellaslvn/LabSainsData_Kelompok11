# Data dan Kamus Data

Folder ini disiapkan untuk tahap pengambilan sampel data pertama. Saat ini hanya berisi **templat**: baris contoh di setiap file hanya menunjukkan format dan harus dihapus sebelum diisi data asli.

| File | Produk | Sumber yang direncanakan |
|---|---|---|
| `template_ulasan.csv` | Ulasin | PRDECT-ID (Mendeley Data, CC BY 4.0) atau ulasan toko mitra |
| `template_harga.csv` | HargaPekan | PIHPS Nasional Bank Indonesia, Kota Semarang, pasar tradisional |
| `template_porsi.csv` | PorsiPas | Catatan harian warung mitra |

Setiap file dapat langsung diunggah di menu **Data** aplikasi masing-masing.

## Kamus data (rancangan)

### template_ulasan.csv

| Kolom | Tipe | Wajib | Keterangan |
|---|---|---|---|
| `tanggal` | tanggal (YYYY-MM-DD) | tidak | tanggal ulasan ditulis |
| `rating` | bilangan bulat 1–5 | tidak | bintang dari pembeli |
| `ulasan` | teks | ya | isi ulasan; nama akun pembeli dihapus |
| `kategori` | `kualitas` / `pengiriman` / `pelayanan` / `lainnya` | tidak | label manual hasil pemeriksaan anggota |

### template_harga.csv

| Kolom | Tipe | Wajib | Keterangan |
|---|---|---|---|
| `tanggal` | tanggal (YYYY-MM-DD) | ya | tanggal pencatatan harga |
| `komoditas` | teks | ya | Cabai merah, Bawang merah, Bawang putih, Telur ayam ras, atau Minyak goreng |
| `harga` | bilangan bulat (Rp) | ya | harga per kg atau per liter |

### template_porsi.csv

| Kolom | Tipe | Wajib | Keterangan |
|---|---|---|---|
| `tanggal` | tanggal (YYYY-MM-DD) | ya | hari penjualan |
| `menu` | teks | ya | nama menu |
| `dibuat` | bilangan bulat ≥ 0 | ya | porsi yang dibuat |
| `terjual` | bilangan bulat, ≤ `dibuat` | ya | porsi yang terjual |
| `hujan` | `ya` / `tidak` | tidak | cuaca siang hari |

## Catatan asal-usul data

Setiap data asli yang ditambahkan ke folder ini wajib dicatat di tabel berikut.

| File | Sumber | Tanggal diambil | Lisensi/izin | Diambil oleh | Catatan |
|---|---|---|---|---|---|
| - | - | - | - | - | belum ada data asli |
