/* MAGAVERSE · La stagione come parete di foto.
   Nessun lavoro durante lo scorrimento: un IntersectionObserver segna ogni serata
   come "vista" quando entra (parte l'animazione di entrata, una volta sola).
   La polvere d'oro del Gala gira solo mentre il Gala è sullo schermo. */
(function () {
  'use strict';
  var saga = document.querySelector('[data-saga]');
  if (!saga) return;
  var riduci = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  var notti = [].slice.call(saga.querySelectorAll('.notte'));

  /* ritardi sparsi per i tasselli, calcolati una volta */
  notti.forEach(function (n) {
    [].forEach.call(n.querySelectorAll('.notte-muro img'), function (img, k) {
      img.style.setProperty('--r', ((k * 7) % 18) * 24 + 'ms');
    });
  });

  if (!('IntersectionObserver' in window) || riduci) {
    notti.forEach(function (n) { n.classList.add('vista'); });
  } else {
    var io = new IntersectionObserver(function (voci) {
      voci.forEach(function (v) {
        if (v.isIntersecting) { v.target.classList.add('vista'); io.unobserve(v.target); }
      });
    }, { rootMargin: '0px 0px -18% 0px', threshold: 0.12 });
    notti.forEach(function (n) { io.observe(n); });
  }

  /* polvere d'oro sul sipario del Gala */
  var tela = saga.querySelector('canvas.polvere');
  if (tela && tela.getContext && !riduci) {
    var ctx = tela.getContext('2d'), gr = [], W = 0, Ht = 0, vivo = false, rp = 0, ultimo = 0;
    var nuovo = function (ovunque) {
      return { x: Math.random() * W, y: ovunque ? Math.random() * Ht : Ht + 10, r: .5 + Math.random() * 1.8,
               v: .15 + Math.random() * .5, o: Math.random() * 6.28, f: .2 + Math.random() * .8 };
    };
    var misura = function () {
      var sc = Math.min(window.devicePixelRatio || 1, 1.5);
      W = tela.clientWidth; Ht = tela.clientHeight;
      tela.width = Math.round(W * sc); tela.height = Math.round(Ht * sc);
      ctx.setTransform(sc, 0, 0, sc, 0, 0);
      gr = []; for (var i = 0, m = Math.round(Math.min(90, W * Ht / 12000)); i < m; i++) gr.push(nuovo(true));
    };
    var giro = function (t) {
      rp = 0;
      if (t - ultimo > 30) {           /* 30 fotogrammi al secondo bastano per la polvere */
        ultimo = t;
        ctx.clearRect(0, 0, W, Ht);
        for (var i = 0; i < gr.length; i++) {
          var g = gr[i];
          ctx.globalAlpha = (.35 + .65 * Math.abs(Math.sin(t / 900 * g.f + g.o))) * .85;
          ctx.fillStyle = g.r > 1.6 ? '#FFE3A1' : '#E9C77B';
          ctx.beginPath(); ctx.arc(g.x, g.y, g.r, 0, 6.2832); ctx.fill();
          g.y -= g.v * 2; g.x += Math.sin(t / 1400 + g.o) * .4; if (g.y < -10) gr[i] = nuovo(false);
        }
        ctx.globalAlpha = 1;
      }
      if (vivo) rp = requestAnimationFrame(giro);
    };
    misura();
    window.addEventListener('resize', misura);
    if ('IntersectionObserver' in window) {
      new IntersectionObserver(function (v) {
        vivo = v[0].isIntersecting;
        if (vivo && !rp) rp = requestAnimationFrame(giro);
      }).observe(tela);
    }
  }
})();

/* conto alla rovescia del Gala (fino alla mezzanotte del 31.12).
   Un aggiornamento al secondo; le cifre ruotano solo quando il Gala è sullo schermo. */
(function () {
  var c = document.querySelector('[data-conto]');
  if (!c) return;
  var riduci = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  /* cifre che ruotano: ogni cifra cambiata scende via e la nuova arriva dall'alto (solo transform/opacity) */
  var mvCifre = function (el, testo, anima) {
    if (el.getAttribute('data-v') === testo) return;
    var celle = el.querySelectorAll('.cf-cella');
    if (!anima || celle.length !== testo.length) {
      el.textContent = '';
      for (var i = 0; i < testo.length; i++) {
        var c = document.createElement('span'); c.className = 'cf-cella';
        var s = document.createElement('span'); s.className = 'cf'; s.textContent = testo[i];
        c.appendChild(s); el.appendChild(c);
      }
    } else {
      var prima = el.getAttribute('data-v');
      for (var k = 0; k < testo.length; k++) {
        if (prima[k] === testo[k]) continue;
        var cella = celle[k];
        [].forEach.call(cella.querySelectorAll('.esce'), function (x) { x.remove(); });
        var vecchia = cella.lastElementChild;
        if (vecchia) {
          vecchia.className = 'cf esce';
          vecchia.addEventListener('animationend', function () { this.remove(); });
        }
        var nuova = document.createElement('span'); nuova.className = 'cf entra'; nuova.textContent = testo[k];
        cella.appendChild(nuova);
      }
    }
    el.setAttribute('data-v', testo);
  };

  var fine = new Date(c.dataset.conto).getTime(), visibile = false;
  var u = { g: c.querySelector('[data-u="g"]'), h: c.querySelector('[data-u="h"]'), m: c.querySelector('[data-u="m"]') };
  var INIZIO = Date.parse('2026-12-31T23:00:00+01:00'), FINE = Date.parse('2027-01-01T05:00:00+01:00'), fase = 0;
  function tic(anima) {
    var ora = Date.now(), f = ora >= FINE ? 2 : ora >= INIZIO ? 1 : 0;
    if (f !== fase) {
      fase = f;
      document.documentElement.classList.toggle('gala-incorso', f === 1);
      document.documentElement.classList.toggle('gala-finito', f === 2);
      if (f === 2) [].forEach.call(document.querySelectorAll('[data-gala-btn]'), function (b) { b.textContent = 'Il Maga Gala'; });
      /* card della stagione: il testo per dopo la festa è scritto accanto a quello di prima */
      if (f === 2) [].forEach.call(document.querySelectorAll('[data-dopo-gala]'), function (e) { e.textContent = e.getAttribute('data-dopo-gala'); });
      if (f) c.textContent = f === 1 ? 'Stanotte · il Maga Gala è in corso' : 'Grazie a chi c\u2019era';
    }
    if (f) return;
    var d = Math.max(0, fine - Date.now()), m = Math.floor(d / 60000);
    var a = anima && visibile && !riduci && !document.hidden;
    var gg = Math.floor(m / 1440), hh = Math.floor(m / 60) % 24, mm = m % 60;
    mvCifre(u.g, String(gg), a);
    mvCifre(u.h, String(hh), a);
    mvCifre(u.m, String(mm), a);
    /* singolare con 1: la parola è il testo subito dopo la cifra */
    etichetta(u.g, gg, 'giorno', 'giorni'); etichetta(u.h, hh, 'ora', 'ore'); etichetta(u.m, mm, 'minuto', 'minuti');
  }
  function etichetta(b, n, uno, molti) {
    var t = b.nextSibling, v = t && t.nodeValue.replace(/^(\s*)\S+/, '$1' + (n === 1 ? uno : molti));
    if (t && t.nodeValue !== v) t.nodeValue = v;
  }
  tic(false); setInterval(function () { tic(true); }, 1000);
  if ('IntersectionObserver' in window) {
    new IntersectionObserver(function (v) { visibile = v[0].isIntersecting; }).observe(c);
  } else { visibile = true; }
})();
