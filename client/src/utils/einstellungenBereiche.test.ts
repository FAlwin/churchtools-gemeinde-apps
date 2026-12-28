import { describe, it, expect } from 'vitest';
import { bereichStaende, sichtbareBereiche, type Werte } from './einstellungenBereiche';

const WERTE: Werte = {
  themePref: 'system',
  blatt: 'hell',
  start: 'akkorde',
  ablauf: 'text',
  liedansicht: 'blaettern',
  doppeltipp: false,
  display: false,
  ablaufImBlatt: false,
  live: false,
  offline: false,
  teilen: false,
  links: [],
};

describe('sichtbareBereiche', () => {
  it('ohne Rechte und Links: nur die vier für alle', () => {
    expect(sichtbareBereiche({ teamNotizen: false, mitLinks: false, verwaltung: false })).toEqual([
      'aussehen',
      'liedblatt',
      'blaettern',
      'gottesdienst',
    ]);
  });

  it('mit allem in der Reihenfolge des Entwurfs', () => {
    expect(sichtbareBereiche({ teamNotizen: true, mitLinks: true, verwaltung: true })).toEqual([
      'aussehen',
      'liedblatt',
      'blaettern',
      'gottesdienst',
      'notizen',
      'angebote',
      'verwaltung',
    ]);
  });
});

describe('bereichStaende', () => {
  it('sagt, was eingestellt ist', () => {
    const s = bereichStaende({
      ...WERTE,
      liedansicht: 'scrollen',
      doppeltipp: true,
      display: true,
      live: true,
      offline: true,
      teilen: true,
      links: [{ id: 'a', label: 'Probenplan', url: 'x', showOnLogin: false }],
    });
    expect(s.liedblatt).toBe('Akkorde & Text · Ablauf: Wie im Text');
    expect(s.blaettern).toBe('Scrollen · Doppeltipp an');
    expect(s.gottesdienst).toBe('Display bleibt an · Live · Offline');
    expect(s.notizen).toBe('Du teilst deine Anmerkungen');
    expect(s.angebote).toBe('Probenplan');
  });

  it('ein unbekannter Teilen-Stand heißt nicht „nicht geteilt“', () => {
    expect(bereichStaende({ ...WERTE, teilen: null }).notizen).toBe('Stand unbekannt');
  });

  it('ohne Offline-Reserve (Erweiterung) steht „alles aus“ ohne sie', () => {
    expect(bereichStaende({ ...WERTE, offline: undefined }).gottesdienst).toBe('alles aus');
  });
});
