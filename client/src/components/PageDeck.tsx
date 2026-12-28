import {
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type MutableRefObject,
} from 'react';
import { Icon } from '@ui/icons/icons';
import {
  TransformWrapper,
  TransformComponent,
  type ReactZoomPanPinchRef,
} from 'react-zoom-pan-pinch';
import type { DrawTool } from '../types/index';
import { usePageDraw, type PageTextObj, type TextUmleitung } from '../hooks/usePageDraw';
import type { AnnotationText } from '@shared/types/index';
import {
  beiJedem,
  verteilen,
  wiederholungFuer,
  type AngezeigterText,
  type ListenAenderung,
} from '../utils/teilNotizen';
import {
  festmachenAuf,
  stricheFestmachenAuf,
  fremdeTexte,
  seitenMitTexten,
  textQuellen,
  type NotizLage,
} from '../utils/teilQuellen';
import { texteAendern } from '../utils/texteSchreiben';
import { pushField } from '../services/annotations';
import { useTextEingabe } from '../hooks/useTextEingabe';
import { useSlideTransition, type SlideSlot } from '../hooks/useSlideTransition';
import { usePointerStrokes } from '../hooks/usePointerStrokes';
import { usePageNavigation } from '../hooks/usePageNavigation';
import { usePageCanvases } from '../hooks/usePageCanvases';
import { useStricheImSatz } from '../hooks/useStricheImSatz';
import { ebeneVon, type StrichZiel } from '../utils/stricheImSatz';
import { ANNO_DRAW_NS } from '@shared/keys/index';
import { useZoomOrchestration } from '../hooks/useZoomOrchestration';
import { ZOOM_GRENZEN, type Blatt, type Flaeche } from '../utils/zoomAusschnitt';
import { useRefPair } from '../hooks/useRefPair';
import { useLatestRef } from '../hooks/useLatestRef';
import { useLandscape } from '../hooks/useLandscape';
import { eigenerSchluessel, joinKeys, splitKeys } from '../utils/pageKeys';
import { readPageTexts } from '../utils/annotationKeys';
import { ConfirmDialog } from '@ui/fenster/ConfirmDialog';
import { PageDrawToolbar } from './PageDrawToolbar';
import type { NotizenKnopf } from './DrawToolbar';
import { zoomSichtMelden } from '../utils/zoomAnzeige';
import { PageTextLayer } from './PageTextLayer';
import { LassoEbene } from './LassoEbene';
import { SlidePanes } from './SlidePanes';
import { Spinner } from '@ui/bedienung/Spinner';
import styles from './PageDeck.module.scss';
import { anmerkungenZeichnen } from '../utils/dunkelAnzeige';
import { maltStriche } from '../utils/malwerkzeug';

// Aus der Umrechnung (#420): Dieselben Grenzen gelten beim Wiederherstellen eines Ausschnitts.
const MIN_SCALE = ZOOM_GRENZEN.min;
const MAX_SCALE = ZOOM_GRENZEN.max;

interface PageDeckProps {
  /** Fertig gerenderte Seiten (offscreen-Canvas). Der aufrufende Loader liefert sie. */
  pages: HTMLCanvasElement[];
  loading: boolean;
  error: string | null;
  /** Text unter dem Spinner während des Ladens. */
  loadingLabel: string;
  /** localStorage-Schlüssel für Anmerkungen (Striche+Text) einer Seite – oder null (nicht speicherbar). */
  drawKeyFor: (page: number) => string | null;
  /**
   * „Notizen von …"-Ansehen (Team-Notizen, PCO-Modell): Schlüssel der GERADE ANGESEHENEN fremden
   * Ebene einer Seite – null = normale eigene Anzeige. Ist ein Schlüssel gesetzt, zeigt die Seite
   * die fremde Ebene SCHREIBGESCHÜTZT statt der eigenen Anmerkungen.
   */
  viewKeyFor?: (page: number) => string | null;
  /**
   * Die fremden Striche ließen sich nicht in den jetzigen Satz umrechnen (OSN N7d-2) – wer sie im eigenen Layout zeigt,
   * schaltet dann zurück in das der anderen Person.
   */
  onFremdUnlesbar?: () => void;
  /**
   * Die fremden Striche in den jetzigen Satz umrechnen (OSN N7d-2) – NUR im eigenen Layout. Im Layout der anderen Person
   * stehen sie, wie sie gespeichert sind: Dort ist der Satz ihrer, oder sie haben Striche ohne Lage bzw. ein anderes
   * Arrangement, und ein Umrechnen setzte sie in einen anderen Text.
   */
  fremdUmrechnen?: boolean;
  /**
   * Import-Vorschau „Zusammenführen": Während des Ansehens die EIGENE Ebene zusätzlich zeigen
   * (fremde Overlay + eigene übereinander = das Ergebnis des Zusammenführens, live).
   */
  previewOwn?: boolean;
  /** Basis-Schlüssel für den gespeicherten Zoom einer Seite (ohne Layout-Suffix – das hängt PageDeck an). */
  zoomKeyBaseFor: (page: number) => string;
  /** Optionaler Seiten-Hinweis unten rechts (z. B. „Seite 1 / 3"). null = nicht anzeigen. */
  pageLabel?: (activePage: number, pageIndex: number, pageCount: number) => string | null;

  pageIndex: number;
  onPageIndex: (i: number) => void;
  activePage: number;
  /** `mensch: false`: Die aktive Seite wird nur ins sichtbare Fenster zurückgeholt, niemand hat geblättert. */
  onActivePage: (i: number, mensch?: boolean) => void;
  /** Übernimmt Wisch und Randtipp samt Randregel (nur bei „Live“ an, LK2 – siehe `usePageNavigation`). */
  onBlaettern?: (delta: 1 | -1) => void;
  /**
   * Tipp in die Mitte – die Chart-Ansicht blendet damit ihre Leisten aus/ein (#319) oder erkennt den Doppeltipp
   * (`true` = hat geschlossen, siehe `usePageNavigation`).
   */
  onMiddleTap?: (x: number, y: number) => boolean | undefined;
  /** Ein zweiter Finger kommt dazu – ein wartender Tipp in die Mitte verfällt (Doppeltipp, 21.12.2026). */
  onTippAbbrechen?: () => void;
  /** Ein Finger setzt auf: Das Zeitfenster des Doppeltipps gilt bis zum Aufsetzen des zweiten (21.12.2026). */
  onTippRunter?: (x: number, y: number) => void;

  drawMode: boolean;
  drawColor: string;
  setDrawColor: (c: string) => void;
  drawTool: DrawTool;
  setDrawTool: (t: DrawTool) => void;
  drawColors: string[];
  /** Erhöht sich nach einem Server-Sync der Anmerkungen → Striche/Texte/Zoom neu aus localStorage laden. */
  syncTick?: number;
  /** Meldet nach oben, ob gerade eine sichtbare Seite reingezoomt ist (für den Reset-Knopf in der Kopfleiste). */
  onZoomedChange?: (zoomed: boolean) => void;
  /** Erhöht sich, wenn der Reset-Knopf der Kopfleiste gedrückt wird → sichtbaren Zoom zurücksetzen. */
  resetZoomSignal?: number;
  /** „Notizen von …“ in der Mal-Leiste (28.12.2026) – fehlt ohne Recht bzw. bei einem Dokument. */
  notizen?: NotizenKnopf;
  /** Dunkles Blatt (OS3): Anmerkungen im Blätter-Streifen hell zeigen wie auf der Seite. */
  dunkel?: boolean;
  /**
   * Notizen am Teil (OSN N3): Lage und Textquellen einer Seite – `null` (Dokument, ohne Satzplan) = Texte nur aus
   * dem eigenen Schlüssel, wie bisher.
   */
  notizLageFor?: (page: number) => NotizLage | null;
  /**
   * OSN N3: Hier legt PageDeck „Notizen eines Lieds festmachen“ ab – die Seite ruft es VOR einer Änderung, die den
   * Satz verschiebt (A−/A+, Spalten, Tonart …). Jede eigene Notiz ohne Anker bekommt ihn an der Stelle, an der sie
   * gerade steht (Entscheidung 8: still, nur was noch keinen hat). Über `schreiben`, damit eine offene Seite ihren
   * Stand behält.
   */
  festmachenRef?: MutableRefObject<((songId: number) => void) | null>;
  /** OSN N3b: Überschrift eines Teils (`original`) eines Lieds – für „bei jedem Chorus“; `null` = unbekannt. */
  teilNameFor?: (songId: number, teil: number) => string | null;
}

// Stabiler Default für `viewKeyFor` (kein Ansehen).
const NO_VIEW = (): string | null => null;
const OHNE_LAGE = (): NotizLage | null => null;
const OHNE_NAMEN = (): string | null => null;

/**
 * Gemeinsame 2-Seiten-Engine für ChordPro-Strom (StreamView) UND hochgeladene PDFs/Bilder
 * (DocumentView). Hochformat 1 Seite, Querformat IMMER 2 Seiten nebeneinander – jede Seite ein
 * eigener Bereich mit eigenem Zoom (dauerhaft gespeichert) und vollen Anmerkungen (Stift/Marker/
 * Radierer + Textfelder + Rückgängig).
 *
 * Anmerken im 2-up (#53): Nur die AKTIVE Seite ist beschreibbar und dezent hervorgehoben; die
 * inaktive Seite ist ausgegraut und gegen Anmerkungen gesperrt. Ein Tipp auf die inaktive Seite
 * macht sie aktiv (setzt dabei keinen Strich).
 *
 * Aufgeteilt (#193): Zeichnen der Seiten → `usePageCanvases`, Text-Ebene → `PageTextLayer`,
 * Blätter-Streifen → `SlidePanes`. Hier bleiben Gesten, Blättern, Zoom-Orchestrierung und die
 * Verdrahtung der Werkzeugleiste. **Alle Hook-Prüfungen sind wieder eingeschaltet** – möglich
 * wurde das dadurch, dass die Effekte an den *Schlüsseln* der Seiten hängen statt an den je Render
 * neu erzeugten Schlüssel-Funktionen (siehe `utils/pageKeys.ts`).
 */
export function PageDeck({
  pages,
  loading,
  error,
  loadingLabel,
  drawKeyFor,
  viewKeyFor = NO_VIEW,
  onFremdUnlesbar,
  fremdUmrechnen = false,
  previewOwn = false,
  zoomKeyBaseFor,
  pageLabel,
  pageIndex,
  onPageIndex,
  activePage,
  onActivePage,
  onBlaettern,
  onMiddleTap,
  onTippAbbrechen,
  onTippRunter,
  drawMode,
  drawColor,
  setDrawColor,
  drawTool,
  setDrawTool,
  drawColors,
  syncTick = 0,
  onZoomedChange,
  resetZoomSignal = 0,
  notizen,
  dunkel = false,
  notizLageFor = OHNE_LAGE,
  festmachenRef,
  teilNameFor = OHNE_NAMEN,
}: PageDeckProps) {
  const rootRef = useRef<HTMLDivElement | null>(null);
  const contentRefs = useRefPair<HTMLCanvasElement>();
  const annoRefs = useRefPair<HTMLCanvasElement>();
  // Schreibgeschützte Striche des jeweils ANDEREN Bereichs (Team-Ebene bzw. beim Team-Bearbeiten
  // die privaten) – eigene Canvas UNTER der interaktiven Anno-Canvas.
  const overlayRefs = useRefPair<HTMLCanvasElement>();
  const layerRefs = useRefPair<HTMLDivElement>();
  const transformRefs = useRefPair<ReactZoomPanPinchRef>();
  // Ausrichtung (steuert 1 vs. 2 Seiten) – inkl. Nachprüfung bei App-Rückkehr.
  const landscape = useLandscape();
  // Wird bei App-Rückkehr hochgezählt → erzwingt einen sauberen Remount der Zoom-Ebenen (steckt im
  // TransformWrapper-key), damit ein nach dem Backgrounding veralteter Zoom-Zustand aufgelöst wird.
  const [remountEpoch, setRemountEpoch] = useState(0);
  // Strichstärke je Werkzeug (Canvas-Pixel bei Renderskala 2) – einstellbar über die Werkzeugleiste.
  const [toolSizes, setToolSizes] = useState({ pen: 3, marker: 18, eraser: 26 });
  const [confirmClear, setConfirmClear] = useState(false);

  const pageCount = pages.length;
  const perView = landscape ? 2 : 1;

  // Pinch-Zoom: Speichern, Wiederherstellen und der komplette Lebenslauf einer Geste.
  /**
   * Fläche und Blatt eines Slots, gemessen am echten DOM (#420). Die Zoom-Ebene ist so groß wie die
   * Fläche (`contentStyle` 100 %), das Blatt (die Inhalts-Canvas) sitzt darin in `.pageBox` – deren
   * linke obere Ecke ist die der Ebene, also sind die `offset*`-Werte schon Ebenen-Koordinaten.
   */
  const geometrie = (j: number): { flaeche: Flaeche; blatt: Blatt } | null => {
    const flaeche = transformRefs[j].current?.instance?.wrapperComponent;
    const blatt = contentRefs[j].current;
    if (!flaeche || !blatt) return null;
    return {
      flaeche: { w: flaeche.clientWidth, h: flaeche.clientHeight },
      blatt: {
        x: blatt.offsetLeft,
        y: blatt.offsetTop,
        w: blatt.offsetWidth,
        h: blatt.offsetHeight,
      },
    };
  };

  const { paneProps, loadZoom, restoreAfterPaint } = useZoomOrchestration({
    zoomKeyBaseFor,
    pageIndex,
    perView,
    pages,
    loading,
    syncTick,
    transformRefs,
    onZoomedChange,
    resetZoomSignal,
    geometrie,
  });

  // ── Schlüssel der beteiligten Seiten ──
  // Ist für eine Seite ein Ansichts-Schlüssel gesetzt, wird DIE FREMDE Ebene (Overlay, nur lesend)
  // gezeigt und die eigene ausgeblendet. Bearbeitet wird immer nur die eigene (private) Ebene.
  const overlayKeyFor = (p: number): string | null => viewKeyFor(p);
  const viewing = (p: number): boolean => overlayKeyFor(p) != null;
  /** WIRKSAMER eigener Schlüssel: beim Ansehen ohne Vorschau wird die eigene Ebene nicht gezeigt. */
  const ownKeyFor = (p: number): string | null =>
    eigenerSchluessel(p, drawKeyFor, viewKeyFor, previewOwn);

  // Die Schlüssel selbst sind die Abhängigkeit – nicht die Funktionen, die sie liefern. Über die
  // Signatur bekommen die Arrays eine stabile Identität (Begründung in `utils/pageKeys.ts`).
  const ownSig = joinKeys([ownKeyFor(pageIndex), ownKeyFor(pageIndex + 1)]);
  const overSig = joinKeys([overlayKeyFor(pageIndex), overlayKeyFor(pageIndex + 1)]);
  const neighbourSig = joinKeys(
    Array.from({
      length: Math.max(0, Math.min(pageCount - 1, pageIndex + 3) - Math.max(0, pageIndex - 2) + 1),
    })
      .map((_, i) => Math.max(0, pageIndex - 2) + i)
      .flatMap((p) => [ownKeyFor(p), overlayKeyFor(p)]),
  );
  const ownKeys = useMemo(() => splitKeys(ownSig), [ownSig]);
  const overKeys = useMemo(() => splitKeys(overSig), [overSig]);
  const neighbourKeys = useMemo(() => splitKeys(neighbourSig), [neighbourSig]);

  // Ein Anmerkungs-Zustand je sichtbarer Seite (fixe Anzahl Hooks – Regeln der Hooks). Bewusst am
  // EIGENEN Schlüssel (nicht am wirksamen): Beim Ansehen einer fremden Ebene bleibt die eigene
  // Ebene der Bearbeitungs-Gegenstand, sie wird nur nicht angezeigt.
  // Notizen am Teil (OSN N3): je Slot die Umleitung der Werkzeuge auf die Anzeige (gesetzt weiter unten).
  const umleitungen = useRefPair<TextUmleitung>();
  const keyA = drawKeyFor(pageIndex);
  const keyB = drawKeyFor(pageIndex + 1);
  const satzLageA = notizLageFor(pageIndex)?.ziel.lage ?? null;
  const satzLageB = notizLageFor(pageIndex + 1)?.ziel.lage ?? null;
  const drawA = usePageDraw(
    keyA,
    annoRefs[0],
    layerRefs[0],
    syncTick,
    pushField,
    umleitungen[0],
    satzLageA,
  );
  const drawB = usePageDraw(
    keyB,
    annoRefs[1],
    layerRefs[1],
    syncTick,
    pushField,
    umleitungen[1],
    satzLageB,
  );

  // ── Notizen am Teil (OSN N3) ──
  // Was die offenen Seiten halten, geht vor dem Gerätespeicher (ihr Stand ist womöglich noch nicht geschrieben).
  const live = new Map<string, AnnotationText[]>();
  if (keyA) live.set(keyA, drawA.roh);
  if (keyB) live.set(keyB, drawB.roh);
  // Geschrieben an einen Schlüssel, den keine offene Seite hält → neu verteilen.
  const [schreibTick, setSchreibTick] = useState(0);
  const lagen = [notizLageFor(pageIndex), notizLageFor(pageIndex + 1)];
  // Die Suche im Gerätespeicher je Ebene – nur neu, wenn sich etwas geändert haben kann (sie liefe sonst je Render,
  // beim Ziehen also bei jeder Bewegung).
  const praefixSig = joinKeys(lagen.flatMap((nl) => nl?.praefixe.map((x) => x.praefix) ?? []));
  const seitenJePraefix = useMemo(() => {
    const m = new Map<string, number[]>();
    for (const pr of splitKeys(praefixSig)) if (pr && !m.has(pr)) m.set(pr, seitenMitTexten(pr));
    return m;
    // `schreibTick`/`syncTick` lesen wir nicht – sie sind das Signal, dass sich der Gerätespeicher geändert hat.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [praefixSig, schreibTick, syncTick]);
  const seitenVon = (pr: string) => seitenJePraefix.get(pr) ?? seitenMitTexten(pr);
  /** Was auf Seite `p` steht – `null`, wenn sie keine Lage hat (dann gelten die eigenen Texte). */
  const anzeigeFuer = (p: number, nl: NotizLage | null): AngezeigterText[] | null =>
    nl ? verteilen(textQuellen(nl, live, seitenVon), nl.ziel, drawKeyFor(p)) : null;
  /** Schreibt eine Änderung dorthin, wo der Text liegt: an die offene Seite oder in den Gerätespeicher. */
  const schreiben = (key: string, f: ListenAenderung) => {
    if (key === keyA) return drawA.aendereRoh(f);
    if (key === keyB) return drawB.aendereRoh(f);
    if (texteAendern(key, f)) setSchreibTick((t) => t + 1);
  };
  // Neueste Fassung je Render; abgelegt im Layout-Effekt und beim Aushängen wieder entfernt – sonst riefe die Seite
  // nach dem Wechsel aufs Scrollen eine alte Fassung auf, deren offene Seiten es nicht mehr gibt.
  const festmachenAktuell = useLatestRef((songId: number) => {
    let striche = false;
    for (let p = 0; p < pageCount; p++) {
      const nl = notizLageFor(p);
      if (nl?.songId !== songId) continue;
      festmachenAuf(nl, nl.ziel.seite, schreiben);
      // Striche (OSN N7): alle Seiten des Lieds auf einmal – einmal je Lied genügt.
      if (!striche) {
        stricheFestmachenAuf(nl);
        striche = true;
      }
    }
  });
  useLayoutEffect(() => {
    if (!festmachenRef) return;
    festmachenRef.current = (songId) => festmachenAktuell.current(songId);
    return () => {
      festmachenRef.current = null;
    };
  }, [festmachenRef, festmachenAktuell]);
  const anzeigen = [anzeigeFuer(pageIndex, lagen[0]), anzeigeFuer(pageIndex + 1, lagen[1])];
  [keyA, keyB].forEach((key, j) => {
    const anz = anzeigen[j];
    umleitungen[j].current =
      anz && key ? { anzeige: anz, ziel: lagen[j]!.ziel, eigenerKey: key, schreiben } : null;
  });
  const draws = [drawA, drawB].map((d, j) => {
    const anz = anzeigen[j];
    return anz ? { ...d, texts: anz } : d;
  });
  const activeSlot = Math.max(0, Math.min(perView - 1, activePage - pageIndex));
  const activeDraw = draws[activeSlot];
  // Die Prozentzahl am Knopf „Zoom zurücksetzen“ gilt der aktiven Seite.
  useEffect(() => {
    zoomSichtMelden(activeSlot, perView);
  }, [activeSlot, perView]);
  // Kettenglied-Knopf (OSN N3b): nur, wenn der Teil der ausgewählten Notiz mehrmals vorkommt.
  const aktivLage = lagen[activeSlot];
  const ausgewaehlt = activeDraw.texts.find((o) => o.id === activeDraw.selectedId);
  const wdh = aktivLage && ausgewaehlt ? wiederholungFuer(ausgewaehlt, aktivLage.ziel) : null;
  const wiederholung =
    aktivLage && wdh
      ? { an: wdh.an, text: beiJedem(teilNameFor(aktivLage.songId, wdh.teil)) }
      : null;

  // Texte des Overlay-Bereichs (nur lesend) je sichtbarem Slot – direkt aus localStorage.
  //
  // Eines von zwei Disables in dieser Datei (#193, vorher 11; das zweite steht aus demselben Grund an der Suche nach
  // den Textquellen, OSN N3). Grund: `syncTick` wird im
  // Rumpf nicht gelesen – er IST das Signal, dass sich der localStorage geändert hat, und genau den
  // liest der Rumpf. ESLint kann das nicht sehen und hält die Abhängigkeit für überflüssig; ohne sie
  // bliebe nach einem Server-Sync der alte Text-Stand stehen. Bewusst KEIN `useState`+`useEffect`:
  // das ergäbe einen Render mit noch altem Stand → beim Blättern blitzt der Text der Vorseite auf
  // (dieselbe Klasse Fehler wie #113).
  // Fremde Notizen mit Anker stehen an ihrem Teil wie die eigenen (OSN N6, `fremdeTexte`). Die Lagen als einzelne Werte:
  // `notizLageFor` baut je Render neue Objekte, Satzplan und Stempel selbst bleiben gleich.
  const [zielA, zielB] = [lagen[0]?.ziel, lagen[1]?.ziel];
  const [satzA, lageA, seiteA] = [zielA?.satz, zielA?.lage, zielA?.seite ?? 0];
  const [satzB, lageB, seiteB] = [zielB?.satz, zielB?.lage, zielB?.seite ?? 0];
  const overlayTexts: PageTextObj[][] = useMemo(() => {
    const out: PageTextObj[][] = [[], []];
    if (loading) return out;
    const ziel = (satz: typeof satzA, lage: typeof lageA, seite: number) =>
      satz && lage !== undefined ? { satz, lage, seite } : null;
    out[0] = fremdeTexte(overKeys[0], ziel(satzA, lageA, seiteA));
    out[1] = fremdeTexte(overKeys[1], ziel(satzB, lageB, seiteB));
    return out;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [overKeys, syncTick, loading, satzA, lageA, seiteA, satzB, lageB, seiteB]);

  // ── Striche zeichnen (Stift/Marker/Radierer) – Engine ausgelagert in usePointerStrokes ──
  // ── Striche am Teil (OSN N7b): die Striche der Lieder in der Umgebung im jetzigen Satz ──
  // Je Lied seine eigene Ebene (nur die gezeigte Darstellung – „Nur Text“ bleibt getrennt, Alwin 23.12.2026).
  const strichZielSig = joinKeys(
    Array.from({
      length: Math.max(0, Math.min(pageCount - 1, pageIndex + 3) - Math.max(0, pageIndex - 2) + 1),
    }).flatMap((_, i) => {
      const p = Math.max(0, pageIndex - 2) + i;
      const nl = notizLageFor(p);
      const eigen = nl?.praefixe.find((x) => x.eigeneEbene);
      const fremd = nl && fremdUmrechnen ? ebeneVon(overlayKeyFor(p)) : null;
      return [
        nl && eigen ? `${eigen.praefix}\u0001${nl.ziel.lage}` : null,
        nl && fremd ? `${fremd}\u0001${nl.ziel.lage}` : null,
      ];
    }),
  );
  // Satzplan und Stempel bleiben je Lage gleich; die Signatur hält die Liste stabil.
  const strichZiele = useMemo(() => {
    const out: StrichZiel[] = [];
    for (let p = Math.max(0, pageIndex - 2); p <= Math.min(pageCount - 1, pageIndex + 3); p++) {
      const nl = notizLageFor(p);
      if (!nl) continue;
      // Die eigene Ebene und – beim Ansehen – die fremde (OSN N7d-2): auch sie steht im jetzigen Satz, nur gelesen.
      const praefixe = [
        nl.praefixe.find((x) => x.eigeneEbene)?.praefix,
        fremdUmrechnen ? ebeneVon(overlayKeyFor(p)) : null,
      ];
      for (const praefix of praefixe)
        if (praefix && !out.some((z) => z.praefix === praefix))
          out.push({ praefix, satz: nl.ziel.satz, lage: nl.ziel.lage });
    }
    return out;
    // Die Signatur trägt Präfix und Lage aller Seiten – mehr lesen wir hier nicht.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [strichZielSig]);
  const imSatz = useStricheImSatz(strichZiele, syncTick);
  /** Solange die Striche einer sichtbaren Seite umgerechnet werden, malt dort niemand (sonst speicherte er Halbes). */
  const malenGesperrt = [pageIndex, pageIndex + 1].slice(0, perView).some((p) => {
    const eigen = notizLageFor(p)?.praefixe.find((x) => x.eigeneEbene);
    return eigen ? imSatz.rechnet(eigen.praefix) : false;
  });
  const malModus = drawMode && !malenGesperrt;
  const fremdUnlesbar = strichZiele.some(
    (z) => !z.praefix.startsWith(ANNO_DRAW_NS) && imSatz.unlesbar(z.praefix),
  );
  const fremdUnlesbarRef = useLatestRef(onFremdUnlesbar);
  useEffect(() => {
    if (fremdUnlesbar) fremdUnlesbarRef.current?.();
  }, [fremdUnlesbar, fremdUnlesbarRef]);

  const { strokeDown, strokeMove, strokeUp } = usePointerStrokes({
    annoRefs,
    draws,
    drawMode: malModus,
    drawTool,
    drawColor,
    toolSizes,
    perView,
    activeSlot,
    pageIndex,
    onActivePage,
  });

  // Textfelder: platzieren, tippen, übernehmen, Größe ziehen – gemeinsam mit der Rolle (#608).
  const {
    editRefs,
    textSize,
    setTextSize,
    textStyle,
    setTextStyle,
    commitInlineText,
    focusEditor,
    layerDown,
    handleResizeDown,
    handleResizeMove,
    handleResizeUp,
  } = useTextEingabe({
    rootRef,
    draws,
    layerRefs,
    drawMode,
    drawTool,
    drawColor,
    perView,
    activeSlot,
    pageIndex,
    onActivePage,
  });

  // ── Effekte ──

  // Bei App-Rückkehr (iOS-PWA) kann der Container neu vermessen worden sein, ohne dass sich die
  // Ausrichtung ändert → die Zoom-Ebene bliebe mit einem veralteten Transform „stecken". Ein
  // Epoche-Hochzählen erzwingt einen sauberen Remount der Zoom-Ebenen (onInit stellt den
  // gespeicherten Zoom des aktuellen Layouts frisch her). Nur im Vordergrund. Committete Striche
  // liegen in localStorage und werden nach dem Remount neu gezeichnet – kein Datenverlust.
  // (Die Ausrichtung selbst prüft `useLandscape` bei denselben Ereignissen nach.)
  useEffect(() => {
    const bump = () => {
      if (document.visibilityState === 'hidden') return;
      setRemountEpoch((n) => n + 1);
    };
    window.addEventListener('pageshow', bump);
    document.addEventListener('visibilitychange', bump);
    return () => {
      window.removeEventListener('pageshow', bump);
      document.removeEventListener('visibilitychange', bump);
    };
  }, []);

  // Sichtbare Seiten malen + Striche laden + Seitenverhältnis setzen; dazu der Bild-Vorrat der
  // Nachbarseiten für den Blätter-Streifen.
  const { aspects, strokeImgCache } = usePageCanvases({
    pages,
    pageIndex,
    perView,
    loading,
    syncTick,
    remountEpoch,
    ownKeys,
    overKeys,
    neighbourKeys,
    contentRefs,
    annoRefs,
    overlayRefs,
    onAfterPaint: restoreAfterPaint,
    bildFuer: imSatz.bildFuer,
    anzeigeSig: imSatz.sig,
  });

  // Eine Streifen-Hälfte (1–2 Seiten ab `start`) aus offscreen-Seite + Strichen zusammensetzen.
  function composePane(start: number): SlideSlot[] {
    const out: SlideSlot[] = [];
    for (let j = 0; j < perView; j++) {
      const p = start + j;
      const src = pages[p];
      if (!src) break;
      const c = document.createElement('canvas');
      c.width = src.width;
      c.height = src.height;
      const ctx = c.getContext('2d')!;
      ctx.drawImage(src, 0, 0);
      // Beide Ebenen in den Streifen zeichnen (Overlay zuerst, interaktive Ebene obenauf) –
      // im Slide sieht die Seite damit exakt aus wie in der Live-Ansicht.
      const texts: PageTextObj[] = [];
      const keys = [overlayKeyFor(p), ownKeyFor(p)];
      // Dunkles Blatt (OS3): die Striche wie in der Live-Ansicht hell – dort macht das der CSS-Filter.
      anmerkungenZeichnen(ctx, dunkel, (ziel) => {
        for (const key of keys) {
          if (!key) continue;
          const strokes = strokeImgCache.current.get(key);
          if (strokes && strokes.complete && strokes.naturalWidth > 0)
            ziel.drawImage(strokes, 0, 0);
        }
      });
      const [fremd, eigen] = keys;
      if (fremd) texts.push(...fremdeTexte(fremd, notizLageFor(p)?.ziel ?? null));
      // Eigene Texte wie auf der Seite selbst – gewanderte Notizen stehen schon im Streifen an ihrer Stelle (OSN N3).
      if (eigen)
        texts.push(...(anzeigeFuer(p, notizLageFor(p)) ?? readPageTexts<PageTextObj>(eigen)));
      out.push({ canvas: c, texts, zoom: loadZoom(p), aspect: `${src.width} / ${src.height}` });
    }
    return out;
  }

  // Slide-Übergang beim Blättern (Auslösen ±1 + Abspielen) – ausgelagert in useSlideTransition.
  // composePane bleibt hier, weil es tief in die Zeichen-/Overlay-Interna greift.
  const { slide, slidePanes, slideOverlayRef } = useSlideTransition({
    pageIndex,
    perView,
    pages,
    loading,
    composePane,
  });

  // Zwei Dinge in einem Durchgang, weil das zweite auf dem ersten aufbaut:
  //
  //  1. **Die Seite in ihren Rahmen deckeln – in PIXELN, nicht in Prozent (#319).**
  //     Im Stylesheet steht `max-width/max-height: 100%`. Das greift beim Vergrößern des Rahmens,
  //     beim VERKLEINERN aber nicht mehr verlässlich: Gemessen behielt die Seite nach dem
  //     Ausblenden der Leisten ihre Breite (990 px) und leitete daraus über das Seitenverhältnis
  //     1400 px Höhe ab – in einem Rahmen von 1220 px. Der Liedtext ragte hinter die Fußzeile.
  //     Ein Deckel in Pixeln hängt an keiner Prozent-Auflösung und greift in beide Richtungen.
  //     (`object-fit: contain` wäre die elegantere Lösung, verbietet sich aber: Dann wäre das
  //     Element so groß wie der Rahmen und die Zeichnung nur hineingelegt – die Anmerkungs-Ebene
  //     läge nicht mehr deckungsgleich auf dem Notenblatt.)
  //
  //  2. **Text-Ebene exakt auf die dargestellte Seite legen.** Ein leeres div mit nur
  //     `aspect-ratio` kollabiert im Grid auf 0×0 → Text ließe sich nicht platzieren. Muss NACH
  //     dem Deckeln passieren, sonst übernimmt sie die zu große Höhe.
  useEffect(() => {
    function sync() {
      for (let j = 0; j < perView; j++) {
        const a = annoRefs[j].current;
        const rahmen = a?.parentElement;
        if (a && rahmen) {
          const hoehe = `${rahmen.clientHeight}px`;
          const breite = `${rahmen.clientWidth}px`;
          for (const el of [contentRefs[j].current, a, overlayRefs[j].current]) {
            if (!el) continue;
            el.style.maxHeight = hoehe;
            el.style.maxWidth = breite;
          }
        }
        const l = layerRefs[j].current;
        if (a && l) {
          l.style.width = `${a.clientWidth}px`;
          l.style.height = `${a.clientHeight}px`;
        }
      }
    }
    sync();
    const ro = new ResizeObserver(sync);
    for (let j = 0; j < perView; j++) {
      const a = annoRefs[j].current;
      if (a) ro.observe(a);
      // Den RAHMEN mitbeobachten: Ändert sich die verfügbare Fläche (Leisten aus/ein, Drehen),
      // meldet sich die Seite selbst nicht – sie behält ja ihre Größe. Genau das war der Fehler.
      if (a?.parentElement) ro.observe(a.parentElement);
    }
    return () => ro.disconnect();
  }, [perView, loading, pages, pageIndex, annoRefs, layerRefs, contentRefs, overlayRefs]);

  // Aktive Seite im sichtbaren Fenster halten
  useEffect(() => {
    const maxVisible = pageIndex + perView - 1;
    if (activePage < pageIndex || activePage > maxVisible) onActivePage(pageIndex, false);
  }, [perView, pageIndex, activePage, onActivePage]);

  // Blättern per Wisch/Tipp (drei Zonen) – ausgelagert in usePageNavigation.
  const { onTouchStart, onTouchEnd, onClick } = usePageNavigation({
    pageIndex,
    pageCount,
    perView,
    drawMode,
    onPageIndex,
    onActivePage,
    onBlaettern,
    onMiddleTap,
    onTippAbbrechen,
    onTippRunter,
  });

  const slots: number[] = [];
  for (let j = 0; j < perView; j++) {
    if (pageIndex + j >= pageCount) break;
    slots.push(j);
  }

  // #53: im 2-up Zeichenmodus wird die inaktive Seite ausgegraut/zurückgestellt (und ist gesperrt –
  // das erledigen strokeDown/layerDown). Die aktive Seite bleibt in voller Deckkraft = hervorgehoben.
  function slotClass(j: number): string {
    if (!drawMode || perView !== 2 || slots.length < 2 || j === activeSlot) return styles.slot;
    return `${styles.slot} ${styles.slotInactive}`;
  }

  const label =
    !loading && !error && pageCount > 0 && !drawMode && pageLabel
      ? pageLabel(activePage, pageIndex, pageCount)
      : null;

  return (
    <div
      ref={rootRef}
      className={styles.root}
      onTouchStart={onTouchStart}
      onTouchEnd={onTouchEnd}
      onClick={onClick}
    >
      {loading && (
        <div className={styles.center}>
          <Spinner />
          <span>{loadingLabel}</span>
        </div>
      )}
      {error && (
        <div className={styles.center}>
          <Icon name="warnung" size={18} /> {error}
        </div>
      )}
      {!loading && slots.length === 2 && <div className={styles.divider} />}

      <div className={styles.row} style={{ visibility: loading ? 'hidden' : 'visible' }}>
        {slots.map((j) => (
          <div key={j} className={slotClass(j)}>
            {/* key = SEITE + LAYOUT (perView): beim Blättern UND beim Formatwechsel (Hoch↔Quer)
                wird die Zoom-Ebene frisch aufgebaut statt den Transform-Zustand des vorherigen
                Zustands dieser Hälfte zu erben (sonst blieb die linke Hälfte beim Drehen im Zoom
                „stecken"). onInit stellt danach den für DIESES Layout gespeicherten Zoom her (bzw.
                passt ein, wenn keiner gespeichert ist). Beim Hintergrund-Neuaufbau (pages-Tausch)
                bleibt der key gleich → kein Remount, laufende Gesten unberührt. */}
            <TransformWrapper
              key={`p${pageIndex + j}_v${perView}_e${remountEpoch}`}
              ref={transformRefs[j]}
              minScale={MIN_SCALE}
              maxScale={MAX_SCALE}
              centerOnInit
              centerZoomedOut
              initialScale={1}
              limitToBounds
              doubleClick={{ disabled: true }}
              // Ein-Finger-Panning IMMER aus: ein Finger blättert (bzw. zeichnet im Zeichenmodus).
              // Zwei Finger gehören der Zoom-Geste – die zoomt UND verschiebt (Mittelpunkt-Bewegung),
              // AUCH im Zeichenmodus: so kann man beim Anmerken kurz zoomen/verschieben, ohne den
              // Modus zu verlassen (ein begonnener Strich wird bei Zweitfinger verworfen).
              panning={{ disabled: true }}
              pinch={{ disabled: false }}
              wheel={{ disabled: false, step: 0.08 }}
              // Wiederherstellen, Sichern und der Lebenslauf einer Geste: useZoomOrchestration.
              {...paneProps(j)}
            >
              <TransformComponent
                wrapperStyle={{ width: '100%', height: '100%' }}
                contentStyle={{ width: '100%', height: '100%' }}
              >
                <div
                  className={styles.pageBox}
                  // Im 2-up (2 Seiten sichtbar) sitzt jede Seite mittig in IHRER Hälfte. Eine
                  // allein stehende LETZTE Seite eines mehrseitigen Charts bleibt LINKS wie ein
                  // normales linkes Blatt (springt so beim Blättern nicht in die Mitte). Ein
                  // Chart mit NUR EINER Seite (pageCount === 1) wird dagegen über die volle Breite
                  // zentriert – sonst klebte es unmotiviert links neben einer leeren Hälfte.
                  style={{
                    justifyItems:
                      perView === 2 && slots.length === 1 && pageCount > 1 ? 'start' : 'center',
                  }}
                >
                  <canvas ref={contentRefs[j]} className={styles.contentCanvas} />
                  {/* Striche der gerade ANGESEHENEN fremden Ebene (nur lesend). */}
                  <canvas
                    ref={overlayRefs[j]}
                    className={styles.annoCanvas}
                    style={{ pointerEvents: 'none' }}
                  />
                  <canvas
                    ref={annoRefs[j]}
                    className={styles.annoCanvas}
                    style={{
                      pointerEvents: malModus && maltStriche(drawTool) ? 'all' : 'none',
                      cursor: drawMode ? 'crosshair' : 'default',
                    }}
                    onPointerDown={(e) => strokeDown(e, j)}
                    onPointerMove={strokeMove}
                    onPointerUp={strokeUp}
                    onPointerCancel={strokeUp}
                  />
                  <PageTextLayer
                    draw={draws[j]}
                    layerRef={layerRefs[j]}
                    editRef={(n) => {
                      editRefs.current[j] = n;
                    }}
                    aspect={aspects[j]}
                    overlayTexts={overlayTexts[j]}
                    showOwn={!viewing(pageIndex + j) || previewOwn}
                    drawMode={drawMode}
                    drawTool={drawTool}
                    interactive={!(perView === 2 && j !== activeSlot)}
                    drawColor={drawColor}
                    textSize={textSize}
                    textStyle={textStyle}
                    onLayerDown={(e) => layerDown(e, j)}
                    onCommit={() => commitInlineText(j)}
                    onFocusEditor={() => focusEditor(j)}
                    onResizeDown={(e, id, size) => handleResizeDown(e, j, id, size)}
                    onResizeMove={handleResizeMove}
                    onResizeUp={handleResizeUp}
                  >
                    {/* Lasso nur auf der aktiven Seite. Nach einem Abgleich (syncTick) wird die Seite
                        neu gezeichnet – vorher legt das Lasso seine Auswahl ab (key → neu einhängen). */}
                    {malModus && drawTool === 'lasso' && j === activeSlot && (
                      <LassoEbene key={syncTick} leinwandRef={annoRefs[j]} draw={draws[j]} />
                    )}
                  </PageTextLayer>
                </div>
              </TransformComponent>
            </TransformWrapper>
          </div>
        ))}
      </div>

      {slide && slidePanes.current && (
        <SlidePanes
          slide={slide}
          panes={slidePanes.current}
          perView={perView}
          overlayRef={slideOverlayRef}
        />
      )}

      {/* Werkzeugleiste (volle Anmerkungen für die aktive Seite) */}
      {drawMode && (
        <PageDrawToolbar
          activeDraw={activeDraw}
          draws={draws}
          drawColors={drawColors}
          drawColor={drawColor}
          setDrawColor={setDrawColor}
          drawTool={drawTool}
          setDrawTool={setDrawTool}
          toolSizes={toolSizes}
          setToolSizes={setToolSizes}
          textSize={textSize}
          setTextSize={setTextSize}
          textStyle={textStyle}
          setTextStyle={setTextStyle}
          onClear={() => setConfirmClear(true)}
          wiederholung={wiederholung}
          notizen={
            notizen && {
              ...notizen,
              onOeffnen: (knopf) => {
                // Offenen Text erst übernehmen – am iPad nimmt ein Tipp auf einen Knopf dem Feld nicht den Fokus.
                draws.forEach((_, i) => commitInlineText(i));
                notizen.onOeffnen(knopf);
              },
            }
          }
        />
      )}

      {confirmClear && (
        <ConfirmDialog
          title="Markierungen löschen?"
          message="Alle Zeichnungen und Texte auf der aktiven Seite werden entfernt."
          confirmLabel="Löschen"
          onConfirm={() => {
            activeDraw.clearAll();
            setConfirmClear(false);
          }}
          onCancel={() => setConfirmClear(false)}
        />
      )}

      {label && <div className={styles.pageBadge}>{label}</div>}
    </div>
  );
}
