# Hasil Evaluasi Model

Skrip: [`model/latih.py`](latih.py). Hasil lengkap: [`evaluasi.csv`](evaluasi.csv), evaluasi ulang mingguan: [`evaluasi-ulang.csv`](evaluasi-ulang.csv).

## Pengaturan
- **Target**: harga rata-rata mingguan (Rp/kg) tiap bahan; horizon 1 = minggu Senin keputusan, horizon 2 = minggu berikutnya.
- **Pembagian menurut waktu (tidak diacak)**: latih = minggu target s.d. **31 Des 2025**; validasi = **1 Jan–30 Jun 2026** (memilih model per bahan); uji = **1 Jul 2026–30 Nov 2026** (22 minggu, tidak dipakai melatih maupun memilih).
- **Baseline**: "sama dengan minggu lalu" (harga rata-rata minggu dasar).
- **Model**: regresi linear (ridge kecil) pada log-perubahan harga dengan fitur momentum 1 dan 2 minggu, selisih terhadap rata-rata 8 minggu, minggu target menjelang hari besar (kalender SKB), dan curah hujan 14 hari (ERA5).
- **Metrik**: MAE dalam Rp/kg dan MAPE.

## Hasil pada data uji, horizon 1 minggu
| Bahan | MAE baseline | MAE regresi | Pilihan validasi | Lebih baik di uji |
|---|---|---|---|---|
| Bawang merah | Rp850 | Rp796 | regresi | regresi (−6%) |
| Telur ayam ras | Rp581 | Rp510 | regresi | regresi (−12%) |
| Cabai merah keriting | Rp3.984 | Rp4.570 | regresi | **baseline** |
| Bawang putih | Rp152 | Rp171 | baseline | baseline |
| Minyak goreng curah | Rp67 | Rp89 | baseline | baseline |

Horizon 2 minggu memberi pola yang sama (lihat `evaluasi.csv`).

## Kesimpulan jujur
- Regresi lebih baik untuk **bawang merah dan telur**, sama atau lebih buruk untuk tiga bahan lain.
- Untuk **cabai**, regresi dipilih di validasi tetapi **kalah** di uji: kenaikan Sep–Okt 2026 terjadi tanpa hari besar, sehingga fitur hari besar tidak membantu. Galat cabai tetap besar (±Rp4.000/kg, sekitar 8%).
- Bawang putih dan minyak goreng hampir tidak berubah dari minggu ke minggu, sehingga "harga minggu lalu" sudah sangat tepat.

## Evaluasi ulang dan aturan tindak lanjut
Untuk setiap minggu uji, model dilatih ulang hanya dengan data sebelum minggu itu (`evaluasi-ulang.csv`). Aturan: **bila regresi kalah dari baseline dua minggu beruntun pada suatu bahan, bahan itu beralih ke baseline**. Pada pembaruan 4 Des 2026 aturan ini mengalihkan cabai dan telur ke baseline. Setiap pembaruan terjadwal menghitung ulang aturan ini dan mencatatnya di `log/pembaruan.md`.

## Pengecekan ulang
Satu angka dicek ulang secara terpisah: MAE baseline bawang putih horizon 1 di uji = Rp152 dihitung ulang dari `evaluasi-ulang-rinci.csv` (rata-rata |aktual − naif| 22 minggu). Catat nama anggota yang mengecek di `LOG-AI.md`.
