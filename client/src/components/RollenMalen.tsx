import { useEffect, useMemo, useRef, useState, type MutableRefObject } from 'react';
import { createPortal } from 'react-dom';
import type { DrawTool } from '../types/index';
import { usePageDraw, type TextUmleitung } from '../hooks/usePageDraw';
import { usePointerStrokes } from '../hooks/usePointerStrokes';
import { useTextEingabe } from '../hooks/useTextEingabe';
import { useLatestRef } from '../hooks/useLatestRef';
import { pushField } from '../services/annotations';
import { textSchluessel } from '../utils/annotationKeys';
import { texteAendern } from '../utils/texteSchreiben';
import { aenderungenRolle, rollenAnzeige } from '../utils/rollenNotizen';
import {
  beiJedem,
  wiederholungFuer,
  type AngezeigterText,
  type Seitenlage,
} from '../utils/teilNotizen';
import { streifen, type Anmerkungsquelle } from '@ui/lied/rollenAbbildung';
import { bloecke, lassoAblegbar } from '@ui/lied/strichLuft';
import { PAGE_W } from '@ui/lied/blattMasse';
import {
  bildLaden,
  entwurfStriche,
  lueckenStricheHolen,
  stricheZurueck,
} from '../utils/rolleSpeichern';
import { ConfirmDialog } from '@ui/fenster/ConfirmDialog';
import { PageDrawToolbar } from './PageDrawToolbar';
import type { NotizenKnopf } from './DrawToolbar';
import { PageTextLayer } from './PageTextLayer';
import { LassoEbene, type Dazugeholt } from './LassoEbene';
import type { Punkt, Rahmen } from '../utils/lasso';
import styles from './ScrollDeck.module.scss';
import { maltStriche } from '../utils/malwerkzeug';

/** So lange nach dem letzten Strich wird auf die A4-Seiten geschrieben – nicht bei jedem Strich. */
const SPEICHERN_NACH_MS = 700;

interface RollenMalenProps {
  /** Was die Seite zeigt: bei der Rolle die A4-Seiten samt Abbildung, sonst die Seite selbst. */
  quelle: Anmerkungsquelle;
  /** Größe der Seiten-Leinwand in Bildpunkten. */
  breitePx: number;
  hoehePx: number;
  /** Höhe der Seite in mm (die Rolle ist so breit wie A4). */
  hoeheMm: number;
  /** Wird beim Tippen über die Tastatur angehoben. */
  rootRef: MutableRefObject<HTMLDivElement | null>;
  /** Hierhin kommen Werkzeugleiste und Rückfrage – sie dürfen nicht mitscrollen. */
  leisteZiel: HTMLElement | null;
  drawTool: DrawTool;
  setDrawTool: (t: DrawTool) => void;
  drawColor: string;
  setDrawColor: (c: string) => void;
  drawColors: string[];
  /** Nachdem auf die A4-Seiten geschrieben wurde – die Anzeige liest dann neu. */
  onGespeichert: () => void;
  /**
   * Notizen am Teil (OSN N4b): die eigenen Texte je A4-Seite in A4-Lage, wie die Seite sie verteilt hat – EINE Liste
   * für Anzeige und Malen. Nur bei der Rolle.
   */
  jeSeite?: readonly (readonly AngezeigterText[])[];
  /** Satz und Stempel des Lieds – `null` ohne Stempel (dann ohne Anker, wie früher). */
  basis?: Seitenlage | null;
  /**
   * Die Striche einer A4-Seite im jetzigen Satz (OSN N7c) – Entwurf, Zurückschreiben und Lasso lesen darüber, damit
   * nie ein Bild aus dem alten Satz mit Strichen aus dem neuen gemischt wird. Ohne: das Gespeicherte.
   */
  lies?: (key: string) => string | null;
  /** Wird gerade umgerechnet? Dann wartet das gesammelte Speichern (OSN N7c) – es schriebe sonst Halbes. */
  warten?: () => boolean;
  /**
   * Malen ist beendet, die Ebene steht nur noch, bis gespeichert ist: keine Eingaben, alles Offene sofort speichern,
   * dann `onBeendet` (auch nach einem Fehler – dann gilt, was gespeichert ist).
   */
  beenden?: boolean;
  onBeendet?: () => void;
  /** „Notizen von …“ in der Mal-Leiste. */
  notizen?: NotizenKnopf;
  /** Name eines Teils (Original-Index) – für „Bei jedem Chorus zeigen“. */
  teilName?: (teil: number) => string | null;
}

const KEINE: readonly (readonly AngezeigterText[])[] = [];

/**
 * **Malen auf der Rolle** (#608, Alwin 17.10.2026: „Direkt, scrollen mit 2 Fingern"). Liegt über der
 * Seite in der Bildmitte, solange der Stift an ist. Alles Werkzeug wie beim Blättern – derselbe Kern
 * (`usePageDraw`, `usePointerStrokes`, `useTextEingabe`, `PageTextLayer`, `PageDrawToolbar`), keine Kopie.
 *
 * Bei der Rolle werden Striche in einem Entwurf gemalt (Rollen-Koordinaten, nur die Kerne der A4-Seiten); jede
 * Änderung schreibt `rolleSpeichern` zurück auf die A4-Seiten. Texte gehen wie beim Blättern über die Umleitung
 * (`usePageDraw`, OSN N4b): Die Werkzeuge arbeiten auf der Anzeige (`rollenAnzeige`), jede Änderung rechnet
 * `aenderungenRolle` zurück an die Herkunftsseite. Bei einer gewöhnlichen Seite (hochgeladenes PDF) wird direkt auf
 * ihre eigene Ebene gemalt – genau wie beim Blättern.
 */
export function RollenMalen({
  quelle,
  breitePx,
  hoehePx,
  hoeheMm,
  rootRef,
  leisteZiel,
  drawTool,
  setDrawTool,
  drawColor,
  setDrawColor,
  drawColors,
  onGespeichert,
  jeSeite = KEINE,
  basis = null,
  lies,
  warten,
  beenden = false,
  onBeendet,
  teilName,
  notizen,
}: RollenMalenProps) {
  const annoRef = useRef<HTMLCanvasElement | null>(null);
  const layerRef = useRef<HTMLDivElement | null>(null);
  const [toolSizes, setToolSizes] = useState({ pen: 3, marker: 18, eraser: 26 });
  const [loeschenFragen, setLoeschenFragen] = useState(false);
  const abbildung = quelle.abbildung;
  const liste = useMemo(() => (abbildung ? streifen(abbildung) : null), [abbildung]);
  const eigeneSig = quelle.seiten.map((s) => s.own ?? '').join('\u0001');
  const eigene = useMemo(() => eigeneSig.split('\u0001').map((k) => k || null), [eigeneSig]);

  // Der Entwurf der Rolle: eigener, nur lokaler Schlüssel (Doppelpunkt-Namensraum → kein Konto-Abgleich) – seit
  // OSN N4b nur noch für die Striche; Texte gehen über die Umleitung. Seine Textliste bleibt leer, und `speichern`
  // schreibt Texte nie zurück (am 22.10.2026 löschte ein leer gelesener Entwurf die eigenen Texte der Kerne).
  const entwurf = useMemo(
    () => (liste ? `worship:rolle-entwurf:${eigeneSig}:${Date.now()}` : null),
    [liste, eigeneSig],
  );
  useEffect(() => {
    if (!entwurf) return;
    return () => {
      try {
        localStorage.removeItem(entwurf);
        localStorage.removeItem(textSchluessel(entwurf));
      } catch {
        /* Speicher gesperrt – dann gab es auch nichts zu räumen */
      }
    };
  }, [entwurf]);

  // Zurückschreiben: Texte sofort (billig), Striche gesammelt (ein Bild je A4-Seite kostet Zeit).
  const offeneStriche = useRef<{ wert: string | null } | null>(null);
  const timer = useRef<number | null>(null);
  const live = useLatestRef({
    eigene,
    liste,
    breitePx,
    hoehePx,
    hoeheMm,
    onGespeichert,
    basis,
    lies,
    warten,
    jetzt: () => stricheJetzt(),
  });
  function stricheJetzt() {
    if (timer.current) window.clearTimeout(timer.current);
    timer.current = null;
    const offen = offeneStriche.current;
    offeneStriche.current = null;
    const l = live.current;
    if (!offen || !l.liste) return;
    const fertig = stricheZurueck(
      offen.wert,
      l.breitePx,
      l.hoehePx,
      l.eigene,
      l.liste,
      l.basis,
      l.lies,
    ).then(l.onGespeichert);
    // Alles, was läuft, in einer Kette – „beenden“ wartet auf das letzte.
    laufend.current = laufend.current.then(() => fertig).catch(() => undefined);
  }
  const laufend = useRef<Promise<void>>(Promise.resolve());
  const onBeendetRef = useLatestRef(onBeendet);
  useEffect(() => {
    if (!beenden) return;
    let weg = false;
    // Ein Frame Zeit: Das Lasso legt eine schwebende Auswahl beim Verschwinden ab (speichern) – danach erst sammeln.
    const f = requestAnimationFrame(() => {
      if (timer.current || offeneStriche.current) live.current.jetzt();
      void laufend.current.then(() => {
        if (!weg) onBeendetRef.current?.();
      });
    });
    return () => {
      weg = true;
      cancelAnimationFrame(f);
    };
  }, [beenden, live, onBeendetRef]);
  // Beim Verlassen (Stift aus, andere Rolle, App in den Hintergrund) nichts liegen lassen. Aufgerufen wird
  // die NEUESTE Fassung – sie kennt die aktuellen Schlüssel; deshalb über `live`, nicht über den Abschluss.
  useEffect(() => {
    const weg = () => {
      if (document.visibilityState === 'hidden') live.current.jetzt();
    };
    const l = live;
    document.addEventListener('visibilitychange', weg);
    return () => {
      document.removeEventListener('visibilitychange', weg);
      l.current.jetzt();
    };
  }, [live]);

  function speichern(_key: string, feld: 'strokes' | 'texts' | 'strichLage', wert: unknown) {
    const l = live.current;
    if (!l.liste) return;
    // Texte schreibt bei der Rolle nur die Umleitung – der Entwurf hat keine. Die Lage der Striche schreibt
    // `stricheZurueck` je A4-Seite (OSN N7); der Entwurf selbst hat keine.
    if (feld !== 'strokes') return;
    offeneStriche.current = { wert: (wert as string | null) ?? null };
    if (timer.current) window.clearTimeout(timer.current);
    timer.current = window.setTimeout(stricheGesammelt, SPEICHERN_NACH_MS);
  }
  /** Das gesammelte Speichern – solange umgerechnet wird, kurz später noch einmal. */
  function stricheGesammelt() {
    if (live.current.warten?.()) {
      timer.current = window.setTimeout(stricheGesammelt, 100);
      return;
    }
    stricheJetzt();
  }

  // Notizen am Teil (OSN N4b): was auf der Rolle steht – alle eigenen Texte aller A4-Seiten in Rollen-Lage.
  const anzeige = useMemo(
    () => (liste ? rollenAnzeige(jeSeite, liste, hoeheMm) : null),
    [jeSeite, liste, hoeheMm],
  );
  const umleitung = useRef<TextUmleitung | null>(null);
  umleitung.current =
    anzeige && liste
      ? {
          anzeige,
          ziel: basis,
          eigenerKey: eigene[0] ?? '',
          schreiben: (key, f) => {
            if (texteAendern(key, f)) live.current.onGespeichert();
          },
          rechnen: (alt, neu) =>
            aenderungenRolle(alt, neu, liste, hoeheMm, basis, (i) => eigene[i] ?? ''),
        }
      : null;

  // Bei einer gewöhnlichen Seite direkt auf ihre Ebene, sonst in den Entwurf (nur Striche).
  const schluessel = entwurf ?? quelle.seiten[0]?.own ?? null;
  const roh = usePageDraw(
    schluessel,
    annoRef,
    layerRef,
    0,
    entwurf ? speichern : pushField,
    umleitung,
  );
  const draw = anzeige ? { ...roh, texts: anzeige } : roh;

  // Kettenglied (OSN N3b) auch auf der Rolle: gefragt wird in A4-Lage auf der A4-Seite des Textes.
  const gewaehlt = anzeige?.find((o) => o.id === draw.selectedId);
  const wdh =
    basis && gewaehlt
      ? wiederholungFuer(
          { ...gewaehlt, fx: gewaehlt.a4.fx, fy: gewaehlt.a4.fy },
          { ...basis, seite: gewaehlt.a4.seite },
        )
      : null;
  const wiederholung = wdh ? { an: wdh.an, text: beiJedem(teilName?.(wdh.teil)) } : null;

  // Die Leinwand füllen: Entwurf aus den Kernen der A4-Seiten bzw. die eigenen Striche der Seite.
  useEffect(() => {
    const c = annoRef.current;
    if (!c) return;
    c.width = breitePx;
    c.height = hoehePx;
    if (liste) void entwurfStriche(c, eigene, liste, live.current.lies);
    else
      void bildLaden(schluessel ? localStorage.getItem(schluessel) : null).then((bild) => {
        if (bild) c.getContext('2d')?.drawImage(bild, 0, 0, c.width, c.height);
      });
  }, [breitePx, hoehePx, liste, eigene, schluessel, live]);

  const { strokeDown, strokeMove, strokeUp } = usePointerStrokes({
    annoRefs: [annoRef],
    draws: [draw],
    drawMode: true,
    drawTool,
    drawColor,
    toolSizes,
    perView: 1,
    activeSlot: 0,
    pageIndex: 0,
    onActivePage: () => {},
  });

  // Lasso (#615): Striche, die beim Blättern in einer Lücke stehen, liegen auf der Rolle über dem nächsten Teil – aber
  // nicht im Entwurf. Das Lasso holt sie vor dem Ausschneiden dazu („ans Lückenende, dann zurechtrücken"). Texte in
  // Lücken stehen seit OSN N4b ohnehin in der Anzeige.
  async function lueckenHolen(form: Punkt[]): Promise<Dazugeholt> {
    const c = annoRef.current;
    if (!c || !liste) return { texte: [], striche: false };
    const striche = await lueckenStricheHolen(c, form, eigene, liste, basis, lies);
    if (striche) onGespeichert();
    return { texte: [], striche };
  }

  const liedBloecke = useMemo(() => (liste ? bloecke(liste, hoeheMm) : null), [liste, hoeheMm]);
  /** Dieselbe Regel wie beim Speichern: in der Luft zwischen zwei Teilen ja, neben dem 2-Spalten-Streifen nein (#615). */
  function ablegbar(z: Rahmen): boolean {
    if (!liedBloecke) return true;
    const r = { x: z.x * PAGE_W, y: z.y * hoeheMm, w: z.w * PAGE_W, h: z.h * hoeheMm };
    return lassoAblegbar(liedBloecke, r, hoeheMm);
  }

  const text = useTextEingabe({
    rootRef,
    draws: [draw],
    layerRefs: [layerRef],
    drawMode: true,
    drawTool,
    drawColor,
    perView: 1,
    activeSlot: 0,
    pageIndex: 0,
    onActivePage: () => {},
  });

  return (
    <div className={styles.malen} data-testid="rollen-malen" data-beenden={beenden || undefined}>
      <canvas
        ref={annoRef}
        className={styles.malLeinwand}
        style={{ pointerEvents: maltStriche(drawTool) ? 'all' : 'none' }}
        onPointerDown={(e) => strokeDown(e, 0)}
        onPointerMove={strokeMove}
        onPointerUp={strokeUp}
        onPointerCancel={strokeUp}
      />
      <PageTextLayer
        draw={draw}
        layerRef={layerRef}
        editRef={(n) => {
          text.editRefs.current[0] = n;
        }}
        aspect={`${breitePx} / ${hoehePx}`}
        overlayTexts={[]}
        showOwn
        drawMode
        drawTool={drawTool}
        interactive
        drawColor={drawColor}
        textSize={text.textSize}
        textStyle={text.textStyle}
        onLayerDown={(e) => text.layerDown(e, 0)}
        onCommit={() => text.commitInlineText(0)}
        onFocusEditor={() => text.focusEditor(0)}
        onResizeDown={(e, id, size) => text.handleResizeDown(e, 0, id, size)}
        onResizeMove={text.handleResizeMove}
        onResizeUp={text.handleResizeUp}
      >
        {drawTool === 'lasso' && (
          <LassoEbene
            leinwandRef={annoRef}
            draw={draw}
            vorAuswahl={liste ? lueckenHolen : undefined}
            ablegbar={ablegbar}
          />
        )}
      </PageTextLayer>
      {leisteZiel &&
        createPortal(
          <>
            <PageDrawToolbar
              activeDraw={draw}
              draws={[draw]}
              drawColors={drawColors}
              drawColor={drawColor}
              setDrawColor={setDrawColor}
              drawTool={drawTool}
              setDrawTool={setDrawTool}
              toolSizes={toolSizes}
              setToolSizes={setToolSizes}
              textSize={text.textSize}
              setTextSize={text.setTextSize}
              textStyle={text.textStyle}
              setTextStyle={text.setTextStyle}
              onClear={() => setLoeschenFragen(true)}
              wiederholung={wiederholung}
              notizen={
                notizen && {
                  ...notizen,
                  onOeffnen: (knopf) => {
                    text.commitInlineText(0);
                    notizen.onOeffnen(knopf);
                  },
                }
              }
            />
            {loeschenFragen && (
              <ConfirmDialog
                title="Markierungen löschen?"
                message="Alle Zeichnungen und Texte dieses Lieds werden entfernt. Zeichnungen, die beim Blättern in einer Lücke am Seitenende stehen, bleiben."
                confirmLabel="Löschen"
                onConfirm={() => {
                  draw.clearAll();
                  setLoeschenFragen(false);
                }}
                onCancel={() => setLoeschenFragen(false)}
              />
            )}
          </>,
          leisteZiel,
        )}
    </div>
  );
}
