import { describe, expect, it } from 'vitest';
import {
  baumAus,
  baumOhneTypen,
  elternAus,
  gehoertZu,
  kinderVon,
  knotenNachId,
  nachfahren,
  orgGruppenAus,
  VERBORGENE_GRUPPE,
  type Knoten,
  type OrgGruppe,
} from './gruppen';

/** Gruppen wie gemessen (Live 19.10.2026): Gottesdienst → Technik → Stream/Ton, Café allein. */
const ROH = [
  {
    id: 10,
    name: 'Gottesdienst',
    information: { groupTypeId: 2, groupStatusId: 1, color: 'lime' },
  },
  { id: 7, name: 'Technik', information: { groupTypeId: 2, groupStatusId: 1, color: 'lime' } },
  { id: 12, name: 'Stream', information: { groupTypeId: 2, groupStatusId: 1, color: 'gray' } },
  { id: 15, name: 'Tontechnik', information: { groupTypeId: 2, groupStatusId: 1, color: 'gray' } },
  { id: 47, name: 'Café Team', information: { groupTypeId: 2, groupStatusId: 1, color: null } },
];
const HIER = [
  { groupId: 10, parents: [], children: [7] },
  { groupId: 7, parents: [10], children: [12, 15] },
  { groupId: 12, parents: [7], children: [] },
  { groupId: 15, parents: [7], children: [] },
];

const namen = (k: Knoten[]): unknown[] =>
  k.map((x) => (x.kinder.length ? [x.gruppe.name, namen(x.kinder)] : x.gruppe.name));

describe('orgGruppenAus', () => {
  it('liest ID, Name, Typ, Status und eigene Farbe; ohne Farbe → null', () => {
    const g = orgGruppenAus(ROH);
    expect(g[0]).toEqual({ id: 10, name: 'Gottesdienst', typId: 2, statusId: 1, farbe: 'lime' });
    expect(g.find((x) => x.id === 47)?.farbe).toBeNull();
  });

  it('ohne ID oder Namen fällt die Zeile weg; IDs als Text zählen, leerer Text nicht', () => {
    const g = orgGruppenAus([
      { id: '5', name: ' Jugend ' },
      { id: null, name: 'ohne' },
      { id: 6, name: '  ' },
      { id: '', name: 'leer' },
    ]);
    expect(g).toEqual([{ id: 5, name: 'Jugend', typId: null, statusId: null, farbe: null }]);
  });

  it('null/undefined → leere Liste', () => {
    expect(orgGruppenAus(null)).toEqual([]);
  });
});

describe('elternAus', () => {
  it('nimmt parents UND children – eine Seite allein reicht (Eintrag ohne parents)', () => {
    const e = elternAus([{ groupId: 10, children: [7] }]);
    expect(e.get(7)).toEqual([10]);
  });

  it('mehrere Obergruppen bleiben erhalten, ohne Doppelte, sortiert', () => {
    const e = elternAus([
      { groupId: 191, parents: [188, 10] },
      { groupId: 188, children: [191] },
    ]);
    expect(e.get(191)).toEqual([10, 188]);
  });

  it('eine Gruppe ist nicht ihre eigene Obergruppe', () => {
    expect(elternAus([{ groupId: 3, parents: [3] }]).get(3)).toBeUndefined();
  });
});

describe('kinderVon (W3b-4a: Untergruppen der Website)', () => {
  it('direkte Kinder aus parents UND children, Enkel nicht, sortiert', () => {
    const e = elternAus([
      { groupId: 344, children: [347] }, // nur von oben bekannt
      { groupId: 350, parents: [344] }, // nur von unten bekannt
      { groupId: 347, parents: [344], children: [360] }, // 360 = Enkel
    ]);
    expect(kinderVon(e, 344)).toEqual([347, 350]);
    expect(kinderVon(e, 347)).toEqual([360]);
  });

  it('eine Gruppe ohne Kinder (oder unbekannt): leer', () => {
    expect(kinderVon(elternAus([{ groupId: 344, parents: [1] }]), 344)).toEqual([]);
    expect(kinderVon(elternAus([]), 344)).toEqual([]);
  });
});

describe('baumAus', () => {
  it('baut den Baum nach Namen; Gruppen ohne Obergruppe sind Wurzeln', () => {
    const b = baumAus(orgGruppenAus(ROH), elternAus(HIER));
    expect(namen(b)).toEqual([
      'Café Team',
      ['Gottesdienst', [['Technik', ['Stream', 'Tontechnik']]]],
    ]);
  });

  it('Obergruppe nicht sichtbar → die Gruppe steht unter einem Platzhalter (O10-4), statt zu verschwinden', () => {
    const ohneGd = orgGruppenAus(ROH).filter((g) => g.id !== 10);
    const b = baumAus(ohneGd, elternAus(HIER));
    expect(namen(b)).toEqual([
      'Café Team',
      [VERBORGENE_GRUPPE, [['Technik', ['Stream', 'Tontechnik']]]],
    ]);
  });

  it('zwei Obergruppen → steht unter beiden (wie in ChurchTools)', () => {
    const g: OrgGruppe[] = [
      { id: 1, name: 'A', typId: null, statusId: null, farbe: null },
      { id: 2, name: 'B', typId: null, statusId: null, farbe: null },
      { id: 3, name: 'C', typId: null, statusId: null, farbe: null },
    ];
    const b = baumAus(g, new Map([[3, [1, 2]]]));
    expect(namen(b)).toEqual([
      ['A', ['C']],
      ['B', ['C']],
    ]);
  });

  it('ein Kreis bricht nicht: keine Gruppe zweimal auf einem Pfad, und ohne Wurzel bleibt der Baum leer', () => {
    const g: OrgGruppe[] = [
      { id: 1, name: 'A', typId: null, statusId: null, farbe: null },
      { id: 2, name: 'B', typId: null, statusId: null, farbe: null },
      { id: 3, name: 'C', typId: null, statusId: null, farbe: null },
    ];
    // 1 → 2 → 3 → 2 (Kreis unterhalb einer echten Wurzel)
    const b = baumAus(
      g,
      new Map([
        [2, [1, 3]],
        [3, [2]],
      ]),
    );
    expect(namen(b)).toEqual([['A', [['B', ['C']]]]]);
  });
});

describe('nachfahren', () => {
  it('alle Gruppen unterhalb, ohne die Wurzel', () => {
    const [, gd] = baumAus(orgGruppenAus(ROH), elternAus(HIER));
    expect(nachfahren(gd).sort((a, b) => a - b)).toEqual([7, 12, 15]);
  });
});

describe('baumOhneTypen', () => {
  const t = (id: number, name: string, typId: number): OrgGruppe => ({
    id,
    name,
    typId,
    statusId: 1,
    farbe: null,
  });
  // Leitung (Typ 2) → Infos (Verteiler, Typ 9) → Archiv (Typ 2); dazu Verteiler „Ankündigungen“ als Wurzel
  const baum = baumAus(
    [t(1, 'Leitung', 2), t(2, 'Infos', 9), t(3, 'Archiv', 2), t(4, 'Ankündigungen', 9)],
    elternAus([
      { groupId: 1, children: [2] },
      { groupId: 2, children: [3] },
    ]),
  );

  it('blendet den Typ samt allem darunter aus – auch als Wurzel', () => {
    expect(namen(baumOhneTypen(baum, new Set([9])))).toEqual(['Leitung']);
  });

  it('einzelne Gruppen (für alle, O7b-7) – samt Untergruppen, zusammen mit Typen', () => {
    expect(namen(baumOhneTypen(baum, new Set(), new Set([2])))).toEqual([
      'Ankündigungen',
      'Leitung',
    ]);
    expect(namen(baumOhneTypen(baum, new Set([9]), new Set([1])))).toEqual([]);
  });

  it('ohne Auswahl bleibt alles', () => {
    expect(namen(baumOhneTypen(baum, new Set()))).toEqual(namen(baum));
  });
});

describe('knotenNachId', () => {
  it('findet jede Gruppe, bei zwei Obergruppen den ersten Fund', () => {
    const g3: OrgGruppe[] = [1, 2, 3].map((id) => ({
      id,
      name: String.fromCharCode(64 + id),
      typId: null,
      statusId: null,
      farbe: null,
    }));
    const m = knotenNachId(baumAus(g3, new Map([[3, [1, 2]]])));
    expect([...m.keys()].sort()).toEqual([1, 2, 3]);
    expect(m.get(3)?.gruppe.name).toBe('C');
  });
});

// ── O10-4: Obergruppen, die man nicht sehen darf ──
describe('baumAus mit unsichtbaren Obergruppen (O10-4)', () => {
  const g = (id: number, name: string): OrgGruppe => ({
    id,
    name,
    typId: 2,
    statusId: 1,
    farbe: null,
  });
  const gr = (...liste: [number, string][]) => liste.map(([id, n]) => g(id, n));
  /** Der Platzhalter-Knoten (Kasten) und seine Namen darunter. */
  const kasten = (b: Knoten[]) => b.filter((k) => k.verborgen);

  it('Wurzel-Kasten mit zwei Untergruppen: nur der Kasten ist Wurzel, die Gruppen stehen zusammen darunter', () => {
    const b = baumAus(
      gr([1, 'Zeta'], [2, 'Alpha']),
      new Map([
        [1, [9]],
        [2, [9]],
      ]),
    );
    expect(namen(b)).toEqual([[VERBORGENE_GRUPPE, ['Alpha', 'Zeta']]]);
    expect(b[0].verborgen).toBe(true);
    expect(b[0].gruppe).toEqual({
      id: 9,
      name: VERBORGENE_GRUPPE,
      typId: null,
      statusId: null,
      farbe: null,
    });
  });

  it('der Name steht an EINER Stelle: der Platzhalter trägt die Konstante, die Gruppen tragen ihren eigenen Namen', () => {
    const b = baumAus(gr([1, 'A']), new Map([[1, [9]]]));
    expect(b[0].gruppe.name).toBe(VERBORGENE_GRUPPE);
    expect(b[0].kinder[0].verborgen).toBeUndefined();
  });

  it('zwei unsichtbare Obergruppen → zwei Kästen, nach ID, hinter den echten Wurzeln', () => {
    const b = baumAus(
      gr([1, 'A'], [2, 'B'], [3, 'Zzz echt']),
      new Map([
        [1, [20]],
        [2, [10]],
      ]),
    );
    expect(b.map((k) => [k.gruppe.id, !!k.verborgen])).toEqual([
      [3, false],
      [10, true],
      [20, true],
    ]);
    expect(namen(b)).toEqual(['Zzz echt', [VERBORGENE_GRUPPE, ['B']], [VERBORGENE_GRUPPE, ['A']]]);
  });

  it('gemischte Obergruppen (sichtbar + unsichtbar): kein Kasten, die Gruppe steht nur unter der sichtbaren', () => {
    const b = baumAus(gr([1, 'Sichtbar'], [2, 'Kind']), new Map([[2, [1, 9]]]));
    expect(namen(b)).toEqual([['Sichtbar', ['Kind']]]);
    expect(kasten(b)).toEqual([]);
  });

  it('eine Gruppe mit zwei unsichtbaren Obergruppen steht unter beiden Kästen', () => {
    const b = baumAus(gr([1, 'Kind']), new Map([[1, [9, 8]]]));
    expect(namen(b)).toEqual([
      [VERBORGENE_GRUPPE, ['Kind']],
      [VERBORGENE_GRUPPE, ['Kind']],
    ]);
    expect(b.map((k) => k.gruppe.id)).toEqual([8, 9]);
  });

  it('hat die unsichtbare Obergruppe eine sichtbare Obergruppe, hängt der Kasten dort darunter (hinter den echten Kindern)', () => {
    // 5 (sichtbar) → 9 (unsichtbar) → 1; 5 hat außerdem das echte Kind 2.
    const b = baumAus(
      gr([5, 'Groß'], [2, 'Echt'], [1, 'Unter Kasten']),
      new Map([
        [2, [5]],
        [9, [5]],
        [1, [9]],
      ]),
    );
    expect(namen(b)).toEqual([['Groß', ['Echt', [VERBORGENE_GRUPPE, ['Unter Kasten']]]]]);
    expect(b).toHaveLength(1); // kein zusätzlicher Wurzel-Kasten
  });

  it('nur EINE Ebene Platzhalter: unsichtbar unter unsichtbar → ein Kasten als Wurzel', () => {
    const b = baumAus(
      gr([1, 'Kind']),
      new Map([
        [1, [9]],
        [9, [8]],
      ]),
    );
    expect(namen(b)).toEqual([[VERBORGENE_GRUPPE, ['Kind']]]);
    expect(b[0].gruppe.id).toBe(9);
  });

  it('der Platzhalter kommt nie in nachfahren() vor – seine Untergruppen schon', () => {
    const b = baumAus(
      gr([5, 'Groß'], [1, 'Unter Kasten']),
      new Map([
        [9, [5]],
        [1, [9]],
      ]),
    );
    expect(nachfahren(b[0])).toEqual([1]);
  });

  it('knotenNachId kennt den Platzhalter nicht (sein Klick dürfte nie ein Fenster öffnen), die Gruppen darunter schon', () => {
    const m = knotenNachId(baumAus(gr([1, 'Kind']), new Map([[1, [9]]])));
    expect([...m.keys()]).toEqual([1]);
  });
});

describe('baumOhneTypen mit Platzhaltern (O10-4)', () => {
  const g = (id: number, name: string, typId: number): OrgGruppe => ({
    id,
    name,
    typId,
    statusId: 1,
    farbe: null,
  });
  const baum = baumAus(
    [g(1, 'Gruppe A', 9), g(2, 'Gruppe B', 9), g(3, 'Gruppe C', 2)],
    new Map([
      [1, [9]],
      [2, [9]],
      [3, [9]],
    ]),
  );

  it('blendet nur einzelne Untergruppen aus: der Kasten bleibt mit dem Rest', () => {
    expect(namen(baumOhneTypen(baum, new Set([9])))).toEqual([[VERBORGENE_GRUPPE, ['Gruppe C']]]);
  });

  it('sind alle Untergruppen ausgeblendet, verschwindet der Kasten – kein leerer Kasten', () => {
    expect(baumOhneTypen(baum, new Set([9, 2]))).toEqual([]);
    expect(namen(baumOhneTypen(baum, new Set(), new Set([1, 2, 3])))).toEqual([]);
  });

  it('der Kasten selbst wird nie nach Typ oder Gruppe ausgeblendet (auch nicht, wenn seine ID in der Menge steht)', () => {
    const r = baumOhneTypen(baum, new Set(), new Set([9]));
    expect(namen(r)).toEqual([[VERBORGENE_GRUPPE, ['Gruppe A', 'Gruppe B', 'Gruppe C']]]);
    expect(r[0].verborgen).toBe(true);
  });

  it('ohne Auswahl bleibt alles, der Kasten samt Merkmal', () => {
    expect(baumOhneTypen(baum, new Set())).toEqual(baum);
  });
});

describe('gehoertZu – Abschnitt „Gehört zu“ im Gruppenfenster (O10-4)', () => {
  const gruppen: OrgGruppe[] = [{ id: 1, name: 'Sichtbar', typId: 2, statusId: 1, farbe: null }];

  it('nur eine unsichtbare Obergruppe: Überschrift da, NICHT „eigener Bereich“, „Weitere Obergruppe“', () => {
    const z = gehoertZu([9], gruppen, true);
    expect(z).toMatchObject({
      sichtbar: [],
      verborgen: 1,
      ueberschrift: true,
      keine: false,
      weitere: true,
    });
  });

  it('auch ohne Recht steht „Gehört zu“, wenn nur eine unsichtbare Obergruppe da ist', () => {
    expect(gehoertZu([9], gruppen, false)).toMatchObject({ ueberschrift: true, keine: false });
  });

  it('sichtbar und unsichtbar gemischt: beide werden gezählt', () => {
    const z = gehoertZu([1, 9, 8], gruppen, false);
    expect(z.sichtbar.map((x) => x.id)).toEqual([1]);
    expect(z.verborgen).toBe(2);
    expect(z.ueberschrift).toBe(true);
  });

  it('wirklich keine Obergruppe: „eigener Bereich“ nur mit Recht, ohne Recht keine Überschrift', () => {
    expect(gehoertZu([], gruppen, true)).toMatchObject({
      ueberschrift: true,
      keine: true,
      weitere: false,
      verborgen: 0,
    });
    expect(gehoertZu([], gruppen, false)).toMatchObject({ ueberschrift: false, keine: false });
  });
});
