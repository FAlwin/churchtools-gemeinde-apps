import { describe, expect, it } from 'vitest';
import { modulRechtAus } from '../ct/gruppenart';
import {
  datenRechteNummernAus,
  rechteVergleichen,
  type DatenRechteNummern,
  type Recht,
} from '../ct/rollenRechte';
import {
  MODUL_KUERZEL,
  rechteHinweis,
  sollRechte,
  stufeAus,
  stufenAus,
  stufenZumNachziehen,
  untergruppenHinweise,
  verwaltetVon,
  vorschlag,
  wikiNummernAus,
  wahlAus,
  websiteHinweis,
  type Kategorien,
  type UntergruppeStand,
  type WikiNummern,
} from './rechte';

/** Aufbau wie `GET /permissions/definitions` (Test-Instanz, Modul `website`; Nummern aus Messung W3b-0). */
const DEFINITIONEN = {
  modules: [
    {
      key: MODUL_KUERZEL,
      permissions: [
        { authId: 2080, key: 'view' },
        { authId: 2081, key: 'view custom category' },
        { authId: 2085, key: 'view custom data' },
        { authId: 2086, key: 'create custom data' },
        { authId: 2087, key: 'edit custom data' },
        { authId: 2088, key: 'delete custom data' },
      ],
    },
    {
      // Wiki-Rechte (Messung W4, Test-Instanz); `view` (501) wird nicht gebraucht.
      key: 'churchwiki',
      permissions: [
        { authId: 501, key: 'view' },
        { authId: 502, key: 'view category' },
        { authId: 503, key: 'edit category' },
      ],
    },
  ],
};
const N = datenRechteNummernAus(DEFINITIONEN, MODUL_KUERZEL) as DatenRechteNummern;
const KAT: Kategorien = { entwuerfe: 104, veroeffentlicht: 107 };
const E = KAT.entwuerfe;
const V = KAT.veroeffentlicht;
const r = (rolle: number, authId: number, dataId: number | null = null): Recht => ({
  rolle,
  authId,
  dataId,
});
const soll = (stufe: 'keine' | 'redakteur' | 'leitung', rolle = 1) =>
  sollRechte([{ rolle, stufe }], KAT, N);
const hat = (rechte: Recht[], authId: number, dataId: number | null) =>
  rechte.some((x) => x.authId === authId && x.dataId === dataId);

describe('sollRechte', () => {
  it('Kein Zugriff: nichts', () => {
    expect(soll('keine')).toEqual([]);
  });

  it('Redakteur: Modul sehen; Entwürfe sehen/anlegen/ändern/löschen; Veröffentlicht NUR sehen', () => {
    const s = soll('redakteur');
    expect(hat(s, N.modulSehen, null)).toBe(true);
    for (const a of [
      N.kategorieSehen,
      N.datenSehen,
      N.datenAnlegen,
      N.datenAendern,
      N.datenLoeschen,
    ])
      expect(hat(s, a, E)).toBe(true);
    expect(hat(s, N.kategorieSehen, V)).toBe(true);
    expect(hat(s, N.datenSehen, V)).toBe(true);
    for (const a of [N.datenAnlegen, N.datenAendern, N.datenLoeschen])
      expect(hat(s, a, V)).toBe(false);
    expect(s).toHaveLength(1 + 5 + 2);
  });

  it('Leitung: wie Redakteur, dazu Veröffentlicht anlegen/ändern/löschen', () => {
    const s = soll('leitung');
    for (const a of [N.datenAnlegen, N.datenAendern, N.datenLoeschen]) {
      expect(hat(s, a, V)).toBe(true);
      expect(hat(s, a, E)).toBe(true);
    }
    expect(s).toHaveLength(1 + 5 + 5);
    // Redakteur ist eine Teilmenge der Leitung.
    const red = soll('redakteur').map((x) => `${x.authId}:${x.dataId}`);
    const lei = new Set(s.map((x) => `${x.authId}:${x.dataId}`));
    expect(red.every((k) => lei.has(k))).toBe(true);
  });

  it('jede Rolle bekommt ihr eigenes Soll; rolle steht an jedem Recht', () => {
    const s = sollRechte(
      [
        { rolle: 1, stufe: 'leitung' },
        { rolle: 2, stufe: 'redakteur' },
        { rolle: 3, stufe: 'keine' },
      ],
      KAT,
      N,
    );
    expect(new Set(s.map((x) => x.rolle))).toEqual(new Set([1, 2]));
    expect(s.filter((x) => x.rolle === 2)).toHaveLength(8);
    expect(s.filter((x) => x.rolle === 1)).toHaveLength(11);
  });
});

describe('Ausrichten (Soll gegen Ist) – nur UNSERE Kategorien', () => {
  const verwaltet = verwaltetVon(KAT, N);

  it('entzieht Veröffentlicht-Schreiben bei der Herabstufung Leitung → Redakteur, nichts sonst', () => {
    const ist = [
      ...soll('leitung'),
      r(1, N.datenAnlegen, 999), // fremde Kategorie von Hand
      r(1, 10119), // Zusatzrecht von Hand
    ];
    const p = rechteVergleichen(soll('redakteur'), ist, verwaltet, N.modulSehen);
    expect(p.setzen).toEqual([]);
    expect(p.entziehen.map((x) => [x.authId, x.dataId])).toEqual([
      [N.datenAnlegen, V],
      [N.datenAendern, V],
      [N.datenLoeschen, V],
    ]);
    expect(p.nachschieben).not.toBeNull();
  });

  it('„Kein Zugriff“ entzieht beide Kategorien, lässt „Modul sehen“ und Fremdes stehen', () => {
    const ist = [...soll('redakteur'), r(1, N.datenSehen, 999)];
    const p = rechteVergleichen(soll('keine'), ist, verwaltet, N.modulSehen);
    expect(p.entziehen.every((x) => x.dataId === E || x.dataId === V)).toBe(true);
    expect(p.entziehen).toHaveLength(7);
    expect(p.entziehen.some((x) => x.authId === N.modulSehen)).toBe(false);
    expect(p.entziehen.some((x) => x.dataId === 999)).toBe(false);
  });

  it('Hochstufen Redakteur → Leitung setzt nur das Fehlende', () => {
    const p = rechteVergleichen(soll('leitung'), soll('redakteur'), verwaltet, N.modulSehen);
    expect(p.setzen).toHaveLength(3);
    expect(p.entziehen).toEqual([]);
    expect(p.nachschieben).toBeNull();
  });
});

describe('stufeAus – die Stufe kommt aus den Rechten (nichts wird zusätzlich gespeichert)', () => {
  it.each(['keine', 'redakteur', 'leitung'] as const)(
    'Rechte der Stufe „%s“ ergeben diese Stufe',
    (st) => {
      expect(stufeAus(1, soll(st), KAT, N)).toBe(st);
    },
  );

  it('Rechte anderer Rollen zählen nicht', () => {
    expect(stufeAus(1, soll('leitung', 2), KAT, N)).toBe('keine');
    expect(stufeAus(2, [...soll('redakteur', 1), ...soll('leitung', 2)], KAT, N)).toBe('leitung');
  });

  it('nur fremde Rechte an der Rolle: Kein Zugriff', () => {
    expect(stufeAus(1, [r(1, N.modulSehen), r(1, N.datenSehen, 999), r(1, 10119)], KAT, N)).toBe(
      'keine',
    );
  });

  it('Mischzustand: Redakteur mit zusätzlichem Schreiben in Veröffentlicht, aber ohne Entwürfe-Löschen → weicht ab', () => {
    const ist = soll('leitung').filter((x) => !(x.authId === N.datenLoeschen && x.dataId === E));
    expect(stufeAus(1, ist, KAT, N)).toBe('abweicht');
  });

  it('Mischzustand: Leitung, der ein Leserecht an Veröffentlicht fehlt → weicht ab', () => {
    const ist = soll('leitung').filter((x) => !(x.authId === N.datenSehen && x.dataId === V));
    expect(stufeAus(1, ist, KAT, N)).toBe('abweicht');
  });

  it('Mischzustand: Redakteur mit überzähligem Anlegen in Veröffentlicht (nur das) → Leitung wäre unvollständig → weicht ab', () => {
    expect(stufeAus(1, [...soll('redakteur'), r(1, N.datenAnlegen, V)], KAT, N)).toBe('abweicht');
  });

  it('nur in „Veröffentlicht“ schreiben, in Entwürfen nichts → weicht ab (keine Leitung geraten)', () => {
    expect(
      stufeAus(1, [r(1, N.modulSehen), r(1, N.datenAnlegen, V), r(1, N.kategorieSehen, V)], KAT, N),
    ).toBe('abweicht');
  });

  it('„Modul sehen“ fehlt bei sonst vollständigen Redakteur-Rechten → weicht ab', () => {
    expect(
      stufeAus(
        1,
        soll('redakteur').filter((x) => x.authId !== N.modulSehen),
        KAT,
        N,
      ),
    ).toBe('abweicht');
  });

  it('stufenAus liefert je Rolle eine Zeile, auch ohne Rechte', () => {
    expect(stufenAus([1, 2, 3], [...soll('leitung', 1), ...soll('redakteur', 2)], KAT, N)).toEqual([
      { rolle: 1, stufe: 'leitung' },
      { rolle: 2, stufe: 'redakteur' },
      { rolle: 3, stufe: 'keine' },
    ]);
  });
});

describe('Vorbelegung (E-W21)', () => {
  const ROLLEN = [
    { id: 10, name: 'Leiter', leitung: true },
    { id: 11, name: 'Co-Leiter', leitung: true },
    { id: 12, name: 'Mitarbeiter', leitung: false },
    { id: 13, name: 'Coach', leitung: false },
  ];

  it('Rollen mit Leiter-Kennzeichen = Leitung, alle anderen = Redakteur', () => {
    expect(vorschlag(ROLLEN)).toEqual([
      { rolle: 10, stufe: 'leitung' },
      { rolle: 11, stufe: 'leitung' },
      { rolle: 12, stufe: 'redakteur' },
      { rolle: 13, stufe: 'redakteur' },
    ]);
  });

  it('wahlAus: gesetzte Stufen aus ChurchTools, bei „weicht ab“ und „kein Zugriff“ …', () => {
    const w = wahlAus(ROLLEN, [
      { rolle: 10, stufe: 'redakteur' },
      { rolle: 11, stufe: 'abweicht' },
      { rolle: 12, stufe: 'keine' },
    ]);
    expect(w).toEqual([
      { rolle: 10, stufe: 'redakteur' },
      { rolle: 11, stufe: 'leitung' }, // weicht ab → Vorschlag
      { rolle: 12, stufe: 'keine' }, // bewusst „keine“ bleibt stehen
      { rolle: 13, stufe: 'redakteur' }, // unbekannt → Vorschlag
    ]);
  });
});

describe('rechteHinweis (Prüfung beim Start)', () => {
  const ROLLEN = [
    { id: 1, name: 'Leiter', leitung: true },
    { id: 2, name: 'Mitarbeiter', leitung: false },
  ];

  it('alles stimmt: kein Hinweis', () => {
    expect(
      rechteHinweis(ROLLEN, [
        { rolle: 1, stufe: 'leitung' },
        { rolle: 2, stufe: 'redakteur' },
      ]),
    ).toBeNull();
  });

  it('nur manche Rollen haben Rechte, die anderen bewusst keine: kein Hinweis', () => {
    expect(
      rechteHinweis(ROLLEN, [
        { rolle: 1, stufe: 'leitung' },
        { rolle: 2, stufe: 'keine' },
      ]),
    ).toBeNull();
  });

  it('weicht eine Rolle ab: Hinweis mit ihrem Namen', () => {
    expect(
      rechteHinweis(ROLLEN, [
        { rolle: 1, stufe: 'leitung' },
        { rolle: 2, stufe: 'abweicht' },
      ]),
    ).toEqual({ art: 'abweicht', rollen: ['Mitarbeiter'] });
  });

  it('keine Rolle hat Rechte: Hinweis „nichts“', () => {
    expect(
      rechteHinweis(ROLLEN, [
        { rolle: 1, stufe: 'keine' },
        { rolle: 2, stufe: 'keine' },
      ]),
    ).toEqual({ art: 'nichts' });
  });
});

describe('Untergruppen (W3b-4a): Soll, verwaltetVon, Stufe', () => {
  /** Wie auf der Test-Instanz: 117 = `veroeffentlicht-g347` (Jugend), 118 = eine zweite Untergruppe 350. */
  const JUGEND = { gruppe: 347, kategorie: 117 };
  const ZWEITE = { gruppe: 350, kategorie: 118 };
  const VOLL: Kategorien = { ...KAT, untergruppen: [JUGEND, ZWEITE] };
  const SCHREIBEN = [N.datenAnlegen, N.datenAendern, N.datenLoeschen];
  const LESEN = [N.kategorieSehen, N.datenSehen];
  const an = (rechte: Recht[], kat: number) =>
    rechte
      .filter((x) => x.dataId === kat)
      .map((x) => x.authId)
      .sort();
  const sortiert = (l: number[]) => [...l].sort();

  it('Website-Rollen ohne Untergruppen: dasselbe Soll wie bisher (Feld fehlt oder leer)', () => {
    expect(sollRechte([{ rolle: 1, stufe: 'leitung' }], { ...KAT, untergruppen: [] }, N)).toEqual(
      soll('leitung'),
    );
  });

  it('Website-Redakteur liest ALLE Untergruppen-Kategorien, schreibt in keine', () => {
    const s = sollRechte([{ rolle: 1, stufe: 'redakteur' }], VOLL, N);
    expect(an(s, 117)).toEqual(sortiert(LESEN));
    expect(an(s, 118)).toEqual(sortiert(LESEN));
  });

  it('Website-Leitung schreibt in ALLE Untergruppen-Kategorien', () => {
    const s = sollRechte([{ rolle: 1, stufe: 'leitung' }], VOLL, N);
    expect(an(s, 117)).toEqual(sortiert([...LESEN, ...SCHREIBEN]));
    expect(an(s, 118)).toEqual(sortiert([...LESEN, ...SCHREIBEN]));
  });

  it('Untergruppen-Redakteur: Modul, Entwürfe schreiben, Veröffentlicht der Website LESEN, eigene Kategorie lesen – sonst nichts', () => {
    const s = sollRechte([{ rolle: 3320, stufe: 'redakteur' }], VOLL, N, JUGEND);
    expect(hat(s, N.modulSehen, null)).toBe(true);
    expect(an(s, E)).toEqual(sortiert([...LESEN, ...SCHREIBEN]));
    expect(an(s, V)).toEqual(sortiert(LESEN));
    expect(an(s, 117)).toEqual(sortiert(LESEN));
    expect(an(s, 118)).toEqual([]);
  });

  it('Untergruppen-Leitung schreibt NUR in die eigene Kategorie – nie in Veröffentlicht der Website oder einer anderen Untergruppe', () => {
    const s = sollRechte([{ rolle: 3323, stufe: 'leitung' }], VOLL, N, JUGEND);
    expect(an(s, 117)).toEqual(sortiert([...LESEN, ...SCHREIBEN]));
    expect(an(s, V)).toEqual(sortiert(LESEN));
    expect(an(s, 118)).toEqual([]);
  });

  it('Untergruppe „Kein Zugriff“: nichts', () => {
    expect(sollRechte([{ rolle: 3320, stufe: 'keine' }], VOLL, N, JUGEND)).toEqual([]);
  });

  it('verwaltetVon: auch die Kategorien ALLER eingerichteten Untergruppen gehören uns – Fremdes nicht', () => {
    const v = verwaltetVon(VOLL, N);
    expect(v(r(1, N.datenSehen, 117))).toBe(true);
    expect(v(r(1, N.datenAnlegen, 118))).toBe(true);
    expect(v(r(1, N.datenSehen, 999))).toBe(false);
    expect(verwaltetVon(KAT, N)(r(1, N.datenSehen, 117))).toBe(false);
  });

  it('Herabstufen einer Website-Leitung entzieht auch das Schreiben in den Untergruppen-Kategorien', () => {
    const ist = sollRechte([{ rolle: 1, stufe: 'leitung' }], VOLL, N);
    const p = rechteVergleichen(
      sollRechte([{ rolle: 1, stufe: 'redakteur' }], VOLL, N),
      ist,
      verwaltetVon(VOLL, N),
      N.modulSehen,
    );
    expect(
      p.entziehen
        .filter((x) => x.dataId === 117)
        .map((x) => x.authId)
        .sort(),
    ).toEqual(sortiert(SCHREIBEN));
  });

  it('stufeAus einer Untergruppen-Rolle: Schreiben in die EIGENE Kategorie = Leitung', () => {
    const ist = [
      ...sollRechte([{ rolle: 3323, stufe: 'leitung' }], VOLL, N, JUGEND),
      ...sollRechte([{ rolle: 3320, stufe: 'redakteur' }], VOLL, N, JUGEND),
    ];
    expect(stufenAus([3323, 3320], ist, VOLL, N, JUGEND)).toEqual([
      { rolle: 3323, stufe: 'leitung' },
      { rolle: 3320, stufe: 'redakteur' },
    ]);
  });

  it('stufeAus einer Untergruppen-Rolle: ohne Lesen in Veröffentlicht der Website (Stand der Messung) → weicht ab', () => {
    const ist = sollRechte([{ rolle: 3320, stufe: 'redakteur' }], VOLL, N, JUGEND).filter(
      (x) => x.dataId !== V,
    );
    expect(stufeAus(3320, ist, VOLL, N, JUGEND)).toBe('abweicht');
  });

  it('stufeAus einer Untergruppen-Rolle, die in Veröffentlicht der Website schreibt → weicht ab', () => {
    const ist = [
      ...sollRechte([{ rolle: 3320, stufe: 'leitung' }], VOLL, N, JUGEND),
      r(3320, N.datenAnlegen, V),
    ];
    expect(stufeAus(3320, ist, VOLL, N, JUGEND)).toBe('abweicht');
  });

  it('stufeAus einer Website-Rolle, der die Rechte an einer Untergruppe fehlen → weicht ab', () => {
    expect(stufeAus(1, soll('leitung'), VOLL, N)).toBe('abweicht');
  });
});

describe('stufenZumNachziehen (W3b-4a): die heutigen Stufen der Website-Rollen', () => {
  const VOLL: Kategorien = { ...KAT, untergruppen: [{ gruppe: 347, kategorie: 117 }] };

  it('Stufen kommen aus Entwürfe/Veröffentlicht der Website – fehlende Untergruppen-Rechte machen sie NICHT zu „weicht ab“', () => {
    const ist = [...soll('leitung', 3290), ...soll('redakteur', 3287)];
    expect(stufenZumNachziehen([3290, 3287, 3296], ist, VOLL, N)).toEqual([
      { rolle: 3290, stufe: 'leitung' },
      { rolle: 3287, stufe: 'redakteur' },
      { rolle: 3296, stufe: 'keine' },
    ]);
  });

  it('nicht neu vorbelegt: eine Leiter-Rolle, die heute Redakteur ist, bleibt Redakteur', () => {
    expect(stufenZumNachziehen([3290], soll('redakteur', 3290), VOLL, N)).toEqual([
      { rolle: 3290, stufe: 'redakteur' },
    ]);
  });

  it('eine Rolle, die schon an der Website abweicht, wird nicht angefasst', () => {
    const ist = [...soll('redakteur', 3287), r(3287, N.datenAnlegen, V)];
    expect(stufenZumNachziehen([3287], ist, VOLL, N)).toEqual([]);
  });
});

describe('Hinweise beim Start mit Untergruppen (W3b-4a)', () => {
  const rollen = [
    { id: 3323, name: 'Leiter', leitung: true },
    { id: 3320, name: 'Mitarbeiter', leitung: false },
  ];
  const stand = (o: Partial<UntergruppeStand>): UntergruppeStand => ({
    gruppe: 347,
    name: 'Website – Jugend',
    kategorie: 117,
    rollen,
    ist: [
      { rolle: 3323, stufe: 'leitung' },
      { rolle: 3320, stufe: 'redakteur' },
    ],
    ...o,
  });

  it('nicht eingerichtet → Hinweis; eingerichtet und stimmig → keiner; abweichend → mit den Rollen', () => {
    expect(untergruppenHinweise([stand({ kategorie: null, ist: [] })])).toEqual([
      { name: 'Website – Jugend', art: 'nicht-eingerichtet' },
    ]);
    expect(untergruppenHinweise([stand({})])).toEqual([]);
    expect(
      untergruppenHinweise([
        stand({
          ist: [
            { rolle: 3323, stufe: 'leitung' },
            { rolle: 3320, stufe: 'abweicht' },
          ],
        }),
      ]),
    ).toEqual([{ name: 'Website – Jugend', art: 'abweicht', rollen: ['Mitarbeiter'] }]);
  });

  it('eingerichtet, alle Rollen „Kein Zugriff“: Entscheidung des Admins, kein Hinweis', () => {
    expect(
      untergruppenHinweise([
        stand({
          ist: [
            { rolle: 3323, stufe: 'keine' },
            { rolle: 3320, stufe: 'keine' },
          ],
        }),
      ]),
    ).toEqual([]);
  });

  it('websiteHinweis: ohne Untergruppen-Hinweise unverändert der Hinweis der Website; sonst zusammen', () => {
    const u = [{ name: 'X', art: 'nicht-eingerichtet' as const }];
    expect(websiteHinweis(null, [])).toBeNull();
    expect(websiteHinweis({ art: 'nichts' }, [])).toEqual({ art: 'nichts' });
    expect(websiteHinweis(null, u)).toEqual({ art: 'untergruppen', untergruppen: u });
    expect(websiteHinweis({ art: 'abweicht', rollen: ['A'] }, u)).toEqual({
      art: 'abweicht',
      rollen: ['A'],
      untergruppen: u,
    });
  });
});

describe('Bildablage (W4-1): Wiki-Rechte 502/503 an der Wiki-Kategorie', () => {
  const NW: DatenRechteNummern & WikiNummern = { ...N, ...wikiNummernAus(DEFINITIONEN)! };
  const BILDER = 999;
  const MIT: Kategorien = { ...KAT, bilder: BILDER };
  const UG = { gruppe: 347, kategorie: 117 };
  const wiki = (rechte: Recht[], rolle?: number) =>
    rechte.filter(
      (x) =>
        (rolle === undefined || x.rolle === rolle) &&
        (x.authId === NW.wikiSehen || x.authId === NW.wikiBearbeiten),
    );
  const WIKI_VIEW_ALLE = modulRechtAus(DEFINITIONEN, 'churchwiki', 'view');

  it('die Nummern kommen aus den Definitionen – fehlt eines der zwei Rechte, gibt es keine', () => {
    expect(wikiNummernAus(DEFINITIONEN)).toEqual({ wikiSehen: 502, wikiBearbeiten: 503 });
    expect(wikiNummernAus({ modules: [] })).toBeNull();
    expect(
      wikiNummernAus({
        modules: [{ key: 'churchwiki', permissions: [{ authId: 502, key: 'view category' }] }],
      }),
    ).toBeNull();
  });

  it('Redakteur UND Leitung der Website: je beide Wiki-Rechte an der Bildablage – und sonst nichts im Wiki', () => {
    for (const stufe of ['redakteur', 'leitung'] as const) {
      const s = sollRechte([{ rolle: 1, stufe }], MIT, NW);
      expect(wiki(s).map((x) => [x.authId, x.dataId])).toEqual([
        [NW.wikiSehen, BILDER],
        [NW.wikiBearbeiten, BILDER],
      ]);
      expect(s.some((x) => x.authId === WIKI_VIEW_ALLE)).toBe(false); // „alle Wiki-Kategorien sehen“ nie
    }
  });

  it('Redakteur UND Leitung einer Untergruppe: ebenfalls beide Wiki-Rechte', () => {
    for (const stufe of ['redakteur', 'leitung'] as const) {
      const s = sollRechte([{ rolle: 3320, stufe }], { ...MIT, untergruppen: [UG] }, NW, UG);
      expect(wiki(s).map((x) => [x.authId, x.dataId])).toEqual([
        [NW.wikiSehen, BILDER],
        [NW.wikiBearbeiten, BILDER],
      ]);
    }
  });

  it('„Kein Zugriff“ bekommt nichts; ohne `bilder` im Soll steht auch kein Wiki-Recht darin', () => {
    expect(sollRechte([{ rolle: 1, stufe: 'keine' }], MIT, NW)).toEqual([]);
    expect(sollRechte([{ rolle: 3320, stufe: 'keine' }], MIT, NW, UG)).toEqual([]);
    expect(wiki(sollRechte([{ rolle: 1, stufe: 'leitung' }], KAT, NW))).toEqual([]);
  });

  it('ohne Wiki-Nummern lässt sich keine Bildablage rechnen: es wirft, statt sie still wegzulassen', () => {
    expect(() => sollRechte([{ rolle: 1, stufe: 'redakteur' }], MIT, N)).toThrow(/Wiki-Rechte/);
  });

  it('verwaltetVon: genau die zwei Wiki-Rechte an der Bildablage – Wiki-Rechte an ANDEREN Wiki-Kategorien nie', () => {
    const v = verwaltetVon(MIT, NW);
    expect(v(r(1, NW.wikiSehen, BILDER))).toBe(true);
    expect(v(r(1, NW.wikiBearbeiten, BILDER))).toBe(true);
    expect(v(r(1, NW.wikiSehen, 555))).toBe(false);
    expect(v(r(1, NW.wikiBearbeiten, 555))).toBe(false);
    expect(v(r(1, WIKI_VIEW_ALLE as number, null))).toBe(false);
    expect(v(r(1, WIKI_VIEW_ALLE as number, BILDER))).toBe(false);
    // Ohne Bildablage im Soll gehört uns im Wiki gar nichts.
    expect(verwaltetVon(KAT, NW)(r(1, NW.wikiSehen, BILDER))).toBe(false);
  });

  it('Herabstufen auf „Kein Zugriff“ entzieht die Wiki-Rechte an der Bildablage – und nur die', () => {
    const fremd = [r(1, NW.wikiSehen, 555), r(1, NW.wikiBearbeiten, 555)];
    const ist = [...sollRechte([{ rolle: 1, stufe: 'redakteur' }], MIT, NW), ...fremd];
    const p = rechteVergleichen(
      sollRechte([{ rolle: 1, stufe: 'keine' }], MIT, NW),
      ist,
      verwaltetVon(MIT, NW),
      NW.modulSehen,
    );
    expect(wiki(p.entziehen).map((x) => x.dataId)).toEqual([BILDER, BILDER]);
    expect(p.entziehen.some((x) => x.dataId === 555)).toBe(false);
  });

  it('stufeAus: ohne die Wiki-Rechte weicht die Rolle ab; mit ihnen ist sie, was sie war; Wiki-Rechte allein sind „weicht ab“, nicht „keine“', () => {
    const ohne = sollRechte([{ rolle: 1, stufe: 'leitung' }], KAT, NW);
    expect(stufeAus(1, ohne, MIT, NW)).toBe('abweicht');
    for (const st of ['redakteur', 'leitung'] as const) {
      expect(stufeAus(1, sollRechte([{ rolle: 1, stufe: st }], MIT, NW), MIT, NW)).toBe(st);
    }
    expect(stufeAus(1, [r(1, NW.wikiSehen, BILDER)], MIT, NW)).toBe('abweicht');
    // Ohne Bildablage im Soll bleibt alles beim Alten.
    expect(stufeAus(1, ohne, KAT, NW)).toBe('leitung');
  });

  it('stufenZumNachziehen: eine Website-Rolle ohne Wiki-Rechte wird mit ihrer Stufe nachgezogen, nicht übersprungen', () => {
    const ist = sollRechte([{ rolle: 1, stufe: 'leitung' }], KAT, NW);
    expect(stufenZumNachziehen([1], ist, { ...MIT, untergruppen: [UG] }, NW)).toEqual([
      { rolle: 1, stufe: 'leitung' },
    ]);
  });

  it('Hinweis: fehlende Bildablage steht zusätzlich da – allein oder neben den anderen Hinweisen', () => {
    expect(websiteHinweis(null, [], true)).toEqual({ art: 'bildablage' });
    expect(websiteHinweis(null, [], false)).toBeNull();
    expect(websiteHinweis({ art: 'nichts' }, [], true)).toEqual({
      art: 'nichts',
      bildablage: true,
    });
    expect(
      websiteHinweis(null, [{ name: 'Jugend', art: 'nicht-eingerichtet' }], true),
    ).toMatchObject({ art: 'untergruppen', bildablage: true });
    expect(websiteHinweis({ art: 'abweicht', rollen: ['X'] }, [], false)).toEqual({
      art: 'abweicht',
      rollen: ['X'],
    });
  });
});

describe('Status des Bau-Dienstes (W5-4a, W5-4b-2): `baudienst-g<ID>` – alle lesen, nur die Leitung der Website schreibt (nie löschen)', () => {
  const B = 150;
  const mitB: Kategorien = { ...KAT, baudienst: B };
  const JUGEND = { gruppe: 347, kategorie: 117 };
  const stufen = ['redakteur', 'leitung'] as const;

  it('Rolle der Website (redakteur): Kategorie sehen + Daten sehen an der Status-Kategorie – kein Anlegen, Ändern, Löschen', () => {
    const am = sollRechte([{ rolle: 1, stufe: 'redakteur' }], mitB, N).filter(
      (x) => x.dataId === B,
    );
    expect(am.map((x) => x.authId).sort()).toEqual([N.kategorieSehen, N.datenSehen].sort());
  });

  it('Rolle der Website (leitung): dazu Daten anlegen + ändern (der Wunsch an den Bau-Dienst, W5-4b-2) – NIE löschen', () => {
    const am = sollRechte([{ rolle: 1, stufe: 'leitung' }], mitB, N).filter((x) => x.dataId === B);
    expect(am.map((x) => x.authId).sort()).toEqual(
      [N.kategorieSehen, N.datenSehen, N.datenAnlegen, N.datenAendern].sort(),
    );
    expect(am.some((x) => x.authId === N.datenLoeschen)).toBe(false);
  });

  it('Rollen einer UNTERGRUPPE schreiben dort nie – auch nicht als Leitung (der Knopf wirkt auf die ganze Website)', () => {
    for (const stufe of stufen) {
      const am = sollRechte([{ rolle: 1, stufe }], mitB, N, JUGEND).filter((x) => x.dataId === B);
      expect(am.map((x) => x.authId).sort()).toEqual([N.kategorieSehen, N.datenSehen].sort());
    }
  });

  it.each(stufen)(
    'Rolle einer UNTERGRUPPE (%s) liest sie auch – das Recht steht vor dem Abzweig für Untergruppen',
    (stufe) => {
      const am = sollRechte([{ rolle: 1, stufe }], mitB, N, JUGEND).filter((x) => x.dataId === B);
      expect(am.map((x) => x.authId).sort()).toEqual([N.kategorieSehen, N.datenSehen].sort());
    },
  );

  it('„Kein Zugriff“ bekommt nichts; ohne `baudienst` im Soll gibt es keine Rechte daran (alte Website)', () => {
    expect(sollRechte([{ rolle: 1, stufe: 'keine' }], mitB, N)).toEqual([]);
    expect(sollRechte([{ rolle: 1, stufe: 'leitung' }], KAT, N).some((x) => x.dataId === B)).toBe(
      false,
    );
  });

  it('gehört zu dem, was entzogen werden darf (`verwaltetVon`) – aber nur die vier Daten-Rechte dieser Kategorie', () => {
    const v = verwaltetVon(mitB, N);
    expect(v(r(1, N.datenSehen, B))).toBe(true);
    expect(v(r(1, N.datenAnlegen, B))).toBe(true);
    expect(v(r(1, N.datenSehen, 999))).toBe(false);
    expect(verwaltetVon(KAT, N)(r(1, N.datenSehen, B))).toBe(false);
  });

  it('Stufe: fehlt einer Rolle das Lesen der Status-Kategorie, „weicht ab“ – bis „Rechte setzen“ es nachzieht', () => {
    const soll = sollRechte([{ rolle: 1, stufe: 'redakteur' }], mitB, N);
    expect(stufeAus(1, soll, mitB, N)).toBe('redakteur');
    expect(
      stufeAus(
        1,
        soll.filter((x) => x.dataId !== B),
        mitB,
        N,
      ),
    ).toBe('abweicht');
    // Ein Redakteur, dem jemand von Hand Schreibrechte gab, weicht ebenfalls ab.
    expect(stufeAus(1, [...soll, r(1, N.datenAendern, B)], mitB, N)).toBe('abweicht');
  });

  it('Stufe (W5-4b-2): die Leitung kennt das neue Soll – ihr fehlendes Schreiben an der Status-Kategorie ist „weicht ab“, Löschen ebenso', () => {
    const soll = sollRechte([{ rolle: 1, stufe: 'leitung' }], mitB, N);
    expect(stufeAus(1, soll, mitB, N)).toBe('leitung');
    // Eine Leitung von VOR W5-4b-2 (nur Lesen an der Status-Kategorie): weicht ab, bis „Rechte setzen“ nachzieht.
    const alt = soll.filter(
      (x) => !(x.dataId === B && (x.authId === N.datenAnlegen || x.authId === N.datenAendern)),
    );
    expect(stufeAus(1, alt, mitB, N)).toBe('abweicht');
    // Ein überzähliges „Löschen“ an der Status-Kategorie auch.
    expect(stufeAus(1, [...soll, r(1, N.datenLoeschen, B)], mitB, N)).toBe('abweicht');
  });

  it('Stufe (W5-4b-2): die Leitung einer UNTERGRUPPE mit Schreibrecht an der Status-Kategorie weicht ab', () => {
    const soll = sollRechte([{ rolle: 1, stufe: 'leitung' }], mitB, N, JUGEND);
    expect(stufeAus(1, soll, mitB, N, JUGEND)).toBe('leitung');
    expect(stufeAus(1, [...soll, r(1, N.datenAnlegen, B)], mitB, N, JUGEND)).toBe('abweicht');
  });

  it('Entziehen: „Rechte setzen“ nimmt einem Redakteur das Schreiben an der Status-Kategorie wieder – `verwaltetVon` zählt sie als unsere', () => {
    const v = verwaltetVon(mitB, N);
    expect(v(r(1, N.datenAnlegen, B))).toBe(true);
    expect(v(r(1, N.datenAendern, B))).toBe(true);
  });

  it('Nachziehen einer Untergruppe: die Stufen der Website-Rollen entstehen ohne die Status-Kategorie (sonst würden sie übersprungen)', () => {
    const ist = sollRechte([{ rolle: 1, stufe: 'leitung' }], KAT, N);
    expect(stufenZumNachziehen([1], ist, mitB, N)).toEqual([{ rolle: 1, stufe: 'leitung' }]);
  });

  it('Hinweis beim Start: fehlt die Status-Kategorie, steht es im Hinweis – allein, mit der Bildablage und mit anderem', () => {
    expect(websiteHinweis(null, [], false, true)).toEqual({ art: 'baudienst' });
    expect(websiteHinweis(null, [], true, true)).toEqual({ art: 'bildablage', baudienst: true });
    expect(websiteHinweis({ art: 'nichts' }, [], false, true)).toEqual({
      art: 'nichts',
      baudienst: true,
    });
    expect(websiteHinweis(null, [], false, false)).toBeNull();
  });
});
