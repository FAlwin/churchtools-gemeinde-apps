import { describe, expect, it } from 'vitest';
import { standardFormular } from '@shared/anmeldung/formular';
import { wozuGeburtsdatum } from '@shared/anmeldung/preis';
import { neueEinstellungen } from '@shared/anmeldung/vorlagen';
import {
  GEBURTSDATUM_KINDER_TEXT,
  geburtsdatumNoetigText,
  geburtsdatumWeitereText,
} from './anzeige';
import { geburtsdatumHinweis } from './geburtsdatumHinweis';

const mitAlter = () => {
  const e = neueEinstellungen('einfach');
  return { ...e.preis, alter: [{ von: 0, bis: 2, art: 'frei' as const, wert: 0 }] };
};
const mitGeschwister = () => {
  const e = neueEinstellungen('einfach');
  return {
    ...e.preis,
    anpassungen: [
      { bedingung: 'abKind' as const, art: 'rabatt' as const, wert: 10, geltung: 'zweitesKind' },
    ],
  } as unknown as typeof e.preis;
};

describe('Hinweis „Geburtsdatum fehlt“ (A1, Fund 11)', () => {
  it('Altersstaffel und kein Geburtsdatum im Formular → Hinweis mit dem Text der Preise-Karte und dem Knopf „hinzufügen“', () => {
    const wozu = wozuGeburtsdatum(mitAlter());
    expect(wozu).toBe('alter');
    const h = geburtsdatumHinweis(standardFormular({ geburtsdatum: false }), wozu, 'familie');
    expect(h.preis).toEqual({ text: geburtsdatumNoetigText('alter'), knopf: 'hinzufuegen' });
    expect(h.kinder).toBeNull();
  });

  it('Geschwister-Rabatt braucht es ebenso', () => {
    const wozu = wozuGeburtsdatum(mitGeschwister());
    expect(wozu).toBe('geschwister');
    expect(
      geburtsdatumHinweis(standardFormular({ geburtsdatum: false }), wozu, 'familie').preis?.text,
    ).toBe(geburtsdatumNoetigText('geschwister'));
  });

  it('Geburtsdatum als Pflicht im Formular → kein Hinweis', () => {
    const h = geburtsdatumHinweis(standardFormular({ geburtsdatum: true }), 'alter', 'kinder');
    expect(h).toEqual({ preis: null, kinder: null });
  });

  it('Geburtsdatum da, aber nicht Pflicht (ältere Formulare) → Knopf „als Pflicht“', () => {
    const f = standardFormular({ geburtsdatum: true });
    f.person = f.person.map((x) => (x.id === 'birth' ? { ...x, zustand: 'freiwillig' } : x));
    expect(geburtsdatumHinweis(f, 'alter', 'familie').preis?.knopf).toBe('pflicht');
  });

  it('keine Preise nach Alter, nicht „Nur Kinder“ → nie ein Hinweis', () => {
    const h = geburtsdatumHinweis(standardFormular({ geburtsdatum: false }), null, 'familie');
    expect(h).toEqual({ preis: null, kinder: null });
  });

  it('„Nur Kinder“ ohne Geburtsdatum → Hinweis dort; mit Preisen nach Alter nur EINER (am Preis)', () => {
    const f = standardFormular({ geburtsdatum: false });
    expect(geburtsdatumHinweis(f, null, 'kinder')).toEqual({
      preis: null,
      kinder: { text: GEBURTSDATUM_KINDER_TEXT, knopf: 'hinzufuegen' },
    });
    const beide = geburtsdatumHinweis(f, 'alter', 'kinder');
    expect(beide.preis).not.toBeNull();
    expect(beide.kinder).toBeNull();
  });
});

describe('Hinweis bei „Weitere Personen“ (A2-4): das Geburtsdatum muss für jede Person gefragt werden', () => {
  const mitHaken = (nurErste: boolean) => {
    const f = standardFormular({ geburtsdatum: true });
    f.person = f.person.map((x) =>
      x.id === 'birth' ? (nurErste ? { ...x, nurErste: true as const } : x) : x,
    );
    return f;
  };

  it('Pflicht, aber nur für Person 1 → Hinweis mit eigenem Text und dem Knopf „haken“', () => {
    const h = geburtsdatumHinweis(mitHaken(true), 'alter', 'familie');
    expect(h.preis).toEqual({ text: geburtsdatumWeitereText('alter'), knopf: 'haken' });
  });

  it('Pflicht für jede Person → kein Hinweis', () => {
    expect(geburtsdatumHinweis(mitHaken(false), 'alter', 'familie')).toEqual({
      preis: null,
      kinder: null,
    });
  });

  it('bei „Kinder anmelden“ und „Eine Person“ zählt der Haken nicht (es gibt ihn dort nicht)', () => {
    expect(geburtsdatumHinweis(mitHaken(true), 'alter', 'kinder')).toEqual({
      preis: null,
      kinder: null,
    });
    expect(geburtsdatumHinweis(mitHaken(true), 'alter', 'einzeln')).toEqual({
      preis: null,
      kinder: null,
    });
  });

  it('ohne Preise nach Alter kein Hinweis, auch wenn der Haken fehlt', () => {
    expect(geburtsdatumHinweis(mitHaken(true), null, 'familie')).toEqual({
      preis: null,
      kinder: null,
    });
  });
});
