### Intern (Website)

- **Bau-Kern (W5-1):** Neue reine Bausteine in `shared/website/bau/` für den späteren Bau-Dienst – noch ohne Dienst, nichts davon ist in
  der Erweiterung sichtbar. `bauStand` ermittelt den Online-Stand **ohne Entwurf** aus den „Veröffentlicht“-Kategorien (bei mehreren Kopien
  einer Seite gilt die jüngste, Menüpunkte auf nicht veröffentlichte Seiten fallen weg, fehlende Einstellungen heißen „es wird nichts
  gebaut“); `websiteBauen` macht daraus die vollständige, deterministische Dateiliste (Seiten, `404.html`, Stylesheet und Skript mit Hash im
  Namen, `robots.txt`) samt Bild- und Schriftliste, Warnungen und Fingerabdruck. Genaueres in `docs/betrieb/WEBSITE.md`, „Bau-Kern (W5-1)“.
- **Seiten-Skript** `shared/website/website.js` (Handy-Menü und YouTube-Einwilligung): ohne Zustimmung lädt nichts von YouTube; nach
  „YouTube erlauben“ (oder dem Abspiel-Knopf der Sperre) ersetzt ein Player von youtube-nocookie.com die Sperre, „Nur notwendige“ lädt
  nichts, „Einwilligung ändern“ holt die Sperre zurück. Ohne `localStorage` stürzt nichts ab. Neue Regel `.w-video iframe` im Stylesheet.
- Die Bedingung „zeigt der Menüpunkt auf eine Seite, die nicht online ist?“ steht jetzt einmal (`zeigtAufSeiteOffline`, `freigabe.ts`) und wird
  von der Freigabe und vom Bau benutzt; ebenso der Lizenz-Dateiname einer Schrift (`lizenzDatei`, `schriften.ts`) von Bau und Schrift-Wächter.
- ESLint: eigener Block für `shared/website/website.js` (ohne Typinformation, `ecmaVersion: 2017`).
