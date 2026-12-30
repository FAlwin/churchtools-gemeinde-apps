/**
 * **Vorschläge für Tagesordnungspunkte** (Bauplan S5-4, entschieden 06.11.2026) – ein Wert je Vorschlag in der Kategorie
 * „Mitarbeit“ der Gruppe (wie die To-Dos: Mitglieder dürfen dort schreiben, im Protokoll nicht).
 *
 * - Ein Vorschlag gilt **für eine bestimmte Sitzung** – oder, wenn keine festgelegt ist, **für die nächste**: Er rutscht
 *   von selbst zu ihr, sobald die Leitung eine festlegt (`zielSitzung`). Fällt seine Sitzung weg (abgesagt, ohne ihn
 *   freigegeben), rutscht ein offener Vorschlag ebenso weiter – nichts geht verloren.
 * - **Ein vertagter Punkt wird gesammelt** (Alwin 30.12.2026): Solange er offen ist, rutscht er nicht, sondern wird bei
 *   **jeder** kommenden Sitzung der Gruppe angeboten, bis ihn jemand übernimmt (`angebotenBei`) – und nie von selbst
 *   eingefügt, auch nicht bei „Direkt eintragen“.
 * - Alle in der Gruppe sehen alle Vorschläge. Ändern und zurückziehen darf, wer vorschlug, **solange er offen ist**.
 * - Die Leitung **übernimmt** (der Punkt kommt vor „Verschiedenes“, sonst ans Ende), schiebt ihn aufs **nächste Mal**
 *   oder **lehnt ab** (Begründung freiwillig). Bei „Direkt eintragen“ landen offene Vorschläge von selbst im Protokoll.
 * - Im Protokoll trägt der Punkt die Block-ID `vorschlag-<ID>` (`vorschlagBlockId`): So wird er nie doppelt eingefügt,
 *   auch wenn das Vermerken „im Protokoll“ danach scheitert und beim nächsten Öffnen erneut versucht wird.
 * - **Nie hart löschen** (wie bei den To-Dos, S0): Zurückziehen ist ein Stand, kein Löschen.
 * - **„Nur vormerken“** (W17, Alwin 07.12.2026: „Punkt ohne Sitzung, einfach für die Gruppe vormerken“): Ein Vorschlag mit
 *   Ziel `vorgemerkt` gehört zu **keiner** Sitzung und rutscht **nicht** von selbst weiter – er wartet, bis die Leitung ihn
 *   beim Übernehmen einer Sitzung gibt oder wer vorschlug ihn über „Ändern“ zuordnet.
 */
import { tagAusIso } from '../ct/zeit';
import { punktEbene, textAus, type Block } from './dokument';
import { gehoertZu, type Sitzung } from './sitzungen';

export type VorschlagStand =
  | 'offen'
  /** Die Leitung hat ihn in der Liste übernommen; er kommt beim nächsten Öffnen des Protokolls hinein. */
  | 'angenommen'
  | 'imProtokoll'
  | 'abgelehnt'
  | 'zurueckgezogen';

/**
 * Wofür der Vorschlag gilt: eine bestimmte Sitzung (wie `gehoertZu` sie wiederfindet, dazu die Protokoll-ID, falls
 * schon eines begonnen war) – oder die nächste Sitzung **nach** einem Zeitpunkt (`null` = ab heute) – oder noch keine
 * (`vorgemerkt`, W17).
 */
export type VorschlagZiel =
  | {
      art: 'sitzung';
      beginn: string;
      termin: { kalender: number; id: number } | null;
      treffen: number | null;
      sitzung: string | null;
    }
  | { art: 'naechste'; nach: string | null }
  | { art: 'vorgemerkt' };

export interface VorschlagVerlauf {
  /** ISO-Zeit. */
  am: string;
  von: number;
  name: string;
  art:
    | 'angelegt'
    | 'geaendert'
    | 'verschoben'
    | 'angenommen'
    | 'imProtokoll'
    | 'abgelehnt'
    | 'zurueckgezogen'
    /** Ein Punkt wurde aufs nächste Mal vertagt (`vertagen.ts`). */
    | 'vertagt';
}

/** Woher ein vertagter Punkt kommt (`vertagen.ts`). */
export interface Vertagt {
  /** Kopf-ID des alten Protokolls. */
  sitzung: string;
  /** Block-ID der Überschrift dort. */
  punkt: string;
  /** Beginn dieser Sitzung (ISO). */
  beginn: string;
  /** Wie oft bis dahin vertagt – beim ersten Mal 1. */
  mal: number;
  /** Titel der alten Sitzung – **freiwillig**, gelesen nur über `herkunftText` (`vertagen.ts`). */
  titel?: string;
}

export interface Vorschlag {
  art: 'vorschlag';
  fassung: 1;
  id: string;
  gruppe: number;
  titel: string;
  /** Freiwillig; leer = kein Text. */
  text: string;
  /** Wer vorschlug – mit Namen, weil Mitglieder die Mitgliederliste oft nicht sehen (wie `mitNamen` bei To-Dos). */
  von: number;
  name: string;
  ziel: VorschlagZiel;
  stand: VorschlagStand;
  /** Begründung beim Ablehnen – leer = keine. */
  grund: string;
  /** Protokoll (Kopf-ID), in dem der Punkt steht – nur bei `imProtokoll`. */
  sitzung: string | null;
  verlauf: VorschlagVerlauf[];
  /**
   * Ein vertagter Punkt – **freiwilliger** Zusatz, gelesen nur über `vertagtVon`. Kein eigener `stand`: Ältere Fassungen
   * verwürfen den ganzen Wert.
   */
  vertagt?: Vertagt;
}

/** Der Zusatz „vertagt“, streng gelesen – ein kaputtes Feld gilt als fehlend, der Vorschlag bleibt ein Vorschlag. */
export function vertagtVon(v: { vertagt?: unknown }): Vertagt | null {
  const x = v.vertagt as Partial<Vertagt> | null | undefined;
  return !!x &&
    typeof x.sitzung === 'string' &&
    !!x.sitzung &&
    typeof x.punkt === 'string' &&
    !!x.punkt &&
    typeof x.beginn === 'string' &&
    !Number.isNaN(Date.parse(x.beginn)) &&
    Number.isInteger(x.mal) &&
    x.mal! >= 1
    ? (x as Vertagt)
    : null;
}

export const TITEL_MAX = 120;

const istZiel = (z: unknown): z is VorschlagZiel => {
  const x = z as Partial<Record<string, unknown>> | null;
  if (!x) return false;
  if (x.art === 'naechste') return x.nach === null || typeof x.nach === 'string';
  if (x.art === 'vorgemerkt') return true;
  return (
    x.art === 'sitzung' &&
    typeof x.beginn === 'string' &&
    (x.treffen === null || typeof x.treffen === 'number') &&
    (x.sitzung === null || typeof x.sitzung === 'string') &&
    (x.termin === null ||
      (typeof (x.termin as { kalender?: unknown })?.kalender === 'number' &&
        typeof (x.termin as { id?: unknown }).id === 'number'))
  );
};

const STAENDE: readonly VorschlagStand[] = [
  'offen',
  'angenommen',
  'imProtokoll',
  'abgelehnt',
  'zurueckgezogen',
];

export function istVorschlag(x: unknown): x is Vorschlag {
  const v = x as Partial<Vorschlag> | null;
  return (
    !!v &&
    v.art === 'vorschlag' &&
    v.fassung === 1 &&
    typeof v.id === 'string' &&
    typeof v.gruppe === 'number' &&
    typeof v.titel === 'string' &&
    typeof v.text === 'string' &&
    typeof v.von === 'number' &&
    typeof v.name === 'string' &&
    istZiel(v.ziel) &&
    STAENDE.includes(v.stand as VorschlagStand) &&
    typeof v.grund === 'string' &&
    (v.sitzung === null || typeof v.sitzung === 'string') &&
    Array.isArray(v.verlauf)
  );
}

/** Wer gerade schreibt – Person und Name für den Verlauf. */
export interface Vorschlagend {
  person: number;
  name: string;
}

const eintrag = (
  art: VorschlagVerlauf['art'],
  ich: Vorschlagend,
  am: string,
): VorschlagVerlauf => ({
  am,
  von: ich.person,
  name: ich.name,
  art,
});

/** Das Ziel „diese Sitzung“ – so, dass `zielSitzung` sie auch nach dem Beginnen eines Protokolls wiederfindet. */
export function zielVon(s: Pick<Sitzung, 'beginn' | 'termin' | 'treffen' | 'kopf'>): VorschlagZiel {
  return {
    art: 'sitzung',
    beginn: s.beginn,
    termin: s.termin,
    treffen: s.treffen,
    sitzung: s.kopf?.sitzung ?? null,
  };
}

export const NAECHSTE: VorschlagZiel = { art: 'naechste', nach: null };

/** „Noch keine Sitzung – nur vormerken“ (W17). */
export const VORGEMERKT: VorschlagZiel = { art: 'vorgemerkt' };

/** Wartet der Vorschlag auf eine Sitzung (W17)? Dann gehört er zu keiner – auch nicht zur nächsten. */
export function istVorgemerkt(v: Pick<Vorschlag, 'ziel'>): boolean {
  return v.ziel.art === 'vorgemerkt';
}

/**
 * **Thema und Text aus einem längeren Text** (W17, aus einem To-Do): passt er ins Thema (`TITEL_MAX`), steht er dort allein;
 * sonst kommt ein gekürztes Thema mit „…“ und der **ganze** Text unter „Worum geht es?“ – so geht nichts verloren.
 */
export function themaAus(text: string): { titel: string; text: string } {
  const t = text.trim();
  // Das Thema ist eine Zeile – Zeilenumbrüche des To-Dos werden zu Leerzeichen.
  const flach = t.replace(/\s+/g, ' ');
  if (flach.length <= TITEL_MAX) return { titel: flach, text: '' };
  const kurz = flach.slice(0, TITEL_MAX - 1).trimEnd();
  return { titel: `${kurz}…`, text: t };
}

export function neuerVorschlag(q: {
  id: string;
  gruppe: number;
  titel: string;
  text: string;
  ziel: VorschlagZiel;
  ich: Vorschlagend;
  am: string;
}): Vorschlag {
  return {
    art: 'vorschlag',
    fassung: 1,
    id: q.id,
    gruppe: q.gruppe,
    titel: q.titel.trim().slice(0, TITEL_MAX),
    text: q.text.trim(),
    von: q.ich.person,
    name: q.ich.name,
    ziel: q.ziel,
    stand: 'offen',
    grund: '',
    sitzung: null,
    verlauf: [eintrag('angelegt', q.ich, q.am)],
  };
}

/** Ein Vorschlag, der schon entschieden ist, bleibt, wie er ist – wer ihn ändern will, bekommt einen Fehler. */
export class SchonEntschieden extends Error {
  constructor(text = 'Über diesen Vorschlag hat die Leitung schon entschieden.') {
    super(text);
  }
}
const nurOffen = (v: Vorschlag): void => {
  if (v.stand !== 'offen') throw new SchonEntschieden();
};

/** Ändern (wer vorschlug) – nur solange offen. */
export function vorschlagAendern(
  v: Vorschlag,
  x: { titel: string; text: string; ziel: VorschlagZiel },
  ich: Vorschlagend,
  am: string,
): Vorschlag {
  nurOffen(v);
  return {
    ...v,
    titel: x.titel.trim().slice(0, TITEL_MAX),
    text: x.text.trim(),
    ziel: x.ziel,
    verlauf: [...v.verlauf, eintrag('geaendert', ich, am)],
  };
}

export function zurueckziehen(v: Vorschlag, ich: Vorschlagend, am: string): Vorschlag {
  nurOffen(v);
  return {
    ...v,
    stand: 'zurueckgezogen',
    verlauf: [...v.verlauf, eintrag('zurueckgezogen', ich, am)],
  };
}

export function ablehnen(v: Vorschlag, grund: string, ich: Vorschlagend, am: string): Vorschlag {
  nurOffen(v);
  return {
    ...v,
    stand: 'abgelehnt',
    grund: grund.trim(),
    verlauf: [...v.verlauf, eintrag('abgelehnt', ich, am)],
  };
}

/** Übernehmen in der Liste: für diese Sitzung vorgemerkt, eingefügt wird beim Öffnen des Protokolls. */
export function annehmen(
  v: Vorschlag,
  s: Pick<Sitzung, 'beginn' | 'termin' | 'treffen' | 'kopf'>,
  ich: Vorschlagend,
  am: string,
): Vorschlag {
  nurOffen(v);
  return {
    ...v,
    stand: 'angenommen',
    ziel: zielVon(s),
    verlauf: [...v.verlauf, eintrag('angenommen', ich, am)],
  };
}

/**
 * **„Sitzung wählen“** (W17): ein vorgemerkter oder ein gesammelter vertagter Vorschlag bekommt eine Sitzung – er bleibt
 * **offen** und steht danach bei ihr (dort übernimmt man ihn wie jeden anderen; bei „Direkt eintragen“ kommt ein normaler
 * von selbst hinein, ein vertagter nicht). Beim vertagten steht im Verlauf „geändert“ statt „verschoben“: `malVertagt`
 * zählte es sonst als weiteres Vertagen.
 */
export function zuordnen(
  v: Vorschlag,
  s: Pick<Sitzung, 'beginn' | 'termin' | 'treffen' | 'kopf'>,
  ich: Vorschlagend,
  am: string,
): Vorschlag {
  nurOffen(v);
  const art = vertagtVon(v) ? 'geaendert' : 'verschoben';
  return { ...v, ziel: zielVon(s), verlauf: [...v.verlauf, eintrag(art, ich, am)] };
}

/**
 * „Nächstes Mal“: zur nächsten Sitzung **nach** dieser – auch zu einer, die es noch nicht gibt. Ein schon angenommener
 * Vorschlag wird dabei wieder offen.
 */
export function aufsNaechsteMal(
  v: Vorschlag,
  s: Pick<Sitzung, 'beginn'>,
  ich: Vorschlagend,
  am: string,
): Vorschlag {
  if (v.stand !== 'offen' && v.stand !== 'angenommen') throw new SchonEntschieden();
  return {
    ...v,
    stand: 'offen',
    ziel: { art: 'naechste', nach: s.beginn },
    verlauf: [...v.verlauf, eintrag('verschoben', ich, am)],
  };
}

/**
 * **Einen vertagten Punkt für dieses Protokoll beanspruchen** – vor dem Einfügen, auf dem frisch gelesenen Stand `v`.
 * Er wird bei jeder Sitzung angeboten: Ohne das stünde er in zwei Protokollen, wenn zwei Personen eins offen haben.
 * Konflikt ist nur, was sich gegenüber `gesehen` (dem Stand, mit dem eingefügt werden soll) geändert hat – dann gibt es
 * einen Fehler. Schon für dieses Protokoll beansprucht oder eingefügt bleibt, wie er ist.
 */
export function beanspruchen(
  v: Vorschlag,
  gesehen: Pick<Vorschlag, 'stand' | 'ziel'>,
  s: Pick<Sitzung, 'beginn' | 'termin' | 'treffen'>,
  sitzung: string,
  ich: Vorschlagend,
  am: string,
): Vorschlag {
  if (v.stand === 'imProtokoll' && v.sitzung === sitzung) return v;
  if (v.stand === 'angenommen' && v.ziel.art === 'sitzung' && v.ziel.sitzung === sitzung) return v;
  const ziel: VorschlagZiel = {
    art: 'sitzung',
    beginn: s.beginn,
    termin: s.termin,
    treffen: s.treffen,
    sitzung,
  };
  // In der Karte schon übernommen, ohne Protokoll zur Sitzung (oder mit einem inzwischen gelöschten): nur nachtragen.
  if (
    v.stand === 'angenommen' &&
    gesehen.stand === 'angenommen' &&
    gleichesZiel(v.ziel, gesehen.ziel)
  )
    return { ...v, ziel };
  if (v.stand !== 'offen' || gesehen.stand !== 'offen')
    throw new SchonEntschieden(`„${v.titel}“ ist inzwischen schon vergeben.`);
  return {
    ...v,
    stand: 'angenommen',
    ziel,
    verlauf: [...v.verlauf, eintrag('angenommen', ich, am)],
  };
}

function gleichesZiel(a: VorschlagZiel, b: VorschlagZiel): boolean {
  return (
    a.art === 'sitzung' &&
    b.art === 'sitzung' &&
    a.sitzung === b.sitzung &&
    a.beginn === b.beginn &&
    // Objekte: nach Inhalt – „gesehen“ und der frische Stand sind getrennt gelesen.
    JSON.stringify([a.termin, a.treffen]) === JSON.stringify([b.termin, b.treffen])
  );
}

/** Steht im Protokoll `sitzung` (Kopf-ID). Schon vermerkt → bleibt, wie er ist (zweiter Versuch). */
export function imProtokoll(
  v: Vorschlag,
  sitzung: string,
  ich: Vorschlagend,
  am: string,
): Vorschlag {
  if (v.stand === 'imProtokoll') return v;
  return {
    ...v,
    stand: 'imProtokoll',
    sitzung,
    verlauf: [...v.verlauf, eintrag('imProtokoll', ich, am)],
  };
}

/**
 * **Zu welcher Sitzung gehört der Vorschlag gerade?** `kommend` wie `sitzungenOrdnen` (nach Beginn sortiert).
 * - Eine bestimmte Sitzung, die noch kommt (auch ein begonnenes Protokoll von gestern): diese.
 * - Vorgemerkt (W17): keiner – `null`, und er rutscht nicht weiter.
 * - Sonst die nächste ab heute (bzw. nach `nach`) – `null`, wenn keine festgelegt ist („Nächste Sitzung“).
 * - Ein vertagter Punkt gehört nie zu der Sitzung, aus der er kommt – auch wenn deren Beginn später verschoben wird.
 */
export function zielSitzung(
  v: Pick<Vorschlag, 'ziel' | 'vertagt'>,
  kommend: readonly Sitzung[],
  heute: string,
  zeitzone: string,
): Sitzung | null {
  const z = v.ziel;
  if (z.art === 'vorgemerkt') return null;
  const herkunft = vertagtVon(v)?.sitzung;
  if (herkunft) kommend = kommend.filter((s) => s.kopf?.sitzung !== herkunft);
  const da = genau(z, kommend);
  if (da) return da;
  const nach = z.art === 'naechste' ? z.nach : z.beginn;
  return (
    kommend.find(
      (s) =>
        tagAusIso(s.beginn, zeitzone) >= heute &&
        (nach === null || Date.parse(s.beginn) > Date.parse(nach)),
    ) ?? null
  );
}

/**
 * Wer darf hier was? Mitglied: eigene, offene ändern/zurückziehen. Leitung: offene entscheiden. Ein vertagter Punkt lässt
 * sich so nie ändern oder zurückziehen – sonst strich ihn „Schreibt mit“; streichen (ablehnen) darf nur die Leitung.
 */
export function darfAendern(v: Pick<Vorschlag, 'stand' | 'von' | 'vertagt'>, ich: number): boolean {
  return v.stand === 'offen' && v.von === ich && !vertagtVon(v);
}

/**
 * **Die Sitzung, der ein vertagter Punkt ausdrücklich zugeordnet ist** – `null`: keiner (er ist gesammelt), auch wenn es
 * die gewählte nicht mehr gibt oder sie freigegeben ist. Nie seine Herkunft.
 */
export function zugeordneteSitzung(
  v: Pick<Vorschlag, 'ziel' | 'vertagt'>,
  kommend: readonly Sitzung[],
): Sitzung | null {
  const herkunft = vertagtVon(v)?.sitzung;
  return (
    genau(
      v.ziel,
      kommend.filter(
        (s) => s.kopf?.status !== 'frei' && (!herkunft || s.kopf?.sitzung !== herkunft),
      ),
    ) ?? null
  );
}

/**
 * **Wird der offene Vorschlag in dieser Sitzung angeboten?** – die eine Regel für Kasten, Karte und Einfügen.
 * - Normal: nur in der einen Sitzung, zu der er gehört (`zielSitzung`).
 * - Vertagt: in **jeder** Sitzung außer der Herkunft, deren Protokoll nicht freigegeben ist und die nach `ziel.nach`
 *   beginnt – **ohne** „ab heute“, sonst fehlte er in einem erst später begonnenen Protokoll.
 * - Vertagt und zugeordnet: nur dort. Gibt es die Sitzung nicht mehr (oder ist sie freigegeben), ist er wieder gesammelt,
 *   ab nach deren Beginn.
 *
 * `s` muss nicht in `kommend` stehen – `kommend` beantwortet nur, ob es die zugeordnete Sitzung anderswo noch gibt.
 */
export function angebotenBei(
  v: Vorschlag,
  s: Sitzung,
  kommend: readonly Sitzung[],
  heute: string,
  zeitzone: string,
): boolean {
  if (v.stand !== 'offen') return false;
  const x = vertagtVon(v);
  if (!x) return zielSitzung(v, kommend, heute, zeitzone)?.schluessel === s.schluessel;
  if (s.kopf?.status === 'frei' || s.kopf?.sitzung === x.sitzung) return false;
  const z = v.ziel;
  if (z.art === 'vorgemerkt') return false;
  if (z.art === 'sitzung') {
    if (genau(z, [s])) return true;
    if (zugeordneteSitzung(v, kommend)) return false;
  }
  const nach = z.art === 'naechste' ? z.nach : z.beginn;
  return nach === null || Date.parse(s.beginn) > Date.parse(nach);
}

export interface VorschlagGruppe {
  /** `null` = „Nächste Sitzung“ (noch nicht festgelegt). */
  sitzung: Sitzung | null;
  vorschlaege: Vorschlag[];
}

/** **Vertagtes zuerst** – es wartet seit der letzten Sitzung; sonst bleibt die Reihenfolge. Karte UND Kasten nutzen das. */
export function vertagtesZuerst<T extends { vertagt?: unknown }>(liste: readonly T[]): T[] {
  return [...liste].sort((a, b) => Number(!!vertagtVon(b)) - Number(!!vertagtVon(a)));
}

/**
 * **Die Karte „Vorschläge“** (Reiter „Sitzungen“, W8c): nur die **offenen** Vorschläge – je kommende Sitzung (in ihrer
 * Reihenfolge), dann „Nächste Sitzung“, getrennt davon die vorgemerkten ohne Sitzung (`vorgemerkt`, W17, älteste zuerst).
 * **Gesammelte vertagte** stehen nicht bei einer Sitzung, sondern **einmal** in `vertagt` (älteste zuerst); ein
 * zugeordneter vertagter steht bei seiner Sitzung.
 * Übernommene (`angenommen`, `imProtokoll`), zurückgezogene und abgelehnte stehen nicht mehr in der Liste: Übernommene
 * zeigt die Sitzungszeile (`uebernommenFuer`), Abgelehnte eine eigene kleine Gruppe (`abgelehntSichtbar`). Gespeichert
 * bleiben alle – nie hart löschen.
 */
export function vorschlaegeOrdnen(
  liste: readonly Vorschlag[],
  kommend: readonly Sitzung[],
  heute: string,
  zeitzone: string,
): { gruppen: VorschlagGruppe[]; vorgemerkt: Vorschlag[]; vertagt: Vorschlag[] } {
  const je = new Map<Sitzung | null, Vorschlag[]>();
  const vorgemerkt: Vorschlag[] = [];
  const vertagt: Vorschlag[] = [];
  for (const v of liste) {
    if (v.stand !== 'offen') continue;
    if (istVorgemerkt(v)) {
      vorgemerkt.push(v);
      continue;
    }
    let s: Sitzung | null;
    if (vertagtVon(v)) {
      s = zugeordneteSitzung(v, kommend);
      if (!s) {
        vertagt.push(v);
        continue;
      }
    } else s = zielSitzung(v, kommend, heute, zeitzone);
    je.set(s, [...(je.get(s) ?? []), v]);
  }
  return {
    gruppen: [
      ...kommend
        .filter((s) => je.has(s))
        .map((s) => ({ sitzung: s, vorschlaege: vertagtesZuerst(je.get(s)!) })),
      ...(je.has(null) ? [{ sitzung: null, vorschlaege: vertagtesZuerst(je.get(null)!) }] : []),
    ],
    vorgemerkt: vorgemerkt.sort(nachAlter),
    vertagt: vertagt.sort(nachAlter),
  };
}

const nachAlter = (a: Vorschlag, b: Vorschlag): number =>
  (a.verlauf[0]?.am ?? '').localeCompare(b.verlauf[0]?.am ?? '');

/**
 * Wie viele Vorschläge für diese Sitzung **übernommen** sind – für die Marke „2 Vorschläge übernommen“ in der Liste
 * „Kommend“. Zählt die vorgemerkten (`angenommen`, folgen `zielSitzung`) und die schon eingefügten (`imProtokoll`,
 * über die Protokoll-ID der Sitzung).
 */
export function uebernommenFuer(
  liste: readonly Vorschlag[],
  s: Sitzung,
  kommend: readonly Sitzung[],
  heute: string,
  zeitzone: string,
): number {
  return liste.filter((v) =>
    v.stand === 'angenommen'
      ? zielSitzung(v, kommend, heute, zeitzone)?.schluessel === s.schluessel
      : v.stand === 'imProtokoll' && v.sitzung !== null && s.kopf?.sitzung === v.sitzung,
  ).length;
}

/** So viele Tage bleibt ein abgelehnter Vorschlag für den Vorschlagenden und die Leitung sichtbar. */
export const ABGELEHNT_TAGE = 7;

/** Wann die Leitung abgelehnt hat (ISO-Zeit, letzter Verlaufseintrag „abgelehnt“) – `null`, wenn er nicht abgelehnt ist. */
export function abgelehntAm(v: Pick<Vorschlag, 'stand' | 'verlauf'>): string | null {
  if (v.stand !== 'abgelehnt') return null;
  for (let i = v.verlauf.length - 1; i >= 0; i--) {
    if (v.verlauf[i].art === 'abgelehnt') return v.verlauf[i].am;
  }
  return null;
}

const TAG_MS = 86_400_000;
const tagesZahl = (tag: string) => Date.parse(`${tag}T00:00:00Z`) / TAG_MS;

/**
 * **Wie viele Tage ein abgelehnter Vorschlag noch sichtbar ist** – ganze Kalendertage in der Uhr der Gemeinde
 * (`tagAusIso`, wie die übrigen Datumsregeln): am Tag des Ablehnens 7, am sechsten Tag danach 1, danach 0 (weg).
 * Ohne lesbares Ablehn-Datum: 0.
 */
export function abgelehntNoch(
  v: Pick<Vorschlag, 'stand' | 'verlauf'>,
  heute: string,
  zeitzone: string,
): number {
  return tageNoch(abgelehntAm(v), heute, zeitzone);
}

/**
 * **Die Tage-Rechnung hinter `abgelehntNoch`** – eine Stelle für Punkt-Vorschläge und To-Do-Vorschläge (W9b): `am` = wann
 * abgelehnt wurde (ISO), `null` = nie.
 */
export function tageNoch(am: string | null, heute: string, zeitzone: string): number {
  if (am === null || Number.isNaN(Date.parse(am))) return 0;
  const her = tagesZahl(heute) - tagesZahl(tagAusIso(am, zeitzone));
  return Math.max(0, ABGELEHNT_TAGE - Math.max(0, her));
}

/** Was die Regel „Abgelehnt“ von einem Vorschlag wissen muss – Punkt-Vorschläge und To-Do-Vorschläge geben es her. */
export interface AbgelehntAnsicht {
  id: string;
  /** Wer vorschlug. */
  von: number;
  abgelehnt: boolean;
  /** Wann abgelehnt (ISO) – `null`, wenn nicht abgelehnt. */
  am: string | null;
}

/**
 * **Welche abgelehnten Vorschläge noch zu sehen sind** – die eine Regel (W8c, W9b): noch sichtbar (`ABGELEHNT_TAGE`), nur für
 * den Vorschlagenden und die Leitung, nicht früher auf diesem Gerät ausgeblendet. Neueste zuerst.
 */
export function abgelehnteSichtbar<T>(
  liste: readonly T[],
  ansicht: (x: T) => AbgelehntAnsicht,
  q: {
    ich: number;
    /** Ist `x` ein Vorschlag, den ich als Leitung entscheide? */
    leitung: (x: T) => boolean;
    heute: string;
    zeitzone: string;
    ausgeblendet?: readonly string[];
  },
): T[] {
  return liste
    .filter((x) => {
      const v = ansicht(x);
      return (
        v.abgelehnt &&
        (q.leitung(x) || v.von === q.ich) &&
        !(q.ausgeblendet ?? []).includes(v.id) &&
        tageNoch(v.am, q.heute, q.zeitzone) > 0
      );
    })
    .sort((a, b) => (ansicht(b).am ?? '').localeCompare(ansicht(a).am ?? ''));
}

/**
 * **Die Gruppe „Abgelehnt“**: abgelehnte Vorschläge, die noch sichtbar sind (`ABGELEHNT_TAGE`), nur für die Person, die
 * vorschlug, und die Leitung – und nicht, wenn sie auf diesem Gerät früher ausgeblendet wurden (`ausgeblendet`, IDs).
 * Neueste zuerst.
 */
export function abgelehntSichtbar(
  liste: readonly Vorschlag[],
  ich: number,
  leitung: boolean,
  heute: string,
  zeitzone: string,
  ausgeblendet: readonly string[] = [],
): Vorschlag[] {
  return abgelehnteSichtbar(
    liste,
    (v) => ({ id: v.id, von: v.von, abgelehnt: v.stand === 'abgelehnt', am: abgelehntAm(v) }),
    { ich, leitung: () => leitung, heute, zeitzone, ausgeblendet },
  );
}

/**
 * **Ist der Bereich „Vorschläge“ offen?** Hat das Gerät eine Wahl gemerkt (`gemerkt`), gilt sie – sonst ist er offen, wenn
 * es offene Vorschläge gibt, und zu, wenn nicht.
 */
export function bereichOffen(gemerkt: boolean | null, offene: number): boolean {
  return gemerkt ?? offene > 0;
}

/** Die Sitzung, die das Ziel genau meint (ohne Weiterrutschen) – die eine Stelle für `zielSitzung`. */
function genau(z: VorschlagZiel, kommend: readonly Sitzung[]): Sitzung | undefined {
  if (z.art !== 'sitzung') return undefined;
  return kommend.find(
    (s) =>
      (z.sitzung !== null && s.kopf?.sitzung === z.sitzung) ||
      gehoertZu({ beginn: z.beginn, termin: z.termin, treffen: z.treffen }, s),
  );
}

/**
 * **Was beim Öffnen des Protokolls hinein soll** (Sitzung über ihren `schluessel` verglichen – nach einem Nachladen ist
 * sie ein neues Objekt): angenommene dieser Sitzung – und bei „Direkt eintragen“ auch die
 * offenen, **außer vertagten** (die übernimmt man von Hand). Reihenfolge wie vorgeschlagen.
 */
export function zumEinfuegen(
  liste: readonly Vorschlag[],
  s: Sitzung,
  direkt: boolean,
  kommend: readonly Sitzung[],
  heute: string,
  zeitzone: string,
): Vorschlag[] {
  return liste
    .filter(
      (v) =>
        (v.stand === 'angenommen' || (direkt && v.stand === 'offen' && !vertagtVon(v))) &&
        zielSitzung(v, kommend, heute, zeitzone)?.schluessel === s.schluessel,
    )
    .sort(nachAlter);
}

/** Die offenen Vorschläge einer Sitzung – für den Kasten beim Schreiben. */
export function offeneFuer(
  liste: readonly Vorschlag[],
  s: Sitzung,
  kommend: readonly Sitzung[],
  heute: string,
  zeitzone: string,
): Vorschlag[] {
  return liste.filter((v) => angebotenBei(v, s, kommend, heute, zeitzone));
}

/** Block-ID des Tagesordnungspunkts, der aus dem Vorschlag entsteht. */
export const vorschlagBlockId = (v: Pick<Vorschlag, 'id'>): string => `vorschlag-${v.id}`;

/** Steht der Punkt schon im Dokument (auch eingerückt)? */
export function schonImDokument(dokument: readonly Block[], v: Pick<Vorschlag, 'id'>): boolean {
  const id = vorschlagBlockId(v);
  const suche = (bs: readonly Block[]): boolean =>
    bs.some((b) => b.id === id || suche(b.children ?? []));
  return suche(dokument);
}

/** „Verschiedenes“ – vor diesen Tagesordnungspunkt kommen übernommene Vorschläge (Alwin 06.11.2026). */
const VERSCHIEDENES = /^\s*verschiedenes\s*$/i;

/** Block-ID des Tagesordnungspunkts „Verschiedenes“ (oberste Ebene) – `null`: keiner, dann ans Ende. */
export function einfuegeStelle(dokument: readonly Block[]): string | null {
  return (
    dokument.find((b) => punktEbene(b) === 0 && VERSCHIEDENES.test(textAus(b.content)))?.id ?? null
  );
}

/**
 * Die Blöcke eines übernommenen Vorschlags: Tagesordnungspunkt (Titel), klein der Vermerk „vorgeschlagen von …“, dann der
 * Text – oder eine leere Zeile für Notizen.
 */
export function vorschlagBloecke(v: Pick<Vorschlag, 'id' | 'titel' | 'text' | 'name'>): Block[] {
  return [
    {
      id: vorschlagBlockId(v),
      type: 'heading',
      props: { level: 1 },
      content: [{ type: 'text', text: v.titel, styles: {} }],
      children: [],
    },
    {
      id: `${vorschlagBlockId(v)}-von`,
      type: 'paragraph',
      content: [{ type: 'text', text: `vorgeschlagen von ${v.name}`, styles: { italic: true } }],
      children: [],
    },
    {
      id: `${vorschlagBlockId(v)}-text`,
      type: 'paragraph',
      content: v.text ? [{ type: 'text', text: v.text, styles: {} }] : [],
      children: [],
    },
  ];
}
