import { describe, expect, it } from 'vitest';
import { StromLeser } from './stromLeser';

describe('StromLeser – Meldungen aus dem Strom von ProPresenter', () => {
  it('liest Meldungen, auch über Stückgrenzen und mehrere Zeilen hinweg', () => {
    const m: unknown[] = [];
    const l = new StromLeser((x) => m.push(x));
    l.schiebe('{"url":"a"}\n{"url":');
    expect(m).toEqual([{ url: 'a' }]);
    l.schiebe('"b"}\n\n{\n"url": "c"\n}\n');
    expect(m).toEqual([{ url: 'a' }, { url: 'b' }, { url: 'c' }]);
  });

  it('eine Zeile ohne Abschluss bleibt liegen, bis der Umbruch kommt', () => {
    const m: unknown[] = [];
    const l = new StromLeser((x) => m.push(x));
    l.schiebe('{"url":"a"}');
    expect(m).toEqual([]);
    l.schiebe('\n');
    expect(m).toEqual([{ url: 'a' }]);
  });
});
