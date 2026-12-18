/**
 * **„Nicht zu oft hintereinander“ – die Zählung** (Scheibe Z1-2, Alwin 16.12.2026, Entwurf `z1-zauberstab-regeln.html`
 * Abschnitte 2, 3, 5, 5b). Das Format der Regel (`FolgeRegel`) steht in `zauberRegeln.ts`, gerechnet wird im Zauberstab
 * (`zauberstab.ts`), gezeigt in „Personen“, Matrix, „Wer kann?“ und im Zauberstab-Fenster – **alle über diese Datei**.
 *
 * **Diensttage:** Gezählt wird nicht über Kalenderwochen, sondern über die Tage, an denen die **Dienstgruppe überhaupt
 * Dienste hat**: ein nicht abgesagter Termin mit mindestens einem Platz eines Dienstes der Gruppe. Mehrere Termine am selben
 * Tag sind **ein** Diensttag. Tage ohne Termin der Gruppe unterbrechen nichts; ein Diensttag, an dem die Person nicht
 * eingeteilt ist, unterbricht die Folge.
 *
 * **Die Einsätze** sind dieselben wie beim Ziel (`zielEinsaetzeAus`): zugesagt, angefragt und gültige Entwürfe – keine alten
 * Entwürfe, keine abgesagten Termine. Hier wird nichts nachgebaut.
 *
 * **Vollständig:** Eine Folge lässt sich nur sagen, wenn die Nachbartage bekannt sind. Gerechnet wird über ganze **Quartale**
 * (`zielBlock(tag, 3)`): erst das Quartal des Tages, dann je Richtung eines weiter, bis `max` Diensttage bekannt sind –
 * **höchstens zwei Quartale weit** (dahinter gibt es dann eben nicht mehr). Ein Quartal, das nicht ankam, beendet dort die
 * bekannte Strecke: ein dahinter geladenes zählt nicht als Anschluss (`folgeSicht`). Nicht vollständig = keine Wirkung
 * (niemand ausgeschlossen, keine Zahl gezeigt), nie ein Fehler, der etwas zerstört.
 *
 * **„»3+“:** Reicht die Folge bis an den Rand der bekannten Strecke und liegen dahinter noch nicht zwei Quartale
 * geladen, ist sie womöglich länger – dann steht ein Plus statt einer falschen Zahl (`FolgeStelle.davorPlus`).
 */
import { nimmtEintraegeAn, type Plan } from './plan';
import { zielBlock, type ZielBlock, type ZielEinsatz } from './zauberRegeln';

/** So viele Quartale weit wird je Richtung höchstens geladen. */
export const FOLGE_QUARTALE = 2;

/**
 * Die Diensttage der Dienstgruppe in einem Plan, aufsteigend, jeder Tag einmal – ein nicht abgesagter Termin mit mindestens
 * einem Platz eines Dienstes der Gruppe (ein freier Platz zählt, ein „nicht vorgesehener“ Dienst nicht).
 */
export function diensttageAus(plan: Plan, dienstgruppeId: number): string[] {
  const tage = new Set<string>();
  plan.spalten.forEach((s, i) => {
    if (!nimmtEintraegeAn(s)) return;
    const hat = plan.gruppen.some((g) =>
      g.zeilen.some(
        (zl) => zl.dienst.dienstgruppeId === dienstgruppeId && (zl.zellen[i]?.length ?? 0) > 0,
      ),
    );
    if (hat) tage.add(s.tag);
  });
  return [...tage].sort();
}

/** Die Tage, an denen die Person eingeteilt ist (aus den Einsätzen der Gruppe – `zielEinsaetzeAus`). */
export function einsatzTageVon(einsaetze: readonly ZielEinsatz[], personId: number): Set<string> {
  const tage = new Set<string>();
  for (const e of einsaetze) if (e.personId === personId) tage.add(e.tag);
  return tage;
}

/** Die Folge lädt feste Kalenderquartale – unabhängig vom Zeitraum der Ziel-Regel (auch bei Startmonat September). */
export const QUARTAL = { monate: 3 } as const;

/** Das Quartal `n` Quartale nach (oder bei negativem `n` vor) dem Quartal, das mit `von` (erster Tag) beginnt. */
export function quartalNach(von: string, n: number): ZielBlock {
  const gesamt = Number(von.slice(0, 4)) * 12 + (Number(von.slice(5, 7)) - 1) + 3 * n;
  const jahr = Math.floor(gesamt / 12);
  const monat = gesamt - jahr * 12 + 1;
  return zielBlock(
    `${String(jahr).padStart(4, '0')}-${String(monat).padStart(2, '0')}-01`,
    QUARTAL,
  );
}

/** Wie es um ein Quartal steht: geladen (mit den Diensttagen der Gruppe darin), unterwegs, gescheitert oder noch nie gefragt. */
export type FolgeQuartal =
  | { art: 'da'; tage: readonly string[] }
  | { art: 'laedt' }
  | { art: 'fehler' }
  | { art: 'neu' };

export interface FolgeSicht {
  /** Sind die Nachbartage nach beiden Seiten bekannt (`max` Diensttage oder zwei Quartale weit)? Nein = keine Wirkung. */
  vollstaendig: boolean;
  /** `da` = vollständig; `fehler`, wenn ein nötiges Quartal nicht ankam („Nochmal“); sonst `laedt`. */
  lage: 'da' | 'laedt' | 'fehler';
  /**
   * Die Quartale, die gebraucht werden und noch nicht da sind: nie gefragt **oder unterwegs** – der Aufrufer lädt sie bzw.
   * wartet auf sie und fragt neu. Ohne die laufenden bliebe ein zweiter Tag im selben Quartal für immer bei „lädt“.
   */
  laden: ZielBlock[];
  /** Die Diensttage im zusammenhängend bekannten Stück, aufsteigend. */
  diensttage: string[];
  /** Zwei Quartale weit geladen – dahinter gibt es nichts mehr (dann ist eine bis zum Rand reichende Folge vollständig). */
  davorEnde: boolean;
  danachEnde: boolean;
}

/**
 * **Was für `tag` bekannt ist** und was noch geladen werden muss. Das erste Quartal ist das des Tages; je Richtung kommt
 * eines dazu, solange weniger als `max` Diensttage bekannt sind, höchstens `FOLGE_QUARTALE`. Ein Quartal, das fehlt,
 * hält die Richtung an – spätere Quartale zählen nicht (sonst hätte die Folge eine Lücke).
 */
export function folgeSicht(
  tag: string,
  max: number,
  quartal: (block: ZielBlock) => FolgeQuartal,
): FolgeSicht {
  const q0 = zielBlock(tag, QUARTAL);
  const a = quartal(q0);
  if (a.art !== 'da') {
    return {
      vollstaendig: false,
      lage: a.art === 'fehler' ? 'fehler' : 'laedt',
      laden: a.art === 'fehler' ? [] : [q0],
      diensttage: [],
      davorEnde: false,
      danachEnde: false,
    };
  }
  const tage = new Set(a.tage);
  const laden: ZielBlock[] = [];
  let fehler = false;
  const seite = (r: 1 | -1): { ok: boolean; ende: boolean } => {
    let n = 0;
    for (;;) {
      let bekannt = 0;
      for (const t of tage) if (r < 0 ? t < tag : t > tag) bekannt++;
      if (bekannt >= max) return { ok: true, ende: false };
      if (n === FOLGE_QUARTALE) return { ok: true, ende: true };
      n++;
      const b = quartalNach(q0.von, r * n);
      const q = quartal(b);
      if (q.art === 'da') {
        for (const t of q.tage) tage.add(t);
        continue;
      }
      if (q.art === 'fehler') fehler = true;
      else laden.push(b);
      return { ok: false, ende: false };
    }
  };
  const davor = seite(-1);
  const danach = seite(1);
  const vollstaendig = davor.ok && danach.ok;
  return {
    vollstaendig,
    lage: vollstaendig ? 'da' : fehler ? 'fehler' : 'laedt',
    laden,
    diensttage: [...tage].sort(),
    davorEnde: davor.ende,
    danachEnde: danach.ende,
  };
}

export interface FolgeStelle {
  /** Wie viele Diensttage **direkt vor** `tag` die Person eingeteilt ist (ohne Unterbrechung). */
  davor: number;
  /** Dasselbe **direkt danach**. */
  danach: number;
  /** Die Folge davor reicht bis an den Rand des Bekannten – womöglich länger („»3+“). */
  davorPlus: boolean;
  danachPlus: boolean;
}

/**
 * **Die Folge um `tag` herum:** wie viele Diensttage davor und danach die Person ohne Lücke eingeteilt ist. `tag` selbst
 * zählt hier nicht mit (`davor + 1 + danach` ist die Länge, wenn sie dort dran ist).
 */
export function folgeUm(
  einsatzTage: ReadonlySet<string>,
  sicht: Pick<FolgeSicht, 'diensttage' | 'davorEnde' | 'danachEnde'>,
  tag: string,
): FolgeStelle {
  const vor = sicht.diensttage.filter((t) => t < tag).reverse();
  const nach = sicht.diensttage.filter((t) => t > tag);
  const lauf = (liste: string[]): number => {
    let n = 0;
    while (n < liste.length && einsatzTage.has(liste[n])) n++;
    return n;
  };
  const davor = lauf(vor);
  const danach = lauf(nach);
  return {
    davor,
    danach,
    davorPlus: davor === vor.length && !sicht.davorEnde,
    danachPlus: danach === nach.length && !sicht.danachEnde,
  };
}

/** Wie lang die Folge wäre, wenn die Person an dem Tag dran ist. */
export const folgeLaenge = (s: Pick<FolgeStelle, 'davor' | 'danach'>): number =>
  s.davor + 1 + s.danach;
