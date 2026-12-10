import { describe, expect, it } from 'vitest';
import { standardFormular } from '@shared/anmeldung/formular';
import { bausteinFeld } from '@shared/anmeldung/baukasten';
import { darfEntfernen } from './baukastenEntwurf';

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
