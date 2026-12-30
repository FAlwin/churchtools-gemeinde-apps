/**
 * **„Höchstens … Anmeldungen“** (G3, Plan `plan-g3-begrenzung.md`) – eine Veranstaltung nach Anmeldungen begrenzen statt
 * nach Personen. ChurchTools zählt nur Personen und sperrt nur nach Personen (`maxMembers`); zählen kann darum nur die
 * Erweiterung. Ist es voll, stellt sie die Personen-Grenze in ChurchTools auf eine **Sperrzahl** (`sollGrenze`); den Rest
 * macht ChurchTools: Neue kommen auf die Warteliste oder werden abgewiesen, auch im alten Formular.
 *
 * `maxMembers` ist bei dieser Begrenzung also **nie** die Grenze des Teams. Die steht in den Einstellungen
 * (`begrenzung`); wer sie braucht (Kopie, Vorlage, Anzeige), fragt `eigeneGrenze` bzw. `grenzLage`. Hier steht nur die
 * Rechnung – geschrieben wird in `anmeldungen/src/begrenzungNachziehen.ts`.
 */
import type { OeffentlicheEinstellungen } from './formular';
import { mehrerePersonen } from './teilnehmende';

/** Steht in den Einstellungen; fehlt sie, begrenzt wie bisher ChurchTools nach Personen. */
export interface Begrenzung {
  /** Höchstens so viele Anmeldungen. */
  anmeldungen: number;
  /** Zusätzlich höchstens so viele Personen – `null`: keine. */
  personen: number | null;
}

type MitBegrenzung = Pick<OeffentlicheEinstellungen, 'begrenzung' | 'wer'>;

/** Was gezählt wird (`listenZahlen`) – immer ohne Leitung. */
export interface GrenzZahlen {
  /** Anmeldungen mit mindestens einer Person mit Platz. */
  anmeldungen: number;
  /** Personen mit Platz. */
  belegt: number;
  /** Personen auf der Warteliste. */
  wartend: number;
}

/**
 * **Was Gäste vorher sehen** – keine Zahl (die freien Plätze in ChurchTools sagen nichts über freie Anmeldungen), ist es
 * voll, aber „ausgebucht“: „weniger als 1 frei“ trifft genau dann zu. Mit „nie“ fehlte auch das Wort „ausgebucht“.
 */
export const GAESTE_OHNE_ZAHL: OeffentlicheEinstellungen['plaetze'] = {
  zeigen: 'knapp',
  knappUnter: 1,
};

/**
 * **Die Sperrzahl** – so viele Personen lässt ChurchTools zu, wenn zu sein soll. Klein genug, dass die Absage einer
 * einzelnen Person nichts öffnet: Bei 20 Anmeldungen mit 62 Personen steht sie auf 20, nicht auf 62. Nie mehr als die
 * Grenze (überbucht: 22 Einzelne, einer sagt ab → bleibt zu) und nie mehr als die Anmeldungen (19 Einzelne, jemand
 * wartet → zu). Mindestens 1, weil ChurchTools 0 als „unbegrenzt“ lesen könnte (nicht gemessen).
 *
 * Hält ChurchTools eine Grenze unter der Belegung nicht, ist das hier die eine Stelle: dann `return z.belegt`.
 */
export function sperrzahl(z: Omit<GrenzZahlen, 'wartend'> & { grenze: number }): number {
  return Math.max(1, Math.min(z.grenze, z.anmeldungen));
}

const kleinere = (a: number | null, b: number | null) =>
  a === null ? b : b === null ? a : Math.min(a, b);

/**
 * **Die Personen-Grenze, solange offen ist** – die zusätzliche des Teams. Meldet sich jeder nur selbst an, sind
 * Anmeldungen und Personen dasselbe: Dann gilt die Grenze von Anfang an in ChurchTools, ganz ohne Lücke.
 */
function offeneGrenze(b: Begrenzung, wer: OeffentlicheEinstellungen['wer']): number | null {
  return mehrerePersonen(wer) ? b.personen : kleinere(b.anmeldungen, b.personen);
}

/**
 * **Die Personen-Grenze ohne Sperre** – für alles, was eine Veranstaltung weitergibt (Kopie, Vorlage): nie die Sperrzahl.
 * `maxMembers`: was in ChurchTools steht; ohne Begrenzung nach Anmeldungen ist das die Grenze des Teams.
 */
export function eigeneGrenze(e: MitBegrenzung, maxMembers: number | null): number | null {
  return e.begrenzung ? offeneGrenze(e.begrenzung, e.wer) : maxMembers;
}

/**
 * **Was in ChurchTools als Personen-Grenze stehen soll** – `undefined`: ohne Begrenzung nach Anmeldungen, dann ist hier
 * nichts zu tun. Zu ist es, wenn die Zahl der Anmeldungen erreicht ist **oder jemand wartet**: Sagt eine Familie ab, soll
 * die Warteliste drankommen, nicht der Nächste im Formular.
 */
export function sollGrenze(e: MitBegrenzung, z: GrenzZahlen): number | null | undefined {
  const b = e.begrenzung;
  if (!b) return undefined;
  if (z.anmeldungen >= b.anmeldungen || z.wartend > 0)
    return kleinere(sperrzahl({ ...z, grenze: b.anmeldungen }), b.personen);
  return offeneGrenze(b, e.wer);
}

/** Wie voll eine Veranstaltung nach der Grenze des Teams ist. */
export interface GrenzLage extends GrenzZahlen {
  nach: 'personen' | 'anmeldungen';
  /** Die Grenze, nach der gezählt wird – `null`: keine. */
  grenze: number | null;
  /** Nur nach Anmeldungen: die zusätzliche Grenze für Personen. */
  personen: number | null;
  voll: boolean;
  /** So viele passen noch (Personen bzw. Anmeldungen), nie unter 0 – `null`: unbegrenzt. */
  frei: number | null;
  /** So viele Anmeldungen zu viel. Nach Personen immer 0: Dort lässt ChurchTools nie zu viele herein. */
  zuViel: number;
  /**
   * **Platz frei, aber jemand wartet** – ChurchTools lässt dann niemanden von selbst nachrücken, Neue kommen hinten an
   * (gemessen 17.10.2026, #619). Die eine Stelle für Kachel, Liste, Nachprüfung und Startseite.
   */
  wartenTrotzPlatz: boolean;
}

/** **Wie voll ist es?** – die EINE Regel für „voll“, „frei“ und „zu viel“ in allen Anzeigen. */
export function grenzLage(
  e: MitBegrenzung | undefined,
  z: GrenzZahlen,
  maxMembers: number | null,
): GrenzLage {
  const b = e?.begrenzung;
  const nach = b ? 'anmeldungen' : 'personen';
  const grenze = b ? b.anmeldungen : maxMembers;
  const personen = b ? b.personen : null;
  const rest = grenze === null ? null : grenze - (b ? z.anmeldungen : z.belegt);
  const voll = (rest !== null && rest <= 0) || (personen !== null && z.belegt >= personen);
  return {
    ...z,
    nach,
    grenze,
    personen,
    voll,
    frei: voll ? 0 : rest,
    zuViel: b && rest !== null ? Math.max(0, -rest) : 0,
    wartenTrotzPlatz: z.wartend > 0 && !voll,
  };
}

/** Welche Grenze eine weitere Person überschreitet. */
export type Ueber = 'anmeldungen' | 'personen';

/**
 * **Passt noch jemand hinein?** – fürs Nachrücken und Anmelden von Hand. `neueAnmeldung`: Die Person bringt eine neue
 * Anmeldung mit; kommt sie zu einer, die schon einen Platz hat, bleibt die Zahl der Anmeldungen gleich. `null`: passt.
 */
export function ueberGrenze(l: GrenzLage, neueAnmeldung: boolean): Ueber | null {
  if (l.nach === 'personen') return l.grenze !== null && l.belegt >= l.grenze ? 'personen' : null;
  if (neueAnmeldung && l.grenze !== null && l.anmeldungen >= l.grenze) return 'anmeldungen';
  return l.personen !== null && l.belegt >= l.personen ? 'personen' : null;
}

// ── Worte ───────────────────────────────────────────────────────────────────────────────────────

const anmeldungenText = (n: number) => `${n} ${n === 1 ? 'Anmeldung' : 'Anmeldungen'}`;

/** „3 Plätze frei“ bzw. „Platz für 3 Anmeldungen“ – `null` ohne Grenze. */
export function freiText(l: Pick<GrenzLage, 'nach' | 'frei'>): string | null {
  if (l.frei === null) return null;
  return l.nach === 'anmeldungen'
    ? `Platz für ${anmeldungenText(l.frei)}`
    : `${l.frei} ${l.frei === 1 ? 'Platz' : 'Plätze'} frei`;
}

/** „22 von 20 Anmeldungen, 2 zu viel“ – der Satz, wenn vor der Sperre zu viele ankamen. */
export function zuVielText(l: Pick<GrenzLage, 'anmeldungen' | 'grenze' | 'zuViel'>): string {
  return `${l.anmeldungen} von ${l.grenze} Anmeldungen, ${l.zuViel} zu viel`;
}

/** Was dabei herauskommt, wenn trotzdem noch jemand einen Platz bekommt: „21 von 20 Anmeldungen“. */
export function danachText(l: GrenzLage, ueber: Ueber): string {
  return ueber === 'anmeldungen'
    ? `${l.anmeldungen + 1} von ${l.grenze} Anmeldungen`
    : `${l.belegt + 1} von ${l.nach === 'personen' ? l.grenze : l.personen} Personen`;
}

/** Die eingestellte Grenze in Worten: „höchstens 20 Anmeldungen, zusätzlich höchstens 60 Personen“. */
export function begrenzungText(b: Begrenzung): string {
  return `höchstens ${anmeldungenText(b.anmeldungen)}${
    b.personen === null
      ? ''
      : `, zusätzlich höchstens ${b.personen} ${b.personen === 1 ? 'Person' : 'Personen'}`
  }`;
}
