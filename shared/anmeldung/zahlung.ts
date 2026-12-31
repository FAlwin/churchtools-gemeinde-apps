/**
 * **Zahlung einer Anmeldung** (A7-2, Entwurf `a7-anmeldungen-v2`): bezahlt mit Zahlart und Tag, Betrag von Hand ändern.
 * Alles steht bei der ersten Person der Anmeldung (Variante A, `senden.ts`) in den Systemfeldern „Bezahlt“, „Bezahlt am“,
 * „Zahlart“, „Betrag“, „Aufschlüsselung“. Gemessen 19.10.2026: `PATCH /groups/{id}/members/{personId}` mit
 * `{fields: {<Nummer>: Wert}}` ändert nur die geschickten Felder, Ankreuzen als `true`/`false`, Datum `YYYY-MM-DD`, leeren
 * mit `null`; keine Mail.
 *
 * **Zahlarten** (Alwin, 19.10.2026: „je Gemeinde + je Veranstaltung“): Die Gemeinde legt die Liste fest, eine
 * Veranstaltung kann einzelne abwählen (`bezahlung.ohneZahlarten`) – so erscheinen neue Zahlarten der Gemeinde von
 * selbst überall.
 */
import { tagPunkt } from '../ct/datum';
import type { Zahlung } from './liste';
import { centAusEuroText, euroText } from './preis';

/** Vorbelegt, solange die Gemeinde nichts gespeichert hat. */
export const STANDARD_ZAHLARTEN = ['Überweisung', 'Bar', 'PayPal'] as const;

/** Höchstlänge einer Zahlart (Text im Feld „Zahlart“). */
export const ZAHLART_MAX = 40;

/** Eine Liste von Zahlarten bereinigt: getrimmt, ohne leere und doppelte, nicht zu lang. */
export function zahlartenSauber(liste: readonly unknown[]): string[] {
  const out: string[] = [];
  for (const x of liste) {
    if (typeof x !== 'string') continue;
    const t = x.trim().slice(0, ZAHLART_MAX);
    if (t && !out.some((y) => y.toLowerCase() === t.toLowerCase())) out.push(t);
  }
  return out;
}

/** **Die Zahlarten einer Veranstaltung** – die der Gemeinde ohne die abgewählten. */
export function zahlartenFuer(gemeinde: readonly string[], ohne: readonly string[]): string[] {
  return gemeinde.filter((z) => !ohne.includes(z));
}

/**
 * **Die Zeile „von Hand geändert“** in der Aufschlüsselung – so sieht man in ChurchTools, woher der Betrag kommt, und
 * die Nachprüfung meldet ihn nicht mehr als abweichend (`vonHandBetrag`, die Gegenseite).
 */
export function vonHandZeile(cent: number, tag: string): string {
  return `Von Hand geändert am ${tagPunkt(tag)}: ${euroText(cent)}`;
}

const VON_HAND = /^Von Hand geändert am \d{2}\.\d{2}\.\d{4}: (.+)$/;

/** Der zuletzt von Hand gesetzte Betrag aus der Aufschlüsselung – `null`, wenn keiner. */
export function vonHandBetrag(aufschluesselung: string | null | undefined): number | null {
  const zeilen = (aufschluesselung ?? '').split('\n').map((z) => z.trim());
  for (let i = zeilen.length - 1; i >= 0; i--) {
    const m = VON_HAND.exec(zeilen[i]);
    if (m) return centAusEuroText(m[1]);
  }
  return null;
}

/** Die Aufschlüsselung ohne die Zeilen „von Hand geändert“ – sobald wieder der Betrag nach den Regeln gilt. */
export function aufschluesselungOhneHand(alt: string | null): string {
  return (alt ?? '')
    .split('\n')
    .filter((z) => z.trim() && !VON_HAND.test(z.trim()))
    .join('\n');
}

/** Die Aufschlüsselung nach einer Änderung von Hand: die alte Zeile „von Hand“ ersetzt, die neue ans Ende. */
export function aufschluesselungMitHand(alt: string | null, cent: number, tag: string): string {
  return [aufschluesselungOhneHand(alt), vonHandZeile(cent, tag)].filter(Boolean).join('\n');
}

/**
 * **Die Zeile mit dem Tag der Anmeldung** (H3) – das Formular schreibt sie, wenn die Leitung jede Anmeldung bestätigt. Wird
 * der Betrag später neu gerechnet, entscheidet dieser Tag über den Frühbucher. Sonst steht er nur im Verlauf, und den darf
 * ein Mitarbeiter ohne Admin-Rechte nicht lesen (403, gemessen 30.12.2026); das Eintrittsdatum ist bei Angefragten leer und
 * danach der Tag der Bestätigung. Ist der Verlauf lesbar, gilt er (`mitgliederstandAus`): Die Zeile kommt vom Gast.
 *
 * Sie hat keinen Betrag und keinen Doppelpunkt – so hält sie keiner der anderen Leser für einen Posten, eine Zeile „von
 * Hand“, eine eigene Zahlung oder jemanden auf der Warteliste.
 */
export const anmeldetagZeile = (tag: string): string => `Anmeldung vom ${tagPunkt(tag)}`;

/** Gibt es diesen Tag? Der Text kommt von außen – „31.02.2027“ ist keiner. */
const gibtEs = (tag: string) => {
  const d = new Date(`${tag}T00:00:00Z`);
  return !Number.isNaN(d.getTime()) && d.toISOString().startsWith(tag);
};

const ANMELDETAG = /^Anmeldung vom (\d{2})\.(\d{2})\.(\d{4})$/;

/** Der Tag aus dieser Zeile (`YYYY-MM-DD`) – `null` ohne Zeile oder wenn es den Tag nicht gibt. */
export function anmeldetagAus(aufschluesselung: string | null | undefined): string | null {
  for (const zeile of (aufschluesselung ?? '').split('\n')) {
    const m = ANMELDETAG.exec(zeile.trim());
    const tag = m && `${m[3]}-${m[2]}-${m[1]}`;
    if (tag && gibtEs(tag)) return tag;
  }
  return null;
}

/** Die Zeile aus der bisherigen Aufschlüsselung – für jeden, der sie ganz neu schreibt. Leer, wenn keine da ist. */
export function anmeldetagBehalten(bisher: string | null | undefined): string[] {
  const tag = anmeldetagAus(bisher);
  return tag ? [anmeldetagZeile(tag)] : [];
}

const ANGEFRAGT = /^(.+): angefragt – Betrag folgt mit der Bestätigung$/;

/** **Wer noch nicht im Betrag steckt** (H3): bei einer Teil-Bestätigung je offener Person eine Zeile. */
export const angefragtZeile = (name: string): string =>
  `${name}: angefragt – Betrag folgt mit der Bestätigung`;

/** Für wen in der Aufschlüsselung so eine Zeile steht (`angefragtZeile`). */
export function angefragtAus(aufschluesselung: string | null | undefined): string[] {
  return (aufschluesselung ?? '')
    .split('\n')
    .flatMap((zeile) => ANGEFRAGT.exec(zeile.trim())?.[1] ?? []);
}

/** Die Aufschlüsselung ohne diese Zeilen für `namen` – abgelehnt, oder jetzt im Betrag. */
export function ohneAngefragtZeilen(
  aufschluesselung: string | null,
  namen: readonly string[],
): string {
  return (aufschluesselung ?? '')
    .split('\n')
    .filter((zeile) => {
      const name = ANGEFRAGT.exec(zeile.trim())?.[1];
      return name === undefined || !namen.includes(name);
    })
    .join('\n');
}

/** Die Zeile mit dem Betrag einer eigenen Zahlung (`eigeneZahlung`) – `nachlassVonHand` liest sie wieder. */
export function eigenerBetragZeile(vor: string, cent: number): string {
  return `Für ${vor}: ${euroText(cent)}`;
}

/**
 * Zeilen, in denen der Betrag **nach den Regeln** steht: die Summe der Anmeldung (`aufschluesselungText`), der Rest neben
 * eigenen Zahlungen, eine eigene Zahlung und der Betrag nach einer Absage (`absageZeile`). Die letzte davon gilt.
 */
const REGEL_BETRAG = [
  /^Gesamt: (.+)$/,
  /^Davon hier: (.+)$/,
  /^Für .+: (.+)$/,
  /^Abgesagt am .*Zahlung der Anmeldung (?:nach den Regeln )?jetzt ([\d.]+,\d{2}\s€)/,
];

/**
 * **Um wie viel das Team den Betrag von Hand gesenkt hat** (30.12.2026) – Betrag nach den Regeln minus der von Hand
 * gesetzte; negativ, wenn er erhöht wurde. `null`: gilt nicht (mehr) von Hand, oder der alte Betrag ist nicht zu lesen.
 *
 * Aus der Aufschlüsselung und nicht neu gerechnet: Haben sich die Preise seitdem geändert, käme sonst ein anderer
 * Nachlass heraus als der, den das Team gegeben hat.
 */
export function nachlassVonHand(z: {
  betragCent: number | null;
  aufschluesselung: string | null;
}): number | null {
  if (z.betragCent === null || vonHandBetrag(z.aufschluesselung) !== z.betragCent) return null;
  const zeilen = (z.aufschluesselung ?? '').split('\n').map((y) => y.trim());
  const hand = zeilen.map((y) => VON_HAND.test(y)).lastIndexOf(true);
  for (const zeile of zeilen.slice(0, hand).reverse())
    for (const muster of REGEL_BETRAG) {
      const cent = centAusEuroText(muster.exec(zeile)?.[1]);
      if (cent !== null) return cent - z.betragCent;
    }
  return null;
}

// ── Nachrücken und Absagen (A7-3) ───────────────────────────────────────────────────────────────

/**
 * **Erste Zeile der eigenen Zahlung einer Nachgerückten** (Alwin, 19.10.2026: „Eine neue Zahlung. Also so als ob ein
 * Kind neu angemeldet wurde“) – daran erkennen Liste und Nachprüfung, dass der Betrag dieser Person zusätzlich zur
 * Zahlung der Anmeldung gilt (`istEigeneZahlung`, die Gegenseite).
 */
export function nachrueckKopf(tag: string): string {
  return `Nachgerückt am ${tagPunkt(tag)}`;
}

/**
 * **Erste Zeile der eigenen Zahlung einer Person, die von Hand zur Anmeldung dazukommt** (A7-4b, Alwin 22.10.2026:
 * „eigene Zahlung“) – dieselbe Art Zahlung wie beim Nachrücken.
 */
export function dazuKopf(tag: string): string {
  return `Dazu angemeldet am ${tagPunkt(tag)}`;
}

/**
 * **Zeile bzw. Kopf beim Zurückholen einer Abgesagten** (A7-4c): Kopf ihrer eigenen Zahlung, wenn die Anmeldung noch
 * besteht – sonst die letzte Zeile der neu gerechneten Zahlung der Anmeldung.
 */
export function zurueckKopf(tag: string): string {
  return `Zurückgeholt am ${tagPunkt(tag)}`;
}

/** **Kopf der eigenen Zahlung, wenn jemand später bestätigt wird als die erste Person** (H3) – wie beim Nachrücken. */
export function bestaetigtKopf(tag: string): string {
  return `Bestätigt am ${tagPunkt(tag)}`;
}

const EIGENE = /^(Nachgerückt|Dazu angemeldet|Zurückgeholt|Bestätigt) am \d{2}\.\d{2}\.\d{4}$/;
const ART = {
  Nachgerückt: 'nachgerueckt',
  'Dazu angemeldet': 'dazu',
  Zurückgeholt: 'zurueck',
  Bestätigt: 'bestaetigt',
} as const;

/**
 * Wofür eine eigene Zahlung steht (nachgerückt, dazu angemeldet, zurückgeholt) – `null`, wenn es die Zahlung der
 * Anmeldung ist (deren erste Zeile ist ein Posten, kein Kopf).
 */
export function eigeneZahlungArt(
  aufschluesselung: string | null | undefined,
): (typeof ART)[keyof typeof ART] | null {
  const m = EIGENE.exec((aufschluesselung ?? '').split('\n')[0].trim());
  return m ? ART[m[1] as keyof typeof ART] : null;
}

/**
 * Ist das die Aufschlüsselung einer **eigenen** Zahlung (Nachgerückte, A7-3; dazu angemeldet, A7-4b)? Sie gilt
 * zusätzlich zur Zahlung der Anmeldung und macht die Person nicht zur ersten.
 */
export function istEigeneZahlung(aufschluesselung: string | null | undefined): boolean {
  return eigeneZahlungArt(aufschluesselung) !== null;
}

/** Wie ein Betrag von Hand heißt: gesenkt = „Nachlass“, erhöht = „Aufschlag“. */
export const nachlassWort = (cent: number) => (cent < 0 ? 'Aufschlag' : 'Nachlass');

/** Die Zeile in der Aufschlüsselung der Anmeldung, wenn jemand abgesagt hat. */
export function absageZeile(
  name: string,
  tag: string,
  z: {
    neuCent: number | null;
    /** Ein Betrag von Hand: Unterschied zu den Regeln, und ob er bleibt. Bleibt er, ist `neuCent` der nach den Regeln. */
    nachlass?: { cent: number; bleibt: boolean } | null;
    rueckzahlungCent: number;
    /** Es ist nur ein Teil bezahlt. */
    teilbezahlt?: { gezahltCent: number; offenCent: number } | null;
  },
): string {
  const teile = [`Abgesagt am ${tagPunkt(tag)}: ${name}`];
  if (z.neuCent !== null) {
    const n = z.nachlass;
    teile.push(
      `Zahlung der Anmeldung ${n?.bleibt ? 'nach den Regeln ' : ''}jetzt ${euroText(z.neuCent)}${
        n
          ? `, ${nachlassWort(n.cent)} ${euroText(Math.abs(n.cent))} ${n.bleibt ? 'bleibt' : 'entfällt'}`
          : ''
      }`,
    );
  }
  if (z.rueckzahlungCent > 0) teile.push(`Rückzahlung ${euroText(z.rueckzahlungCent)} offen`);
  if (z.teilbezahlt)
    teile.push(
      `schon bezahlt ${euroText(z.teilbezahlt.gezahltCent)}, noch offen ${euroText(z.teilbezahlt.offenCent)}`,
    );
  return teile.join(' – ');
}

/**
 * Titel einer eigenen Zahlung je Art – als Tabelle, damit der Build eine neue Art meldet (A7-4c: „zurückgeholt“ fehlte
 * zuerst und stand als „Anmeldung (Paula)“ da).
 */
const EIGENE_ZAHLUNG: Record<Exclude<Zahlung['wofuer'], 'anmeldung'>, string> = {
  nachgerueckt: 'nachgerückt',
  dazu: 'dazu angemeldet',
  zurueck: 'zurückgeholt',
  bestaetigt: 'später bestätigt',
};

/** **Wofür eine Zahlung ist** – „Anmeldung (Maria)“ oder „Lena – nachgerückt“; im Fenster und auf der Druckliste (A8-3). */
export function zahlungTitel(z: Pick<Zahlung, 'wofuer' | 'name'>): string {
  return z.wofuer === 'anmeldung'
    ? `Anmeldung (${z.name})`
    : `${z.name} – ${EIGENE_ZAHLUNG[z.wofuer]}`;
}
