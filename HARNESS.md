# HARNESS

| Butir | Isi |
|---|---|
| Harness | Claude (Anthropic) di claude.ai, sesi kerja agentik berbasis Claude Code yang berjalan di server Anthropic, terhubung ke repo ini lewat GitHub |
| Dipakai oleh | Della Selviana (akun GitHub dellaslvn) |
| Biaya | Langganan Claude milik anggota; tidak ada biaya tambahan untuk repo |
| Agent Skills | Didukung (format SKILL.md). Daftar dan hasil periksa di [SKILL-TERPASANG.md](SKILL-TERPASANG.md) |
| Berkas instruksi | [AGENTS.md](AGENTS.md) |
| Bukti di GitHub | Commit pada cabang `melautpekan` memuat baris `Co-Authored-By: Claude` dan tautan sesi |

## Sambungan ke aplikasi lain
| Aplikasi | Cara | Uji | Dicek |
|---|---|---|---|
| Google Drive | Konektor MCP Google Drive | AI membaca dokumen "LabSainsData_Kelompok 11" (laporan Week 1) dan merangkum tiga rencana usaha terpilih | Isi rangkuman dicocokkan dengan dokumen oleh Della |
| GitHub Actions | Workflow `.github/workflows/perbarui.yml` | Push ke cabang `melautpekan` memicu pengambilan data Open-Meteo; hasil commit otomatis "Pembaruan data otomatis 2026-12-04 15:01 WIB" (2.524 hari laut dan cuaca) | Jumlah baris (2.524) dicocokkan dengan `sql/hasil/mutu.csv` |

## Catatan akun
Pekerjaan sesi ini di-commit dari akun dellaslvn. Sesuai aturan "akun sendiri", Keyra dan Augustinus perlu meng-commit bagian yang mereka kerjakan atau periksa (mis. memperbarui `00-admin/anggota.md` dan tafsiran) dari akun masing-masing.
