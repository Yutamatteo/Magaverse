/* MAGA GALA 27 · il video delle stelle parte solo quando si vede e si ferma fuori schermo.
   Con il movimento ridotto o con il risparmio dati resta l'immagine ferma (poster).
   Il file non viene scaricato in anticipo (preload="metadata" nell'HTML): comincia a scaricarsi
   solo quando parte, dopo il caricamento della pagina e solo se il riquadro si vede o è vicino. */
(function () {
  'use strict';
  var video = document.querySelectorAll('video[data-g27-video]');
  if (!video.length) return;
  if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  var rete = navigator.connection;
  if (rete && rete.saveData) return;
  var avvia = function (v) {
    var p = v.play(); if (p && p.catch) p.catch(function () {});
  };
  var osserva = function () {
  if (!('IntersectionObserver' in window)) { [].forEach.call(video, avvia); return; }
  var oss = new IntersectionObserver(function (voci) {
    voci.forEach(function (x) {
      if (x.isIntersecting) avvia(x.target); else x.target.pause();
    });
  }, { rootMargin: '200px 0px' });
  [].forEach.call(video, function (v) { oss.observe(v); });
  document.addEventListener('visibilitychange', function () {
    if (document.hidden) [].forEach.call(video, function (v) { v.pause(); });
  });
  };
  // dopo il caricamento della pagina: il video non compete con testi, font e immagini
  if (document.readyState === 'complete') osserva(); else window.addEventListener('load', osserva);
})();
