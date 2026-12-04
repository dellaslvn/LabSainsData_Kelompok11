/* Pengaturan dasbor MelautPekan. Tidak ada kunci rahasia di berkas ini.
   Isi nomor WhatsApp dan tujuan pembayaran tim sebelum menerima pelanggan sungguhan. */
window.CONFIG = {
  produk: "MelautPekan",
  waNumber: "",            // nomor WhatsApp tim, kode negara tanpa +, contoh "6281234567890"
  pembayaran: {
    qrisGambar: "",        // URL gambar QRIS statis usaha, mis. "img/qris.png"
    bank: "",              // contoh "BRI"
    noRekening: "",
    atasNama: ""
  },

  /* Nilai awal kalkulator solar. Liter per trip berbeda tiap perahu: ini hanya isian awal, ubah di dasbor. */
  literPerTripAwal: 10,

  /* Harga usulan kelompok, belum diuji ke calon pengguna */
  paket: [
    { id: "pantau", nama: "Pantau", harga: 0, periode: "",
      isi: ["Jadwal 7 hari di dasbor", "Riwayat dan penyebab hari buruk", "Kalkulator solar"] },
    { id: "kabar", nama: "Kabar Senin", harga: 10000, periode: "/bulan per perahu", unggulan: true,
      isi: ["Semua fitur Pantau", "Jadwal dikirim ke WhatsApp tiap Senin 05.00 WIB", "Unduh jadwal (CSV) dan cetak"] },
    { id: "kub", nama: "Kelompok (KUB)", harga: 50000, periode: "/bulan",
      isi: ["Semua fitur Kabar Senin", "Hingga 15 perahu dalam satu kelompok", "Rekap bulanan hari melaut dan solar"] }
  ]
};
