/**
 * **Gruppeneinteilung: Stand, offene Änderungen, Rückgängig, Zusammenführen** (H4). Reine Funktionen, sie verändern nie
 * die Eingabe; alles ist reines JSON (liegt später in `sessionStorage`). Geschrieben wird in `einteilungSpeichern.ts`.
 *
 * Grundregel: Zwei Leute teilen gleichzeitig ein. Deshalb merkt sich `basis`, was man GESEHEN hat, und
 * `zusammenfuehren` ist der EINE Drei-Wege-Vergleich dagegen.
 */
import { pruefsumme } from '../ct/teile';

/** Für wen eine Gruppe gedacht ist. `ma` = nur Mitarbeiter (z. B. Küche). */
export type FuerWen = 'alle' | 'w' | 'm' | 'ma';
export interface EinteilungsGruppe {
  /** Nummer der Antwort in ChurchTools; eine noch nicht gespeicherte heißt `neu-<n>`. */
  key: string;
  name: string;
  farbe: number;
  fuer: FuerWen;
}
export interface EinteilungsRegeln {
  wer: 'tn' | 'ma' | 'beide';
  gross: 'stehen' | 'alle' | 'teilen';
}
export interface PersonenWahl {
  /** Frage, deren Antworten Mitarbeiter bedeuten. null = nur die Leitung. */
  mitarbeiter: { feld: number; antworten: string[] } | null;
  wunschFelder: number[];
  /** Was beim Antippen zu sehen ist: 'alter' | 'geschlecht' | 'wuensche' | `feld:<Nr.>`. */
  angaben: string[];
}
export interface EinteilungsStand {
  /** Reihenfolge zählt. */
  gruppen: EinteilungsGruppe[];
  /** Person → key; wer fehlt, hat keine Gruppe. */
  zu: Record<number, string>;
  /** Sortiert. */
  leiter: number[];
  /** Blöcke „gehören zusammen“: je Block sortiert, >= 2, jede Person höchstens in einem. */
  zusammen: number[][];
  /** Entscheidungen über unklare Wünsche: Schlüssel aus `wunschSchluessel` → Person, 0 = ignorieren. */
  wuensche: Record<string, number>;
  regeln: EinteilungsRegeln;
  personen: PersonenWahl;
}
export interface Arbeit {
  basis: EinteilungsStand;
  jetzt: EinteilungsStand;
  verlauf: EinteilungsStand[];
}
export interface PersonenStoss {
  personId: number;
  gesehen: string | null;
  ihre: string | null;
  meine: string | null;
}
export interface BlockStoss {
  personen: number[];
  ihre: number[][];
  meine: number[][];
}
export interface Zusammengefuehrt {
  stand: EinteilungsStand;
  personenStoesse: PersonenStoss[];
  blockStoesse: BlockStoss[];
}

/** Gleicher Inhalt – die Reihenfolge der Schlüssel zählt nicht. */
export function gleich(a: unknown, b: unknown): boolean {
  const text = (x: unknown) =>
    JSON.stringify(x, (_, w: unknown) =>
      w && typeof w === 'object' && !Array.isArray(w)
        ? Object.fromEntries(Object.entries(w).sort(([p], [q]) => (p < q ? -1 : 1)))
        : w,
    );
  return text(a) === text(b);
}

const vereint = <T>(...listen: T[][]) => [...new Set(listen.flat())];
const schluessel = (...saetze: object[]) => vereint(...saetze.map((s) => Object.keys(s)));
const personenAus = (...saetze: object[]) => schluessel(...saetze).map(Number);
const nachNummer = (a: number, b: number) => a - b;
const beruehrt = (block: number[], personen: ReadonlySet<number>) =>
  block.some((p) => personen.has(p));
/** Blöcke, die nur in einer der beiden Listen stehen: [weggefallen, neu]. */
const blockAenderungen = (alt: number[][], neu: number[][]) => [
  alt.filter((x) => !neu.some((y) => gleich(x, y))),
  neu.filter((x) => !alt.some((y) => gleich(x, y))),
];

export function blockVon(stand: EinteilungsStand, person: number): number[] | null {
  return stand.zusammen.find((b) => b.includes(person)) ?? null;
}

/** Überschneidende zusammenlegen, Doppelte und Einzelne weg; sortiert. */
export function bloeckeOrdnen(roh: number[][]): number[][] {
  let bloecke: number[][] = [];
  for (const block of roh) {
    const neu = new Set(block);
    const rest = bloecke.filter((b) => !beruehrt(b, neu));
    bloecke = [...rest, vereint(block, ...bloecke.filter((b) => beruehrt(b, neu)))];
  }
  return bloecke
    .filter((b) => b.length >= 2)
    .map((b) => [...b].sort(nachNummer))
    .sort((a, b) => a[0] - b[0]);
}

export function arbeitBeginnen(basis: EinteilungsStand): Arbeit {
  return { basis, jetzt: basis, verlauf: [] };
}

export function aendern(a: Arbeit, neu: EinteilungsStand): Arbeit {
  if (gleich(a.jetzt, neu)) return a;
  return { basis: a.basis, jetzt: neu, verlauf: [...a.verlauf, a.jetzt] };
}

export function rueckgaengig(a: Arbeit): Arbeit {
  const vorher = a.verlauf.at(-1);
  return vorher ? { basis: a.basis, jetzt: vorher, verlauf: a.verlauf.slice(0, -1) } : a;
}

export function verwerfen(a: Arbeit): Arbeit {
  return arbeitBeginnen(a.basis);
}

/** Habe ich umsortiert? Ohne Umsortieren stünde die alte Reihenfolge da, meine neuen Gruppen hinten. */
function umsortiert(basis: EinteilungsStand, meins: EinteilungsStand): boolean {
  const alt = basis.gruppen.map((g) => g.key);
  const meine = meins.gruppen.map((g) => g.key);
  const erwartet = [
    ...alt.filter((k) => meine.includes(k)),
    ...meine.filter((k) => !alt.includes(k)),
  ];
  return !gleich(meine, erwartet);
}

export interface Offene {
  personen: number[];
  gruppen: string[];
  geloescht: string[];
  reihenfolge: boolean;
  bloecke: number;
  sonst: number;
  anzahl: number;
}

export function offene(a: Arbeit): Offene {
  const { basis: b, jetzt: m } = a;
  const personen = personenAus(b.zu, m.zu)
    .filter((p) => b.zu[p] !== m.zu[p])
    .sort(nachNummer);
  const gruppen = m.gruppen
    .filter(
      (g) =>
        !gleich(
          b.gruppen.find((x) => x.key === g.key),
          g,
        ),
    )
    .map((g) => g.key);
  const geloescht = b.gruppen.map((g) => g.key).filter((k) => !m.gruppen.some((g) => g.key === k));
  const reihenfolge = umsortiert(b, m);
  const [weg, neu] = blockAenderungen(b.zusammen, m.zusammen);
  const bloecke = Math.max(weg.length, neu.length);
  const sonst =
    vereint(b.leiter, m.leiter).filter((p) => b.leiter.includes(p) !== m.leiter.includes(p))
      .length +
    schluessel(b.wuensche, m.wuensche).filter((k) => b.wuensche[k] !== m.wuensche[k]).length +
    (gleich(b.regeln, m.regeln) ? 0 : 1) +
    (gleich(b.personen, m.personen) ? 0 : 1);
  const anzahl =
    personen.length + gruppen.length + geloescht.length + (reihenfolge ? 1 : 0) + bloecke + sonst;
  return { personen, gruppen, geloescht, reihenfolge, bloecke, sonst, anzahl };
}

/** Je Wert: Habe ich ihn geändert, gilt meiner, sonst der frische. */
const drei = <T>(b: T, m: T, f: T): T => (gleich(b, m) ? f : m);

function gruppenZusammen(
  basis: EinteilungsStand,
  meins: EinteilungsStand,
  frisch: EinteilungsStand,
): EinteilungsGruppe[] {
  const nach = (s: EinteilungsStand) => new Map(s.gruppen.map((g) => [g.key, g]));
  const b = nach(basis);
  const m = nach(meins);
  const f = nach(frisch);
  const eine = (key: string): EinteilungsGruppe[] => {
    const alt = b.get(key);
    const mein = m.get(key);
    const neu = f.get(key);
    // Neu von mir heißt `neu-…`. Eine echte Nummer, die frisch fehlt, haben andere gelöscht.
    if (!neu) return mein && !alt && key.startsWith('neu-') ? [mein] : [];
    if (!mein) return [neu];
    // Echte Nummer ohne Basis: von mir angelegt, aber noch nicht nachgelesen.
    if (!alt) return [mein];
    return [
      {
        key,
        name: drei(alt.name, mein.name, neu.name),
        farbe: drei(alt.farbe, mein.farbe, neu.farbe),
        fuer: drei(alt.fuer, mein.fuer, neu.fuer),
      },
    ];
  };
  const reihe = umsortiert(basis, meins)
    ? vereint([...m.keys()], [...f.keys()])
    : vereint([...f.keys()], [...m.keys()]);
  return reihe.flatMap(eine);
}

/**
 * Blöcke: über zusammenhängende Teile meiner Änderung. Hat sich für eine Person darin der Block auch bei den anderen
 * geändert (und nicht genauso wie bei mir), bleibt ihrer, und es ist ein Stoß.
 */
function bloeckeZusammen(b: EinteilungsStand, m: EinteilungsStand, f: EinteilungsStand) {
  let ergebnis = f.zusammen;
  const stoesse: BlockStoss[] = [];
  for (const personen of bloeckeOrdnen(blockAenderungen(b.zusammen, m.zusammen).flat())) {
    const c = new Set(personen);
    const stoss = personen.some((p) => {
      const ihr = blockVon(f, p);
      return !gleich(ihr, blockVon(b, p)) && !gleich(ihr, blockVon(m, p));
    });
    const meine = m.zusammen.filter((x) => beruehrt(x, c));
    if (stoss) stoesse.push({ personen, ihre: f.zusammen.filter((x) => beruehrt(x, c)), meine });
    else ergebnis = [...ergebnis.filter((x) => !beruehrt(x, c)), ...meine];
  }
  return { zusammen: bloeckeOrdnen(ergebnis), stoesse };
}

/** Legt meine Änderungen (`basis` → `meins`) auf `frisch`. */
export function zusammenfuehren(
  basis: EinteilungsStand,
  meins: EinteilungsStand,
  frisch: EinteilungsStand,
): Zusammengefuehrt {
  const gruppen = gruppenZusammen(basis, meins, frisch);
  const gibtEs = new Set(gruppen.map((g) => g.key));
  const zu: Record<number, string> = {};
  const personenStoesse: PersonenStoss[] = [];
  for (const p of personenAus(basis.zu, meins.zu, frisch.zu).sort(nachNummer)) {
    const b = basis.zu[p] ?? null;
    const m = meins.zu[p] ?? null;
    const f = frisch.zu[p] ?? null;
    let wert = f;
    // Zeigt mein Wert auf eine Gruppe, die andere gelöscht haben, entfällt meine Änderung.
    if (m !== b && (m === null || gibtEs.has(m))) {
      if (f === b || f === m) wert = m;
      else personenStoesse.push({ personId: p, gesehen: b, ihre: f, meine: m });
    }
    if (wert !== null) zu[p] = wert;
  }

  // Von mir gelöscht, aber es steht noch jemand darin (andere haben ihn hineingesetzt): Die Gruppe bleibt.
  const belegt = new Set(Object.values(zu));
  const geloescht = new Set(
    basis.gruppen.map((g) => g.key).filter((k) => !meins.gruppen.some((g) => g.key === k)),
  );

  const leiter = vereint(basis.leiter, meins.leiter, frisch.leiter)
    .filter((p) =>
      drei(basis.leiter.includes(p), meins.leiter.includes(p), frisch.leiter.includes(p)),
    )
    .sort(nachNummer);
  const wuensche: Record<string, number> = {};
  for (const k of schluessel(basis.wuensche, meins.wuensche, frisch.wuensche)) {
    const w = drei(basis.wuensche[k], meins.wuensche[k], frisch.wuensche[k]);
    if (w !== undefined) wuensche[k] = w;
  }
  const bloecke = bloeckeZusammen(basis, meins, frisch);
  const [rb, rm, rf] = [basis.regeln, meins.regeln, frisch.regeln];
  const [pb, pm, pf] = [basis.personen, meins.personen, frisch.personen];

  return {
    stand: {
      gruppen: gruppen.filter((g) => !geloescht.has(g.key) || belegt.has(g.key)),
      zu,
      leiter,
      zusammen: bloecke.zusammen,
      wuensche,
      regeln: { wer: drei(rb.wer, rm.wer, rf.wer), gross: drei(rb.gross, rm.gross, rf.gross) },
      personen: {
        mitarbeiter: drei(pb.mitarbeiter, pm.mitarbeiter, pf.mitarbeiter),
        wunschFelder: drei(pb.wunschFelder, pm.wunschFelder, pf.wunschFelder),
        angaben: drei(pb.angaben, pm.angaben, pf.angaben),
      },
    },
    personenStoesse,
    blockStoesse: bloecke.stoesse,
  };
}

/** `stand`, aber für die Personen `c` die Blöcke aus `quelle`. Niemand steht danach in zwei Blöcken. */
export function mitBloecken(
  stand: EinteilungsStand,
  c: ReadonlySet<number>,
  quelle: number[][],
): EinteilungsStand {
  if (!c.size) return stand;
  const neu = quelle.filter((b) => beruehrt(b, c));
  const raus = new Set([...c, ...neu.flat()]);
  return {
    ...stand,
    zusammen: bloeckeOrdnen([...stand.zusammen.filter((b) => !beruehrt(b, raus)), ...neu]),
  };
}

export function mitGruppeJe(
  stand: EinteilungsStand,
  werte: [number, string | null | undefined][],
): EinteilungsStand {
  const zu = { ...stand.zu };
  for (const [p, key] of werte) {
    if (key) zu[p] = key;
    else delete zu[p];
  }
  return { ...stand, zu };
}

/**
 * Beim Neuladen im Hintergrund: Offene Änderungen bleiben. Wo ein Stoß droht, behält `basis` den GESEHENEN Wert, sonst
 * fände das Speichern den Zusammenstoß nicht mehr.
 */
export function aufFrischen(a: Arbeit, frisch: EinteilungsStand): Arbeit {
  const { stand, personenStoesse, blockStoesse } = zusammenfuehren(a.basis, a.jetzt, frisch);
  const c = new Set(blockStoesse.flatMap((s) => s.personen));
  const gestossen = personenStoesse.map((s) => s.personId);
  // Bei einem Stoß bleibt der Wert aus `quelle` stehen (für `basis` der gesehene, sonst der eigene).
  const mitEigenem = (quelle: EinteilungsStand, ergebnis: EinteilungsStand) =>
    mitBloecken(
      mitGruppeJe(
        ergebnis,
        gestossen
          // Ein alter Schritt kann auf eine Gruppe zeigen, die andere gelöscht haben – dann gilt der frische Wert.
          .filter(
            (p) =>
              quelle === a.basis ||
              !quelle.zu[p] ||
              ergebnis.gruppen.some((g) => g.key === quelle.zu[p]),
          )
          .map((p) => [p, quelle.zu[p]]),
      ),
      c,
      quelle.zusammen,
    );
  const jetzt = mitEigenem(a.jetzt, stand);
  // Jeder Schritt wird gegen die ALTE Basis übertragen.
  const schritte = a.verlauf.map((s) => mitEigenem(s, zusammenfuehren(a.basis, s, frisch).stand));
  return {
    basis: mitEigenem(a.basis, frisch),
    jetzt,
    verlauf: schritte.filter((s, i) => !gleich(s, schritte[i + 1] ?? jetzt)),
  };
}

export function ohne(stand: EinteilungsStand, fehlt: (p: number) => boolean): EinteilungsStand {
  return {
    ...stand,
    zu: Object.fromEntries(Object.entries(stand.zu).filter(([p]) => !fehlt(Number(p)))),
    leiter: stand.leiter.filter((p) => !fehlt(p)),
    zusammen: bloeckeOrdnen(stand.zusammen.map((b) => b.filter((p) => !fehlt(p)))),
    wuensche: Object.fromEntries(
      Object.entries(stand.wuensche).filter(
        ([k, ziel]) => !fehlt(Number(k.split(':')[0])) && !(ziel !== 0 && fehlt(ziel)),
      ),
    ),
  };
}

/**
 * Personen, die nicht mehr dabei sind, herausnehmen. NUR rufen, wenn alle beteiligten Veranstaltungen lesbar waren –
 * sonst löschte jemand ohne Recht an einer davon alle von dort.
 */
export function ohneFehlende(stand: EinteilungsStand, da: ReadonlySet<number>): EinteilungsStand {
  return ohne(stand, (p) => !da.has(p));
}

/**
 * Woran eine Wunsch-Entscheidung hängt. Die Marke ist absichtlich nur 12 Bit lang: Der Speicher ist für alle lesbar,
 * die die Erweiterung nutzen; daraus lässt sich kein Name zurückrechnen, ein geänderter Text fällt trotzdem praktisch
 * immer auf.
 */
export function wunschSchluessel(person: number, feld: number, text: string): string {
  const glatt = text.trim().toLowerCase().replace(/\s+/g, ' ');
  return `${person}:${feld}:${(parseInt(pruefsumme(glatt), 16) & 0xfff).toString(16)}`;
}
