/* Maga Gala: biglietto community e richiesta info alloggi.
   La verifica community si fa sul server (funzione gala_verifica_community):
   link di Posto Riservato e prezzi delle release non stanno in questa pagina. */
(function () {
  'use strict';
  /* stessa libreria ufficiale (e stessa chiave pubblica) del modulo dei contanti, che funziona da Halloween:
     una fetch scritta a mano mandava la chiave nel formato sbagliato e il server rifiutava la chiamata */
  var URL = 'https://dkzzmxsreaegjagqbdnh.supabase.co';
  var CHIAVE = 'sb_publishable_1FjHMhqLPVCC50fguLVmyw_XNfbv_9Q';
  var sb = (window.supabase && window.supabase.createClient) ? window.supabase.createClient(URL, CHIAVE) : null;
  var FESTA = new Date(2026, 11, 31);
  var LENTO = 'La risposta tarda ad arrivare: controlla la connessione e riprova.';

  function chiama(percorso, corpo) {
    if (!sb) return Promise.reject(new Error('supabase non caricato'));
    var nome = percorso.replace(/^rpc\//, '');
    var risposta = sb.rpc(nome, corpo).then(function (res) {
      if (res.error) throw res.error;
      return res.data;
    });
    /* rete bloccata a metà: dopo 25 s il pulsante si sblocca. La richiesta può essere arrivata lo stesso,
       quindi il messaggio è diverso da quello di un invio fallito */
    var sveglia;
    var attesa = new Promise(function (_, no) {
      sveglia = setTimeout(function () { no({ lento: true }); }, 25000);
    });
    return Promise.race([risposta, attesa]).finally(function () { clearTimeout(sveglia); });
  }

  function eta(nascita) {
    var d = new Date(nascita + 'T00:00:00');
    if (isNaN(d.getTime())) return -1;
    var a = FESTA.getFullYear() - d.getFullYear();
    var m = FESTA.getMonth() - d.getMonth();
    if (m < 0 || (m === 0 && FESTA.getDate() < d.getDate())) a--;
    return a;
  }

  function preparaModulo(form, errore) {
    var el = form.elements;
    var v = function (n) { return String((el[n] && el[n].value) || '').trim(); };
    function sbaglio(campo, testo) {
      [].forEach.call(form.querySelectorAll('[aria-invalid]'), function (x) { x.removeAttribute('aria-invalid'); x.removeAttribute('aria-describedby'); });
      errore.textContent = testo;
      if (campo) { campo.setAttribute('aria-invalid', 'true'); campo.setAttribute('aria-describedby', errore.id); campo.focus(); }
      return false;
    }
    function base() {
      if (!v('nome')) return sbaglio(el.nome, 'Scrivi il tuo nome.');
      if (!v('cognome')) return sbaglio(el.cognome, 'Scrivi il tuo cognome.');
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v('email'))) return sbaglio(el.email, 'Controlla l\'email.');
      if (v('telefono').replace(/\D/g, '').length < 9) return sbaglio(el.telefono, 'Scrivi un numero di telefono valido.');
      return true;
    }
    return { v: v, el: el, sbaglio: sbaglio, base: base };
  }

  function mostra(form, esito) {
    form.hidden = true;
    esito.hidden = false;
    esito.focus();
  }

  /* biglietto community */
  var fc = document.getElementById('form-community');
  if (fc) {
    var ec = document.getElementById('c-errore');
    var bc = document.getElementById('c-invia');
    var etc = bc.textContent;
    var m = preparaModulo(fc, ec);
    fc.addEventListener('submit', function (e) {
      e.preventDefault();
      if (bc.disabled) return;
      if (!m.base()) return;
      if (!m.v('nascita')) return m.sbaglio(m.el.nascita, 'Inserisci la data di nascita.');
      var anni = eta(m.v('nascita'));
      if (anni < 18 || anni > 110) return m.sbaglio(m.el.nascita, 'Il Maga Gala è solo per maggiorenni: devi avere 18 anni compiuti il 31 dicembre.');
      if (!m.el.accetta_termini.checked) return m.sbaglio(m.el.accetta_termini, 'Spunta la casella per continuare.');
      m.sbaglio(null, '');
      bc.disabled = true; bc.textContent = 'Verifica…';
      chiama('rpc/gala_verifica_community', {
        p_nome: m.v('nome'), p_cognome: m.v('cognome'), p_email: m.v('email'), p_telefono: m.v('telefono'),
        p_nascita: m.v('nascita'), p_instagram: m.v('instagram'), p_termini: true
      }).then(function (r) {
        bc.disabled = false; bc.textContent = etc;
        r = r || {};
        if (r.errore === 'troppi') return m.sbaglio(null, 'Troppi tentativi con questo numero: riprova tra un\'ora.');
        if (r.errore === 'eta') return m.sbaglio(m.el.nascita, 'Il Maga Gala è solo per maggiorenni.');
        if (r.errore) return m.sbaglio(null, 'Controlla i dati e riprova.');
        if (typeof r.community !== 'boolean') return m.sbaglio(null, 'Verifica non riuscita: riprova tra poco.');
        esitoCommunity(r);
      }, function (e) {
        bc.disabled = false; bc.textContent = etc;
        m.sbaglio(null, e && e.lento ? LENTO : 'Verifica non riuscita: riprova tra poco.');
      });
    });
  }

  function esitoCommunity(r) {
    var titolo = document.getElementById('c-esito-titolo');
    var testo = document.getElementById('c-esito-testo');
    var link = document.getElementById('c-esito-link');
    var spento = document.getElementById('c-esito-spento');
    var nota = document.getElementById('c-esito-nota');
    var buono = typeof r.link === 'string' && /^https:\/\//.test(r.link);
    var prezzo = parseInt(r.prezzo, 10);
    if (r.community) {
      titolo.textContent = 'Fai parte della community';
      /* finché non c'è il link di Posto Riservato i dati restano salvati e ricontattiamo noi */
      testo.textContent = buono ? 'Il biglietto a 45 € è tuo: lo compri su Posto Riservato.'
        : 'Il biglietto a 45 € è tuo. Abbiamo salvato i tuoi dati: ti ricontattiamo noi con il link per comprarlo.';
      link.textContent = 'Compra a 45 € su Posto Riservato';
      nota.textContent = '';
    } else {
      titolo.textContent = buono ? 'Non fai parte della community' : 'Sei in lista d\'attesa per la 1ª release';
      testo.textContent = buono ? 'Non ti troviamo tra chi è già venuto a una festa Magaparty.'
        : 'Non ti troviamo tra chi è già venuto a una festa Magaparty, quindi ti abbiamo messo in lista d\'attesa per la 1ª release' + (prezzo ? ' a ' + prezzo + ' €' : '') + ': ti scriviamo appena apre.';
      link.textContent = prezzo ? 'Clicca qui per il biglietto a ' + prezzo + ' €' : 'Clicca qui per il biglietto';
      spento.textContent = (prezzo ? 'Biglietto a ' + prezzo + ' €' : 'Biglietto') + ' · link in arrivo';
      nota.innerHTML = 'Sei già venuto ma non ti troviamo? Riprova con la stessa email e lo stesso numero usati allora, oppure <a href="https://www.instagram.com/_magaparty">scrivici su Instagram</a>.';
    }
    link.hidden = !buono;
    spento.hidden = true;
    if (buono) link.href = r.link;
    document.getElementById('c-intro').hidden = true;
    document.getElementById('c-riprova').hidden = r.community === true;
    mostra(document.getElementById('form-community'), document.getElementById('c-esito'));
  }

  var riprova = document.getElementById('c-riprova');
  if (riprova) riprova.addEventListener('click', function () {
    document.getElementById('c-esito').hidden = true;
    document.getElementById('c-intro').hidden = false;
    var f = document.getElementById('form-community');
    f.hidden = false;
    f.elements.email.focus();
  });

  /* richiesta info alloggi */
  var fa = document.getElementById('form-alloggi');
  if (fa) {
    var ea = document.getElementById('a-errore');
    var ba = document.getElementById('a-invia');
    var eta2 = ba.textContent;
    var a = preparaModulo(fa, ea);
    fa.addEventListener('submit', function (e) {
      e.preventDefault();
      if (ba.disabled) return;
      if (!a.base()) return;
      if (!a.el.accetta_termini.checked) return a.sbaglio(a.el.accetta_termini, 'Spunta la casella per inviare la richiesta.');
      a.sbaglio(null, '');
      ba.disabled = true; ba.textContent = 'Invio…';
      chiama('rpc/gala_richiesta_alloggi', {
        p_nome: a.v('nome'), p_cognome: a.v('cognome'), p_email: a.v('email'),
        p_telefono: a.v('telefono'), p_persone: parseInt(a.v('persone'), 10) || 2,
        p_note: a.v('note'), p_termini: true
      }).then(function (r) {
        ba.disabled = false; ba.textContent = eta2;
        r = r || {};
        if (r.errore === 'troppi') return a.sbaglio(null, 'Abbiamo già le tue richieste di oggi: ti ricontattiamo noi.');
        if (r.errore) return a.sbaglio(null, 'Controlla i dati e riprova.');
        if (r.ok !== true) return a.sbaglio(null, 'Invio non riuscito: riprova tra poco.');
        mostra(fa, document.getElementById('a-esito'));
      }, function (e) {
        ba.disabled = false; ba.textContent = eta2;
        a.sbaglio(null, e && e.lento ? LENTO : 'Invio non riuscito: riprova tra poco.');
      });
    });
  }
  /* saltafila: QR Magaverse via email, attivato dallo staff dopo il pagamento */
  var fs = document.getElementById('form-saltafila');
  if (fs) {
    var es = document.getElementById('s-errore');
    var bs = document.getElementById('s-invia');
    var ets = bs.textContent;
    var ms = preparaModulo(fs, es);
    fs.addEventListener('submit', function (e) {
      e.preventDefault();
      if (bs.disabled) return;
      if (!ms.base()) return;
      if (!ms.v('nascita')) return ms.sbaglio(ms.el.nascita, 'Inserisci la data di nascita.');
      var anni = eta(ms.v('nascita'));
      if (anni < 18 || anni > 110) return ms.sbaglio(ms.el.nascita, 'Il Maga Gala è solo per maggiorenni: devi avere 18 anni compiuti il 31 dicembre.');
      if (!ms.el.accetta_termini.checked) return ms.sbaglio(ms.el.accetta_termini, 'Spunta la casella per inviare la richiesta.');
      ms.sbaglio(null, '');
      bs.disabled = true; bs.textContent = 'Invio…';
      chiama('rpc/richiedi_saltafila', {
        p_nome: ms.v('nome'), p_cognome: ms.v('cognome'), p_email: ms.v('email'), p_telefono: ms.v('telefono'),
        p_nascita: ms.v('nascita'), p_instagram: ms.v('instagram'), p_termini: true
      }).then(function (r) {
        bs.disabled = false; bs.textContent = ets;
        r = r || {};
        if (r.errore === 'troppi') return ms.sbaglio(null, 'Abbiamo già le tue richieste di oggi: controlla la tua email.');
        if (r.errore === 'eta') return ms.sbaglio(ms.el.nascita, 'Il Maga Gala è solo per maggiorenni.');
        if (r.errore) return ms.sbaglio(null, 'Controlla i dati e riprova.');
        if (r.ok !== true) return ms.sbaglio(null, 'Invio non riuscito: riprova tra poco.');
        document.getElementById('s-intro').hidden = true;
        mostra(fs, document.getElementById('s-esito'));
      }, function (e) {
        bs.disabled = false; bs.textContent = ets;
        ms.sbaglio(null, e && e.lento ? 'La risposta tarda ad arrivare. Prima di riprovare guarda se ti è arrivata l\'email col QR.' : 'Invio non riuscito: riprova tra poco.');
      });
    });
  }

  /* 1ª release: salva i dati e poi apre Posto Riservato (il link arriva dal server) */
  var fr = document.getElementById('form-release');
  if (fr) {
    var er = document.getElementById('r-errore');
    var br = document.getElementById('r-invia');
    var etr = br.textContent;
    var mr = preparaModulo(fr, er);
    fr.addEventListener('submit', function (e) {
      e.preventDefault();
      if (br.disabled) return;
      if (!mr.base()) return;
      if (!mr.v('nascita')) return mr.sbaglio(mr.el.nascita, 'Inserisci la data di nascita.');
      var anni = eta(mr.v('nascita'));
      if (anni < 18 || anni > 110) return mr.sbaglio(mr.el.nascita, 'Il Maga Gala è solo per maggiorenni: devi avere 18 anni compiuti il 31 dicembre.');
      if (!mr.el.accetta_termini.checked) return mr.sbaglio(mr.el.accetta_termini, 'Spunta la casella per inviare la richiesta.');
      mr.sbaglio(null, '');
      br.disabled = true; br.textContent = 'Invio…';
      chiama('rpc/gala_richiesta_release', {
        p_nome: mr.v('nome'), p_cognome: mr.v('cognome'), p_email: mr.v('email'), p_telefono: mr.v('telefono'),
        p_nascita: mr.v('nascita'), p_instagram: mr.v('instagram'), p_termini: true
      }).then(function (r) {
        br.disabled = false; br.textContent = etr;
        r = r || {};
        if (r.errore === 'chiusa') return mr.sbaglio(null, 'La 4ª release non è ancora aperta: apre a mezzanotte.');
        if (r.errore === 'troppi') return mr.sbaglio(null, 'Troppe richieste in questo momento: riprova tra un minuto.');
        if (r.errore === 'eta') return mr.sbaglio(mr.el.nascita, 'Il Maga Gala è solo per maggiorenni.');
        if (r.errore) return mr.sbaglio(null, 'Controlla i dati e riprova.');
        if (r.ok !== true) return mr.sbaglio(null, 'Invio non riuscito: riprova tra poco.');
        var buono = typeof r.link === 'string' && /^https:\/\//.test(r.link);
        var vai = document.getElementById('r-esito-link');
        if (buono) {
          vai.href = r.link;
          vai.hidden = false;
        } else {
          document.getElementById('r-esito-titolo').textContent = 'Abbiamo i tuoi dati';
          document.getElementById('r-esito-testo').textContent = 'Il link per comprare il biglietto non è disponibile in questo momento: ti ricontattiamo noi.';
        }
        document.getElementById('r-intro').hidden = true;
        mostra(fr, document.getElementById('r-esito'));
        if (buono) setTimeout(function () { window.location.assign(r.link); }, 900);
      }, function (e) {
        br.disabled = false; br.textContent = etr;
        mr.sbaglio(null, e && e.lento ? LENTO : 'Invio non riuscito: riprova tra poco.');
      });
    });
  }

  /* release che apre a un'ora precisa (data-apertura): fino ad allora si vede "Apre a mezzanotte", poi il pulsante.
     Vale anche per chi ha la pagina aperta. L'orario lo controlla comunque il server (gala_config, release_dal) */
  var lista = document.querySelector('.release[data-apertura]');
  if (lista) {
    var apertura = Date.parse(lista.getAttribute('data-apertura')), timer = 0;
    var aggiornaApertura = function () {
      clearTimeout(timer);
      var manca = apertura - Date.now(), aperta = manca <= 0;
      [].forEach.call(document.querySelectorAll('[data-prima-apertura]'), function (x) { x.hidden = aperta; });
      [].forEach.call(document.querySelectorAll('[data-dopo-apertura]'), function (x) { x.hidden = !aperta; });
      if (!aperta) timer = setTimeout(aggiornaApertura, Math.min(manca + 200, 60000));
    };
    aggiornaApertura();
    document.addEventListener('visibilitychange', function () { if (!document.hidden) aggiornaApertura(); });
    window.addEventListener('pageshow', aggiornaApertura);
  }

  /* fasce di prezzo: toccandone una si apre solo il suo modulo e la pagina ci arriva */
  var scelte = document.querySelectorAll('.release-scelta[data-apri]');
  [].forEach.call(scelte, function (b) {
    b.addEventListener('click', function () {
      var bersaglio = document.getElementById(b.getAttribute('data-apri'));
      if (!bersaglio) return;
      [].forEach.call(scelte, function (x) {
        var si = x === b;
        x.setAttribute('aria-expanded', si ? 'true' : 'false');
        var art = document.getElementById(x.getAttribute('data-apri'));
        if (art) art.classList.toggle('aperto', si);
      });
      var riduci = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
      bersaglio.scrollIntoView({ behavior: riduci ? 'auto' : 'smooth', block: 'start' });
      var primo = bersaglio.querySelector('input, button.gala-btn');
      if (primo) setTimeout(function () { primo.focus({ preventScroll: true }); }, riduci ? 0 : 700);
    });
  });
})();
