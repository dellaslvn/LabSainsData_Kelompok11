/* Menampilkan kartu paket harga dari CONFIG.plans di elemen #plans,
   dan mengirim pilihan paket ke WhatsApp tim (event InitiateCheckout untuk pelacakan). */
(function () {
  const box = document.getElementById("plans"); if (!box || !window.CONFIG) return;
  const C = window.CONFIG, K = window.Kit;
  box.innerHTML = C.plans.map((p) =>
    '<div class="card price-card' + (p.featured ? " featured" : "") + '"><h3>' + K.esc(p.name) + '</h3><div class="price">' +
    (p.price ? K.rp(p.price) + '<small class="muted">' + p.period + "</small>" : "Gratis") + "</div><ul>" +
    p.items.map((i) => "<li>" + K.esc(i) + "</li>").join("") + "</ul>" +
    (p.price ? '<button class="btn" data-plan="' + K.esc(p.name) + '">Pilih ' + K.esc(p.name) + "</button>" : '<a class="btn soft" href="app.html">Mulai sekarang</a>') + "</div>"
  ).join("");
  document.addEventListener("click", (e) => {
    const b = e.target.closest("[data-plan]"); if (!b) return;
    const p = C.plans.find((x) => x.name === b.dataset.plan);
    K.track("InitiateCheckout", { value: p.price, currency: "IDR", content_name: C.product + " " + p.name });
    K.wa("Halo tim " + C.product + ", saya ingin berlangganan paket " + p.name + " (" + K.rp(p.price) + p.period + ").");
  });
})();
