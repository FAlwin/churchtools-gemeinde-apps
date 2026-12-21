import { describe, expect, it } from 'vitest';
import { kurzNamen } from './kurzname';

describe('kurzNamen – Namen für die schmale Spalte am Handy', () => {
  it('ein eindeutiger Vorname steht allein', () => {
    expect(kurzNamen(['Alwin Friesen', 'Anna-Lena Beispielmann', 'Spike Musiker'])).toEqual([
      'Alwin',
      'Anna-Lena',
      'Spike',
    ]);
  });

  it('gleiche Vornamen bekommen so viel vom Nachnamen, bis sie sich unterscheiden', () => {
    expect(kurzNamen(['David Penner', 'David Peters', 'David Klassen', 'Lea Muster'])).toEqual([
      'David Pen.',
      'David Pet.',
      'David K.',
      'Lea',
    ]);
  });

  it('ist ein Nachname der Anfang des anderen, steht er ganz da', () => {
    expect(kurzNamen(['Peter Dyck', 'Peter Dyckerhoff'])).toEqual(['Peter Dyck', 'Peter Dycke.']);
  });

  it('ganz gleiche Namen und Namen aus einem Wort bleiben, wie sie sind', () => {
    expect(kurzNamen(['Anna Test', 'Anna Test', 'Gastsänger'])).toEqual([
      'Anna Test',
      'Anna Test',
      'Gastsänger',
    ]);
  });

  it('überzählige Leerzeichen stören nicht', () => {
    expect(kurzNamen(['  Ben   Kunz ', 'Ben Krause'])).toEqual(['Ben Ku.', 'Ben Kr.']);
  });
});
