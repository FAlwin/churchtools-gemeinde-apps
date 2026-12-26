import { describe, expect, it } from 'vitest';
import { stoerungen } from './stoerungen';

const aufbau = () => {
  const log: string[] = [];
  return { log, s: stoerungen((t) => log.push(t)) };
};

describe('stoerungen', () => {
  it('schreibt eine gleichbleibende Störung nur einmal, eine andere sofort', () => {
    const { log, s } = aufbau();
    s.melden('a', 'weg');
    s.melden('a', 'weg');
    s.melden('a', 'anders');
    expect(log).toEqual(['weg', 'anders']);
  });

  it('bleibt auch still, wenn sich zwei Meldungen abwechseln', () => {
    const { log, s } = aufbau();
    for (const t of ['nicht erreichbar', 'erst vor kurzem', 'nicht erreichbar', 'erst vor kurzem'])
      s.melden('a', t);
    expect(log).toEqual(['nicht erreichbar', 'erst vor kurzem']);
  });

  it('zählt Restsekunden nicht als neue Meldung', () => {
    const { log, s } = aufbau();
    s.melden('a', 'bremst – nächster Versuch in 90 s.');
    s.melden('a', 'bremst – nächster Versuch in 30 s.');
    expect(log).toHaveLength(1);
  });

  it('meldet die Entwarnung einmal – und nur, wenn etwas gemeldet war', () => {
    const { log, s } = aufbau();
    s.behoben('a', 'geht wieder');
    s.melden('a', 'weg');
    s.behoben('a', 'geht wieder');
    s.behoben('a', 'geht wieder');
    s.melden('a', 'weg');
    expect(log).toEqual(['weg', 'geht wieder', 'weg']);
  });

  it('hält die Quellen auseinander', () => {
    const { log, s } = aufbau();
    s.melden('a', 'weg');
    s.melden('b', 'weg');
    s.behoben('b', 'b geht');
    s.melden('a', 'weg');
    expect(log).toEqual(['weg', 'weg', 'b geht']);
  });
});
