/**
 * **Die acht Zustände der Bühne** (A17-4, Bauplan: läuft, letzte Minute, überzogen, vor Beginn, vor dem Termintag, Ende, Verbindung
 * weg, Anmeldung abgelaufen) als Rohdaten – für die Galerie in der Demo (`?demo#/buehne?zustaende`) und die Tests. Gebaut aus den
 * Formen, die ChurchTools liefert (Punkte, Live-Stand über `liveStandAus`), relativ zu `jetzt`, damit die Demo nie veraltet.
 */
import { liveStandAus, type LiveStand } from '@shared/ct/liveAgenda';
import type { CtAgendaItem } from '@shared/ct/typen';
import type { InfoGruppe } from '@shared/types/index';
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

/** Die Dienstgruppen der Demo (für die Infos der Fassung „ablauf“). */
export const DEMO_DIENSTGRUPPEN: readonly InfoGruppe[] = [
  { id: 5, name: 'Technik' },
  { id: 6, name: 'Musik' },
  { id: 7, name: 'Moderation' },
];

/** Die Punkte: [Titel, Minuten, Zuständige, Infos je Dienstgruppe]. Plan ab `beginn`, ohne Vorlauf. */
const PUNKTE: [string, number, string, [number, string][]?][] = [
  ['Begrüßung', 5, 'Anna Krüger', [[7, 'Für die Freizeit beten']]],
  ['Lobpreis', 5, 'Lobpreis-Team', [[6, 'Schluss a cappella']]],
  ['Predigt', 30, 'Thomas Becker', [[5, 'Folien aus der Predigt-Playlist']]],
  ['Lied „Herr, wir bitten“', 5, 'Lobpreis-Team'],
  ['Segen', 2, 'Thomas Becker'],
];
/** Überschriften der Demo: vor dem Punkt mit dieser Nummer (0-basiert). */
const UEBERSCHRIFTEN: [number, string][] = [
  [0, 'Anfang'],
  [2, 'Wort'],
];
/** Stelle der Predigt (1-basiert, wie ChurchTools zählt) und das Ende. */
const PREDIGT = 3;
const ENDE = PUNKTE.length + 1;
const PREDIGT_AB_MIN = 10;
const GESAMT_MIN = PUNKTE.reduce((s, [, m]) => s + m, 0);

function punkte(beginn: number): CtAgendaItem[] {
  let t = beginn;
  return PUNKTE.flatMap(([title, min, wer, infos], i) => {
    const item: CtAgendaItem = {
      id: 500 + i,
      title,
      type: 'text',
      duration: min * 60,
      responsible: { text: wer, persons: [{ person: { title: wer } }] },
      startTimes: { [String(TERMIN_ID)]: new Date(t).toISOString() },
      ...(infos
        ? { serviceGroupNotes: infos.map(([serviceGroupId, note]) => ({ serviceGroupId, note })) }
        : {}),
    };
    t += min * MIN;
    // Überschriften zählt ChurchTools nicht als Stelle – sie ändern keine Rechnung.
    const band = UEBERSCHRIFTEN.filter(([vor]) => vor === i).map(
      ([, text], k): CtAgendaItem => ({ id: 900 + i * 10 + k, title: text, type: 'header' }),
    );
    return [...band, item];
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
    dienstgruppen: DEMO_DIENSTGRUPPEN,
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

/**
 * Die Demo mit den **echten Dienstgruppen** der Gemeinde (Vorschau im Fenster „Bildschirme“): Die Infos der Demo hängen der
 * Reihe nach an den ersten drei Gruppen; gibt es weniger, entfallen die übrigen. So zeigt die Vorschau, was die Auswahl an
 * Dienstgruppen in der Adresse bewirkt.
 */
export function demoMitGruppen(roh: BuehnenRoh, gruppen: readonly InfoGruppe[]): BuehnenRoh {
  const zuordnung = new Map(DEMO_DIENSTGRUPPEN.map((d, i) => [d.id, gruppen[i]?.id ?? null]));
  return {
    ...roh,
    dienstgruppen: gruppen,
    items: roh.items.map((i) => ({
      ...i,
      serviceGroupNotes: i.serviceGroupNotes?.flatMap((n) => {
        const id = zuordnung.get(n.serviceGroupId) ?? null;
        return id === null ? [] : [{ ...n, serviceGroupId: id }];
      }),
    })),
  };
}
