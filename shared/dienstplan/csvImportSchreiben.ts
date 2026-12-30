/**
 * **Antworten aus einer CSV-Datei nach ChurchTools schreiben** (Scheibe Z4). Der Ablauf über gereichte Anschlüsse; was
 * übernommen werden soll, kommt aus `importVorschau`. Die Werte, die eine Person selbst gespeichert hat, werden **nie angefasst**:
 * Geschrieben wird ein „Nachtrag“ (`nachtrag.ts`) in die Ablage der gewählten Dienstgruppe.
 *
 * Zuerst werden alle sichtbaren Ablagen einmal gelesen. Ist eine nicht lesbar, wird **nichts** geschrieben, auch keine
 * Abwesenheit: Dort könnte der neuere Stand liegen. Dann eine Person nach der anderen:
 *
 * 1. **Frisch lesen**, aus der gewählten Ablage und denen, in denen sie schon etwas hat. Der Zeitpunkt **davor** steht im Nachtrag:
 *    Was sie danach selbst speichert, gewinnt.
 * 2. **Ihre Abwesenheiten frisch lesen.** Ja/Vielleicht über einer Abwesenheit wird gemeldet statt geschrieben; „Kann nicht“ ist
 *    erledigt, wenn schon eine den Termin deckt. Darf man sie nicht sehen, entfällt diese Prüfung.
 * 3. **Hat sich die Antwort seit der Vorschau geändert**, bleibt sie stehen und wird gemeldet.
 * 4. **„Kann nicht“ wird eine Abwesenheit** und gilt erst, wenn sie nachgelesen dasteht. Danach löst der Nachtrag die alte Antwort
 *    ab (`null`), genau wie bei „Nein“ in „Verfügbarkeit“. Klappt es nicht, bleibt die Antwort.
 * 5. **Ein** Schreibaufruf, dann nachlesen: „übernommen“ ist nur, was danach wirklich gilt (`geltenderStand`).
 *
 * Gewartet und wiederholt wird **nur beim Lesen** (`lauf.lesen`), nie ein Schreibaufruf. Abgemeldet bricht den Rest ab.
 */
import {
  abwesenheitAnlegen,
  gleicherZeitraum,
  gruendeAus,
  meineAbwesenheiten,
  pruefen,
  type AbwesenheitPort,
} from '../absences/abwesenheiten';
import { decktTermin, zeitfensterFuer } from '../absences/index';
import type { Absence } from '../types/index';
import { Angehalten, type Lauf } from '../ct/lauf';
import type { CsvWert } from './csvImportWerte';
import { grundAus, type EntwurfPort } from './entwuerfe';
import { istNeuer, nachtragSchreiben, zeitNach, type Nachtraege } from './nachtrag';
import {
  alleAntwortenLesen,
  geltenderStand,
  type StandAntworten,
  type VerfuegbarkeitGrund,
  type Zusage,
} from './verfuegbarkeit';

/** Eine Antwort, die übernommen werden soll. */
export interface ImportAuftrag {
  personId: number;
  /** Aus dem Plan; `beginn` und `ende` als Zeitpunkte (für das Zeitfenster der Abwesenheit). */
  termin: { id: number; tag: string; beginn: string; ende: string };
  neu: CsvWert;
  /**
   * Die **gespeicherte** Antwort zur Zeit der Vorschau, nicht das `alt` der Vorschau: Bei „Nur abwesend“ blendet die Vorschau
   * ein gespeichertes Ja aus.
   */
  gesehen: Zusage | null;
  /** Ihre Beschränkung auf bestimmte Dienste zur Zeit der Vorschau; fehlt = alle. Der Import lässt sie stehen. */
  gesehenDienste?: readonly number[];
}

export type SchreibGrund =
  | VerfuegbarkeitGrund
  /** Seit der Vorschau hat jemand die Antwort geändert oder eine Abwesenheit eingetragen. */
  | 'geaendert'
  /** Die Abwesenheit ließ sich nicht nachlesen, vielleicht steht sie da. */
  | 'unklar'
  /** Die Gründe der Gemeinde für Abwesenheiten waren nicht lesbar. */
  | 'grund-fehlt'
  /** Nicht mehr versucht: unterwegs abgemeldet. */
  | 'abgebrochen'
  /** Nicht mehr versucht: angehalten. */
  | 'angehalten';

export type ImportErgebnis = { auftrag: ImportAuftrag } & (
  | {
      ok: true;
      /** Die Abwesenheit steht, aber das alte Ja/Vielleicht ließ sich nicht entfernen. */
      alteAntwortBleibt?: true;
    }
  | { ok: false; grund: SchreibGrund }
);

export interface SchreibAnschluss {
  p: EntwurfPort;
  abwesenheiten: AbwesenheitPort;
  modul: number;
  /** Alle Ablagen („Antworten …“), die man sehen darf – auch von Dienstgruppen, die man nicht plant. Enthält `ziel`. */
  lesbar: readonly number[];
  /** Die Ablage der gewählten Dienstgruppe; `null` = man darf dort nicht schreiben. */
  ziel: number | null;
  zeitzone: string;
  /** Heute in der Uhr der Gemeinde. */
  heute: string;
  lauf: Lauf;
}

type Ausgang = Omit<Extract<ImportErgebnis, { ok: true }>, 'auftrag'> | Fehl;
type Fehl = Omit<Extract<ImportErgebnis, { ok: false }>, 'auftrag'>;
const nein = (grund: SchreibGrund): Fehl => ({ ok: false, grund });

type Staende = Map<number, Map<number, StandAntworten>>;

/** Die Antworten aus diesen Ablagen – alle, oder der Grund, warum nicht. „Angehalten“ wird geworfen. */
async function staendeLesen(
  a: SchreibAnschluss,
  kategorien: readonly number[],
): Promise<{ ok: true; je: Staende } | { ok: false; grund: VerfuegbarkeitGrund }> {
  const je: Staende = new Map();
  for (const kategorie of kategorien) {
    try {
      const r = await lesen(a.lauf, async () => {
        const gelesen = await alleAntwortenLesen(a.p, a.modul, kategorie);
        // Nur dann hilft Warten – der Lauf erkennt eine Störung am geworfenen Fehler.
        if (!gelesen.ok && gelesen.grund === 'voruebergehend')
          throw new Error('Antworten gerade nicht lesbar.');
        return gelesen;
      });
      if (!r.ok) return r;
      je.set(kategorie, r.wert);
    } catch (e) {
      if (e instanceof Angehalten) throw e;
      return { ok: false, grund: grundAus(a.p, e) };
    }
  }
  return { ok: true, je };
}

const standAus = (je: Staende, personId: number) =>
  geltenderStand(
    [...je].flatMap(([kategorie, alle]) => {
      const wert = alle.get(personId);
      return wert ? [{ kategorie, wert }] : [];
    }),
  );

const angehalten = (lauf: Lauf): boolean => {
  try {
    lauf.pruefeHalt();
    return false;
  } catch {
    return true;
  }
};

/** Mit Warten lesen. Nach „Anhalten“ ohne: Was der letzte Aufruf bewirkt hat, wird trotzdem noch nachgesehen. */
const lesen = <T>(lauf: Lauf, tun: () => Promise<T>): Promise<T> =>
  angehalten(lauf) ? tun() : lauf.lesen(tun);

/** Die Abwesenheiten über alle Termine einer Person; `null` = man darf sie nicht sehen. Wirft bei jedem anderen Fehler. */
async function abwesenheitenLesen(
  a: SchreibAnschluss,
  personId: number,
  tage: readonly string[],
): Promise<Absence[] | null> {
  const [von, bis] = [
    tage.reduce((x, y) => (y < x ? y : x)),
    tage.reduce((x, y) => (y > x ? y : x)),
  ];
  try {
    return await lesen(a.lauf, () => meineAbwesenheiten(a.abwesenheiten, personId, von, bis));
  } catch (e) {
    if (a.p.istKeinRecht(e) || a.p.istNichtGefunden(e)) return null;
    throw e;
  }
}

/** Der Termin in der Form, die die Regeln der Abwesenheiten erwarten. */
const terminZeit = ({ termin }: ImportAuftrag) => ({
  startDate: termin.beginn,
  endDate: termin.ende,
  date: termin.tag,
});

async function abwesenheitEintragen(
  a: SchreibAnschluss,
  auftrag: ImportAuftrag,
  reasonId: number,
): Promise<Ausgang> {
  const { personId, termin } = auftrag;
  const wunsch = {
    startDate: termin.tag,
    endDate: termin.tag,
    ...zeitfensterFuer(terminZeit(auftrag)),
    reasonId,
  };
  const geprueft = pruefen(wunsch, a.zeitzone);
  if (!geprueft.ok) return nein('nicht-angekommen');
  try {
    await abwesenheitAnlegen(a.abwesenheiten, personId, wunsch, a.zeitzone);
  } catch (e) {
    const grund = grundAus(a.p, e);
    // Vorübergehend: vielleicht doch angelegt – nachlesen, nie noch einmal schicken.
    if (grund !== 'voruebergehend') return nein(grund);
  }
  const { rumpf, tage } = geprueft;
  try {
    const da = await lesen(a.lauf, () =>
      meineAbwesenheiten(a.abwesenheiten, personId, tage.startDate, tage.endDate),
    );
    return gleicherZeitraum(da, rumpf, tage) ? { ok: true } : nein('unklar');
  } catch (e) {
    if (e instanceof Angehalten) return nein('unklar');
    const grund = grundAus(a.p, e);
    return nein(grund === 'abgemeldet' ? grund : 'unklar');
  }
}

/** Alle Aufträge einer Person; `ergebnis` bekommt zu jedem eines. Liefert `false`, wenn man abgemeldet wurde. */
async function personSchreiben(
  a: SchreibAnschluss & { ziel: number },
  /** Die gewählte Ablage und jede, in der die Person schon etwas hat. */
  ablagen: readonly number[],
  auftraege: readonly ImportAuftrag[],
  reasonId: number | null,
  ergebnis: Map<ImportAuftrag, Ausgang>,
): Promise<boolean> {
  const offene = () => auftraege.filter((x) => !ergebnis.has(x));
  const restNicht = (grund: SchreibGrund) => {
    offene().forEach((x) => ergebnis.set(x, nein(grund)));
    return grund !== 'abgemeldet';
  };
  const { personId } = auftraege[0];

  // Vor dem Lesen: Was die Person ab jetzt speichert, ist neuer.
  const jetzt = a.p.jetzt();
  const gelesen = await staendeLesen(a, ablagen);
  if (!gelesen.ok) return restNicht(gelesen.grund);
  const stand = standAus(gelesen.je, personId);
  const zeit = zeitNach(jetzt, [
    stand?.stand ?? '',
    ...Object.values(stand?.nachtraege ?? {}).map((e) => e.zeit),
  ]);
  let abwesend: Absence[] | null;
  try {
    abwesend = await abwesenheitenLesen(
      a,
      personId,
      auftraege.map((x) => x.termin.tag),
    );
  } catch (e) {
    if (e instanceof Angehalten) throw e;
    return restNicht(grundAus(a.p, e));
  }

  const nachtrag: Nachtraege = {};
  /** Abwesenheiten, die stehen und deren alte Antwort noch wegfallen muss. Bis das nachgelesen ist, gilt sie als geblieben. */
  const abzuloesen: ImportAuftrag[] = [];
  const abwesenheitSteht = (x: ImportAuftrag, alt: Zusage | null) => {
    ergebnis.set(x, { ok: true, ...(alt && { alteAntwortBleibt: true }) });
    // Eine Antwort, die erst seit der Vorschau da ist, bleibt: Die hat niemand gesehen, der hier „übernehmen“ sagte.
    if (!alt || alt !== x.gesehen) return;
    abzuloesen.push(x);
    nachtrag[x.termin.id] = { a: null, tag: x.termin.tag, zeit };
  };
  const frisch = (x: ImportAuftrag) => stand?.antworten[x.termin.id]?.a ?? null;
  const andereDienste = (x: ImportAuftrag) =>
    stand?.antworten[x.termin.id]?.dienste?.join() !== x.gesehenDienste?.join();

  for (const x of auftraege) {
    const gedeckt = abwesend?.some((w) => decktTermin(w, terminZeit(x))) ?? false;
    if (gedeckt && x.neu === 'nein') abwesenheitSteht(x, frisch(x));
    else if (gedeckt) ergebnis.set(x, nein('geaendert'));
    // Ob die Antwort in dieser Dienstgruppe überhaupt gilt, hat die Vorschau mit den Diensten von damals entschieden.
    else if (x.neu !== 'nein' && andereDienste(x)) ergebnis.set(x, nein('geaendert'));
    else if (frisch(x) === x.neu) ergebnis.set(x, { ok: true });
    else if (frisch(x) !== x.gesehen) ergebnis.set(x, nein('geaendert'));
  }

  for (const x of offene().filter((o) => o.neu === 'nein')) {
    if (angehalten(a.lauf)) break;
    const r = reasonId === null ? nein('grund-fehlt') : await abwesenheitEintragen(a, x, reasonId);
    if (r.ok) abwesenheitSteht(x, frisch(x));
    else ergebnis.set(x, r);
    if (!r.ok && r.grund === 'abgemeldet') {
      restNicht('abgebrochen');
      return false;
    }
  }
  if (angehalten(a.lauf)) return restNicht('angehalten');

  const zusagen = offene();
  for (const { termin, neu } of zusagen)
    nachtrag[termin.id] = { a: neu as Zusage, tag: termin.tag, zeit };
  if (Object.keys(nachtrag).length === 0) return true;

  const fehler = await nachtragSchreiben(a.p, a.modul, a.ziel, personId, nachtrag, {
    stand: stand?.stand ?? '',
    heute: a.heute,
  });
  if (fehler === 'abgemeldet') return restNicht(fehler);

  // Nachlesen, auch nach einem Fehler: Vielleicht kam es trotzdem an.
  let danach: Awaited<ReturnType<typeof staendeLesen>>;
  try {
    danach = await staendeLesen(a, ablagen);
  } catch {
    // Beim Warten angehalten.
    danach = { ok: false, grund: 'voruebergehend' };
  }
  if (!danach.ok) return restNicht(danach.grund === 'abgemeldet' ? danach.grund : (fehler ?? danach.grund)); // prettier-ignore
  const gilt = standAus(danach.je, personId);
  for (const x of abzuloesen) if (!gilt?.antworten[x.termin.id]) ergebnis.set(x, { ok: true });
  for (const x of zusagen) {
    const { id } = x.termin;
    const andere = [gilt?.stand ?? '', gilt?.nachtraege?.[id]?.zeit ?? ''];
    if (gilt?.antworten[id]?.a === x.neu) ergebnis.set(x, { ok: true });
    // Die Person (oder ein anderer Planer) war inzwischen selbst da.
    else if (andere.some((t) => istNeuer(t, zeit))) ergebnis.set(x, nein('geaendert'));
    else ergebnis.set(x, nein(fehler ?? 'nicht-angekommen'));
  }
  return true;
}

/** Der vorgewählte Grund der Gemeinde; `null` = keiner da oder nicht lesbar. Wirft, wenn man abgemeldet ist. */
async function grundLesen(a: SchreibAnschluss): Promise<number | null> {
  try {
    const roh = await a.lauf.lesen(() => a.abwesenheiten.stammdaten());
    return gruendeAus(roh).find((g) => g.standard)?.id ?? null;
  } catch (e) {
    if (e instanceof Angehalten || a.p.istAbgemeldet(e)) throw e;
    return null;
  }
}

/** Wirft nie: Zu jedem Auftrag kommt genau ein Ergebnis, in derselben Reihenfolge. */
export async function importSchreiben(
  a: SchreibAnschluss,
  auftraege: readonly ImportAuftrag[],
): Promise<ImportErgebnis[]> {
  const ergebnis = new Map<ImportAuftrag, Ausgang>();
  const fertig = (rest: SchreibGrund): ImportErgebnis[] =>
    auftraege.map((auftrag) => ({ auftrag, ...(ergebnis.get(auftrag) ?? nein(rest)) }));
  const { ziel } = a;
  if (ziel === null) return fertig('kein-recht');

  const jePerson = new Map<number, ImportAuftrag[]>();
  for (const x of auftraege) jePerson.set(x.personId, [...(jePerson.get(x.personId) ?? []), x]);
  try {
    const vorab = await staendeLesen(a, a.lesbar);
    if (!vorab.ok) return fertig(vorab.grund === 'abgemeldet' ? 'abgebrochen' : vorab.grund);
    const reasonId = auftraege.some((x) => x.neu === 'nein') ? await grundLesen(a) : null;
    let nr = 0;
    for (const [personId, seine] of jePerson) {
      a.lauf.pruefeHalt();
      a.lauf.fortschritt(++nr, jePerson.size);
      const ablagen = a.lesbar.filter((k) => k === ziel || vorab.je.get(k)?.has(personId));
      if (!(await personSchreiben({ ...a, ziel }, ablagen, seine, reasonId, ergebnis))) break;
    }
    return fertig('abgebrochen');
  } catch (e) {
    if (e instanceof Angehalten) return fertig('angehalten');
    return fertig(a.p.istAbgemeldet(e) ? 'abgebrochen' : 'voruebergehend');
  }
}
