import { useEffect, useRef, useState } from 'react';
import type { MutableRefObject } from 'react';
import type { SetlistPageOwner } from '@ui/lied/chordPdf';
import { useLandscape } from './useLandscape';
import { seiteNachUmbau } from '../utils/seiteNachUmbau';
import { pedalRichtung, type PedalRichtung } from '../utils/pedalTasten';

interface UseChartNavigationArgs {
  /** Seiten-Besitzer des durchgehenden Stroms (ein Eintrag je PDF-Seite). */
  owners: SetlistPageOwner[];
  /** Lied, auf das beim Öffnen gesprungen werden soll. */
  startIndex: number;
  /** Tastatur-Navigation aussetzen, solange Editor/Zeichenmodus offen sind (per Ref, gegen Zyklen). */
  blockedRef: MutableRefObject<boolean>;
  /**
   * Wer das Pedal übernimmt, wenn nicht geblättert wird (#551): Im Scroll-Modus scrollt ein Tritt einen
   * Schritt, statt eine Seite weiterzublättern. Ohne Angabe: blättern.
   */
  pedal?: (richtung: PedalRichtung) => void;
  /**
   * Fragt vor jedem Blättern (Wisch, Pfeil, Pedal – nicht beim Antippen in der Lied-Leiste), ob jemand den Schritt übernimmt:
   * „Live mitschalten“ (LK2). `true` = erledigt, hier passiert nichts mehr. Leer = blättern wie immer.
   */
  vorDemBlaettern?: MutableRefObject<((richtung: PedalRichtung) => boolean) | null>;
}

/**
 * Blättern im durchgehenden Seitenstrom: linke (sichtbare) Seite + aktive Hälfte, Quer-/Hochformat
 * (im 2-up nie eine Seite allein lassen), Sprung zum Start-Lied und Tastatur ←/→.
 */
export function useChartNavigation({
  owners,
  startIndex,
  blockedRef,
  pedal,
  vorDemBlaettern,
}: UseChartNavigationArgs) {
  // Seiten-Position im Strom: linke (erste) sichtbare Seite + aktive Seite (angetippte Hälfte).
  const [streamPage, setStreamPage] = useState(0);
  const [activePage, setActivePage] = useState(0);
  // Zählt, wie oft der MENSCH geblättert hat. Ändert sich das Lied, ohne dass diese Zahl steigt, war es das Öffnen,
  // ein Neuaufbau der Seiten oder das Drehen – dann darf „Beim Weiterblättern starten“ nicht losgehen.
  const [zug, setZug] = useState(0);
  const vonHand = () => setZug((z) => z + 1);

  // Ausrichtung (für die Navigations-Grenze: im Querformat nie eine Seite allein lassen).
  const landscape = useLandscape();

  const lastPage = Math.max(0, owners.length - 1);
  // Max. linke Seite: im 2-up stoppt die Navigation eine Seite früher (Paar bleibt voll).
  const maxLeft = landscape && owners.length > 1 ? owners.length - 2 : lastPage;

  // **Ein Neuaufbau der Seiten hält das Lied** (28.12.2026): Schriftgröße, Spalten, „Nur Text“, Datei, Abgleich – alles,
  // was die Seitenzahl ändert, läuft hier durch. Vorher blieb nur die Seitennummer stehen, und dort stand dann womöglich
  // das nächste Lied: Der zweite Tipp auf A− stellte das falsche um. Beim Rendern nachgezogen (nicht erst im Effekt),
  // damit kein Bild lang das falsche Lied gilt. Steht das Lied nicht mehr an seinem Platz im Ablauf (entfernt, davor
  // eingefügt, verschoben), bleibt es bei der Seitennummer.
  const [aufbau, setAufbau] = useState(owners);
  if (aufbau !== owners) {
    setAufbau(owners);
    const alt = Math.min(activePage, aufbau.length - 1);
    const vorher = aufbau[alt];
    if (vorher) {
      const ziel = seiteNachUmbau(vorher, owners);
      if (ziel >= 0 && ziel !== activePage) {
        // Im 2-up bleibt die aktive Seite in ihrer Hälfte.
        const rechts = landscape && alt > Math.min(streamPage, Math.max(0, aufbau.length - 2));
        setStreamPage(Math.min(Math.max(0, ziel - (rechts ? 1 : 0)), maxLeft));
        setActivePage(ziel);
      }
    }
  }
  // Linke Seite auf maxLeft klemmen (nicht nur lastPage): schrumpft der Strom (z. B. Lied per
  // 2-Spalten-Einstellung von 2 auf 1 Seite), rutscht das Fenster aufs letzte volle Paar →
  // die letzte Seite steht im Querformat RECHTS neben ihrem Vorgänger, nie allein links.
  const pageIdx = Math.min(streamPage, maxLeft);
  const activeIdx = Math.min(activePage, lastPage);
  const atStart = pageIdx <= 0;
  const atEnd = pageIdx >= maxLeft;
  // Im 2-up rückt das letzte Lied nie nach links. Steht rechts ein ANDERES Lied als das gewählte, wählt ein weiteres
  // „Weiter“ dieses – nicht schon beim Erscheinen, denn links wird noch gespielt.
  const weiterRechts =
    atEnd && activeIdx < lastPage && owners[lastPage].songIdx !== owners[activeIdx].songIdx;

  // ── Navigation im Strom (Wischen/Footer): immer um 1 Seite; aktive = neue linke Seite ──
  function go(delta: PedalRichtung) {
    if (vorDemBlaettern?.current?.(delta)) return;
    // Am Ende bleibt das Blatt stehen. Ist rechts schon gewählt (oder dasselbe Lied), passiert nichts – auch die
    // Auswahl springt nicht nach links zurück.
    if (delta === 1 && atEnd) {
      if (weiterRechts) {
        setActivePage(lastPage);
        vonHand();
      }
      return;
    }
    const nextP = Math.min(Math.max(0, pageIdx + delta), maxLeft);
    setStreamPage(nextP);
    setActivePage(nextP);
    vonHand();
  }
  function next() {
    go(1);
  }
  function prev() {
    go(-1);
  }
  function goToSong(target: number) {
    const p = owners.findIndex((o) => o.songIdx === target);
    if (p >= 0) {
      setStreamPage(Math.min(p, maxLeft));
      setActivePage(p);
      vonHand();
    }
  }
  /**
   * Genau diese Stelle zeigen – „Rückgängig“ und das letzte Paar im Querformat (LK2). `mensch: false` beim Sprung zum
   * laufenden Lied: Wer nur „Live“ antippt, hat nicht geblättert, und nichts darf deshalb einzählen.
   */
  function zeigeStelle(links: number, aktiv: number, mensch = true) {
    setStreamPage(links);
    setActivePage(aktiv);
    if (mensch) vonHand();
  }
  /** Linke + aktive Seite gemeinsam setzen. `mensch: false`, wenn nur der Aufbau der Seiten die Stelle meldet. */
  function setPage(i: number, mensch = true) {
    setStreamPage(i);
    setActivePage(i);
    if (mensch) vonHand();
  }
  /** Die aktive Hälfte wählen. `mensch: false`, wenn sie nur ins sichtbare Fenster zurückgeholt wird. */
  function waehleSeite(i: number, mensch = true) {
    setActivePage(i);
    if (mensch) vonHand();
  }

  // Beim Start auf das gewünschte Lied springen (sobald der Strom bereit ist).
  const didInit = useRef(false);
  useEffect(() => {
    if (didInit.current || owners.length === 0) return;
    didInit.current = true;
    const p = owners.findIndex((o) => o.songIdx === startIndex);
    if (p > 0) {
      // linke Seite auf maxLeft begrenzen (im 2-up nie eine Seite allein); aktive = das Ziel-Lied
      // (steht dann ggf. in der rechten Hälfte, vorheriges Lied links).
      setStreamPage(Math.min(p, maxLeft));
      setActivePage(p);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [owners.length]);

  // Tastatur und Pedal (aktuelle Funktionen über Ref, damit der Listener stabil bleibt). Welche Taste
  // was heißt, steht in `pedalRichtung` – vorher nur ←/→, viele Pedale senden aber ↓ oder Leertaste.
  const fns = useRef({ next, prev, pedal });
  fns.current = { next, prev, pedal };
  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      if (blockedRef.current) return;
      const richtung = pedalRichtung(e);
      if (richtung === null) return;
      e.preventDefault();
      const { next: vor, prev: zurueck, pedal: eigenes } = fns.current;
      if (eigenes) eigenes(richtung);
      else if (richtung === 1) vor();
      else zurueck();
    }
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [blockedRef]);

  return {
    pageIdx,
    activeIdx,
    maxLeft,
    zeigeStelle,
    zug,
    atStart,
    atEnd,
    weiterRechts,
    next,
    prev,
    goToSong,
    setPage,
    setActivePage: waehleSeite,
  };
}
