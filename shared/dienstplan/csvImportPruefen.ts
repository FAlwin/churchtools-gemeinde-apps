/**
 * **Der Schritt „Prüfen“ beim CSV-Import** (Scheibe Z4): welche Fragen offen sind, warum etwas nicht geht, und was am Ende
 * geschrieben wird. Nur Rechnen, über der Vorschau (`importVorschau`); gezeigt wird es in `CsvImportPruefen.tsx`.
 */
import { tagKurz } from '../ct/datum';
import {
  importVorschau,
  type CsvZuordnung,
  type ImportAngaben,
  type ImportEintrag,
  type ImportVorschau,
} from './csvImport';
import type { ImportAuftrag } from './csvImportSchreiben';
import { terminAusKopf } from './csvImportWerte';
import type { PersonenAntworten } from './personenAntworten';
import type { PersonenDaten } from './personenDaten';
import type { PlanGruppe, PlanSpalte } from './plan';

/** Von Hand ausgesucht: eine ID – oder `weg` = „Nicht übernehmen“. */
export type Wahl = number | 'weg';
export interface ImportWahl {
  /** Je Frage (`Frage.id`). */
  namen: ReadonlyMap<string, Wahl>;
  termine: ReadonlyMap<string, Wahl>;
}
export const KEINE_WAHL: ImportWahl = { namen: new Map(), termine: new Map() };

export interface Frage {
  id: string;
  art: 'name' | 'termin';
  text: string;
  optionen: { id: number; text: string }[];
  /** Es gäbe mehrere, aber sie sehen gleich aus: `optionen` enthält sie nicht. */
  nichtZuUnterscheiden: boolean;
}

/** Zwei gleiche Einträge helfen niemandem – sie fallen beide weg, und `gleiche` sagt es. */
function eindeutige(alle: { id: number; text: string }[]) {
  const optionen = alle.filter((o) => alle.filter((x) => x.text === o.text).length === 1);
  return { optionen, nichtZuUnterscheiden: optionen.length < alle.length };
}

const alsTermin = (s: { tag: string; uhrzeit: string; name: string }): string =>
  `${tagKurz(s.tag)} ${s.uhrzeit} ${s.name}`;

/** Die Dienste einer Person in dieser Dienstgruppe – daran unterscheidet man Gleichnamige. */
function diensteJe(gruppe: PlanGruppe, daten: PersonenDaten): Map<number, string> {
  const je = new Map<number, string[]>();
  for (const { dienst } of gruppe.zeilen) {
    const ids = dienst.gruppenIds.flatMap((g) => {
      const s = daten.get(g);
      return s?.art === 'da' && s.mitglieder !== 'verborgen' ? s.mitglieder.map((m) => m.id) : [];
    });
    for (const id of new Set(ids)) je.set(id, [...(je.get(id) ?? []), dienst.name]);
  }
  return new Map([...je].map(([id, namen]) => [id, namen.join(', ')]));
}

/** Gleichnamige mit ihren Diensten: „Kim Test (Gesang)“. */
function anzeigeName(
  name: string,
  id: number,
  liste: readonly { name: string }[],
  dienste: ReadonlyMap<number, string>,
): string {
  const d = dienste.get(id);
  return d && liste.filter((p) => p.name === name).length > 1 ? `${name} (${d})` : name;
}

export interface Pruefung extends ImportVorschau {
  fragen: Frage[];
  /** Zeilennummern bzw. Termintexte, die von Hand weggelassen sind. */
  weg: { zeilen: ReadonlySet<number>; termine: ReadonlySet<string> };
}

export type PruefAngaben = Omit<ImportAngaben, 'wahl' | 'termine'> & {
  termine: readonly PlanSpalte[];
  gruppe: PlanGruppe;
  daten: PersonenDaten;
};

/**
 * Die Vorschau samt Fragen. Die Fragen kommen aus der Vorschau **ohne** die eigene Antwort darauf – sonst verschwände eine
 * Frage, sobald man sie beantwortet, und ließe sich nicht mehr ändern.
 */
export function importPruefen(o: PruefAngaben, wahl: ImportWahl): Pruefung {
  const dienste = diensteJe(o.gruppe, o.daten);
  const personen = (ids: readonly number[] | null) => {
    const liste = o.stand.personen.filter((p) => !ids || ids.includes(p.personId));
    return eindeutige(
      liste.map(({ personId, name }) => {
        return { id: personId, text: anzeigeName(name, personId, liste, dienste) };
      }),
    );
  };

  const nameFragen = namenGruppen(importVorschau(o).eintraege, o.zuordnung).map(
    ({ id, zeilen, name, kandidaten }) => {
      const mehrere = kandidaten.length > 1;
      const zeile = zeilen.length === 1 ? ` (Zeile ${zeilen[0]})` : '';
      return {
        zeilen,
        frage: {
          id,
          art: 'name' as const,
          text: !name
            ? `In Zeile ${zeilen[0]} fehlt der Name. Wer ist gemeint?`
            : mehrere
              ? `Mehrere Personen heißen „${name}“${zeile}. Wer ist gemeint?`
              : `„${name}“ gehört nicht zu dieser Dienstgruppe${zeile}. Wer ist gemeint?`,
          ...personen(mehrere ? kandidaten : null),
        },
      };
    },
  );
  const namen = new Map<number, number>();
  const wegZeilen = new Set<number>();
  for (const { zeilen, frage } of nameFragen) {
    const w = wahl.namen.get(frage.id);
    for (const nr of zeilen) {
      if (w === 'weg') wegZeilen.add(nr);
      else if (w !== undefined) namen.set(nr, w);
    }
  }

  const terminFragen = termineOffen(importVorschau({ ...o, wahl: { namen } }).eintraege, o)
    .map(
      ({ text, kandidaten }): Frage => ({
        id: text,
        art: 'termin',
        text:
          kandidaten.length > 1
            ? `Mehrere Termine passen zu „${text}“. Welcher ist es?`
            : `Den Termin „${text}“ gibt es nicht. Welcher ist es?`,
        ...eindeutige(
          o.termine
            .filter((t) => !t.abgesagt && t.tag >= o.heute)
            .filter((t) => !kandidaten.length || kandidaten.includes(t.id))
            .map((t) => ({ id: t.id, text: alsTermin(t) })),
        ),
      }),
    )
    // Am genannten Tag gibt es nur Abgesagtes oder Vergangenes: nichts zum Aussuchen.
    .filter((f) => f.optionen.length > 0 || f.nichtZuUnterscheiden);
  const termine = new Map<string, number>();
  const wegTermine = new Set<string>();
  for (const { id } of terminFragen) {
    const w = wahl.termine.get(id);
    if (w === 'weg') wegTermine.add(id);
    else if (w !== undefined) termine.set(id, w);
  }

  return {
    ...importVorschau({ ...o, wahl: { namen, termine } }),
    fragen: [...nameFragen.map((n) => n.frage), ...terminFragen],
    weg: { zeilen: wegZeilen, termine: wegTermine },
  };
}

/**
 * Unklare Namen. In „eine Zeile je Person und Termin“ steht ein Name in vielen Zeilen: eine Frage für alle – außer derselbe
 * Termin kommt darunter zweimal vor, dann sind es wohl zwei Personen. Sonst eine Frage je Zeile.
 */
function namenGruppen(eintraege: readonly ImportEintrag[], z: CsvZuordnung) {
  const je = new Map<string, ImportEintrag[]>();
  for (const e of eintraege)
    if (e.art === 'nicht' && e.grund === 'name-unklar') {
      const k = z.form === 'jeZeile' ? e.nameText.trim() : `${e.zeilen[0]}`;
      je.set(k, [...(je.get(k) ?? []), e]);
    }
  return [...je.values()].flatMap((liste) => {
    const texte = liste.map((e) => e.terminText);
    const zusammen =
      liste[0].nameText.trim() !== '' &&
      (z.form === 'jeTermin' || new Set(texte).size === texte.length);
    return (zusammen ? [liste] : liste.map((e) => [e])).map((l) => ({
      id: l.map((e) => e.zeilen[0]).join(','),
      zeilen: [...new Set(l.flatMap((e) => e.zeilen))],
      name: l[0].nameText.trim(),
      kandidaten: (l[0].art === 'nicht' && l[0].kandidaten) || [],
    }));
  });
}

/** Liegt der Tag, den die Datei nennt, außerhalb der geladenen Termine? Dann hilft Aussuchen nicht. */
const ausserhalb = (text: string, termine: readonly PlanSpalte[]): boolean => {
  const tag = terminAusKopf(text)?.tag;
  return !!tag && (!termine.some((t) => t.tag <= tag) || !termine.some((t) => t.tag >= tag));
};

/** Unklare Termine, je Text einmal. Steht derselbe Text über mehreren Spalten, gilt eine Wahl nicht – dann keine Frage. */
function termineOffen(eintraege: readonly ImportEintrag[], o: PruefAngaben) {
  const koepfe =
    o.zuordnung.form === 'jeTermin' ? o.zuordnung.termine.map((i) => o.kopf[i] ?? '') : [];
  const je = new Map<string, number[]>();
  for (const e of eintraege)
    if (
      e.art === 'nicht' &&
      (e.grund === 'termin-nicht-gefunden' || e.grund === 'termin-mehrdeutig') &&
      koepfe.filter((k) => k === e.terminText).length < 2 &&
      !ausserhalb(e.terminText, o.termine)
    )
      je.set(e.terminText, e.kandidaten ?? []);
  return [...je].map(([text, kandidaten]) => ({ text, kandidaten }));
}

/** Warum ein Feld nicht übernommen wird, und was hilft. */
export function grundText(
  e: ImportEintrag & { art: 'nicht' },
  p: Pick<Pruefung, 'weg'>,
  zeitraum: string,
): { text: string; tipp?: string } {
  if (
    (e.grund === 'name-unklar' && e.zeilen.some((nr) => p.weg.zeilen.has(nr))) ||
    (e.grund.startsWith('termin-') && p.weg.termine.has(e.terminText))
  )
    return { text: 'Von dir weggelassen' };
  const inDerDatei = 'In der Datei ändern und neu wählen.';
  switch (e.grund) {
    case 'name-unklar': {
      const name = e.nameText.trim();
      if (!name) return { text: 'Zeile ohne Namen' };
      return {
        text: e.kandidaten?.length
          ? `Mehrere Personen heißen „${name}“`
          : `„${name}“ gehört nicht zu dieser Dienstgruppe`,
      };
    }
    case 'termin-nicht-gefunden':
      return {
        text: `Den Termin „${e.terminText}“ gibt es im geladenen Zeitraum (${zeitraum}) nicht`,
        tipp: 'In „Planen“ kannst du einen weiteren Zeitraum wählen und die Datei dann noch einmal einlesen.',
      };
    case 'termin-mehrdeutig':
      return { text: `Zu „${e.terminText}“ passen mehrere Termine`, tipp: inDerDatei };
    case 'abgesagt':
      return { text: 'Der Termin ist abgesagt' };
    case 'vergangen':
      return { text: 'Der Termin ist vorbei' };
    case 'wort-unbekannt':
      return { text: `„${e.wortText.trim()}“ ist kein Antwortwort`, tipp: inDerDatei };
    case 'widerspruch':
      return { text: 'In der Datei steht für denselben Termin Verschiedenes', tipp: inDerDatei };
    case 'stand-fehlt':
      return { text: 'Für diesen Termin ist nicht geladen, was heute gilt' };
    case 'kein-recht':
      return {
        text: 'Dir fehlt das Recht, Abwesenheiten einzutragen',
        tipp: 'Jemand mit diesem Recht kann die Datei noch einmal einlesen.',
      };
    case 'nur-abwesend':
      return { text: 'Diese Dienstgruppe fragt nur nach Abwesenheiten' };
    case 'andere-dienste':
      return {
        text: 'Die Antwort gilt nur für andere Dienste',
        tipp: 'Das kann nur die Person selbst ändern, unter „Verfügbarkeit“.',
      };
    case 'abwesend':
      return { text: 'Schon als abwesend eingetragen. Der Import löscht keine Abwesenheit' };
  }
}

/** „Anna Beispiel, So, 03.01. 10:00 Gottesdienst“ – was erkannt ist, sonst wie es in der Datei steht. */
export function werUndWann(
  e: Pick<ImportEintrag, 'personId' | 'terminId' | 'nameText' | 'terminText' | 'zeilen'>,
  o: Pick<PruefAngaben, 'stand' | 'termine' | 'gruppe' | 'daten'>,
): string {
  const { personen } = o.stand;
  const p = personen.find((x) => x.personId === e.personId);
  const person = p && anzeigeName(p.name, p.personId, personen, diensteJe(o.gruppe, o.daten));
  const termin = o.termine.find((t) => t.id === e.terminId);
  return `${person ?? (e.nameText.trim() || `Zeile ${e.zeilen[0]}`)}, ${termin ? alsTermin(termin) : e.terminText}`;
}

/** Was geschrieben wird: Neu und „Ändert sich“, mit der gespeicherten Antwort von jetzt (Regel 2 in `csvImportSchreiben`). */
export function auftraegeAus(
  eintraege: readonly ImportEintrag[],
  termine: readonly PlanSpalte[],
  antworten: Pick<PersonenAntworten, 'jePerson'>,
): ImportAuftrag[] {
  const je = new Map(termine.map((t) => [t.id, t]));
  return eintraege.flatMap((e) => {
    if (e.art !== 'neu' && e.art !== 'aendert') return [];
    const t = je.get(e.terminId ?? -1);
    if (!t || e.personId === null) return [];
    const gesehen = antworten.jePerson.get(e.personId)?.[String(t.id)];
    return [
      {
        personId: e.personId,
        termin: { id: t.id, tag: t.tag, beginn: t.beginn, ende: t.ende },
        neu: e.neu,
        gesehen: gesehen?.a ?? null,
        ...(gesehen?.dienste && { gesehenDienste: gesehen.dienste }),
      },
    ];
  });
}
