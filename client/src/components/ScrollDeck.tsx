import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type MutableRefObject,
} from 'react';
import { Icon } from '@ui/icons/icons';
import type { DrawTool } from '../types/index';
import { RollenMalen } from './RollenMalen';
import { anmerkungenZeichnen } from '../utils/dunkelAnzeige';
import { useLatestRef } from '../hooks/useLatestRef';
import { useStricheImSatz } from '../hooks/useStricheImSatz';
import { ebeneVon, type StrichZiel } from '../utils/stricheImSatz';
import { readPageTexts } from '../utils/annotationKeys';
import { textObjStyle } from '../utils/textObjStyle';
import { verteilen, verteilenAufRolle } from '../utils/teilNotizen';
import {
  festmachenAuf,
  fremdeTexte,
  stricheFestmachenAuf,
  textQuellen,
  type NotizLage,
} from '../utils/teilQuellen';
import { texteAendern } from '../utils/texteSchreiben';
import type { PedalRichtung } from '../utils/pedalTasten';
import {
  nachUmbau,
  seiteInDerMitte,
  seiteOben,
  versatzBei,
  weitergescrollt,
  type ScrollPosition,
} from '../utils/scrollPosition';
import {
  halteStellen,
  pedalAngekommen,
  pedalAusgang,
  pedalZiel,
  platzUnten,
  zeilenStellen,
  type HalteSeite,
  type PedalBewegung,
} from '../utils/pedalSchritt';
import {
  pedalHalte,
  ROLLEN_RAND_UNTEN,
  rollenUnterkante,
  stricheAufRolle,
  streifen,
  textAufRolle,
  type Anmerkungsquelle,
  type Rechteck,
} from '@ui/lied/rollenAbbildung';
import { PAGE_W } from '@ui/lied/blattMasse';
import { Spinner } from '@ui/bedienung/Spinner';
import { Sprungleiste } from '@ui/lied/Sprungleiste';
import { useTeilFuerTeil } from '../hooks/useTeilFuerTeil';
import {
  bereichAn,
  bereicheInPx,
  sprungKnoepfe,
  sprungZiel,
  type Bereich,
} from '../utils/teilFuerTeil';
import type { NotizenKnopf } from './DrawToolbar';
import { tippZone, type TippZone } from '../utils/doppeltipp';
import deck from './PageDeck.module.scss';
import styles from './ScrollDeck.module.scss';

interface ScrollDeckProps {
  /** Die fremden Striche ließen sich nicht umrechnen (OSN N7d-2) – wie beim Blättern (`PageDeck`). */
  onFremdUnlesbar?: () => void;
  /** Die fremden Striche umrechnen – nur im eigenen Layout (OSN N7d-2, wie `PageDeck`). */
  fremdUmrechnen?: boolean;
  /** Dieselben fertig gerenderten Seiten wie beim Blättern. */
  pages: HTMLCanvasElement[];
  loading: boolean;
  error: string | null;
  loadingLabel: string;
  /**
   * Welche Anmerkungen eine Seite zeigt – eigene und gerade angesehene fremde. Bei der Rolle die ALLER
   * A4-Seiten des Lieds samt Umrechnung (#614).
   */
  anmerkungFuer: (page: number) => Anmerkungsquelle;
  /** Notizen am Teil auf der Rolle (OSN N4): Stempel und Präfixe des Lieds einer Rolle – `null` = wie bisher. */
  notizLageFor?: (page: number) => NotizLage | null;
  /** Name eines Teils (Original-Index) eines Lieds – für „Bei jedem Chorus zeigen“ beim Malen (OSN N4b). */
  teilNameFor?: (songId: number, teil: number) => string | null;
  /**
   * Hier legt die Rolle „Festmachen vor dem Umstellen“ ab (Rest von N5, wie `PageDeck`): eigene Notizen ohne Anker eines
   * Lieds bekommen einen, bevor eine Einstellung die Lage ändert.
   */
  festmachenRef?: MutableRefObject<((songId: number) => void) | null>;
  /** Die sichtbare Seite laut Navigation. Weicht sie von der gemeldeten ab (Tipp auf einen Lied-Punkt), wird sie nach oben geholt. */
  seite: number;
  /**
   * Meldet, welche Seite gerade gilt – die in der Bildmitte, nach einem Sprung die angesprungene (`fest`) – und ob ein
   * MENSCH dorthin gescrollt hat (Finger, Rad, Pedal, Sprungleiste) oder nur Aufbau, neue Größe oder Drehen.
   */
  onSeite: (page: number, mensch: boolean) => void;
  /** Die Position wird hier mitgeschrieben – zum Zurückkehren nach dem Malen und nach Neuaufbau. */
  positionRef: MutableRefObject<ScrollPosition>;
  /**
   * Tipp aufs Blatt: Leisten aus/ein (Alwin, 14.10.2026: überall, nicht nur in der Mitte). Mit Stelle und Zone – in der
   * Mitte erkennt die Chart-Ansicht den Doppeltipp (21.12.2026), am Rand schaltet sie sofort.
   */
  onTipp?: (x: number, y: number, zone: TippZone) => void;
  /** Ein zweiter Finger kommt dazu – ein wartender Tipp in die Mitte verfällt (Doppeltipp, 21.12.2026). */
  onTippAbbrechen?: () => void;
  /** Ein Finger setzt auf: Das Zeitfenster des Doppeltipps gilt bis zum Aufsetzen des zweiten (21.12.2026). */
  onTippRunter?: (x: number, y: number) => void;
  /** Erhöht sich nach einem Abgleich der Anmerkungen → neu zeichnen. */
  syncTick?: number;
  /** Hier legt die Ansicht ihren Pedal-Schritt ab (die Navigation ruft ihn bei einer Pedal-Taste). */
  schrittRef: MutableRefObject<((richtung: PedalRichtung) => void) | null>;
  /**
   * Hier legt die Ansicht den Sprung zu einem Teil ab (OS5): Ein Tipp auf ein Kürzel im Lied-Menü springt wie die
   * Sprungleiste – gleitend oder sofort, mit Aufleuchten. `seite` = Seite des Lieds, `teil` = `Bereich.teil`.
   */
  teilSprungRef?: MutableRefObject<((seite: number, teil: number) => void) | null>;
  /**
   * Malen (#608): Ist es gesetzt, liegt über der Seite in der Bildmitte (`seite`) die Mal-Ebene. Ein
   * Finger malt, zwei Finger scrollen; ein Tipp schaltet dann keine Leisten.
   */
  malen?: {
    drawTool: DrawTool;
    setDrawTool: (t: DrawTool) => void;
    drawColor: string;
    setDrawColor: (c: string) => void;
    drawColors: string[];
    /** „Notizen von …“ in der Mal-Leiste. */
    notizen?: NotizenKnopf;
  };
  /**
   * Die Mal-Ebene ist nach „Anmerken beenden“ fertig mit Speichern (oder es gab nichts zu speichern) – erst jetzt darf
   * auf fremde Notizen umgeschaltet werden, sonst schriebe sie unter deren Stand bzw. gar nicht.
   */
  onMalenBeendet?: () => void;
  /** Dunkles Blatt (OS3): Anmerkungen auf der Rolle hell zeigen (die Seiten selbst sind schon dunkel gesetzt). */
  dunkel?: boolean;
}

/** Abstand zur Grenze, ab der das nächste bzw. vorige Lied gilt, wenn ein Neuaufbau die Stelle nachstellt (px). */
const SPIEL = 24;
const OHNE_NOTIZLAGE = (): NotizLage | null => null;
const OHNE_TEILNAMEN = (): string | null => null;

/**
 * **Scroll-Modus** (#551, Dev-Stammtisch 14.10.2026): alle Seiten des Ablaufs untereinander, jede in
 * voller Breite – auch quer am iPad, dort wird die Schrift dadurch deutlich größer als im 2-up.
 *
 * Bewusst **nur zum Lesen**: Es sind dieselben Seiten wie beim Blättern, nur aneinandergehängt. Die
 * Anmerkungen hängen weiter an ihrer Seite und werden mitgezeichnet; nichts wird umgerechnet. Zum
 * Malen öffnet die Chart-Ansicht die gerade sichtbare Seite in der gewohnten Einzelansicht
 * (`PageDeck` mit `einzeln`) und kehrt danach an dieselbe Stelle zurück (Entscheidung Alwin) – der
 * Mal-Kern mit Textfeldern, Tastatur und Rückgängig bleibt so EINE Stelle.
 *
 * Speicher: Nur Seiten in der Nähe des Bildschirms bekommen eine Leinwand; weiter entfernte werden
 * freigegeben. Zwanzig Seiten in voller Auflösung gleichzeitig wären auf älteren iPads zu viel.
 */
export function ScrollDeck({
  onFremdUnlesbar,
  fremdUmrechnen = false,
  pages,
  loading,
  error,
  loadingLabel,
  anmerkungFuer,
  notizLageFor = OHNE_NOTIZLAGE,
  teilNameFor = OHNE_TEILNAMEN,
  festmachenRef,
  seite,
  onSeite,
  positionRef,
  onTipp,
  onTippAbbrechen,
  onTippRunter,
  syncTick = 0,
  schrittRef,
  teilSprungRef,
  malen,
  onMalenBeendet,
  dunkel = false,
}: ScrollDeckProps) {
  const huelleRef = useRef<HTMLDivElement | null>(null);
  const [leiste, setLeiste] = useState<HTMLDivElement | null>(null);
  // Nach dem Zurückschreiben auf die A4-Seiten neu lesen (Stift aus → die Anzeige zeigt das Gemalte).
  const [gespeichert, setGespeichert] = useState(0);
  // Festmachen vor dem Umstellen (Rest von N5) auch beim Scrollen: je Rolle des Lieds jede A4-Seite. Neueste Fassung je
  // Render, abgelegt im Layout-Effekt und beim Aushängen entfernt (wie in `PageDeck`).
  const festmachenAktuell = useLatestRef((songId: number) => {
    let geschrieben = false;
    pages.forEach((_, p) => {
      const nl = notizLageFor(p);
      if (nl?.songId !== songId) return;
      // Striche (OSN N7): nur die Lage, das Bild bleibt – kein Neuzeichnen nötig.
      stricheFestmachenAuf(nl);
      for (let i = 0; i < nl.ziel.satz.seiten; i++)
        festmachenAuf(nl, i, (key, f) => {
          geschrieben = texteAendern(key, f) || geschrieben;
        });
    });
    if (geschrieben) setGespeichert((n) => n + 1);
  });
  useLayoutEffect(() => {
    if (!festmachenRef) return;
    festmachenRef.current = (songId) => festmachenAktuell.current(songId);
    return () => {
      festmachenRef.current = null;
    };
  }, [festmachenRef, festmachenAktuell]);
  // Auf welcher Seite gemalt wird: beim Einschalten des Stifts die in der Bildmitte; ein Tipp auf eine
  // andere Seite macht sie zur Mal-Seite (wie beim Blättern im Querformat, #53) – ohne Strich.
  const [malSeite, setMalSeite] = useState(seite);
  const malenAn = !!malen;
  const [warAn, setWarAn] = useState(malenAn);
  if (malenAn !== warAn) {
    setWarAn(malenAn);
    if (malenAn) setMalSeite(seite);
  }
  // Zwei Finger scrollen, während der Stift an ist – die Mal-Leinwand lässt den Browser nicht scrollen.
  const zweiFinger = useRef<number | null>(null);
  const mitteY = (t: React.TouchList) => (t[0].clientY + t[1].clientY) / 2;
  const rootRef = useRef<HTMLDivElement | null>(null);
  const seitenRefs = useRef<(HTMLDivElement | null)[]>([]);
  // Die zuletzt GEMELDETE Seite – weicht `seite` davon ab, kam der Wunsch von außen (Lied-Punkt).
  const gemeldet = useRef<number>(positionRef.current.mitte);
  const onSeiteRef = useLatestRef(onSeite);
  // Kommt die laufende Bewegung von einem Menschen? (`onSeite`)
  const vonHand = useRef(false);
  // Wo der letzte Sprung endet (Lied-Tipp, Pedal, Sprungleiste): Solange man dort steht, gilt das angesprungene Lied.
  const fest = useRef<number | null>(null);
  // Die Größe, für die das gilt – siehe `groessePruefen`.
  const groesse = useRef('');
  const inhaltRef = useRef<HTMLDivElement | null>(null);
  // Die weiche Bewegung des letzten Pedal-Tritts, solange sie läuft (OS1, `pedalAusgang`).
  const laufend = useRef<PedalBewegung | null>(null);
  // Die Maße der Seiten, als die Bewegung begann – ein Neuaufbau mit denselben Maßen lässt sie weiterlaufen.
  const laufendMasse = useRef('');
  // Platz unter dem Ende des Ablaufs, damit der letzte Teil oben ankommen kann (OS1, `platzUnten`).
  const [platz, setPlatz] = useState(0);
  // „Teil für Teil“ (OS2): die Bereiche der Liedrollen in Bildpunkten, welcher oben steht, welcher gerade aufleuchtet.
  const teilFuerTeil = useTeilFuerTeil();
  const einstellungRef = useLatestRef(teilFuerTeil);
  const [bereiche, setBereiche] = useState<Bereich[]>([]);
  const bereicheRef = useLatestRef(bereiche);
  const [jetzt, setJetzt] = useState(-1);
  const [blitz, setBlitz] = useState<{ i: number; n: number } | null>(null);
  // Die Sprungleiste hält rechts Platz frei – sobald es im Ablauf überhaupt einen Lied-Teil gibt, damit die Breite
  // beim Scrollen von einem Dokument in ein Lied nicht springt. Ausgeblendet: kein Platz (Bauplan OS2).
  const mitRand = teilFuerTeil.sprungleiste && bereiche.length > 0;
  // Breite der Seiten beim letzten Messen – eine neue (Drehen, Sprungleiste an/aus) macht alle höher oder niedriger.
  const breite = useRef(0);
  // Die zuletzt gezeigten Seiten, zum Wiedererkennen nach einem Neuaufbau (`nachUmbau`).
  const vorigeSeiten = useRef(pages);

  /** Höhe aller Seiten – ohne den Platz darunter. */
  const inhaltHoehe = (): number => inhaltRef.current?.offsetHeight ?? 0;

  /** Oberkante einer Seite im Scroll-Inhalt. */
  const oben = (p: number): number => seitenRefs.current[p]?.offsetTop ?? 0;

  const oberkanten = (): number[] => seitenRefs.current.map((_, i) => oben(i));
  /** Lage und Höhe aller Seiten als Text – gleich heißt: dieselben Bildpunkte, dieselben Halte-Stellen. */
  const masse = (): string =>
    seitenRefs.current.map((b) => `${b?.offsetTop ?? -1}:${b?.offsetHeight ?? -1}`).join(',');

  /**
   * Neue Größe (Drehen, Rolle wächst): Verschiebt sich dadurch die Stelle, hat niemand geblättert. Geprüft auch beim
   * Scrollen selbst – das kann der Browser melden, bevor der Größen-Beobachter dran ist.
   */
  const groessePruefen = () => {
    const el = rootRef.current;
    const neu = `${el?.clientWidth}x${el?.clientHeight}x${inhaltHoehe()}`;
    const andere = groesse.current !== '' && groesse.current !== neu;
    if (andere) vonHand.current = false;
    groesse.current = neu;
    // Neue Breite: dieselbe Stelle bleibt oben. Hier, weil sonst das Mitlesen die verrutschte Stelle übernähme.
    const w = seitenRefs.current[0]?.offsetWidth ?? 0;
    if (el && w > 0 && breite.current > 0 && w !== breite.current) {
      laufend.current = null;
      vonHand.current = false;
      const pos = positionRef.current;
      el.scrollTop =
        oben(pos.seite) + versatzBei(pos, seitenRefs.current[pos.seite]?.offsetHeight ?? 0);
    }
    if (w > 0) breite.current = w;
    // Das angesprungene Lied bleibt gewählt, wenn es auch danach oben steht.
    if (el && andere && fest.current !== null && !laufend.current)
      fest.current =
        seiteOben(oberkanten(), el.scrollTop) === gemeldet.current ? el.scrollTop : null;
  };
  const groessePruefenRef = useLatestRef(groessePruefen);

  function springeZu(pos: ScrollPosition) {
    const el = rootRef.current;
    if (!el) return;
    laufend.current = null;
    vonHand.current = false;
    el.scrollTop = oben(pos.seite) + pos.versatz;
  }

  // Beim Aufbau und nach jedem Neuaufbau der Seiten (z. B. anderes Arrangement): zurück an die
  // gemerkte Stelle – VOR dem Zeichnen, damit nichts sichtbar springt.
  useLayoutEffect(() => {
    if (loading || pages.length === 0) return;
    // Läuft gerade ein Pedal-Schritt und stehen die Seiten wie vorher, nichts anfassen (OS1): Ein hartes
    // `scrollTop` beendet die weiche Bewegung mittendrin. So geschehen beim Übergang ins nächste Lied – dort
    // kommen die Einstellungen neu, und der Strom baut mit gleichem Ergebnis neu auf.
    if (laufend.current && masse() === laufendMasse.current) return;
    // Dieselbe Seite hat eine neue Nummer (`useChartNavigation` zieht `seite` im selben Zug nach): mitgehen statt – wie
    // bei einem Tipp auf ein Lied – an ihren Anfang zu springen.
    const vorher = vorigeSeiten.current[gemeldet.current];
    vorigeSeiten.current = pages;
    if (seite !== gemeldet.current) {
      const neu = nachUmbau(positionRef.current, seite, vorher, pages[seite]);
      if (neu) {
        gemeldet.current = seite;
        positionRef.current = neu;
      }
    }
    // Neue Seiten, neue Maße: ein gemerktes Ziel in Bildpunkten gilt nicht mehr.
    laufend.current = null;
    const pos = positionRef.current;
    springeZu({ ...pos, seite: Math.min(pos.seite, pages.length - 1) });
    // Ist durch den Neuaufbau ein anderes Lied in die Bildmitte gerückt (das Lied wurde kürzer, oder eines darüber
    // länger), ginge mit dem ersten Scrollen die Wahl auf dieses über. Dann zurück ins gemerkte – mit etwas Reserve,
    // damit ein kleiner Wisch es nicht gleich wieder verliert. Passt die Mitte noch, bleibt die Stelle unberührt.
    const el = rootRef.current;
    const box = seitenRefs.current[pos.mitte];
    // Nach einem Sprung steht das gewählte Lied oben und bleibt es – die Bildmitte zählt dann nicht.
    if (el && fest.current !== null && pos.seite === pos.mitte) {
      fest.current = el.scrollTop;
      return;
    }
    fest.current = null;
    if (el && box && box.offsetHeight > 0) {
      const halb = el.clientHeight / 2;
      const unten = inhaltHoehe() - el.clientHeight;
      if (pos.mitte < pages.length - 1) {
        // Ab hier gälte das nächste Lied – oder das letzte, weil das Ende der Seiten zu sehen ist (`seiteInDerMitte`).
        const grenze = Math.min(oben(pos.mitte + 1) - halb, unten - 1);
        if (el.scrollTop >= grenze) el.scrollTop = Math.max(0, grenze - SPIEL);
      }
      // Darunter gälte das vorige. Am Ende der Seiten nicht – dort gilt ohnehin das letzte Blatt.
      const anfang = Math.min(oben(pos.mitte) - halb, unten);
      if (el.scrollTop < anfang && el.scrollTop < unten - 1) el.scrollTop = anfang + SPIEL;
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps -- nur bei neuem Seitenstand, nicht bei jeder Position
  }, [loading, pages]);

  // Wunsch von außen (Tipp auf einen Lied-Punkt): an den Anfang dieser Seite.
  useEffect(() => {
    if (loading || seite === gemeldet.current) return;
    gemeldet.current = seite;
    positionRef.current = { seite, versatz: 0, mitte: seite };
    springeZu(positionRef.current);
    fest.current = rootRef.current?.scrollTop ?? null;
    // eslint-disable-next-line react-hooks/exhaustive-deps -- springeZu liest nur Refs
  }, [seite, loading, positionRef]);

  // Mitlesen, welche Seite oben steht (einmal je Bild, nicht je Scroll-Ereignis).
  useEffect(() => {
    const el = rootRef.current;
    if (!el) return;
    let rahmen = 0;
    const lesen = () => {
      rahmen = 0;
      groessePruefenRef.current();
      const y = el.scrollTop;
      if (laufend.current && pedalAngekommen(y, laufend.current)) laufend.current = null;
      const kanten = seitenRefs.current.map((_, i) => oben(i));
      const p = seiteOben(kanten, y);
      if (!laufend.current && weitergescrollt(y, fest.current)) fest.current = null;
      // Gilt die Seite in der Bildmitte – am Rand die erste bzw. letzte (`seiteInDerMitte`, Scheibe B4).
      // „Ganz unten“ heißt: das Ende der Seiten ist zu sehen – der Platz darunter zählt nicht (OS1).
      const mitte = seiteInDerMitte(kanten, y, el.clientHeight, inhaltHoehe());
      const m = fest.current === null ? mitte : gemeldet.current;
      const hoehe = seitenRefs.current[p]?.offsetHeight;
      positionRef.current = { seite: p, versatz: Math.max(0, y - oben(p)), mitte: m, hoehe };
      // Der aktuelle Teil (OS2): Ziel einer laufenden Bewegung zählt schon – sonst wanderte die Markierung durch
      // jeden Teil, an dem das Gleiten vorbeikommt.
      setJetzt(bereichAn(bereicheRef.current, laufend.current ? laufend.current.ziel : y));
      if (m !== gemeldet.current) {
        gemeldet.current = m;
        onSeiteRef.current(m, vonHand.current);
      }
    };
    const beimScrollen = () => {
      if (!rahmen) rahmen = requestAnimationFrame(lesen);
    };
    el.addEventListener('scroll', beimScrollen, { passive: true });
    return () => {
      el.removeEventListener('scroll', beimScrollen);
      if (rahmen) cancelAnimationFrame(rahmen);
    };
  }, [onSeiteRef, positionRef, bereicheRef, groessePruefenRef]);

  /**
   * Die Halte-Stellen des Pedals (#609) als Scroll-Positionen – die Regel steht in `halteStellen`: je
   * Liedrolle Titel, Teil-Anfänge und `----`, bei einem hochgeladenen Dokument der Anfang jeder Seite (OS1).
   */
  function haltePunkte(): number[] {
    return halteStellen(halteSeiten());
  }
  /** Die Seiten, wie das Pedal sie braucht – Lage, Maßstab und aus dem Satzplan Halte-Stellen und Zeilen. */
  function halteSeiten(): HalteSeite[] {
    const seiten: HalteSeite[] = [];
    pages.forEach((_, p) => {
      const box = seitenRefs.current[p];
      if (!box) return;
      const abb = anmerkungFuer(p).abbildung;
      seiten.push({
        oben: box.offsetTop,
        pxProMm: box.offsetWidth / PAGE_W,
        halteMm: abb ? pedalHalte(abb) : null,
        zeilenMm: abb?.rolle.zeilen ?? null,
      });
    });
    return seiten;
  }
  const halteRef = useLatestRef(haltePunkte);
  const seitenRef = useLatestRef(halteSeiten);
  /** Die Bereiche der Liedrollen in Bildpunkten (OS2) – Trennbalken, Markierung, Sprungleiste. */
  function bereicheMessen(): Bereich[] {
    const seiten = pages.flatMap((_, p) => {
      const box = seitenRefs.current[p];
      if (!box) return [];
      return [
        {
          oben: box.offsetTop,
          pxProMm: box.offsetWidth / PAGE_W,
          teile: anmerkungFuer(p).abbildung?.rolle.teile ?? null,
          unten: box.offsetTop + box.offsetHeight,
        },
      ];
    });
    return bereicheInPx(seiten);
  }
  const bereicheMessenRef = useLatestRef(bereicheMessen);

  // Platz unter dem Ende des Ablaufs messen – beim Aufbau und sobald sich die Größe ändert (Drehen,
  // Rolle wächst für Anmerkungen, #626). Der Platz liegt außerhalb von `inhalt`, misst sich also nicht mit.
  useEffect(() => {
    const el = rootRef.current;
    const inhalt = inhaltRef.current;
    if (!el || !inhalt) return;
    const messen = () => {
      groessePruefenRef.current();
      setPlatz(platzUnten(halteRef.current(), inhalt.offsetHeight, el.clientHeight));
      const neu = bereicheMessenRef.current();
      // Nur bei echter Änderung neu zeichnen – der Beobachter meldet sich auch bei gleichen Maßen.
      setBereiche((alt) => (JSON.stringify(alt) === JSON.stringify(neu) ? alt : neu));
      setJetzt(bereichAn(neu, el.scrollTop));
    };
    messen();
    if (typeof ResizeObserver === 'undefined') return;
    const ro = new ResizeObserver(messen);
    ro.observe(el);
    ro.observe(inhalt);
    return () => ro.disconnect();
  }, [halteRef, bereicheMessenRef, loading, pages, groessePruefenRef]);

  /**
   * Weiterschalten zu einer Stelle (OS2): gleitend oder sofort (Einstellung je Gerät; `prefers-reduced-motion` immer
   * sofort). Ist „Aufleuchten“ an, leuchtet der Teil am Ziel kurz auf – damit alle sehen, wo es weitergeht.
   */
  function weiter(el: HTMLDivElement, ziel: number) {
    laufend.current = { von: el.scrollTop, ziel };
    vonHand.current = true;
    laufendMasse.current = masse();
    fest.current = ziel;
    const p = seiteOben(oberkanten(), ziel);
    if (p !== gemeldet.current) {
      gemeldet.current = p;
      onSeite(p, true);
    }
    const ruhig = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    const sofort = ruhig || einstellungRef.current.weiterschalten === 'sofort';
    el.scrollTo({ top: ziel, behavior: sofort ? 'auto' : 'smooth' });
    const i = bereichAn(bereicheRef.current, ziel);
    setJetzt(i);
    if (einstellungRef.current.aufleuchten && i >= 0) setBlitz((b) => ({ i, n: (b?.n ?? 0) + 1 }));
  }
  const weiterRef = useLatestRef(weiter);

  // Pedal: Teil für Teil (#609) – zur nächsten Halte-Stelle, wenn sie schon zu sehen ist, sonst ⅔ weiter
  // (`pedalZiel`). Gerechnet wird vom Ziel einer noch laufenden Bewegung (OS1, `pedalAusgang`): zweimal
  // schnell = zwei Teile. (Die gestrichelte Linie an der alten Unterkante ist seit den Teilen weg, 21.12.2026.)
  useEffect(() => {
    schrittRef.current = (richtung) => {
      const el = rootRef.current;
      if (!el) return;
      const h = el.clientHeight;
      const halte = halteRef.current();
      // Für den Browser-Test lesbar: wo das Pedal anhält (#609), wo der Inhalt endet (OS1) und die Zeilen (OS2).
      const ende = Math.max(0, inhaltHoehe() - h);
      el.dataset.halte = halte.join(',');
      el.dataset.ende = String(ende);
      const von = pedalAusgang(el.scrollTop, laufend.current);
      // Passt ein Teil nicht aufs Bild, geht es an einer ganzen Zeile weiter (OS2, `zeilen`).
      const zeilen = zeilenStellen(seitenRef.current());
      el.dataset.zeilen = zeilen.map((z) => `${z.y0}-${z.y1}`).join(',');
      // Nie über das hinaus, was der Browser scrollen kann – sonst käme die Bewegung nie „an“.
      const ziel = Math.min(
        Math.max(0, el.scrollHeight - h),
        pedalZiel(von, h, halte, richtung, ende, zeilen),
      );
      weiterRef.current(el, ziel);
    };
    return () => {
      schrittRef.current = null;
    };
  }, [schrittRef, halteRef, seitenRef, weiterRef]);

  // Sprung zu einem Teil von außen (OS5, Kürzel im Lied-Menü) – derselbe Weg wie die Sprungleiste.
  useEffect(() => {
    if (!teilSprungRef) return;
    teilSprungRef.current = (seite, teil) => {
      const el = rootRef.current;
      const y = sprungZiel(bereicheRef.current, seite, teil);
      if (!el || y === null) return;
      weiterRef.current(el, Math.min(Math.max(0, el.scrollHeight - el.clientHeight), y));
    };
    return () => {
      teilSprungRef.current = null;
    };
  }, [teilSprungRef, bereicheRef, weiterRef]);

  const knoepfe = sprungKnoepfe(bereiche, jetzt >= 0 ? bereiche[jetzt].y0 : -1);
  const aktuell = jetzt >= 0 ? bereiche[jetzt] : null;
  const blitzBereich = blitz ? bereiche[blitz.i] : undefined;

  return (
    <div ref={huelleRef} className={styles.huelle}>
      <div
        ref={rootRef}
        className={styles.root}
        data-testid="scroll-deck"
        data-eigener-scroll=""
        onClick={(e) => {
          if (malen || !onTipp) return;
          const r = e.currentTarget.getBoundingClientRect();
          onTipp(e.clientX, e.clientY, tippZone((e.clientX - r.left) / r.width));
        }}
        onWheel={() => {
          // Wer selbst scrollt, hat das Ziel des Pedals übernommen (OS1).
          laufend.current = null;
          vonHand.current = true;
        }}
        onPointerDown={() => {
          vonHand.current = true; // auch die Bildlaufleiste mit der Maus
        }}
        onTouchStart={(e) => {
          laufend.current = null;
          vonHand.current = true;
          if (e.touches.length > 1) onTippAbbrechen?.();
          else if (!malen) onTippRunter?.(e.touches[0].clientX, e.touches[0].clientY);
          zweiFinger.current = malen && e.touches.length === 2 ? mitteY(e.touches) : null;
        }}
        onTouchMove={(e) => {
          if (!malen || e.touches.length !== 2 || zweiFinger.current === null) return;
          const jetzt = mitteY(e.touches);
          if (rootRef.current) rootRef.current.scrollTop -= jetzt - zweiFinger.current;
          zweiFinger.current = jetzt;
        }}
        onTouchEnd={(e) => {
          if (e.touches.length < 2) zweiFinger.current = null;
        }}
      >
        {loading && (
          <div className={deck.center}>
            <Spinner />
            <span>{loadingLabel}</span>
          </div>
        )}
        {error && (
          <div className={deck.center}>
            <Icon name="warnung" size={18} /> {error}
          </div>
        )}
        {!loading && (
          <div
            ref={inhaltRef}
            className={`${styles.inhalt}${mitRand ? ' ' + styles.mitRand : ''}`}
            data-testid="scroll-inhalt"
          >
            {pages.map((src, p) => (
              <ScrollSeite
                key={p}
                src={src}
                root={rootRef}
                quelle={anmerkungFuer(p)}
                notizLage={notizLageFor(p)}
                teilNameFor={teilNameFor}
                dunkel={dunkel}
                onFremdUnlesbar={onFremdUnlesbar}
                fremdUmrechnen={fremdUmrechnen}
                syncTick={syncTick + gespeichert}
                gedimmt={!!malen && p !== malSeite}
                onAktivieren={malen && p !== malSeite ? () => setMalSeite(p) : undefined}
                malen={
                  malen && p === malSeite
                    ? {
                        ...malen,
                        rootRef: huelleRef,
                        leisteZiel: leiste,
                        onGespeichert: () => setGespeichert((n) => n + 1),
                      }
                    : undefined
                }
                onMalenBeendet={onMalenBeendet}
                seitenRef={(n) => {
                  seitenRefs.current[p] = n;
                }}
              />
            ))}
            {/* „Teil für Teil“ (OS2): Trennbalken, Markierung des aktuellen Teils, Aufleuchten nach dem Sprung. Nur in
                der Anzeige – das Blatt selbst (Teilen, Drucken) bleibt, wie es ist. */}
            {bereiche.map((b, i) =>
              b.balken > 0 ? (
                <div
                  key={`b${i}`}
                  className={styles.balken}
                  data-testid="trennbalken"
                  style={{ top: b.y0, height: b.balken }}
                  aria-hidden
                />
              ) : null,
            )}
            {aktuell && (
              <div
                className={styles.jetzt}
                data-testid="teil-markierung"
                style={{
                  top: aktuell.y0 + aktuell.balken,
                  height: aktuell.y1 - aktuell.y0 - aktuell.balken,
                }}
                aria-hidden
              />
            )}
            {blitzBereich && blitz && (
              <div
                key={blitz.n}
                className={styles.blitz}
                data-testid="teil-blitz"
                style={{
                  top: blitzBereich.y0 + blitzBereich.balken,
                  height: blitzBereich.y1 - blitzBereich.y0 - blitzBereich.balken,
                }}
                onAnimationEnd={() => setBlitz(null)}
                aria-hidden
              />
            )}
          </div>
        )}
        {/* Platz unter dem Ende des Ablaufs (OS1): Fläche wie hinter dem Blatt, nur so hoch wie nötig. */}
        {!loading && platz > 0 && (
          <div data-testid="platz-unten" style={{ height: platz }} aria-hidden />
        )}
      </div>
      {/* Sprungleiste (OS2) – außerhalb der Scroll-Fläche, damit sie stehen bleibt; beim Malen nicht. */}
      {mitRand && !malen && (
        <Sprungleiste
          knoepfe={knoepfe}
          onSprung={(i) => {
            const el = rootRef.current;
            if (el)
              weiter(el, Math.min(Math.max(0, el.scrollHeight - el.clientHeight), knoepfe[i].y));
          }}
        />
      )}
      {/* Werkzeugleiste beim Malen – außerhalb der Scroll-Fläche, damit sie stehen bleibt. */}
      <div ref={setLeiste} className={styles.leiste} />
    </div>
  );
}

interface ScrollSeiteProps {
  src: HTMLCanvasElement;
  root: MutableRefObject<HTMLDivElement | null>;
  quelle: Anmerkungsquelle;
  notizLage: NotizLage | null;
  teilNameFor: (songId: number, teil: number) => string | null;
  dunkel: boolean;
  onFremdUnlesbar?: () => void;
  fremdUmrechnen: boolean;
  syncTick: number;
  /** Beim Malen: nicht die Mal-Seite – abgeblendet, ein Tipp macht sie zur Mal-Seite. */
  gedimmt?: boolean;
  onAktivieren?: () => void;
  /** Nur auf der Mal-Seite, solange der Stift an ist (#608). */
  malen?: NonNullable<ScrollDeckProps['malen']> & {
    rootRef: MutableRefObject<HTMLDivElement | null>;
    leisteZiel: HTMLElement | null;
    onGespeichert: () => void;
  };
  seitenRef: (n: HTMLDivElement | null) => void;
  onMalenBeendet?: () => void;
}

/** Das gespeicherte Strich-PNG einer Seite (roh, ohne Umrechnen). */
function gespeichert(key: string): string | null {
  try {
    return localStorage.getItem(key);
  } catch {
    return null;
  }
}

/**
 * Bild aus einem Strich-PNG – fertig dekodiert oder `null`. `lies` liefert die Striche im jetzigen Satz (OSN N7c, über
 * `useStricheImSatz`); ohne das gespeicherte.
 */
function ladeBild(
  key: string | null,
  lies: (key: string) => string | null = gespeichert,
): Promise<HTMLImageElement | null> {
  const daten = key ? lies(key) : null;
  if (!daten) return Promise.resolve(null);
  return new Promise((fertig) => {
    const img = new Image();
    img.onload = () => fertig(img);
    img.onerror = () => fertig(null);
    img.src = daten;
  });
}

/**
 * Bis wohin (mm, A4) im Bereich `q` einer Seite Striche stehen – `null`, wenn er leer ist. Für das Wachsen der
 * Rolle unter dem letzten Teil (#626, `rollenUnterkante`).
 */
function belegtBis(bild: HTMLImageElement, q: Rechteck): number | null {
  const m = bild.width / PAGE_W; // Bildpunkte je mm im Bild
  const x = Math.max(0, Math.floor(q.x * m));
  const y = Math.max(0, Math.floor(q.y * m));
  const w = Math.min(bild.width - x, Math.ceil(q.w * m));
  const h = Math.min(bild.height - y, Math.ceil(q.h * m));
  if (w <= 0 || h <= 0) return null;
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const ctx = c.getContext('2d', { willReadFrequently: true });
  if (!ctx) return null;
  ctx.drawImage(bild, x, y, w, h, 0, 0, w, h);
  const d = ctx.getImageData(0, 0, w, h).data;
  for (let zeile = h - 1; zeile >= 0; zeile--)
    for (let i = zeile * w * 4 + 3; i < (zeile + 1) * w * 4; i += 4)
      if (d[i] > 0) return (y + zeile + 1) / m;
  return null;
}

/**
 * Eine Seite im Scroll-Modus: Seite, fremde Striche, eigene Striche (in DIESER Reihenfolge wie beim
 * Blättern, `composePane`) und darüber die Texte – mit demselben Stil wie in der Live-Ansicht
 * (`textObjStyle`, #113). Bei der Rolle kommen Striche und Texte von den A4-Seiten des Lieds, Streifen für
 * Streifen umgerechnet (#614).
 */
function ScrollSeite({
  src,
  root,
  quelle,
  notizLage,
  teilNameFor,
  dunkel,
  onFremdUnlesbar,
  fremdUmrechnen,
  syncTick,
  seitenRef,
  onMalenBeendet,
  malen,
  gedimmt = false,
  onAktivieren,
}: ScrollSeiteProps) {
  // Die Schlüssel sind die Abhängigkeit – nicht das je Render neu gebaute Objekt (vgl. `utils/pageKeys`).
  const schluessel = quelle.seiten.map((x) => `${x.own ?? ''}|${x.over ?? ''}`).join('\u0001');
  const abbildung = quelle.abbildung;
  const liste = useMemo(() => (abbildung ? streifen(abbildung) : null), [abbildung]);
  const seiten = useMemo(
    () =>
      schluessel.split('\u0001').map((x) => {
        const [own, over] = x.split('|');
        return { own: own || null, over: over || null };
      }),
    [schluessel],
  );
  // Notizen am Teil (OSN N4): als Zeichenkette in die Abhängigkeiten – `notizLage` ist je Render ein neues Objekt.
  const nlSig = notizLage
    ? JSON.stringify([notizLage.songId, notizLage.ziel.lage, notizLage.praefixe])
    : '';
  /** Satz und Stempel der Rolle (OSN N4) – `null` ohne Rolle oder Stempel. */
  const nl = useMemo((): NotizLage | null => {
    if (!nlSig || !abbildung) return null;
    const [songId, lage, praefixe] = JSON.parse(nlSig) as [number, string, NotizLage['praefixe']];
    return { songId, ziel: { satz: abbildung.a4, lage, seite: 0 }, praefixe };
  }, [nlSig, abbildung]);
  // ── Striche am Teil (OSN N7c): die eigenen Striche der A4-Seiten im jetzigen A4-Satz – wie beim Blättern ──
  const eigenPraefix = notizLage?.praefixe.find((x) => x.eigeneEbene)?.praefix ?? null;
  // Beim Ansehen auch die fremde Ebene (OSN N7d-2) – nur gelesen, im selben A4-Satz.
  const fremdPraefix = fremdUmrechnen ? ebeneVon(seiten[0]?.over ?? null) : null;
  const strichZiele = useMemo(
    (): StrichZiel[] =>
      nl
        ? [eigenPraefix, fremdPraefix]
            .filter((p): p is string => !!p)
            .map((praefix) => ({ praefix, satz: nl.ziel.satz, lage: nl.ziel.lage }))
        : [],
    [nl, eigenPraefix, fremdPraefix],
  );
  const imSatz = useStricheImSatz(strichZiele, syncTick);
  const fremdUnlesbar = !!fremdPraefix && imSatz.unlesbar(fremdPraefix);
  const fremdUnlesbarRef = useLatestRef(onFremdUnlesbar);
  useEffect(() => {
    if (fremdUnlesbar) fremdUnlesbarRef.current?.();
  }, [fremdUnlesbar, fremdUnlesbarRef]);
  const liesRef = useLatestRef((key: string): string | null => {
    const b = imSatz.bildFuer(key);
    return b === undefined ? gespeichert(key) : b;
  });
  const lies = useCallback((key: string) => liesRef.current(key), [liesRef]);
  /**
   * Gemalt wird erst, wenn die Striche für diesen Satz umgerechnet sind (sonst speicherte der erste Strich Halbes). Ein
   * späteres Neurechnen (Abgleich, nach jedem Speichern) schließt die Mal-Ebene NICHT – sie verlöre Entwurf und
   * Rückgängig; dann wartet nur ihr Speichern (`warten`).
   */
  const strichBereit = !eigenPraefix || imSatz.bereit(eigenPraefix);
  const wartenRef = useLatestRef(() => !!eigenPraefix && imSatz.rechnet(eigenPraefix));
  const warten = useCallback(() => wartenRef.current(), [wartenRef]);
  /**
   * Die eigenen Notizen je A4-Seite in A4-Lage, mit Herkunft – wie das Blättern sie verteilt (Anker, jede Wiederholung,
   * andere Darstellung). Ohne Stempel die eigenen Texte jeder Seite, wie früher. Anzeige, Ausmessen und Malen (N4b) lesen
   * nur diese Liste.
   */
  const eigeneJeSeite = useMemo(
    () =>
      nl
        ? verteilenAufRolle(textQuellen(nl, new Map()), nl.ziel, (i) => seiten[i]?.own ?? null)
        : seiten.map((x, i) =>
            x.own
              ? verteilen(
                  [{ key: x.own, seite: i, eigeneEbene: true, texte: readPageTexts(x.own) }],
                  null,
                  x.own,
                )
              : [],
          ),
    // syncTick ist das Signal, dass sich der Speicher geändert hat.
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [nl, seiten, syncTick],
  );
  /** Höhe des gesetzten Lieds in mm (die Rolle ist so breit wie A4). */
  const basisMm = (PAGE_W * src.height) / src.width;
  // Steht unter dem letzten Teil etwas (auf A4 ist dort oft Platz), wächst die Rolle bis dahin (#626).
  // `null` = noch nicht ausgemessen – solange gibt es keine Mal-Ebene (sie rechnet in Anteilen der Höhe).
  const [zusatzMm, setZusatzMm] = useState<number | null>(null);
  // Beim Malen liegen die eigenen Anmerkungen der Kerne in der Mal-Ebene (dort bearbeitbar) – hier
  // also nur noch das, was dort nicht steht: fremde Ebene und eigene Lücken. Ohne Abbildung (hochgeladenes
  // PDF) liegt die ganze eigene Ebene in der Mal-Ebene. Bearbeitet wird erst, wenn die Mal-Ebene da ist
  // (nach dem Ausmessen, #626) – bis dahin zeigt diese Seite alles selbst, sonst wären die eigenen Texte
  // der Teile einen Moment lang verschwunden.
  /**
   * **Malen beenden ohne Rücksprung** (Alwin 23.12.2026: nach „Anmerken beenden“ sprang ein verschobener Kringel kurz
   * an seine alte Stelle). Die Mal-Ebene speichert gesammelt und asynchron; verschwände sie sofort, zeigte die Seite
   * bis dahin den alten gespeicherten Stand. Deshalb bleibt sie stehen – ohne Leiste, ohne Eingaben –, bis ihr
   * Speichern fertig ist (`speichern`) und die Seite den gespeicherten Stand gezeichnet hat (`zeichnen`). Gilt für
   * „Anmerken beenden“ und für den Wechsel der Mal-Seite.
   */
  const [abschluss, setAbschluss] = useState<null | 'speichern' | 'zeichnen'>(null);
  const letztesMalen = useRef(malen);
  if (malen) letztesMalen.current = malen;
  const [warMalen, setWarMalen] = useState(!!malen);
  if (warMalen !== !!malen) {
    // Während des Renderns, damit kein einziger Frame ohne Mal-Ebene entsteht (React rendert sofort neu).
    setWarMalen(!!malen);
    setAbschluss(malen ? null : zusatzMm !== null && strichBereit ? 'speichern' : null);
  }
  const malenProps = malen ?? (abschluss ? letztesMalen.current : undefined);
  const bearbeiten = (!!malen || abschluss === 'speichern') && zusatzMm !== null && strichBereit;
  const speichert = !!malen || (abschluss === 'speichern' && bearbeiten);
  const speicherteVorher = useRef(speichert);
  useEffect(() => {
    if (speicherteVorher.current && !speichert) onMalenBeendet?.();
    speicherteVorher.current = speichert;
  });
  /** Nach dem Zeichnen des gespeicherten Stands: die stehen gebliebene Mal-Ebene darf weg. */
  const gezeichnet = useLatestRef(() => {
    if (abschluss === 'zeichnen') setAbschluss(null);
  });
  /** Höhe dieser Seite in mm – samt dem Platz für Anmerkungen unter dem Lied. */
  const hoeheMm = basisMm + (zusatzMm ?? 0);
  const hoehePx = Math.round((hoeheMm * src.width) / PAGE_W);
  const boxRef = useRef<HTMLDivElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [nah, setNah] = useState(false);

  // Nur in der Nähe des Bildschirms (eine Bildschirmhöhe davor und danach) wird gezeichnet.
  useEffect(() => {
    const box = boxRef.current;
    if (!box || typeof IntersectionObserver === 'undefined') {
      setNah(true);
      return;
    }
    const io = new IntersectionObserver((e) => setNah(e.some((x) => x.isIntersecting)), {
      root: root.current,
      rootMargin: '100% 0px',
    });
    io.observe(box);
    return () => io.disconnect();
  }, [root]);

  useEffect(() => {
    if (!liste) {
      setZusatzMm(0);
      return;
    }
    let aktuell = true;
    void Promise.all(
      seiten.map((x) => Promise.all([ladeBild(x.over, lies), ladeBild(x.own, lies)])),
    ).then((bilder) => {
      if (!aktuell) return;
      let unten = 0;
      bilder.forEach((paar, seite) => {
        const striche = paar.filter((b): b is HTMLImageElement => !!b);
        const texte = [
          ...fremdeTexte(seiten[seite].over, nl ? { ...nl.ziel, seite } : null),
          ...(eigeneJeSeite[seite] ?? []),
        ];
        const bis = (q: Rechteck) =>
          striche.reduce<number | null>((m, b) => {
            const v = belegtBis(b, q);
            return v === null ? m : Math.max(m ?? 0, v);
          }, null);
        unten = Math.max(
          unten,
          rollenUnterkante(liste, seite, basisMm - ROLLEN_RAND_UNTEN, bis, texte),
        );
      });
      const neu = Math.max(0, Math.ceil(unten + ROLLEN_RAND_UNTEN - basisMm));
      // Beim Malen bleibt die Höhe, wie sie ist: Die Mal-Ebene rechnet in Anteilen der Höhe, ihr Entwurf und
      // noch nicht gespeicherte Striche passten sonst nicht mehr. Nach dem Malen wird neu ausgemessen.
      setZusatzMm((alt) => (bearbeiten && alt !== null ? alt : neu));
    });
    return () => {
      aktuell = false;
    };
  }, [liste, seiten, basisMm, syncTick, bearbeiten, eigeneJeSeite, nl, lies, imSatz.sig]);

  useEffect(() => {
    const c = canvasRef.current;
    if (!c) return;
    if (!nah) {
      // Freigeben – die Seite behält ihren Platz über das Seitenverhältnis.
      c.width = 0;
      c.height = 0;
      // Nicht zu sehen: Eine stehen gebliebene Mal-Ebene braucht hier auf nichts zu warten.
      gezeichnet.current();
      return;
    }
    let aktuell = true;
    void Promise.all(
      seiten.map((x) => Promise.all([ladeBild(x.over, lies), ladeBild(x.own, lies)])),
    ).then((bilder) => {
      if (!aktuell) return;
      const ctx = c.getContext('2d');
      if (!ctx) return;
      c.width = src.width;
      c.height = hoehePx;
      ctx.drawImage(src, 0, 0);
      // Dunkles Blatt (OS3): die Striche hell – wie der CSS-Filter auf der Mal-Ebene, gespeichert bleibt die Farbe.
      anmerkungenZeichnen(ctx, dunkel, (ziel) => {
        // Erst alle fremden, dann alle eigenen Striche – die eigenen liegen obenauf (wie beim Blättern).
        for (const ebene of [0, 1] as const) {
          bilder.forEach((paar, seite) => {
            const bild = paar[ebene];
            if (!bild) return;
            const eigen = ebene === 1;
            // Beim Malen stehen die eigenen Kerne in der Mal-Ebene – hier nur noch die Lücken.
            if (liste)
              stricheAufRolle(
                ziel,
                bild,
                liste,
                seite,
                c.width,
                eigen && bearbeiten ? 'luecke' : undefined,
              );
            else if (!(eigen && bearbeiten)) ziel.drawImage(bild, 0, 0);
          });
        }
      });
      gezeichnet.current();
    });
    return () => {
      aktuell = false;
    };
  }, [
    nah,
    src,
    hoehePx,
    seiten,
    liste,
    syncTick,
    bearbeiten,
    dunkel,
    lies,
    imSatz.sig,
    gezeichnet,
  ]);

  const texte = useMemo(
    () =>
      seiten.flatMap((x, seite) => {
        // Fremde Notizen mit Anker an ihrem Teil wie die eigenen (OSN N6).
        const fremd = fremdeTexte(x.over, nl ? { ...nl.ziel, seite } : null).map((t) => ({
          t,
          // Mit Herkunft wie bei den eigenen: Seit N6 kommen fremde Texte einer Seite auch aus anderen Seiten.
          schluessel: `${seite}f#${t.herkunft ?? ''}#${t.id}`,
        }));
        // Beim Malen stehen die eigenen Notizen alle in der Mal-Ebene (OSN N4b) – hier nur die fremden.
        const eigen = bearbeiten
          ? []
          : (eigeneJeSeite[seite] ?? []).map((t) => ({ t, schluessel: `${t.herkunft}#${t.id}` }));
        const alle = [...fremd, ...eigen];
        if (!liste) return alle.map(({ t, schluessel: k }) => ({ ...t, schluessel: k }));
        return alle.flatMap(({ t, schluessel: k }) => {
          const z = textAufRolle(t, liste, seite, hoeheMm);
          return z ? [{ ...z, schluessel: k }] : [];
        });
      }),
    // syncTick ist das Signal, dass sich der Speicher geändert hat (wie in PageDeck).
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [seiten, liste, hoeheMm, syncTick, bearbeiten, eigeneJeSeite],
  );

  const seitenformat = `${src.width} / ${hoehePx}`;
  return (
    <div
      ref={(n) => {
        boxRef.current = n;
        seitenRef(n);
      }}
      className={`${styles.seite}${gedimmt ? ' ' + styles.gedimmt : ''}`}
      style={{ aspectRatio: seitenformat }}
      onPointerDown={
        onAktivieren
          ? (e) => {
              e.stopPropagation();
              onAktivieren();
            }
          : undefined
      }
    >
      <canvas ref={canvasRef} className={styles.leinwand} />
      {texte.length > 0 && (
        <div className={styles.textEbene}>
          {texte.map((o) => (
            <div key={o.schluessel} className={deck.textObj} style={textObjStyle(o)}>
              {o.text}
              {o.anker?.jedeWiederholung && (
                <span className={deck.wiederholt} title="Bei jeder Wiederholung">
                  <Icon name="kette" size={12} stroke={2.6} />
                </span>
              )}
            </div>
          ))}
        </div>
      )}
      {malenProps && (bearbeiten || abschluss === 'zeichnen') && (
        <RollenMalen
          quelle={quelle}
          breitePx={src.width}
          hoehePx={hoehePx}
          hoeheMm={hoeheMm}
          rootRef={malenProps.rootRef}
          leisteZiel={malen ? malenProps.leisteZiel : null}
          // Beim Beenden kein Lasso mehr: seine Ebene legt eine schwebende Auswahl beim Verschwinden ab.
          drawTool={malen ? malenProps.drawTool : 'pen'}
          setDrawTool={malenProps.setDrawTool}
          drawColor={malenProps.drawColor}
          setDrawColor={malenProps.setDrawColor}
          drawColors={malenProps.drawColors}
          onGespeichert={malenProps.onGespeichert}
          beenden={!malen}
          onBeendet={() => setAbschluss((a) => (a === 'speichern' ? 'zeichnen' : a))}
          jeSeite={eigeneJeSeite}
          basis={nl?.ziel ?? null}
          lies={lies}
          warten={warten}
          teilName={nl ? (teil) => teilNameFor(nl.songId, teil) : undefined}
          notizen={malen?.notizen}
        />
      )}
    </div>
  );
}
