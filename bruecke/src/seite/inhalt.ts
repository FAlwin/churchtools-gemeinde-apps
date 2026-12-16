/**
 * **Die Einrichtungsseite selbst** (A17-5) – HTML, Stil und Skript als Text, damit sie ohne Bündler (tsx) und später in
 * der Einzeldatei (A17-6) mitkommt. Schlicht nach dem Entwurf `dienstplaner-planung/entwurf/a17-5-einrichtung.html`:
 * Systemschrift, nichts aus dem Netz. Skript und Stil sind eigene Wege (`/seite.js`, `/seite.css`), weil die
 * Sicherheitsregel der Seite nichts Eingebettetes erlaubt. Das Skript setzt Texte nur über `textContent` ein.
 */

export const SEITE_HTML = `<!DOCTYPE html>
<html lang="de">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>ProPresenter-Brücke</title>
<link rel="stylesheet" href="/seite.css">
<script src="/seite.js" defer></script>
</head>
<body>
<main>
  <div class="kopf"><h1>ProPresenter-Brücke</h1><span id="etikett" class="etikett grau">…</span></div>
  <p class="leise">verbindet ProPresenter auf diesem Rechner mit dem Dienstplaner in ChurchTools.</p>
  <div id="hinweis" class="meldung gelb" hidden></div>
  <section id="neu" hidden>
    <div class="karte">
      <h2>Noch nicht eingerichtet</h2>
      <p>Die Anmeldung über diese Seite kommt mit dem nächsten Schritt. Bis dahin liegen <code>einstellungen.json</code> und
      <code>token</code> im Ordner der Brücke (siehe Protokoll).</p>
    </div>
  </section>
  <section id="laeuft" hidden>
    <p class="leise">Diese Seite darf zu bleiben – die Brücke läuft im Hintergrund weiter.</p>
    <div id="zeilen" class="zeilen"></div>
  </section>
  <div class="karte">
    <h2>Protokoll <span class="klein">· die letzten Zeilen, Schlüssel und Passwort nie</span></h2>
    <pre id="protokoll" class="protokoll"></pre>
    <div class="rechts"><button id="kopieren" class="knopf still" type="button">Protokoll kopieren</button></div>
  </div>
  <p class="fuss" id="fuss"></p>
</main>
</body>
</html>
`;

/**
 * Eigenes kleines Stylesheet: Die Seite läuft ohne Vite und SCSS. Farben und Rundungen tragen dieselben Namen und Werte
 * wie in `ui/design/_variables.scss` (`--r-card`/`--r-tile`/`--r-ctrl`), damit eine Rundung nur an einer Stelle steht.
 */
export const SEITE_CSS = `:root{color-scheme:light;--bg:#f1f5f9;--t:#0f172b;--t2:#62748e;--line:#e2e8f0;--blue:#155dfc;--red:#e7000b;
--r-card:8px;--r-tile:6px;--r-ctrl:4px;
--ui:ui-sans-serif,system-ui,-apple-system,"Segoe UI",Roboto,Arial,sans-serif;--mono:ui-monospace,SFMono-Regular,Menlo,Consolas,monospace}
*{box-sizing:border-box}
body{margin:0;background:var(--bg);font-family:var(--ui);color:var(--t);font-size:14px;line-height:1.45}
main{max-width:640px;margin:0 auto;padding:24px 20px 40px}
.kopf{display:flex;align-items:center;gap:10px}
h1{margin:0;font-size:20px}
h2{margin:0 0 8px;font-size:14px}
.klein{font-weight:400;color:var(--t2);font-size:12px}
.leise{color:var(--t2);font-size:13px;margin:2px 0 10px}
.karte{background:#fff;border:1px solid var(--line);border-radius:var(--r-card);padding:14px 16px;margin:12px 0}
.karte p{margin:0}
.zeilen{border:1px solid var(--line);border-radius:var(--r-tile);background:#fff}
.zeile{display:flex;gap:10px;align-items:center;padding:9px 12px}
.zeile+.zeile{border-top:1px solid var(--line)}
.zeile .w{flex:1;min-width:0}
.zeile small{display:block;color:var(--t2);font-size:12px}
.etikett{display:inline-block;font-size:11.5px;font-weight:700;border-radius:var(--r-ctrl);padding:1px 7px;white-space:nowrap}
.etikett.gruen{background:#dcfce7;color:#166534}.etikett.rot{background:#fee2e2;color:#991b1b}
.etikett.grau{background:#e2e8f0;color:#334155}.etikett.blau{background:#dbeafe;color:#1e40af}.etikett.gelb{background:#fef3c7;color:#92400e}
.meldung{border-radius:var(--r-tile);padding:9px 12px;font-size:13px;margin:8px 0}
.meldung.gelb{background:#fffbeb;border:1px solid #fde68a;color:#78350f}
.meldung.rot{background:#fef2f2;border:1px solid #fecaca;color:#7f1d1d}
.protokoll{background:#0f172b;color:#e2e8f0;border-radius:var(--r-tile);padding:10px 12px;font:12px/1.55 var(--mono);max-height:240px;overflow:auto;white-space:pre-wrap;margin:0}
.rechts{display:flex;justify-content:flex-end;margin-top:6px}
.knopf{font:inherit;font-size:13px;border-radius:var(--r-ctrl);padding:7px 14px;cursor:pointer;border:1px solid #c9d2de;background:#fff;color:var(--t)}
.knopf.still{border-color:transparent;background:none;color:var(--blue);padding:4px}
code{font:12px var(--mono);background:#e2e8f0;padding:0 4px;border-radius:3px}
.fuss{color:var(--t2);font-size:12px;text-align:center;margin-top:18px}
[hidden]{display:none!important}
`;

export const SEITE_JS = `"use strict";
(function () {
  var TAKT_MS = 3000;
  var letzteZeilen = [];
  function $(id) { return document.getElementById(id); }
  function etikett(el, e) { el.className = "etikett " + e.farbe; el.textContent = e.text; }
  function zeichne(s) {
    etikett($("etikett"), s.etikett);
    $("hinweis").hidden = !s.hinweis;
    $("hinweis").textContent = s.hinweis || "";
    $("neu").hidden = s.phase !== "nicht-eingerichtet";
    $("laeuft").hidden = s.phase !== "laeuft";
    var box = $("zeilen");
    box.replaceChildren();
    (s.zeilen || []).forEach(function (z) {
      var zeile = document.createElement("div"); zeile.className = "zeile";
      var w = document.createElement("span"); w.className = "w"; w.textContent = z.titel;
      var t = document.createElement("small"); t.textContent = z.text; w.appendChild(t);
      var e = document.createElement("span"); etikett(e, z.etikett);
      zeile.appendChild(w); zeile.appendChild(e); box.appendChild(zeile);
    });
    letzteZeilen = s.protokoll || [];
    var p = $("protokoll");
    var unten = p.scrollTop + p.clientHeight >= p.scrollHeight - 4;
    p.textContent = letzteZeilen.join("\\n");
    if (unten) p.scrollTop = p.scrollHeight;
    $("fuss").textContent = "Brücke " + s.version + " · " + s.adresse;
  }
  function laden() {
    fetch("/zustand", { cache: "no-store" })
      .then(function (r) { if (!r.ok) throw new Error(String(r.status)); return r.json(); })
      .then(zeichne)
      .catch(function () {
        etikett($("etikett"), { text: "Brücke antwortet nicht", farbe: "rot" });
      });
  }
  document.addEventListener("DOMContentLoaded", function () {
    $("kopieren").addEventListener("click", function () {
      if (navigator.clipboard) void navigator.clipboard.writeText(letzteZeilen.join("\\n"));
    });
    laden();
    setInterval(laden, TAKT_MS);
  });
})();
`;
