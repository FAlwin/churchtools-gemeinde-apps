import { describe, expect, it } from 'vitest';
import { standardFormular } from '@shared/anmeldung/formular';
import { bausteinFeld } from '@shared/anmeldung/baukasten';
import { darfEntfernen, ersetzeFeld } from './baukastenEntwurf';

describe('darfEntfernen (✕ und Papierkorb im Baukasten, A1)', () => {
  const f = standardFormular({ geburtsdatum: true });
  const alle = [...f.anmeldung, ...f.person];

  it('nicht bei Name, E-Mail, Datenschutz und dem Preisbereich', () => {
    for (const id of ['name', 'mail', 'pname', 'priv', 'price'])
      expect(darfEntfernen(alle.find((x) => x.id === id)!), id).toBe(false);
  });

  it('bei empfohlenen Bausteinen und eigenen Fragen – auch Pflichtfragen (Pflicht = Antwort nötig, nicht „gehört dazu“)', () => {
    expect(darfEntfernen(alle.find((x) => x.id === 'birth')!)).toBe(true);
    expect(darfEntfernen(alle.find((x) => x.id === 'tel')!)).toBe(true);
    expect(darfEntfernen({ ...bausteinFeld('text', 'f1'), zustand: 'pflicht' })).toBe(true);
    expect(darfEntfernen(bausteinFeld('trenner', 'f2'))).toBe(true);
  });
});

describe('ersetzeFeld (A2-4): die Stelle zum Kasten kommt vom Feld im Formular, nicht vom Entwurf', () => {
  const fo = standardFormular({ geburtsdatum: true });

  it('ein Entwurf mit alter Marke macht das Feld nicht wieder „unter dem Kasten“', () => {
    const entwurf = { ...fo.anmeldung.find((x) => x.id === 'tel')!, unterKasten: true as const };
    const neu = ersetzeFeld(fo, { ...entwurf, frage: 'Handy' });
    const tel = neu.anmeldung.find((x) => x.id === 'tel')!;
    expect(tel.frage).toBe('Handy');
    expect('unterKasten' in tel).toBe(false);
  });

  it('steht das Feld im Formular unter dem Kasten, bleibt es dort – auch wenn der Entwurf die Marke nicht hat', () => {
    const unten: typeof fo = {
      ...fo,
      anmeldung: fo.anmeldung.map((x) =>
        x.id === 'tel' ? { ...x, unterKasten: true as const } : x,
      ),
    };
    const neu = ersetzeFeld(unten, {
      ...fo.anmeldung.find((x) => x.id === 'tel')!,
      frage: 'Handy',
    });
    expect(neu.anmeldung.find((x) => x.id === 'tel')!.unterKasten).toBe(true);
  });

  it('andere Eigenschaften (nurErste bei Personenfragen) kommen aus dem Entwurf', () => {
    const entwurf = { ...fo.person.find((x) => x.id === 'birth')!, nurErste: true as const };
    const neu = ersetzeFeld(fo, entwurf);
    expect(neu.person.find((x) => x.id === 'birth')!.nurErste).toBe(true);
  });
});
