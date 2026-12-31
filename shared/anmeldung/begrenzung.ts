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

/**
 * Was gezählt wird (`listenZahlen`) – immer ohne Leitung. „Mit Platz“ heißt: so, wie ChurchTools zählt. Hält eine Anfrage
 * ihren Platz frei (H3), zählen Angefragte mit, sonst nicht.
 */
export interface GrenzZahlen {
  /** Anmeldungen mit mindestens einer Person mit Platz. */
  anmeldungen: number;
  /** Personen mit Platz. */
  belegt: number;
  /** Personen auf der Warteliste. */
  wartend: number;
  /** Davon: aus einer Anmeldung, in der schon jemand einen Platz hat (halb nachgerückte Familie). */
  nachzuegler?: number;
  /** Personen, die erst angefragt haben (H3) – in `belegt` enthalten, wenn `haelt`. */
  angefragt?: number;
  haelt?: boolean;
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
   * (gemessen 17.10.2026, #619). Auch bei voller Zahl der Anmeldungen, solange aus einer Anmeldung mit Platz noch jemand
   * wartet: Diese Personen passen hinein (`nachzuegler`). Die eine Stelle für Kachel, Liste, Nachprüfung und Startseite.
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
  const l: GrenzLage = {
    ...z,
    nach,
    grenze,
    personen,
    voll,
    frei: voll ? 0 : rest,
    zuViel: b && rest !== null ? Math.max(0, -rest) : 0,
    wartenTrotzPlatz: z.wartend > 0 && !voll,
  };
  if (voll && z.nachzuegler) l.wartenTrotzPlatz = !noetigeAnhebung(l, NACHZUEGLER);
  return l;
}

/** Jemand aus einer Anmeldung, die schon einen Platz hat. */
export const NACHZUEGLER: Dazu = { personen: 1, anmeldungen: 0 };

/** Die Lage nach der Grenze des Teams – ohne sie (ältere Aufrufer, Tests) nach Personen aus den Plätzen. */
export const lageNach = (l: {
  belegt: number;
  max: number | null;
  wartend: number;
  grenze?: GrenzLage;
}): GrenzLage =>
  l.grenze ?? grenzLage(undefined, { belegt: l.belegt, wartend: l.wartend, anmeldungen: 0 }, l.max);

/** Wer einen Platz bekommen soll: so viele Personen, und wie viele Anmeldungen dadurch neu mitzählen. */
export interface Dazu {
  personen: number;
  /** 0, wenn aus der Anmeldung schon jemand einen Platz hat – sonst 1. */
  anmeldungen: number;
}

/** Eine Grenze anheben: von … auf …. */
export interface Schritt {
  von: number;
  auf: number;
}

/** **Was angehoben werden muss, damit alle hineinpassen** – nur, was wirklich nicht reicht. */
export interface Anhebung {
  anmeldungen?: Schritt;
  personen?: Schritt;
}

/**
 * **Passen sie noch hinein – oder welche Grenze muss dafür zuerst steigen?** (Alwin, 30.12.2026: „Erst wenn die Grenze
 * angehoben wurde, können weitere zugelassen werden.“) Die EINE Regel für Nachrücken, Von Hand, Person dazu und
 * Zurückholen, nach Personen wie nach Anmeldungen. `null`: Es ist Platz für alle.
 */
export function noetigeAnhebung(l: GrenzLage, dazu: Dazu): Anhebung | null {
  const steigt = (von: number | null, auf: number) =>
    von !== null && auf > von ? { von, auf } : undefined;
  const anmeldungen =
    l.nach === 'anmeldungen' && dazu.anmeldungen > 0
      ? steigt(l.grenze, l.anmeldungen + dazu.anmeldungen)
      : undefined;
  const personen = steigt(l.nach === 'personen' ? l.grenze : l.personen, l.belegt + dazu.personen);
  if (!anmeldungen && !personen) return null;
  return { ...(anmeldungen ? { anmeldungen } : {}), ...(personen ? { personen } : {}) };
}

/** Deckt das Ja zu `erlaubt` auch `noetig`? Nur von derselben Grenze aus und nicht höher. */
export function anhebungErlaubt(noetig: Anhebung, erlaubt: Anhebung | null): boolean {
  return (['anmeldungen', 'personen'] as const).every((k) => {
    const n = noetig[k];
    const e = erlaubt?.[k];
    return !n || (!!e && e.von === n.von && n.auf <= e.auf);
  });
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

/**
 * Warum jemand nachrücken kann: „3 Plätze frei“ – oder, bei voller Zahl der Anmeldungen, der Rest einer Familie, von der
 * schon jemand einen Platz hat. `null` ohne Grenze.
 */
export const nachrueckText = (l: Pick<GrenzLage, 'nach' | 'frei'>): string | null =>
  l.frei === 0 ? 'Rest einer Anmeldung wartet' : freiText(l);

/** „22 von 20 Anmeldungen, 2 zu viel“ – der Satz, wenn vor der Sperre zu viele ankamen. */
export function zuVielText(l: Pick<GrenzLage, 'anmeldungen' | 'grenze' | 'zuViel'>): string {
  return `${l.anmeldungen} von ${l.grenze} Anmeldungen, ${l.zuViel} zu viel`;
}

/** Warum gefragt wird: „Kein Platz frei (20 von 20 belegt).“ bzw. „Es ist voll (20 von 20 Anmeldungen).“ */
export function vollText(
  l: GrenzLage,
  a: Anhebung,
  /** Beim Bestätigen (H3) zählen nur Bestätigte. */
  gezaehlt: 'belegt' | 'bestätigt' = 'belegt',
): string {
  if (a.anmeldungen) return `Es ist voll (${l.anmeldungen} von ${l.grenze} Anmeldungen).`;
  const max = l.nach === 'personen' ? l.grenze : l.personen;
  const rest = (max ?? 0) - l.belegt;
  const wort = l.nach === 'personen' ? gezaehlt : 'Personen';
  return rest <= 0
    ? `Kein Platz frei (${l.belegt} von ${max} ${wort}).`
    : `Nur noch ${rest} ${rest === 1 ? 'Platz' : 'Plätze'} frei (${l.belegt} von ${max} ${wort}).`;
}

/** Die Frage: „Grenze von 20 auf 21 Anmeldungen anheben?“ – auch beide Grenzen auf einmal. */
export function anhebungFrage(l: Pick<GrenzLage, 'nach'>, a: Anhebung): string {
  const teile = [
    ...(a.anmeldungen ? [`von ${a.anmeldungen.von} auf ${a.anmeldungen.auf} Anmeldungen`] : []),
    ...(a.personen
      ? [
          `von ${a.personen.von} auf ${a.personen.auf} ${l.nach === 'personen' ? 'Plätze' : 'Personen'}`,
        ]
      : []),
  ];
  return `Grenze ${teile.join(' und ')} anheben?`;
}

/** Die eingestellte Grenze in Worten: „höchstens 20 Anmeldungen, zusätzlich höchstens 60 Personen“. */
export function begrenzungText(b: Begrenzung): string {
  return `höchstens ${anmeldungenText(b.anmeldungen)}${
    b.personen === null
      ? ''
      : `, zusätzlich höchstens ${b.personen} ${b.personen === 1 ? 'Person' : 'Personen'}`
  }`;
}
