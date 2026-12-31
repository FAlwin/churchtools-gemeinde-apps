import { describe, expect, it } from 'vitest';
import {
  aufmerksamkeit,
  einteilen,
  veranstaltungAus,
  type Hinweis,
  type Veranstaltung,
  type VeranstaltungRoh,
} from '@shared/anmeldung/uebersicht';
import { einstellungenAlsText } from '@shared/anmeldung/formular';
import { neueEinstellungen } from '@shared/anmeldung/vorlagen';
import {
  artEtikett,
  ARTEN,
  artHinweis,
  artTitel,
  artZahlText,
  buendeln,
  nachweiseAbzeichen,
  nachweiseBrauchen,
  nachweisZustaende,
  START_ARTEN,
} from './aufmerksamkeitArten';
import { sichtbareReiter } from './reiter';

const HEUTE = '2026-10-12';
const JETZT = new Date('2026-10-12T10:00:00Z');

function v(
  roh: Omit<VeranstaltungRoh, 'beschreibung'> & { beginn: string },
  belegung: {
    aktiv: number;
    wartend: number;
    unbezahlt: number | null;
    ohneFormular?: number;
  } | null,
  max: number | null = 20,
): Veranstaltung {
  const e = {
    ...neueEinstellungen('einfach'),
    termin: { beginn: roh.beginn, ende: null, ort: '', terminId: null },
  };
  const x = veranstaltungAus(
    { ...roh, beschreibung: einstellungenAlsText(e) },
    {
      maxPlaetze: max,
      anmeldungAb: '2026-10-01T00:00:00Z',
      anmeldungBis: '2026-10-30T22:00:00Z',
      warteliste: true,
    },
    belegung,
    HEUTE,
    JETZT,
  );
  if (!x) throw new Error('keine Veranstaltung');
  return x;
}

const WL = (id: number, name: string, wartend: number) =>
  v(
    { id, name, gruppeId: 9, statusId: 1, beginn: `2026-11-${10 + (id % 10)}T19:00` },
    { aktiv: 3, wartend, unbezahlt: null },
    6,
  );
const ENTWURF = (id: number, name: string, tag: string) =>
  v({ id, name, gruppeId: 9, statusId: 2, beginn: `${tag}T10:00` }, null);

/** Alles, was es gibt – aus dem echten `aufmerksamkeit`, nicht handgeschrieben. */
function viel(): Hinweis[] {
  const liste = [
    WL(41, 'Wl A', 2),
    WL(42, 'Wl B', 3),
    WL(43, 'Wl C', 1),
    WL(44, 'Wl D', 5),
    ENTWURF(51, 'Fr A', '2026-12-05'),
    ENTWURF(52, 'Fr B', '2026-11-05'),
    v(
      { id: 53, name: 'Zahl', gruppeId: 9, statusId: 1, beginn: '2026-11-20T10:00' },
      { aktiv: 1, wartend: 0, unbezahlt: 2 },
    ),
    v(
      { id: 54, name: 'Alt', gruppeId: 9, statusId: 1, beginn: '2026-11-25T10:00' },
      { aktiv: 1, wartend: 0, unbezahlt: null },
    ),
    v(
      { id: 56, name: 'Ohne', gruppeId: 7, statusId: 1, beginn: '2026-11-26T10:00' },
      { aktiv: 1, wartend: 0, unbezahlt: null, ohneFormular: 1 },
    ),
  ];
  const abgelaufen = v(
    { id: 55, name: 'Fest', gruppeId: 9, statusId: 1, beginn: '2026-06-01T10:00' },
    { aktiv: 0, wartend: 0, unbezahlt: null },
  );
  void einteilen;
  return aufmerksamkeit(
    [...liste, abgelaufen],
    [{ id: 3, name: 'Kaputt', gruppeId: 9 }],
    new Set([9]),
    HEUTE,
    new Set([55]),
    new Map([[54, true]]),
    new Map([[53, 2]]),
  );
}

describe('buendeln (A3b)', () => {
  it('jede Art, die es gibt, ist eine Gruppe – in der Reihenfolge der Dringlichkeit', () => {
    const { start } = buendeln(viel(), true);
    expect(start.map((g) => g.art)).toEqual([
      'kaputt',
      'freigabe',
      'endgueltig',
      'nachruecken',
      'ohneFormular',
      'zahlungen',
    ]);
    // Freigabe (und Löschdatum) vor Warteliste, Warteliste vor Zahlungen.
    expect(START_ARTEN.indexOf('freigabe')).toBeLessThan(START_ARTEN.indexOf('nachruecken'));
    expect(START_ARTEN.indexOf('nachruecken')).toBeLessThan(START_ARTEN.indexOf('zahlungen'));
  });

  it('keine Funktion geht verloren: jeder Hinweis steht in genau einer Gruppe, im Nachweise- oder im Einrichten-Teil', () => {
    const alle = viel();
    for (const mit of [true, false]) {
      const g = buendeln(alle, mit);
      const verteilt = [
        ...g.start.flatMap((x) => x.hinweise),
        ...g.nachweiseInVeranstaltungen,
        ...g.einrichten,
      ];
      expect(verteilt).toHaveLength(alle.length);
      expect(new Set(verteilt)).toEqual(new Set(alle));
    }
  });

  it('„einrichten“ geht in den Reiter Veranstaltungen, nie auf Start', () => {
    const g = buendeln(viel(), true);
    expect(g.einrichten.map((h) => h.v.name)).toEqual(['Alt']);
    expect(g.start.flatMap((x) => x.hinweise).some((h) => h.art === 'einrichten')).toBe(false);
  });

  it('Nachweis-Hinweise ziehen in den Reiter Nachweise – ohne den Reiter bleiben sie auf Start', () => {
    const mit = buendeln(viel(), true);
    expect(mit.nachweiseInVeranstaltungen.map((h) => h.v.name)).toEqual(['Zahl']);
    expect(mit.start.some((g) => g.art === 'nachweise')).toBe(false);
    const ohne = buendeln(viel(), false);
    expect(ohne.nachweiseInVeranstaltungen).toEqual([]);
    expect(ohne.start.map((g) => g.art)).toContain('nachweise');
  });

  it('ohne Hinweise: nichts', () => {
    expect(buendeln([], true)).toEqual({
      start: [],
      nachweiseInVeranstaltungen: [],
      einrichten: [],
    });
  });
});

describe('Zeilen einer Art (A3b)', () => {
  const gruppe = (art: string) => buendeln(viel(), true).start.find((g) => g.art === art)!;

  it('Titel ist die Art selbst, die Zahl steht daneben (Kapsel): Text für Screenreader mit „Veranstaltung(en)“', () => {
    expect(artTitel(gruppe('freigabe'))).toBe('Freigabe');
    expect(artTitel(gruppe('nachruecken'))).toBe('Warteliste');
    expect(artTitel(gruppe('kaputt'))).toBe('Einstellungen nicht lesbar');
    expect(artTitel(gruppe('endgueltig'))).toBe('Anmeldungen gelöscht');
    expect(artTitel(gruppe('zahlungen'))).toBe('Zahlungen offen');
    expect(artZahlText(gruppe('freigabe'))).toBe('2 Veranstaltungen');
    expect(artZahlText(gruppe('kaputt'))).toBe('1 Veranstaltung');
  });

  it('Hinweiszeile: bei der Warteliste die Personen (nicht die Veranstaltungen), sonst ein fester Satz', () => {
    expect(artHinweis(gruppe('nachruecken'))).toBe('11 Personen warten – wer rückt nach?');
    expect(artHinweis(gruppe('freigabe'))).toBe('Warten auf deine Freigabe');
  });

  it('höchstens ein Etikett: bei Freigabe der nächste Termin, sonst keins', () => {
    expect(artEtikett(gruppe('freigabe'), '2026-11-01')).toEqual({
      text: 'nächste: Do, 05.11.2026',
      ton: 'blau',
    });
    expect(artEtikett(gruppe('nachruecken'), '2026-11-01')).toBeNull();
  });

  it('„nächste“ ist der nächste Termin ab heute – ein vergangener zählt nicht, alle vorbei: kein Etikett', () => {
    expect(artEtikett(gruppe('freigabe'), '2026-11-20')).toEqual({
      text: 'nächste: Sa, 05.12.2026',
      ton: 'blau',
    });
    expect(artEtikett(gruppe('freigabe'), '2026-12-05')?.text).toBe('nächste: Sa, 05.12.2026');
    expect(artEtikett(gruppe('freigabe'), '2026-12-11')).toBeNull();
  });
});

describe('Nachweise: Zustände und Zahl (A3b)', () => {
  it('nur Zustände mit Personen, je Zeile ein Etikett', () => {
    expect(
      nachweisZustaende({ fehlt: 0, laeuftAb: 2, abgelaufen: 1, ruecksprache: 0, summe: 3 }).map(
        (z) => [z.n, z.etikett],
      ),
    ).toEqual([
      [2, 'läuft bald ab'],
      [1, 'abgelaufen'],
    ]);
  });

  it('die Zahl zählt Personen, Löschvorschläge und Veranstaltungen mit Lücke', () => {
    const art = {
      art: {} as never,
      staende: [{ art: 'fehlt' }, { art: 'gueltig' }] as never,
      vorschlaege: 2,
    };
    expect(nachweiseBrauchen([art], [1, 2, 3])).toBe(1 + 2 + 3);
    expect(nachweiseBrauchen([], [])).toBe(0);
  });

  it('ohne Einstieg kein Abzeichen; mit Einstieg zählen die Veranstaltungen mit Lücke', () => {
    expect(nachweiseAbzeichen(undefined, viel(), HEUTE)).toBe(0);
    expect(nachweiseAbzeichen({ darfEinrichten: false, arten: [] }, viel(), HEUTE)).toBe(1);
  });
});

describe('Reiter „Nachweise“: Abzeichen (A3b)', () => {
  const nachweise = (zahl?: number) =>
    sichtbareReiter(true, zahl).find((r) => r.id === 'nachweise')!;

  it('mit Zahl trägt der Reiter sie als Zähler samt Namen für Vorleser; ohne Zahl nicht', () => {
    expect(nachweise(5).zaehler).toBe(5);
    expect(nachweise(5).zaehlerName).toBe('Nachweise, 5 brauchen dich');
    expect(nachweise(0).zaehler).toBeUndefined();
    expect(nachweise().zaehler).toBeUndefined();
  });

  it('die anderen Reiter bekommen nie eine Zahl; ohne Nachweise-Recht gibt es den Reiter nicht', () => {
    expect(
      sichtbareReiter(true, 5)
        .filter((r) => r.zaehler !== undefined)
        .map((r) => r.id),
    ).toEqual(['nachweise']);
    expect(sichtbareReiter(false, 5).map((r) => r.id)).toEqual(['start', 'veranstaltungen']);
  });
});

describe('Tabelle der Arten (A3c): keine Art ohne Symbol, Ton und Rang', () => {
  const arten = Object.keys(ARTEN) as (keyof typeof ARTEN)[];

  it('jede Art der Tabelle steht genau einmal in START_ARTEN, und START_ARTEN hat nichts anderes', () => {
    expect([...START_ARTEN].sort()).toEqual([...arten].sort());
    expect(new Set(START_ARTEN).size).toBe(START_ARTEN.length);
  });

  it('jede Art hat genau einen Rang – die Ränge sind eindeutig – und die Reihenfolge folgt dem Rang', () => {
    const raenge = arten.map((a) => ARTEN[a].rang);
    expect(raenge.every((r) => Number.isInteger(r))).toBe(true);
    expect(new Set(raenge).size).toBe(arten.length);
    expect(START_ARTEN.map((a) => ARTEN[a].rang)).toEqual([...raenge].sort((a, b) => a - b));
  });

  it('jede Art hat Symbol, Ton und Titel', () => {
    for (const a of arten) {
      expect(ARTEN[a].symbol, a).toBeTruthy();
      expect(ARTEN[a].ton, a).toBeTruthy();
      expect(ARTEN[a].titel, a).toBeTruthy();
    }
  });

  it('Symbol und Ton je Art laut Entwurf (Fassung 1)', () => {
    expect(Object.fromEntries(arten.map((a) => [a, [ARTEN[a].symbol, ARTEN[a].ton]]))).toEqual({
      freigabe: ['schild-haken', 'blau'],
      // H3: Entwurf `entwurf-h3`.
      anfragen: ['clock', 'blau'],
      kaputt: ['warnung', 'rot'],
      // G3: später dazugekommen, nicht aus dem Entwurf.
      ueberbucht: ['warnung', 'orange'],
      nachruecken: ['people', 'orange'],
      ohneFormular: ['dokument', 'orange'],
      zahlungen: ['euro', 'gruen'],
      endgueltig: ['trash', 'grau'],
      nachweise: ['abzeichen', 'rot'],
    });
  });

  it('jede Art, die es als Hinweis gibt, kommt auf Start an (ohne Nachweise-Reiter: auch „nachweise“)', () => {
    const gruppen = buendeln(viel(), false).start.map((g) => g.art);
    const hinweisArten = new Set(viel().map((h) => h.art));
    for (const a of hinweisArten) if (a !== 'einrichten') expect(gruppen).toContain(a);
  });
});
