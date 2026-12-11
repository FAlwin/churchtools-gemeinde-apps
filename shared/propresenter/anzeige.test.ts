import { describe, expect, it } from 'vitest';
import type { Wert } from '../ct/modulDaten';
import { auftragText, rechnerText, VERBUNDEN_MS, type Auftrag, type Rechner } from './ablage';
import {
  AUFTRAG_GILT_MS,
  bandKnopf,
  bandStand,
  bandZuruecknehmen,
  QUITTUNG_ZEIGEN_MS,
  rechnerAnzeige,
} from './anzeige';

// Die Werte entstehen immer über die Erzeuger der Brücke bzw. des Dienstplaners (`rechnerText`, `auftragText`) – nie als Literal.
const T = 397;
const JETZT = Date.parse('2026-12-13T10:30:00Z');
const K1 = '3f2a9c1e-7b4d-4e2a-9f10-0a1b2c3d4e5f';
const K2 = 'b0b0b0b0-1111-4222-8333-444455556666';
let id = 0;
const wert = (value: string): Wert => ({ id: ++id, dataCategoryId: 148, value });

const rechner = (teil: Partial<Rechner> = {}): Wert =>
  wert(
    rechnerText({
      kennung: K1,
      name: 'Mac-mini-von-ECG',
      zeit: JETZT - 20_000,
      version: { bruecke: '0.1.0', pp: 'ProPresenter 22' },
      termin: { id: T, playlist: '13.12.2026' },
      abgleich: { zeit: JETZT - 60_000, ok: true },
      pause: [],
      offen: [],
      quittung: null,
      ...teil,
    }),
  );

const auftrag = (teil: Partial<Auftrag> = {}): Wert =>
  wert(
    auftragText({
      terminId: T,
      id: 'a-1',
      wer: { personId: 1, name: 'Alwin' },
      zeit: JETZT - 5_000,
      ...teil,
    }),
  );

const pausiert = { pause: ['live-ansicht' as const], offen: ['neu: Kinder segnen'] };

describe('rechnerAnzeige', () => {
  it('ohne Lebenszeichen leer – nicht eingerichtet', () => {
    expect(rechnerAnzeige([auftrag(), wert('fremd')], JETZT)).toEqual([]);
  });

  it('verbunden, pausiert, meldet sich nicht – nach Name sortiert', () => {
    const liste = rechnerAnzeige(
      [
        rechner({ name: 'Zweiter', kennung: K2, zeit: JETZT - VERBUNDEN_MS - 1 }),
        rechner({ name: 'Bühne', ...pausiert }),
      ],
      JETZT,
    );
    expect(liste.map((x) => [x.rechner.name, x.zustand])).toEqual([
      ['Bühne', 'pausiert'],
      ['Zweiter', 'meldet-sich-nicht'],
    ]);
    expect(rechnerAnzeige([rechner()], JETZT)[0]?.zustand).toBe('verbunden');
  });

  it('eine pausierte Brücke, die sich nicht meldet, gilt als „meldet sich nicht“', () => {
    expect(
      rechnerAnzeige([rechner({ ...pausiert, zeit: JETZT - VERBUNDEN_MS })], JETZT)[0]?.zustand,
    ).toBe('meldet-sich-nicht');
  });
});

describe('bandStand', () => {
  it('nichts, solange nicht pausiert oder nichts offen', () => {
    expect(bandStand([rechner()], T, JETZT).art).toBe('keins');
    expect(bandStand([rechner({ pause: ['live-ansicht'] })], T, JETZT).art).toBe('keins');
    expect(bandStand([rechner({ offen: ['neu: x'] })], T, JETZT).art).toBe('keins');
  });

  it('offen: pausiert mit Änderungen – genau die Texte der Brücke, vereinigt über alle Rechner', () => {
    const s = bandStand(
      [
        rechner({ ...pausiert, offen: ['neu: Kinder segnen', 'entfernt: Test'] }),
        rechner({
          kennung: K2,
          name: 'Zweiter',
          pause: ['playlist-live'],
          offen: ['entfernt: Test', 'geändert: A → B'],
        }),
      ],
      T,
      JETZT,
    );
    expect(s).toMatchObject({
      art: 'offen',
      offen: ['neu: Kinder segnen', 'entfernt: Test', 'geändert: A → B'],
      gruende: ['live-ansicht', 'playlist-live'],
    });
    expect(bandKnopf(s)).toBe(true);
  });

  it('offen nur von verbundenen Brücken und nur an ihrem Termin', () => {
    expect(bandStand([rechner({ ...pausiert, zeit: JETZT - VERBUNDEN_MS })], T, JETZT).art).toBe(
      'keins',
    );
    expect(bandStand([rechner({ ...pausiert })], 999, JETZT).art).toBe('keins');
  });

  it('unterwegs: Auftrag liegt, Brücke hat ihn noch nicht quittiert', () => {
    const s = bandStand([rechner(pausiert), auftrag()], T, JETZT);
    expect(s.art).toBe('unterwegs');
    expect(bandKnopf(s)).toBe(false);
    expect(bandZuruecknehmen(s)).toBe(true);
  });

  it('erledigt: Quittung auf genau diesen Auftrag – mit Zeit', () => {
    const s = bandStand(
      [
        rechner({ quittung: { auftrag: 'a-1', ergebnis: 'erledigt', zeit: JETZT - 2_000 } }),
        auftrag(),
      ],
      T,
      JETZT,
    );
    expect(s).toMatchObject({ art: 'erledigt', zeit: JETZT - 2_000 });
    expect(bandZuruecknehmen(s)).toBe(false);
  });

  it('eine Quittung auf einen älteren Auftrag zählt nicht – unterwegs', () => {
    const s = bandStand(
      [
        rechner({ quittung: { auftrag: 'alt', ergebnis: 'erledigt', zeit: JETZT - 2_000 } }),
        auftrag(),
      ],
      T,
      JETZT,
    );
    expect(s.art).toBe('unterwegs');
  });

  it('erledigt verschwindet nach der Anzeigezeit – und weicht neuen offenen Änderungen sofort', () => {
    const q = { auftrag: 'a-1', ergebnis: 'erledigt' as const, zeit: JETZT - 2_000 };
    expect(
      bandStand([rechner({ quittung: q }), auftrag()], T, JETZT + QUITTUNG_ZEIGEN_MS).art,
    ).toBe('keins');
    expect(bandStand([rechner({ ...pausiert, quittung: q }), auftrag()], T, JETZT).art).toBe(
      'offen',
    );
  });

  it('fehlgeschlagen mit Text – Knopf wieder möglich, nach der Anzeigezeit vorbei', () => {
    const q = {
      auftrag: 'a-1',
      ergebnis: 'fehlgeschlagen' as const,
      zeit: JETZT - 2_000,
      text: 'ProPresenter antwortet nicht',
    };
    const s = bandStand([rechner({ quittung: q }), auftrag()], T, JETZT);
    expect(s).toMatchObject({ art: 'fehlgeschlagen', text: 'ProPresenter antwortet nicht' });
    expect(bandKnopf(s)).toBe(true);
    expect(
      bandStand([rechner({ quittung: q }), auftrag()], T, JETZT + QUITTUNG_ZEIGEN_MS).art,
    ).toBe('keins');
  });

  it('meldet sich nicht: Auftrag bleibt liegen, zurücknehmen geht', () => {
    const seit = JETZT - VERBUNDEN_MS - 60_000;
    const s = bandStand([rechner({ zeit: seit }), auftrag()], T, JETZT);
    expect(s).toMatchObject({ art: 'meldet-sich-nicht', seit });
    expect(bandZuruecknehmen(s)).toBe(true);
  });

  it('zwei Brücken: fehlgeschlagen vor „meldet sich nicht“ vor unterwegs vor erledigt', () => {
    const erledigt = { auftrag: 'a-1', ergebnis: 'erledigt' as const, zeit: JETZT - 1_000 };
    const zweite = (teil: Partial<Rechner>) => rechner({ kennung: K2, name: 'Zweiter', ...teil });
    expect(bandStand([rechner({ quittung: erledigt }), zweite({}), auftrag()], T, JETZT).art).toBe(
      'unterwegs',
    );
    expect(
      bandStand(
        [rechner({ quittung: erledigt }), zweite({ zeit: JETZT - VERBUNDEN_MS }), auftrag()],
        T,
        JETZT,
      ).art,
    ).toBe('meldet-sich-nicht');
    expect(
      bandStand(
        [
          rechner({ zeit: JETZT - VERBUNDEN_MS }),
          zweite({ quittung: { ...erledigt, ergebnis: 'fehlgeschlagen', text: 'x' } }),
          auftrag(),
        ],
        T,
        JETZT,
      ).art,
    ).toBe('fehlgeschlagen');
    expect(
      bandStand(
        [rechner({ quittung: erledigt }), zweite({ quittung: erledigt }), auftrag()],
        T,
        JETZT,
      ).art,
    ).toBe('erledigt');
  });

  it('keine Brücke an diesem Termin: Auftrag liegt, niemand holt ihn ab', () => {
    const s = bandStand([rechner({ termin: { id: 1, playlist: null } }), auftrag()], T, JETZT);
    expect(s.art).toBe('keine-bruecke');
    expect(bandZuruecknehmen(s)).toBe(true);
    expect(bandStand([auftrag()], T, JETZT).art).toBe('keine-bruecke');
  });

  it('ein alter Auftrag zählt nicht mehr', () => {
    expect(
      bandStand([rechner(pausiert), auftrag({ zeit: JETZT - AUFTRAG_GILT_MS - 1 })], T, JETZT).art,
    ).toBe('offen');
    expect(bandStand([auftrag({ zeit: JETZT - AUFTRAG_GILT_MS - 1 })], T, JETZT).art).toBe('keins');
  });

  it('der Auftrag eines anderen Termins zählt nicht', () => {
    expect(bandStand([rechner(pausiert), auftrag({ terminId: 1 })], T, JETZT).art).toBe('offen');
  });
});
