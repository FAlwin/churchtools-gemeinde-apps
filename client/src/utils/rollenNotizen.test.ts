import { describe, expect, it } from 'vitest';
import type { AnnotationText, SetlistSong } from '@shared/types/index';
import { satzplaene } from '@ui/lied/chordPdf';
import { streifen, textAufRolle, textZuAnker, type Stueck } from '@ui/lied/rollenAbbildung';
import { PAGE_H, PAGE_W } from '@ui/lied/blattMasse';
import {
  kopieVon,
  verteilenAufRolle,
  type ListenAenderung,
  type Seitenlage,
  type TextQuelle,
} from './teilNotizen';
import { aenderungenRolle, rollenAnzeige, type RollenText } from './rollenNotizen';

/**
 * Malen auf der Rolle über den Anker (OSN N4b) – gegen einen ECHTEN Satz: sechs Teile à neun Zeilen, der letzte springt
 * auf eine spätere A4-Seite, auf Seite 1 bleibt unten eine Lücke. Der „Speicher“ ist eine Map Schlüssel → Texte.
 */
const lied = (chordpro: string) =>
  ({
    title: 'T',
    author: '',
    originalKey: 'C',
    targetKey: 'C',
    bpm: null,
    timeSig: null,
    ccli: null,
    chordpro,
  }) as unknown as SetlistSong;
const teil = (name: string, zeilen: number) =>
  `{comment: ${name}}\n${Array.from({ length: zeilen }, () => '[C]Zeile').join('\n')}`;
const abb = satzplaene(
  lied(Array.from({ length: 6 }, (_, n) => teil(`Vers ${n + 1}`, 9)).join('\n')),
);
const liste = streifen(abb);
const H = abb.rolle.hoehe;
const basis: Seitenlage = { satz: abb.a4, lage: 'L', seite: 0 };
const key = (seite: number, lyr = false) => `song1${lyr ? '_lyr' : ''}_${seite}`;

type Speicher = Map<string, AnnotationText[]>;
function anzeigeAus(sp: Speicher, b: Seitenlage | null = basis): RollenText[] {
  const quellen: TextQuelle[] = [...sp].map(([k, texte]) => ({
    key: k,
    seite: Number(k.split('_').pop()),
    eigeneEbene: !k.includes('_lyr'),
    texte,
  }));
  const ziel = b ?? basis;
  return rollenAnzeige(
    verteilenAufRolle(quellen, ziel, (i) => key(i)),
    liste,
    H,
  );
}
function anwenden(sp: Speicher, m: Map<string, ListenAenderung>): Speicher {
  const neu = new Map(sp);
  for (const [k, f] of m) neu.set(k, f(neu.get(k) ?? []));
  return neu;
}
const rechnen = (alt: RollenText[], neu: AnnotationText[], b: Seitenlage | null = basis) =>
  aenderungenRolle(alt, neu, liste, H, b, (i) => key(i));
const mitte = (s: Stueck) => ({ fx: (s.x + 20) / PAGE_W, fy: (s.y0 + s.y1) / 2 / PAGE_H });
function notiz(id: number, s: Stueck, lage: string | null): AnnotationText {
  const { fx, fy } = mitte(s);
  const t: AnnotationText = { id, fx, fy, text: `N${id}`, color: '#000', sizeCqh: 1.5 };
  return lage === null ? t : { ...t, anker: textZuAnker(abb.a4, s.seite, fx, fy, lage)! };
}
const v = (original: number) => abb.a4.stuecke.find((s) => s.original === original)!;

describe('aenderungenRolle – Malen auf der Rolle schreibt an die Herkunftsseite (OSN N4b)', () => {
  it('nichts geändert → nichts geschrieben (die Umrechnung hin und zurück rauscht nicht)', () => {
    const sp: Speicher = new Map([
      [key(v(5).seite), [notiz(1, v(5), 'L')]],
      [key(0), [notiz(2, v(0), null)]],
    ]);
    const a = anzeigeAus(sp);
    expect(
      rechnen(
        a,
        a.map((t) => ({ ...t })),
      ).size,
    ).toBe(0);
  });

  it('nur die Farbe einer Notiz in der Lücke geändert: fx/fy bleiben bitgleich', () => {
    // Unter dem letzten Teil von Seite 1 – dort ist auf A4 eine Lücke.
    const t: AnnotationText = {
      id: 3,
      fx: 0.4,
      fy: 0.95,
      text: 'unten',
      color: '#000',
      sizeCqh: 1.5,
    };
    expect(textAufRolle(t, liste, 0, H)?.art).toBe('luecke');
    const sp: Speicher = new Map([[key(0), [t]]]);
    const a = anzeigeAus(sp);
    const neu = anwenden(
      sp,
      rechnen(
        a,
        a.map((x) => ({ ...x, color: '#f00' })),
      ),
    );
    const [gesp] = neu.get(key(0))!;
    expect(gesp.color).toBe('#f00');
    expect([gesp.fx, gesp.fy, gesp.sizeCqh]).toEqual([t.fx, t.fy, t.sizeCqh]);
  });

  it('auf der Rolle in einen Teil einer späteren Seite gezogen: bleibt unter Seite 1 gespeichert und steht danach dort', () => {
    const sp: Speicher = new Map([[key(0), [notiz(4, v(0), 'L')]]]);
    const a = anzeigeAus(sp);
    const ziel = textAufRolle({ ...mitte(v(5)), sizeCqh: 1.5 }, liste, v(5).seite, H)!;
    expect(v(5).seite).toBeGreaterThan(0);
    const neu = anwenden(sp, rechnen(a, [{ ...a[0], fx: ziel.fx, fy: ziel.fy }]));
    // Herkunftsseite bleibt (Regel 5), nichts unter der Zielseite
    expect(neu.get(key(0))).toHaveLength(1);
    expect(neu.get(key(v(5).seite)) ?? []).toHaveLength(0);
    expect(neu.get(key(0))![0].anker?.teil).toBe(5);
    // … und die Rolle zeigt sie, wo sie hingezogen wurde
    const danach = anzeigeAus(neu);
    expect(danach[0].fx).toBeCloseTo(ziel.fx, 6);
    expect(danach[0].fy).toBeCloseTo(ziel.fy, 6);
  });

  it('neu auf der Rolle geschrieben: landet unter der A4-Seite, auf der es steht – mit Anker', () => {
    const ziel = textAufRolle({ ...mitte(v(5)), sizeCqh: 1.5 }, liste, v(5).seite, H)!;
    const neu = anwenden(
      new Map(),
      rechnen([], [{ id: 9, fx: ziel.fx, fy: ziel.fy, text: 'neu', color: '#000', sizeCqh: 0.3 }]),
    );
    const [t] = neu.get(key(v(5).seite))!;
    expect(t.anker).toMatchObject({ teil: 5, lage: 'L' });
    expect(t.fx).toBeCloseTo(mitte(v(5)).fx, 6);
    expect(t.fy).toBeCloseTo(mitte(v(5)).fy, 6);
    // Größe in A4-Anteilen, nicht in Rollen-Anteilen
    expect(t.sizeCqh).toBeCloseTo((0.3 * H) / PAGE_H, 6);
  });

  it('eine Notiz aus „Nur Text“ verschoben: bleibt unter `_lyr`', () => {
    const sp: Speicher = new Map([[key(0, true), [notiz(5, v(1), 'L-nurtext')]]]);
    const a = anzeigeAus(sp);
    expect(a).toHaveLength(1);
    const neu = anwenden(sp, rechnen(a, [{ ...a[0], fy: a[0].fy + 0.002 }]));
    expect(neu.get(key(0, true))).toHaveLength(1);
    expect(neu.get(key(0)) ?? []).toHaveLength(0);
  });

  it('gelöscht und mit Rückgängig zurück: genau der alte Stand', () => {
    const t = notiz(6, v(2), 'L');
    const sp: Speicher = new Map([[key(0), [t]]]);
    const a = anzeigeAus(sp);
    const weg = anwenden(sp, rechnen(a, []));
    expect(weg.get(key(0))).toEqual([]);
    // Rückgängig: der Verlauf gibt die Anzeige von vorher zurück
    const zurueck = anwenden(weg, rechnen(anzeigeAus(weg), a));
    expect(zurueck.get(key(0))).toEqual([t]);
  });

  it('zwei Seiten mit derselben id: jede Notiz eine eigene Anzeige-id, jede geht an ihre Seite', () => {
    const sp: Speicher = new Map([
      [key(0), [notiz(7, v(0), 'L')]],
      [key(v(5).seite), [notiz(7, v(5), 'L')]],
    ]);
    const a = anzeigeAus(sp);
    expect(new Set(a.map((t) => t.id)).size).toBe(2);
    const neu = anwenden(
      sp,
      rechnen(
        a,
        a.map((t, i) => (i === 1 ? { ...t, color: '#f00' } : t)),
      ),
    );
    expect(neu.get(key(0))![0].color).toBe('#000');
    expect(neu.get(key(v(5).seite))![0].color).toBe('#f00');
  });
});

describe('aenderungenRolle – „bei jedem Chorus“ auf der Rolle (OSN N4b)', () => {
  const abl = satzplaene(
    lied(
      `{flow: Vers 1, Chorus, Vers 2, Chorus}\n${teil('Vers 1', 4)}\n${teil('Chorus', 4)}\n${teil('Vers 2', 4)}`,
    ),
    { eigenerAblauf: 'gesungen' },
  );
  const l2 = streifen(abl);
  const H2 = abl.rolle.hoehe;
  const b2: Seitenlage = { satz: abl.a4, lage: 'L', seite: 0 };
  const anzeige = (sp: Speicher) =>
    rollenAnzeige(
      verteilenAufRolle(
        [...sp].map(([k, texte]) => ({ key: k, seite: 0, eigeneEbene: true, texte })),
        b2,
        (i) => key(i),
      ),
      l2,
      H2,
    );

  it('beide Wiederholungen zusammen verschoben (Lasso): ein Eintrag, um die Strecke einmal verschoben', () => {
    const c = abl.a4.stuecke.find((s) => s.original === 1)!;
    const { fx, fy } = mitte(c);
    const t: AnnotationText = {
      id: 1,
      fx,
      fy,
      text: 'leise',
      color: '#000',
      sizeCqh: 1.5,
      anker: { ...textZuAnker(abl.a4, c.seite, fx, fy, 'L')!, jedeWiederholung: true },
    };
    const sp: Speicher = new Map([[key(0), [t]]]);
    const a = anzeige(sp);
    expect(a).toHaveLength(2);
    const d = 0.05;
    const neu = anwenden(
      sp,
      aenderungenRolle(
        a,
        a.map((x) => ({ ...x, fx: x.fx + d })),
        l2,
        H2,
        b2,
        (i) => key(i),
      ),
    );
    expect(neu.get(key(0))).toHaveLength(1);
    const danach = anzeige(neu);
    expect(danach).toHaveLength(2);
    danach.forEach((x, i) => expect(x.fx).toBeCloseTo(a[i].fx + d, 4));
  });
});

describe('Lasso „Duplizieren“ auf der Rolle (LM1)', () => {
  it('die Kopie ist eine neue Notiz mit eigenem Anker, das Original bleibt bitgleich', () => {
    const original = notiz(1, v(5), 'L');
    original.anker = { ...original.anker!, jedeWiederholung: true };
    const sp: Speicher = new Map([[key(v(5).seite), [original]]]);
    const [t] = anzeigeAus(sp);
    const k = kopieVon(t, 77, { fx: t.fx + 0.04, fy: t.fy + 0.002 });
    // Der alte Anker darf nicht mit: Fände sich an der neuen Stelle kein Teil, spränge die Kopie aufs Original.
    expect(k).not.toHaveProperty('anker');
    const neu = anwenden(sp, rechnen([t], [t, k]));
    const liste5 = neu.get(key(v(5).seite))!;
    expect(liste5).toHaveLength(2);
    expect(liste5[0]).toEqual(original);
    const kopie = liste5[1];
    expect(kopie).toMatchObject({ id: 77, text: 'N1' });
    expect(Object.keys(kopie).sort()).toEqual(Object.keys(original).sort());
    // Eigener Anker für die eigene Stelle, ohne „bei jedem Chorus“ des Originals.
    expect(kopie.anker).toEqual(textZuAnker(abb.a4, v(5).seite, kopie.fx, kopie.fy, 'L'));
    expect(kopie.anker!.dy).not.toBe(original.anker.dy);
  });
});
