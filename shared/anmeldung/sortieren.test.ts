import { describe, expect, it } from 'vitest';
import type { Feld, Formular, OeffentlicheEinstellungen } from './formular';
import { bausteinFeld, bereichVon, EMPFOHLEN } from './baukasten';
import { bedingungFehler, type Bedingung } from './bedingungen';
import { folge, istGemischt } from './mischen';
import { mitKasten } from './teilnehmende';
import { neueEinstellungen } from './vorlagen';
import {
  darfVerlegen,
  naechsteIn,
  quellenFuer,
  quellenHinweis,
  regelAnwenden,
  standardStelleIn,
  verlegen,
  verlegenSperre,
  zieleFuer,
  zuordnen,
  zuPersonenfragen,
} from './sortieren';

/** G2 – die Weiche „frei oder Block“, gebaut aus den Erzeugern (Vorlage, Bausteine). */

type E = Pick<OeffentlicheEinstellungen, 'wer' | 'formular'>;
const mit = (wer: E['wer']): E => ({ wer, formular: neueEinstellungen('freizeit').formular });
const ids = (fo: Formular) => folge(fo).map((f) => f.id);
const feld = (e: E, id: string): Feld => folge(e.formular).find((f) => f.id === id)!;
const stelle = (fo: Formular, id: string) => ids(fo).indexOf(id);
const auf = (quelle: string): Bedingung => ({
  modus: 'eine',
  regeln: [{ feld: quelle, op: 'ausgefuellt' }],
});
/** Neue eigene Textfrage der Anmeldung vor `vorId`. */
function dazu(e: E, id: string, vorId: string | null, bed?: Bedingung): E {
  const f: Feld = { ...bausteinFeld('text', id), frage: id, ...(bed ? { bed } : {}) };
  return { ...e, formular: verlegen(e, id, { bereich: 'anmeldung', vorId }, f) };
}

describe('darfVerlegen und verlegen', () => {
  it('frei: jede Stelle, der Bereich bleibt – im Block sperrt dieselbe Stelle', () => {
    const e = mit('einzeln');
    const nach = { bereich: 'anmeldung' as const, vorId: 'allergy' };
    expect(darfVerlegen(e, feld(e, 'note'), nach)).toBeNull();
    const neu = verlegen(e, 'note', nach);
    expect(stelle(neu, 'note')).toBe(stelle(neu, 'allergy') - 1);
    expect(bereichVon(neu, 'note')).toBe('anmeldung');
    // Eine Personenfrage vor den Namen: Der angegebene Bereich zählt nicht.
    const birth = verlegen(e, 'birth', { bereich: 'anmeldung', vorId: 'name' });
    // Davor nur das zweite Namensfeld, das niemand sieht.
    expect(ids(birth).filter((id) => id !== 'pname')[0]).toBe('birth');
    expect(bereichVon(birth, 'birth')).toBe('person');
    expect(
      darfVerlegen(mit('familie'), feld(e, 'birth'), { bereich: 'anmeldung', vorId: 'tel' }),
    ).toMatch(/gehört zu/);
  });

  it('Block: liegt das Ziel inzwischen im anderen Block, wird nicht irgendwohin verschoben', () => {
    const e = mit('familie');
    expect(darfVerlegen(e, feld(e, 'note'), { bereich: 'anmeldung', vorId: 'allergy' })).toMatch(
      /inzwischen umgestellt/,
    );
  });

  it('ein neuer Baustein steht frei genau an der Lücke, auch zwischen Personenfragen', () => {
    const e = dazu(mit('einzeln'), 'x1', 'allergy');
    expect(stelle(e.formular, 'x1')).toBe(stelle(e.formular, 'allergy') - 1);
    expect(bereichVon(e.formular, 'x1')).toBe('anmeldung');
  });
});

describe('zuordnen', () => {
  it('Adresse je Person ↔ je Anmeldung: die Stelle bleibt, alte Marken gehen nicht mit', () => {
    const adr = EMPFOHLEN.find((x) => x.feld.typ === 'adresse')!.feld;
    let e = mit('einzeln');
    e = { ...e, formular: verlegen(e, adr.id, { bereich: 'anmeldung', vorId: 'allergy' }, adr) };
    const vorher = ids(e.formular);
    const da = e.formular.anmeldung.map((f) =>
      f.id === adr.id ? { ...f, unterKasten: true as const, nurErste: true as const } : f,
    );
    const neu = zuordnen({ ...e.formular, anmeldung: da }, adr.id, 'person');
    expect(bereichVon(neu, adr.id)).toBe('person');
    expect(ids(neu)).toEqual(vorher);
    const f = neu.person.find((x) => x.id === adr.id)!;
    expect(f.unterKasten).toBeUndefined();
    expect(f.nurErste).toBeUndefined();
    expect(ids(zuordnen(neu, adr.id, 'anmeldung'))).toEqual(vorher);
  });
});

describe('Standardstelle und „gleich darunter“', () => {
  it('frei: vor Bemerkungen, Preis und Datenschutz, wenn sie abschließen – sonst ganz unten', () => {
    const e = mit('einzeln');
    const alle = ids(e.formular);
    const ende = e.formular.anmeldung.filter((f) => ['note', 'price', 'priv'].includes(f.id));
    const v = standardStelleIn(e, 'anmeldung');
    // Bemerkungen stehen in der Vorlage über den Personen: Dann bilden nur Preis und Datenschutz den Schluss.
    expect(v).toBe('price');
    expect(alle.slice(alle.indexOf(v!))).toEqual(
      ende.map((f) => f.id).filter((id) => alle.indexOf(id) >= alle.indexOf(v!)),
    );
    const unten = { ...e, formular: verlegen(e, 'note', { bereich: 'anmeldung', vorId: 'price' }) };
    expect(standardStelleIn(unten, 'anmeldung')).toBe('note');
    const letzte = { ...e, formular: verlegen(e, 'birth', { bereich: 'person', vorId: null }) };
    expect(standardStelleIn(letzte, 'anmeldung')).toBeNull();
  });

  it('frei zählt das nächste Feld über beide Listen', () => {
    const e = dazu(mit('einzeln'), 'x1', 'allergy');
    expect(naechsteIn(e, 'x1')).toBe('allergy');
    expect(naechsteIn(e, ids(e.formular).at(-1)!)).toBeNull();
  });
});

describe('verlegenSperre', () => {
  it('frei: eine Quelle nie hinter ihre Bedingung – auch über die Bereiche hinweg', () => {
    const e = dazu(mit('einzeln'), 'x1', 'birth');
    e.formular = {
      ...e.formular,
      person: e.formular.person.map((f) => (f.id === 'allergy' ? { ...f, bed: auf('x1') } : f)),
    };
    const neu = verlegen(e, 'x1', { bereich: 'anmeldung', vorId: null });
    expect(verlegenSperre(e, neu)).toMatch(/„x1“ muss vor .* bleiben – dort ist sie Bedingung/);
    // Im Block steht jede Anmeldungsfrage als Quelle bereit, egal wo.
    expect(verlegenSperre({ ...e, wer: 'familie' }, neu)).toBeNull();
    expect(
      verlegenSperre(e, verlegen(e, 'x1', { bereich: 'anmeldung', vorId: 'name' })),
    ).toBeNull();
  });
});

describe('Bedingungen auf Fragen zur Person', () => {
  it('die Frage wird zur Personenfrage, mit allen, die von ihr abhängen – die Stellen bleiben', () => {
    let e = dazu(mit('einzeln'), 'a', 'price', auf('birth'));
    e = dazu(e, 'b', 'price', auf('a'));
    const vorher = ids(e.formular);
    const neu = zuPersonenfragen(e);
    expect([bereichVon(neu, 'a'), bereichVon(neu, 'b')]).toEqual(['person', 'person']);
    expect(ids(neu)).toEqual(vorher);
    expect(bedingungFehler(neu)).toEqual([]);
    // Im Block bleibt alles, wie es ist: Dort zieht man die Frage selbst in den Kasten.
    expect(zuPersonenfragen({ ...e, wer: 'familie' })).toBe(e.formular);
  });

  it('zur Wahl steht, was davor steht – auch Geburtsdatum für eine Anmeldungsfrage; dahinter nichts', () => {
    const e = dazu(mit('einzeln'), 'a', 'allergy');
    const q = quellenFuer(e, [feld(e, 'a')]).map((f) => f.id);
    expect(q).toContain('birth');
    expect(q).not.toContain('allergy');
    expect(quellenFuer({ ...e, wer: 'familie' }, [feld(e, 'a')]).map((f) => f.id)).not.toContain(
      'birth',
    );
    expect(zieleFuer(e, auf('birth')).map((f) => f.id)).toContain('a');
  });

  it('beantwortete und feste Fragen (auch weiter hinten in der Kette) werden nicht umgestellt – der Grund steht da', () => {
    let e = dazu(mit('einzeln'), 'a', 'price');
    e = dazu(e, 'b', 'price', auf('a'));
    const lage = { ...e, beantwortet: new Set(['b']) };
    expect(quellenFuer(lage, [feld(e, 'a')]).map((f) => f.id)).not.toContain('birth');
    expect(quellenHinweis(lage, feld(e, 'a'))).toMatch(/„b“ gibt es schon Antworten/);
    expect(quellenHinweis(e, feld(e, 'a'))).toBeNull();
    const tel = { ...e, formular: verlegen(e, 'tel', { bereich: 'anmeldung', vorId: 'price' }) };
    expect(quellenHinweis(tel, feld(tel, 'tel'))).toMatch(/gilt für die ganze Anmeldung/);
  });

  it('eine Regel an mehreren Zielen stellt nur um, was muss', () => {
    const e = dazu(mit('einzeln'), 'a', 'price');
    const neu = regelAnwenden(e, [], [{ id: 'a' }, { id: 'allergy' }], auf('birth'));
    expect(bereichVon(neu, 'a')).toBe('person');
    expect(bereichVon(neu, 'note')).toBe('anmeldung');
  });
});

describe('mitKasten', () => {
  it('ein Baustein nimmt die Mischung zurück; nur das Geburtsdatum zu ändern lässt sie stehen', () => {
    const roh = { ...neueEinstellungen('freizeit'), wer: 'einzeln' as const };
    const e = {
      ...roh,
      formular: verlegen(roh, 'note', { bereich: 'anmeldung', vorId: 'allergy' }),
    };
    expect(istGemischt(e.formular)).toBe(true);
    expect(istGemischt(mitKasten(e, 'weitere').formular)).toBe(false);
    expect(istGemischt(mitKasten(e, 'kinder', true).formular)).toBe(false);
    const nur = mitKasten(e, null, true).formular;
    expect(ids(nur)).toEqual(ids(e.formular));
  });
});
