import { describe, expect, it } from 'vitest';
import type { BetriebStand } from '../betrieb';
import { gesamtEtikett, standZeilen, type StandZeile } from './stand';

const ZONE = 'Europe/Berlin';
/** 15.12.2026 09:52 in Berlin. */
const ZEIT = Date.parse('2026-12-15T08:52:00Z');

const basis = (
  r: Partial<BetriebStand['runde']> = {},
  b: Partial<BetriebStand> = {},
): BetriebStand => ({
  ct: { adresse: 'https://test-ecg-donrath.church.tools', person: 421, abgelehnt: false },
  pp: { adresse: 'http://127.0.0.1:64375', verbunden: true },
  runde: {
    name: 'MacBook-von-Alwin',
    pp: 'ProPresenter 22',
    termin: {
      id: 397,
      name: 'Gottesdienst',
      beginn: '2026-12-15T09:00:00Z',
      playlist: '15.12.2026',
    },
    abgleich: { zeit: ZEIT, ok: true },
    ablageFehlt: false,
    ohneTermin: null,
    pause: [],
    offen: 0,
    ...r,
  },
  ...b,
});

const farben = (z: StandZeile[]) => z.map((x) => x.etikett.farbe);

describe('standZeilen – ChurchTools und ProPresenter', () => {
  it('alles ok: drei grüne Zeilen mit Person, Rechnername, Termin, Uhrzeit der Gemeinde', () => {
    const z = standZeilen(basis(), ZONE);
    expect(farben(z)).toEqual(['gruen', 'gruen', 'gruen']);
    expect(z[0]).toMatchObject({
      titel: 'ChurchTools · test-ecg-donrath.church.tools',
      text: 'angemeldet (Person 421)',
    });
    expect(z[1]).toMatchObject({
      titel: 'ProPresenter 22 · 127.0.0.1:64375',
      text: 'Rechner „MacBook-von-Alwin“ · verbunden',
    });
    expect(z[2].titel).toBe(
      'Termin Di, 15.12.2026 · 10:00 Uhr Gottesdienst · Playlist „15.12.2026“',
    );
    expect(z[2].text).toContain('abgeglichen um 09:52');
  });

  it('nicht angemeldet bzw. ProPresenter weg: rot, mit Hinweis was zu tun ist', () => {
    const z = standZeilen(
      basis(
        {},
        {
          ct: { adresse: 'https://x.church.tools', person: null, abgelehnt: false },
          pp: { adresse: 'http://127.0.0.1:1', verbunden: false },
        },
      ),
      ZONE,
    );
    expect(farben(z).slice(0, 2)).toEqual(['rot', 'rot']);
    expect(z[1].text).toContain('Netzwerk aktivieren');
  });

  it('Schlüssel abgelehnt: rot „abgelehnt“ – auch wenn noch eine Person von früher bekannt ist (A17-5c)', () => {
    const z = standZeilen(
      basis(
        {},
        {
          ct: { adresse: 'https://x.church.tools', person: 421, abgelehnt: true },
          pp: { adresse: 'http://127.0.0.1:1', verbunden: true },
        },
      ),
      ZONE,
    );
    expect(z[0]).toMatchObject({ etikett: { text: 'abgelehnt', farbe: 'rot' } });
    expect(z[0].text).toContain('neu anmelden');
  });
});

describe('standZeilen – Abgleich', () => {
  it('Ablage fehlt: gelb mit Verweis auf die Anleitung, sonst nichts zum Abgleich', () => {
    const z = standZeilen(basis({ ablageFehlt: true }), ZONE);
    expect(z).toHaveLength(3);
    expect(z[2]).toMatchObject({
      titel: 'Dienstplaner',
      etikett: { farbe: 'gelb', text: 'fehlt' },
    });
    expect(z[2].text).toContain('Rechte Nr. 14');
  });

  it('noch kein Abgleich: grau', () => {
    expect(standZeilen(basis({ abgleich: null }), ZONE)[2].etikett).toEqual({
      text: '…',
      farbe: 'grau',
    });
  });

  it('Fehler: rot mit Uhrzeit und Text', () => {
    const z = standZeilen(
      basis({ abgleich: { zeit: ZEIT, ok: false, text: 'Ablauf nicht lesbar' } }),
      ZONE,
    );
    expect(z[2]).toMatchObject({
      text: 'um 09:52: Ablauf nicht lesbar',
      etikett: { farbe: 'rot' },
    });
  });

  it('kein Termin: grau „wartet“', () => {
    const z = standZeilen(basis({ termin: null }), ZONE);
    expect(z[2]).toMatchObject({ titel: 'Abgleich', etikett: { text: 'wartet', farbe: 'grau' } });
  });

  const ohne = (ohneTermin: BetriebStand['runde']['ohneTermin']) =>
    standZeilen(basis({ termin: null, ohneTermin }), ZONE)[2].text;
  const HEILIG = { name: 'Heiligabend', beginn: '2026-12-24T15:00:00Z' };
  const SILVESTER = { name: 'Silvester', beginn: '2026-12-31T17:00:00Z' };

  it('kein Termin: nennt den nächsten ohne Ablauf', () => {
    expect(
      ohne({ naechster: { ...HEILIG, keinRecht: false }, nurErledigte: false, gesperrt: null }),
    ).toBe(
      '„Heiligabend“ (Do, 24.12.2026 · 16:00 Uhr) hat noch keinen Ablauf. Sobald er angelegt ist, kommt die Playlist. Geschaut wird nur auf die nächsten 3 Termine. Geprüft um 09:52.',
    );
  });

  it('kein Termin: fehlendes Recht heißt nicht „kein Ablauf“', () => {
    const t = ohne({
      naechster: { ...HEILIG, keinRecht: true },
      nurErledigte: false,
      gesperrt: null,
    });
    expect(t).toBe(
      'Den Ablauf von „Heiligabend“ (Do, 24.12.2026 · 16:00 Uhr) darf dieses Konto nicht sehen (Anleitung, Rechte Nr. 14). Geprüft um 09:52.',
    );
    expect(
      ohne({
        naechster: { ...HEILIG, keinRecht: false },
        nurErledigte: false,
        gesperrt: SILVESTER,
      }),
    ).toContain(
      'Bei „Silvester“ (Do, 31.12.2026 · 18:00 Uhr) darf dieses Konto den Ablauf nicht sehen',
    );
  });

  it('kein Termin gefunden: Zeitraum und mögliches Recht', () => {
    expect(ohne({ naechster: null, nurErledigte: false, gesperrt: null })).toContain(
      'In den nächsten 14 Tagen kein Termin gefunden',
    );
  });

  it('nur abgesagte oder vorbeie Termine: nicht „kein Termin gefunden“', () => {
    expect(ohne({ naechster: null, nurErledigte: true, gesperrt: null })).toBe(
      'Die nächsten geprüften Termine sind abgesagt oder vorbei. Geschaut wird nur auf die nächsten 3 Termine. Geprüft um 09:52.',
    );
  });

  it('gescheitertes Lesen geht vor „kein Termin“', () => {
    const z = standZeilen(
      basis({ termin: null, abgleich: { zeit: ZEIT, ok: false, text: 'ChurchTools weg' } }),
      ZONE,
    );
    expect(z[2]).toMatchObject({ text: 'um 09:52: ChurchTools weg', etikett: { farbe: 'rot' } });
  });

  it('pausiert: blau, mit Grund und Zahl der wartenden Änderungen', () => {
    const z = standZeilen(basis({ pause: ['live-ansicht', 'playlist-live'], offen: 2 }), ZONE);
    expect(z[2].etikett).toEqual({ text: 'pausiert', farbe: 'blau' });
    expect(z[2].text).toBe(
      'Abgleich pausiert – die Live-Ansicht läuft und die Playlist ist in ProPresenter live · 2 Änderungen warten (Knopf im Dienstplaner)',
    );
    expect(standZeilen(basis({ pause: ['live-ansicht'], offen: 1 }), ZONE)[2].text).toContain(
      '1 Änderung wartet',
    );
  });
});

describe('gesamtEtikett', () => {
  const zeile = (farbe: StandZeile['etikett']['farbe']): StandZeile => ({
    titel: '',
    text: '',
    etikett: { text: '', farbe },
  });
  it('rot vor gelb vor grün; blau und grau gelten als „läuft“', () => {
    expect(gesamtEtikett([zeile('gelb'), zeile('rot')]).farbe).toBe('rot');
    expect(gesamtEtikett([zeile('gruen'), zeile('gelb')]).farbe).toBe('gelb');
    expect(gesamtEtikett([zeile('gruen'), zeile('blau'), zeile('grau')])).toEqual({
      text: 'läuft',
      farbe: 'gruen',
    });
  });
});
