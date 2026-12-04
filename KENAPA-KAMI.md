# KENAPA-KAMI.md (final)

Pertanyaan: **mengapa nelayan perlu MelautPekan, padahal sudah ada BMKG Maritim, aplikasi Laut Nusantara, dan
pengalaman nelayan sendiri?**

## Alternatif yang sudah ada
Dicek 4 Desember 2026. Rincian di [01-riset/riset-kreatif.md](01-riset/riset-kreatif.md).

| Alternatif | Biaya | Kelebihan | Kelemahan dan celah |
|---|---|---|---|
| Pengalaman dan tanda alam | Rp0 | Sudah dipercaya, tidak perlu alat | Tidak memperkirakan 7 hari ke depan; tidak menghitung solar |
| [BMKG Maritim](https://maritim.bmkg.go.id), peringatan dini | Gratis | Resmi, mencakup seluruh perairan | Per wilayah perairan luas, bukan jadwal per kampung; tanpa rencana solar |
| Aplikasi Laut Nusantara (KKP dan XL Axiata) | Gratis | Cuaca pada koordinat, status aman/waspada/bahaya, perkiraan bahan bakar, peta ikan | Harus dipasang dan dibuka setiap hari; tanpa riwayat dan penjelasan musim per lokasi |

## Alasan MelautPekan dibuat (dengan bukti dari sistem)
- **Satu keputusan untuk seminggu**: jadwal 7 hari dan jumlah hari solar disusun Senin pagi dan dapat dikirim ke WhatsApp
  (`preskriptif/jadwal.py`, alur langganan di dasbor).
- **Penjelasan yang tidak diberikan alternatif** (diagnostik): pada data 1 Jan 2020 s.d. 28 Nov 2026, hari laik pada
  musim Barat 91,3%, sedangkan musim Timur dan Peralihan II 100%; angin adalah penyebab utama hari tidak laik
  (`sql/hasil/G1-musim.csv`, `sql/hasil/G3-penyebab.csv`).
- **Diuji terbuka**: semua angka bisa dihitung ulang dari query dan skrip, termasuk kapan sistem tidak lebih baik dari cara
  sederhana (`model/hasil-evaluasi.md`, `preskriptif/uji-aturan.csv`).
- **Berjalan sendiri**: data diperbarui otomatis tiap Senin 05.00 WIB dan tercatat di `log/pembaruan.md`.

## Yang ditemukan dan mengubah klaim
- Klaim awal "membantu nelayan sepanjang tahun" **dibatalkan**. Data menunjukkan 98% hari di titik pengamatan laik untuk
  perahu nelayan. Di luar musim Barat, aturan sederhana "siapkan solar untuk 7 hari" justru lebih tepat daripada model
  (uji 52 minggu: total selisih 13 hari trip vs 20 hari trip, `preskriptif/uji-aturan.csv` per 4 Des 2026).
- Nilai utama diganti menjadi **jadwal harian pada Desember–Maret**, ketika hari tidak laik benar-benar muncul.

## Kapan alternatif lebih baik
- Nelayan yang sudah membuka **Laut Nusantara** setiap pagi → manfaat tambahan MelautPekan kecil.
- Ada **peringatan dini BMKG** untuk perairan utara Jawa Tengah → ikuti BMKG, bukan dasbor ini.
- **Juni–November** → hampir semua hari laik; tidak perlu sistem untuk memutuskan.
- Kapal di atas perahu kecil (tongkang, kapal besar) → ambangnya berbeda; dasbor ini tidak berlaku.
