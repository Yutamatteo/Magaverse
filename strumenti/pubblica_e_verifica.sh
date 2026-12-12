#!/usr/bin/env bash
# Pubblica l'anteprima e verifica davvero che sia arrivata (GitHub e sito), in un solo comando.
# uso: bash strumenti/pubblica_e_verifica.sh "messaggio" [percorso/pagina.html "testo da trovare online"]
# - prepara da solo python3 (su questo PC si chiama py) e l'identità git
# - lancia strumenti/pubblica.sh
# - controlla che GitHub abbia lo stesso commit del ramo redesign-grafica
# - se passi pagina e testo, aspetta (max ~3 minuti) che il testo compaia nell'anteprima online;
#   se il testo c'è già PRIMA di pubblicare il controllo non proverebbe nulla: avviso, nessuna
#   pubblicazione, codice 3 (scegli un testo che esiste solo nella versione nuova)
# - se passi solo la pagina, confronta l'hash (sha256) del file pubblicato in locale con quello online;
#   se l'hash online era GIÀ uguale a quello del file nuovo prima di pubblicare, il controllo non
#   prova nulla: stampa ATTENZIONE ma NON blocca (a differenza del testo) e prosegue
# - MV_PROVA_SECCO=1 (con QUALSIASI combinazione di argomenti): non chiama mai pubblica.sh e non fa
#   push; fa solo i controlli possibili (testo già online sì/no, confronto hash) ed esce con
#   "prova a secco: nessuna pubblicazione"
# - l'hash online usa curl -sf: se la pagina online non si legge (rete, 404) lo script lo dice, senza
#   scambiare l'hash della stringa vuota per un hash valido
# codici: 0 ok, 1 errore di pubblicazione/push, 2 non ancora online, 3 testo già online prima
set -u
MSG="${1:?serve il messaggio}"
PAG="${2:-}"; TESTO="${3:-}"
QUI="$(cd "$(dirname "$0")/.." && pwd)"
BIN="${TMPDIR:-${TMP:-/tmp}}/mvbin"; mkdir -p "$BIN"
[ -x "$BIN/python3" ] || { printf '#!/bin/sh\nexec py "$@"\n' > "$BIN/python3"; chmod +x "$BIN/python3"; }
export PATH="$BIN:$PATH" GIT_AUTHOR_NAME=Claude GIT_AUTHOR_EMAIL=noreply@anthropic.com GIT_COMMITTER_NAME=Claude GIT_COMMITTER_EMAIL=noreply@anthropic.com
cd "$QUI"
MAIN="${MV_MAIN:-$QUI/../magaverse-main}"
ONLINE="https://www.magaverse.it/anteprima/redesign"
if [ -n "$PAG" ] && [ -n "$TESTO" ] && curl -s -m 20 "$ONLINE/$PAG?x=$RANDOM" | grep -qF "$TESTO"; then
  echo "ATTENZIONE: il testo c'era già online su $PAG prima di pubblicare: il controllo non prova nulla. Non pubblico: scegli un testo presente solo nella versione nuova."; exit 3
fi
SECCO=0; [ "${MV_PROVA_SECCO:-}" = "1" ] && SECCO=1
# stampa l'hash online; se curl fallisce (rete, 404) non stampa nulla e restituisce 1
hash_online() {
  # su file temporaneo: $(...) toglierebbe i newline finali e l'hash non coinciderebbe mai con quello locale
  local T; T=$(mktemp) || return 1
  curl -sf -m 20 -o "$T" "$ONLINE/$PAG?x=$RANDOM" || { rm -f "$T"; return 1; }
  tr -d '\015' < "$T" | sha256sum | cut -d' ' -f1; rm -f "$T"
}
# solo pagina: hash online PRIMA di pubblicare, per accorgersi se il controllo finale non prova nulla
HO_PRIMA=""
if [ -n "$PAG" ] && [ -z "$TESTO" ]; then
  if HO_PRIMA=$(hash_online); then :; else
    HO_PRIMA=""; echo "AVVISO: impossibile leggere $ONLINE/$PAG (curl fallito: rete o pagina non ancora online)"
    [ "$SECCO" = "1" ] && { echo "prova a secco: nessuna pubblicazione"; exit 1; }
  fi
fi
avvisa_se_gia_uguale() { # $1 = hash locale del file nuovo
  [ -n "$HO_PRIMA" ] && [ "$HO_PRIMA" = "$1" ] && echo "ATTENZIONE: $PAG online era già identica prima di pubblicare: il controllo hash non prova nulla per questa pubblicazione"
  return 0
}
if [ "$SECCO" = "1" ]; then
  if [ -n "$PAG" ] && [ -z "$TESTO" ]; then
    LOC="$MAIN/anteprima/redesign/$PAG"; [ -f "$LOC" ] || { echo "ERRORE: $LOC non esiste"; exit 1; }
    avvisa_se_gia_uguale "$(tr -d '\015' < "$LOC" | sha256sum | cut -d' ' -f1)"
  elif [ -n "$PAG" ]; then
    echo "testo non ancora online su $PAG: il controllo dopo la pubblicazione proverebbe qualcosa"
  fi
  echo "prova a secco: nessuna pubblicazione"; exit 0
fi
PUB=$(bash strumenti/pubblica.sh "$MSG" 2>&1); PUBRC=$?
printf '%s
' "$PUB" | grep -v "LF will be" | tail -3 || true
if [ "$PUBRC" != "0" ]; then echo "ERRORE: pubblica.sh è uscito con codice $PUBRC"; exit 1; fi
LOCALE=$(git rev-parse HEAD)
REMOTO=$(timeout 30 git ls-remote origin refs/heads/redesign-grafica | cut -f1)
# Se l'anteprima non è cambiata (commit solo su strumenti/ ecc.) pubblica.sh esce prima del push
# del ramo: lo spingiamo qui, senza forzare, così il commit non resta solo in locale.
if [ "$LOCALE" != "$REMOTO" ]; then
  timeout 180 git -c push.negotiate=true push -q origin redesign-grafica 2>&1 | grep -v "^remote:" | tail -2 || true
  REMOTO=$(timeout 30 git ls-remote origin refs/heads/redesign-grafica | cut -f1)
fi
if [ "$LOCALE" != "$REMOTO" ]; then echo "ERRORE: GitHub ha $REMOTO, in locale c'è $LOCALE (push non arrivato)"; exit 1; fi
echo "OK GitHub: redesign-grafica = ${LOCALE:0:7}"
if [ -n "$PAG" ] && [ -n "$TESTO" ]; then
  for i in $(seq 1 12); do
    if curl -s -m 20 "$ONLINE/$PAG?x=$RANDOM" | grep -qF "$TESTO"; then echo "OK online: $PAG"; exit 0; fi
    sleep 15
  done
  echo "ATTENZIONE: dopo 3 minuti il testo non è ancora online su $PAG (GitHub Pages lento?)"; exit 2
elif [ -n "$PAG" ]; then
  LOC="$MAIN/anteprima/redesign/$PAG"
  [ -f "$LOC" ] || { echo "ERRORE: $LOC non esiste"; exit 1; }
  # tolgo i ritorni a capo CR (ottale 015): su Windows git scrive i file locali con CRLF, Pages li serve con LF
  HL=$(tr -d '\015' < "$LOC" | sha256sum | cut -d' ' -f1)
  avvisa_se_gia_uguale "$HL"
  for i in $(seq 1 12); do
    HO=$(hash_online) || HO=""
    if [ -n "$HO" ] && [ "$HL" = "$HO" ]; then echo "OK online: $PAG identica al file pubblicato (sha256 ${HL:0:10})"; exit 0; fi
    sleep 15
  done
  echo "ATTENZIONE: dopo 3 minuti $PAG online è diversa dal file pubblicato (GitHub Pages lento?)"; exit 2
fi
