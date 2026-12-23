"""Genera la stagione come un'unica parete di foto che scende con la pagina (scorrimento
nativo, nessun calcolo durante lo scroll). uso: saga_build.py [pagina] [id,da,saltare]"""
import re, json, os, sys, glob
R = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
CFG = json.load(open(os.path.join(os.path.dirname(__file__), 'saga.json'), encoding='utf-8'))
TARGET = sys.argv[1] if len(sys.argv) > 1 else 'magaparty/index.html'  # l'hub (index.html) non ha più la parete
SALTA = set(sys.argv[2].split(',')) if len(sys.argv) > 2 else set()
CFG = [c for c in CFG if c['id'] not in SALTA]
N = 9  # tasselli per serata, tutti diversi (il telefono ne mostra 6)

# Maga Gala 27: la locandina viva del grafico (assets/gala27.css, assets/gala27.js)
G27 = "<div class=\"g27 g27-mini\"><img class=\"g27-logo\" src=\"/magaparty/assets/gala27/logo-maga-gala.svg\" alt=\"\" width=\"600\" height=\"240\" loading=\"lazy\"><video class=\"g27-stelle\" data-g27-video muted loop playsinline preload=\"none\" poster=\"/magaparty/assets/gala27/stelle-ferme.webp\" aria-hidden=\"true\"><source src=\"/magaparty/assets/gala27/stelle.webm\" type=\"video/webm\"><source src=\"/magaparty/assets/gala27/stelle.mp4\" type=\"video/mp4\"></video><img class=\"g27-maga\" src=\"/magaparty/assets/gala27/logo-maga.svg\" alt=\"\" width=\"386\" height=\"214\" loading=\"lazy\"><p class=\"g27-data\" aria-hidden=\"true\">31 <i>dic</i> 2026</p><p class=\"g27-titolo\" aria-hidden=\"true\">Capodanno <span><i>da</i> sogno</span></p><p class=\"g27-riga\" aria-hidden=\"true\">open bar<img src=\"/magaparty/assets/gala27/separatore.svg\" alt=\"\">posti limitati<img src=\"/magaparty/assets/gala27/separatore.svg\" alt=\"\">non fartelo raccontare</p></div>"

sezioni = []
for i, s in enumerate(CFG):
    t = s['tinta']
    link = ''.join(f'<a class="cap-btn{" cap-btn-vuoto" if k else ""}" href="{h}">{l}</a>' for k, (l, h) in enumerate(s['link']))
    testo = f'''<div class="notte-testo">
                    <p class="notte-quando">{s["quando"]}</p>
                    {(G27 + chr(10) + '                    ') if s["tipo"]=="gala" else ''}<h2 id="notte-{s["id"]}"{' class="mv-sr"' if s["tipo"]=="gala" else ''}>{s["titolo"]}</h2>
                    <p class="notte-frase">{s["frase"]}</p>{s.get("extra","")}
                    <div class="cap-link">{link}</div>
                </div>'''
    if s['tipo'] == 'gala':
        sezioni.append(f'''<section class="notte notte-gala cap-gala" style="--tinta:{t}" aria-labelledby="notte-{s["id"]}">
                <div class="cap-luce" aria-hidden="true"></div>
                <div class="telo telo-sx" aria-hidden="true"></div><div class="telo telo-dx" aria-hidden="true"></div><div class="mantovana" aria-hidden="true"></div>
                {testo}
            </section>''')
        continue
    tiles = sorted(glob.glob(f"{R}/assets/img/parete/{s['parete']}-*.webp"))
    from PIL import Image
    imgs = ''
    for k in range(min(N, len(tiles))):
        w, h = Image.open(tiles[k]).size
        src = tiles[k].replace(R, "").replace(chr(92), "/")  # percorsi con la barra normale anche su Windows
        imgs += f'<img src="{src}" alt="" width="{w}" height="{h}" loading="lazy" decoding="async">'
    loc = ' notte-locandine' if s['parete'] == 'format' else ''
    sezioni.append(f'''<section class="notte{loc}" style="--tinta:{t}" aria-labelledby="notte-{s["id"]}">
                <div class="notte-muro" aria-hidden="true">{imgs}</div>
                {testo}
            </section>''')

blocco = f'''<!-- SAGA:INIZIO · la stagione come un'unica parete di foto che scende con la pagina -->
        <div class="stagione-muro" data-saga>
            {"".join(sezioni)}
        </div>
        <!-- SAGA:FINE -->'''
if TARGET == 'index.html': sys.exit('index.html (hub) non contiene più la parete: usa magaparty/index.html')
idx = open(f'{R}/{TARGET}', encoding='utf-8').read()
idx = re.sub(r'<!-- SAGA:INIZIO.*?<!-- SAGA:FINE -->', lambda m: blocco, idx, flags=re.S)
open(f'{R}/{TARGET}', 'w', encoding='utf-8', newline='').write(idx)
print('ok', TARGET, len(CFG), 'serate')
