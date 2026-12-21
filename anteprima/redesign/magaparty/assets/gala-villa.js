/* MAGA GALA · planimetria che segue lo scroll e menu a pillole.
   Nessun calcolo a ogni fotogramma: solo IntersectionObserver e classi. */
(function () {
  'use strict';
  var palco = document.getElementById('gv-palco');
  if (palco) {
    var piani = {};
    [].forEach.call(palco.querySelectorAll('.gv-piano'), function (el) { piani[el.dataset.layer] = el; });
    var livelli = document.querySelectorAll('.gv-livello');
    var scheda = document.getElementById('gv-scheda');
    var tipo = document.getElementById('gv-scheda-tipo');
    var nome = document.getElementById('gv-scheda-nome');
    var desc = document.getElementById('gv-scheda-desc');
    var attuale = 'terra', luce = null, aperto = null;

    var piano = function (l) {
      if (!piani[l] || l === attuale) return;
      attuale = l;
      Object.keys(piani).forEach(function (k) { piani[k].classList.toggle('is-active', k === l); });
      [].forEach.call(livelli, function (b) {
        var si = b.dataset.goto === l;
        b.classList.toggle('is-active', si);
        b.setAttribute('aria-pressed', si ? 'true' : 'false');
      });
      chiudi();
    };
    var fuoco = function (x, y) {
      if (x == null) { palco.classList.remove('is-zoom'); return; }
      Object.keys(piani).forEach(function (k) { piani[k].style.transformOrigin = x + '% ' + y + '%'; });
      palco.classList.add('is-zoom');
    };
    var accendi = function (id) {
      if (luce) luce.classList.remove('acceso');
      luce = id ? document.getElementById(id) : null;
      if (luce) luce.classList.add('acceso');
    };
    var apri = function (b) {
      var st = b.dataset.kind === 'stage';
      tipo.textContent = st ? 'Stage' : 'Spazio comune';
      tipo.classList.toggle('stage', st);
      nome.textContent = b.dataset.name;
      nome.classList.toggle('stage', st);
      desc.textContent = b.dataset.desc;
      scheda.classList.add('aperta');
      scheda.setAttribute('aria-hidden', 'false');
      bChiudi.removeAttribute('tabindex');
      pins.forEach(function (p) { p.setAttribute('aria-expanded', p === b ? 'true' : 'false'); });
      aperto = b.id;
    };
    /* da chiusa la scheda esce dal Tab; col × o Esc il focus torna al pin che l'aveva aperta */
    var chiudi = function (rendiFuoco) {
      var pin = aperto && document.getElementById(aperto);
      scheda.classList.remove('aperta');
      scheda.setAttribute('aria-hidden', 'true');
      bChiudi.setAttribute('tabindex', '-1');
      pins.forEach(function (p) { p.setAttribute('aria-expanded', 'false'); });
      aperto = null;
      if (rendiFuoco === true && pin) pin.focus();
      /* chiusa da sola (cambio di piano con lo scroll) col focus sul ×: il pin è in un piano che sparisce, il focus va al pulsante del piano attivo */
      else if (document.activeElement === bChiudi) {
        var att = document.querySelector('.gv-livello.is-active');
        if (att) att.focus({ preventScroll: true });
      }
    };
    var bChiudi = document.getElementById('gv-chiudi');
    var pins = [].slice.call(palco.querySelectorAll('.gv-pin'));
    pins.forEach(function (b) {
      b.setAttribute('aria-controls', 'gv-scheda');
      b.setAttribute('aria-expanded', 'false');
      b.addEventListener('click', function (e) {
        if (aperto === b.id) { chiudi(); return; }
        apri(b);
        /* detail 0 = Invio/Spazio: il focus passa al × (ha un nome, la scheda è un dialog col titolo), così Tab/Esc chiudono e tornano al pin; mouse e tocco restano com'erano */
        if (e.detail === 0) bChiudi.focus({ preventScroll: true });
      });
    });
    bChiudi.addEventListener('click', function () { chiudi(true); });
    document.addEventListener('keydown', function (e) { if (e.key === 'Escape' && aperto) chiudi(true); });
    [].forEach.call(livelli, function (b) {
      b.setAttribute('aria-pressed', b.classList.contains('is-active') ? 'true' : 'false');
      b.addEventListener('click', function () {
        piano(b.dataset.goto);
        fuoco(null); accendi(null);
        var primo = document.querySelector('.gv-beat[data-level="' + b.dataset.goto + '"]');
        if (primo) primo.scrollIntoView({ behavior: 'smooth', block: 'center' });
      });
    });
    if ('IntersectionObserver' in window) {
      var oss = new IntersectionObserver(function (voci) {
        voci.forEach(function (v) {
          if (!v.isIntersecting) return;
          var t = v.target;
          piano(t.dataset.level);
          fuoco(t.dataset.focusX ? parseFloat(t.dataset.focusX) : null, t.dataset.focusY ? parseFloat(t.dataset.focusY) : null);
          accendi(t.dataset.pin || null);
        });
      }, { rootMargin: '-48% 0px -48% 0px', threshold: 0 });
      [].forEach.call(document.querySelectorAll('.gv-beat'), function (b) { oss.observe(b); });
    }
  }

  /* menu a pillole: si accende la sezione che si sta leggendo */
  var pillole = document.querySelectorAll('.gv-pill');
  if (pillole.length && 'IntersectionObserver' in window) {
    var mappa = {};
    [].forEach.call(pillole, function (p) { mappa[p.dataset.nav] = p; });
    var segna = function (id) {
      [].forEach.call(pillole, function (p) {
        var si = p.dataset.nav === id;
        p.classList.toggle('is-active', si);
        if (si) p.setAttribute('aria-current', 'location'); else p.removeAttribute('aria-current');
      });
      var p = mappa[id];
      if (p && p.parentNode.scrollWidth > p.parentNode.clientWidth) {
        p.parentNode.scrollTo({ left: p.offsetLeft - 20, behavior: 'smooth' });
      }
    };
    var oss2 = new IntersectionObserver(function (voci) {
      voci.forEach(function (v) { if (v.isIntersecting) segna(v.target.dataset.sezione || v.target.id); });
    }, { rootMargin: '-45% 0px -50% 0px', threshold: 0 });
    Object.keys(mappa).forEach(function (id) {
      var s = document.getElementById(id);
      if (s) oss2.observe(s);
    });
    [].forEach.call(document.querySelectorAll('[data-sezione]'), function (s) { oss2.observe(s); });
  }
})();
