// @vitest-environment jsdom
import { describe, expect, it, vi } from 'vitest';
import { renderHook } from '@testing-library/react';
import { planAus, type Plan } from '@shared/dienstplan/plan';
import type { RohTermin } from '@shared/dienstplan/termine';
import type { SendeEintrag, SendeErgebnis } from '@shared/dienstplan/senden';
import {
  aendereSperren,
  bewirkt,
  type SperrAenderung,
  type Sperren,
} from '@shared/dienstplan/sperren';
import { sperrenRoh } from '@shared/dienstplan/sperren.testutil';
import { daten, entwurf, nachgebaut } from './entwurfAnschluss.testutil';
import type { EntwurfAnschluss } from './ladeEntwuerfe';
import { ganzSichtbar, planbar } from './start';
import { startFuer } from './start.testutil';
import { quelleMit } from './zielLage.testutil';
import type { FreierPlatz } from './WerKann';
import { useSperren } from './useSperren';

/**
 * **`useSperren` unmittelbar (Z2, Paket B):** die Wächter am Rand, die sich in den Oberflächentests schlecht erreichen lassen –
 * wann „Wer kann?“ keine Sperr-Zeile bekommt, was nach dem Senden geöffnet wird (und was nie), wann der Hinweis „Sperren nicht
 * lesbar“ erscheint. Echter Plan; der Speicher rechnet mit den echten Kernfunktionen.
 *
 * Heute 16.11. Termine: 13.11. (vorbei), 20.11., 06.12. (abgesagt). Technik (Gruppe 3): Ton 6, Licht 7; Musik (4): Gesang 9.
 */
const START = startFuer();
const p = (serviceId: number, personId: number | null, name: string | null, index: number) => ({
  serviceId,
  personId,
  name,
  isAccepted: true,
  index,
});
const ROH = [
  {
    id: 19,
    name: 'Gottesdienst',
    startDate: '2026-11-13T18:00:00Z',
    endDate: '2026-11-13T19:30:00Z',
    eventServices: [p(6, null, null, 1)],
  },
  {
    id: 20,
    name: 'Gottesdienst',
    startDate: '2026-11-20T18:00:00Z',
    endDate: '2026-11-20T19:30:00Z',
    eventServices: [p(6, 5, 'Anna Test', 1), p(6, null, null, 2), p(9, null, null, 1)],
  },
  {
    id: 24,
    name: 'Gottesdienst',
    startDate: '2026-12-06T09:00:00Z',
    endDate: '2026-12-06T10:30:00Z',
    isCanceled: true,
    eventServices: [p(6, null, null, 1)],
  },
] as RohTermin[];
const planVon = (roh: RohTermin[], nurLesen = false): Plan =>
  planAus(roh, {
    ichId: START.ichId,
    dienste: START.dienste,
    dienstgruppen: START.dienstgruppen,
    zeitzone: 'Europe/Berlin',
    planbar: (d) => !nurLesen && planbar(START, d),
    ganzSichtbar: (d) => ganzSichtbar(START, d),
  });
const PLAN = planVon(ROH);
const HEUTE = '2026-11-16';
const TAGE = new Map([
  [19, '2026-11-13'],
  [20, '2026-11-20'],
  [24, '2026-12-06'],
]);
const ort = (eventId: number, serviceId: number, index: number | null) => ({
  eventId,
  serviceId,
  index,
});
const sperrenMit = (...o: ReturnType<typeof ort>[]): Sperren =>
  sperrenRoh({
    termine: aendereSperren(null, { sperren: o, oeffnen: [], tage: TAGE }, '2026-11-01'),
  });

const platz = (
  eventId: number,
  serviceId: number,
  index: number | null,
  x: Partial<FreierPlatz> = {},
) => ({
  eventId,
  serviceId,
  dienst: 'Ton',
  termin: 'Gottesdienst',
  tag: 'Fr, 20.11.',
  uhrzeit: '19:00',
  monat: '2026-11',
  monatName: 'November',
  nr: index ?? 1,
  von: 2,
  schonDa: [],
  index,
  gruppeId: 3,
  ...x,
});

function hook(
  o: {
    plan?: Plan;
    d?: ReturnType<typeof daten>;
    bleibt?: boolean | 'wirft';
    schreiber?: EntwurfAnschluss['sperren'] & ReturnType<typeof vi.fn>;
  } = {},
) {
  const sperren =
    o.schreiber ??
    vi.fn((_d: unknown, _g: number, a: SperrAenderung, heute: string) => {
      const b = bewirkt(null, a);
      return Promise.resolve({
        ok: true as const,
        sperren: sperrenRoh({ termine: aendereSperren(null, a, heute) }),
        bewirkt: b,
      });
    });
  const showToast = vi.fn();
  const ewNeu = vi.fn();
  const setzeSperren = vi.fn();
  const zielQuelle = {
    ...quelleMit({}),
    sperreBleibt: vi.fn((): boolean => {
      if (o.bleibt === 'wirft') throw new Error('unerwartet');
      return o.bleibt ?? true;
    }),
  };
  const d = o.d ?? daten();
  const r = renderHook(() =>
    useSperren({
      entwuerfe: nachgebaut({ sperren }),
      plan: o.plan ?? PLAN,
      daten: d,
      heute: HEUTE,
      zielQuelle,
      setzeSperren,
      ewNeu,
      showToast,
    }),
  );
  return { ...r, sperren, showToast, ewNeu, setzeSperren, quelle: zielQuelle };
}

describe('fuerPlatz – wann „Wer kann?“ eine Sperr-Zeile bekommt', () => {
  it('freier Platz an einem kommenden Termin, mit Recht: Zeile mit Knopf', () => {
    const h = hook();
    expect(h.result.current.fuerPlatz(platz(20, 6, 2), null)).toMatchObject({
      gesperrt: false,
      aendern: true,
    });
  });

  it('beim Ersetzen, an einem besetzten Platz (bisher), an vergangenen und abgesagten Terminen: keine Zeile', () => {
    const h = hook();
    expect(h.result.current.fuerPlatz(platz(20, 6, 2), 3)).toBeNull();
    expect(
      h.result.current.fuerPlatz(
        platz(20, 6, 1, {
          bisher: { belegung: { art: 'zusage', personId: 5 }, name: 'Anna', gast: false },
        }),
        null,
      ),
    ).toBeNull();
    expect(h.result.current.fuerPlatz(platz(19, 6, 1), null)).toBeNull();
    expect(h.result.current.fuerPlatz(platz(24, 6, 1), null)).toBeNull();
  });

  it('unklare Lage (unlesbarer Wert oder Lesefehler der Schublade): keine Zeile', () => {
    expect(
      hook({ d: daten([], {}, [], [[3, 'unlesbar']]) }).result.current.fuerPlatz(
        platz(20, 6, 2),
        null,
      ),
    ).toBeNull();
    expect(
      hook({ d: daten([], { fehler: 'voruebergehend' }) }).result.current.fuerPlatz(
        platz(20, 6, 2),
        null,
      ),
    ).toBeNull();
  });

  it('ohne Recht an den Entwürfen: nur bei gesperrtem Platz, dann ohne Knopf', () => {
    const lesen = { stand: 'nur-lesen' as const };
    const offen = hook({ d: daten([], lesen) });
    expect(offen.result.current.fuerPlatz(platz(20, 6, 2), null)).toBeNull();
    const zu = hook({ d: daten([], lesen, [], [[3, sperrenMit(ort(20, 6, 2))]]) });
    expect(zu.result.current.fuerPlatz(platz(20, 6, 2), null)).toMatchObject({
      gesperrt: true,
      aendern: false,
    });
  });

  it('ohne Planungsrecht für den Dienst (nur Ansicht) ebenso', () => {
    const h = hook({ plan: planVon(ROH, true) });
    expect(h.result.current.fuerPlatz(platz(20, 6, 2), null)).toBeNull();
  });
});

describe('nachSenden – die Sperre endet nur dort, wo sie soll', () => {
  const eintrag = (zielArt: 'person' | 'frei'): SendeEintrag => ({
    entwurf: entwurf({
      ort: ort(20, 6, 2),
      ziel:
        zielArt === 'frei' ? { art: 'frei' } : { art: 'person', personId: 46, name: 'Ben Test' },
    }),
    kategorie: 30,
  });
  const d = daten([], {}, [], [[3, sperrenMit(ort(20, 6, 2))]]);
  const ok: SendeErgebnis = { art: 'gesendet' };

  it('gesendet und bleibt=aus: genau der Ort wird geöffnet, ein Schreibvorgang', async () => {
    const h = hook({ bleibt: false, d });
    await h.result.current.nachSenden(d, [eintrag('person')], [ok]);
    expect(h.sperren).toHaveBeenCalledTimes(1);
    expect(h.sperren.mock.calls[0][2]).toMatchObject({ sperren: [], oeffnen: [ort(20, 6, 2)] });
  });

  it('die Regeln lädt es selbst: vorher gälte „bleibt“ und die Sperre bliebe stehen (Termin-Ansicht)', async () => {
    let geladen = false;
    const h = hook({ bleibt: false, d });
    h.quelle.sperreBleibt.mockImplementation(() => !geladen);
    vi.mocked(h.quelle.regelnBereit).mockImplementation(() => {
      geladen = true;
      return Promise.resolve();
    });
    await h.result.current.nachSenden(d, [eintrag('person')], [ok]);
    expect(h.sperren).toHaveBeenCalledTimes(1);
  });

  it('der gesendete Platz war gar nicht gesperrt: kein Laden, kein Schreiben', async () => {
    const ohne = daten([], {}, [], [[3, sperrenMit(ort(20, 6, 1))]]);
    const h = hook({ bleibt: false, d: ohne });
    await h.result.current.nachSenden(ohne, [eintrag('person')], [ok]);
    expect(h.quelle.sperreBleibt).not.toHaveBeenCalled();
    expect(h.sperren).not.toHaveBeenCalled();
  });

  it('bleibt=an: nichts', async () => {
    const h = hook({ bleibt: true, d });
    await h.result.current.nachSenden(d, [eintrag('person')], [ok]);
    expect(h.sperren).not.toHaveBeenCalled();
  });

  it('Zurückziehen (Ziel „frei“) öffnet nichts – der Platz wird ja gerade frei', async () => {
    const h = hook({ bleibt: false, d });
    await h.result.current.nachSenden(d, [eintrag('frei')], [ok]);
    expect(h.sperren).not.toHaveBeenCalled();
  });

  it('nicht gesendet (nicht versucht, Konflikt): nichts', async () => {
    const h = hook({ bleibt: false, d });
    await h.result.current.nachSenden(
      d,
      [eintrag('person'), eintrag('person')],
      [{ art: 'nicht-versucht' }, { art: 'nicht-gesendet', grund: 'konflikt' }],
    );
    expect(h.sperren).not.toHaveBeenCalled();
  });

  it('mehrere Einträge einer Gruppe: ein Schreibvorgang mit allen Orten', async () => {
    const zwei: SendeEintrag[] = [
      eintrag('person'),
      { ...eintrag('person'), entwurf: entwurf({ ort: ort(20, 6, 1) }) },
    ];
    const beide = daten([], {}, [], [[3, sperrenMit(ort(20, 6, 1), ort(20, 6, 2))]]);
    const h = hook({ bleibt: false, d: beide });
    await h.result.current.nachSenden(beide, zwei, [ok, ok]);
    expect(h.sperren).toHaveBeenCalledTimes(1);
    expect(h.sperren.mock.calls[0][2].oeffnen).toHaveLength(2);
  });

  it('geht dabei etwas Unerwartetes schief: nichts wirft, der Hinweis sagt, dass die Sperre blieb', async () => {
    const h = hook({ bleibt: 'wirft', d });
    await expect(
      h.result.current.nachSenden(d, [eintrag('person')], [ok]),
    ).resolves.toBeUndefined();
    expect(h.showToast).toHaveBeenCalledWith(
      'Gesendet. Die Sperre blieb bestehen: Das Öffnen hat nicht geklappt.',
    );
  });

  it('scheitert das Öffnen: der Hinweis nennt den Grund, nichts wirft', async () => {
    const schreiber = vi.fn(() =>
      Promise.resolve({ ok: false as const, grund: 'kein-recht' as const }),
    );
    const h = hook({ bleibt: false, d, schreiber });
    await expect(
      h.result.current.nachSenden(d, [eintrag('person')], [ok]),
    ).resolves.toBeUndefined();
    expect(h.showToast).toHaveBeenCalledWith(
      expect.stringMatching(/^Gesendet\. Die Sperre blieb bestehen: /),
    );
  });
});

describe('hinweis – nur für gezeigte, planbare Gruppen', () => {
  const unlesbar = daten([], {}, [], [[3, 'unlesbar']]);
  const gruppen = (pl: Plan) => pl.gruppen.filter((g) => g.gruppe?.id === 3);

  it('planbare Gruppe mit unlesbarer Sperre: Hinweis', () => {
    const h = hook({ d: unlesbar });
    expect(h.result.current.hinweis(gruppen(PLAN))).not.toBeNull();
  });

  it('dieselbe Lage in einer Gruppe, die man nur ansehen darf: kein Hinweis', () => {
    const nurAnsehen = planVon(ROH, true);
    const h = hook({ plan: nurAnsehen, d: unlesbar });
    expect(h.result.current.hinweis(gruppen(nurAnsehen))).toBeNull();
  });

  it('keine Gruppe gezeigt: kein Hinweis', () => {
    const h = hook({ d: unlesbar });
    expect(h.result.current.hinweis([])).toBeNull();
  });
});

describe('onSperren und gesperrt', () => {
  const g = PLAN.gruppen.find((x) => x.gruppe?.id === 3)!;
  // Spalten des Plans: 0 = 13.11. (vorbei), 1 = 20.11., 2 = 06.12. (abgesagt).
  it('vergangen oder abgesagt: kein betroffener Platz, kein Knopf', () => {
    expect(hook().result.current.onSperren([0], g)).toBeUndefined();
    expect(hook().result.current.onSperren([2], g)).toBeUndefined();
  });

  it('unklare Lage: kein Knopf – nichts, was man nicht weiß', () => {
    const h = hook({ d: daten([], {}, [], [[3, 'unlesbar']]) });
    expect(h.result.current.onSperren([1], g)).toBeUndefined();
  });

  it('der Klick tut, was auf dem Knopf steht – auch wenn die Regeln erst mit ihm laden', async () => {
    // Ton am 20.11.: Platz 1 besetzt, Platz 2 frei und gesperrt. Ohne Regeln gilt „bleibt“: Platz 1 fehlt noch → „sperren“.
    let geladen = false;
    const h = hook({ d: daten([], {}, [], [[3, sperrenMit(ort(20, 6, 2))]]) });
    h.quelle.sperreBleibt.mockImplementation(() => !geladen);
    vi.mocked(h.quelle.regelnBereit).mockImplementation(() => {
      geladen = true;
      return Promise.resolve();
    });
    const knopf = h.result.current.onSperren([1], g)!;
    expect(knopf.gesperrt).toBe(false);
    knopf.onKlick();
    await vi.waitFor(() => expect(h.sperren).toHaveBeenCalledTimes(1));
    // Mit den Regeln („bleibt“ aus) zählt nur noch Platz 2, und der ist gesperrt – er darf jetzt nicht aufgehen.
    expect(h.sperren.mock.calls[0][2]).toMatchObject({ sperren: [ort(20, 6, 2)], oeffnen: [] });
  });

  it('kommender Termin: Knopf; „gesperrt“ nur, wenn alle betroffenen Plätze gesperrt sind', () => {
    expect(hook().result.current.onSperren([1], g)).toMatchObject({
      gesperrt: false,
      laeuft: false,
    });
    // Bleibt=an: auch der besetzte Platz zählt – erst beide gesperrt macht das Schloss zu.
    const nurFrei = hook({ d: daten([], {}, [], [[3, sperrenMit(ort(20, 6, 2))]]) });
    expect(nurFrei.result.current.onSperren([1], g)?.gesperrt).toBe(false);
    const alle = hook({ d: daten([], {}, [], [[3, sperrenMit(ort(20, 6, 1), ort(20, 6, 2))]]) });
    expect(alle.result.current.onSperren([1], g)?.gesperrt).toBe(true);
  });

  it('gesperrt(): Platz-Frage nach der einen Regel', () => {
    const h = hook({ d: daten([], {}, [], [[3, sperrenMit(ort(20, 6, 2))]]) });
    const zl = g.zeilen.find((z) => z.dienst.id === 6)!;
    const [anna, frei] = zl.zellen[1]!;
    expect(h.result.current.gesperrt(1, zl, frei)).toBe(true);
    expect(h.result.current.gesperrt(1, zl, anna)).toBe(false);
  });
});
