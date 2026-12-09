import { describe, expect, it } from 'vitest';
import type { CtAgendaItem } from '../ct/typen';
import type { PpEintrag } from './typen';
import { PpNachbau, lied, punkt, soll, vorbereitetesLied } from './testdaten.testutil';
import {
  GELOESCHT_ZUSATZ,
  alsGeloeschtMarkiert,
  merklisteNachSchreiben,
  zurueck,
  zusammenfuehren,
} from './zusammenfuehren';

/** Ein Ablauf wie Termin 397: Begrüßung, Lied (in PP), Vermeldungen, Predigt. */
function ablauf() {
  return {
    begruessung: punkt({ title: 'Begrüßung', duration: 600 }),
    lied: lied('Du hast Erbarmen'),
    vermeldungen: punkt({ title: 'Vermeldungen', duration: 300 }),
    predigt: punkt({ title: 'Predigt', duration: 1800 }),
  };
}
const liste = (a: Record<string, CtAgendaItem>) => Object.values(a);

/** Ein Durchgang wie die Brücke: lesen → zusammenführen → schreiben → Merkliste neu. */
function aktualisiere(pp: PpNachbau, items: readonly CtAgendaItem[]) {
  const r = zusammenfuehren(pp.playlist, pp.merk, soll(items));
  if (r.aenderungen.length) pp.schreibe(r.neu);
  return r;
}

describe('zusammenfuehren', () => {
  it('erstes Befüllen: die Soll-Liste, jede Zeile als „neu“', () => {
    const pp = new PpNachbau();
    const r = aktualisiere(pp, liste(ablauf()));
    expect(pp.namen()).toEqual([
      'Beginn',
      'Begrüßung (10 Min)',
      'Du hast Erbarmen',
      'Vermeldungen (5 Min)',
      'Predigt (30 Min)',
    ]);
    expect(r.aenderungen).toHaveLength(5);
    expect(r.aenderungen[0]).toBe('neu: Beginn');
  });

  it('nichts geändert: keine Änderung, nichts zu schreiben', () => {
    const pp = new PpNachbau();
    const items = liste(ablauf());
    aktualisiere(pp, items);
    expect(zusammenfuehren(pp.playlist, pp.merk, soll(items)).aenderungen).toEqual([]);
  });

  it('geänderte Dauer: „geändert“, neuer Name', () => {
    const pp = new PpNachbau();
    const a = ablauf();
    aktualisiere(pp, liste(a));
    a.begruessung.duration = 720;
    const r = aktualisiere(pp, liste(a));
    expect(r.aenderungen).toEqual(['geändert: Begrüßung (10 Min) → Begrüßung (12 Min)']);
    expect(pp.namen()).toContain('Begrüßung (12 Min)');
  });

  it('vorbereitet bleibt: ein Lied auf dem Platzhalter übersteht jedes Aktualisieren', () => {
    const pp = new PpNachbau();
    const a = ablauf();
    aktualisiere(pp, liste(a));
    pp.lege('Vermeldungen (5 Min)', vorbereitetesLied('Vermeldungen'));
    a.predigt.duration = 2400; // etwas anderes ändert sich
    for (let i = 0; i < 2; i++) aktualisiere(pp, liste(a));
    const e = pp.finde('Vermeldungen');
    expect(e.type).toBe('presentation');
    expect(e.presentation_info?.presentation_uuid).toBe('PRAES-Vermeldungen');
    // und es bleibt unser Eintrag (Schlüssel des Punkts), geschickt war ein Platzhalter
    const merk = pp.merk.find((m) => m.uuid === e.id.uuid);
    expect(merk).toMatchObject({ key: `p:${a.vermeldungen.id}`, gesendet: 'placeholder' });
  });

  it('Kniff: zurückgeschrieben wird ein Lied mit id.uuid = Präsentations-UUID (sonst 404, §8)', () => {
    const pp = new PpNachbau();
    const a = ablauf();
    aktualisiere(pp, liste(a));
    pp.lege('Vermeldungen (5 Min)', vorbereitetesLied('Vermeldungen'));
    a.predigt.duration = 2400;
    const r = zusammenfuehren(pp.playlist, pp.merk, soll(liste(a)));
    const vorbereitet = r.neu.find((n) => n.eintrag.id.name === 'Vermeldungen');
    expect(vorbereitet?.eintrag.id.uuid).toBe('PRAES-Vermeldungen');
  });

  it('im Ablauf gelöscht, nur Platzhalter: fällt weg', () => {
    const pp = new PpNachbau();
    const a = ablauf();
    aktualisiere(pp, liste(a));
    const { vermeldungen: _weg, ...rest } = a;
    const r = aktualisiere(pp, liste(rest));
    expect(r.aenderungen).toEqual(['entfernt: Vermeldungen (5 Min)']);
    expect(pp.namen()).not.toContain('Vermeldungen (5 Min)');
  });

  it('im Ablauf gelöscht, aber vorbereitet: bleibt markiert an seiner Stelle – auch beim nächsten Mal', () => {
    const pp = new PpNachbau();
    const a = ablauf();
    aktualisiere(pp, liste(a));
    pp.lege('Vermeldungen (5 Min)', vorbereitetesLied('Vermeldungen'));
    const { vermeldungen: _weg, ...rest } = a;
    const r = aktualisiere(pp, liste(rest));
    expect(r.aenderungen).toEqual(['im Ablauf gelöscht, aber vorbereitet – bleibt: Vermeldungen']);
    expect(pp.namen()).toEqual([
      'Beginn',
      'Begrüßung (10 Min)',
      'Du hast Erbarmen',
      `Vermeldungen${GELOESCHT_ZUSATZ}`,
      'Predigt (30 Min)',
    ]);
    // danach ist er ein fremder Eintrag: keine Änderung mehr, nicht doppelt markiert
    expect(aktualisiere(pp, liste(rest)).aenderungen).toEqual([]);
    rest.predigt.duration = 2400;
    aktualisiere(pp, liste(rest));
    expect(pp.namen()).toContain(`Vermeldungen${GELOESCHT_ZUSATZ}`);
    expect(pp.namen().filter((n) => n.startsWith('Vermeldungen'))).toHaveLength(1);
  });

  it('fremde Einträge bleiben hinter ihrem Vorgänger – auch beim ZWEITEN Aktualisieren (Fund 07.12., §11)', () => {
    const pp = new PpNachbau();
    const a = ablauf();
    aktualisiere(pp, liste(a));
    // Der Operator fügt hinter dem Lied ein eigenes Video ein.
    const video: PpEintrag = {
      id: { uuid: 'OP-VIDEO', name: 'Trailer', index: 0 },
      type: 'media',
      is_hidden: false,
      is_pco: false,
    };
    pp.playlist.splice(3, 0, video);
    a.begruessung.duration = 720;
    aktualisiere(pp, liste(a));
    a.begruessung.duration = 900;
    aktualisiere(pp, liste(a));
    expect(pp.namen()).toEqual([
      'Beginn',
      'Begrüßung (15 Min)',
      'Du hast Erbarmen',
      'Trailer',
      'Vermeldungen (5 Min)',
      'Predigt (30 Min)',
    ]);
    expect(pp.merk.find((m) => pp.finde('Trailer').id.uuid === m.uuid)?.key).toBeNull();
  });

  it('Regression §11 (Prototyp `pruefen.mjs`): fremder UND vorbereiteter Eintrag überstehen zwei Runden mit neuen Punkten', () => {
    const pp = new PpNachbau();
    const [a, b, c] = [punkt({ title: 'A' }), punkt({ title: 'B' }), punkt({ title: 'C' })];
    aktualisiere(pp, [a, b, c]);
    // Der Operator fügt hinter B einen eigenen Eintrag ein und bereitet C vor (Platzhalter → Präsentation, UUID bleibt).
    const ansage: PpEintrag = {
      id: { uuid: 'FREMD', name: 'Ansage', index: 0 },
      type: 'presentation',
      is_hidden: false,
      is_pco: false,
    };
    pp.playlist.splice(3, 0, ansage);
    pp.lege('C', vorbereitetesLied('C (vorbereitet)'));
    const d = punkt({ title: 'D' });
    aktualisiere(pp, [a, b, c, d]);
    expect(pp.namen(), 'Runde 1').toEqual(['Beginn', 'A', 'B', 'Ansage', 'C (vorbereitet)', 'D']);
    // Runde 2: Der fremde Eintrag hat jetzt eine neue UUID und steht mit `key: null` in der Merkliste.
    const e = punkt({ title: 'E' });
    aktualisiere(pp, [a, b, c, d, e]);
    expect(pp.namen(), 'Runde 2: fremder Eintrag muss bleiben').toEqual([
      'Beginn',
      'A',
      'B',
      'Ansage',
      'C (vorbereitet)',
      'D',
      'E',
    ]);
    expect(zusammenfuehren(pp.playlist, pp.merk, soll([a, b, c, d, e])).aenderungen).toEqual([]);
  });

  it('fremder Eintrag hinter einem gelöschten Punkt rutscht zu dessen Vorgänger', () => {
    const pp = new PpNachbau();
    const a = ablauf();
    aktualisiere(pp, liste(a));
    const video: PpEintrag = {
      id: { uuid: 'OP-VIDEO', name: 'Trailer', index: 0 },
      type: 'media',
      is_hidden: false,
      is_pco: false,
    };
    pp.playlist.splice(4, 0, video); // hinter „Vermeldungen“
    const { vermeldungen: _weg, ...rest } = a;
    aktualisiere(pp, liste(rest));
    expect(pp.namen()).toEqual([
      'Beginn',
      'Begrüßung (10 Min)',
      'Du hast Erbarmen',
      'Trailer',
      'Predigt (30 Min)',
    ]);
  });

  it('Reihenfolge folgt dem Ablauf; der Operator hatte zwei unserer Einträge vertauscht', () => {
    const pp = new PpNachbau();
    const a = ablauf();
    aktualisiere(pp, liste(a));
    const [b, c] = [pp.playlist[1], pp.playlist[2]];
    pp.playlist[1] = c;
    pp.playlist[2] = b;
    const r = aktualisiere(pp, liste(a));
    expect(r.aenderungen).toEqual(['Reihenfolge an den Ablauf angeglichen']);
    expect(pp.namen().slice(1, 3)).toEqual(['Begrüßung (10 Min)', 'Du hast Erbarmen']);
  });

  it('ein neuer Punkt im Ablauf kommt an seine Stelle', () => {
    const pp = new PpNachbau();
    const a = ablauf();
    aktualisiere(pp, liste(a));
    const segnen = punkt({ title: 'Kinder segnen', duration: 300 });
    const r = aktualisiere(pp, [a.begruessung, a.lied, a.vermeldungen, a.predigt, segnen]);
    expect(r.aenderungen).toEqual(['neu: Kinder segnen (5 Min)']);
    expect(pp.namen().at(-1)).toBe('Kinder segnen (5 Min)');
  });
});

describe('zurueck und alsGeloeschtMarkiert', () => {
  const praes: PpEintrag = {
    id: { uuid: 'EINTRAG', name: 'Lied', index: 3 },
    type: 'presentation',
    is_hidden: false,
    is_pco: false,
    presentation_info: {
      presentation_uuid: 'PRAES',
      arrangement_name: 'Normal',
      arrangement_uuid: 'A',
    },
  };

  it('zurueck ändert das Original nicht', () => {
    expect(zurueck(praes).id.uuid).toBe('PRAES');
    expect(praes.id.uuid).toBe('EINTRAG');
  });

  it('ohne presentation_info bleibt die UUID', () => {
    const p: PpEintrag = { ...praes, presentation_info: undefined };
    expect(zurueck(p).id.uuid).toBe('EINTRAG');
  });

  it('markiert nur einmal', () => {
    expect(alsGeloeschtMarkiert(alsGeloeschtMarkiert(praes)).id.name).toBe(
      `Lied${GELOESCHT_ZUSATZ}`,
    );
  });
});

describe('merklisteNachSchreiben', () => {
  it('stimmt die Zahl nicht, bleibt die alte Merkliste (wirft) – ein 204 ist kein Beleg', () => {
    const neu = zusammenfuehren([], [], soll([punkt({ title: 'A' })])).neu;
    expect(() => merklisteNachSchreiben(neu, [])).toThrow('Nachlesen: 0 statt 2 Einträge');
  });
});
