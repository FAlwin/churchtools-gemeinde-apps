/**
 * **Antworten aus einer CSV-Datei nach ChurchTools schreiben** (Scheibe Z4). Der Ablauf über gereichte Anschlüsse; was
 * übernommen werden soll, kommt aus `importVorschau`. Eine Person nach der anderen, je Person:
 *
 * 1. **Frisch lesen**, aus allen sichtbaren Ablagen. Ist eine nicht lesbar, wird für diese Person **nichts** geschrieben, auch
 *    keine Abwesenheit: Dort könnte der neuere Stand liegen. Grundlage ist der neueste Stand (`neuesterStand`).
 * 2. **Hat sich die Antwort seit der Vorschau geändert**, bleibt sie stehen und wird gemeldet.
 * 3. **„Kann nicht“ wird eine Abwesenheit** und gilt erst, wenn sie nachgelesen dasteht. Danach fällt die alte Antwort für den
 *    Termin weg, genau wie bei „Nein“ in „Verfügbarkeit“ (`AbwesenheitenSeite`). Klappt es nicht, bleibt die Antwort.
 * 4. **Ein** Schreibvorgang mit allen Ja/Vielleicht der Person (`eigeneAntwortenSchreiben`): in die Ablage der gewählten
 *    Dienstgruppe und in jede weitere, in der sie schon einen Wert hat. Vertretungen und „Fertig“ gehen aus dem neuesten Stand
 *    mit: Der neue `stand` gewinnt danach als Ganzes, was in einer Ablage fehlte, wäre sonst weg.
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
import { zeitfensterFuer } from '../absences/index';
import { Angehalten, type Lauf } from '../ct/lauf';
import type { CsvWert } from './csvImportWerte';
import { grundAus, type EntwurfPort } from './entwuerfe';
import {
  alleAntwortenLesen,
  eigeneAntwortenSchreiben,
  neuesterStand,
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
}

export type SchreibGrund =
  | VerfuegbarkeitGrund
  /** Seit der Vorschau hat jemand die Antwort geändert. */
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
  | {
      ok: false;
      grund: SchreibGrund;
      /** In mindestens einer Ablage steht die Antwort schon. */
      teilweise?: true;
    }
);

export interface SchreibAnschluss {
  p: EntwurfPort;
  abwesenheiten: AbwesenheitPort;
  modul: number;
  /** Die Ablagen („Antworten …“) der planbaren Dienstgruppen, die man sehen darf. */
  lesbar: readonly number[];
  /** Die davon, in die man schreiben darf (`bereit`). */
  bereit: readonly number[];
  /** Die Ablage der gewählten Dienstgruppe; `null` = nicht zu sehen. */
  ziel: number | null;
  zeitzone: string;
  /** Heute in der Uhr der Gemeinde. */
  heute: string;
  lauf: Lauf;
}

type Ausgang = Omit<Extract<ImportErgebnis, { ok: true }>, 'auftrag'> | Fehl;
type Fehl = Omit<Extract<ImportErgebnis, { ok: false }>, 'auftrag'>;
const nein = (grund: SchreibGrund): Fehl => ({ ok: false, grund });

/** Fehler beim Lesen → Grund. „Angehalten“ geht weiter nach oben. */
function leseGrund(p: EntwurfPort, e: unknown): VerfuegbarkeitGrund {
  if (e instanceof Angehalten) throw e;
  return grundAus(p, e);
}

/** Der Stand einer Person je Ablage – oder warum er nicht vollständig ist. */
async function standLesen(
  a: SchreibAnschluss,
  personId: number,
): Promise<
  { ok: true; je: Map<number, StandAntworten> } | { ok: false; grund: VerfuegbarkeitGrund }
> {
  const je = new Map<number, StandAntworten>();
  for (const kategorie of a.lesbar) {
    try {
      const r = await a.lauf.lesen(async () => {
        const gelesen = await alleAntwortenLesen(a.p, a.modul, kategorie);
        // Nur dann hilft Warten – der Lauf erkennt eine Störung am geworfenen Fehler.
        if (!gelesen.ok && gelesen.grund === 'voruebergehend')
          throw new Error('Antworten gerade nicht lesbar.');
        return gelesen;
      });
      if (!r.ok) return r;
      const wert = r.wert.get(personId);
      if (wert) je.set(kategorie, wert);
    } catch (e) {
      return { ok: false, grund: leseGrund(a.p, e) };
    }
  }
  return { ok: true, je };
}

const angehalten = (lauf: Lauf): boolean => {
  try {
    lauf.pruefeHalt();
    return false;
  } catch {
    return true;
  }
};

async function abwesenheitEintragen(
  a: SchreibAnschluss,
  { personId, termin }: ImportAuftrag,
  reasonId: number,
): Promise<Ausgang> {
  const wunsch = {
    startDate: termin.tag,
    endDate: termin.tag,
    ...zeitfensterFuer({ startDate: termin.beginn, endDate: termin.ende, date: termin.tag }),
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
    const lesen = () => meineAbwesenheiten(a.abwesenheiten, personId, tage.startDate, tage.endDate);
    // Auch nach „Anhalten“ nachsehen, was der letzte Aufruf bewirkt hat – dann nur ohne Warten.
    const da = await (angehalten(a.lauf) ? lesen() : a.lauf.lesen(lesen));
    return gleicherZeitraum(da, rumpf, tage) ? { ok: true } : nein('unklar');
  } catch (e) {
    if (e instanceof Angehalten) return nein('unklar');
    const grund = grundAus(a.p, e);
    return nein(grund === 'abgemeldet' ? grund : 'unklar');
  }
}

/** Alle Aufträge einer Person; `ergebnis` bekommt zu jedem eines. Liefert `false`, wenn man abgemeldet wurde. */
async function personSchreiben(
  a: SchreibAnschluss,
  auftraege: readonly ImportAuftrag[],
  reasonId: number | null,
  ergebnis: Map<ImportAuftrag, Ausgang>,
): Promise<boolean> {
  const offene = () => auftraege.filter((x) => !ergebnis.has(x));
  const restNicht = (grund: SchreibGrund) => offene().forEach((x) => ergebnis.set(x, nein(grund)));
  const { personId } = auftraege[0];

  const gelesen = await standLesen(a, personId);
  if (!gelesen.ok) {
    restNicht(gelesen.grund);
    return gelesen.grund !== 'abgemeldet';
  }
  const stand = neuesterStand([...gelesen.je].map(([kategorie, wert]) => ({ kategorie, wert })));
  const karte = { ...stand?.antworten };

  for (const x of auftraege) {
    const frisch = karte[x.termin.id]?.a ?? null;
    if (frisch === x.neu) ergebnis.set(x, { ok: true });
    else if (frisch !== x.gesehen) ergebnis.set(x, nein('geaendert'));
  }

  /** Abwesenheiten, die stehen und deren alte Antwort jetzt wegfällt. */
  const abgeloest: ImportAuftrag[] = [];
  const alteBleiben = () =>
    abgeloest.forEach((x) => ergebnis.set(x, { ok: true, alteAntwortBleibt: true }));
  for (const x of offene().filter((o) => o.neu === 'nein')) {
    if (angehalten(a.lauf)) break;
    const r = reasonId === null ? nein('grund-fehlt') : await abwesenheitEintragen(a, x, reasonId);
    ergebnis.set(x, r);
    if (r.ok && karte[x.termin.id]) {
      delete karte[x.termin.id];
      abgeloest.push(x);
    }
    if (!r.ok && r.grund === 'abgemeldet') {
      alteBleiben();
      restNicht('abgebrochen');
      return false;
    }
  }
  if (angehalten(a.lauf)) {
    alteBleiben();
    restNicht('angehalten');
    return true;
  }

  const zusagen = offene();
  for (const { termin, neu } of zusagen)
    // Notiz und „nur bestimmte Dienste“ bleiben stehen.
    karte[termin.id] = { ...karte[termin.id], a: neu as Zusage, tag: termin.tag };
  if (zusagen.length + abgeloest.length === 0) return true;

  const je = await eigeneAntwortenSchreiben(
    a.p,
    a.modul,
    a.bereit.filter((k) => k === a.ziel || gelesen.je.has(k)),
    personId,
    karte,
    a.heute,
    stand?.vertretungen ?? {},
    stand?.fertig ?? {},
  );
  const fehler = je.flatMap((k) => (k.ok ? [] : [k.grund]));
  // „Abgemeldet“ zuerst: Daran hängt, ob es weitergeht.
  const grund = fehler.includes('abgemeldet') ? 'abgemeldet' : fehler[0];
  if (grund === undefined) {
    zusagen.forEach((x) => ergebnis.set(x, { ok: true }));
    return true;
  }
  alteBleiben();
  const teilweise = fehler.length < je.length ? { teilweise: true as const } : {};
  zusagen.forEach((x) => ergebnis.set(x, { ...nein(grund), ...teilweise }));
  return grund !== 'abgemeldet';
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
  if (a.ziel === null || !a.bereit.includes(a.ziel)) return fertig('kein-recht');

  const jePerson = new Map<number, ImportAuftrag[]>();
  for (const x of auftraege) jePerson.set(x.personId, [...(jePerson.get(x.personId) ?? []), x]);
  try {
    const reasonId = auftraege.some((x) => x.neu === 'nein') ? await grundLesen(a) : null;
    let nr = 0;
    for (const seine of jePerson.values()) {
      a.lauf.fortschritt(++nr, jePerson.size);
      if (!(await personSchreiben(a, seine, reasonId, ergebnis))) break;
    }
    return fertig('abgebrochen');
  } catch (e) {
    if (e instanceof Angehalten) return fertig('angehalten');
    return fertig(a.p.istAbgemeldet(e) ? 'abgebrochen' : 'voruebergehend');
  }
}
