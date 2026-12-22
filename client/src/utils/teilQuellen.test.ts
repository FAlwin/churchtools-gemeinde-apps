// @vitest-environment jsdom
import { afterEach, describe, expect, it } from 'vitest';
import { seitenMitTexten, textQuellen, type NotizLage } from './teilQuellen';
import { textSchluessel } from './annotationKeys';

/** OSN N3: Wo die Texte eines Lieds liegen – über den Präfix gefunden, nicht über die jetzige Seitenzahl. */
const P = 'worship_docdraw_song1_voriginal_';
const PL = 'worship_docdraw_song1_voriginal_lyr_';
const t = (id: number) => ({ id, fx: 0.1, fy: 0.1, text: `t${id}`, color: '#000', sizeCqh: 2 });
const satz = { stuecke: [], weiterschalten: [], kopfEnde: 30, spalten: 1, seiten: 1 };
const nl: NotizLage = {
  songId: 1,
  ziel: { satz, lage: 'L', seite: 0 },
  praefixe: [
    { praefix: P, eigeneEbene: true },
    { praefix: PL, eigeneEbene: false },
  ],
};

afterEach(() => localStorage.clear());

describe('teilQuellen', () => {
  it('findet Seiten auch jenseits der jetzigen Seitenzahl – nicht die einer anderen Ebene oder die Striche', () => {
    localStorage.setItem(textSchluessel(P + '0'), JSON.stringify([t(1)]));
    localStorage.setItem(textSchluessel(P + '3'), JSON.stringify([t(2)]));
    localStorage.setItem(P + '1', 'data:image/png;base64,xx'); // Striche, keine Texte
    localStorage.setItem(textSchluessel(PL + '2'), JSON.stringify([t(3)]));
    expect(seitenMitTexten(P)).toEqual([0, 3]);
    expect(seitenMitTexten(PL)).toEqual([2]);
  });

  it('beide Ebenen mit Kennzeichen; was die offene Seite hält, geht vor dem Gerätespeicher', () => {
    localStorage.setItem(textSchluessel(P + '0'), JSON.stringify([t(1)]));
    localStorage.setItem(textSchluessel(PL + '2'), JSON.stringify([t(3)]));
    const live = new Map([
      [P + '0', [t(9)]],
      [P + '1', [t(8)]], // noch nicht geschrieben
    ]);
    const q = textQuellen(nl, live);
    expect(q.map((x) => [x.key, x.seite, x.eigeneEbene, x.texte.map((y) => y.id)])).toEqual([
      [P + '0', 0, true, [9]],
      [P + '1', 1, true, [8]],
      [PL + '2', 2, false, [3]],
    ]);
  });
});
