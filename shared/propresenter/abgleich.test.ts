import { describe, expect, it } from 'vitest';
import { abgleichPause, liveAnsichtLaeuft, type AbgleichLage } from './abgleich';
import { TERMIN, punkt } from './testdaten.testutil';

const items = [
  punkt({ title: 'Teil', type: 'header' }),
  punkt({ title: 'A' }),
  punkt({ title: 'B' }),
];

const lage = (teil: Partial<AbgleichLage> = {}): AbgleichLage => ({
  ctStelle: null,
  items,
  terminId: TERMIN,
  playlistLive: false,
  playlistLeer: false,
  knopf: false,
  ...teil,
});

describe('liveAnsichtLaeuft', () => {
  it('nur auf einem Punkt – nicht gestartet und Ende zählen nicht', () => {
    expect([null, 0, 1, 2, 3].map((s) => liveAnsichtLaeuft(s, items, TERMIN))).toEqual([
      false,
      false,
      true,
      true,
      false,
    ]);
  });
});

describe('abgleichPause', () => {
  it('nichts läuft: schreiben', () => {
    expect(abgleichPause(lage())).toEqual([]);
  });

  it('Ablauf geändert, während live: pausiert, mit beiden Gründen (§11)', () => {
    expect(abgleichPause(lage({ ctStelle: 1, playlistLive: true }))).toEqual([
      'playlist-live',
      'live-ansicht',
    ]);
  });

  it('nur die Live-Ansicht läuft: pausiert', () => {
    expect(abgleichPause(lage({ ctStelle: 2 }))).toEqual(['live-ansicht']);
  });

  it('leere Playlist während der Live-Ansicht: das erste Befüllen geht immer (Fund 07.12., §11)', () => {
    expect(abgleichPause(lage({ ctStelle: 1, playlistLive: true, playlistLeer: true }))).toEqual(
      [],
    );
  });

  it('Knopf „In ProPresenter aktualisieren“: schreibt trotz Pause', () => {
    expect(abgleichPause(lage({ ctStelle: 1, playlistLive: true, knopf: true }))).toEqual([]);
  });
});
