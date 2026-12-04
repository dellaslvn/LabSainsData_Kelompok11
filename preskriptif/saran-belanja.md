# Saran Belanja dan Uji Aturan

Skrip: [`saran_belanja.py`](saran_belanja.py). Keluaran terbaru: [`saran-belanja.csv`](saran-belanja.csv) (diperbarui otomatis tiap Senin), uji: [`uji-aturan.csv`](uji-aturan.csv), pemilihan ambang: [`pemilihan-ambang.csv`](pemilihan-ambang.csv).

## Batasan nyata
| Batasan | Nilai | Sumber |
|---|---|---|
| Daya simpan | cabai 7 hari, bawang merah 14, telur 21, bawang putih 30, minyak goreng curah 120 | NMSU Extension Guide E-118 (mengacu USDA FoodKeeper), batas bawah karena suhu Semarang |
| Stok maksimal | 3 minggu kebutuhan | modal dan ruang simpan warung kecil |
| Stok hanya bila | daya simpan ≥ 14 hari | bahan harus masih layak sampai minggu berikutnya |

## Aturan
`g` = rata-rata perkiraan regresi minggu ini dan minggu depan ÷ harga minggu dasar − 1.
- `g ≥ ambang` dan daya simpan ≥ 14 hari → **A**: beli untuk min(daya simpan ÷ 7, 3) minggu.
- `g ≥ ambang` tetapi daya simpan < 14 hari → **B**, siapkan anggaran sampai batas atas.
- `g ≤ −ambang` → **C**: beli separuh di hari pasar pertama, separuh di hari pasar terakhir minggu itu.
- lainnya → **B**.

Ambang dipilih dari {2%, 3%, 5%} pada validasi Jan–Jun 2026 (terpilih 3%); aturan hanya diaktifkan untuk bahan yang hemat di validasi (telur dan minyak goreng).

## Hasil uji pada harga harian sebenarnya (Jul–Nov 2026)
Dibanding kebiasaan "beli kebutuhan 1 minggu setiap Senin":

| Bahan | Aturan aktif | Hemat |
|---|---|---|
| Telur ayam ras | ya | −0,31% (lebih mahal) |
| Minyak goreng curah | ya | 0,00% |
| Bawang merah, bawang putih, cabai | tidak | 0% (sama dengan kebiasaan) |

**Kesimpulan jujur**: untuk lima bahan ini, menimbun berdasarkan perkiraan harga hampir tidak menghemat biaya. Saran utama sistem adalah **beli seperlunya** dan **siapkan anggaran** sesuai batas atas perkiraan, dengan peringatan saat harga jauh di atas rata-rata 52 minggu.
