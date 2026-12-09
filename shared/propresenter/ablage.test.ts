import { describe, expect, it } from 'vitest';
import { MAX_ZEICHEN, type Wert } from '../ct/modulDaten';
import {
  auftragAus,
  auftragOffen,
  auftragStand,
  auftragText,
  auftragVon,
  FEHLER_ZEICHEN,
  istKennung,
  merkAus,
  merkText,
  merkVon,
  neueKennung,
  OFFEN_HOECHSTENS,
  rechnerAus,
  rechnerListe,
  rechnerText,
  verbunden,
  VERBUNDEN_MS,
  type Auftrag,
  type Merkliste,
  type Rechner,
} from './ablage';
import { punktSchluessel } from './typen';

const K = '3f2a9c1e-7b4d-4e2a-9f10-0a1b2c3d4e5f';
const K2 = 'b0b0b0b0-1111-4222-8333-444455556666';
const T0 = Date.parse('2026-12-13T09:00:00Z');
let id = 0;
const wert = (value: string): Wert => ({ id: ++id, dataCategoryId: 7, value });

const rechner = (teil: Partial<Rechner> = {}): Rechner => ({
  kennung: K,
  name: 'Bühne-Mac',
  zeit: T0,
  version: { bruecke: '0.1.0', pp: '21.2' },
  termin: { id: 397, playlist: '13.12.2026' },
  abgleich: { zeit: T0, ok: true },
  pause: [],
  offen: [],
  quittung: null,
  ...teil,
});

const merk = (n: number, teil: Partial<Merkliste> = {}): Merkliste => ({
  terminId: 397,
  kennung: K,
  playlist: 'PL-UUID',
  eintraege: Array.from({ length: n }, (_, i) => ({
    uuid: `00000000-0000-4000-8000-${String(i).padStart(12, '0')}`,
    key: i === 0 ? 'h:vor' : punktSchluessel(100_000 + i),
    gesendet: 'placeholder',
  })),
  ...teil,
});

const auftrag = (teil: Partial<Auftrag> = {}): Auftrag => ({
  terminId: 397,
  id: 'a-1',
  wer: { personId: 5, name: 'Alwin' },
  zeit: T0,
  ...teil,
});

describe('Kennung des Rechners', () => {
  it('eine neue Kennung ist gültig, Namen aus ProPresenter sind es nicht', () => {
    expect(istKennung(neueKennung())).toBe(true);
    expect(istKennung('Bühne-Mac')).toBe(false);
    expect(istKennung('kurz')).toBe(false);
  });
});

describe('Lebenszeichen', () => {
  it('hin und zurück unverändert', () => {
    const r = rechner({ pause: ['playlist-live'], offen: ['Lied: Treu neu'] });
    expect(rechnerAus(wert(rechnerText(r)))).toEqual(r);
  });

  it('fremde Werte, andere Fassung, kaputtes JSON und falsche Kennung zählen nicht', () => {
    expect(rechnerAus(wert('{"art":"dienstplaner-live-verlauf","fassung":1}'))).toBeNull();
    expect(
      rechnerAus(wert(rechnerText(rechner()).replace('"fassung":1', '"fassung":2'))),
    ).toBeNull();
    expect(rechnerAus(wert('{kaputt'))).toBeNull();
    expect(rechnerAus(wert(rechnerText(rechner({ kennung: 'Bühne' }))))).toBeNull();
  });

  it('viele lange offene Änderungen werden gekürzt und passen in einen Wert', () => {
    const r = rechner({ offen: Array.from({ length: 500 }, (_, i) => `${i} ${'x'.repeat(500)}`) });
    const text = rechnerText(r);
    expect(text.length).toBeLessThanOrEqual(MAX_ZEICHEN);
    const zurueck = rechnerAus(wert(text));
    expect(zurueck?.offen).toHaveLength(OFFEN_HOECHSTENS);
    expect(zurueck?.offen[OFFEN_HOECHSTENS - 1]).toBe('… und 481 weitere');
  });

  it('lange Fehlertexte (HTML zu einem 502) werden gekürzt – das Lebenszeichen passt immer in einen Wert', () => {
    const lang = '<html>' + 'x'.repeat(50_000);
    const text = rechnerText(
      rechner({
        abgleich: { zeit: T0, ok: false, text: lang },
        quittung: { auftrag: 'a-1', ergebnis: 'fehlgeschlagen', zeit: T0, text: lang },
      }),
    );
    expect(text.length).toBeLessThanOrEqual(MAX_ZEICHEN);
    expect(rechnerAus(wert(text))?.abgleich?.text).toHaveLength(FEHLER_ZEICHEN);
  });

  it('auch wenn JSON die gekürzten Texte aufbläht (Steuerzeichen): dann ohne Texte, aber lesbar', () => {
    const roh = '\u0001'.repeat(FEHLER_ZEICHEN);
    const r = rechner({
      offen: Array.from({ length: 30 }, () => '\u0001'.repeat(200)),
      abgleich: { zeit: T0, ok: false, text: roh },
      quittung: { auftrag: 'a-1', ergebnis: 'fehlgeschlagen', zeit: T0, text: roh },
    });
    const text = rechnerText(r);
    expect(text.length).toBeLessThanOrEqual(MAX_ZEICHEN);
    const zurueck = rechnerAus(wert(text));
    expect(zurueck?.quittung).toMatchObject({
      auftrag: 'a-1',
      ergebnis: 'fehlgeschlagen',
      text: '',
    });
    expect(zurueck?.offen).toEqual(['30 offene Änderungen']);
  });

  it('je Kennung zählt der älteste Wert', () => {
    const a = wert(rechnerText(rechner({ name: 'erster' })));
    const b = wert(rechnerText(rechner({ name: 'zweiter' })));
    const c = wert(rechnerText(rechner({ kennung: K2 })));
    expect(rechnerListe([b, c, a]).map((x) => [x.rechner.kennung, x.rechner.name])).toEqual([
      [K, 'erster'],
      [K2, 'Bühne-Mac'],
    ]);
  });

  it('verbunden: Lebenszeichen jünger als 5 Minuten', () => {
    expect(verbunden(rechner(), T0 + VERBUNDEN_MS - 1)).toBe(true);
    expect(verbunden(rechner(), T0 + VERBUNDEN_MS)).toBe(false);
  });
});

describe('Merkliste', () => {
  it('hin und zurück unverändert, auch mit fremden Einträgen (Schlüssel null)', () => {
    const m = merk(3);
    m.eintraege.push({ uuid: 'fremd', key: null, gesendet: null });
    expect(merkAus(wert(merkText(m) as string))).toEqual(m);
  });

  it('ein großer Ablauf (120 Einträge) passt in einen Wert', () => {
    expect(merkText(merk(120))).not.toBeNull();
  });

  it('zu groß für einen Wert: null statt still gekürzt', () => {
    expect(merkText(merk(400))).toBeNull();
  });

  it('ein unbekannter Schlüssel macht den Wert unlesbar', () => {
    const t = (merkText(merk(2)) as string).replace('"h:vor"', '"x:1"');
    expect(merkAus(wert(t))).toBeNull();
  });

  it('gefunden wird die Merkliste dieses Termins UND dieses Rechners', () => {
    const fremderTermin = wert(merkText(merk(1, { terminId: 400 })) as string);
    const fremderRechner = wert(merkText(merk(1, { kennung: K2 })) as string);
    const unsere = wert(merkText(merk(2)) as string);
    const doppelt = wert(merkText(merk(5)) as string);
    const r = merkVon([doppelt, fremderTermin, fremderRechner, unsere], 397, K);
    expect(r?.wert).toBe(unsere);
    expect(merkVon([fremderTermin], 397, K)).toBeNull();
  });
});

describe('Auftrag und Quittung', () => {
  it('hin und zurück unverändert; fremde Werte zählen nicht', () => {
    expect(auftragAus(wert(auftragText(auftrag())))).toEqual(auftrag());
    expect(auftragAus(wert(rechnerText(rechner())))).toBeNull();
  });

  it('je Termin gilt der neueste Auftrag', () => {
    const alt = wert(auftragText(auftrag({ id: 'a-1', zeit: T0 })));
    const neu = wert(auftragText(auftrag({ id: 'a-2', zeit: T0 + 1000 })));
    const anderer = wert(auftragText(auftrag({ terminId: 400, id: 'a-3', zeit: T0 + 5000 })));
    expect(auftragVon([alt, anderer, neu], 397)?.auftrag.id).toBe('a-2');
    expect(auftragVon([neu, anderer, alt], 397)?.auftrag.id).toBe('a-2');
    expect(auftragVon([anderer], 397)).toBeNull();
  });

  it('offen, bis die Quittung genau diesen Auftrag nennt', () => {
    const q = { auftrag: 'a-1', ergebnis: 'erledigt' as const, zeit: T0 };
    expect(auftragOffen(auftrag(), rechner())).toBe(true);
    expect(auftragOffen(auftrag(), rechner({ quittung: q }))).toBe(false);
    expect(auftragOffen(auftrag({ id: 'a-2' }), rechner({ quittung: q }))).toBe(true);
  });

  it('ein Rechner auf einem anderen Termin hat zu diesem Auftrag keinen Stand', () => {
    expect(
      auftragStand(auftrag(), rechner({ termin: { id: 400, playlist: null } }), T0),
    ).toBeNull();
    expect(auftragStand(auftrag(), rechner({ termin: null }), T0)).toBeNull();
  });

  it('Stand: erledigt / fehlgeschlagen nur mit passender Quittung, sonst unterwegs oder „meldet sich nicht“', () => {
    const a = auftrag();
    expect(
      auftragStand(
        a,
        rechner({ quittung: { auftrag: 'a-1', ergebnis: 'erledigt', zeit: T0 + 9 } }),
        T0,
      ),
    ).toEqual({ stand: 'erledigt', zeit: T0 + 9 });
    expect(
      auftragStand(
        a,
        rechner({
          quittung: { auftrag: 'a-1', ergebnis: 'fehlgeschlagen', zeit: T0, text: 'PP aus' },
        }),
        T0,
      ),
    ).toEqual({ stand: 'fehlgeschlagen', zeit: T0, text: 'PP aus' });
    const alteQuittung = rechner({ quittung: { auftrag: 'a-0', ergebnis: 'erledigt', zeit: T0 } });
    expect(auftragStand(a, alteQuittung, T0 + 1000)).toEqual({ stand: 'unterwegs' });
    expect(auftragStand(a, alteQuittung, T0 + VERBUNDEN_MS)).toEqual({
      stand: 'meldet-sich-nicht',
      seit: T0,
    });
  });
});
