import { useEffect, useRef, useState } from 'react';
import type { AnnotationText, TeilAnker } from '@shared/types/index';
import { leinwandGespeichert, leinwandVerworfen } from '../utils/strichLeinwand';
import { pushField, stricheSchreiben, type SatzMitLage } from '../services/annotations';
import { lokalSchreiben } from '../utils/lokalSpeicher';
import { readPageTexts, textSchluessel } from '../utils/annotationKeys';
import {
  aenderungen,
  type AngezeigterText,
  type ListenAenderung,
  type Seitenlage,
} from '../utils/teilNotizen';

/** Signatur der Sync-Push-Funktion (privat: pushField, global: pushSharedField). */
type PushFn = (lsKey: string, field: 'strokes' | 'texts' | 'strichLage', value: unknown) => void;

export type TextAlign = NonNullable<AnnotationText['align']>;

/** Absatz-Formatierung einer Text-Anmerkung (gilt für den ganzen Block) – die Formatfelder aus
 *  `AnnotationText`, hier alle gesetzt. */
export type TextStyle = Required<Pick<AnnotationText, 'bold' | 'italic' | 'underline' | 'align'>>;

/** Standard für neu platzierten Text: normale Stärke, mittig. */
export const DEFAULT_TEXT_STYLE: TextStyle = {
  bold: false,
  italic: false,
  underline: false,
  align: 'center',
};

/**
 * Eine Text-Anmerkung auf einer PDF-Seite – **derselbe Typ wie im geteilten Modell** (#490).
 *
 * Position als Bruchteil der Seite (0..1), Größe in cqh (% der Seitenhöhe) → skaliert/zoomt
 * verlustfrei mit der Seite mit. Format-Felder optional (ältere Anmerkungen kennen sie nicht →
 * Fallback über DEFAULT_TEXT_STYLE).
 *
 * Bis 13.10.2026 stand hier eine Kopie von `AnnotationText`. Ein neues Formatfeld wäre in der Kopie
 * gezeichnet und lokal gespeichert, vom Server-Schema aber beim Sync abgeschnitten worden – genau
 * das Muster von #115. Der Compile-Wächter im `annotationsController` prüft Zod gegen
 * `AnnotationText`; seit dem Alias gilt er damit auch für den Typ, mit dem die Oberfläche arbeitet.
 * Das Feld `author` der Kopie entfiel: Niemand setzte oder las es.
 */
export type PageTextObj = AnnotationText;

interface Snapshot {
  img: string | null;
  texts: PageTextObj[];
}

/**
 * **Umleitung für Notizen am Teil** (OSN N3). Steht auf der Seite mehr oder anderes als unter ihrem eigenen
 * Schlüssel (gewanderte Notizen, Wiederholungen, die andere Darstellung), arbeiten die Werkzeuge auf der ANZEIGE;
 * jede Änderung geht über `aenderungen` an den Schlüssel, unter dem der Text gespeichert ist. Der Aufrufer
 * (`PageDeck`) setzt sie je Render und leitet `schreiben` an die richtige Stelle (offene Seite oder Gerätespeicher).
 */
export interface TextUmleitung {
  anzeige: AngezeigterText[];
  ziel: Seitenlage | null;
  eigenerKey: string;
  schreiben: (key: string, f: ListenAenderung) => void;
  /**
   * Rolle (OSN N4b): rechnet eine Änderung der Anzeige selbst in Änderungen je Speicherort um (Rollen- → A4-Lage, je
   * Text seine A4-Seite). Ohne: `aenderungen` mit `ziel` und `eigenerKey`.
   */
  rechnen?: (alt: AngezeigterText[], neu: PageTextObj[]) => Map<string, ListenAenderung>;
}

/**
 * Platzhalter, wenn eine Notiz noch keinen Anker hat und „bei jeder Wiederholung“ bekommt: `aenderungen` liest davon nur
 * den Schalter und rechnet den Anker selbst (`nachAenderung`) – gespeichert wird er nie.
 */
const OHNE_ANKER: TeilAnker = { teil: -1, vorkommen: 0, dy: 0, dx: 0, lage: '' };

type CanvasRef = React.MutableRefObject<HTMLCanvasElement | null>;
type LayerRef = React.MutableRefObject<HTMLDivElement | null>;

/**
 * Voll-Anmerkungen für EINE PDF-Seite: Striche (auf der übergebenen Canvas) + Text-Objekte
 * (platzieren, verschieben, bearbeiten, Farbe/Größe) + Rückgängig/Wiederherstellen, persistiert
 * pro Seite in localStorage. Die Striche selbst zeichnet der Viewer auf die Canvas; dieser Hook
 * verwaltet Verlauf, Text und Persistenz.
 */
export function usePageDraw(
  storageKey: string | null,
  strokesRef: CanvasRef,
  layerRef: LayerRef,
  reloadTick = 0,
  // Sync-Ziel: privat (pushField, Default) ODER global (pushSharedField). Der localStorage-Namensraum
  // steckt bereits im `storageKey`-Präfix; nur die Push-Funktion unterscheidet sich.
  push: PushFn = pushField,
  // Notizen am Teil (OSN N3): ohne Umleitung arbeitet der Hook genau auf den Texten seines Schlüssels, wie bisher.
  umleitung?: React.MutableRefObject<TextUmleitung | null>,
  // Der Lage-Stempel des Satzes, in dem die Seite gerade steht (OSN N7b) – wechselt er, gilt der Strich-Verlauf nicht mehr.
  satzLage: string | null = null,
) {
  // Schon im ersten Render mit den gespeicherten Texten – nicht leer (22.10.2026): Der Speicher-Effekt läuft
  // beim Einhängen einmal mit diesem Stand. War er leer, während `loadedJson` schon den geladenen Stand trug,
  // ging „[]" als Änderung hinaus. Auf der Rolle (#608) löschte das die eigenen Texte der Kerne von den
  // A4-Seiten – auch im Konto.
  const [texts, setTexts] = useState<PageTextObj[]>(() => readPageTexts<PageTextObj>(storageKey));
  const [selectedId, setSelectedId] = useState<number | null>(null);
  const [pending, setPending] = useState<{
    fx: number;
    fy: number;
    cx: number;
    cy: number;
    editId?: number;
    initial?: string;
  } | null>(null);
  const [canUndo, setCanUndo] = useState(false);
  const [canRedo, setCanRedo] = useState(false);

  const history = useRef<Snapshot[]>([]);
  const redoStack = useRef<Snapshot[]>([]);
  const drag = useRef<{
    id: number;
    sx: number;
    sy: number;
    ofx: number;
    ofy: number;
    moved: boolean;
  } | null>(null);

  const drawKey = storageKey;
  const textKey = storageKey ? textSchluessel(storageKey) : null;
  // Zuletzt geladener Text-Stand (JSON) – verhindert das Zurück-Pushen gerade geladener Daten.
  const loadedJson = useRef<string | null>(null);
  if (loadedJson.current === null) loadedJson.current = JSON.stringify(texts);
  // Push-Funktion als Ref: ein Wechsel (privat ↔ global) soll den Speicher-Effekt NICHT erneut
  // auslösen – gepusht wird immer mit der aktuellen Funktion, wenn sich wirklich Inhalt ändert.
  const pushRef = useRef(push);
  pushRef.current = push;

  // Beim Seiten-/Schlüsselwechsel die Texte SYNCHRON – noch während des Renderns – auf den neuen
  // Stand bringen. Sonst zeigt die neue Seite einen Frame lang noch die Texte der vorherigen
  // (beim Vorwärtswischen als kurzes Aufblitzen sichtbar, #113). Der Effekt unten übernimmt danach
  // nur noch Verlauf-Reset und den Server-Pull (reloadTick). Bedingtes setState im Render ist das
  // dokumentierte „State an geänderte Props anpassen"-Muster.
  //
  // Der Vergleichsschlüssel liegt im ZUSTAND, nicht in einem Ref (12.10.2026): Ein Ref war nach dem
  // ersten von zwei Render-Durchläufen (StrictMode, unterbrochenes Rendern) schon umgestellt, der
  // zweite sah „nichts Neues" – das synchrone Laden ging verloren, die neue Seite stand einen Frame
  // lang ohne Texte da. Mit Zustand sehen beide Durchläufe denselben alten Schlüssel und tun
  // dasselbe; `loadedJson` bekommt dabei zweimal denselben Wert.
  const [prevTextKey, setPrevTextKey] = useState(textKey);
  if (textKey !== prevTextKey) {
    setPrevTextKey(textKey);
    const loaded = readPageTexts<PageTextObj>(storageKey);
    setTexts(loaded);
    loadedJson.current = JSON.stringify(loaded);
    setSelectedId(null);
  }

  // Texte laden, wenn die Seite (Schlüssel) wechselt ODER nach einem Server-Pull (reloadTick).
  useEffect(() => {
    if (!storageKey) {
      setTexts([]);
      loadedJson.current = '[]';
      return;
    }
    const loaded = readPageTexts<PageTextObj>(storageKey);
    setTexts(loaded);
    loadedJson.current = JSON.stringify(loaded);
    setSelectedId(null);
    history.current = [];
    redoStack.current = [];
    setCanUndo(false);
    setCanRedo(false);
  }, [storageKey, reloadTick]);

  // Texte speichern (localStorage-Cache immer; Server-Push nur bei echter Änderung)
  useEffect(() => {
    if (!textKey || !drawKey) return;
    // Ein voller Gerätespeicher darf das Hochladen nicht verhindern (#457) – `lokalSchreiben` wirft nie.
    lokalSchreiben(textKey, texts.length ? JSON.stringify(texts) : null);
    const norm = JSON.stringify(texts);
    if (norm !== loadedJson.current) {
      pushRef.current(drawKey, 'texts', texts);
      loadedJson.current = norm;
    }
  }, [texts, textKey, drawKey]);

  /** Was die Werkzeuge gerade sehen: die Anzeige der Umleitung oder die eigenen Texte. */
  function aktuell(): PageTextObj[] {
    return umleitung?.current?.anzeige ?? texts;
  }
  /**
   * Eine Änderung der Texte, so wie die Werkzeuge sie sehen. Mit Umleitung wird daraus je Speicherort eine Änderung
   * der gespeicherten Liste (`aenderungen`) – nie die Anzeige selbst gespeichert.
   */
  function aendereAnzeige(fn: (alt: PageTextObj[]) => PageTextObj[]) {
    const u = umleitung?.current;
    if (!u) {
      setTexts(fn);
      return;
    }
    const neu = fn(u.anzeige);
    const je = u.rechnen
      ? u.rechnen(u.anzeige, neu)
      : aenderungen(u.anzeige, neu, u.ziel, u.eigenerKey);
    for (const [key, f] of je) u.schreiben(key, f);
  }
  function snapshot(t: PageTextObj[] = aktuell()): Snapshot {
    const c = strokesRef.current;
    const img = c && c.width ? c.toDataURL('image/png', 0.7) : null;
    return { img, texts: t };
  }
  /**
   * Speichert eine Leinwand unter dem JETZIGEN Schlüssel – auch wenn er sich bis zum Aufruf ändert. Das
   * Lasso (#615) übernimmt seine Auswahl womöglich erst, nachdem schon weitergeblättert wurde; dann gehört
   * das Bild zur alten Seite, nicht zur neuen.
   */
  function strichSpeicherFuer(): (c: HTMLCanvasElement | null) => void {
    const key = drawKey;
    const push = pushRef.current;
    // Wie der Schlüssel: der Satz, in dem die Seite JETZT steht (OSN N7) – auch wenn bis zum Aufruf weitergeblättert ist.
    const inSatz = satzDerSeite();
    return (c) => {
      if (!key || !c || !c.width) return;
      // Gerätespeicher voll (#251): Die Anmerkung ist NICHT verloren – sie geht trotzdem zum Konto.
      // `lokalSchreiben` meldet den vollen Speicher einmal je Sitzung.
      const bild = c.toDataURL('image/png', 0.7);
      stricheSchreiben(key, bild, inSatz, push);
      // Die Leinwand entspricht jetzt diesem Stand – der nächste Abgleich malt nicht darüber.
      leinwandGespeichert(c, bild);
    };
  }
  /**
   * In welchem Satz die Striche dieser Seite stehen (OSN N7): aus der Umleitung, wenn sie zu DIESEM Schlüssel gehört
   * (Blättern). Auf der Rolle malt der Hook in einen Entwurf – dort schreibt `rolleSpeichern` die Lage.
   */
  function satzDerSeite(): SatzMitLage | null {
    const u = umleitung?.current;
    if (!u?.ziel || !drawKey || u.eigenerKey !== drawKey) return null;
    return { satz: u.ziel.satz, lage: u.ziel.lage };
  }
  function saveStrokes() {
    strichSpeicherFuer()(strokesRef.current);
  }
  // Steht die Seite in einem anderen Satz (A−/A+ …), gehört der Strich-Verlauf zum alten (OSN N7b): Rückgängig brächte
  // ein Bild des alten Satzes zurück und speicherte es unter der neuen Lage. Der Schlüssel bleibt dabei gleich, darum
  // nicht im Lade-Effekt oben.
  const verlaufLage = useRef(satzLage);
  useEffect(() => {
    if (verlaufLage.current === satzLage) return;
    verlaufLage.current = satzLage;
    history.current = [];
    redoStack.current = [];
    setCanUndo(false);
    setCanRedo(false);
  }, [satzLage]);
  function applySnapshot(s: Snapshot) {
    setSelectedId(null);
    aendereAnzeige(() => s.texts);
    const c = strokesRef.current;
    const ctx = c?.getContext('2d');
    if (!c || !ctx) return;
    if (s.img) {
      const im = new Image();
      im.onload = () => {
        const cc = strokesRef.current;
        const ccx = cc?.getContext('2d');
        if (cc && ccx) {
          ccx.clearRect(0, 0, cc.width, cc.height);
          ccx.drawImage(im, 0, 0);
        }
        saveStrokes();
      };
      // Das alte Bild bleibt stehen, bis dieses dekodiert ist (kein Blinken).
      im.src = s.img;
    } else {
      ctx.clearRect(0, 0, c.width, c.height);
      saveStrokes();
    }
  }
  /**
   * Den jetzigen Stand in den Verlauf. `texte` nur, wenn sie im selben Zug geändert wurden und dieser
   * Render sie noch nicht kennt – das Lasso auf der Rolle holt Texte aus den Lücken dazu (#615); ohne sie
   * im Verlauf nähme Rückgängig sie wieder weg, obwohl sie auf den A4-Seiten schon gelöscht sind.
   */
  function pushHistory(texte?: PageTextObj[]) {
    history.current.push(snapshot(texte));
    if (history.current.length > 30) history.current.shift();
    redoStack.current = [];
    setCanUndo(true);
    setCanRedo(false);
  }
  /** Letzten Verlaufseintrag verwerfen – z. B. wenn ein begonnener Strich abgebrochen wird
   *  (zweiter Finger = Zoom), damit kein leerer Rückgängig-Schritt zurückbleibt. */
  function dropHistory() {
    history.current.pop();
    setCanUndo(history.current.length > 0);
  }
  // Eine schwebende Lasso-Auswahl (#615) muss erst abgelegt sein, bevor Rückgängig, Wiederherstellen oder
  // Löschen die Leinwand anfassen – sonst legte das Lasso sie danach ein zweites Mal ab.
  const abschliessen = useRef<(() => void) | null>(null);
  function setAbschliessen(fn: (() => void) | null) {
    abschliessen.current = fn;
  }
  function undo() {
    abschliessen.current?.();
    const p = history.current.pop();
    if (!p) return;
    redoStack.current.push(snapshot());
    setCanUndo(history.current.length > 0);
    setCanRedo(true);
    applySnapshot(p);
  }
  function redo() {
    abschliessen.current?.();
    const n = redoStack.current.pop();
    if (!n) return;
    history.current.push(snapshot());
    setCanRedo(redoStack.current.length > 0);
    setCanUndo(true);
    applySnapshot(n);
  }

  // ── Text ──
  function placeText(fx: number, fy: number, cx: number, cy: number) {
    setSelectedId(null);
    setPending({ fx, fy, cx, cy });
  }
  function confirmText(text: string, color: string, sizeCqh: number, style: TextStyle) {
    if (!pending) return;
    const t = text.trim();
    if (pending.editId != null) {
      pushHistory();
      aendereAnzeige((prev) =>
        t
          ? prev.map((o) => (o.id === pending.editId ? { ...o, text: t } : o))
          : prev.filter((o) => o.id !== pending.editId),
      );
      // Bearbeiteten Text ausgewählt lassen (Rahmen); bei leerem Text nichts auswählen.
      setSelectedId(t ? pending.editId : null);
    } else if (t) {
      pushHistory();
      const id = Date.now();
      aendereAnzeige((prev) => [
        ...prev,
        { id, fx: pending.fx, fy: pending.fy, text: t, color, sizeCqh, ...style },
      ]);
      // Neuen Text gleich auswählen → Bearbeiten-/Verschieben-Rahmen erscheint.
      setSelectedId(id);
    }
    setPending(null);
  }
  function cancelText() {
    setPending(null);
  }
  function editText(o: PageTextObj) {
    const rect = layerRef.current?.getBoundingClientRect();
    setPending({
      fx: o.fx,
      fy: o.fy,
      cx: (rect?.left ?? 0) + o.fx * (rect?.width ?? 0),
      cy: (rect?.top ?? 0) + o.fy * (rect?.height ?? 0),
      editId: o.id,
      initial: o.text,
    });
  }
  function deleteText(id: number) {
    pushHistory();
    aendereAnzeige((prev) => prev.filter((o) => o.id !== id));
    setSelectedId(null);
  }
  function setColor(id: number, color: string) {
    aendereAnzeige((prev) => prev.map((o) => (o.id === id ? { ...o, color } : o)));
  }
  /**
   * „Bei jeder Wiederholung“ ein/aus (OSN N3b) – nur mit Umleitung, denn nur dort gibt es Teile. Der Schalter geht am
   * angezeigten Anker mit; `aenderungen` macht daraus den gespeicherten Anker (ohne Anker: einen neuen). Ein Schritt im
   * Verlauf, weil Wiederholungen dazukommen oder verschwinden.
   */
  function setWiederholung(id: number, an: boolean) {
    // Ohne Satzplan (`ziel`) gibt es keine Teile – und der Platzhalter-Anker landete sonst im Speicher.
    if (!umleitung?.current?.ziel) return;
    const gezeigt = umleitung.current.anzeige.find((o) => o.id === id);
    pushHistory();
    aendereAnzeige((prev) =>
      prev.map((o) =>
        o.id === id ? { ...o, anker: { ...(o.anker ?? OHNE_ANKER), jedeWiederholung: an } } : o,
      ),
    );
    // An einer Wiederholung ausgeschaltet: Diese Kopie verschwindet – die Auswahl geht auf die Notiz selbst (sie steht
    // vielleicht auf einer anderen Seite; dann ist eben nichts ausgewählt), sonst zeigten Knöpfe ins Leere.
    if (!an && gezeigt?.kopie) setSelectedId(gezeigt.quelle.id);
  }
  /** Absatz-Formatierung eines vorhandenen Textes ändern (wirkt live, wird automatisch gespeichert). */
  function setStyle(id: number, patch: Partial<TextStyle>) {
    aendereAnzeige((prev) => prev.map((o) => (o.id === id ? { ...o, ...patch } : o)));
  }
  function resize(id: number, delta: number) {
    aendereAnzeige((prev) =>
      prev.map((o) =>
        o.id === id ? { ...o, sizeCqh: Math.max(1, Math.min(10, o.sizeCqh + delta)) } : o,
      ),
    );
  }
  /** Größe direkt setzen (Zieh-Knopf am Auswahlrahmen). Verlauf sichert der Aufrufer einmal am Zieh-Start. */
  function setSize(id: number, sizeCqh: number) {
    const s = Math.max(1, Math.min(10, sizeCqh));
    aendereAnzeige((prev) => prev.map((o) => (o.id === id ? { ...o, sizeCqh: s } : o)));
  }

  function startDrag(e: React.PointerEvent, o: PageTextObj) {
    e.stopPropagation();
    setSelectedId(o.id);
    drag.current = { id: o.id, sx: e.clientX, sy: e.clientY, ofx: o.fx, ofy: o.fy, moved: false };
    (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
  }
  function moveDrag(e: React.PointerEvent, id: number) {
    if (!drag.current || drag.current.id !== id) return;
    const rect = layerRef.current?.getBoundingClientRect();
    if (!rect) return;
    const dfx = (e.clientX - drag.current.sx) / rect.width;
    const dfy = (e.clientY - drag.current.sy) / rect.height;
    if (!drag.current.moved && (Math.abs(dfx) > 0.004 || Math.abs(dfy) > 0.004)) {
      drag.current.moved = true;
      pushHistory();
    }
    aendereAnzeige((prev) =>
      prev.map((o) =>
        o.id === id ? { ...o, fx: drag.current!.ofx + dfx, fy: drag.current!.ofy + dfy } : o,
      ),
    );
  }
  function endDrag() {
    const d = drag.current;
    drag.current = null;
    // Tipp (ohne Verschieben) auf einen Text → direkt in den Inline-Editor (Cursor), auch wenn
    // er vorher noch nicht ausgewählt war. startDrag hat ihn bereits selektiert.
    if (d && !d.moved) {
      const o = aktuell().find((x) => x.id === d.id);
      if (o) editText(o);
    }
  }

  /**
   * Texte direkt ändern, OHNE eigenen Verlaufsschritt – fürs Lasso (#615): Es sichert den Verlauf einmal
   * beim Auswählen und bewegt die Texte danach live. Gespeichert wird wie bei jeder Änderung.
   */
  function aendereTexte(fn: (alt: PageTextObj[]) => PageTextObj[]) {
    aendereAnzeige(fn);
  }

  function clearAll() {
    abschliessen.current?.();
    pushHistory();
    const c = strokesRef.current;
    c?.getContext('2d')?.clearRect(0, 0, c.width, c.height);
    if (c) leinwandVerworfen(c);
    // Mit dem Satz der Seite: Zeigte sie umgerechnete Striche, zieht das Lied vorher um (N7b) – sonst kämen die
    // hierher gewanderten Striche von ihrer alten Seite zurück.
    if (drawKey) stricheSchreiben(drawKey, null, satzDerSeite(), pushRef.current);
    // Mit Umleitung: nur, was auf DIESER Seite steht (Alwin, 21.12.2026) – eine hierher gewanderte Notiz geht mit,
    // eine von hier weggewanderte bleibt.
    aendereAnzeige(() => []);
    setSelectedId(null);
  }

  return {
    texts,
    /** Die gespeicherten Texte des eigenen Schlüssels (ohne Umleitung = `texts`). */
    roh: texts,
    /** Die gespeicherte Liste des eigenen Schlüssels ändern – für die Umleitung einer anderen Seite (OSN N3). */
    aendereRoh: (f: ListenAenderung) => setTexts(f),
    selectedId,
    setSelectedId,
    pending,
    canUndo,
    canRedo,
    pushHistory,
    dropHistory,
    saveStrokes,
    strichSpeicherFuer,
    setAbschliessen,
    undo,
    redo,
    placeText,
    confirmText,
    cancelText,
    editText,
    deleteText,
    setColor,
    setStyle,
    setWiederholung,
    resize,
    setSize,
    aendereTexte,
    startDrag,
    moveDrag,
    endDrag,
    clearAll,
  };
}
