import { useLayoutEffect, useRef, useState } from 'react';
import { flushSync } from 'react-dom';
import type { Feld, Formular } from '@shared/anmeldung/formular';
import { bereichVon, type Bereich, type Ziel } from '@shared/anmeldung/baukasten';
import { kastenStelle } from '@shared/anmeldung/teilnehmende';
import type { NeuerBaustein } from './BaukastenLeiste';

/**
 * Was gezogen wird: ein neuer Baustein aus der Leiste, ein Feld im Formular – oder der Kasten („Weitere Personen“,
 * „Kinder anmelden“), neu aus der Leiste oder schon im Formular. Der Kasten ist kein Feld.
 */
export type Gezogen =
  | { art: 'neu'; b: NeuerBaustein }
  | { art: 'feld'; id: string }
  | { art: 'kasten'; kasten: 'weitere' | 'kinder' };
export type { Ziel };

/**
 * Die Kennung des Kastens als Platz und als „gezogenes Feld“ (blass). Kein Feld hat sie – sie kann mit keiner Kennung
 * aus dem Formular zusammenfallen (`neueFeldKennung` vergibt `f1`, `f2` …).
 */
export const KASTEN_ID = '__kasten';

/** Wo ein Feld beim Start des Ziehens stand – relativ zur Bühne (scrollt mit). */
export interface Platz {
  id: string;
  bereich: Bereich;
  oben: number;
  unten: number;
}

/**
 * **Wo wäre die Lücke bei Höhe `y`, und darf dort etwas hin?** (A2-2) Die Stelle rechnet aus den Plätzen vom Start:
 * vor dem ersten Feld, dessen Mitte darunter liegt; zwischen zwei Bereichen entscheidet, welchem der Mauszeiger näher
 * ist; unter dem letzten Feld ist es „wirklich ganz unten“ (`vorId: null`). Zwischen den oberen Fragen der Anmeldung und
 * den Personen ist es das Ende der oberen Fragen – `vorId: kasten` (die Stelle des Kastens, `kastenStelle`; A2-3a: Seit
 * Fragen auch unter dem Kasten stehen, hieße `null` dort „ganz unten, unter dem Kasten“). Ob dort etwas hin darf, sagt `pruefen`
 * (`ziehSperre` im Baukasten, dieselbe Regel wie beim Ablegen): Gibt es einen Grund, öffnet sich keine
 * Lücke, und der Grund wird gezeigt („Nicht hier: …“). Reine Funktion – ohne Platz weder Stelle noch Grund.
 */
export function zielAus(
  plaetze: readonly Platz[],
  y: number,
  pruefen: (z: Ziel) => string | null,
  kasten: string | null = null,
): { ziel: Ziel | null; grund: string | null } {
  const roh = stelleBei(plaetze, y, kasten);
  if (!roh) return { ziel: null, grund: null };
  const grund = pruefen(roh);
  return grund ? { ziel: null, grund } : { ziel: roh, grund: null };
}

function stelleBei(liste: readonly Platz[], y: number, kasten: string | null): Ziel | null {
  for (let i = 0; i < liste.length; i++) {
    const p = liste[i];
    if (y >= (p.oben + p.unten) / 2) continue;
    // Zwischen zwei Bereichen entscheidet, welchem der Mauszeiger näher ist. Über den Personen endet die Anmeldung am
    // Kasten, nicht ganz unten.
    const davor = liste[i - 1];
    if (davor && davor.bereich !== p.bereich && y < (davor.unten + p.oben) / 2)
      return { bereich: davor.bereich, vorId: davor.bereich === 'anmeldung' ? kasten : null };
    // Über dem Kasten selbst: das Ende der oberen Fragen (die Stelle des Kastens), nie „vor dem Kasten“ als Feld.
    return { bereich: p.bereich, vorId: p.id === KASTEN_ID ? kasten : p.id };
  }
  const letzte = liste.at(-1);
  return letzte ? { bereich: letzte.bereich, vorId: null } : null;
}

/** Abstand zum Rand, ab dem beim Ziehen mitgescrollt wird, und das Tempo ganz am Rand (Pixel je Bild). */
const RAND_SCROLL = 80;
const TEMPO_SCROLL = 18;
/** Wie lange die Felder zu ihrem neuen Platz gleiten, wenn die Lücke wandert. */
const GLEITEN_MS = 160;

/** Das nächste Element darüber, das scrollt (in ChurchTools ist das nicht das Fenster, sondern der Rahmen). */
function scrollEltern(el: HTMLElement | null): HTMLElement {
  for (let x = el?.parentElement; x; x = x.parentElement) {
    const o = getComputedStyle(x).overflowY;
    if ((o === 'auto' || o === 'scroll') && x.scrollHeight > x.clientHeight) return x;
  }
  return (document.scrollingElement as HTMLElement | null) ?? document.documentElement;
}

/**
 * **Ziehen und Ablegen im Baukasten** (#845, Scheibe 4b-1: aus der Komponente herausgezogen, unverändert): Bausteine
 * aus der Leiste und Felder im Formular lassen sich greifen; wo der Mauszeiger ist, öffnet sich eine Lücke (`ziel`),
 * die Felder gleiten dorthin, am Rand scrollt es mit. Abgelegt wird über `einfuegen` bzw. `verschieben` des
 * Baukastens. `buehneRef` gehört an die Bühne, `ueberBuehne` an `onDragEnter`/`onDragOver`, `loslassen` an `onDrop`.
 */
export function useZiehen({
  formularRef,
  frei,
  einfuegen,
  verschieben,
  kastenAblegen,
  pruefen,
}: {
  /** Der Stand von jetzt – das Ziehen endet später als das Zeichnen, in dem es begann. */
  formularRef: { readonly current: Formular };
  /** Frei sortiert (G2): eine durchgehende Liste – keine Grenze zwischen den Bereichen. */
  frei: boolean;
  einfuegen: (b: NeuerBaustein, wohin: { bereich: Bereich; vorId: string | null }) => void;
  verschieben: (feldId: string, bereich: Bereich, vorId: string | null) => void;
  /** Der Kasten wird vor das Anmeldungsfeld `vorId` gelegt (`null` = hinter alle) – neu aus der Leiste oder verschoben. */
  kastenAblegen: (kasten: 'weitere' | 'kinder', vorId: string | null) => void;
  /** Darf der Baustein dorthin? `null` = ja, sonst der Grund (`ziehSperre`, mit den beantworteten Fragen). */
  pruefen: (was: Feld | 'kasten', ziel: Ziel) => string | null;
}) {
  /** Das Feld, das gerade gezogen wird – es wird blass, damit man sieht, was man bewegt. */
  const [ziehtFeld, setZiehtFeld] = useState<string | null>(null);
  const [ziel, setZiel] = useState<Ziel | null>(null);
  /** Warum an der Stelle unter dem Mauszeiger keine Lücke ist („Nicht hier: …“); sonst `null`. */
  const [grund, setGrund] = useState<string | null>(null);
  const gezogen = useRef<Gezogen | null>(null);

  // ── Ziehen und Ablegen: Wo der Mauszeiger ist, öffnet sich eine Lücke (wie bei Campflow) ──
  //
  // Die Stelle wird an den Plätzen ausgerechnet, die die Felder beim START des Ziehens hatten – nicht an den
  // Feldern, wie sie gerade stehen. Sonst verschiebt die Lücke die Felder, die neue Rechnung sieht eine andere
  // Stelle, die Lücke springt dorthin … (Alwin, 13.10.2026: „Lücke springt“). So macht es auch SortableJS.
  const plaetze = useRef<Platz[]>([]);
  const buehneRef = useRef<HTMLDivElement>(null);

  /** `mitLagen: false` – nur die Plätze neu, die Lagen fürs Gleiten bleiben (beim Ausblenden des Felds). */
  function plaetzeMerken(mitLagen = true) {
    const b = buehneRef.current;
    if (!b) return;
    const oben = b.getBoundingClientRect().top;
    if (mitLagen)
      lagen.current = new Map(
        [...b.querySelectorAll<HTMLElement>('[data-feld]')].map((el) => [
          el.dataset.feld!,
          el.getBoundingClientRect().top - oben,
        ]),
      );
    const g = gezogen.current;
    const weg = g?.art === 'feld' ? g.id : null;
    // Der Kasten selbst ist nur dann ein Platz, wenn ein Feld gezogen wird – und nur, wo er keine eigenen Felder trägt
    // („Weitere Personen“: nur eine Vorschau; bei „Kinder“ liegen die echten Felder im Kasten). Wird der Kasten
    // gezogen, zählen nur die Fragen der Anmeldung: Er steht zwischen ihnen, nicht zwischen den Personen.
    plaetze.current = [
      ...b.querySelectorAll<HTMLElement>('[data-feld][data-bereich], [data-kasten-platz]'),
    ]
      .filter((el) => el.dataset.feld !== weg)
      .map((el) => {
        const r = el.getBoundingClientRect();
        return {
          id: el.dataset.feld ?? KASTEN_ID,
          bereich: (frei && g?.art !== 'kasten'
            ? 'anmeldung'
            : (el.dataset.bereich ?? 'anmeldung')) as Bereich,
          oben: r.top - oben,
          unten: r.bottom - oben,
        };
      })
      .filter((p) =>
        g?.art === 'kasten' ? p.bereich === 'anmeldung' && p.id !== KASTEN_ID : true,
      );
  }

  /** Die Stelle für eine Höhe `y` (relativ zur Bühne) – und ob der gezogene Baustein dorthin darf. */
  function zielBei(y: number) {
    const g = gezogen.current;
    const was =
      g?.art === 'kasten'
        ? ('kasten' as const)
        : g?.art === 'neu'
          ? g.b.feld
          : g
            ? [...formularRef.current.anmeldung, ...formularRef.current.person].find(
                (f) => f.id === g.id,
              )
            : undefined;
    return zielAus(
      plaetze.current,
      y,
      (z) => (was ? pruefen(was, z) : null),
      kastenStelle(formularRef.current),
    );
  }

  function ablegen(z: Ziel | null) {
    const g = gezogen.current;
    gezogen.current = null;
    setZiehtFeld(null);
    setZiel(null);
    setGrund(null);
    if (!g || !z) return;
    // „Ganz unten“ heißt beim Ziehen wirklich ganz unten (`vorId: null`) – auch unter den Bemerkungen. Ohne Angabe
    // (Antippen) kommt es an die Standardstelle davor (`standardStelle`).
    if (g.art === 'kasten') kastenAblegen(g.kasten, z.vorId);
    else if (g.art === 'neu') einfuegen(g.b, z);
    else verschieben(g.id, z.bereich, z.vorId);
  }

  // ── Gleiten statt Springen (Alwin: „manchmal ruckelt es noch kräftig“) ──
  // Wandert die Lücke, gleiten die Felder von ihrem alten zu ihrem neuen Platz (FLIP über die Web Animations
  // API), statt schlagartig zu springen. Die Rechnung oben benutzt weiter die Plätze vom Start.
  const lagen = useRef(new Map<string, number>());
  useLayoutEffect(() => {
    const b = buehneRef.current;
    if (!b || !gezogen.current) return;
    const oben = b.getBoundingClientRect().top;
    const neu = new Map<string, number>();
    for (const el of b.querySelectorAll<HTMLElement>('[data-feld]')) {
      const id = el.dataset.feld!;
      const jetzt = el.getBoundingClientRect().top - oben;
      neu.set(id, jetzt);
      const vorher = lagen.current.get(id);
      if (vorher !== undefined && Math.abs(vorher - jetzt) > 1)
        el.animate?.([{ transform: `translateY(${vorher - jetzt}px)` }, { transform: 'none' }], {
          duration: GLEITEN_MS,
          easing: 'ease-out',
        });
    }
    lagen.current = neu;
  }, [ziel]);

  // Gleichmäßig mitscrollen, solange der Mauszeiger am Rand ist – je näher am Rand, desto schneller. Vorher
  // gab es je Mausereignis einen festen Schritt, das ruckelte.
  const scrollen = useRef<{ el: HTMLElement; tempo: number; laeuft: boolean }>({
    el: document.documentElement,
    tempo: 0,
    laeuft: false,
  });
  function scrollSchritt() {
    const s = scrollen.current;
    if (!gezogen.current || s.tempo === 0) {
      s.laeuft = false;
      return;
    }
    // `?.`: Nicht jede Umgebung kennt `scrollBy` an Elementen (jsdom) – dann eben ohne Mitscrollen.
    s.el.scrollBy?.(0, s.tempo);
    requestAnimationFrame(scrollSchritt);
  }

  function ueberBuehne(ev: React.DragEvent<HTMLDivElement>) {
    if (!gezogen.current) return;
    ev.preventDefault();
    // Am Rand mitscrollen – in ChurchTools scrollt der Rahmen, nicht das Fenster.
    const sc = scrollEltern(ev.currentTarget);
    const r =
      sc === document.scrollingElement
        ? { top: 0, bottom: window.innerHeight }
        : sc.getBoundingClientRect();
    const vonOben = ev.clientY - r.top;
    const vonUnten = r.bottom - ev.clientY;
    const tempo =
      vonOben < RAND_SCROLL
        ? -Math.ceil(((RAND_SCROLL - vonOben) / RAND_SCROLL) * TEMPO_SCROLL)
        : vonUnten < RAND_SCROLL
          ? Math.ceil(((RAND_SCROLL - vonUnten) / RAND_SCROLL) * TEMPO_SCROLL)
          : 0;
    const s = scrollen.current;
    s.el = sc;
    s.tempo = tempo;
    if (tempo !== 0 && !s.laeuft) {
      s.laeuft = true;
      s.el.scrollBy?.(0, tempo);
      if (typeof requestAnimationFrame === 'function') requestAnimationFrame(scrollSchritt);
    }
    const t = zielBei(ev.clientY - ev.currentTarget.getBoundingClientRect().top);
    if (t.ziel) zielSetzen(t.ziel);
    else {
      // Nicht hier: keine Lücke, nur der Grund (ohne Platz bleibt alles, wie es ist).
      setZiel(null);
      setGrund(t.grund);
    }
  }

  function zielSetzen(z: Ziel) {
    setGrund(null);
    setZiel((alt) => (alt && alt.bereich === z.bereich && alt.vorId === z.vorId ? alt : z));
  }

  const ziehenBeginnen = (g: Gezogen) => {
    gezogen.current = g;
    plaetzeMerken();
    if (g.art === 'kasten') {
      // Der Kasten im Formular wird blass, die Lücke steht erst an seinem Platz (`kastenStelle`). Aus der Leiste (neu)
      // beginnt sie, wo der Mauszeiger ist.
      window.setTimeout(() => {
        if (gezogen.current !== g) return;
        flushSync(() => setZiehtFeld(KASTEN_ID));
        plaetzeMerken(false);
        zielSetzen({ bereich: 'anmeldung', vorId: kastenStelle(formularRef.current) });
      }, 0);
      return;
    }
    if (g.art !== 'feld') return;
    // Das gezogene Feld verschwindet, an seiner Stelle steht nur die Lücke (Alwin, 14.10.2026: „muss nicht mehr
    // in grau angezeigt werden“). Erst NACH dem Start: Wird es noch während `dragstart` ausgeblendet, bricht
    // Chrome das Ziehen sofort ab (13.10.2026, mit echter Maus nachgestellt). Danach die Plätze ohne das Feld.
    window.setTimeout(() => {
      if (gezogen.current !== g) return;
      flushSync(() => setZiehtFeld(g.id));
      plaetzeMerken(false);
      const bereich = bereichVon(formularRef.current, g.id);
      if (bereich) zielSetzen({ bereich, vorId: g.id });
    }, 0);
  };
  const ziehenEnde = () => {
    scrollen.current.tempo = 0;
    gezogen.current = null;
    setZiehtFeld(null);
    setZiel(null);
    setGrund(null);
  };

  /** Loslassen auf der Bühne: wo die Lücke zu sehen ist; ohne Lücke (kein `dragover` vorher) aus dem Ereignis. */
  const loslassen = (ev: React.DragEvent<HTMLDivElement>) => {
    if (!gezogen.current) return;
    ev.preventDefault();
    ablegen(ziel ?? zielBei(ev.clientY - ev.currentTarget.getBoundingClientRect().top).ziel);
  };

  return { ziehtFeld, ziel, grund, buehneRef, ueberBuehne, loslassen, ziehenBeginnen, ziehenEnde };
}
