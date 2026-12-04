/* Data SIMULASI HargaPekan.
   PENTING: angka di bawah dibangkitkan secara acak oleh program (berbiji tetap) dengan pola musiman buatan,
   hanya untuk mencoba aplikasi. Ini BUKAN data PIHPS Bank Indonesia dan BUKAN harga asli Kota Semarang.
   Untuk analisis sungguhan, unduh data dari bi.go.id/hargapangan lalu unggah di menu Data. */
window.makeSamplePrices = function () {
  const K = Kit, r = K.rng(2026);
  const base = { cabai: 42000, bawangmerah: 34000, bawangputih: 37000, telur: 28500, minyak: 17800 };
  const vol = { cabai: 0.035, bawangmerah: 0.018, bawangputih: 0.008, telur: 0.01, minyak: 0.004 };
  const seas = { cabai: [0.25, 0.2, 0.05, -0.05, -0.1, -0.12, -0.1, -0.05, 0, 0.05, 0.12, 0.22], bawangmerah: [0.05, 0.08, 0.1, 0, -0.05, -0.08, -0.06, -0.04, 0, 0.02, 0.03, 0.05], bawangputih: [0, 0, 0.02, 0.01, 0, -0.01, -0.02, -0.01, 0, 0, 0.01, 0.01], telur: [0.03, 0, 0.04, 0.02, -0.02, -0.03, -0.02, -0.02, -0.01, 0, 0.02, 0.06], minyak: [0, 0, 0.01, 0.01, 0, 0, 0, 0, 0, 0, 0, 0.01] };
  const fest = (window.CONFIG.hariBesar || []).map((h) => K.parseDate(h.d));
  const out = [], start = new Date(2025, 0, 1), end = K.addDays(new Date(), -1);
  const dev = {}; Object.keys(base).forEach((k) => { dev[k] = 0; });
  for (let d = new Date(start); d <= end; d = K.addDays(d, 1)) {
    const days = (d - start) / 864e5;
    Object.keys(base).forEach((k) => {
      dev[k] = dev[k] * 0.97 + vol[k] * K.gauss(r);
      let f = 0; fest.forEach((h) => { const dd = (h - d) / 864e5; if (dd >= 0 && dd <= 21) f += (k === "minyak" ? 0.01 : k === "bawangputih" ? 0.02 : 0.08) * (1 - dd / 21); });
      const trend = 1 + days / 365 * (k === "minyak" ? 0.04 : 0.025);
      const p = base[k] * trend * (1 + seas[k][d.getMonth()] + dev[k] + f);
      if (d.getDay() !== 0) out.push({ d: K.iso(d), k, p: Math.round(p / 50) * 50 });
    });
  }
  return out;
};
