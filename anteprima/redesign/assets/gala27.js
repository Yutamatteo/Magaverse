/* MAGA GALA 27 · il video delle stelle parte solo quando si vede e si ferma fuori schermo.
   Con il movimento ridotto resta l'immagine ferma (poster). */
(function () {
  'use strict';
  var video = document.querySelectorAll('video[data-g27-video]');
  if (!video.length) return;
  if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  var avvia = function (v) {
    if (v.preload !== 'auto') { v.preload = 'auto'; }
    var p = v.play(); if (p && p.catch) p.catch(function () {});
  };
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
})();
