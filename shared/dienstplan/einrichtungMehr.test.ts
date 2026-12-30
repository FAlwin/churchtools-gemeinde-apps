import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import type { Befund, Punkt } from '../ct/einrichtung';
import { gemeinsame, kachelUebersicht } from '../ct/einrichtungKacheln';
import { dienstgruppenKacheln } from './einrichtungKacheln';
import {
  MEHR_ARTEN,
  MEHR_LUECKEN,
  mehrAus,
  mehrPunkte,
  mehrZeilen,
  type MehrWahl,
} from './einrichtungMehr';
import { auswahlAus, rollenLagen, type Auswahl, type Namen } from './einrichtungSoll';

const NAMEN: Namen = {
  dienstgruppe: (id) => (id === 3 ? 'Technik' : 'Musik'),
  gruppe: () => 'Ton',
  rolle: (_g, id) =>
    ({
      71: { id, name: 'Leiter', leitung: true },
      72: { id, name: 'Mitarbeiter', leitung: false },
      73: { id, name: 'Organisator', leitung: false },
    })[id] ?? null,
};
const ALLES: MehrWahl = {
  ablauf: { rollen: [71], kalender: [1, 2], vorlagen: true },
  infos: { rollen: [71], kalender: [2] },
  abwesenheiten: { rollen: [73] },
};
const auswahl = (mehr?: MehrWahl): Auswahl => ({
  dienstgruppen: [{ id: 3, gruppen: [{ id: 7, mitarbeit: [72], planer: [71, 73], frei: false }] }],
  weggelassen: [],
  ...(mehr && { mehr }),
  fertig: true,
});
const KALENDER = [
  { id: 1, name: 'Gottesdienste' },
  { id: 2, name: 'Jugend' },
  { id: 3, name: 'Intern' },
];
const punkte = (
  mehr: MehrWahl,
  kalender: typeof KALENDER | null = KALENDER,
  namen: Namen = NAMEN,
) => mehrPunkte(mehr, rollenLagen(auswahl(), namen), namen, kalender);
const fremde = (p: Punkt) =>
  p.art === 'rechte' ? p.rechte.flatMap((r) => ('modul' in r ? [r] : [])) : [];

describe('Speicherform', () => {
  it('hin und zurück; „nie gefragt“ ist etwas anderes als „niemand“', () => {
    for (const a of [auswahl(), auswahl({}), auswahl(ALLES)])
      expect(auswahlAus(JSON.parse(JSON.stringify(a)))).toEqual(a);
    expect('mehr' in auswahlAus(auswahl())!).toBe(false);
    expect(auswahlAus(auswahl({}))!.mehr).toEqual({});
  });
  it('was nichts bewirkt, fällt weg; „Alle“ (-1) gibt es nicht; die Reihenfolge zählt nicht', () => {
    expect(mehrAus({ ablauf: { rollen: [71], kalender: [-1] }, infos: { rollen: [] } })).toEqual(
      {},
    );
    expect(mehrAus({ ablauf: { rollen: [73, 71, 71], kalender: [2, 1] } })).toEqual({
      ablauf: { rollen: [71, 73], kalender: [1, 2], vorlagen: false },
    });
    for (const roh of ['x', 5, [], { ablauf: null }, { abwesenheiten: 7 }])
      expect(mehrAus(roh)).toEqual({});
  });
});

describe('Punkte', () => {
  it('je Rolle und Art einer, je Kalender ein Recht mit seinem Namen', () => {
    expect(
      punkte(ALLES).map((p) => [
        p.id,
        p.titel,
        p.art === 'rechte' && p.zweck,
        fremde(p).map((r) => [r.text, r.dataId]),
      ]),
    ).toEqual([
      [
        'ablauf:71',
        'Abläufe: „Leiter“ in „Ton“',
        'darf Abläufe schreiben',
        [
          ['Ablauf bearbeiten: Gottesdienste', 1],
          ['Ablauf bearbeiten: Jugend', 2],
        ],
      ],
      [
        'vorlagen:71',
        'Ablaufvorlagen: „Leiter“ in „Ton“',
        'darf Ablaufvorlagen ändern',
        [
          ['Ablaufvorlagen bearbeiten: Gottesdienste', 1],
          ['Ablaufvorlagen bearbeiten: Jugend', 2],
        ],
      ],
      [
        'infos:71',
        'Termin-Infos: „Leiter“ in „Ton“',
        'darf Termine im Kalender bearbeiten',
        [['Events bearbeiten: Jugend', 2]],
      ],
      [
        'abwesenheiten:73',
        'Abwesenheiten aller: „Organisator“ in „Ton“',
        'sieht und ändert die Abwesenheiten der ganzen Gemeinde',
        [['Abwesenheiten aller verwalten', null]],
      ],
    ]);
  });
  it('nichts gewählt: kein Punkt', () => {
    expect(punkte({})).toEqual([]);
  });
  it('eine Rolle, die nicht (mehr) plant, bekommt keinen', () => {
    expect(punkte({ abwesenheiten: { rollen: [72] } })).toEqual([]);
  });
  it('gelöschter Kalender: nur der Rest; ist keiner übrig, kein Punkt ohne Rechte', () => {
    const infos = (kalender: number[]) => punkte({ infos: { rollen: [71], kalender } });
    expect(infos([2, 9]).flatMap(fremde)).toMatchObject([{ dataId: 2 }]);
    expect(infos([9])).toEqual([]);
  });
  it('Kalender nicht lesbar: Der Punkt bleibt, sein Recht lässt sich nicht bestimmen', async () => {
    const [p] = punkte({ infos: { rollen: [71], kalender: [2] } }, null);
    await expect(fremde(p)[0].auswahl!.lesen()).rejects.toMatchObject({ art: 'unlesbar' });
  });
});

describe('Übersicht im Kasten', () => {
  const zeilen = (mehr: MehrWahl, kalender: typeof KALENDER | null = KALENDER) =>
    mehrZeilen(mehr, rollenLagen(auswahl(), NAMEN), NAMEN, kalender);
  it('je Häkchen eine Zeile: Rollen nach Gruppe, Kalender mit Namen', () => {
    expect(zeilen({ ...ALLES, abwesenheiten: { rollen: [71, 73] } })).toEqual([
      {
        titel: 'Abläufe schreiben, auch Ablaufvorlagen',
        wer: ['Ton: Leiter'],
        kalender: ['Gottesdienste', 'Jugend'],
      },
      { titel: 'Infos und Dateien an Terminen ändern', wer: ['Ton: Leiter'], kalender: ['Jugend'] },
      { titel: 'Abwesenheiten aller sehen und pflegen', wer: ['Ton: Leiter, Organisator'] },
    ]);
    expect(zeilen({ ablauf: { ...ALLES.ablauf!, vorlagen: false } })[0].titel).toBe(
      'Abläufe schreiben',
    );
  });
  it('zeigt nichts, wofür es auch keinen Punkt gibt', () => {
    for (const mehr of [
      {},
      { abwesenheiten: { rollen: [72] } },
      { infos: { rollen: [71], kalender: [9] } },
    ]) {
      expect(zeilen(mehr)).toEqual([]);
      expect(punkte(mehr)).toEqual([]);
    }
  });
  it('Kalender nicht lesbar: Die Wahl bleibt sichtbar', () => {
    expect(zeilen({ infos: ALLES.infos }, null)).toMatchObject([
      { wer: ['Ton: Leiter'], kalender: null },
    ]);
  });
});

describe('Kacheln', () => {
  const alle = punkte(ALLES);
  const kacheln = dienstgruppenKacheln(auswahl(ALLES), NAMEN);
  it('jeder Punkt steht bei seiner Dienstgruppe, keiner unter „Für alle“', () => {
    expect(gemeinsame(kacheln, alle)).toEqual([]);
  });
  it.each(MEHR_ARTEN)('%s hat einen eigenen Satz bei einer Lücke', (art) => {
    const befunde = alle.map(
      (punkt): Befund => ({
        punkt,
        stand: punkt.id.startsWith(`${art}:`)
          ? { art: 'fehlt', rechte: fremde(punkt) }
          : { art: 'ok' },
      }),
    );
    const u = kachelUebersicht(kacheln, befunde);
    expect(JSON.stringify([u.saetze, u.kacheln[0].luecken])).toContain(MEHR_LUECKEN[art]);
  });
});

it('Wächter: die Tabelle „Das setzt der Assistent auf Wunsch“ der Anleitung nennt genau diese Rechte', () => {
  const text = readFileSync(
    fileURLToPath(new URL('../../docs/betrieb/DIENSTPLANER.md', import.meta.url)),
    'utf8',
  );
  const tabelle = text.split('**Das setzt der Assistent auf Wunsch**')[1].split('\n\n')[1];
  const zeilen = [...tabelle.matchAll(/^\| ([^(|]+) \(`([^`]+)`\) *\| ([^|]+?) *\|/gm)].map((z) => [
    z[1],
    z[2],
    z[3],
  ]);
  const soll = new Map(
    punkte(ALLES).flatMap((p) =>
      fremde(p).map((r) => [
        r.schluessel,
        [
          r.text.split(':')[0],
          r.schluessel,
          r.dataId === null ? 'ganze Gemeinde' : 'je gewähltem Kalender',
        ],
      ]),
    ),
  );
  expect(zeilen).toEqual([...soll.values()]);
});
