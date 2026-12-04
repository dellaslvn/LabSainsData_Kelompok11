/* Pengaturan HargaPekan. Isi sebelum dipasarkan. */
window.CONFIG = {
  product: "HargaPekan",
  waNumber: "",
  metaPixelId: "",
  ga4Id: "",

  /* Lima komoditas sesuai batasan proyek (laporan Week 1, bagian 13).
     dayaSimpan: perkiraan hari bahan masih layak pakai bila disimpan wajar (asumsi awal, bisa diubah pengguna di aplikasi).
     kebutuhan: contoh kebutuhan per minggu satu usaha makanan kecil (asumsi, ubah di aplikasi). */
  commodities: [
    { id: "cabai", name: "Cabai merah", unit: "kg", dayaSimpan: 5, kebutuhan: 4, color: "#dc2626" },
    { id: "bawangmerah", name: "Bawang merah", unit: "kg", dayaSimpan: 30, kebutuhan: 5, color: "#9333ea" },
    { id: "bawangputih", name: "Bawang putih", unit: "kg", dayaSimpan: 60, kebutuhan: 3, color: "#64748b" },
    { id: "telur", name: "Telur ayam ras", unit: "kg", dayaSimpan: 14, kebutuhan: 10, color: "#d97706" },
    { id: "minyak", name: "Minyak goreng", unit: "liter", dayaSimpan: 180, kebutuhan: 8, color: "#ca8a04" }
  ],

  /* Ambang keputusan (usulan kelompok) */
  naikBatas: 0.05,    // perkiraan naik >= 5% dalam 2 minggu
  turunBatas: -0.05,  // perkiraan turun <= -5%
  maksMingguStok: 3,  // stok tambahan paling banyak untuk 3 minggu

  /* Hari besar untuk analisis diagnostik. Tanggal Idulfitri dan Iduladha 2026 adalah perkiraan;
     sesuaikan dengan ketetapan pemerintah. */
  hariBesar: [
    { d: "2025-03-31", n: "Idulfitri 2025" }, { d: "2025-06-06", n: "Iduladha 2025" }, { d: "2025-12-25", n: "Natal 2025" },
    { d: "2026-03-20", n: "Idulfitri 2026" }, { d: "2026-05-27", n: "Iduladha 2026" }, { d: "2026-12-25", n: "Natal 2026" }
  ],

  plans: [
    { name: "Pantau", price: 0, period: "", items: ["5 komoditas", "Grafik harga dan rata-rata bergerak", "Perkiraan arah harga 2 minggu"] },
    { name: "Dapur", price: 25000, period: "/bulan", items: ["Rekomendasi belanja setiap Senin via WhatsApp", "Pengingat lonjakan harga menjelang hari besar", "Komoditas tambahan sesuai menu"], featured: true },
    { name: "Katering", price: 69000, period: "/bulan", items: ["Hingga 15 komoditas", "Perbandingan harga pasar dengan harga pemasok Anda", "Rekap bulanan penghematan"] }
  ]
};
