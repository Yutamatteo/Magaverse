/* MAGA GALA · sipario, polvere d'oro e conto alla rovescia */
(function () {
  'use strict';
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

  /* A serata finita Google (che esegue il JS) non deve leggere offerte in vendita:
     tolgo "offers" dal JSON-LD e riscrivo descrizioni e meta al passato, con i soli dati già in pagina. */
  var mvGalaFinito = function () {
    var testo = 'Il Maga Gala, Capodanno del 31.12 in Via Maiori 1 a Magazzeno: grazie a chi c\u2019era.';
    var ld = document.querySelector('script[type="application/ld+json"]');
    if (ld) {
      try {
        var o = JSON.parse(ld.textContent);
        delete o.offers;
        o.description = testo;
        ld.textContent = JSON.stringify(o);
      } catch (e) { /* JSON-LD illeggibile: lo lascio com'è */ }
    }
    ['meta[name="description"]', 'meta[property="og:description"]'].forEach(function (s) {
      var m = document.querySelector(s);
      if (m) m.setAttribute('content', testo);
    });
  };

  /* ---------- conto alla rovescia: un aggiornamento al secondo, animato solo se si vede ---------- */
  var conto = document.querySelector('[data-conto]');
  if (conto) {
    var meta = new Date(conto.dataset.a).getTime();
    var u = {};
    ['g', 'o', 'm', 's'].forEach(function (k) { u[k] = conto.querySelector('[data-u="' + k + '"]'); });
    var due = function (n) { return (n < 10 ? '0' : '') + n; };
    var visibile = true;
    var INIZIO = Date.parse('2026-12-31T23:00:00+01:00'), FINE = Date.parse('2027-01-01T05:00:00+01:00'), fase = 0;
    var segna = function (anima) {
      var ora = Date.now(), f = ora >= FINE ? 2 : ora >= INIZIO ? 1 : 0;
      if (f !== fase) {
        fase = f;
        document.documentElement.classList.toggle('gala-finito', f === 2);
        if (f) {
          var carta = conto.parentNode, tit = carta.querySelector('.gv-conto-label'), brin = carta.querySelector('.gv-brindisi');
          if (tit) tit.textContent = f === 1 ? 'Stanotte' : 'Grazie a chi c\u2019era';
          if (brin) brin.textContent = f === 1 ? 'Il Maga Gala è in corso.' : 'Il Maga Gala è finito. Buon anno dal Magaverse.';
          conto.style.display = 'none';
        }
        if (f === 2) mvGalaFinito();
      }
      if (f) return;
      var d = Math.max(0, Math.floor((meta - Date.now()) / 1000));
      var a = anima && visibile && !riduci && !document.hidden;
      var g = Math.floor(d / 86400), o = Math.floor(d % 86400 / 3600), mi = Math.floor(d % 3600 / 60), s = d % 60;
      mvCifre(u.g, String(g), a);
      mvCifre(u.o, due(o), a);
      mvCifre(u.m, due(mi), a);
      mvCifre(u.s, due(s), a);
      etichetta(u.g, g, 'giorno', 'giorni'); etichetta(u.o, o, 'ora', 'ore');
      etichetta(u.m, mi, 'minuto', 'minuti'); etichetta(u.s, s, 'secondo', 'secondi');
    };
    /* singolare con 1: la parola sta nel <small> dopo la cifra */
    var etichetta = function (cifra, n, uno, molti) {
      var p = cifra.nextElementSibling, v = n === 1 ? uno : molti;
      if (p && p.textContent !== v) p.textContent = v;
    };
    segna(false); setInterval(function () { segna(true); }, 1000);
    if ('IntersectionObserver' in window) {
      new IntersectionObserver(function (v) { visibile = v[0].isIntersecting; }).observe(conto);
    }
  }

  /* ---------- frasi sotto il conto: una ogni 4 s, solo con il conto sullo schermo e la scheda visibile.
     Con movimento ridotto resta la prima. Il testo per i lettori di schermo è l'elenco .mv-sr. ---------- */
  var sussurri = document.querySelector('[data-sussurri]');
  if (sussurri && !riduci && 'IntersectionObserver' in window) {
    var frasi = sussurri.children, attuale = 0, timer = 0, inVista = false;
    var avanti = function () {
      frasi[attuale].classList.remove('su');
      attuale = (attuale + 1) % frasi.length;
      frasi[attuale].classList.add('su');
    };
    var aggiorna = function () {
      var gira = inVista && !document.hidden;
      if (gira && !timer) timer = setInterval(avanti, 4000);
      else if (!gira && timer) { clearInterval(timer); timer = 0; }
    };
    new IntersectionObserver(function (v) { inVista = v[0].isIntersecting; aggiorna(); }).observe(sussurri);
    document.addEventListener('visibilitychange', aggiorna);
  }

  /* ---------- sipario guidato dallo scroll ---------- */
  var sipario = document.querySelector('[data-sipario]');
  /* dove c'è animation-timeline il sipario lo apre il CSS (magagala.css), senza JavaScript durante lo scroll */
  var sipCss = window.CSS && CSS.supports && CSS.supports('animation-timeline: view()');
  if (sipario && !riduci && !sipCss) {
    var corrente = 0.22, obiettivo = 0.22, raf = 0;
    var leggi = function () {
      var r = sipario.getBoundingClientRect();
      var corsa = r.height - window.innerHeight;
      var p = corsa > 40 ? Math.min(1, Math.max(0, -r.top / corsa)) : 0;
      obiettivo = 0.22 + p * 0.78;
      if (!raf) raf = requestAnimationFrame(passo);
    };
    var passo = function () {
      raf = 0;
      corrente += (obiettivo - corrente) * 0.14;
      if (Math.abs(obiettivo - corrente) < 0.001) corrente = obiettivo;
      sipario.style.setProperty('--apri', corrente.toFixed(4));
      if (corrente !== obiettivo) raf = requestAnimationFrame(passo);
    };
    /* all'arrivo il sipario parte chiuso e si socchiude */
    sipario.style.setProperty('--apri', '0');
    corrente = 0;
    setTimeout(leggi, 350);
    window.addEventListener('scroll', leggi, { passive: true });
    window.addEventListener('resize', leggi);
  }

  /* ---------- luce che segue il mouse sulla trama 31.12 ----------
     Solo con un mouse vero. Due transform per fotogramma al massimo (compositore). */
  var faro = document.querySelector('[data-faro]');
  if (faro && !riduci && window.matchMedia('(hover: hover) and (pointer: fine)').matches) {
    var palco = faro.parentNode, tramaF = faro.firstElementChild;
    var px = 0, py = 0, rfF = 0, acceso = false;
    var muovi = function () {
      rfF = 0;
      var r = palco.getBoundingClientRect();
      var x = Math.round(px - r.left), y = Math.round(py - r.top);
      faro.style.transform = 'translate3d(' + x + 'px,' + y + 'px,0)';
      tramaF.style.transform = 'translate3d(' + (-x) + 'px,' + (-y) + 'px,0)';
      if (!acceso) { acceso = true; faro.classList.add('acceso'); }
    };
    palco.addEventListener('pointermove', function (e) {
      if (e.pointerType !== 'mouse') return;
      px = e.clientX; py = e.clientY;
      if (!rfF) rfF = requestAnimationFrame(muovi);
    }, { passive: true });
    palco.addEventListener('pointerleave', function () { acceso = false; faro.classList.remove('acceso'); });
  }

  /* ---------- polvere d'oro ---------- */
  var tela = document.querySelector('[data-polvere]');
  if (!tela || !tela.getContext) return;
  var ctx = tela.getContext('2d');
  var granelli = [], W = 0, H = 0, scala = 1;
  function misura() {
    scala = Math.min(window.devicePixelRatio || 1, 1.5);
    W = tela.clientWidth; H = tela.clientHeight;
    tela.width = Math.round(W * scala); tela.height = Math.round(H * scala);
    ctx.setTransform(scala, 0, 0, scala, 0, 0);
    var n = Math.round(Math.min(140, W * H / 9000));
    granelli = [];
    for (var i = 0; i < n; i++) granelli.push(nuovo(true));
  }
  function nuovo(ovunque) {
    return {
      x: Math.random() * W,
      y: ovunque ? Math.random() * H : H + 10,
      r: 0.5 + Math.random() * 1.8,
      v: 0.15 + Math.random() * 0.5,
      o: Math.random() * Math.PI * 2,
      f: 0.2 + Math.random() * 0.8
    };
  }
  function disegna(t) {
    ctx.clearRect(0, 0, W, H);
    for (var i = 0; i < granelli.length; i++) {
      var g = granelli[i];
      var luce = 0.35 + 0.65 * Math.abs(Math.sin(t / 900 * g.f + g.o));
      ctx.globalAlpha = luce * 0.85;
      ctx.fillStyle = g.r > 1.6 ? '#FFE3A1' : '#E9C77B';
      ctx.beginPath(); ctx.arc(g.x, g.y, g.r, 0, 6.2832); ctx.fill();
      if (!riduci) {
        g.y -= g.v; g.x += Math.sin(t / 1400 + g.o) * 0.25;
        if (g.y < -10) granelli[i] = nuovo(false);
      }
    }
    ctx.globalAlpha = 1;
  }
  var vivo = true, rafP = 0;
  function giro(t) { rafP = 0; disegna(t); if (vivo && !riduci) rafP = requestAnimationFrame(giro); }
  misura();
  disegna(0);
  if (riduci) return;
  rafP = requestAnimationFrame(giro);
  window.addEventListener('resize', function () { misura(); });
  if ('IntersectionObserver' in window) {
    new IntersectionObserver(function (v) {
      vivo = v[0].isIntersecting;
      if (vivo && !rafP) rafP = requestAnimationFrame(giro);
    }).observe(tela);
  }
})();
