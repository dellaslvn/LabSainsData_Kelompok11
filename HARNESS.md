# HARNESS

| Butir | Isi |
|---|---|
| Harness | Claude (Anthropic) di claude.ai, sesi kerja agentik berbasis Claude Code yang berjalan di server Anthropic, terhubung ke repo ini lewat GitHub |
| Dipakai oleh | Della Selviana (akun GitHub dellaslvn) |
| Biaya | Langganan Claude milik anggota; tidak ada biaya tambahan untuk repo |
| Agent Skills | Didukung (format SKILL.md). Daftar dan hasil periksa di [SKILL-TERPASANG.md](SKILL-TERPASANG.md) |
| Berkas instruksi | [AGENTS.md](AGENTS.md) |
| Bukti di GitHub | Commit pada cabang `tugas-final` memuat baris `Co-Authored-By: Claude` dan tautan sesi |

## Sambungan ke aplikasi lain
| Aplikasi | Cara | Uji | Dicek |
|---|---|---|---|
| Google Drive | Konektor MCP Google Drive | AI membaca dokumen "LabSainsData_Kelompok 11" (laporan Week 1) dan merangkum tiga rencana usaha terpilih | Isi rangkuman dicocokkan dengan dokumen oleh Della |
| GitHub Actions | Workflow `.github/workflows/perbarui.yml` | Push memicu pengambilan data PIHPS; hasil commit otomatis "Pembaruan data otomatis 2026-12-04 12:45 WIB" | Jumlah baris (16.065) dicocokkan dengan `sql/hasil/mutu.csv` |

## Catatan akun
Pekerjaan sesi ini di-commit dari akun dellaslvn. Sesuai aturan "akun sendiri", Keyra dan Augustinus perlu meng-commit bagian yang mereka kerjakan atau periksa (mis. memperbarui `00-admin/anggota.md` dan tafsiran) dari akun masing-masing.
