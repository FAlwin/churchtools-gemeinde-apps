import { describe, expect, it } from 'vitest';
import { liveStelleVon, mitschaltZiel, type MitschaltLage } from './mitschalten';
import { TERMIN, punkt } from './testdaten.testutil';

const kopf = punkt({ title: 'Teil 1', type: 'header' });
const a = punkt({ title: 'Begrüßung' });
const weg = punkt({ title: 'Weggelassen', startTimes: { [TERMIN]: null } });
const b = punkt({ title: 'Predigt' });
const items = [kopf, a, weg, b];

function lage(teil: Partial<MitschaltLage> = {}): MitschaltLage {
  return {
    eingeschaltet: true,
    meldung: { playlist: 'PL', item: 'UUID-B' },
    vorher: { playlist: 'PL', item: 'UUID-A' },
    sperreBis: 0,
    jetzt: 10_000,
    termintagAb: 0,
    terminId: TERMIN,
    playlist: {
      uuid: 'PL',
      terminId: TERMIN,
      merkliste: [
        { uuid: 'UUID-KOPF', key: `p:${kopf.id}`, gesendet: 'header' },
        { uuid: 'UUID-BEGINN', key: 'h:beginn', gesendet: 'header' },
        { uuid: 'UUID-A', key: `p:${a.id}`, gesendet: 'placeholder' },
        { uuid: 'UUID-B', key: `p:${b.id}`, gesendet: 'placeholder' },
        { uuid: 'UUID-FREMD', key: null, gesendet: null },
      ],
    },
    items,
    ctStelle: 1,
    ...teil,
  };
}

describe('liveStelleVon – wie die Live-Ansicht zählt', () => {
  it('ohne Überschriften, Weggelassenes mitgezählt', () => {
    expect(liveStelleVon(items, TERMIN, a.id)).toBe(1);
    expect(liveStelleVon(items, TERMIN, b.id)).toBe(3);
    expect(liveStelleVon(items, TERMIN, kopf.id)).toBe(0);
  });
});

describe('mitschaltZiel', () => {
  it('ein unserer Einträge geht live → seine Stelle', () => {
    expect(mitschaltZiel(lage())).toEqual({ stelle: 3 });
  });

  it.each([
    ['aus', { eingeschaltet: false }],
    ['startwert', { vorher: null }],
    ['unveraendert', { meldung: { playlist: 'PL', item: 'UUID-A' } }],
    ['nichts-live', { meldung: { playlist: 'PL', item: null } }],
    ['eigenes-schreiben', { sperreBis: 20_000 }],
    ['fremde-playlist', { meldung: { playlist: 'ANDERE', item: 'UUID-B' } }],
    ['fremde-playlist', { playlist: null }],
    ['kein-punkt', { meldung: { playlist: 'PL', item: 'UUID-FREMD' } }],
    ['kein-punkt', { meldung: { playlist: 'PL', item: 'UUID-BEGINN' } }],
    ['kein-punkt', { meldung: { playlist: 'PL', item: 'UUID-KOPF' } }],
    ['kein-punkt', { meldung: { playlist: 'PL', item: 'UNBEKANNT' } }],
    ['nicht-im-ablauf', { items: [kopf, a] }],
    ['vor-termintag', { termintagAb: 20_000 }],
    ['schon-dort', { ctStelle: 3 }],
  ] as [string, Partial<MitschaltLage>][])('nichts: %s', (grund, teil) => {
    expect(mitschaltZiel(lage(teil))).toEqual({ nichts: grund });
  });

  it('Playlist eines anderen Termins schaltet nicht', () => {
    const l = lage();
    expect(mitschaltZiel({ ...l, playlist: { ...l.playlist!, terminId: 999 } })).toEqual({
      nichts: 'anderer-termin',
    });
  });

  it('auch rückwärts', () => {
    expect(
      mitschaltZiel(
        lage({
          meldung: { playlist: 'PL', item: 'UUID-A' },
          vorher: { playlist: 'PL', item: 'UUID-B' },
          ctStelle: 3,
        }),
      ),
    ).toEqual({
      stelle: 1,
    });
  });
});
