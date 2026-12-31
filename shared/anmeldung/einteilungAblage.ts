/**
 * **Die Einteilung im Speicher der Erweiterung** (H4): Farben, Marken, Wünsche und Regeln – nur Nummern, keine Namen.
 * Wer in welcher Gruppe ist und wie die Gruppen heißen, steht allein in ChurchTools.
 *
 * Vorbild `ansichtenAblage.ts`, dieselbe Kategorie (keine Gemeinde muss etwas neu einrichten), eigene Art
 * `anmeldungen-einteilung-<Veranstaltung>`. Lesen: kein Recht / keine Kategorie / kein Wert → `keine`; ein Wert, den wir
 * nicht verstehen → `unlesbar` und wird NICHT überschrieben; Vorübergehendes wirft.
 *
 * **Unbekannte Angaben bleiben auf jeder Ebene erhalten** (eine ältere offene Seite darf nichts Neueres löschen): Beim
 * Lesen bleiben sie am Wert, `standAus` nimmt nur Bekanntes in den Arbeitsstand, `wertAus` legt ihn über `vorher`.
 */
import { kategorieSuchen, istDauerhaftLeer } from '../ct/modulDaten';
import {
  dokumentEntfernen,
  dokumentLesen,
  dokumentSpeichern,
  type Dokumentart,
  type SpeicherGrund,
  type VersionPort,
} from '../ct/versionierterWert';
import { ANSICHTEN_KATEGORIE } from './ansichtenAblage';
import {
  bloeckeOrdnen,
  gleich,
  type EinteilungsRegeln,
  type EinteilungsStand,
  type FuerWen,
  type PersonenWahl,
} from './einteilung';
import { WEG_ZUR_EINRICHTUNG } from './einstellungenKategorie';

export interface EinteilungWert {
  /** Nummer des Auswahlfelds an der Veranstaltung – daran hängt die Einteilung. */
  feld: number;
  /** Je Antwort-Nummer Farbe und für wen. Namen und Reihenfolge stehen NUR in ChurchTools. */
  gruppen: Record<string, { farbe: number; fuer: FuerWen }>;
  leiter: number[];
  zusammen: number[][];
  wuensche: Record<string, number>;
  regeln: EinteilungsRegeln;
  personen: PersonenWahl;
  /** Zweite Veranstaltung für die Mitarbeiter (PR 6) – Antwort-Nummer hier → dort. */
  zweite: { veranstaltung: number; feld: number; paare: Record<string, string> } | null;
}
export interface EinteilungenInhalt {
  einteilungen: EinteilungWert[];
}

const REGELN: EinteilungsRegeln = { wer: 'tn', gross: 'stehen' };
const PERSONEN: PersonenWahl = {
  mitarbeiter: null,
  wunschFelder: [],
  angaben: ['alter', 'geschlecht', 'wuensche'],
};

type Roh = Record<string, unknown>;
const satz = (x: unknown): x is Roh => !!x && typeof x === 'object' && !Array.isArray(x);
const zahl = (x: unknown): x is number => Number.isInteger(x) && (x as number) >= 0;
const text = (x: unknown): x is string => typeof x === 'string';
const liste = <T>(x: unknown, je: (e: unknown) => e is T): x is T[] =>
  Array.isArray(x) && x.every(je);
const zahlen = (x: unknown): x is number[] => liste(x, zahl);
const jedes = (x: unknown, je: (e: unknown) => boolean) => satz(x) && Object.values(x).every(je);
const eins = (x: unknown, erlaubt: readonly string[]) => erlaubt.includes(x as string);

/** Eine Einteilung streng lesen; fehlende Teile mit Vorgabe. Ein unbekannter Wert an bekannter Stelle → `null`. */
function einteilungAus(x: unknown): EinteilungWert | null {
  if (!satz(x) || !zahl(x.feld) || !satz(x.gruppen)) return null;
  const { leiter = [], zusammen = [], wuensche = {}, zweite = null } = x;
  const { regeln = {}, personen = {} } = x;
  if (!satz(regeln) || !satz(personen)) return null;
  const gruppen = Object.fromEntries(
    Object.entries(x.gruppen).map(([id, g]) => [id, satz(g) ? { fuer: 'alle', ...g } : g]),
  );
  const r: Roh = { ...REGELN, ...regeln };
  const p: Roh = { ...PERSONEN, ...personen };
  const m = p.mitarbeiter;
  const passt =
    jedes(gruppen, (g) => satz(g) && zahl(g.farbe) && eins(g.fuer, ['alle', 'w', 'm', 'ma'])) &&
    zahlen(leiter) &&
    liste(zusammen, zahlen) &&
    jedes(wuensche, zahl) &&
    eins(r.wer, ['tn', 'ma', 'beide']) &&
    eins(r.gross, ['stehen', 'alle', 'teilen']) &&
    (m === null || (satz(m) && zahl(m.feld) && liste(m.antworten, text))) &&
    zahlen(p.wunschFelder) &&
    liste(p.angaben, text) &&
    (zweite === null ||
      (satz(zweite) &&
        zahl(zweite.veranstaltung) &&
        zahl(zweite.feld) &&
        jedes(zweite.paare, text)));
  if (!passt) return null;
  return {
    ...x,
    gruppen,
    leiter,
    zusammen: bloeckeOrdnen(zusammen),
    wuensche,
    regeln: r,
    personen: p,
    zweite,
  } as unknown as EinteilungWert;
}

/** Der ganze gespeicherte Wert – `null` = falsche Form, dann nicht überschreiben. */
export function einteilungenAus(roh: unknown): EinteilungenInhalt | null {
  if (!satz(roh) || !Array.isArray(roh.einteilungen)) return null;
  const alle = roh.einteilungen.map(einteilungAus);
  if (alle.some((e) => !e)) return null;
  const einteilungen = alle as EinteilungWert[];
  if (new Set(einteilungen.map((e) => e.feld)).size !== einteilungen.length) return null;
  return { ...roh, einteilungen };
}

/** Der Arbeitsstand aus den Antworten in ChurchTools und dem gespeicherten Wert. */
export function standAus(
  optionen: { id: string; name: string }[],
  wert: EinteilungWert | null,
  zu: Record<number, string>,
): EinteilungsStand {
  const da = new Set(optionen.map((o) => o.id));
  const benutzt = optionen.flatMap((o) => wert?.gruppen[o.id]?.farbe ?? []);
  const gruppen = optionen.map((o) => {
    const g = wert?.gruppen[o.id];
    if (g) return { key: o.id, name: o.name, farbe: g.farbe, fuer: g.fuer };
    const farbe = [0, 1, 2, 3, 4, 5, 6, 7].find((f) => !benutzt.includes(f)) ?? benutzt.length % 8;
    benutzt.push(farbe);
    return { key: o.id, name: o.name, farbe, fuer: 'alle' as const };
  });
  const { wer, gross } = wert?.regeln ?? REGELN;
  const { mitarbeiter, wunschFelder, angaben } = wert?.personen ?? PERSONEN;
  return {
    gruppen,
    zu: Object.fromEntries(Object.entries(zu).filter(([, key]) => da.has(key))),
    leiter: [...(wert?.leiter ?? [])].sort((a, b) => a - b),
    zusammen: bloeckeOrdnen(wert?.zusammen ?? []),
    wuensche: { ...wert?.wuensche },
    regeln: { wer, gross },
    personen: {
      mitarbeiter: mitarbeiter && { feld: mitarbeiter.feld, antworten: mitarbeiter.antworten },
      wunschFelder,
      angaben,
    },
  };
}

/** Zurück in den gespeicherten Wert; Einträge zu Antworten, die es nicht mehr gibt, fallen weg. */
export function wertAus(
  stand: EinteilungsStand,
  vorher: EinteilungWert | null,
  feld: number,
): EinteilungWert {
  if (stand.gruppen.some((g) => g.key.startsWith('neu-')))
    throw new Error('Eine noch nicht angelegte Gruppe kann nicht gespeichert werden.');
  const { mitarbeiter } = stand.personen;
  return {
    ...vorher,
    feld,
    gruppen: Object.fromEntries(
      stand.gruppen.map((g) => [
        g.key,
        { ...vorher?.gruppen[g.key], farbe: g.farbe, fuer: g.fuer },
      ]),
    ),
    leiter: stand.leiter,
    zusammen: stand.zusammen,
    wuensche: stand.wuensche,
    regeln: { ...vorher?.regeln, ...stand.regeln },
    personen: {
      ...vorher?.personen,
      ...stand.personen,
      mitarbeiter: mitarbeiter && { ...vorher?.personen.mitarbeiter, ...mitarbeiter },
    },
    zweite: vorher?.zweite ?? null,
  };
}

export const EINTEILUNG_NICHT_EINGERICHTET = `Die Einteilung speichern geht für dich noch nicht: In ChurchTools fehlt die Ablage dafür oder dein Recht daran. ${WEG_ZUR_EINRICHTUNG}`;
export const UNLESBAR =
  'Die gespeicherte Einteilung lässt sich nicht lesen und wurde nicht überschrieben. Bitte neu laden.';

export function einteilungArt(gruppe: number): Dokumentart {
  return { art: `anmeldungen-einteilung-${gruppe}`, fassung: 1 };
}

function fehlerAus(p: VersionPort, grund: SpeicherGrund, verweigert: string): Error {
  switch (grund) {
    case 'kein-recht':
      return p.fehler(403, verweigert);
    case 'abgemeldet':
      return p.fehler(401, 'Du bist nicht mehr bei ChurchTools angemeldet.');
    case 'konflikt':
      return p.fehler(
        409,
        'Jemand anderes hat die Einteilung gerade geändert. Bitte neu laden und noch einmal versuchen.',
      );
    case 'zu-gross':
      return p.fehler(413, 'Die Einteilung ist zu groß für ChurchTools.');
    case 'nicht-angekommen':
      return p.fehler(
        502,
        'ChurchTools hat die Einteilung nicht übernommen. Bitte noch einmal versuchen.',
      );
    case 'voruebergehend':
      return p.fehler(503, 'ChurchTools antwortet gerade nicht. Bitte noch einmal versuchen.');
  }
}

async function kategorie(p: VersionPort, modul: number): Promise<number | null> {
  try {
    return await kategorieSuchen(p, modul, ANSICHTEN_KATEGORIE.kuerzel);
  } catch (e) {
    if (istDauerhaftLeer(p, e)) return null;
    throw e;
  }
}

export type EinteilungenGelesen =
  | { art: 'gespeichert'; inhalt: EinteilungenInhalt; version: number }
  | { art: 'keine' }
  | { art: 'unlesbar' };

export async function einteilungenLesen(
  p: VersionPort,
  modul: number,
  gruppe: number,
): Promise<EinteilungenGelesen> {
  const kat = await kategorie(p, modul);
  if (kat === null) return { art: 'keine' };
  const l = await dokumentLesen<unknown>(p, modul, kat, einteilungArt(gruppe));
  if (!l.ok) {
    if (l.grund === 'kein-recht') return { art: 'keine' };
    throw fehlerAus(p, l.grund, EINTEILUNG_NICHT_EINGERICHTET);
  }
  if (!l.daten) return { art: 'keine' };
  const inhalt = einteilungenAus(l.daten.inhalt);
  return inhalt ? { art: 'gespeichert', inhalt, version: l.daten.version } : { art: 'unlesbar' };
}

/** `erwartet` = gesehene Version (`null` = es gab keinen Wert). Wirft bei jedem Fehlschlag, bei Konflikt mit 409. */
export async function einteilungenSpeichern(
  p: VersionPort,
  modul: number,
  gruppe: number,
  inhalt: EinteilungenInhalt,
  von: number | null,
  erwartet: number | null,
  verweigert: string = EINTEILUNG_NICHT_EINGERICHTET,
): Promise<'gespeichert' | 'unveraendert'> {
  const neu = einteilungenAus(inhalt);
  if (!neu) throw p.fehler(422, 'Die Einteilung ist ungültig und wurde nicht gespeichert.');
  const kat = await kategorie(p, modul);
  if (kat === null) throw p.fehler(403, verweigert);
  const d = einteilungArt(gruppe);
  const l = await dokumentLesen<unknown>(p, modul, kat, d);
  if (!l.ok) throw fehlerAus(p, l.grund, verweigert);
  if (l.daten) {
    const da = einteilungenAus(l.daten.inhalt);
    if (!da) throw p.fehler(422, UNLESBAR);
    if (gleich(da, neu)) return 'unveraendert';
  }
  const r = await dokumentSpeichern<unknown>(
    p,
    modul,
    kat,
    d,
    neu,
    { personId: von ?? 0, name: '' },
    erwartet,
    verweigert,
  );
  if (!r.ok) throw fehlerAus(p, r.grund, verweigert);
  return 'gespeichert';
}

/** Beim endgültigen Löschen der Veranstaltung. „Keiner da“ ist Erfolg. */
export async function einteilungenEntfernen(
  p: VersionPort,
  modul: number,
  gruppe: number,
  verweigert: string = EINTEILUNG_NICHT_EINGERICHTET,
): Promise<void> {
  const kat = await kategorie(p, modul);
  if (kat === null) return;
  const d = einteilungArt(gruppe);
  const l = await dokumentLesen<unknown>(p, modul, kat, d);
  if (!l.ok) throw fehlerAus(p, l.grund, verweigert);
  if (!l.daten) return;
  const r = await dokumentEntfernen<unknown>(p, modul, kat, d, l.daten.version, verweigert);
  if (!r.ok) throw fehlerAus(p, r.grund, verweigert);
}
