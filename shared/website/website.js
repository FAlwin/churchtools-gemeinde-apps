/*
 * Das kleine Seiten-Skript der Website (Bauplan Website W5-1). Reines JavaScript ohne Abhängigkeiten und ohne Build-Schritt
 * (ES2017 reicht) – der Bau liefert diese Datei unverändert aus (`assets/website-<hash>.js`, `bau/websiteBauen.ts`).
 * Die Markierungen, an die es sich hängt, erzeugt der Renderer (`render.ts`); die Klassen dazu stehen in `website.css`.
 *
 * Zwei Dinge:
 *
 * 1. HANDY-MENÜ: Der Knopf `.w-menue-knopf` schaltet `aria-expanded` und die Klasse `w-offen` an `#w-nav` (das CSS blendet die
 *    Navigation nur mit der Klasse `js` am <html> aus – ohne dieses Skript bleibt das Menü sichtbar). Escape schließt es.
 *
 * 2. YOUTUBE-EINWILLIGUNG (E-W13): OHNE Zustimmung lädt NICHTS von YouTube – kein iframe, kein Bild, kein Skript, kein fetch.
 *    Der Renderer gibt nur die Sperre `.w-video[data-youtube]` aus (Hinweis und ein gewöhnlicher Link „Auf YouTube ansehen“,
 *    ein <a> lädt nichts). Erst die Zustimmung ersetzt die Sperre durch ein <iframe> auf youtube-nocookie.com.
 *    - Das Banner `.w-banner` erscheint nur, wenn die Seite ein `[data-youtube]` hat UND noch nichts entschieden ist.
 *    - „YouTube erlauben“ (`data-einwilligung="ja"`) und der Abspiel-Knopf (`data-video-start`) speichern „ja“ im localStorage
 *      (Schlüssel `w-einwilligung-youtube`) – danach zeigt jede Seite die Player sofort. Der Abspiel-Knopf startet das Video
 *      zusätzlich (autoplay), er ist ja die Bitte „erlauben und abspielen“.
 *    - „Nur notwendige“ (`data-einwilligung="nein"`) speichert „nein“; nichts wird geladen, das Banner verschwindet.
 *    - `data-einwilligung-aendern` (Fußzeile) zeigt das Banner wieder. Wird danach „nein“ gewählt, während schon Player
 *      stehen, kommt die ursprüngliche Sperre zurück (der Player wird entfernt, es lädt nichts mehr). Das ist robuster als ein
 *      Neuladen der Seite: Scroll-Stellung und Eingaben bleiben, und es braucht keine Navigation.
 *    - Fehlt der localStorage oder wirft er (privater Modus, gesperrt): kein Absturz, die Entscheidung gilt dann nur, solange
 *      die Seite offen ist.
 *    - Die Kennung wird geprüft (11 Zeichen A-Z a-z 0-9 _ -, dieselbe Regel wie YOUTUBE_ID_MUSTER in modell.ts – ein Test hält
 *      beide gleich); mit einer anderen entsteht kein iframe.
 */
(function () {
  'use strict';

  var SCHLUESSEL = 'w-einwilligung-youtube';
  var KENNUNG = /^[A-Za-z0-9_-]{11}$/;
  var einwilligung = {
    /** Nur im Speicher der Seite, falls der localStorage nicht geht. */
    gemerkt: null,
  };
  /** Die ursprüngliche Sperre je Video-Kasten, damit „nein“ nach „ja“ sie zurückholen kann. */
  var sperren = typeof WeakMap === 'function' ? new WeakMap() : null;

  // ── Entscheidung merken ───────────────────────────────────────────────────────────────────────

  /** „ja“, „nein“ oder `null` (noch nicht entschieden). Schon der Zugriff auf `localStorage` kann werfen. */
  function entscheidung() {
    try {
      var wert = window.localStorage.getItem(SCHLUESSEL);
      if (wert === 'ja' || wert === 'nein') return wert;
      return null;
    } catch (e) {
      return einwilligung.gemerkt;
    }
  }

  function merken(wert) {
    einwilligung.gemerkt = wert;
    try {
      window.localStorage.setItem(SCHLUESSEL, wert);
    } catch (e) {
      /* kein localStorage: gilt nur für diese Seite */
    }
  }

  /** Die EINE Frage „darf YouTube geladen werden?“ – nur ein gespeichertes „ja“ zählt. */
  function zustimmung() {
    return entscheidung() === 'ja';
  }

  // ── YouTube-Player ────────────────────────────────────────────────────────────────────────────

  function videos() {
    return Array.prototype.slice.call(document.querySelectorAll('.w-video[data-youtube]'));
  }

  function player(kasten, abspielen) {
    var id = kasten.getAttribute('data-youtube') || '';
    if (!KENNUNG.test(id)) return; // keine gültige Kennung: nichts laden
    if (kasten.querySelector('iframe')) return;
    var titel = kasten.querySelector('.w-video-titel');
    var rahmen = document.createElement('iframe');
    rahmen.src = 'https://www.youtube-nocookie.com/embed/' + id + (abspielen ? '?autoplay=1' : '');
    rahmen.title = titel && titel.textContent ? titel.textContent : 'YouTube-Video';
    rahmen.setAttribute(
      'allow',
      'accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share',
    );
    rahmen.setAttribute('allowfullscreen', '');
    rahmen.setAttribute('referrerpolicy', 'strict-origin-when-cross-origin');
    // Die Sperre (Vorschaubild, Hinweis, Knöpfe) aufheben und den Player an ihre Stelle setzen.
    var alt = document.createDocumentFragment();
    while (kasten.firstChild) alt.appendChild(kasten.firstChild);
    if (sperren) sperren.set(kasten, alt);
    kasten.appendChild(rahmen);
  }

  function sperreZurueck(kasten) {
    var rahmen = kasten.querySelector('iframe');
    var alt = sperren ? sperren.get(kasten) : null;
    if (!rahmen || !alt) return;
    kasten.removeChild(rahmen);
    kasten.appendChild(alt);
    sperren.delete(kasten);
  }

  function aufStand(abspielen) {
    var alle = videos();
    for (var i = 0; i < alle.length; i++) {
      if (zustimmung()) player(alle[i], abspielen === alle[i]);
      else sperreZurueck(alle[i]);
    }
  }

  // ── Banner ────────────────────────────────────────────────────────────────────────────────────

  function banner() {
    return document.querySelector('.w-banner');
  }

  function bannerZeigen(zeigen) {
    var b = banner();
    if (b) b.hidden = !zeigen;
  }

  function entscheide(wert, abspielen) {
    merken(wert);
    bannerZeigen(false);
    aufStand(abspielen || null);
  }

  // ── Handy-Menü ────────────────────────────────────────────────────────────────────────────────

  function menue(knopf, offen) {
    var nav = document.getElementById('w-nav');
    knopf.setAttribute('aria-expanded', offen ? 'true' : 'false');
    if (nav) nav.classList.toggle('w-offen', offen);
  }

  // ── Anschluss ─────────────────────────────────────────────────────────────────────────────────

  function klick(e) {
    var ziel = e.target && e.target.closest ? e.target : null;
    if (!ziel) return;
    var knopf = ziel.closest('.w-menue-knopf');
    if (knopf) {
      menue(knopf, knopf.getAttribute('aria-expanded') !== 'true');
      return;
    }
    var wahl = ziel.closest('[data-einwilligung]');
    if (wahl) {
      entscheide(wahl.getAttribute('data-einwilligung') === 'ja' ? 'ja' : 'nein');
      return;
    }
    var start = ziel.closest('[data-video-start]');
    if (start) {
      entscheide('ja', start.closest('.w-video[data-youtube]'));
      return;
    }
    if (ziel.closest('[data-einwilligung-aendern]')) bannerZeigen(true);
  }

  function taste(e) {
    if (e.key !== 'Escape') return;
    var knopf = document.querySelector('.w-menue-knopf[aria-expanded="true"]');
    if (!knopf) return;
    menue(knopf, false);
    if (knopf.focus) knopf.focus();
  }

  function start() {
    document.documentElement.classList.add('js');
    document.addEventListener('click', klick);
    document.addEventListener('keydown', taste);
    if (videos().length === 0) return;
    if (zustimmung()) aufStand(null);
    else if (entscheidung() === null) bannerZeigen(true);
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start);
  else start();
})();
