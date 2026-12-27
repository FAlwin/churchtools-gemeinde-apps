import { describe, expect, it } from 'vitest';
import { liveListe } from '@shared/ct/liveAgenda';
import { ablaufZeileAus } from '@shared/ct/ablaufZeile';
import type { CtAgendaItem } from '@shared/ct/typen';
import type { AgendaItem } from '@shared/types/index';
import { blattAblauf } from './blattAblauf';
import { stelleFuer } from './liveBlatt';

const EVENT = 7;
const roh = (id: number, o: Partial<CtAgendaItem> = {}): CtAgendaItem => ({
  id,
  title: `Punkt ${id}`,
  type: 'normal',
  startTimes: {},
  ...o,
});
const lied = (id: number, titel: string): CtAgendaItem =>
  roh(id, { title: 'Lied', type: 'song', song: { songId: 5, title: titel } as never });
const zeilen = (items: CtAgendaItem[]) =>
  items.map((i) => ablaufZeileAus(i, EVENT, 'Europe/Berlin') as unknown as AgendaItem);

const ROH = [
  roh(1, { type: 'header' }),
  roh(2, { title: 'Gebet' }),
  lied(3, 'Treu'),
  roh(4, { startTimes: { [EVENT]: null } }),
  { ...lied(5, 'Weggelassen'), startTimes: { [EVENT]: null } as never },
  lied(6, 'Treu'),
];

describe('Ablauf am Liedblatt', () => {
  it('zeigt dieselben Punkte wie die Live-Liste (ohne Überschriften und Weggelassenes)', () => {
    expect(blattAblauf(zeilen(ROH)).punkte.map((p) => p.id)).toEqual(
      liveListe(ROH, EVENT)
        .filter((p) => !p.weggelassen)
        .map((p) => p.id),
    );
  });

  it('nennt Lieder beim Liednamen und alles andere beim Titel', () => {
    expect(blattAblauf(zeilen(ROH)).punkte.map((p) => p.name)).toEqual(['Gebet', 'Treu', 'Treu']);
  });

  it('führt für die Seiten ALLE Lieder, auch weggelassene – sonst verrutschen die Stellen', () => {
    expect(blattAblauf(zeilen(ROH)).lieder).toEqual([3, 5, 6]);
  });

  it('zeigt keine Platzhalter für gelöschte Punkte', () => {
    const weg = { id: 9, title: 'weg', type: null, song: null, removed: true } as AgendaItem;
    expect(blattAblauf([weg]).punkte).toEqual([]);
  });
});

describe('stelleFuer – über die Punkt-ID', () => {
  // Dasselbe Lied an Punkt 3 (Seite 0) und 6 (Seite 2), dazwischen ein anderes.
  const punktJeSeite = [3, 5, 6];
  const lage = { links: 0, aktiv: 0, maxLinks: 1, punktJeSeite };

  it('springt zum zweiten Vorkommen desselben Lieds, nicht zum ersten', () => {
    expect(stelleFuer(lage, 6, false)).toEqual({ links: 1, aktiv: 2 });
  });

  it('wählt im Querformat nur, was schon rechts zu sehen ist', () => {
    expect(stelleFuer(lage, 5, false)).toEqual({ links: 0, aktiv: 1 });
  });

  it('beim Scrollen zählt nur die gewählte Seite', () => {
    expect(stelleFuer(lage, 5, true)).toEqual({ links: 1, aktiv: 1 });
  });

  it('ein Punkt ohne Blatt hat keine Stelle', () => {
    expect(stelleFuer(lage, 2, false)).toBeNull();
  });
});
