import { describe, expect, it } from 'vitest';
import { kategorieName, KATEGORIE_PRAEFIX, NAME_MAX } from './kategorieNamen';
import { EINSTELLUNGEN_KATEGORIE } from './liveEinstellungen';
import { VERLAUF_KATEGORIE } from './liveVerlaufSpeicher';
import { PP_KATEGORIE } from '../propresenter/ablage';
import { schublade } from './entwuerfe';
import { antwortenSchublade } from './verfuegbarkeit';

/** Bauplan Z-K: Die Kategorien heißen in der ChurchTools-Rechteverwaltung „Dienstplaner: …“ (höchstens 50 Zeichen). */
describe('kategorieName', () => {
  it('feste Kategorien: Präfix + Art', () => {
    expect(kategorieName('Einstellungen')).toBe('Dienstplaner: Einstellungen');
    expect(kategorieName('Live-Verlauf')).toBe('Dienstplaner: Live-Verlauf');
    expect(kategorieName('ProPresenter')).toBe('Dienstplaner: ProPresenter');
  });

  it('je Dienstgruppe: Präfix + Art + Gruppe', () => {
    expect(kategorieName('Entwürfe', 'Technik')).toBe('Dienstplaner: Entwürfe Technik');
    expect(kategorieName('Antworten', 'Musik')).toBe('Dienstplaner: Antworten Musik');
  });

  it('genau so viel Platz, wie ChurchTools erlaubt: eine Gruppe, die gerade noch passt, bleibt ganz', () => {
    // „Dienstplaner: Entwürfe “ belegt 23 Zeichen mit dem Leerzeichen – 27 bleiben für die Gruppe.
    const passt = 'x'.repeat(27);
    expect(kategorieName('Entwürfe', passt)).toBe(`Dienstplaner: Entwürfe ${passt}`);
    expect(kategorieName('Entwürfe', passt)).toHaveLength(NAME_MAX);
    // Ein Zeichen mehr: gekürzt, mit „…“ – immer noch genau 50.
    const knapp = kategorieName('Entwürfe', `${passt}y`);
    expect(knapp).toHaveLength(NAME_MAX);
    expect(knapp.endsWith('x…')).toBe(true);
  });

  it('eine längere Gruppe wird gekürzt und endet auf „…“ – höchstens 50 Zeichen, Präfix und Art bleiben lesbar', () => {
    const n = kategorieName('Entwürfe', 'Kinder- und Jugendarbeit mit Teenagern und Familien');
    expect(n.length).toBeLessThanOrEqual(NAME_MAX);
    expect(n.startsWith('Dienstplaner: Entwürfe Kinder- und Jugend')).toBe(true);
    expect(n.endsWith('…')).toBe(true);
    // Auch bei „Antworten“ (ein Zeichen länger als „Entwürfe“) bleibt es innerhalb der Grenze.
    expect(kategorieName('Antworten', 'x'.repeat(80))).toHaveLength(NAME_MAX);
  });

  it('kein Leerzeichen vor der Auslassung, kein halbes Zeichen am Ende (Emoji = zwei UTF-16-Einheiten)', () => {
    // Die Kürzung fällt genau hinter ein Leerzeichen.
    const n = kategorieName('Entwürfe', `${'a'.repeat(24)} ${'b'.repeat(20)}`);
    expect(n).not.toMatch(/ …$/);
    // Das Emoji (Einheit 25 und 26) würde beim Kürzen auf 26 Einheiten halbiert.
    const e = kategorieName('Entwürfe', `${'a'.repeat(25)}😀${'b'.repeat(20)}`);
    expect(e.length).toBeLessThanOrEqual(NAME_MAX);
    expect(e).not.toMatch(/[\uD800-\uDBFF]…$/);
    expect(e.endsWith('…')).toBe(true);
  });

  it('der Name der Gruppe wird nicht mit Leerzeichen am Rand mitgeschrieben', () => {
    expect(kategorieName('Entwürfe', '  Technik ')).toBe('Dienstplaner: Entwürfe Technik');
  });
});

describe('die Angaben des Dienstplaners (Erzeuger, nicht Literale)', () => {
  const gruppe = { id: 3, name: 'Technik' };
  const lang = { id: 9, name: 'Ein sehr langer Name einer Dienstgruppe mit vielen Worten' };
  const alle = [
    EINSTELLUNGEN_KATEGORIE,
    VERLAUF_KATEGORIE,
    PP_KATEGORIE,
    schublade(gruppe),
    antwortenSchublade(gruppe),
    schublade(lang),
    antwortenSchublade(lang),
  ];

  it('jede beginnt mit „Dienstplaner: “ und hat höchstens 50 Zeichen', () => {
    for (const k of alle) {
      expect(k.name.startsWith(KATEGORIE_PRAEFIX)).toBe(true);
      expect(k.name.length).toBeLessThanOrEqual(NAME_MAX);
    }
  });

  it('nur der Name ist neu – die Kürzel (daran findet die App die Kategorie) bleiben, wie sie waren', () => {
    expect(EINSTELLUNGEN_KATEGORIE.kuerzel).toBe('dienstplaner-einstellungen');
    expect(VERLAUF_KATEGORIE.kuerzel).toBe('dienstplaner-live-verlauf');
    expect(PP_KATEGORIE.kuerzel).toBe('dienstplaner-propresenter');
    expect(schublade(gruppe).kuerzel).toBe('dienstplaner-entwuerfe-3');
    expect(antwortenSchublade(gruppe).kuerzel).toBe('dienstplaner-antworten-3');
    expect(schublade(lang).kuerzel).toBe('dienstplaner-entwuerfe-9');
  });
});
