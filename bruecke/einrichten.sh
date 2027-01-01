#!/bin/bash
# ProPresenter-Brücke des Dienstplaners – einrichten, aktualisieren oder entfernen (Mac). A17-6c.
#
# Einrichten und aktualisieren (dieselbe Zeile, im Terminal – NICHT über den Browser laden, der Mac sperrt die Datei sonst):
#   curl -fsSL https://raw.githubusercontent.com/FAlwin/churchtools-gemeinde-apps/main/bruecke/einrichten.sh | bash
# Entfernen:
#   curl -fsSL https://raw.githubusercontent.com/FAlwin/churchtools-gemeinde-apps/main/bruecke/einrichten.sh | bash -s -- entfernen
#
# Weitere Angaben (hinter `bash -s --`):
#   --version X.Y.Z[-rcN]  andere Version als die hier eingetragene (Vorabversionen zum Testen)
#   --quelle <https-adresse|ordner>  woher Archiv und SHA256SUMS kommen (Standard: der GitHub-Release; auch BRUECKE_QUELLE)
#   --nicht-oeffnen        die Seite der Brücke danach nicht im Browser öffnen
#   --wartezeit <s>        so lange auf die neue Brücke warten (Standard 60)
#   entfernen --ja | --behalten   Einstellungen und Anmelde-Schlüssel ohne Rückfrage löschen bzw. behalten
#
# Was passiert (Bauplan A17-6, Punkt 3): laden → Prüfsumme → daneben entpacken → `--version` probieren → alte Brücke
# beenden → `programm/` tauschen → Autostart (LaunchAgent, Neustart nur nach Fehler-Ende) → starten → warten, bis die
# Seite die neue Version meldet → Seite öffnen. Scheitert etwas vor dem Tausch, läuft die alte Brücke weiter; meldet sich
# die neue nicht, kommt die alte zurück. `einstellungen.json`, `token`, `merkliste.json` und `protokoll.txt` bleiben
# immer; `~/propresenter-bruecke` (der Ordner vor A17-6b) wird nicht angefasst. In ChurchTools wird nie etwas gelöscht,
# der Anmelde-Schlüssel dort nie widerrufen.
#
# Alles steht in Funktionen und läuft erst in der letzten Zeile: Bricht das Laden über `curl | bash` mittendrin ab,
# passiert nichts Halbes.

set -euo pipefail

# Die Version, die diese Zeile einrichtet. Dieselbe Nummer steht in einrichten.ps1 (Wächter bruecke/paket.test.mjs).
BRUECKE_VERSION="1.0.0"
REPO="FAlwin/churchtools-gemeinde-apps"
# Ordnername wie standardOrdner() in bruecke/src/einstellungen.ts (Wächter bruecke/paket.test.mjs).
ORDNER_NAME="ProPresenter-Bruecke"
LABEL="io.github.falwin.propresenter-bruecke"

ORDNER="$HOME/Library/Application Support/$ORDNER_NAME"
PROGRAMM="$ORDNER/programm"
PLIST="$HOME/Library/LaunchAgents/$LABEL.plist"
DOMAIN="gui/$(id -u)"
DATEN=(einstellungen.json token merkliste.json protokoll.txt protokoll.alt.txt)

sag() { printf '%s\n' "$*"; }
stirb() {
  printf '\nFehler: %s\n' "$*" >&2
  exit 1
}

# ---------------------------------------------------------------------------------------------------------------- Helfer

# Ein Feld aus laeuft.json (von der Brücke mit JSON.stringify geschrieben: "feld": wert).
lauf_feld() {
  [ -f "$ORDNER/laeuft.json" ] || return 0
  sed -n "s/^ *\"$1\": *\"\{0,1\}\([^\",]*\)\"\{0,1\},\{0,1\} *$/\1/p" "$ORDNER/laeuft.json" | head -n 1
}

# Die Antwort der Seite unter einem Port: "<id> <version>" – leer, wenn dort keine Brücke antwortet.
seite_fragen() {
  local roh
  roh=$(curl -fsS --max-time 2 "http://127.0.0.1:$1/programm" 2>/dev/null) || return 0
  printf '%s %s\n' \
    "$(printf '%s' "$roh" | sed -n 's/.*"id":"\([^"]*\)".*/\1/p')" \
    "$(printf '%s' "$roh" | sed -n 's/.*"version":"\([^"]*\)".*/\1/p')"
}

prozess_lebt() { [ -n "$1" ] && kill -0 "$1" 2>/dev/null; }

# Läuft der Prozess aus UNSEREM programm/? Nur solche beendet dieses Skript.
ist_unser() {
  local befehl
  befehl=$(ps -ww -p "$1" -o command= 2>/dev/null) || return 1
  case "$befehl" in "$PROGRAMM/node "*) return 0 ;; *) return 1 ;; esac
}

unsere_prozesse() {
  ps -ww -axo pid=,command= | while read -r pid befehl; do
    case "$befehl" in "$PROGRAMM/node "*) printf '%s\n' "$pid" ;; esac
  done
}

# Nur die Brücke aus programm/ beenden: erst bitten (TERM), nach 15 s hart.
unsere_beenden() {
  launchctl bootout "$DOMAIN/$LABEL" 2>/dev/null || true
  local pids pid i
  pids=$(unsere_prozesse)
  [ -z "$pids" ] && return 0
  for pid in $pids; do kill -TERM "$pid" 2>/dev/null || true; done
  for i in $(seq 1 150); do
    pids=$(unsere_prozesse)
    [ -z "$pids" ] && return 0
    sleep 0.1
  done
  for pid in $pids; do kill -KILL "$pid" 2>/dev/null || true; done
  sleep 0.5
}

holen() { # holen <name> <ziel>
  case "$QUELLE" in
    https://*) curl -fsSL --proto '=https' --retry 3 -o "$2" "$QUELLE/$1" || stirb "$1 ließ sich nicht laden ($QUELLE/$1)." ;;
    *) cp "$QUELLE/$1" "$2" 2>/dev/null || stirb "$1 fehlt in $QUELLE." ;;
  esac
}

xml() { printf '%s' "$1" | sed -e 's/&/\&amp;/g' -e 's/</\&lt;/g' -e 's/>/\&gt;/g'; }

autostart_schreiben() {
  mkdir -p "$(dirname "$PLIST")"
  local tmp="$PLIST.neu-$$"
  cat >"$tmp" <<PLIST
<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN" "http://www.apple.com/DTDs/PropertyList-1.0.dtd">
<plist version="1.0">
<dict>
  <key>Label</key>
  <string>$LABEL</string>
  <key>ProgramArguments</key>
  <array>
    <string>$(xml "$PROGRAMM/node")</string>
    <string>$(xml "$PROGRAMM/bruecke.cjs")</string>
  </array>
  <key>WorkingDirectory</key>
  <string>$(xml "$ORDNER")</string>
  <key>RunAtLoad</key>
  <true/>
  <!-- Neustart nur nach einem Fehler-Ende: Ein zweiter Start, der „läuft schon“ sagt, endet mit 0 und bleibt aus. -->
  <key>KeepAlive</key>
  <dict>
    <key>SuccessfulExit</key>
    <false/>
  </dict>
  <key>ThrottleInterval</key>
  <integer>30</integer>
  <!-- Das Protokoll schreibt die Brücke selbst (protokoll.txt); hier landet nur, was vor ihm scheitert. -->
  <key>StandardOutPath</key>
  <string>/dev/null</string>
  <key>StandardErrorPath</key>
  <string>$(xml "$ORDNER/start-fehler.txt")</string>
</dict>
</plist>
PLIST
  mv -f "$tmp" "$PLIST"
}

autostart_laden() {
  launchctl bootstrap "$DOMAIN" "$PLIST" 2>/dev/null || {
    # Schon geladen (z. B. von einem früheren, abgebrochenen Lauf): einmal ab- und wieder anmelden.
    launchctl bootout "$DOMAIN/$LABEL" 2>/dev/null || true
    sleep 1
    launchctl bootstrap "$DOMAIN" "$PLIST"
  }
}

# Warten, bis die Brücke aus programm/ die Version $1 meldet – laeuft.json UND die Seite unter seinem Port, gleiche
# Lauf-Kennung. Gibt den Port aus.
warten_auf() {
  local soll="$1" bis=$((SECONDS + WARTEZEIT)) pid port id antwort
  while [ "$SECONDS" -lt "$bis" ]; do
    pid=$(lauf_feld pid)
    port=$(lauf_feld port)
    id=$(lauf_feld id)
    if [ -n "$port" ] && prozess_lebt "$pid" && ist_unser "$pid"; then
      antwort=$(seite_fragen "$port")
      if [ "$antwort" = "$id $soll" ]; then
        printf '%s\n' "$port"
        return 0
      fi
    fi
    sleep 0.5
  done
  return 1
}

# ------------------------------------------------------------------------------------------------------------ Einrichten

system_pruefen() {
  [ "$(uname -s)" = Darwin ] || stirb "Dieses Skript ist für den Mac. Unter Windows: einrichten.ps1."
  local v haupt neben
  v=$(sw_vers -productVersion)
  haupt=${v%%.*}
  neben=$(printf '%s' "$v" | cut -d. -f2)
  if [ "$haupt" -lt 13 ] || { [ "$haupt" -eq 13 ] && [ "${neben:-0}" -lt 5 ]; }; then
    stirb "macOS $v ist zu alt – die Brücke braucht macOS 13.5 oder neuer."
  fi
  if [ "$(sysctl -n hw.optional.arm64 2>/dev/null || echo 0)" = 1 ]; then
    ARCHIV="bruecke-mac-arm64.tar.gz"
  else
    ARCHIV="bruecke-mac-x64.tar.gz"
  fi
}

# Geladen wird nur über https oder aus einem Ordner – geprüft, bevor irgendetwas angelegt wird.
quelle_pruefen() {
  case "$QUELLE" in
    https://*) ;;
    *://*) stirb "Als Quelle geht nur eine Adresse mit https:// oder ein Ordner – nichts geändert." ;;
  esac
}

einrichten() {
  quelle_pruefen
  system_pruefen
  sag "ProPresenter-Brücke $VERSION einrichten"
  sag "  Ordner: $ORDNER"
  mkdir -p "$ORDNER"
  chmod 700 "$ORDNER"
  rm -rf "$ORDNER"/.neu-*
  NEU="$ORDNER/.neu-$$"
  mkdir "$NEU"
  trap 'rm -rf "$NEU"' EXIT

  # 1. Laden und prüfen – bis zum Tausch bleibt die laufende Brücke unberührt.
  sag "  Laden: $ARCHIV"
  holen "$ARCHIV" "$NEU/$ARCHIV"
  holen SHA256SUMS "$NEU/SHA256SUMS"
  local soll ist anzahl
  anzahl=$(awk -v n="$ARCHIV" '$2 == n || $2 == "*" n' "$NEU/SHA256SUMS" | wc -l | tr -d ' ')
  [ "$anzahl" = 1 ] || stirb "$ARCHIV steht nicht genau einmal in SHA256SUMS."
  soll=$(awk -v n="$ARCHIV" '$2 == n || $2 == "*" n { print tolower($1) }' "$NEU/SHA256SUMS")
  ist=$(shasum -a 256 "$NEU/$ARCHIV" | cut -d' ' -f1)
  [ "$ist" = "$soll" ] || stirb "Die Prüfsumme von $ARCHIV stimmt nicht – es wurde nichts geändert."
  sag "  Prüfsumme stimmt."

  tar -xzf "$NEU/$ARCHIV" -C "$NEU" || stirb "$ARCHIV ließ sich nicht entpacken."
  [ -x "$NEU/programm/node" ] && [ -f "$NEU/programm/bruecke.cjs" ] || stirb "$ARCHIV enthält kein vollständiges programm/."
  xattr -dr com.apple.quarantine "$NEU/programm" 2>/dev/null || true
  local gemeldet
  gemeldet=$("$NEU/programm/node" "$NEU/programm/bruecke.cjs" --version 2>/dev/null) || gemeldet=""
  [ "$gemeldet" = "$VERSION" ] || stirb "Die geladene Brücke meldet „${gemeldet}“ statt $VERSION – nichts geändert."

  # 2. Hält eine Brücke von woanders (z. B. aus dem Terminal gestartet) den Ordner, endete die neue sofort wieder.
  local pid port antwort
  pid=$(lauf_feld pid)
  port=$(lauf_feld port)
  if prozess_lebt "$pid" && ! ist_unser "$pid" && [ -n "$port" ]; then
    antwort=$(seite_fragen "$port")
    if [ -n "$antwort" ] && [ "${antwort%% *}" = "$(lauf_feld id)" ]; then
      stirb "In $ORDNER läuft schon eine Brücke, die nicht von dieser Einrichtung stammt (Prozess $pid, Seite http://127.0.0.1:$port). Bitte diese zuerst beenden – nichts geändert."
    fi
  fi

  # 3. Tauschen.
  if [ -d "$PROGRAMM" ]; then
    sag "  Bisherige Brücke beenden und tauschen …"
  else
    sag "  Brücke einsetzen und starten …"
  fi
  unsere_beenden
  rm -rf "$ORDNER/programm.alt" "$ORDNER/programm.kaputt"
  local hatte_alt=0
  if [ -d "$PROGRAMM" ]; then
    mv "$PROGRAMM" "$ORDNER/programm.alt"
    hatte_alt=1
  fi
  mv "$NEU/programm" "$PROGRAMM"

  # 4. Autostart und Start – meldet sich die neue nicht, kommt die alte zurück.
  local fehler=""
  autostart_schreiben
  if ! autostart_laden; then
    fehler="Der Autostart (launchctl) ließ sich nicht einrichten."
  elif ! port=$(warten_auf "$VERSION"); then
    fehler="Die neue Brücke hat sich nach $WARTEZEIT Sekunden nicht mit Version $VERSION gemeldet."
  fi
  if [ -n "$fehler" ]; then
    sag "  $fehler"
    unsere_beenden
    mv "$PROGRAMM" "$ORDNER/programm.kaputt"
    if [ "$hatte_alt" = 1 ]; then
      mv "$ORDNER/programm.alt" "$PROGRAMM"
      autostart_laden 2>/dev/null || true
      sag "  Die bisherige Brücke ist wieder eingesetzt."
    else
      rm -f "$PLIST"
    fi
    rm -rf "$ORDNER/programm.kaputt"
    stirb "$fehler Was die Brücke dazu schreibt, steht in $ORDNER/protokoll.txt."
  fi
  rm -rf "$ORDNER/programm.alt"

  sag ""
  sag "Fertig: Die ProPresenter-Brücke $VERSION läuft und startet bei jeder Anmeldung von selbst."
  sag "Ihre Seite: http://127.0.0.1:$port"
  if [ "$OEFFNEN" = 1 ]; then open "http://127.0.0.1:$port/" 2>/dev/null || true; fi
}

# ------------------------------------------------------------------------------------------------------------- Entfernen

entfernen() {
  [ "$(uname -s)" = Darwin ] || stirb "Dieses Skript ist für den Mac. Unter Windows: einrichten.ps1."
  sag "ProPresenter-Brücke entfernen"
  unsere_beenden
  rm -f "$PLIST"
  if [ -d "$ORDNER" ]; then
    rm -rf "$PROGRAMM" "$ORDNER/programm.alt" "$ORDNER/programm.kaputt" "$ORDNER"/.neu-* "$ORDNER/start-fehler.txt"
    # laeuft.json und liegen gebliebene Hilfsdateien des Schlüssels (TOKEN_REST in einstellungen.ts) nur, wenn die Brücke
    # dazu nicht mehr lebt (eine von woanders gestartete bleibt unberührt).
    if ! prozess_lebt "$(lauf_feld pid)"; then
      rm -f "$ORDNER/laeuft.json"
      local h='[0-9a-f]' rest
      for rest in "$ORDNER"/token.neu-$h$h$h$h$h$h$h$h; do
        if [ -f "$rest" ]; then rm -f "$rest"; fi
      done
    fi
  fi
  sag "  Programm und Autostart sind entfernt."

  local da=() d
  for d in "${DATEN[@]}"; do [ -e "$ORDNER/$d" ] && da+=("$d"); done
  if [ "${#da[@]}" -gt 0 ]; then
    local loeschen="$DATEN_LOESCHEN"
    if [ -z "$loeschen" ]; then
      loeschen=nein
      # Bei `curl … | bash` ist die Eingabe das Skript selbst – gefragt wird über das Terminal. Ohne Terminal: behalten.
      if (: </dev/tty) 2>/dev/null; then
        printf '  Einstellungen und Anmelde-Schlüssel auf diesem Rechner auch löschen? (%s) [j/N] ' "${da[*]}"
        local antwort=""
        read -r antwort </dev/tty || true
        case "$antwort" in j | J | ja | Ja | JA) loeschen=ja ;; esac
      fi
    fi
    if [ "$loeschen" = ja ]; then
      for d in "${da[@]}"; do rm -f "$ORDNER/$d"; done
      rmdir "$ORDNER" 2>/dev/null || true
      sag "  Einstellungen und Anmelde-Schlüssel auf diesem Rechner sind gelöscht."
    else
      sag "  Einstellungen und Anmelde-Schlüssel bleiben in $ORDNER (für ein späteres Einrichten)."
    fi
  else
    rmdir "$ORDNER" 2>/dev/null || true
  fi
  sag "In ChurchTools wurde nichts gelöscht – auch der Anmelde-Schlüssel des Kontos bleibt dort, wie er ist."
}

# ------------------------------------------------------------------------------------------------------------------ Start

haupt() {
  local aktion=einrichten
  VERSION="$BRUECKE_VERSION"
  QUELLE="${BRUECKE_QUELLE:-}"
  OEFFNEN=1
  WARTEZEIT=60
  DATEN_LOESCHEN=""
  while [ $# -gt 0 ]; do
    case "$1" in
      einrichten | entfernen) aktion="$1" ;;
      --version) VERSION="${2:?--version braucht eine Angabe}"; shift ;;
      --quelle) QUELLE="${2:?--quelle braucht eine Angabe}"; shift ;;
      --nicht-oeffnen) OEFFNEN=0 ;;
      --wartezeit) WARTEZEIT="${2:?--wartezeit braucht eine Angabe}"; shift ;;
      --ja) DATEN_LOESCHEN=ja ;;
      --behalten) DATEN_LOESCHEN=nein ;;
      *) stirb "Unbekannte Angabe „${1}“." ;;
    esac
    shift
  done
  printf '%s' "$VERSION" | grep -Eq '^[0-9]+\.[0-9]+\.[0-9]+(-[0-9A-Za-z.-]+)?$' || stirb "Version „${VERSION}“ ist ungültig."
  QUELLE="${QUELLE:-https://github.com/$REPO/releases/download/bruecke-v$VERSION}"
  QUELLE="${QUELLE%/}"
  "$aktion"
}

haupt "$@"
