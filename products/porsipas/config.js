/* Pengaturan PorsiPas. Isi sebelum dipasarkan. */
window.CONFIG = {
  product: "PorsiPas",
  waNumber: "",
  metaPixelId: "",
  ga4Id: "",

  /* Menu awal (contoh, bisa diubah pengguna di aplikasi) */
  menus: [
    { id: "m1", name: "Nasi ayam geprek", harga: 15000, hpp: 9000, kapasitas: 120 },
    { id: "m2", name: "Nasi telur balado", harga: 11000, hpp: 6000, kapasitas: 90 },
    { id: "m3", name: "Nasi sayur lodeh", harga: 9000, hpp: 5000, kapasitas: 70 }
  ],
  targetSisa: 0.10, // target awal sisa makanan di bawah 10% (laporan Week 1, bagian 10)

  /* Hari libur nasional 2025–2026. Sebagian tanggal 2026 adalah perkiraan; sesuaikan dengan SKB Menteri. */
  liburNasional: [
    "2025-01-01", "2025-01-27", "2025-01-29", "2025-03-29", "2025-03-31", "2025-04-01", "2025-04-18", "2025-05-01", "2025-05-12", "2025-05-29", "2025-06-01", "2025-06-06", "2025-06-27", "2025-08-17", "2025-09-05", "2025-12-25",
    "2026-01-01", "2026-01-16", "2026-02-17", "2026-03-19", "2026-03-20", "2026-03-21", "2026-04-03", "2026-05-01", "2026-05-14", "2026-05-27", "2026-05-31", "2026-06-01", "2026-06-16", "2026-08-17", "2026-08-25", "2026-12-25"
  ],
  /* Rentang libur kuliah. CONTOH saja; ganti dengan kalender akademik resmi Undip di menu Data. */
  liburKuliah: [
    { from: "2025-06-23", to: "2025-08-24", n: "Libur semester genap 2024/2025 (contoh)" },
    { from: "2025-12-22", to: "2026-01-04", n: "Libur akhir tahun (contoh)" },
    { from: "2026-01-19", to: "2026-02-15", n: "Libur semester gasal 2025/2026 (contoh)" },
    { from: "2026-06-22", to: "2026-08-23", n: "Libur semester genap 2025/2026 (contoh)" },
    { from: "2026-12-21", to: "2027-01-03", n: "Libur akhir tahun (contoh)" }
  ],

  plans: [
    { name: "Warung", price: 0, period: "", items: ["Hingga 3 menu", "Catatan porsi harian dan sisa", "Saran porsi besok"] },
    { name: "Dapur", price: 29000, period: "/bulan", items: ["Hingga 15 menu", "Pengingat isi catatan setiap malam via WhatsApp", "Rekap sisa makanan mingguan"], featured: true },
    { name: "Katering", price: 79000, period: "/bulan", items: ["Beberapa cabang atau dapur", "Saran porsi per pesanan rutin", "Sesi evaluasi bulanan bersama tim"] }
  ]
};
