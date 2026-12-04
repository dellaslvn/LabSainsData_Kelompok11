/* Pengaturan Ulasin. Isi sebelum dipasarkan. */
window.CONFIG = {
  product: "Ulasin",
  waNumber: "",      // nomor WhatsApp tim, kode negara tanpa +, contoh "6281234567890"
  metaPixelId: "",   // ID Meta Pixel (opsional)
  ga4Id: "",         // ID Google Analytics 4, contoh "G-XXXXXXX" (opsional)

  /* Tiga kategori keluhan awal sesuai batasan proyek (laporan Week 1, bagian 13)
     beserta kata kunci untuk pelabelan otomatis awal. Label otomatis wajib diperiksa manual. */
  categories: {
    kualitas: {
      label: "Kualitas produk", decision: "A", color: "#2563eb",
      words: ["kualitas", "bahan", "rusak", "cacat", "jahitan", "tipis", "ukuran", "warna", "beda", "sesuai", "palsu", "ori", "original", "kw", "luntur", "sobek", "mati", "error", "berfungsi", "retak", "bau", "kekecilan", "kebesaran", "foto", "gambar", "awet", "jelek", "murahan", "kurang", "pecah", "bocor", "kadaluarsa", "expired", "basi", "kusut", "noda", "patah", "lecet"]
    },
    pengiriman: {
      label: "Pengemasan dan pengiriman", decision: "B", color: "#d97706",
      words: ["kirim", "dikirim", "pengiriman", "kurir", "paket", "packing", "packaging", "kemasan", "dikemas", "bubble", "wrap", "lama", "telat", "terlambat", "ekspedisi", "sampai", "datang", "penyok", "dus", "kardus", "resi", "ongkir", "nyasar", "hilang", "basah", "lambat", "kilat", "cepat"]
    },
    pelayanan: {
      label: "Pelayanan penjual", decision: "C", color: "#db2777",
      words: ["penjual", "seller", "admin", "chat", "respon", "respons", "fast", "slow", "balas", "dibalas", "ramah", "jutek", "komplain", "retur", "refund", "cs", "pelayanan", "layanan", "tanggapan", "toko", "owner", "kecewa", "tanggung", "jawab", "dicuekin", "cuek", "sopan", "ganti", "tukar"]
    }
  },
  /* Kata yang menandakan keluhan mendesak (dipakai untuk skor urgensi) */
  urgentWords: ["rusak", "pecah", "hilang", "tidak sampai", "palsu", "penipuan", "tipu", "basi", "bocor", "kadaluarsa", "expired", "berbahaya", "refund", "retur", "patah", "kosong", "salah kirim"],

  /* Harga usulan, bisa diubah kelompok */
  plans: [
    { name: "Coba", price: 0, period: "", items: ["Hingga 300 ulasan per analisis", "Empat jenis analitik", "Ekspor CSV berlabel"] },
    { name: "Toko", price: 39000, period: "/bulan", items: ["Hingga 5.000 ulasan per bulan", "Laporan prioritas mingguan via WhatsApp", "Pelabelan ulang dibantu tim"], featured: true },
    { name: "Toko Plus", price: 99000, period: "/bulan", items: ["Hingga 3 toko", "Model kategori dilatih khusus dari label toko", "Sesi review bulanan bersama tim"] }
  ]
};
