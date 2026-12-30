/**
 * **Antworten aus einer CSV-Datei: die Vorschau** (Scheibe Z4, Rechenkern). Liest nichts aus ChurchTools und schreibt
 * nichts: Gelesene Datei + Spaltenzuordnung + heutiger Stand → was neu ist, was sich ändert, was gleich ist und was nicht
 * geht (mit Grund). Ablauf: `csvLesen` → `zuordnungVorschlagen` (änderbar) → `importVorschau`.
 *
 * **Der heutige Stand ist die Export-Tabelle** (`antwortTabelle` mit **allen** Spalten des Plans) – damit gelten
 * „Abwesenheit schlägt Antwort“, „Nur abwesend“ und „wer gehört zur Gruppe“ hier genauso wie beim Export. **Vorher
 * `csvSperre` fragen:** Sind Mitglieder oder Antworten nicht sichtbar, hieße „neu“ nur „nicht gesehen“.
 *
 * Eine leere Zelle heißt „keine Angabe“ und löscht nie. Gilt dort heute etwas, steht sie in `leer`, damit es niemanden überrascht.
 */
import {
  antwortWort,
  nameFinden,
  terminAusKopf,
  terminAusZellen,
  terminFinden,
  vergleichsform,
  type CsvWert,
  type ImportTermin,
  type NameTreffer,
  type TerminTreffer,
} from './csvImportWerte';
import type { CsvZeile } from './csvLesen';
import { CSV_ANTWORT, CSV_SPALTE, type AntwortTabelle } from './verfuegbarkeitCsv';

/** Welche Spalte (ab 0) was ist. `jeTermin`: `termine` = die Spalten mit je einem Termin in der Überschrift. */
export type CsvZuordnung =
  | { form: 'jeTermin'; name: number; termine: number[] }
  | {
      form: 'jeZeile';
      name: number;
      datum: number;
      uhrzeit: number | null;
      termin: number | null;
      antwort: number;
    };

const ANDERE: Record<keyof typeof CSV_SPALTE, readonly string[]> = {
  name: ['person'],
  datum: ['date'],
  uhrzeit: ['zeit', 'time'],
  termin: ['event', 'veranstaltung'],
  antwort: ['answer', 'response'],
};

/** Vorschlag aus der Überschrift; `null` = die Form ist nicht erkennbar. */
export function zuordnungVorschlagen(kopf: readonly string[]): CsvZuordnung | null {
  const formen = kopf.map(vergleichsform);
  const finde = (was: keyof typeof CSV_SPALTE): number | null => {
    const woerter = [vergleichsform(CSV_SPALTE[was]), ...ANDERE[was]];
    const i = formen.findIndex((f) => woerter.includes(f));
    return i < 0 ? null : i;
  };
  const name = finde('name') ?? 0;
  const datum = finde('datum');
  const antwort = finde('antwort');
  if (datum !== null && antwort !== null)
    return {
      form: 'jeZeile',
      name,
      datum,
      uhrzeit: finde('uhrzeit'),
      termin: finde('termin'),
      antwort,
    };
  const termine = kopf.flatMap((k, i) => (i !== name && terminAusKopf(k) ? [i] : []));
  return termine.length ? { form: 'jeTermin', name, termine } : null;
}

export type ImportGrund =
  /** Kein oder mehr als ein Mitglied passt zum Namen. */
  | 'name-unklar'
  | 'termin-nicht-gefunden'
  | 'termin-mehrdeutig'
  | 'abgesagt'
  | 'vergangen'
  | 'wort-unbekannt'
  /** Dieselbe Person und derselbe Termin stehen verschieden in der Datei. */
  | 'widerspruch'
  /** Für diesen Termin ist der heutige Stand nicht geladen. */
  | 'stand-fehlt'
  /** „Kann nicht“ wird eine Abwesenheit – dafür fehlt das Recht `manage absent`. */
  | 'kein-recht'
  /** Die Dienstgruppe fragt nur nach Abwesenheiten. */
  | 'nur-abwesend'
  /** Die Person hat „nur bestimmte Dienste“ gewählt, und keiner davon ist hier ihrer: Der Import ließe das stehen und wirkte nicht. */
  | 'andere-dienste'
  /** In ChurchTools abwesend: Ja/Vielleicht blieben wirkungslos, und der Import löscht keine Abwesenheit. */
  | 'abwesend';

export type ImportEintrag = {
  /** Zeilennummern in der Datei. */
  zeilen: number[];
  /** Wie es in der Datei steht. */
  nameText: string;
  terminText: string;
  wortText: string;
  personId: number | null;
  terminId: number | null;
} & (
  | { art: 'neu'; neu: CsvWert }
  | { art: 'aendert'; alt: CsvWert; neu: CsvWert }
  | { art: 'gleich'; wert: CsvWert }
  /** `kandidaten`: Personen-IDs (`name-unklar`) bzw. Termin-IDs (Termin) zum Aussuchen. */
  | { art: 'nicht'; grund: ImportGrund; kandidaten?: number[] }
);

/** Leer in der Datei, obwohl heute etwas gilt – das bleibt so. */
export type ImportLeer = Omit<ImportEintrag, 'art' | 'wortText'> & { wert: CsvWert };

export interface ImportVorschau {
  eintraege: ImportEintrag[];
  leer: ImportLeer[];
  /** Überschriften, die nicht gelesen werden – damit nichts still wegfällt. */
  ignorierteSpalten: string[];
}

export interface ImportAngaben {
  kopf: readonly string[];
  zeilen: readonly CsvZeile[];
  zuordnung: CsvZuordnung;
  /** **Alle** Termine des Plans, auch abgesagte und vergangene – sonst hieße es „nicht gefunden“. */
  termine: readonly ImportTermin[];
  /** Heutiger Stand und Mitglieder der Gruppe. */
  stand: AntwortTabelle;
  /** Heute in der Uhr der Gemeinde (`heuteImKalender`). */
  heute: string;
  nurAbwesend: boolean;
  /** `churchservice: manage absent`. */
  darfAbwesenheiten: boolean;
  /**
   * Von Hand ausgesucht. `namen`: **Zeilennummer** (`zeilen` eines Eintrags) → Personen-ID – nicht der Name, denn zwei
   * gleichnamige Mitglieder stehen mit demselben Text in zwei Zeilen. `termine`: `terminText` → Termin-ID; gilt nicht, wenn
   * derselbe Text über mehreren Terminspalten steht.
   */
  wahl?: { namen?: ReadonlyMap<number, number>; termine?: ReadonlyMap<string, number> };
}

interface Zelle {
  nr: number;
  nameText: string;
  terminText: string;
  wortText: string;
  treffer: () => TerminTreffer;
}

function zellenAus(o: ImportAngaben): Zelle[] {
  const z = o.zuordnung;
  return o.zeilen.flatMap((zeile): Zelle[] => {
    const feld = (i: number | null) => (i === null ? '' : (zeile.felder[i] ?? ''));
    const basis = { nr: zeile.nr, nameText: feld(z.name) };
    return z.form === 'jeTermin'
      ? z.termine.map((i) => ({
          ...basis,
          terminText: o.kopf[i] ?? '',
          wortText: feld(i),
          treffer: () => terminFinden(terminAusKopf(o.kopf[i] ?? ''), o.termine),
        }))
      : [
          {
            ...basis,
            terminText: [feld(z.datum), feld(z.uhrzeit), feld(z.termin)]
              .filter((t) => t.trim() !== '')
              .join(' '),
            wortText: feld(z.antwort),
            treffer: () =>
              terminFinden(
                terminAusZellen(feld(z.datum), feld(z.uhrzeit), feld(z.termin)),
                o.termine,
              ),
          },
        ];
  });
}

const WERT_AUS_TEXT = new Map<string, CsvWert>(
  (Object.keys(CSV_ANTWORT) as CsvWert[]).map((w) => [CSV_ANTWORT[w], w]),
);

export function importVorschau(o: ImportAngaben): ImportVorschau {
  const personen = new Map(o.stand.personen.map((p) => [p.personId, p]));
  const termine = new Map(o.termine.map((t) => [t.id, t]));
  const spalteImStand = new Map(o.stand.termine.map((t, i) => [t.id, i]));

  // Erst zuordnen, dann nach Person und Termin bündeln: „Test, Anna“ und „anna test“ sind dieselbe Person.
  const buendel = new Map<
    string,
    {
      zellen: Zelle[];
      personId: number | null;
      terminId: number | null;
      offen: ImportEintrag | null;
    }
  >();
  // Je Name nur einmal suchen – in „eine Spalte je Termin“ steht er in jeder Zelle der Zeile.
  const namen = new Map<string, NameTreffer>();
  const nameZu = (nr: number, text: string): NameTreffer => {
    const gewaehlt = personen.get(o.wahl?.namen?.get(nr) ?? -1);
    if (gewaehlt) return { art: 'da', person: gewaehlt };
    let treffer = namen.get(text);
    if (!treffer) namen.set(text, (treffer = nameFinden(text, o.stand.personen)));
    return treffer;
  };
  const koepfe =
    o.zuordnung.form === 'jeTermin' ? o.zuordnung.termine.map((i) => o.kopf[i] ?? '') : [];
  const doppelt = new Set(koepfe.filter((k, i) => koepfe.indexOf(k) !== i));
  const terminZu = (c: Zelle): TerminTreffer => {
    const gewaehlt = doppelt.has(c.terminText)
      ? undefined
      : termine.get(o.wahl?.termine?.get(c.terminText) ?? -1);
    return gewaehlt ? { art: 'da', termin: gewaehlt } : c.treffer();
  };
  const zellen = zellenAus(o);
  const istLeer = (c: Zelle) => c.wortText.trim() === '';
  zellen.forEach((c, nummer) => {
    if (istLeer(c)) return;
    const name = nameZu(c.nr, c.nameText);
    const termin = terminZu(c);
    const personId = name.art === 'da' ? name.person.personId : null;
    const terminId = termin.art === 'da' ? termin.termin.id : null;
    const kopf = {
      zeilen: [c.nr],
      nameText: c.nameText,
      terminText: c.terminText,
      wortText: c.wortText,
      personId,
      terminId,
    };
    const offen: ImportEintrag | null =
      name.art === 'unklar'
        ? { ...kopf, art: 'nicht', grund: 'name-unklar', kandidaten: name.kandidaten }
        : termin.art !== 'da'
          ? { ...kopf, art: 'nicht', grund: `termin-${termin.art}`, kandidaten: termin.kandidaten }
          : null;
    const schluessel = offen ? `offen:${nummer}` : `${personId}|${terminId}`;
    const da = buendel.get(schluessel);
    if (da) da.zellen.push(c);
    else buendel.set(schluessel, { zellen: [c], personId, terminId, offen });
  });

  const eintraege = [...buendel.values()].map(
    ({ zellen, personId, terminId, offen }): ImportEintrag => {
      if (offen) return offen;
      const [erste] = zellen;
      const basis = {
        zeilen: [...new Set(zellen.map((c) => c.nr))],
        nameText: erste.nameText,
        terminText: erste.terminText,
        wortText: [...new Set(zellen.map((c) => c.wortText))].join(' / '),
        personId,
        terminId,
      };
      const nicht = (grund: ImportGrund): ImportEintrag => ({ ...basis, art: 'nicht', grund });
      // `offen === null` heißt: Person und Termin sind gefunden.
      const termin = termine.get(terminId!)!;
      if (termin.abgesagt) return nicht('abgesagt');
      if (termin.tag < o.heute) return nicht('vergangen');
      const werte = new Set(
        zellen.map((c) => antwortWort(c.wortText) ?? vergleichsform(c.wortText)),
      );
      if (werte.size > 1) return nicht('widerspruch');
      const wert = antwortWort(erste.wortText);
      if (wert === null) return nicht('wort-unbekannt');
      const spalte = spalteImStand.get(termin.id);
      if (spalte === undefined) return nicht('stand-fehlt');
      const person = personen.get(personId!)!;
      if (person.andereDienste?.has(termin.id)) return nicht('andere-dienste');
      const alt = WERT_AUS_TEXT.get(person.werte[spalte]) ?? null;
      // „Gleich“ vor allen Rechten: Was schon so dasteht, braucht keines.
      if (alt === wert) return { ...basis, art: 'gleich', wert };
      if (wert === 'nein') {
        if (!o.darfAbwesenheiten) return nicht('kein-recht');
      } else {
        if (o.nurAbwesend) return nicht('nur-abwesend');
        if (alt === 'nein') return nicht('abwesend');
      }
      return alt === null
        ? { ...basis, art: 'neu', neu: wert }
        : { ...basis, art: 'aendert', alt, neu: wert };
    },
  );

  const leer = new Map<string, ImportLeer>();
  for (const c of zellen.filter(istLeer)) {
    const name = nameZu(c.nr, c.nameText);
    if (name.art !== 'da') continue;
    const termin = terminZu(c);
    if (termin.art !== 'da') continue;
    const { id, abgesagt, tag } = termin.termin;
    const { personId } = name.person;
    const schluessel = `${personId}|${id}`;
    const wert = WERT_AUS_TEXT.get(
      personen.get(personId)?.werte[spalteImStand.get(id) ?? -1] ?? '',
    );
    // Steht in einer anderen Zeile der Datei eine Antwort dafür, gilt die.
    if (!wert || abgesagt || tag < o.heute || buendel.has(schluessel)) continue;
    leer.set(schluessel, {
      zeilen: [c.nr],
      nameText: c.nameText,
      terminText: c.terminText,
      personId,
      terminId: id,
      wert,
    });
  }

  const z = o.zuordnung;
  const gelesen = new Set(
    z.form === 'jeTermin'
      ? [z.name, ...z.termine]
      : [z.name, z.datum, z.uhrzeit, z.termin, z.antwort],
  );
  return {
    eintraege,
    leer: [...leer.values()],
    ignorierteSpalten: o.kopf.filter((k, i) => !gelesen.has(i) && k.trim()),
  };
}
