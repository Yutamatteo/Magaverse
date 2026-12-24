/* Pagine che annunciano il Maga Gala: a festa finita (1/1 dalle 5) il testo passa a quello scritto in
   data-dopo-gala e il collegamento a data-dopo-gala-href. Un solo controllo, al caricamento.
   Hub e home di Magaparty hanno il conto alla rovescia e fanno da sole (hub-gala.js, saga.js). */
(function () {
  'use strict';
  if (Date.now() < Date.parse('2027-01-01T05:00:00+01:00')) return;
  [].forEach.call(document.querySelectorAll('[data-dopo-gala]'), function (e) {
    e.textContent = e.getAttribute('data-dopo-gala');
    if (e.hasAttribute('data-dopo-gala-href')) e.setAttribute('href', e.getAttribute('data-dopo-gala-href'));
  });
})();
