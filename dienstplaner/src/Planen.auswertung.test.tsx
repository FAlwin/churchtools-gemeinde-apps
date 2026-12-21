// @vitest-environment jsdom
import type { ComponentProps } from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { diensteAus } from '@shared/ct/dienste';
import { planAus } from '@shared/dienstplan/plan';
import { abwesenheitenAus, type GruppenStand } from '@shared/dienstplan/personenDaten';
import type { PersonenAntworten } from '@shared/dienstplan/personenAntworten';
import type { RohTermin } from '@shared/dienstplan/termine';
import { ApiError } from '@ui/ct/fehler';
import type { PersonenLader } from './ladePersonen';
import { Planen } from './Planen';
import { keineRegel } from './zielLage.testutil';

/**
 * Die Ansicht „Auswertung“ (Z6-1). Gerechnet wird in `shared/dienstplan/auswertung.ts` (dort geprüft); hier: Gruppenwahl, Laden,
 * Fehler, Sichtbarkeit, Haken im Filter, Sortieren, Fenster. Musik: Gesang (9) – Technik: Ton (6).
 */
const platz = (serviceId: number, personId: number | null, name: string | null) => ({
  serviceId,
  personId,
  name,
  isAccepted: true,
});
const t = (id: number, tag: string, eventServices: object[]) =>
  ({
    id,
    name: 'Gottesdienst',
    startDate: `${tag}T08:00:00Z`,
    endDate: `${tag}T09:30:00Z`,
    eventServices,
  }) as RohTermin;
const PLAN = planAus(
  [
    t(1, '2026-10-18', [platz(9, 5, 'Anna'), platz(6, 5, 'Anna')]),
    t(2, '2026-10-25', [platz(9, 5, 'Anna'), platz(6, 8, 'Ben')]),
    t(3, '2026-11-01', [platz(9, null, null), platz(6, null, null)]),
  ],
  {
    ichId: 1,
    dienste: diensteAus([
      { id: 9, name: 'Gesang', serviceGroupId: 4, groupIds: [90], sortKey: 1 },
      { id: 6, name: 'Ton', serviceGroupId: 3, groupIds: [60], sortKey: 2 },
    ]),
    dienstgruppen: [
      { id: 4, name: 'Musik', fuerAlle: false },
      { id: 3, name: 'Technik', fuerAlle: false },
    ],
    zeitzone: 'Europe/Berlin',
    planbar: () => true,
    ganzSichtbar: () => true,
  },
);
const person = (id: number, name: string) => ({
  id,
  name,
  bild: null,
  initialen: name.slice(0, 2),
});
const da = (
  mitglieder: ReturnType<typeof person>[],
  abwesenheiten: Extract<GruppenStand, { art: 'da' }>['abwesenheiten'] = [],
): GruppenStand => ({ art: 'da', mitglieder, abwesenheiten });
const URLAUB = abwesenheitenAus([
  {
    id: 1,
    person: { domainIdentifier: '11' },
    absenceReason: { nameTranslated: 'Urlaub' },
    startDate: '2026-10-24',
    endDate: '2026-10-26',
  },
]);
const STAND = new Map<number, GruppenStand>([
  [90, da([person(5, 'Anna'), person(11, 'Carla')], URLAUB)],
  [60, da([person(5, 'Anna'), person(8, 'Ben')])],
]);
const ANTWORTEN: PersonenAntworten = {
  sichtbar: new Set([4]),
  nurAbwesend: new Set([3]),
  jePerson: new Map([[11, { '1': { a: 'ja', tag: '2026-10-18' } }]]),
};

const SCHLUESSEL = 'dienstplaner.planen.ansicht';
function zeige(extra: Partial<ComponentProps<typeof Planen>> = {}, ansicht: object = {}) {
  localStorage.setItem(SCHLUESSEL, JSON.stringify({ unteransicht: 'werWieOft', ...ansicht }));
  return render(planen(extra));
}
function planen(extra: Partial<ComponentProps<typeof Planen>> = {}) {
  return (
    <Planen
      ladeZauberRegeln={keineRegel}
      zustand={{ art: 'fertig', zeilen: [], plan: PLAN, wochen: 8 }}
      handy={false}
      onNochmal={() => {}}
      onMehr={() => {}}
      mehrMoeglich={false}
      ladeZeitraum={LADE}
      heute="2026-10-14"
      ladePersonen={PERSONEN}
      ladeAntworten={ANTW}
      {...extra}
    />
  );
}
// Stabil wie in der App (`useCallback`) – sonst lüde jedes Zeichnen neu.
const LADE = () => Promise.resolve({ zeilen: [] as [], plan: PLAN });
const PERSONEN = vi.fn<PersonenLader>(() => Promise.resolve(STAND));
const ANTW = () => Promise.resolve(ANTWORTEN);

afterEach(() => {
  cleanup();
  localStorage.clear();
  PERSONEN.mockClear();
});

const tabelle = () => screen.findByRole('table', { name: 'Einsätze und Verfügbarkeit je Person' });
/** Die Zeilen als Text – erst, wenn Mitglieder und Antworten da sind. */
const zeilen = async () => {
  await waitFor(() => expect(screen.queryByText(/werden geladen/)).toBeNull());
  return within(await tabelle())
    .getAllByRole('row')
    .slice(1)
    .map((r) => r.textContent);
};
const waehle = (name: string) => {
  fireEvent.click(screen.getByRole('button', { name: /^Gruppe wählen/ }));
  fireEvent.click(screen.getByRole('option', { name }));
};

describe('Auswertung – Gruppe und Gesamtansicht', () => {
  it('beginnt mit der ersten Gruppe: auch Mitglieder ohne Einsatz, „+ 1 Technik“, Antworten in Zahlen', async () => {
    zeige();
    expect(await zeilen()).toEqual([
      'Anna+\u00a01 Technik218.10. · 25.10.keine Antwort',
      'Carla0–1 Ja · 1 Nein · 1 offen',
    ]);
    expect(screen.getByRole('heading', { name: /Musik/ })).toBeTruthy();
    // Außer der Ansichtswahl oben gibt es keinen zweiten Umschalter (Alwin, 16.12.2026).
    expect(screen.getAllByRole('group', { name: 'Ansicht' })).toHaveLength(1);
  });

  it('eine Gruppe ohne Zusagen zeigt nur Abwesenheiten; die Wahl lädt nichts neu und wird gemerkt', async () => {
    zeige();
    await zeilen();
    waehle('Technik');
    expect(await zeilen()).toEqual([
      'Anna+\u00a02 Musik118.10.nie abwesend',
      'Ben125.10.nie abwesend',
    ]);
    expect(PERSONEN).toHaveBeenCalledTimes(1);
    expect(JSON.parse(localStorage.getItem(SCHLUESSEL)!).auswertung.gruppe).toBe('3');
  });

  it('alle zusammen: jede Person einmal, mit den Zahlen je Gruppe', async () => {
    zeige();
    await zeilen();
    waehle('Alle Gruppen zusammen');
    expect(await zeilen()).toEqual([
      'Anna3Musik 2Technik 1nie abwesend',
      'Ben1Technik 1nie abwesend',
      'Carla0–1× abwesend',
    ]);
  });

  it('nur eine Gruppe im Filter: einfache Überschrift; eine ausgeblendete gemerkte Gruppe zählt nicht', async () => {
    zeige({}, { ausgeblendeteGruppen: ['3'], auswertung: { gruppe: '3' } });
    await zeilen();
    expect(screen.getByRole('heading', { name: 'Musik' })).toBeTruthy();
    expect(screen.queryByRole('button', { name: /^Gruppe wählen/ })).toBeNull();
  });

  it('Unterreiter „Dienste · Dauer der Ablaufpunkte“: der zweite zeigt die Dauer und wird gemerkt', async () => {
    zeige();
    await zeilen();
    const unterreiter = screen.getByRole('navigation', { name: 'Auswerten' });
    fireEvent.click(within(unterreiter).getByRole('button', { name: 'Dauer der Ablaufpunkte' }));
    const reiter = within(unterreiter).getByRole('button', { name: 'Dauer der Ablaufpunkte' });
    expect(reiter.getAttribute('aria-pressed')).toBe('true');
    expect(screen.getByText('Live-Verläufe werden geladen …')).toBeTruthy();
    expect(
      screen.queryByRole('table', { name: 'Einsätze und Verfügbarkeit je Person' }),
    ).toBeNull();
    expect(JSON.parse(localStorage.getItem(SCHLUESSEL)!).auswertung.art).toBe('ablauf');
    // Kein zweiter Kästchen-Umschalter neben dem der Ansicht (Alwin 21.12.2026).
    expect(screen.getAllByRole('group', { name: 'Ansicht' })).toHaveLength(1);
    expect(screen.queryByRole('group', { name: 'Auswerten' })).toBeNull();
    fireEvent.click(within(unterreiter).getByRole('button', { name: 'Dienste' }));
    expect(await tabelle()).toBeTruthy();
  });

  it('ein gemerkter alter Stand „Dauer“ (Gruppe `dauer`) öffnet den Ablauf', async () => {
    zeige({}, { auswertung: { gruppe: 'dauer' } });
    const reiter = await screen.findByRole('button', { name: 'Dauer der Ablaufpunkte' });
    expect(reiter.getAttribute('aria-pressed')).toBe('true');
    expect(
      screen.queryByRole('table', { name: 'Einsätze und Verfügbarkeit je Person' }),
    ).toBeNull();
  });
});

describe('Auswertung – was nicht da ist, wird gesagt', () => {
  it('lädt noch: keine Spalte „Verfügbarkeit“, sondern ein Hinweis', async () => {
    zeige({ ladeAntworten: () => new Promise<never>(() => {}) });
    await tabelle();
    expect(screen.getByText('Mitglieder und Antworten werden geladen …')).toBeTruthy();
    expect(screen.queryByRole('columnheader', { name: /Verfügbarkeit|Abwesenheit/ })).toBeNull();
  });

  it('Antworten nicht sichtbar: nur Abwesenheiten und ein Satz – nicht „keine Antwort“', async () => {
    const ohne = () => Promise.resolve({ ...ANTWORTEN, sichtbar: new Set<number>() });
    zeige({ ladeAntworten: ohne });
    expect((await zeilen())[0]).toContain('nie abwesend');
    expect(
      screen.getByText(
        'Antworten sind für diese Gruppe nicht eingerichtet, oder du darfst sie nicht sehen.',
      ),
    ).toBeTruthy();
  });

  it('Abwesenheiten nicht sichtbar: in der Technik keine Spalte statt „nie abwesend“', async () => {
    const lader: PersonenLader = () =>
      Promise.resolve(new Map([...STAND, [60, da([person(8, 'Ben')], 'nichtSichtbar')]]));
    zeige({ ladePersonen: lader }, { auswertung: { gruppe: '3' } });
    await zeilen();
    expect(screen.queryByRole('columnheader', { name: /Abwesenheit/ })).toBeNull();
    expect(screen.getByText('Abwesenheiten darfst du hier nicht sehen.')).toBeTruthy();
  });

  it('Laden gescheitert: Fehler mit „Erneut versuchen“, die Einsätze stehen trotzdem', async () => {
    const kaputt = vi.fn<PersonenLader>(() => Promise.reject(new ApiError(504, 'Zeit')));
    zeige({ ladePersonen: kaputt });
    expect(await screen.findByRole('alert')).toBeTruthy();
    expect(within(await tabelle()).getByRole('button', { name: 'Anna' })).toBeTruthy();
    expect(screen.queryByRole('columnheader', { name: /Verfügbarkeit|Abwesenheit/ })).toBeNull();
  });

  it('nur eine Gruppe scheitert: keine Spalte (sonst stünde „nie abwesend“ da), Fehlertext, „Nochmal versuchen“ holt sie', async () => {
    const lader = vi
      .fn<PersonenLader>()
      .mockResolvedValueOnce(
        new Map([
          ...STAND,
          [60, { art: 'fehler', text: 'Gerade nicht erreichbar.', nochmal: true }],
        ]),
      )
      .mockResolvedValue(new Map([...STAND].filter(([id]) => id === 60)));
    zeige({ ladePersonen: lader }, { auswertung: { gruppe: '3' } });
    expect(await screen.findByText(/Gerade nicht erreichbar/)).toBeTruthy();
    expect(screen.queryByRole('columnheader', { name: /Abwesenheit/ })).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'Nochmal versuchen' }));
    expect(await screen.findByRole('columnheader', { name: /Abwesenheit/ })).toBeTruthy();
    expect(lader).toHaveBeenLastCalledWith([60], '2026-10-18', '2026-11-01');
  });

  it('das Neuladen scheitert: die alten Abwesenheiten gelten nicht weiter', async () => {
    const { rerender } = zeige({}, { auswertung: { gruppe: '3' } });
    await zeilen();
    expect(screen.getByRole('columnheader', { name: /Abwesenheit/ })).toBeTruthy();
    const kaputt: PersonenLader = () => Promise.reject(new ApiError(504, 'Zeit'));
    rerender(planen({ ladePersonen: kaputt }));
    expect(await screen.findByRole('alert')).toBeTruthy();
    expect(screen.queryByRole('columnheader', { name: /Abwesenheit/ })).toBeNull();
  });

  it('nur vergangene Termine: die Spalte fehlt; gemischt steht dabei, für wie viele sie gilt', async () => {
    zeige({ heute: '2026-11-02' });
    await zeilen();
    expect(screen.queryByRole('columnheader', { name: /Verfügbarkeit|Abwesenheit/ })).toBeNull();
    cleanup();
    zeige({ heute: '2026-10-20' });
    await zeilen();
    expect(screen.getByText('Verfügbarkeit: nur die 2 kommenden Termine.')).toBeTruthy();
  });
});

/**
 * Die Statistik unter der Personenliste (Z6-2b): Die Verteilung („Wie ist es verteilt?“) sagt nie „0×“, solange die Mitglieder
 * fehlen – weder beim Laden noch nach einem Fehler. Gerechnet wird in `shared/dienstplan/statistik.ts` (dort geprüft).
 */
describe('Auswertung – Statistik: Verteilung nur mit allen Mitgliedern', () => {
  const verteilung = () => screen.getByRole('region', { name: 'Wie ist es verteilt?' });

  it('Mitglieder laden noch: Hinweis statt Säulen', async () => {
    zeige({ ladePersonen: () => new Promise<never>(() => {}) });
    await tabelle();
    expect(within(verteilung()).getByText('Die Mitglieder werden noch geladen …')).toBeTruthy();
    expect(within(verteilung()).queryByRole('group')).toBeNull();
  });

  it('Laden gescheitert: Hinweis statt Säulen, kein „0×“', async () => {
    const kaputt = vi.fn<PersonenLader>(() => Promise.reject(new ApiError(504, 'Zeit')));
    zeige({ ladePersonen: kaputt });
    expect(await screen.findByRole('alert')).toBeTruthy();
    expect(
      within(verteilung()).getByText(
        'Ohne alle Mitglieder lässt sich nicht sagen, wer nie dran ist.',
      ),
    ).toBeTruthy();
    expect(within(verteilung()).queryByRole('group')).toBeNull();
  });

  it('Mitglieder da: die Säulen stehen, mit „0×“ für Mitglieder ohne Einsatz', async () => {
    zeige();
    await zeilen();
    const v = verteilung();
    expect(within(v).getByRole('group', { name: 'Wie oft sind die Personen dran?' })).toBeTruthy();
    expect(within(v).getByRole('button', { name: /^0×/ })).toBeTruthy();
  });
});

/**
 * Die drei Sätze zur Verfügbarkeit stehen nur, wenn Termine kommen (Z6-2a, Alwin 16.12.2026): Im Rückblick gibt es keine
 * Verfügbarkeit, also auch keinen Satz darüber. „Nicht alle Mitglieder sind für dich sichtbar“ betrifft auch die
 * Einsätze und bleibt immer (eigener Test unten). Heute 14.10. = Termine kommen; 02.11. = alle vorbei.
 */
describe('Auswertung – Verfügbarkeits-Sätze nur bei kommenden Terminen', () => {
  const KOMMEND = '2026-10-14';
  const RUECKBLICK = '2026-11-02';
  const NICHT_EINGERICHTET =
    'Antworten sind für diese Gruppe nicht eingerichtet, oder du darfst sie nicht sehen.';
  const KEINE_ANTWORTEN = () => Promise.resolve({ ...ANTWORTEN, sichtbar: new Set<number>() });
  const TECHNIK_OHNE_RECHT: PersonenLader = () =>
    Promise.resolve(new Map([...STAND, [60, da([person(8, 'Ben')], 'nichtSichtbar')]]));
  // „Alle zusammen“: Musik sieht Abwesenheiten, Technik nicht – also nur von einem Teil.
  const NUR_TEIL = TECHNIK_OHNE_RECHT;

  it('„Antworten … nicht eingerichtet“: bei kommenden Terminen da, im Rückblick nicht', async () => {
    zeige({ ladeAntworten: KEINE_ANTWORTEN, heute: KOMMEND });
    await zeilen();
    expect(screen.getByText(NICHT_EINGERICHTET)).toBeTruthy();
    cleanup();
    zeige({ ladeAntworten: KEINE_ANTWORTEN, heute: RUECKBLICK });
    await zeilen();
    expect(screen.queryByText(NICHT_EINGERICHTET)).toBeNull();
    // Gegenprobe gegen einen leeren Test: Die Gruppe wurde geladen und die Tabelle steht.
    expect(PERSONEN).toHaveBeenCalled();
    expect(within(await tabelle()).getByRole('button', { name: 'Anna' })).toBeTruthy();
  });

  it('Gruppe ohne Antworten, gemischter Zeitraum: EIN Satz – nicht „Verfügbarkeit: nur …“ und „nicht eingerichtet“ untereinander', async () => {
    // 20.10.: der Termin am 18.10. ist vorbei, 25.10. und 01.11. kommen.
    zeige({ ladeAntworten: KEINE_ANTWORTEN, heute: '2026-10-20' });
    await zeilen();
    expect(
      screen.getByText(
        `${NICHT_EINGERICHTET} Bei den Abwesenheiten zählen nur die 2 kommenden Termine.`,
      ),
    ).toBeTruthy();
    expect(screen.queryByText(/^Verfügbarkeit: nur/)).toBeNull();
  });

  it('„Abwesenheiten darfst du hier nicht sehen“: bei kommenden Terminen da, im Rückblick nicht', async () => {
    const hinweis = 'Abwesenheiten darfst du hier nicht sehen.';
    zeige({ ladePersonen: TECHNIK_OHNE_RECHT, heute: KOMMEND }, { auswertung: { gruppe: '3' } });
    await zeilen();
    expect(screen.getByText(hinweis)).toBeTruthy();
    cleanup();
    zeige({ ladePersonen: TECHNIK_OHNE_RECHT, heute: RUECKBLICK }, { auswertung: { gruppe: '3' } });
    await zeilen();
    expect(screen.queryByText(hinweis)).toBeNull();
    expect(within(await tabelle()).getByRole('button', { name: 'Ben' })).toBeTruthy();
  });

  it('„Abwesenheiten siehst du nicht von allen“: bei kommenden Terminen da, im Rückblick nicht', async () => {
    const hinweis = 'Abwesenheiten siehst du nicht von allen.';
    zeige({ ladePersonen: NUR_TEIL, heute: KOMMEND }, { auswertung: { gruppe: 'alle' } });
    await zeilen();
    expect(screen.getByText(hinweis)).toBeTruthy();
    cleanup();
    zeige({ ladePersonen: NUR_TEIL, heute: RUECKBLICK }, { auswertung: { gruppe: 'alle' } });
    await zeilen();
    expect(screen.queryByText(hinweis)).toBeNull();
    expect(within(await tabelle()).getByRole('button', { name: 'Anna' })).toBeTruthy();
  });

  it('„Nicht alle Mitglieder sind für dich sichtbar“ bleibt auch im Rückblick', async () => {
    const hinweis = 'Nicht alle Mitglieder sind für dich sichtbar, es können Personen fehlen.';
    const verborgen: PersonenLader = () =>
      Promise.resolve(
        new Map([...STAND, [90, { art: 'da', mitglieder: 'verborgen', abwesenheiten: [] }]]),
      );
    zeige({ ladePersonen: verborgen, heute: RUECKBLICK });
    await zeilen();
    expect(screen.getByText(hinweis)).toBeTruthy();
  });
});

/**
 * Enge Termine und Rückmeldungen (Z6-2c): nur bei kommenden Terminen, und nur so genau, wie Mitglieder, Abwesenheiten und Antworten
 * wirklich da sind. Gerechnet wird in `shared/dienstplan/statistikTermine.ts` (dort geprüft). Heute 14.10. = Termine kommen.
 */
describe('Auswertung – Statistik: Enge Termine und Rückmeldungen', () => {
  const enge = () => screen.queryByRole('region', { name: 'Enge Termine' });
  const TECHNIK_OHNE_RECHT: PersonenLader = () =>
    Promise.resolve(new Map([...STAND, [60, da([person(8, 'Ben')], 'nichtSichtbar')]]));

  it('kommende Termine: beide Karten stehen da, „Enge Termine“ mit „könnte“', async () => {
    zeige();
    await zeilen();
    // 01.11.: der Gesangs-Platz ist frei; Anna und Carla sind Mitglieder, Carla hat nicht geantwortet, Anna auch nicht.
    expect(within(enge()!).getByText('So, 01.11.')).toBeTruthy();
    expect(within(enge()!).getByText(/könnte/)).toBeTruthy();
    expect(screen.getByRole('region', { name: 'Rückmeldungen' })).toBeTruthy();
  });

  it('Rückblick: keine der beiden Karten', async () => {
    zeige({ heute: '2026-11-02' });
    await zeilen();
    expect(enge()).toBeNull();
    expect(screen.queryByRole('region', { name: 'Rückmeldungen' })).toBeNull();
  });

  it('Abwesenheiten nicht sichtbar: die Termine stehen da, aber ohne „könnte“ und ohne die Karte „Abwesenheiten“', async () => {
    zeige({ ladePersonen: TECHNIK_OHNE_RECHT }, { auswertung: { gruppe: '3' } });
    await zeilen();
    expect(within(enge()!).getByText('So, 01.11.')).toBeTruthy();
    expect(within(enge()!).queryByText(/könnte|nicht abwesend|Zu wenig/)).toBeNull();
    expect(screen.queryByRole('region', { name: 'Abwesenheiten' })).toBeNull();
  });

  it('Musik fragt Zusagen, Abwesenheiten sind nicht sichtbar: die Rückmeldungen stehen, „könnte“ nicht (Abwesende würden mitgezählt)', async () => {
    const ohneAbwesenheit: PersonenLader = () =>
      Promise.resolve(
        new Map([...STAND, [90, da([person(5, 'Anna'), person(11, 'Carla')], 'nichtSichtbar')]]),
      );
    zeige({ ladePersonen: ohneAbwesenheit });
    await zeilen();
    expect(screen.getByRole('region', { name: 'Rückmeldungen' })).toBeTruthy();
    expect(within(enge()!).queryByText(/könnte|Zu wenig/)).toBeNull();
  });

  it('Mitglieder laden noch: kein „könnte“ (sonst stünde dort eine falsche 0)', async () => {
    zeige({ ladePersonen: () => new Promise<never>(() => {}) });
    await tabelle();
    expect(within(enge()!).queryByText(/könnte|Zu wenig/)).toBeNull();
  });
});

describe('Auswertung – Haken, Sortieren, Fenster', () => {
  it('Filter › Anzeige: Diensttage statt Einsätze, gemerkt – und kein Filter in der Zahl am Knopf', async () => {
    zeige({}, { auswertung: { gruppe: 'alle' } });
    expect((await zeilen())[0]).toContain('Anna3');
    fireEvent.click(screen.getByRole('button', { name: 'Filter' }));
    fireEvent.click(screen.getByRole('checkbox', { name: 'Je Tag nur einmal zählen' }));
    expect((await zeilen())[0]).toContain('Anna2');
    expect(screen.getByRole('columnheader', { name: 'Diensttage' })).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Filter' })).toBeTruthy();
    expect(JSON.parse(localStorage.getItem(SCHLUESSEL)!).auswertung).toEqual({
      art: 'dienste',
      gruppe: 'alle',
      ohneEntwuerfe: false,
      pausierte: false,
      alsTage: true,
    });
  });

  it('sortiert nach Einsätzen und Verfügbarkeit, beim zweiten Klick umgekehrt', async () => {
    zeige();
    await zeilen();
    const namen = async () => (await zeilen()).map((z) => z?.slice(0, 4));
    const kopf = (name: RegExp) => screen.getByRole('columnheader', { name });
    fireEvent.click(within(kopf(/Verfügbarkeit/)).getByRole('button'));
    expect(await namen()).toEqual(['Carl', 'Anna']);
    expect(kopf(/Verfügbarkeit/).getAttribute('aria-sort')).toBe('descending');
    fireEvent.click(within(kopf(/Einsätze/)).getByRole('button'));
    expect(await namen()).toEqual(['Anna', 'Carl']);
    fireEvent.click(within(kopf(/Einsätze/)).getByRole('button'));
    expect(await namen()).toEqual(['Carl', 'Anna']);
    expect(kopf(/Einsätze/).getAttribute('aria-sort')).toBe('ascending');
  });

  it('Person antippen: Termin für Termin mit Antwort und Grund der Abwesenheit', async () => {
    zeige();
    await zeilen();
    fireEvent.click(screen.getByRole('button', { name: 'Carla' }));
    const fenster = screen.getByRole('dialog', { name: 'Carla' });
    expect(
      within(fenster)
        .getAllByRole('listitem')
        .map((l) => l.textContent),
    ).toEqual([
      'So, 18.10. GottesdienstJa',
      'So, 25.10. GottesdienstUrlaub',
      'So, 01.11. Gottesdienstkeine Antwort',
    ]);
    fireEvent.click(within(fenster).getByRole('button', { name: 'Fenster schließen' }));
    expect(screen.queryByRole('dialog')).toBeNull();
  });

  it('am Handy eine Liste, jede Zeile öffnet dasselbe Fenster', async () => {
    zeige({ handy: true });
    const zeile = await screen.findByRole('button', { name: /^Anna.*keine Antwort/ });
    expect(screen.queryByRole('table')).toBeNull();
    fireEvent.click(zeile);
    expect(screen.getByRole('dialog', { name: 'Anna' }).textContent).toContain('Musik: Gesang');
  });
});
