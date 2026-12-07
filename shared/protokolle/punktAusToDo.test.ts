import { describe, expect, it } from 'vitest';
import {
  aenderungVerboten,
  alsGeloescht,
  bearbeiten,
  modusSetzen,
  neueAufgabe,
  standFuer,
  statusSetzen,
  teilFertig,
  teilSetzen,
  type Aufgabe,
} from './aufgaben';
import { punktAusToDo, punktAusToDoText } from './punktAusToDo';

const AM = '2026-12-07T10:00:00Z';
const ICH = 7;
const PETER = 8;
const LEITUNG = 1;

const todo = (wer: number[], extern = ''): Aufgabe =>
  neueAufgabe({
    id: 't1',
    gruppe: 194,
    sitzung: null,
    text: 'Saal klären',
    wer,
    extern,
    von: LEITUNG,
    am: AM,
  });
const jeder = (wer: number[]) => modusSetzen(todo(wer), true, LEITUNG, AM);

/** Die Änderung muss der Schreibweg erlauben – und danach ist das To-Do (bzw. mein Teil) wirklich abgehakt. */
const anwenden = (a: Aufgabe, q: { ich: number; leitung: boolean }) => {
  const p = punktAusToDo(a, q);
  if (!p) throw new Error('keine Aktion');
  expect(aenderungVerboten(a, p.aenderung, q)).toBeNull();
  return { p, nachher: bearbeiten(a, p.aenderung, q.ich, AM) };
};

describe('Aus einem To-Do einen Punkt vorschlagen (W17)', () => {
  it('Mitglied, eigenes To-Do: das ganze To-Do wird erledigt', () => {
    const { p, nachher } = anwenden(todo([ICH]), { ich: ICH, leitung: false });
    expect(p.wirkung).toBe('ganz');
    expect(nachher.status).toBe('erledigt');
  });

  it('Mitglied, gemeinsam mit anderen: ebenfalls ganz – wie der Haken in der Liste', () => {
    const { p, nachher } = anwenden(todo([ICH, PETER]), { ich: ICH, leitung: false });
    expect(p.wirkung).toBe('ganz');
    expect(nachher.status).toBe('erledigt');
  });

  it('Mitglied, „Jeder für sich“: nur mein Teil – Peter bleibt offen', () => {
    const { p, nachher } = anwenden(jeder([ICH, PETER]), { ich: ICH, leitung: false });
    expect(p.wirkung).toBe('teil');
    expect(teilFertig(nachher, ICH)).toBe(true);
    expect(teilFertig(nachher, PETER)).toBe(false);
    expect(nachher.status).toBe('arbeit');
    expect(standFuer(nachher, { ich: ICH, leitung: false })).toBe('erledigt');
  });

  it('Leitung, „Jeder für sich“: alle offenen Teile – das To-Do ist erledigt', () => {
    const halb = teilSetzen(jeder([ICH, PETER, 9]), PETER, true, PETER, AM);
    const { p, nachher } = anwenden(halb, { ich: LEITUNG, leitung: true });
    expect(p.wirkung).toBe('ganz');
    expect(p.aenderung.teile?.map((t) => t.person)).toEqual([ICH, 9]);
    expect(nachher.status).toBe('erledigt');
  });

  it('Leitung, auch nicht zuständig und gemeinsam: ganz', () => {
    const { nachher } = anwenden(todo([PETER]), { ich: LEITUNG, leitung: true });
    expect(nachher.status).toBe('erledigt');
  });

  it('keine Aktion: schon erledigt, mein Teil schon fertig, nicht abhakbar, gelöscht, To-Do-Vorschlag', () => {
    expect(
      punktAusToDo(statusSetzen(todo([ICH]), 'erledigt', ICH, AM), { ich: ICH, leitung: false }),
    ).toBeNull();
    const meinTeil = teilSetzen(jeder([ICH, PETER]), ICH, true, ICH, AM);
    expect(punktAusToDo(meinTeil, { ich: ICH, leitung: false })).toBeNull();
    // …die Leitung kann dort noch den Rest erledigen.
    expect(punktAusToDo(meinTeil, { ich: LEITUNG, leitung: true })?.wirkung).toBe('ganz');
    // Niemand zuständig: ein Mitglied kann sich nur eintragen, nicht abhaken.
    expect(punktAusToDo(todo([]), { ich: ICH, leitung: false })).toBeNull();
    expect(punktAusToDo(todo([PETER]), { ich: ICH, leitung: false })).toBeNull();
    expect(
      punktAusToDo(alsGeloescht(todo([ICH]), ICH, AM), { ich: ICH, leitung: false }),
    ).toBeNull();
    const vorschlag: Aufgabe = {
      ...todo([]),
      vorschlag: { stand: 'offen', von: ICH, name: 'Anna', am: AM },
    };
    expect(punktAusToDo(vorschlag, { ich: LEITUNG, leitung: true })).toBeNull();
  });

  it('der Satz im Fenster sagt, was geschieht', () => {
    expect(punktAusToDoText({ wirkung: 'ganz' })).toMatch(/als erledigt/);
    expect(punktAusToDoText({ wirkung: 'teil' })).toMatch(/dein Teil/);
  });
});
