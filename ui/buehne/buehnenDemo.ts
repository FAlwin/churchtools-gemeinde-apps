/**
 * **Die acht Zustände der Bühne** (A17-4, Bauplan: läuft, letzte Minute, überzogen, vor Beginn, vor dem Termintag, Ende, Verbindung
 * weg, Anmeldung abgelaufen) als Rohdaten – für die Galerie in der Demo (`?demo#/buehne?zustaende`) und die Tests. Gebaut aus den
 * Formen, die ChurchTools liefert (Punkte, Live-Stand über `liveStandAus`), relativ zu `jetzt`, damit die Demo nie veraltet.
 */
import { liveStandAus, type LiveStand } from '@shared/ct/liveAgenda';
import type { CtAgendaItem } from '@shared/ct/typen';
import type { BuehnenQuelle, BuehnenRoh } from './buehnenStand';

export const BUEHNEN_ZUSTAENDE = [
  'laeuft',
  'letzte-minute',
  'ueberzogen',
  'vor-beginn',
  'vor-termintag',
  'ende',
  'verbindung-weg',
  'abgelaufen',
] as const;
export type BuehnenZustand = (typeof BUEHNEN_ZUSTAENDE)[number];

export const ZUSTAND_NAME: Record<BuehnenZustand, string> = {
  laeuft: 'Läuft',
  'letzte-minute': 'Letzte Minute',
  ueberzogen: 'Überzogen',
  'vor-beginn': 'Vor Beginn',
  'vor-termintag': 'Vor dem Termintag',
  ende: 'Ende',
  'verbindung-weg': 'Verbindung weg',
  abgelaufen: 'Anmeldung abgelaufen',
};

const TERMIN_ID = 107;
const S = 1000;
const MIN = 60 * S;

/** Die Punkte: [Titel, Minuten, Zuständige]. Plan ab `beginn`, ohne Vorlauf. */
const PUNKTE: [string, number, string][] = [
  ['Begrüßung', 5, 'Anna Krüger'],
  ['Lobpreis', 5, 'Lobpreis-Team'],
  ['Predigt', 30, 'Thomas Becker'],
  ['Lied „Herr, wir bitten“', 5, 'Lobpreis-Team'],
  ['Segen', 2, 'Thomas Becker'],
];
/** Stelle der Predigt (1-basiert, wie ChurchTools zählt) und das Ende. */
const PREDIGT = 3;
const ENDE = PUNKTE.length + 1;
const PREDIGT_AB_MIN = 10;
const GESAMT_MIN = PUNKTE.reduce((s, [, m]) => s + m, 0);

function punkte(beginn: number): CtAgendaItem[] {
  let t = beginn;
  return PUNKTE.map(([title, min, wer], i) => {
    const item: CtAgendaItem = {
      id: 500 + i,
      title,
      type: 'text',
      duration: min * 60,
      responsible: { text: wer, persons: [{ person: { title: wer } }] },
      startTimes: { [String(TERMIN_ID)]: new Date(t).toISOString() },
    };
    t += min * MIN;
    return item;
  });
}

const stand = (stelle: number, seit: number, jetzt: number): LiveStand =>
  liveStandAus({
    pos_id: String(stelle),
    switchdate: new Date(seit).toISOString(),
    addseconds: '0',
    currentTime: jetzt,
  }) as LiveStand;

/** Die Rohdaten eines Termins, der um `beginn` anfängt, mit `live` als Stand. */
function roh(jetzt: number, zeitzone: string, beginn: number, live: LiveStand | null): BuehnenRoh {
  return {
    termin: {
      id: TERMIN_ID,
      name: 'Gottesdienst',
      startDate: new Date(beginn).toISOString(),
    },
    items: punkte(beginn),
    stand: live,
    verlauf: [],
    betriebsart: 'bis-beginn',
    versatz: 0,
    zeitzone,
    gelesenUm: jetzt - 30 * S,
  };
}

/** Die Predigt läuft seit `seitSek` – geplant ab `beginn + 10 Min`, gestartet `verspaetetSek` später (negativ = früher). */
function predigt(jetzt: number, zeitzone: string, seitSek: number, verspaetetSek: number) {
  const seit = jetzt - seitSek * S;
  const beginn = seit - verspaetetSek * S - PREDIGT_AB_MIN * MIN;
  return roh(jetzt, zeitzone, beginn, stand(PREDIGT, seit, jetzt));
}

/** Alle acht Zustände zum Zeitpunkt `jetzt` (Uhr des Geräts, Versatz 0). */
export function buehnenDemo(
  jetzt: number,
  zeitzone: string,
): Record<BuehnenZustand, BuehnenQuelle> {
  // Läuft seit 5:59 → noch 24:01; 2:10 früher als geplant gestartet → +2:10 gespart.
  const laeuft = predigt(jetzt, zeitzone, 359, -130);
  // Seit Ende vor 15 Min, 2:10 vor dem Plan fertig.
  const endeSeit = jetzt - 15 * MIN;
  return {
    laeuft: { roh: laeuft, verbindung: 'ok' },
    // Noch 0:42, im Plan.
    'letzte-minute': { roh: predigt(jetzt, zeitzone, 1758, 0), verbindung: 'ok' },
    // 3:15 über, 3:15 Rückstand.
    ueberzogen: { roh: predigt(jetzt, zeitzone, 1995, 0), verbindung: 'ok' },
    // Beginnt in 12:30.
    'vor-beginn': { roh: roh(jetzt, zeitzone, jetzt + 750 * S, null), verbindung: 'ok' },
    'vor-termintag': {
      roh: roh(jetzt, zeitzone, jetzt + 3 * 24 * 60 * MIN, null),
      verbindung: 'ok',
    },
    ende: {
      roh: roh(
        jetzt,
        zeitzone,
        endeSeit + 130 * S - GESAMT_MIN * MIN,
        stand(ENDE, endeSeit, jetzt),
      ),
      verbindung: 'ok',
    },
    'verbindung-weg': { roh: laeuft, verbindung: 'weg' },
    abgelaufen: { roh: laeuft, verbindung: 'abgelaufen' },
  };
}
