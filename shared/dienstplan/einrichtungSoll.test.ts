import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import { DATEN_RECHT_SCHLUESSEL } from '../ct/rollenRechte';
import type { Punkt } from '../ct/einrichtung';
import {
  auswahlAus,
  erstEinrichtung,
  fremdeAblage,
  personenIn,
  planungsrechtId,
  punkteAus,
  vorschlagFuer,
  type Auswahl,
  type Namen,
} from './einrichtungSoll';

const ROLLEN = [
  { id: 71, name: 'Leiter', leitung: true },
  { id: 72, name: 'Mitarbeiter', leitung: false },
  { id: 73, name: 'Organisator', leitung: false },
];
const NAMEN: Namen = {
  dienstgruppe: (id) => (id === 3 ? 'Technik' : 'Musik'),
  gruppe: () => 'Technikteam',
  rolle: (_g, id) => ROLLEN.find((r) => r.id === id) ?? null,
};
const AUSWAHL: Auswahl = {
  dienstgruppen: [{ id: 3, gruppen: [{ id: 7, mitarbeit: [72], planer: [71, 73], frei: true }] }],
  weggelassen: ['mitmachen:72'],
  fertig: true,
};
const rechteVon = (punkte: Punkt[], id: string) => {
  const p = punkte.find((x) => x.id === id);
  return p?.art === 'rechte' ? p.rechte : null;
};

const ANLEITUNG = readFileSync(
  fileURLToPath(new URL('../../docs/betrieb/DIENSTPLANER.md', import.meta.url)),
  'utf8',
);

/** „Das setzt der Assistent“ in der Anleitung: je Zeile Schlüssel → die Punkte, in denen er vorkommt. */
function tabelle(): Map<string, string[]> {
  const teil = ANLEITUNG.split('**Das setzt der Assistent**')[1].split('\n\n')[1];
  const m = new Map<string, string[]>();
  for (const zeile of teil.split('\n')) {
    const z = /\(`([^`]+)`\)[^|]*\|([^|]*)\|([^|]*)\|([^|]*)\|([^|]*)\|/.exec(zeile);
    if (z)
      m.set(
        z[1],
        ['mitmachen', 'frei', 'planen', 'planungsrecht'].filter((_, i) => z[i + 2].includes('✓')),
      );
  }
  return m;
}

describe('Soll gegen die Rechte-Tabelle der Anleitung', () => {
  it('jedes Recht steht dort genau bei den Punkten, die es setzen – und keins zu viel', () => {
    const punkte = punkteAus(AUSWAHL, NAMEN);
    const soll = new Map<string, string[]>();
    for (const art of ['mitmachen', 'frei', 'planen', 'planungsrecht'])
      for (const r of rechteVon(punkte, `${art}:${art === 'frei' ? 72 : 73}`) ?? []) {
        const s = 'modul' in r ? r.schluessel : DATEN_RECHT_SCHLUESSEL[r.recht];
        soll.set(s, [...new Set([...(soll.get(s) ?? []), art])]);
      }
    expect(Object.fromEntries(tabelle())).toEqual(Object.fromEntries(soll));
  });

  it('je Ablage genau die Rechte aus der zweiten Tabelle', () => {
    const WORT: Record<string, string> = {
      kategorieSehen: 'sehen',
      datenSehen: 'sehen',
      datenAnlegen: 'erstellen',
      datenAendern: 'bearbeiten',
      datenLoeschen: 'löschen',
    };
    const punkte = punkteAus(AUSWAHL, NAMEN);
    const je = (id: string, kuerzel: string) => [
      ...new Set(
        (rechteVon(punkte, id) ?? []).flatMap((r) =>
          'recht' in r && r.kategorie === kuerzel ? [WORT[r.recht]] : [],
        ),
      ),
    ];
    const text = ANLEITUNG.split('**Welche Rechte an welcher Ablage')[1].split('\n\n')[1];
    const zeilen = [...text.matchAll(/^\| „([^“]+)“[^|]*\|([^|]*)\|([^|]*)\|/gm)];
    const worte = (z: string) => z.trim().split(', ').filter(Boolean);
    const kuerzel: Record<string, string> = {
      Antworten: 'dienstplaner-antworten-3',
      Entwürfe: 'dienstplaner-entwuerfe-3',
      Einstellungen: 'dienstplaner-einstellungen',
      'Live-Verlauf': 'dienstplaner-live-verlauf',
    };
    expect(zeilen.map((z) => z[1]).sort()).toEqual(Object.keys(kuerzel).sort());
    for (const [, name, mitmachen, planen] of zeilen) {
      expect(worte(mitmachen), name).toEqual(je('mitmachen:73', kuerzel[name]));
      expect(worte(planen), name).toEqual(je('planen:73', kuerzel[name]));
    }
    // Jede Ablage der Einrichtung steht in der Tabelle.
    expect(punkte.flatMap((p) => (p.art === 'ablage' ? [p.kategorie.kuerzel] : [])).sort()).toEqual(
      Object.values(kuerzel).sort(),
    );
  });
});

describe('Auswahl', () => {
  it('Speicherform hin und zurück', () => {
    expect(auswahlAus(JSON.parse(JSON.stringify(AUSWAHL)))).toEqual(AUSWAHL);
  });
  it('Unsinn: nur das Lesbare; „frei“ gilt nur ausdrücklich', () => {
    expect(auswahlAus(null)).toBeNull();
    expect(auswahlAus({ weggelassen: [] })).toBeNull();
    expect(
      auswahlAus({
        dienstgruppen: [
          null,
          { id: 0 },
          { id: 3, gruppen: [{ id: 7, planer: ['x', 71], frei: 1 }] },
        ],
      }),
    ).toEqual({
      dienstgruppen: [{ id: 3, gruppen: [{ id: 7, mitarbeit: [], planer: [71], frei: false }] }],
      weggelassen: [],
      fertig: false,
    });
  });
  it('Vorschlag: alle machen mit, nur Leitungen planen, Selbst-Eintragen aus', () => {
    expect(vorschlagFuer(3, [7], () => ROLLEN)).toEqual({
      id: 3,
      gruppen: [{ id: 7, mitarbeit: [71, 72, 73], planer: [71], frei: false }],
    });
  });
});

describe('Punkte', () => {
  it('Planungsrecht nur für Rollen ohne Leitung; Selbst-Eintragen nur für die, die mitmachen', () => {
    const ids = punkteAus(AUSWAHL, NAMEN).map((p) => p.id);
    expect(ids.filter((i) => i.startsWith('planungsrecht'))).toEqual([planungsrechtId(73)]);
    expect(ids.filter((i) => i.startsWith('frei'))).toEqual(['frei:72']);
    // Wer plant, macht auch mit.
    expect(ids.filter((i) => i.startsWith('mitmachen'))).toEqual([
      'mitmachen:72',
      'mitmachen:71',
      'mitmachen:73',
    ]);
  });
  it('gelöschte Rolle: kein Planungsrecht', () => {
    const punkte = punkteAus(AUSWAHL, { ...NAMEN, rolle: () => null });
    expect(punkte.some((p) => p.id.startsWith('planungsrecht'))).toBe(false);
  });
  it('eine Gruppe für zwei Dienstgruppen: je Rolle ein Punkt mit den Ablagen beider', () => {
    const gruppen = AUSWAHL.dienstgruppen[0].gruppen;
    const punkte = punkteAus(
      {
        ...AUSWAHL,
        dienstgruppen: [
          { id: 3, gruppen },
          { id: 4, gruppen },
        ],
      },
      NAMEN,
    );
    expect(new Set(punkte.map((p) => p.id)).size).toBe(punkte.length);
    expect(rechteVon(punkte, 'planungsrecht:73')).toMatchObject([{ dataId: 3 }, { dataId: 4 }]);
  });
});

describe('Lage', () => {
  it('Einladung nur ohne jede Ablage oder nach einem angefangenen Lauf', () => {
    expect(erstEinrichtung([], null)).toBe('neu');
    expect(erstEinrichtung(['dienstplaner-propresenter'], null)).toBe('neu');
    // Legt schon das erste Klicken in der Live-Ansicht an.
    expect(erstEinrichtung(['dienstplaner-live-verlauf'], null)).toBe('neu');
    expect(erstEinrichtung(['dienstplaner-entwuerfe-3'], null)).toBeNull();
    expect(erstEinrichtung(['dienstplaner-antworten-12'], null)).toBeNull();
    expect(erstEinrichtung(['dienstplaner-einstellungen'], { fertig: false })).toBe('angefangen');
    expect(erstEinrichtung(['dienstplaner-einstellungen'], { fertig: true })).toBeNull();
  });
  it('fremde Ablagen auch unter ihrem früheren Namen, eigene nie', () => {
    for (const n of ['Dienstplaner: ProPresenter', 'ProPresenter'])
      expect(fremdeAblage(n), n).toBe(true);
    for (const n of ['Dienstplaner: Entwürfe Technik', 'Dienstplaner: Live-Verlauf'])
      expect(fremdeAblage(n), n).toBe(false);
  });
  it('Personen einer Rolle: nur aktive', () => {
    const m = (personId: number, groupTypeRoleId: number, groupMemberStatus = 'active') => ({
      personId,
      groupTypeRoleId,
      groupMemberStatus,
    });
    expect(personenIn([m(1, 15), m(2, 16), m(3, 15, 'to_delete')], new Set([15]))).toEqual([1]);
  });
  it('Personen einer Rolle: wer beendet ist, zählt nicht – auch wenn er am selben Tag noch „active“ heißt', () => {
    const m = (personId: number, memberEndDate: string | null) => ({
      personId,
      groupTypeRoleId: 15,
      groupMemberStatus: 'active',
      memberEndDate,
    });
    expect(personenIn([m(1, null), m(2, '2026-12-29')], new Set([15]))).toEqual([1]);
  });
});
