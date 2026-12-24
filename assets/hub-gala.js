/* Hub · blocco del Maga Gala: minuti alla mezzanotte e polvere d'oro (30 fotogrammi al secondo,
   solo mentre il blocco è sullo schermo; ferma con movimento ridotto). */
(function () {
  'use strict';
  var conto = document.querySelector('[data-hg-conto]');
  if (conto) {
    var meta = new Date(conto.getAttribute('data-hg-conto')).getTime();
    var u = { g: conto.querySelector('[data-u="g"]'), h: conto.querySelector('[data-u="h"]'), m: conto.querySelector('[data-u="m"]') };
    var INIZIO = Date.parse('2026-12-31T23:00:00+01:00'), FINE = Date.parse('2027-01-01T05:00:00+01:00');
    var fase = 0, minuto = -1;
    var segna = function () {
      var ora = Date.now(), f = ora >= FINE ? 2 : ora >= INIZIO ? 1 : 0;
      if (f !== fase) {
        fase = f;
        document.documentElement.classList.toggle('gala-incorso', f === 1);
        document.documentElement.classList.toggle('gala-finito', f === 2);
        if (f === 2) [].forEach.call(document.querySelectorAll('[data-gala-btn]'), function (b) { b.textContent = 'Il Maga Gala'; });
        if (f) conto.textContent = f === 1 ? 'Stanotte · il Maga Gala è in corso' : 'Grazie a chi c\u2019era';
      }
      if (f) return;
      var d = Math.max(0, Math.floor((meta - Date.now()) / 60000));
      if (d === minuto) return; /* il DOM si tocca solo quando cambia il minuto */
      minuto = d;
      var g = Math.floor(d / 1440), h = Math.floor(d % 1440 / 60), m = d % 60;
      u.g.textContent = String(g);
      u.h.textContent = String(h);
      u.m.textContent = String(m);
      /* singolare con 1: la parola è il testo subito dopo la cifra */
      etichetta(u.g, g, 'giorno', 'giorni'); etichetta(u.h, h, 'ora', 'ore'); etichetta(u.m, m, 'minuto', 'minuti');
    };
    var etichetta = function (b, n, uno, molti) {
      var t = b.nextSibling, v = t && t.nodeValue.replace(/^(\s*)\S+/, '$1' + (n === 1 ? uno : molti));
      if (t && t.nodeValue !== v) t.nodeValue = v;
    };
    segna(); setInterval(segna, 1000);
  }
  var tela = document.querySelector('[data-hg-polvere]');
  if (!tela || !tela.getContext || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  var ctx = tela.getContext('2d'), gr = [], W = 0, H = 0, vivo = false, rp = 0, ultimo = 0;
  var nuovo = function (ovunque) {
    return { x: Math.random() * W, y: ovunque ? Math.random() * H : H + 10, r: .5 + Math.random() * 1.8,
             v: .15 + Math.random() * .5, o: Math.random() * 6.28, f: .2 + Math.random() * .8 };
  };
  var misura = function () {
    var sc = Math.min(window.devicePixelRatio || 1, 1.5);
    W = tela.clientWidth; H = tela.clientHeight;
    tela.width = Math.round(W * sc); tela.height = Math.round(H * sc);
    ctx.setTransform(sc, 0, 0, sc, 0, 0);
    gr = []; for (var i = 0, n = Math.round(Math.min(90, W * H / 12000)); i < n; i++) gr.push(nuovo(true));
  };
  var giro = function (t) {
    rp = 0;
    if (t - ultimo > 30) {
      ultimo = t;
      ctx.clearRect(0, 0, W, H);
      for (var i = 0; i < gr.length; i++) {
        var g = gr[i];
        ctx.globalAlpha = (.35 + .65 * Math.abs(Math.sin(t / 900 * g.f + g.o))) * .85;
        ctx.fillStyle = g.r > 1.6 ? '#FFE3A1' : '#E9C77B';
        ctx.beginPath(); ctx.arc(g.x, g.y, g.r, 0, 6.2832); ctx.fill();
        g.y -= g.v * 2; g.x += Math.sin(t / 1400 + g.o) * .4; if (g.y < -10) gr[i] = nuovo(false);
      }
      ctx.globalAlpha = 1;
    }
    if (vivo && !document.hidden) rp = requestAnimationFrame(giro);
  };
  misura();
  window.addEventListener('resize', misura);
  document.addEventListener('visibilitychange', function () { if (!document.hidden && vivo && !rp) rp = requestAnimationFrame(giro); });
  if ('IntersectionObserver' in window) {
    new IntersectionObserver(function (v) {
      vivo = v[0].isIntersecting;
      if (vivo && !rp) rp = requestAnimationFrame(giro);
    }).observe(tela);
  }
})();
