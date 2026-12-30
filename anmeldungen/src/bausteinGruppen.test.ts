import { describe, expect, it } from 'vitest';
import { EMPFOHLEN, bausteinFeld } from '@shared/anmeldung/baukasten';
import { BAUSTEINE, standardFormular, type Formular } from '@shared/anmeldung/formular';
import { folge, mitFolge } from '@shared/anmeldung/mischen';
import {
  EMPFOHLEN_GRUPPE,
  SYMBOL_EMPFOHLEN,
  SYMBOL_TYP,
  empfohlenBaustein,
  schonImFormular,
} from './bausteinGruppen';

/** Das Grundformular mit Geburtsdatum (Pflicht), Telefon aus, dazu die Fragen, die ein Test braucht. */
function formularMit(extra: Formular['person'] = []): Formular {
  const f = standardFormular({ geburtsdatum: true, telefon: 'aus' });
  return { anmeldung: f.anmeldung, person: [...f.person, ...extra] };
}
const namen = (f: Formular) => schonImFormular(f).map((x) => x.name);

describe('Leisten-Gruppen (A1)', () => {
  it('jeder empfohlene Baustein hat eine Gruppe (Personen oder Häufig) und ein Symbol – auch ein später ergänzter', () => {
    for (const x of EMPFOHLEN) {
      expect(['personen', 'haeufig'], x.id).toContain(EMPFOHLEN_GRUPPE[x.id]);
      expect(SYMBOL_EMPFOHLEN[x.id], x.id).toBeTruthy();
    }
  });

  it('die Zuordnung führt keinen Baustein, den es nicht gibt', () => {
    const ids = new Set(EMPFOHLEN.map((x) => x.id));
    for (const id of Object.keys(EMPFOHLEN_GRUPPE)) expect(ids.has(id), id).toBe(true);
    for (const id of Object.keys(SYMBOL_EMPFOHLEN)) expect(ids.has(id), id).toBe(true);
  });

  it('jeder eigene Baustein hat ein Symbol', () => {
    for (const b of BAUSTEINE) expect(SYMBOL_TYP[b.typ], b.typ).toBeTruthy();
  });

  it('der Personen-Teil: Geburtsdatum, Anrede, Telefon, Adresse, Erziehungsberechtigte', () => {
    const personen = EMPFOHLEN.filter((x) => EMPFOHLEN_GRUPPE[x.id] === 'personen').map(
      (x) => x.id,
    );
    expect(personen.sort()).toEqual(['adresse', 'anrede', 'birth', 'eltern', 'tel']);
  });
});

describe('„Schon im Formular“ (A1)', () => {
  it('zeigt die empfohlenen Bausteine, die da und eingeschaltet sind – nicht die festen Felder, nicht den Preis', () => {
    // Bemerkungen, Geburtsdatum (Pflicht) und Allergien sind drin, Telefon ist aus.
    expect(namen(formularMit())).toEqual(['Bemerkungen', 'Geburtsdatum', 'Allergien & Essen']);
  });

  it('ein ausgeschalteter Baustein fehlt (er steht dann wieder bei den Bausteinen)', () => {
    expect(namen(standardFormular({ geburtsdatum: false, telefon: 'aus' }))).not.toContain(
      'Geburtsdatum',
    );
    expect(namen(standardFormular({ telefon: 'freiwillig' }))).toContain('Telefon');
  });

  it('eigene Fragen stehen mit ihrer Frage da, in der Reihenfolge des Formulars (erst Kontakt, dann je Person)', () => {
    const frage = { ...bausteinFeld('text', 'f1'), frage: 'Lieblingslied' };
    const kontakt = { ...bausteinFeld('janein', 'f2'), frage: 'Vegetarisch?' };
    const f = formularMit([frage]);
    f.anmeldung.splice(2, 0, kontakt);
    expect(namen(f)).toEqual([
      'Vegetarisch?',
      'Bemerkungen',
      'Geburtsdatum',
      'Allergien & Essen',
      'Lieblingslied',
    ]);
  });

  it('ein Baustein ohne Fragetext trägt den Namen seiner Art (Trennlinie)', () => {
    const trenner = bausteinFeld('trenner', 'f1');
    expect(trenner.frage).toBe('');
    const zeilen = schonImFormular(formularMit([trenner]));
    expect(zeilen.at(-1)).toMatchObject({ feldId: 'f1', name: 'Trennlinie', symbol: 'trenner' });
  });

  it('ein ausgeblendeter eigener Baustein steht nicht da', () => {
    const weg = { ...bausteinFeld('text', 'f1'), frage: 'Weg', zustand: 'aus' as const };
    expect(namen(formularMit([weg]))).not.toContain('Weg');
  });

  it('jede Zeile kennt ihre Frage, damit der Tipp dorthin springt', () => {
    const f = formularMit();
    const ids = new Set([...f.anmeldung, ...f.person].map((x) => x.id));
    for (const z of schonImFormular(f)) expect(ids.has(z.feldId)).toBe(true);
  });
});

describe('empfohlenBaustein', () => {
  it('ein vorhandenes Feld wird wieder eingeschaltet – mit dem Zustand, den der Baustein mitbringt', () => {
    const birth = EMPFOHLEN.find((x) => x.id === 'birth')!;
    const alt = { ...birth.feld, zustand: 'freiwillig' as const, frage: 'Geboren am' };
    const b = empfohlenBaustein(birth, alt);
    expect(b.feld).toMatchObject({ id: 'birth', zustand: 'pflicht', frage: 'Geboren am' });
    expect(empfohlenBaustein(birth).feld).toBe(birth.feld);
    expect(b.bereich).toBe('person');
  });

  it('frei gemischt (G2): in der Reihenfolge der Mischung', () => {
    const f = formularMit();
    const ids = folge(f).map((x) => x.id);
    const ohne = ids.filter((id) => id !== 'note');
    const i = ohne.indexOf('birth') + 1;
    const neu = mitFolge(f, [...ohne.slice(0, i), 'note', ...ohne.slice(i)]);
    expect(namen(neu)).toEqual(['Geburtsdatum', 'Bemerkungen', 'Allergien & Essen']);
  });
});
