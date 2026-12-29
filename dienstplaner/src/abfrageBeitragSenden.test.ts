import { describe, expect, it, vi } from 'vitest';
import { ApiError } from '@ui/ct/fehler';
import { ChurchToolsBremst, KeinSpeicherRecht } from '@ui/ct/verbindung';
import type { CtPort } from '@shared/ct/gruppenart';
import { beitragAnschluss } from './abfrageBeitragSenden';

const BEITRAG = { titel: ' Titel ', text: 'Zeile 1\nZeile 2 ' };

function port(
  o: { post?: () => Promise<unknown>; lesen?: (pfad: string) => Promise<unknown> } = {},
) {
  const schicken = vi.fn<CtPort['schicken']>(() =>
    (o.post ?? (() => Promise.resolve({ id: 19 })))(),
  );
  const holen = vi.fn((pfad: string) => (o.lesen ?? (() => Promise.resolve({ id: 19 })))(pfad));
  return {
    schicken,
    holen,
    a: beitragAnschluss({ holen: holen as CtPort['holen'], schicken }, () => [7, 9]),
  };
}
const wirft = (e: Error) => () => Promise.reject(e);

describe('veroeffentlichen', () => {
  it('schickt den gemessenen Rumpf, liest nach und meldet erst dann Erfolg', async () => {
    const p = port();
    expect(await p.a.veroeffentlichen(7, BEITRAG)).toEqual({ art: 'da' });
    expect(p.schicken).toHaveBeenCalledExactlyOnceWith('/posts', 'POST', {
      groupId: 7,
      title: 'Titel',
      content: 'Zeile 1\nZeile 2',
      visibility: 'group_intern',
      commentsActive: false,
    });
    expect(p.holen).toHaveBeenCalledWith('/posts/19');
  });

  it.each([
    ['403 ohne Recht', new KeinSpeicherRecht('Kein Recht.'), 'nicht'],
    ['400', new ApiError(400, 'Ungültig.'), 'nicht'],
    ['403 ohne ChurchTools-Rumpf (Proxy)', new ApiError(403, 'Proxy'), 'unklar'],
    ['500', new ApiError(500, 'kaputt'), 'unklar'],
    ['Zeitgrenze', new ApiError(504, 'Zeit'), 'unklar'],
    ['Netz', new TypeError('Failed to fetch'), 'unklar'],
  ])('%s → %s, ohne zweiten Versuch', async (_n, fehler, art) => {
    const p = port({ post: wirft(fehler) });
    expect(await p.a.veroeffentlichen(7, BEITRAG)).toMatchObject({ art });
    expect(p.schicken).toHaveBeenCalledTimes(1);
  });

  it('429 → sicher nicht veröffentlicht, als gebremst gemeldet', async () => {
    const p = port({ post: wirft(new ChurchToolsBremst(60_000)) });
    expect(await p.a.veroeffentlichen(7, BEITRAG)).toMatchObject({ art: 'nicht', gebremst: true });
    expect(p.schicken).toHaveBeenCalledTimes(1);
  });

  it('Antwort ohne Nummer → unklar', async () => {
    const p = port({ post: () => Promise.resolve(null) });
    expect(await p.a.veroeffentlichen(7, BEITRAG)).toMatchObject({ art: 'unklar' });
    expect(p.holen).not.toHaveBeenCalled();
  });

  it.each([
    ['Nachlesen scheitert', wirft(new ApiError(404, 'weg'))],
    ['Nachlesen gebremst', wirft(new ChurchToolsBremst(1000))],
    ['Nachlesen leer', () => Promise.resolve(null)],
    ['Nachlesen mit anderem Beitrag', () => Promise.resolve({ id: 1 })],
  ])('%s → unklar, kein Erfolg', async (_n, lesen) => {
    const p = port({ lesen });
    expect(await p.a.veroeffentlichen(7, BEITRAG)).toMatchObject({ art: 'unklar' });
    expect(p.schicken).toHaveBeenCalledTimes(1);
  });
});

describe('gruppen', () => {
  it('je Gruppe Name und Recht; Lesefehler ist „unklar“, nicht „kein Recht“', async () => {
    const p = port({
      lesen: (pfad) => {
        if (pfad === '/groups/7') return Promise.resolve({ name: 'Technik' });
        if (pfad === '/permissions/internal/groups/7')
          return Promise.resolve({ churchdb: { '+create post group intern': true } });
        return Promise.reject(new ApiError(503, 'weg'));
      },
    });
    expect(await p.a.gruppen(3)).toEqual([
      { id: 7, name: 'Technik', recht: 'ja' },
      { id: 9, name: 'Gruppe 9', recht: 'unklar' },
    ]);
    expect(p.schicken).not.toHaveBeenCalled();
  });
});
