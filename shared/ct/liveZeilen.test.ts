import { describe, expect, it } from 'vitest';
import { ablaufZeileAus, itemLabel, zustaendigeText } from './ablaufZeile';
import { liveListe, liveStandAus, type LivePunkt, type LiveStand } from './liveAgenda';
import { liveSicht } from './liveSicht';
import { dauerJePunkt } from './liveVerlauf';
import { dauerTextAus, infosAus, liveZeilen, type LiveZeile } from './liveZeilen';
import type { CtAgendaItem } from './typen';

const EVENT = 216;
const ZONE = 'Europe/Berlin';
const TAG = '2027-03-07';
/** 10:00 Uhr in Berlin. */
const T0 = Date.parse('2027-03-07T09:00:00Z');
const MIN = 60_000;
const GRUPPEN = [
  { id: 5, name: 'Technik' },
  { id: 6, name: 'Musik' },
];

const ts = (ms: number) => ({ [String(EVENT)]: new Date(ms).toISOString() });

/** Vorlauf, Beginn, Überschrift „Wort“, ein weggelassener Punkt – so, wie ChurchTools sie liefert. */
const ITEMS: CtAgendaItem[] = [
  {
    id: 99,
    title: 'Ankommen',
    type: 'text',
    duration: 600,
    isBeforeEvent: true,
    startTimes: ts(T0 - 10 * MIN),
  },
  {
    id: 100,
    title: 'Begrüßung',
    type: 'text',
    duration: 300,
    startTimes: ts(T0),
    responsible: { text: 'Anna', persons: [{ person: { title: 'Anna Becker' } }] },
    serviceGroupNotes: [
      { serviceGroupId: 5, note: 'Mikro an' },
      { serviceGroupId: 6, note: 'Capo 2' },
    ],
  },
  { id: 101, title: 'Wort', type: 'header', startTimes: ts(T0 + 5 * MIN) },
  { id: 102, title: 'Predigt', type: 'text', duration: 1800, startTimes: ts(T0 + 5 * MIN) },
  {
    id: 103,
    title: 'Zwischenspiel',
    type: 'text',
    duration: 120,
    startTimes: { [String(EVENT)]: null },
  },
  { id: 104, title: 'Segen', type: 'text', duration: 120, startTimes: ts(T0 + 35 * MIN) },
];
const liste: LivePunkt[] = liveListe(ITEMS, EVENT);
const zeilen = new Map(ITEMS.map((i) => [i.id, ablaufZeileAus(i, EVENT, ZONE)]));

function standVon(stelle: number, seit: number): LiveStand {
  return liveStandAus({
    pos_id: String(stelle),
    switchdate: new Date(seit).toISOString(),
    addseconds: '0',
    currentTime: seit,
  }) as LiveStand;
}

/** Wie die Live-Ansicht und die Bühne es aufrufen: `liveSicht` → `dauerJePunkt` → `liveZeilen`. */
function rechne(stand: LiveStand | null, jetzt: number, infoGruppen = GRUPPEN): LiveZeile[] {
  const sicht = liveSicht({
    liste,
    stand,
    verlauf: [],
    betriebsart: 'klicken',
    jetzt,
    versatz: 0,
    tag: TAG,
    zeitzone: ZONE,
  });
  return liveZeilen({
    items: ITEMS,
    liste,
    lage: sicht.lage,
    jetztPunkt: sicht.jetztPunkt,
    zeile: (id) => zeilen.get(id),
    titel: (p) => {
      const z = zeilen.get(p.id);
      return z ? itemLabel(z) : p.title;
    },
    wer: (p) => {
      const z = zeilen.get(p.id);
      return z ? zustaendigeText(z) : '';
    },
    infoGruppen,
    dauern: dauerJePunkt(liste, sicht.laeufe, sicht.jetzt, sicht.wirksam),
    beginn: '10:00',
  });
}
const punkte = (z: LiveZeile[]) => z.filter((x) => x.art === 'punkt');

describe('liveZeilen – dieselbe Reihenfolge und Zählung wie die Live-Liste', () => {
  it('Überschrift als Band, Linie „Beginn“ erst nach dem Vorlauf, jeder Punkt einmal', () => {
    const z = rechne(null, T0 - 30 * MIN);
    expect(z.map((x) => x.art)).toEqual([
      'punkt',
      'beginn',
      'punkt',
      'band',
      'punkt',
      'punkt',
      'punkt',
    ]);
    expect(z.find((x) => x.art === 'beginn')).toMatchObject({ beginn: '10:00' });
    expect(z.find((x) => x.art === 'band')).toMatchObject({ titel: 'Wort' });
    // Genau die Punkte der Live-Liste (die Überschrift gehört nicht dazu).
    expect(punkte(z).map((x) => x.id)).toEqual(liste.map((p) => p.id));
  });

  it('läuft Punkt 3 (Predigt): davor erledigt, der laufende aktuell, danach offen', () => {
    // Stelle 3 der Liste = Predigt (Ankommen 1, Begrüßung 2, Predigt 3).
    const p = punkte(rechne(standVon(3, T0 + 7 * MIN), T0 + 8 * MIN));
    expect(p.map((x) => x.art === 'punkt' && [x.id, x.erledigt, x.aktuell])).toEqual([
      [99, true, false],
      [100, true, false],
      [102, false, true],
      [103, false, false],
      [104, false, false],
    ]);
  });

  it('am Ende ist alles erledigt, nichts aktuell', () => {
    const p = punkte(rechne(standVon(liste.length + 1, T0 + 40 * MIN), T0 + 41 * MIN));
    expect(p.every((x) => x.art === 'punkt' && x.erledigt && !x.aktuell)).toBe(true);
  });

  it('Titel mit Zuständigen und Uhrzeit wie die Zeile des Ablaufs', () => {
    const b = punkte(rechne(null, T0))[1];
    expect(b).toMatchObject({
      id: 100,
      titel: 'Begrüßung',
      wer: zustaendigeText(zeilen.get(100)!),
      zeit: zeilen.get(100)!.time,
    });
  });
});

describe('liveZeilen – Infos', () => {
  it('nur die gezeigten Gruppen, in deren Reihenfolge; bei erledigten und weggelassenen keine', () => {
    const z = punkte(rechne(standVon(3, T0 + 7 * MIN), T0 + 8 * MIN, [GRUPPEN[1], GRUPPEN[0]]));
    // Begrüßung ist erledigt → keine Infos (A16).
    expect(z.find((x) => x.id === 100)).toMatchObject({ infos: [] });
    // Vor dem Start ist die Begrüßung nicht erledigt: Reihenfolge der Gruppen, nicht des Ablaufs.
    const vorher = punkte(rechne(null, T0, [GRUPPEN[1], GRUPPEN[0]])).find((x) => x.id === 100);
    expect(vorher).toMatchObject({
      infos: [
        { id: 6, gruppe: 'Musik', text: 'Capo 2' },
        { id: 5, gruppe: 'Technik', text: 'Mikro an' },
      ],
    });
  });

  it('ohne gezeigte Gruppen keine Infos', () => {
    expect(
      punkte(rechne(null, T0, [])).every((x) => x.art === 'punkt' && x.infos.length === 0),
    ).toBe(true);
  });

  it('infosAus: eine Gruppe ohne Text fällt weg', () => {
    expect(infosAus(zeilen.get(100), [{ id: 9, name: 'Leer' }])).toEqual([]);
    expect(infosAus(undefined, GRUPPEN)).toEqual([]);
  });
});

describe('dauerTextAus – gegen die Dauer, wie dauerJePunkt sie liefert', () => {
  const sicht = liveSicht({
    liste,
    stand: standVon(3, T0 + 7 * MIN),
    verlauf: [],
    betriebsart: 'klicken',
    jetzt: T0 + 8 * MIN,
    versatz: 0,
    tag: TAG,
    zeitzone: ZONE,
  });
  const dauern = dauerJePunkt(liste, sicht.laeufe, sicht.jetzt, sicht.wirksam);

  it('geplant: „5 Min“ als graue Plan-Dauer', () => {
    expect(dauerTextAus(dauern.get(104), false)).toEqual({ text: '2 Min', plan: true });
  });
  it('läuft: „gelaufen / Plan“', () => {
    expect(dauerTextAus(dauern.get(102), false)).toEqual({ text: '1:00 / 30 Min', plan: false });
  });
  it('weggelassen ohne Dauer: „weggelassen“; Lied ohne Dauer: leer', () => {
    expect(dauerTextAus(undefined, true)).toEqual({ text: 'weggelassen', plan: false });
    expect(dauerTextAus(undefined, false)).toEqual({ text: '', plan: false });
  });
  it('Plan ohne Minuten: leer; gelaufen: die gelaufene Zeit', () => {
    expect(dauerTextAus({ art: 'plan', planSek: 0 }, false)).toEqual({ text: '', plan: false });
    expect(
      dauerTextAus(
        {
          art: 'gelaufen',
          planSek: 300,
          gelaufenSek: 372,
          pm: -72,
          gemessen: true,
          nachgetragen: false,
        },
        false,
      ),
    ).toEqual({ text: '6:12', plan: false });
    expect(dauerTextAus({ art: 'laeuft', planSek: 0, gelaufenSek: 65 }, false)).toEqual({
      text: '1:05',
      plan: false,
    });
  });
});
