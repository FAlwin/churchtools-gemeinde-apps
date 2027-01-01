import { afterEach, describe, it, expect } from 'vitest';
import type { Absence, AbsenceEvent } from '@shared/types/index';
import { _vergissGemeindeZeitzone, heuteImKalender, merkeGemeindeZeitzone } from '@shared/ct/zeit';
import { abwesenheitFuerTermin, tagKurz, uhrzeit, zeitraumKurz } from './absenceDatum';

const ab = (p: Partial<Absence>): Absence => ({
  id: 1,
  startDate: '2026-10-04',
  endDate: '2026-10-04',
  startTime: null,
  endTime: null,
  comment: '',
  reason: null,
  reasonId: null,
  vonApp: true,
  ...p,
});

/** Ein Termin am 04.10., standardmäßig 10:00–11:30. */
const ev = (p: Partial<AbsenceEvent> = {}): AbsenceEvent => ({
  id: 10,
  name: 'Gottesdienst',
  date: '2026-10-04',
  startDate: '2026-10-04T10:00:00Z',
  endDate: '2026-10-04T11:30:00Z',
  ...p,
});

describe('absenceDatum', () => {
  it('abwesenheitFuerTermin nimmt den Eintrag mit Uhrzeit vor dem ganztägigen – egal, woher er stammt', () => {
    const ganztags = ab({ id: 2 });
    const fenster = ab({
      id: 3,
      vonApp: false,
      startTime: '2026-10-04T10:00:00Z',
      endTime: '2026-10-04T12:00:00Z',
    });
    expect(abwesenheitFuerTermin([ganztags, fenster], ev())?.id).toBe(3);
    expect(abwesenheitFuerTermin([ganztags], ev())?.id).toBe(2);
    expect(abwesenheitFuerTermin([ganztags], ev({ date: '2026-10-05' }))).toBeUndefined();
  });

  /**
   * **Zwei Termine an einem Tag** (Alwin, 22.09.2026). Ein Eintrag mit Uhrzeit gilt nur für den
   * Termin, auf den er passt; ein ganztägiger gilt weiter für beide.
   */
  it('trennt Vormittag und Nachmittag über das Zeitfenster', () => {
    const vormittags = ev({
      id: 1,
      startDate: '2026-10-04T10:00:00Z',
      endDate: '2026-10-04T11:30:00Z',
    });
    const nachmittags = ev({
      id: 2,
      startDate: '2026-10-04T16:00:00Z',
      endDate: '2026-10-04T18:00:00Z',
    });
    const nurVormittags = ab({
      id: 7,
      startTime: '2026-10-04T10:00:00Z',
      endTime: '2026-10-04T11:30:00Z',
    });

    expect(abwesenheitFuerTermin([nurVormittags], vormittags)?.id).toBe(7);
    expect(abwesenheitFuerTermin([nurVormittags], nachmittags)).toBeUndefined();
  });

  it('ganztägige Einträge decken weiterhin jeden Termin des Tages', () => {
    const ganztags = ab({ id: 8 });
    expect(abwesenheitFuerTermin([ganztags], ev({ id: 1 }))?.id).toBe(8);
    expect(
      abwesenheitFuerTermin(
        [ganztags],
        ev({ id: 2, startDate: '2026-10-04T16:00:00Z', endDate: '2026-10-04T18:00:00Z' }),
      )?.id,
    ).toBe(8);
  });

  /**
   * Zeitpunkte, nicht Text (Code-Check 23.09.2026). Der Termin um 13:00+02:00 ist 11:00 UTC und liegt
   * damit im Fenster 10–12 UTC. Als Zeichenkette verglichen käme „13:00…" aber NACH „12:00Z" – der
   * Haken erschiene nicht. (Der erste Testfall dazu traf zufällig auch mit Textvergleich; erst die
   * Gegenprobe zeigte das.)
   */
  it('vergleicht Uhrzeiten als Zeitpunkte – ein Offset ändert nichts', () => {
    const termin = ev({
      startDate: '2026-10-04T13:00:00+02:00',
      endDate: '2026-10-04T14:00:00+02:00',
    });
    const fenster = ab({
      id: 11,
      startTime: '2026-10-04T10:00:00Z',
      endTime: '2026-10-04T12:00:00Z',
    });
    expect(abwesenheitFuerTermin([fenster], termin)?.id).toBe(11);
  });

  /**
   * **Direkt anschließende Termine – wie ChurchTools** (gemessen 18.11.2026, `messung-e5c.md`): Ein Fenster, das genau
   * zum Beginn des nächsten Termins endet, trifft ihn in ChurchTools mit (−1000 beim Einteilen). Bis dahin zeigten
   * wir ihn als frei. Ein neuer Haken trägt deshalb eine Minute weniger ein (`zeitfensterFuer`) – das trifft den
   * folgenden Termin dann nicht mehr.
   */
  it('ein Fenster bis genau zum nächsten Beginn deckt den folgenden Termin mit – wie ChurchTools', () => {
    const erster = ev({
      id: 1,
      startDate: '2026-10-04T10:00:00Z',
      endDate: '2026-10-04T12:00:00Z',
    });
    const zweiter = ev({
      id: 2,
      startDate: '2026-10-04T12:00:00Z',
      endDate: '2026-10-04T14:00:00Z',
    });
    const bisZumBeginn = ab({
      id: 9,
      startTime: '2026-10-04T10:00:00Z',
      endTime: '2026-10-04T12:00:00Z',
    });
    expect(abwesenheitFuerTermin([bisZumBeginn], erster)?.id).toBe(9);
    expect(abwesenheitFuerTermin([bisZumBeginn], zweiter)?.id).toBe(9);

    const eineMinuteFrueher = ab({
      id: 10,
      startTime: '2026-10-04T10:00:00Z',
      endTime: '2026-10-04T11:59:00Z',
    });
    expect(abwesenheitFuerTermin([eineMinuteFrueher], erster)?.id).toBe(10);
    expect(abwesenheitFuerTermin([eineMinuteFrueher], zweiter)).toBeUndefined();
  });

  it('tagKurz zeigt Wochentag und Tag, das Jahr nur wenn es nicht das laufende ist', () => {
    const heute = '2026-09-05';
    expect(tagKurz('2026-10-04', heute)).toBe('So, 04.10.');
    expect(tagKurz('2027-01-03', heute)).toBe('So, 03.01.2027');
  });

  it('zeitraumKurz fasst einen Tag kurz und einen Zeitraum mit Strich', () => {
    const heute = '2026-09-05';
    expect(zeitraumKurz({ startDate: '2026-10-04', endDate: '2026-10-04' }, heute)).toBe(
      'So, 04.10.',
    );
    expect(zeitraumKurz({ startDate: '2026-10-03', endDate: '2026-10-11' }, heute)).toBe(
      'Sa, 03.10. – So, 11.10.',
    );
  });
});

describe('in der Uhr der Gemeinde (#847)', () => {
  afterEach(() => _vergissGemeindeZeitzone());

  it('uhrzeit: die Uhrzeit in der Gemeinde, nicht auf dem Gerät', () => {
    merkeGemeindeZeitzone({ timezone: 'Pacific/Kiritimati' }); // UTC+14
    expect(uhrzeit('2026-10-04T08:00:00Z')).toBe('22:00');
    expect(uhrzeit('kaputt')).toBe('');
  });

  it('tagKurz: das laufende Jahr ist das der Gemeinde', () => {
    merkeGemeindeZeitzone({ timezone: 'Pacific/Kiritimati' });
    // Silvester 12 Uhr UTC: in UTC+14 schon 2027 – ein Tag 2027 steht dann ohne Jahr da.
    const heute = heuteImKalender(new Date('2026-12-31T12:00:00Z'));
    expect(tagKurz('2027-01-03', heute)).toBe('So, 03.01.');
  });
});
