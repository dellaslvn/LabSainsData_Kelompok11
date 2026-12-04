/* Data SIMULASI PorsiPas.
   PENTING: catatan di bawah dibangkitkan program (berbiji tetap) dengan pola buatan
   (hari, libur kuliah, libur nasional, hujan) hanya untuk mencoba aplikasi.
   Ini BUKAN catatan warung mitra mana pun. Kelompok belum memiliki mitra usaha. */
window.makeSampleSales = function (isLibur) {
  const K = Kit, r = K.rng(1107), out = [];
  const base = { m1: 78, m2: 55, m3: 40 }, dow = [0, 1.08, 1.02, 1, 1.05, 0.92, 0.7];
  const made = { m1: 85, m2: 60, m3: 45 };
  const end = K.addDays(new Date(), -1), start = K.addDays(end, -7 * 26);
  for (let d = new Date(start); d <= end; d = K.addDays(d, 1)) {
    if (d.getDay() === 0) continue; // warung tutup hari Minggu
    const L = isLibur(K.iso(d)), hujan = r() < (([10, 11, 0, 1, 2].includes(d.getMonth())) ? 0.45 : 0.15);
    Object.keys(base).forEach((m) => {
      if (L.nasional && r() < 0.6) return; // sering tutup saat libur nasional
      const mu = base[m] * dow[d.getDay()] * (L.kuliah ? 0.55 : 1) * (L.nasional ? 0.6 : 1) * (hujan ? (m === "m3" ? 0.95 : 0.82) : 1);
      const demand = Math.max(0, Math.round(mu + K.gauss(r) * mu * 0.13));
      // kebiasaan pemilik: membuat jumlah yang hampir sama setiap hari, sedikit menyesuaikan saat libur kuliah
      const dib = Math.round((made[m] * (L.kuliah ? 0.75 : 1) + K.gauss(r) * 4) / 5) * 5;
      out.push({ d: K.iso(d), m, dibuat: dib, terjual: Math.min(dib, demand), hujan });
    });
  }
  return out;
};
