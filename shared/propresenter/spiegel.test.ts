import { describe, expect, it } from 'vitest';
import type { Merkliste } from './ablage';
import { merkZuordnen, spiegelAus, spiegelText, type Sendung, type Spiegel } from './spiegel';
import type { PpEintrag } from './typen';

const KENNUNG = 'a1b2c3d4-0000-4000-8000-000000000001';
const eintrag = (uuid: string, name = uuid): PpEintrag =>
  ({ id: { uuid, name, index: 0 }, type: 'placeholder' }) as PpEintrag;
const merk = (uuids: string[], playlist = 'PL'): Merkliste => ({
  terminId: 397,
  kennung: KENNUNG,
  playlist,
  eintraege: uuids.map((uuid, i) => ({ uuid, key: `p:${i + 1}`, gesendet: 'placeholder' })),
});
const sendung = (n: number, playlist = 'PL'): Sendung => ({
  terminId: 397,
  kennung: KENNUNG,
  playlist,
  eintraege: Array.from({ length: n }, (_, i) => ({ key: `p:${i + 1}`, gesendet: 'placeholder' })),
});

describe('Format', () => {
  it('liest, was es schreibt – mit und ohne Sendung', () => {
    const s: Spiegel = { merk: merk(['A', 'B']), sendung: sendung(3) };
    expect(spiegelAus(spiegelText(s))).toEqual(s);
    expect(spiegelAus(spiegelText({ merk: null, sendung: null }))).toEqual({
      merk: null,
      sendung: null,
    });
  });

  it('übergeht Fremdes, Kaputtes und eine Merkliste in falscher Form', () => {
    expect(spiegelAus('{"kaputt":')).toBeNull();
    expect(spiegelAus('{"art":"anderes","fassung":1,"merk":null,"sendung":null}')).toBeNull();
    expect(
      spiegelAus('{"art":"bruecke-merkliste","fassung":1,"merk":{"x":1},"sendung":null}'),
    ).toBeNull();
  });
});

describe('merkZuordnen', () => {
  const sp = (m: Merkliste) => ({ merk: m, quelle: 'spiegel' as const });
  const ab = (m: Merkliste) => ({ merk: m, quelle: 'ablage' as const });

  it('nimmt die Liste, deren UUIDs in der Playlist stehen – der Spiegel vor der Ablage', () => {
    const items = [eintrag('N1'), eintrag('N2')];
    expect(
      merkZuordnen(items, 'PL', [sp(merk(['N1', 'N2'])), ab(merk(['A1', 'A2']))], null)?.quelle,
    ).toBe('spiegel');
    expect(
      merkZuordnen(items, 'PL', [sp(merk(['X1'])), ab(merk(['N1', 'N2']))], null)?.quelle,
    ).toBe('ablage');
    expect(
      merkZuordnen(items, 'PL', [sp(merk(['N1', 'N2'])), ab(merk(['N1', 'N2']))], null)?.quelle,
    ).toBe('spiegel');
  });

  it('reicht ein Treffer – ein gelöschter Eintrag sperrt nichts', () => {
    expect(merkZuordnen([eintrag('N2')], 'PL', [ab(merk(['N1', 'N2']))], null)?.quelle).toBe(
      'ablage',
    );
  });

  it('zählt Treffer: bei zwei passenden gewinnt die mit mehr', () => {
    const items = [eintrag('N1'), eintrag('N2')];
    expect(
      merkZuordnen(items, 'PL', [sp(merk(['N1', 'Z'])), ab(merk(['N1', 'N2']))], null)?.quelle,
    ).toBe('ablage');
  });

  it('ordnet ohne Treffer der Reihe nach aus der Sendung zu, wenn die Zahl passt', () => {
    const z = merkZuordnen(
      [eintrag('N1', 'Lied'), eintrag('N2', 'Lied')],
      'PL',
      [ab(merk(['A1']))],
      sendung(2),
    );
    expect(z?.quelle).toBe('sendung');
    expect(z?.merk.eintraege).toEqual([
      { uuid: 'N1', key: 'p:1', gesendet: 'placeholder' },
      { uuid: 'N2', key: 'p:2', gesendet: 'placeholder' },
    ]);
  });

  it('nimmt keine Sendung einer anderen Playlist und keine Liste einer anderen Playlist', () => {
    expect(merkZuordnen([eintrag('N1')], 'PL', [ab(merk(['A1']))], sendung(1, 'ALT'))).toBeNull();
    expect(merkZuordnen([eintrag('N1')], 'PL', [ab(merk(['N1'], 'ALT'))], null)).toBeNull();
  });

  it('leere Playlist: nichts zu verdoppeln – die erste Liste gilt', () => {
    expect(merkZuordnen([], 'PL', [ab(merk(['A1']))], sendung(3))?.quelle).toBe('ablage');
  });

  it('leere Liste: alles in der Playlist ist fremd, solange seitdem nichts geschickt wurde', () => {
    expect(merkZuordnen([eintrag('OP')], 'PL', [ab(merk([]))], null)?.quelle).toBe('ablage');
    expect(merkZuordnen([eintrag('OP')], 'PL', [ab(merk([]))], sendung(3))).toBeNull();
  });

  it('sonst nicht zuzuordnen', () => {
    expect(
      merkZuordnen([eintrag('N1'), eintrag('OP')], 'PL', [ab(merk(['A1']))], sendung(1)),
    ).toBeNull();
  });
});
