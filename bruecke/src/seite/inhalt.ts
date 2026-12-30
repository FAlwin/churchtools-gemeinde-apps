/**
 * **Die Einrichtungsseite selbst** (A17-5) – HTML, Stil und Skript als Text, damit sie ohne Bündler (tsx) und später in
 * der Einzeldatei (A17-6) mitkommt. Schlicht nach dem Entwurf `dienstplaner-planung/entwurf/a17-5-einrichtung.html`:
 * Systemschrift, nichts aus dem Netz. Skript und Stil sind eigene Wege (`/seite.js`, `/seite.css`), weil die
 * Sicherheitsregel der Seite nichts Eingebettetes erlaubt. Das Skript setzt Texte nur über `textContent` ein.
 */
import { INSTANZ_BEISPIEL } from '@shared/propresenter/einrichten';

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
  <section id="formular" hidden>
    <div id="abgelehnt" class="meldung rot" hidden>ChurchTools lehnt den Anmelde-Schlüssel ab – das Konto ist gesperrt oder
      hat einen neuen Schlüssel bekommen. Bitte neu anmelden; bis dahin bleibt alles, wie es ist.</div>
    <form id="anmelden" novalidate>
      <div class="karte">
        <h2><span class="nr">1</span>ChurchTools</h2>
        <label class="feld"><span>Adresse eurer ChurchTools</span><input id="f-ct" placeholder="${INSTANZ_BEISPIEL}" autocomplete="off" spellcheck="false">
          <small>so, wie sie im Browser vorne steht – nur bis „.church.tools“</small></label>
        <div id="f-fehler" class="meldung rot" hidden></div>
        <label class="feld"><span>Benutzername des Kontos „ProPresenter“</span>
          <input id="f-benutzer" autocomplete="username" spellcheck="false"></label>
        <label class="feld"><span>Passwort <small class="inline">· wird nicht gespeichert</small></span>
          <input id="f-passwort" type="password" autocomplete="current-password"></label>
      </div>
      <div class="karte">
        <h2><span class="nr">2</span>ProPresenter</h2>
        <p id="pp-gefunden" class="pp" hidden><span class="etikett gruen">gefunden</span> <span id="pp-text"></span> ·
          <button type="button" id="pp-aendern" class="knopf still">ändern</button></p>
        <div id="pp-hand">
          <div id="pp-fehlt" class="meldung gelb" hidden>ProPresenter antwortet nicht. Ist es geöffnet und unter
            <b>Einstellungen › Netzwerk</b> „Netzwerk aktivieren“ an? Den Port seht ihr dort. Einrichten geht trotzdem – die
            Brücke verbindet sich, sobald ProPresenter läuft.</div>
          <div class="reihe">
            <label class="feld"><span>Rechner</span><input id="f-pp-rechner" value="127.0.0.1" spellcheck="false">
              <small>so lassen, wenn ProPresenter auf diesem Rechner läuft</small></label>
            <label class="feld schmal"><span>Port von ProPresenter</span>
              <input id="f-pp-port" inputmode="numeric" placeholder="z. B. 64375"></label>
          </div>
          <div class="rechts"><button type="button" id="pp-suchen" class="knopf">Erneut suchen</button></div>
        </div>
      </div>
      <div class="karte">
        <h2><span class="nr">3</span>Diese Seite</h2>
        <label class="feld schmal"><span>Port dieser Seite</span><input id="f-port" inputmode="numeric"></label>
        <p class="leise">Unter <b id="f-adresse"></b> findet ihr die Seite wieder, unter <b>/buehne</b> dahinter die
          Bühne für ProPresenter. Nur ändern, wenn ein anderes Programm den Port braucht.</p>
      </div>
      <div class="unten"><button id="f-los" class="knopf haupt" type="submit">Anmelden und starten</button></div>
    </form>
  </section>
  <section id="code" hidden>
    <form id="c-form" class="karte" novalidate>
      <div class="meldung blau">Für dieses Konto ist die Zwei-Faktor-Anmeldung an. Bitte den Code aus der
        Authenticator-App eingeben.</div>
      <div id="c-fehler" class="meldung rot" hidden></div>
      <label class="feld schmal"><span>Code (6 Ziffern)</span>
        <input id="c-code" class="code" inputmode="numeric" autocomplete="one-time-code" maxlength="6"></label>
      <div class="unten"><button type="button" id="c-abbrechen" class="knopf">Abbrechen</button>
        <button id="c-los" class="knopf haupt" type="submit">Code prüfen und starten</button></div>
    </form>
  </section>
  <section id="laeuft" hidden>
    <p class="leise">Diese Seite darf zu bleiben – die Brücke läuft im Hintergrund weiter.</p>
    <div id="zeilen" class="zeilen"></div>
    <div class="zeilen abstand"><div class="zeile"><span class="w">Bühne für ProPresenter<small id="b-adresse"></small></span>
      <button type="button" id="b-kopieren" class="knopf still">Kopieren</button></div></div>
  </section>
  <div class="karte">
    <h2>Protokoll <span class="klein">· die letzten 200 Zeilen, Schlüssel und Passwort nie</span></h2>
    <pre id="protokoll" class="protokoll"></pre>
    <div class="rechts"><button id="kopieren" class="knopf still" type="button">Protokoll kopieren</button></div>
  </div>
  <div id="aktionen" class="unten zwischen" hidden>
    <button type="button" id="port-knopf" class="knopf still">Port dieser Seite ändern …</button>
    <button type="button" id="abmelden-knopf" class="knopf rot">Abmelden …</button>
  </div>
  <p class="fuss" id="fuss"></p>
</main>
<dialog id="d-frage">
  <form id="d-frage-form">
    <header>Ist das eure Gemeinde?</header>
    <div class="inhalt">
      <p>Das Passwort geht an:</p>
      <p class="ziel"><b id="d-frage-name"></b><span id="d-frage-adresse"></span></p>
      <p class="leise">Stimmt etwas nicht, mit „Zurück“ die Adresse berichtigen. Bis dahin wird nichts verschickt.</p>
    </div>
    <footer><button type="button" class="knopf" data-zu>Zurück</button>
      <button type="submit" class="knopf haupt">Ja, anmelden</button></footer>
  </form>
</dialog>
<dialog id="d-port">
  <form id="d-port-form" novalidate>
    <header>Port dieser Seite ändern</header>
    <div class="inhalt">
      <label class="feld schmal"><span>Neuer Port</span><input id="d-port-wert" inputmode="numeric"></label>
      <div class="meldung gelb">Danach ist die Seite nur noch unter <b id="d-port-adresse"></b> zu finden. Steht die
        Bühnen-Adresse schon in ProPresenter, dort mit ändern.</div>
      <div id="d-port-fehler" class="meldung rot" hidden></div>
    </div>
    <footer><button type="button" class="knopf" data-zu>Abbrechen</button>
      <button type="submit" class="knopf haupt">Ändern</button></footer>
  </form>
</dialog>
<dialog id="d-abmelden">
  <form id="d-abmelden-form">
    <header>Brücke abmelden?</header>
    <div class="inhalt">
      <p>Die Brücke hört auf abzugleichen und mitzuschalten und löscht ihren Anmelde-Schlüssel auf diesem Rechner. Die
        Playlist in ProPresenter bleibt stehen.</p>
      <p class="leise">In ChurchTools gilt der Schlüssel weiter. Wer ihn dort ungültig machen will: beim Konto
        „ProPresenter“ einen neuen Anmelde-Schlüssel erzeugen.</p>
      <div id="d-abmelden-fehler" class="meldung rot" hidden></div>
    </div>
    <footer><button type="button" class="knopf" data-zu>Abbrechen</button>
      <button type="submit" class="knopf haupt gefahr">Abmelden</button></footer>
  </form>
</dialog>
</body>
</html>
`;

/** Die Bühne (A17-6g) – leer, bis `ui/buehne/brueckenSeite.tsx` zeichnet. */
export const BUEHNE_HTML = `<!DOCTYPE html>
<html lang="de">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>Bühne</title>
<link rel="stylesheet" href="/buehne/seite.css">
<script src="/buehne/seite.js" defer></script>
</head>
<body><div id="buehne"></div></body>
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
.abstand{margin-top:12px}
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
.nr{display:inline-flex;align-items:center;justify-content:center;width:20px;height:20px;border-radius:50%;background:var(--blue);color:#fff;font-size:11.5px;margin-right:6px}
.feld{display:block;margin:8px 0;flex:1}
.feld>span{display:block;font-size:12.5px;font-weight:700;margin-bottom:3px}
.feld small{display:block;color:var(--t2);font-size:12px;margin-top:2px}
.feld small.inline,.feld>span small.inline{display:inline;font-weight:400;margin:0}
.feld input{width:100%;font:inherit;padding:7px 9px;border:1px solid #c9d2de;border-radius:var(--r-ctrl);background:#fff;color:var(--t)}
.feld input:focus{outline:2px solid #bfdbfe;border-color:var(--blue)}
.feld input.fehler{border-color:var(--red)}
.feld.schmal{max-width:220px}
.reihe{display:flex;gap:12px;flex-wrap:wrap}
.code{letter-spacing:.2em}
.pp{margin:2px 0}
.unten{display:flex;justify-content:flex-end;gap:8px;margin:12px 0}
.unten.zwischen{justify-content:space-between}
.knopf.haupt{background:var(--blue);border-color:var(--blue);color:#fff}
.knopf.haupt:disabled{opacity:.6;cursor:default}
.knopf.rot{border-color:#fecaca;color:var(--red)}
.knopf.gefahr{background:var(--red);border-color:var(--red)}
.meldung.blau{background:#eff6ff;border:1px solid #bfdbfe;color:#1e3a8a}
dialog{border:none;border-radius:var(--r-card);padding:0;max-width:440px;width:calc(100% - 32px);box-shadow:0 20px 40px rgba(0,0,0,.25);color:var(--t)}
dialog::backdrop{background:rgba(15,23,43,.45)}
dialog header{padding:14px 16px;border-bottom:1px solid var(--line);font-weight:700;font-size:16px}
dialog .inhalt{padding:14px 16px}
dialog .inhalt p{margin:0 0 8px}
.ziel{border:1px solid var(--line);border-radius:var(--r-tile);padding:10px 12px;overflow-wrap:anywhere}
.ziel b{display:block;font-size:16px}
dialog footer{padding:12px 16px;border-top:1px solid var(--line);display:flex;justify-content:flex-end;gap:8px}
[hidden]{display:none!important}
`;

export const SEITE_JS = `"use strict";
(function () {
  var TAKT_MS = 3000;
  var letzteZeilen = [];
  var phase = null;
  var stand = null;
  /** ProPresenter-Fund aus „suchen“ – solange gesetzt und nicht „ändern“, gilt seine Adresse. */
  var ppFund = null;
  function $(id) { return document.getElementById(id); }
  function etikett(el, e) { el.className = "etikett " + e.farbe; el.textContent = e.text; }
  function meldung(el, text) { el.hidden = !text; el.textContent = text || ""; }

  function post(pfad, daten) {
    return fetch(pfad, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(daten || {}),
      cache: "no-store"
    }).then(function (r) {
      return r.json().catch(function () { return { art: "fehler", text: "Die Brücke hat unerwartet geantwortet (" + r.status + ")." }; });
    }, function () {
      return { art: "fehler", text: "Die Brücke antwortet nicht – läuft sie noch?" };
    });
  }

  /** Nach einem Portwechsel liegt die Seite woanders – dorthin weiterleiten. */
  function vielleichtUmziehen(adresse) {
    if (adresse && adresse !== location.origin) { location.href = adresse + "/"; return true; }
    return false;
  }

  function ppZeigen(fund, gesucht) {
    ppFund = fund;
    $("pp-gefunden").hidden = !fund;
    $("pp-hand").hidden = !!fund;
    $("pp-fehlt").hidden = !!fund || !gesucht;
    if (fund) {
      var port = fund.adresse.split(":").pop();
      $("pp-text").textContent = (fund.name ? "ProPresenter auf „" + fund.name + "“" : "ProPresenter auf diesem Rechner") + ", Port " + port;
    }
  }
  function ppSuchen() {
    var k = $("pp-suchen"); k.disabled = true;
    post("/pp-suchen").then(function (a) {
      k.disabled = false;
      ppZeigen(a && a.gefunden ? a.gefunden : null, true);
    });
  }

  /** Beim Wechsel in eine Phase: Felder vorbelegen, Fokus setzen. Nie bei jeder Abfrage – sonst wäre das Passwort weg. */
  function phaseBetreten(s) {
    if (s.phase === "neu" || s.phase === "abgelehnt") {
      $("f-ct").value = s.vorschlag.churchtools;
      $("f-port").value = String(s.port || "");
      $("f-adresse").textContent = s.adresse;
      meldung($("f-fehler"), "");
      ppZeigen(null, false);
      if (s.vorschlag.propresenter) {
        try {
          var u = new URL(s.vorschlag.propresenter);
          $("f-pp-rechner").value = u.hostname;
          $("f-pp-port").value = u.port;
        } catch (e) { /* bleibt leer */ }
      }
      ppSuchen();
      $(s.vorschlag.churchtools ? "f-benutzer" : "f-ct").focus();
    }
    if (s.phase === "code") {
      $("c-code").value = "";
      meldung($("c-fehler"), "");
      $("c-code").focus();
    }
  }

  function zeichne(s) {
    stand = s;
    etikett($("etikett"), s.etikett);
    meldung($("hinweis"), s.hinweis);
    if (s.phase !== phase) { phase = s.phase; phaseBetreten(s); }
    $("formular").hidden = s.phase !== "neu" && s.phase !== "abgelehnt";
    $("abgelehnt").hidden = s.phase !== "abgelehnt";
    $("code").hidden = s.phase !== "code";
    $("laeuft").hidden = s.phase !== "laeuft" && s.phase !== "abgelehnt";
    $("aktionen").hidden = s.phase !== "laeuft" && s.phase !== "abgelehnt";
    var box = $("zeilen");
    box.replaceChildren();
    (s.zeilen || []).forEach(function (z) {
      var zeile = document.createElement("div"); zeile.className = "zeile";
      var w = document.createElement("span"); w.className = "w"; w.textContent = z.titel;
      var t = document.createElement("small"); t.textContent = z.text; w.appendChild(t);
      var e = document.createElement("span"); etikett(e, z.etikett);
      zeile.appendChild(w); zeile.appendChild(e); box.appendChild(zeile);
    });
    $("b-adresse").textContent = s.adresse + "/buehne";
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

  /** Was nach dem Ja abgeschickt wird – nur gesetzt, solange die Rückfrage offen ist. */
  var wartet = null;
  function losKnopf(text) {
    var los = $("f-los"); los.disabled = !!text; los.textContent = text || "Anmelden und starten";
  }

  /** Erst fragen, an wen das Passwort geht: Bis zum Ja verlässt es diese Seite nicht. */
  function anmelden(ev) {
    ev.preventDefault();
    var ppAdresse = ppFund ? ppFund.adresse : "http://" + $("f-pp-rechner").value.trim() + ":" + $("f-pp-port").value.trim();
    var port = Number($("f-port").value.trim());
    ["f-benutzer", "f-passwort"].forEach(function (id) { $(id).classList.remove("fehler"); });
    if (!$("f-ct").value.trim()) {
      meldung($("f-fehler"), "Bitte die Adresse eurer ChurchTools eintragen.");
      $("f-ct").focus();
      return;
    }
    if (!$("f-benutzer").value.trim() || !$("f-passwort").value) {
      meldung($("f-fehler"), "Bitte Benutzername und Passwort eingeben.");
      return;
    }
    if (!ppFund && !/^\\d+$/.test($("f-pp-port").value.trim())) {
      meldung($("f-fehler"), "Bitte den Port von ProPresenter eintragen (steht in ProPresenter unter Einstellungen › Netzwerk).");
      return;
    }
    var daten = {
      churchtools: $("f-ct").value.trim(),
      benutzer: $("f-benutzer").value.trim(),
      passwort: $("f-passwort").value,
      propresenter: ppAdresse,
      port: port || undefined
    };
    losKnopf("Adresse wird geprüft …");
    meldung($("f-fehler"), "");
    post("/pruefen", { churchtools: daten.churchtools }).then(function (a) {
      losKnopf(null);
      if (a.art !== "frage") {
        meldung($("f-fehler"), a.text);
        if (a.feld === "churchtools") $("f-ct").focus();
        return;
      }
      daten.bestaetigung = a.bestaetigung;
      wartet = daten;
      $("d-frage-name").textContent = a.name;
      $("d-frage-adresse").textContent = a.adresse;
      $("d-frage").showModal();
    });
  }

  function bestaetigt(ev) {
    ev.preventDefault();
    var daten = wartet;
    $("d-frage").close();
    if (!daten) return;
    losKnopf("Wird eingerichtet …");
    post("/einrichten", daten).then(function (a) {
      $("f-passwort").value = "";
      losKnopf(null);
      if (a.art === "fertig" && vielleichtUmziehen(a.adresse)) return;
      if (a.art === "fehler") {
        meldung($("f-fehler"), a.text);
        if (a.feld === "passwort") { $("f-benutzer").classList.add("fehler"); $("f-passwort").classList.add("fehler"); $("f-passwort").focus(); }
        if (a.feld === "churchtools") $("f-ct").focus();
      }
      laden();
    });
  }

  function codeSenden(ev) {
    ev.preventDefault();
    var code = $("c-code").value.trim();
    if (!/^\\d{6}$/.test(code)) { meldung($("c-fehler"), "Der Code hat 6 Ziffern."); return; }
    var los = $("c-los"); los.disabled = true;
    post("/code", { code: code }).then(function (a) {
      los.disabled = false;
      $("c-code").value = "";
      if (a.art === "fertig" && vielleichtUmziehen(a.adresse)) return;
      if (a.art === "fehler") { meldung($("c-fehler"), a.text); $("c-code").focus(); }
      laden();
    });
  }

  function portAendern(ev) {
    ev.preventDefault();
    var wert = Number($("d-port-wert").value.trim());
    post("/port", { port: wert }).then(function (a) {
      if (a.art === "ok") { if (!vielleichtUmziehen(a.adresse)) $("d-port").close(); return; }
      meldung($("d-port-fehler"), a.text);
    });
  }

  function abmelden(ev) {
    ev.preventDefault();
    post("/abmelden").then(function (a) {
      if (a.art === "ok") { $("d-abmelden").close(); laden(); return; }
      meldung($("d-abmelden-fehler"), a.text);
    });
  }

  document.addEventListener("DOMContentLoaded", function () {
    $("kopieren").addEventListener("click", function () {
      if (navigator.clipboard) void navigator.clipboard.writeText(letzteZeilen.join("\\n"));
    });
    $("b-kopieren").addEventListener("click", function () {
      if (navigator.clipboard) void navigator.clipboard.writeText($("b-adresse").textContent);
    });
    $("anmelden").addEventListener("submit", anmelden);
    $("c-form").addEventListener("submit", codeSenden);
    $("c-abbrechen").addEventListener("click", function () { post("/abbrechen").then(laden); });
    $("pp-suchen").addEventListener("click", ppSuchen);
    $("pp-aendern").addEventListener("click", function () {
      if (ppFund) {
        var u = new URL(ppFund.adresse);
        $("f-pp-rechner").value = u.hostname; $("f-pp-port").value = u.port;
      }
      ppZeigen(null, false);
    });
    $("d-port-wert").addEventListener("input", function () {
      $("d-port-adresse").textContent = "http://127.0.0.1:" + $("d-port-wert").value.trim();
    });
    $("port-knopf").addEventListener("click", function () {
      $("d-port-wert").value = String(stand && stand.port || "");
      $("d-port-adresse").textContent = stand ? stand.adresse : "";
      meldung($("d-port-fehler"), "");
      $("d-port").showModal();
    });
    $("abmelden-knopf").addEventListener("click", function () {
      meldung($("d-abmelden-fehler"), "");
      $("d-abmelden").showModal();
    });
    $("d-frage-form").addEventListener("submit", bestaetigt);
    // „Zurück“, Escape oder Ja: Danach wartet nichts mehr.
    $("d-frage").addEventListener("close", function () { wartet = null; });
    $("d-port-form").addEventListener("submit", portAendern);
    $("d-abmelden-form").addEventListener("submit", abmelden);
    document.querySelectorAll("[data-zu]").forEach(function (k) {
      k.addEventListener("click", function () { k.closest("dialog").close(); });
    });
    laden();
    setInterval(laden, TAKT_MS);
  });
})();
`;
