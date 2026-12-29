import { describe, expect, it } from 'vitest';
import type { LivePunkt } from '@shared/ct/liveAgenda';
import { blattSicht } from '@shared/live/blaettern';
import { liedZuLive, liveBand, stelleNachUmbau, weiterSchritt } from './liveBlatt';

/** Begrüßung · A · Gebet · B · C (ohne Dauer, hängt an B) · D · Segen. Lieder haben die IDs 2, 4, 5, 6. */
const p = (id: number, title: string, lied = false, dauerSek = 60): LivePunkt => ({
  id,
  title: lied ? 'Lied' : title,
  dauerSek,
  liedOhneDauer: lied && dauerSek === 0,
  lied,
  ...(lied ? { liedId: 7, liedName: title } : {}), // dieselbe Lied-ID überall: gezählt wird der Punkt
  weggelassen: false,
  planBeginn: null,
  vorBeginn: false,
});
const LISTE = [
  p(1, 'Begrüßung'),
  p(2, 'A', true),
  p(3, 'Gebet'),
  p(4, 'B', true),
  p(5, 'C', true, 0),
  p(6, 'D', true),
  p(7, 'Segen'),
];
const LIEDER = new Set([2, 4, 5, 6]);
const JETZT = Date.parse('2026-12-13T10:00:00Z');
const sicht = (stelle: number, liste = LISTE) =>
  blattSicht({
    liste,
    stand: { stelle, seit: stelle ? JETZT - 60_000 : null, zusatzSek: 0, serverZeit: JETZT },
    betriebsart: 'klicken',
    jetzt: JETZT,
    tag: '2026-12-13',
    zeitzone: 'Europe/Berlin',
  });
const hoch = (links: number, seiten = [2, 4, 5, 6]) => ({
  links,
  aktiv: links,
  maxLinks: seiten.length - 1,
  punktJeSeite: seiten,
});
const quer = (links: number, aktiv = links, seiten = [2, 4, 5, 6]) => ({
  links,
  aktiv,
  maxLinks: seiten.length - 2,
  punktJeSeite: seiten,
});
const schritt = (lage: ReturnType<typeof hoch>, stelle: number) => {
  const s = weiterSchritt(lage, LISTE, sicht(stelle));
  return s && { ...s.nach, ziel: s.ziel?.id ?? null };
};

describe('weiterSchritt', () => {
  it('vom laufenden Lied weiter: genau ein Punkt, das Blatt geht zum nächsten Lied', () => {
    expect(schritt(hoch(0), 2)).toEqual({ links: 1, aktiv: 1, ziel: 3 });
  });
  it('innerhalb eines Lieds mit mehreren Seiten schaltet nichts', () => {
    expect(schritt(hoch(0, [2, 2, 4]), 2)).toEqual({ links: 1, aktiv: 1, ziel: null });
    expect(schritt(hoch(1, [2, 2, 4]), 2)).toEqual({ links: 2, aktiv: 2, ziel: 3 });
  });
  it('ein Lied, das nicht läuft, bewegt nur das Blatt', () => {
    expect(schritt(hoch(1), 2)).toEqual({ links: 2, aktiv: 2, ziel: null });
    expect(schritt(hoch(0), 0)).toEqual({ links: 1, aktiv: 1, ziel: null });
  });
  it('Lied ohne Dauer gehört zum Punkt davor: erst danach schaltet es', () => {
    expect(schritt(hoch(1), 4)).toEqual({ links: 2, aktiv: 2, ziel: null });
    expect(schritt(hoch(2), 4)).toEqual({ links: 3, aktiv: 3, ziel: 6 });
  });
  it('hochkant nach dem letzten Lied noch auf den Segen, dann ist Schluss', () => {
    expect(schritt(hoch(3), 6)).toEqual({ links: 3, aktiv: 3, ziel: 7 });
    expect(schritt(hoch(3), 7)).toBeNull();
  });
  it('quer zählt das linke Lied, auch wenn das rechte angetippt ist', () => {
    expect(schritt(quer(0, 1), 2)).toEqual({ links: 1, aktiv: 1, ziel: 3 });
    expect(schritt(quer(0, 1), 4)).toEqual({ links: 1, aktiv: 1, ziel: null });
  });
  it('quer, letztes Paar: Das Blatt bleibt, die Markierung springt nach rechts, dann der Segen', () => {
    const paar = [2, 4, 6]; // B | D
    expect(schritt(quer(1, 1, paar), 4)).toEqual({ links: 1, aktiv: 2, ziel: 6 });
    expect(schritt(quer(1, 2, paar), 4)).toEqual({ links: 1, aktiv: 2, ziel: 6 });
    expect(schritt(quer(1, 2, paar), 6)).toEqual({ links: 1, aktiv: 2, ziel: 7 });
    expect(schritt(quer(1, 1, paar), 6)).toEqual({ links: 1, aktiv: 2, ziel: 7 });
    expect(schritt(quer(1, 2, paar), 7)).toBeNull();
  });
  it('quer, letztes Paar aus einem Block: erst wandert die Markierung, dann schaltet es', () => {
    const paar = [2, 4, 5]; // B | C ohne Dauer
    expect(schritt(quer(1, 1, paar), 4)).toEqual({ links: 1, aktiv: 2, ziel: null });
    expect(schritt(quer(1, 2, paar), 4)).toEqual({ links: 1, aktiv: 2, ziel: 6 });
  });
  it('quer, letztes Lied über beide Seiten: gleich auf den Punkt danach', () => {
    expect(schritt(quer(1, 1, [4, 6, 6]), 6)).toEqual({ links: 1, aktiv: 1, ziel: 7 });
  });
});

describe('liedZuLive', () => {
  it('laufendes Lied, sonst das nächste, am Ende das letzte', () => {
    expect([2, 3, 4, 7].map((s) => liedZuLive(LISTE, sicht(s), LIEDER))).toEqual([2, 4, 4, 6]);
  });
});

describe('liveBand', () => {
  const band = (stelle: number, sichtbar: number[], scrollen = false) =>
    liveBand({
      liste: LISTE,
      sicht: sicht(stelle),
      sichtbar: new Set(sichtbar),
      gewaehlt: sichtbar[0],
      mitBlatt: LIEDER,
      scrollen,
    });

  it('kein Band, solange das laufende Lied (oder eines aus seinem Block) zu sehen ist', () => {
    expect(band(2, [2])).toBeNull();
    expect(band(4, [5])).toBeNull();
    expect(band(4, [2, 4])).toBeNull();
  });
  it('Gebet: „Jetzt“, mit dem nächsten Lied als Weiter', () => {
    expect(band(3, [4])).toMatchObject({ art: 'jetzt', name: 'Gebet', liedBeginnt: true });
    expect(band(7, [6])).toMatchObject({ art: 'jetzt', name: 'Segen', weiter: null });
  });
  it('ein anderes Lied: „Du schaust nur“, mit dem Weg zurück und „Live hierher“', () => {
    expect(band(2, [6])).toMatchObject({ art: 'schaust', laeuft: 'A', zu: 2, hierher: { id: 6 } });
    // Ein Lied ohne Dauer hängt am Punkt davor.
    expect(band(2, [5])).toMatchObject({ art: 'schaust', hierher: { id: 4 } });
  });
  it('beim Scrollen zählt auch das nächste Lied noch als dabei – beim Blättern nicht', () => {
    expect(band(2, [4], true)).toBeNull();
    expect(band(2, [4])).toMatchObject({ art: 'schaust' });
    expect(band(2, [6], true)).toMatchObject({ art: 'schaust' });
    // Beim Gebet liegt beim Scrollen oft noch das Lied davor auf.
    expect(band(3, [2], true)).toMatchObject({ art: 'jetzt' });
  });
  it('nicht gestartet, Ende und ein alter Start haben ihr eigenes Band', () => {
    expect(band(0, [2])).toMatchObject({ art: 'nicht-gestartet', ziel: { id: 1 } });
    expect(band(8, [2])).toEqual({ art: 'ende' });
    const alt = { ...sicht(2), art: 'alter-start' as const };
    expect(
      liveBand({
        liste: LISTE,
        sicht: alt,
        sichtbar: new Set([2]),
        gewaehlt: 2,
        mitBlatt: LIEDER,
        scrollen: false,
      }),
    ).toEqual({ art: 'alter-start', name: 'A' });
  });
});

describe('stelleNachUmbau', () => {
  const seiten = (...n: number[]) =>
    n.flatMap((anzahl, songIdx) =>
      Array.from({ length: anzahl }, (_, localPage) => ({ songIdx, localPage })),
    );

  it('dieselbe Seite desselben Lieds, die gewählte bleibt rechts', () => {
    expect(stelleNachUmbau({ links: 0, aktiv: 1 }, seiten(1, 1, 1), seiten(2, 1, 1), 2)).toEqual({
      links: 1,
      aktiv: 2,
    });
  });

  it('hat das Lied weniger Seiten, gilt seine letzte', () => {
    expect(stelleNachUmbau({ links: 1, aktiv: 1 }, seiten(2, 1), seiten(1, 1), 1)).toEqual({
      links: 0,
      aktiv: 0,
    });
  });

  it('steht das Lied nicht mehr an seinem Platz: unverändert', () => {
    const s = { links: 1, aktiv: 1 };
    expect(stelleNachUmbau(s, seiten(1, 1), seiten(1), 0)).toBe(s);
  });
});
