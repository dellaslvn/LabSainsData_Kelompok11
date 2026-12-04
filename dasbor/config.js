/* Pengaturan dasbor HargaPekan. Tidak ada kunci rahasia di berkas ini.
   Isi nomor WhatsApp dan tujuan pembayaran tim sebelum menerima pelanggan sungguhan. */
window.CONFIG = {
  product: "HargaPekan",
  waNumber: "",            // nomor WhatsApp tim, kode negara tanpa +, contoh "6281234567890"
  pembayaran: {
    // Tujuan pembayaran milik tim. Biarkan kosong bila belum ada; halaman pembayaran akan memberi tahu.
    qrisGambar: "",        // URL gambar QRIS statis usaha (mis. "img/qris.png")
    bank: "",              // contoh "BRI"
    noRekening: "",
    atasNama: ""
  },
  metaPixelId: "",
  ga4Id: "",

  /* Kebutuhan per minggu contoh warung makan kecil (kg). Pengguna bisa mengubahnya di menu Saran belanja. */
  kebutuhanAwal: { CMK: 3, BMS: 4, BPS: 2, TAR: 10, MGC: 8 },

  /* Harga usulan kelompok (belum diuji ke pasar) */
  plans: [
    { id: "gratis", name: "Pantau", price: 0, period: "", items: ["Harga 5 bahan dan grafik mingguan", "Perkiraan harga 2 minggu", "Saran belanja minggu ini"] },
    { id: "dapur", name: "Dapur", price: 25000, period: "/bulan", featured: true,
      items: ["Semua fitur Pantau", "Rencana belanja tersimpan dan unduh CSV", "Pengingat saran tiap Senin via WhatsApp"] },
    { id: "katering", name: "Katering", price: 69000, period: "/bulan",
      items: ["Semua fitur Dapur", "Hingga 3 lokasi dapur", "Rekap bulanan biaya bahan"] }
  ]
};
