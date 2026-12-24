"""Apre le pagine con l'orologio del browser spostato, per vedere una serata prima, durante e dopo.

uso:  py strumenti/orologio.py index.html magaparty/index.html --ore 2026-12-31T23:30 2027-01-01T05:00 [opzioni]

--ore       uno o più momenti, ora italiana (senza fuso: +01:00 d'inverno, +02:00 d'estate, lo decide lo script)
--cerca     testi da cercare: per ognuno dice se si VEDE nella pagina (SI/no), anche se fuori dallo schermo
--foto DIR  salva l'elemento indicato con --parte (o la prima schermata) per ogni pagina e momento, mai nel repository
--parte     selettore CSS da fotografare, es. ".hub-gala"
--passa S   dopo il caricamento lascia passare S secondi veri (per vedere un cambio dal vivo: es. 22:59:57 e --passa 6)
--pc        schermo da PC 1280x800 (senza: telefono 390x844)
Ogni riga: OK / ERRORE  pagina  momento  errori-js  scorrimento. Esce con codice 1 se c'è un errore.
Sono bloccate tutte le richieste che non sono in lettura (niente moduli inviati per sbaglio).
"""
import argparse, asyncio, os, sys
from datetime import datetime, timedelta, timezone
from playwright.async_api import async_playwright
import controlla

# testo visibile: come lo vede una persona, senza display:none, visibility:hidden, opacity:0 e i testi .mv-sr
VISIBILE = """testo => {
  const giro = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
  const piano = s => s.replace(/\\s+/g, ' ').trim().toLowerCase();
  let tutto = '';
  while (giro.nextNode()) {
    const e = giro.currentNode.parentElement;
    if (!e || /^(SCRIPT|STYLE|NOSCRIPT|TEMPLATE)$/.test(e.tagName) || e.closest('.mv-sr')) continue;
    if (!e.checkVisibility({ visibilityProperty: true })) continue;
    tutto += giro.currentNode.data;
  }
  return piano(tutto).includes(piano(testo));
}"""


INSIEME = 4  # pagine aperte nello stesso momento


def ora_italiana(testo):
    """Momento in ora italiana. Il fuso è calcolato qui: su Windows Python non ha i dati dei fusi (tzdata)."""
    q = datetime.fromisoformat(testo)
    if q.tzinfo:
        return q
    ultima = lambda mese: max(datetime(q.year, mese, g) for g in range(25, 32) if datetime(q.year, mese, g).weekday() == 6)
    estate = ultima(3) + timedelta(hours=2) <= q < ultima(10) + timedelta(hours=3)
    return q.replace(tzinfo=timezone(timedelta(hours=2 if estate else 1)))


async def main(a):
    base = controlla.BASE or f"http://localhost:{controlla.PORTA}"
    schermo = (dict(viewport={"width": 1280, "height": 800}) if a.pc else
               dict(viewport={"width": 390, "height": 844}, device_scale_factor=2, is_mobile=True, has_touch=True))
    async with async_playwright() as p:
        b = await p.chromium.launch(args=controlla.GPU)
        posti = asyncio.Semaphore(2 if controlla.BASE else INSIEME)

        async def prova(pag, ora):
            async with posti:
                righe = []
                ctx = await b.new_context(**schermo, timezone_id="Europe/Rome", locale="it-IT")
                await ctx.route("**/*", lambda r: r.continue_() if r.request.method in ("GET", "HEAD", "OPTIONS") else r.abort())
                pg = await ctx.new_page()
                await pg.clock.install(time=ora_italiana(ora))
                errs = []
                pg.on("pageerror", lambda e: errs.append(str(e)[:120]))
                # ERR_FAILED in console è una richiesta bloccata da noi qui sopra, non un errore della pagina
                pg.on("console", lambda m: errs.append(m.text[:120]) if m.type == "error" and "ERR_FAILED" not in m.text else None)
                risposta = await pg.goto(f"{base}/{pag}", wait_until="load")
                if risposta and risposta.status >= 400:
                    errs.append(f"la pagina risponde {risposta.status}")
                await pg.wait_for_timeout(1500 + int(a.passa * 1000))
                largo = await pg.evaluate("document.documentElement.scrollWidth > innerWidth")
                ko = bool(errs or largo)
                righe.append(f"{'ERRORE' if ko else 'OK    '} {pag or 'hub'}  {ora}  js:{len(errs)}  scorrimento:{'SI' if largo else 'no'}"
                             + ("  -> " + " | ".join(errs[:3]) if errs else ""))
                for t in a.cerca:
                    righe.append(f"         {'SI' if await pg.evaluate(VISIBILE, t) else 'no'}  \"{t}\"")
                if a.foto:
                    os.makedirs(a.foto, exist_ok=True)
                    f = os.path.join(a.foto, f"{(pag or 'hub').replace('/', '_').replace('.html', '')}_{ora.replace(':', '')}{'_pc' if a.pc else ''}.png")
                    if a.parte:
                        el = pg.locator(a.parte).first
                        await el.scroll_into_view_if_needed()
                        await pg.wait_for_timeout(1200)
                        await el.screenshot(path=f)
                    else:
                        await pg.screenshot(path=f)
                await ctx.close()
                return ko, righe

        async def prova_sicura(pag, ora):
            # un timeout o un errore su una pagina non deve nascondere l'esito delle altre
            try:
                return await prova(pag, ora)
            except Exception as e:
                return True, [f"ERRORE {pag or 'hub'}  {ora}  non controllata -> {str(e).splitlines()[0][:160]}"]

        esiti = await asyncio.gather(*(prova_sicura(pag, ora) for ora in a.ore for pag in a.pagine))
        await b.close()
    for _, righe in esiti:
        print("\n".join(righe))
    return 1 if any(ko for ko, _ in esiti) else 0


if __name__ == "__main__":
    sys.stdout.reconfigure(encoding="utf-8")
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("pagine", nargs="+")
    ap.add_argument("--ore", nargs="+", required=True)
    ap.add_argument("--cerca", nargs="+", default=[])
    ap.add_argument("--foto")
    ap.add_argument("--parte")
    ap.add_argument("--passa", type=float, default=0)
    ap.add_argument("--pc", action="store_true")
    a = ap.parse_args()
    server = controlla.avvia_server()
    try:
        sys.exit(asyncio.run(main(a)))
    finally:
        if server:
            server.terminate()
