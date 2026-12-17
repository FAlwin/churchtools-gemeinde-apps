// @vitest-environment jsdom
import { useState } from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { planAus, type Plan } from '@shared/dienstplan/plan';
import { ortSchluessel, type Entwurf, type EntwurfErgebnis } from '@shared/dienstplan/entwuerfe';
import type { AnzahlErgebnis } from '@shared/dienstplan/anzahl';
import type { RohTermin } from '@shared/dienstplan/termine';
import type { GruppenStand, PersonenDaten } from '@shared/dienstplan/personenDaten';
import { abwesenheitenAus } from '@shared/dienstplan/personenDaten';
import { ALWIN, daten, entwurf, nachgebaut } from './entwurfAnschluss.testutil';
import type { EntwurfAnschluss } from './ladeEntwuerfe';
import { Planen } from './Planen';
import { keineRegel } from './zielLage.testutil';
import { ganzSichtbar, planbar } from './start';
import { startFuer } from './start.testutil';

/**
 * **Plätze in „Personen“ einstellen** (Wunsch 5, P2c). Echter Plan (`planAus` + `start.ts`), echte Ansicht – nur
 * ChurchTools ist nachgebaut; nach dem Erhöhen „lädt“ die Hülle den Plan neu (`onAktualisieren`), wie die App.
 *
 * Ton (Technik, Gruppe 3 – mit Schublade) mit Anna, Ben, Daniel als Mitglieder:
 * - Fr 20.11.: Ton 3 Plätze, Anna zugesagt (1 von 3)
 * - So 22.11.: Ton 2 Plätze, beide frei (0 von 2)
 * - So 29.11.: Ton 3 Plätze, Anna + Ben zugesagt (2 von 3)
 * - Mi 02.12.: Ton 2 Plätze, Anna + Ben zugesagt – voll; Daniel ist abwesend? nein (nur Do)
 * - Do 03.12.: Ton 2 Plätze, Anna + Ben zugesagt – voll, aber Carla ersetzt Ben als Entwurf; Daniel abwesend
 * - Fr 04.12.: abgesagt, Ton 2 frei
 * - Sa 05.12.: nur Gesang – Ton ist dort „aus“
 */
const MI = 23;
const DO = 24;
const START = startFuer();
const p = (
  serviceId: number,
  personId: number | null,
  name: string | null,
  zu: boolean,
  index: number,
) => ({ serviceId, personId, name, isAccepted: zu, index });
const frei = (index: number) => p(6, null, null, true, index);
const anna = (i: number) => p(6, 5, 'Anna Test', true, i);
const ben = (i: number) => p(6, 8, 'Ben Test', true, i);

/** Die Termine – `tonMi`: so viele Plätze hat Ton am Mi 02.12. (nach „Platz dazunehmen“: 3). */
const roh = (tonMi = 2): RohTermin[] =>
  [
    {
      id: 20,
      name: 'Gottesdienst',
      startDate: '2026-11-20T18:00:00Z',
      endDate: '2026-11-20T19:30:00Z',
      eventServices: [anna(1), frei(2), frei(3)],
    },
    {
      id: 21,
      name: 'Gottesdienst',
      startDate: '2026-11-22T09:00:00Z',
      endDate: '2026-11-22T10:30:00Z',
      eventServices: [frei(1), frei(2)],
    },
    {
      id: 22,
      name: 'Gottesdienst',
      startDate: '2026-11-29T09:00:00Z',
      endDate: '2026-11-29T10:30:00Z',
      eventServices: [anna(1), ben(2), frei(3)],
    },
    {
      id: MI,
      name: 'Gottesdienst',
      startDate: '2026-12-02T17:00:00Z',
      endDate: '2026-12-02T18:30:00Z',
      eventServices: [anna(1), ben(2), ...(tonMi > 2 ? [frei(3)] : [])],
    },
    {
      id: DO,
      name: 'Gottesdienst',
      startDate: '2026-12-03T17:00:00Z',
      endDate: '2026-12-03T18:30:00Z',
      eventServices: [anna(1), ben(2)],
    },
    {
      id: 25,
      name: 'Gottesdienst',
      startDate: '2026-12-04T17:00:00Z',
      endDate: '2026-12-04T18:30:00Z',
      isCanceled: true,
      eventServices: [frei(1), frei(2)],
    },
    {
      id: 26,
      name: 'Gottesdienst',
      startDate: '2026-12-05T17:00:00Z',
      endDate: '2026-12-05T18:30:00Z',
      eventServices: [p(9, 12, 'Daniel Test', true, 1)],
    },
  ] as RohTermin[];
const planFuer = (start: ReturnType<typeof startFuer>, tonMi = 2): Plan =>
  planAus(roh(tonMi), {
    ichId: start.ichId,
    dienste: start.dienste,
    dienstgruppen: start.dienstgruppen,
    zeitzone: 'Europe/Berlin',
    planbar: (d) => planbar(start, d),
    ganzSichtbar: (d) => ganzSichtbar(start, d),
  });

const person = (id: number, name: string) => ({
  id,
  name,
  bild: null,
  initialen: name.slice(0, 2),
});
const ANNA = person(5, 'Anna Test');
const BEN = person(8, 'Ben Test');
const DANIEL = person(12, 'Daniel Test');
const da = (
  mitglieder: ReturnType<typeof person>[],
  abwesenheiten: Extract<GruppenStand, { art: 'da' }>['abwesenheiten'] = [],
): GruppenStand => ({ art: 'da', mitglieder, abwesenheiten });
const STAND: PersonenDaten = new Map<number, GruppenStand>([
  [
    7,
    da(
      [ANNA, BEN, DANIEL],
      abwesenheitenAus([
        {
          id: 1,
          person: { domainIdentifier: '12' },
          absenceReason: { nameTranslated: 'Krank' },
          startDate: '2026-12-03',
          endDate: '2026-12-03',
        },
      ]),
    ),
  ],
  [9, da([DANIEL])],
]);

/** Ein Entwurf an Ton: Carla ersetzt Ben am Do 03.12. (Platz 2) – der Dienst bleibt voll, aber es liegt ein Entwurf dort (der Entwurf liegt auf einem BELEGTEN Platz). */
const ERSETZT = entwurf({
  ort: { eventId: DO, serviceId: 6, index: 2 },
  ziel: { art: 'person', personId: 11, name: 'Carla Test' },
  gesehen: { art: 'zusage', personId: 8 },
});
/** Ein Entwurf auf den freien Platz am So 29.11. – Daniel (der Platz zählt dann als belegt). */
const AUF_FREIEN = entwurf({
  ort: { eventId: 22, serviceId: 6, index: 3 },
  ziel: { art: 'person', personId: 12, name: 'Daniel Test' },
  gesehen: { art: 'frei' },
});

const speichernOk = () =>
  vi.fn(
    (
      _d: unknown,
      _g: number,
      eingabe: Omit<Entwurf, 'zeit' | 'version' | 'von'>,
      _erwartet: number | null,
    ) =>
      Promise.resolve({
        ok: true as const,
        entwurf: { ...eingabe, von: ALWIN, zeit: '2026-11-16T10:00:00.000Z', version: 1 },
      }),
  );
/** Plätze ändern, das klappt – so viele, wie gewünscht. */
const anzahlOk = () =>
  vi.fn((_e: number, _s: number, _g: number, neu: number) =>
    Promise.resolve({ ok: true as const, anzahl: neu } satisfies AnzahlErgebnis),
  );

/**
 * Planen in einer Hülle, die wie die App den Plan neu lädt: `onAktualisieren` ersetzt den Plan durch den nach
 * „Platz dazunehmen“ (Ton am Mi mit 3 Plätzen) – oder tut nichts (`neuLadenKlappt: false`: das Neuladen scheitert).
 */
function Huelle({
  start,
  entwuerfe,
  neuLadenKlappt = true,
  aktualisiert,
}: {
  start: ReturnType<typeof startFuer>;
  entwuerfe: EntwurfAnschluss;
  neuLadenKlappt?: boolean;
  aktualisiert: () => void;
}) {
  const [plan, setPlan] = useState(() => planFuer(start));
  return (
    <Planen
      ladeZauberRegeln={keineRegel}
      zustand={{ art: 'fertig', zeilen: [], plan, wochen: 8 }}
      handy={false}
      onNochmal={() => {}}
      onAktualisieren={() => {
        aktualisiert();
        if (neuLadenKlappt) setPlan(planFuer(start, 3));
      }}
      onMehr={() => {}}
      mehrMoeglich={false}
      ladeZeitraum={() => new Promise<never>(() => {})}
      heute="2026-11-16"
      ladePersonen={vi.fn(() => Promise.resolve(STAND))}
      entwuerfe={entwuerfe}
    />
  );
}

function zeige(
  o: {
    start?: ReturnType<typeof startFuer>;
    entwuerfe?: Partial<EntwurfAnschluss>;
    entwuerfeDaten?: Entwurf[];
    neuLadenKlappt?: boolean;
    direkt?: number[];
    unteransicht?: 'matrix' | 'raster';
  } = {},
) {
  localStorage.setItem(
    'dienstplaner.planen.ansicht',
    JSON.stringify({ unteransicht: o.unteransicht ?? 'raster', direktDienste: o.direkt ?? [] }),
  );
  const aktualisiert = vi.fn();
  const anzahl = anzahlOk();
  const speichern = speichernOk();
  const anschluss = nachgebaut({
    anzahl,
    speichern,
    laden: vi.fn(() => Promise.resolve(daten(o.entwuerfeDaten ?? []))),
    ...o.entwuerfe,
  });
  render(
    <Huelle
      start={o.start ?? START}
      entwuerfe={anschluss}
      neuLadenKlappt={o.neuLadenKlappt}
      aktualisiert={aktualisiert}
    />,
  );
  return {
    aktualisiert,
    anzahl: anschluss.anzahl as typeof anzahl,
    speichern: anschluss.speichern as typeof speichern,
  };
}

/** Wartet, bis Mitglieder und Abwesenheiten da sind (die Zeilen stehen). */
const warte = async () => {
  const t = await screen.findByRole('table', { name: 'Personen und ihre Einsätze' });
  await waitFor(() =>
    expect(within(t).getAllByText('Daniel Test', { selector: 'span' }).length).toBeGreaterThan(0),
  );
  return t;
};
/** Die Plätze-Zelle eines Dienstes an einem Termin: ihr Knopf (mit Recht) oder der Tag. */
const plaetzeKnopf = (dienst: string, tag: string, text: string) =>
  screen.queryByRole('button', { name: `Plätze ${dienst} am ${tag}: ${text} – ändern` });
const fenster = () => screen.findByRole('dialog');
const eintragenKnopf = (name: string, dienst: string, tag: string) =>
  screen.findByRole('button', { name: `${name} für ${dienst} am ${tag} eintragen` });

afterEach(() => {
  cleanup();
  localStorage.clear();
  vi.useRealTimers();
});

describe('Zeile „Plätze“', () => {
  it('zeigt je Termin „belegt von Plätzen“ – Entwürfe zählen mit (wie „Noch offen“)', async () => {
    zeige({ entwuerfeDaten: [AUF_FREIEN] });
    const t = await warte();
    // Entwurf auf den freien Platz am 29.11. → „3 von 3“ (ohne Entwurf: „2 von 3“).
    await waitFor(() => expect(plaetzeKnopf('Ton', 'So, 29.11.', '3 von 3')).toBeTruthy());
    expect(plaetzeKnopf('Ton', 'Fr, 20.11.', '1 von 3')).toBeTruthy();
    expect(plaetzeKnopf('Ton', 'So, 22.11.', '0 von 2')).toBeTruthy();
    expect(plaetzeKnopf('Ton', 'Mi, 02.12.', '2 von 2')).toBeTruthy();
    // Das Zeilenkopf-Feld heißt „Plätze“, einmal je Block (Ton und Gesang).
    expect(within(t).getAllByRole('rowheader', { name: 'Plätze' })).toHaveLength(2);
  });

  it('freie Plätze rot, voll neutral, ohne Plätze „aus“ – und „Noch offen“ nennt dieselben Dienste', async () => {
    zeige();
    await warte();
    const rot = (text: string, tag: string) =>
      plaetzeKnopf('Ton', tag, text)!.querySelector('span')!.className;
    expect(rot('1 von 3', 'Fr, 20.11.')).toMatch(/offenTag/);
    expect(rot('0 von 2', 'So, 22.11.')).toMatch(/offenTag/);
    expect(rot('2 von 2', 'Mi, 02.12.')).not.toMatch(/offenTag/);
    // Sa 05.12.: Ton ist dort nicht vorgesehen – „aus“, anklickbar (dort schaltet „+“ ihn ein).
    expect(plaetzeKnopf('Ton', 'Sa, 05.12.', 'aus')).toBeTruthy();
  });

  it('ein Klick öffnet das Fenster dieses Dienstes an diesem Termin – „+“ speichert über denselben Port wie der Regler', async () => {
    const { anzahl, aktualisiert } = zeige();
    await warte();
    fireEvent.click(plaetzeKnopf('Ton', 'So, 22.11.', '0 von 2')!);
    const f = await fenster();
    expect(within(f).getByText('Plätze – Ton · So, 22.11.')).toBeTruthy();
    expect(f.textContent).toContain('belegt 0 · Plätze 2 · frei 2');
    fireEvent.click(within(f).getByRole('button', { name: 'Ton: ein Platz mehr' }));
    // (terminId, dienstId, gesehen, neu) – derselbe Aufruf wie im Regler der Matrix (`PlaetzeFach.aendern`).
    await waitFor(() => expect(anzahl).toHaveBeenCalledWith(21, 6, 2, 3));
    expect(await screen.findByText('Ton: jetzt 3 Plätze.')).toBeTruthy();
    expect(within(f).getByLabelText('Ton: 3 Plätze')).toBeTruthy();
    // Jede Änderung lädt den Plan sofort neu; bis er da ist, sind die Knöpfe aus (`usePlaetzeFrisch`).
    expect(aktualisiert).toHaveBeenCalledTimes(1);
    const plus = within(f).getByRole('button', { name: 'Ton: ein Platz mehr' });
    await waitFor(() => expect(plus).toHaveProperty('disabled', false));
    // Keine Obergrenze: weiter hoch.
    fireEvent.click(plus);
    await waitFor(() => expect(anzahl).toHaveBeenCalledWith(21, 6, 3, 4));
    await waitFor(() => expect(aktualisiert).toHaveBeenCalledTimes(2));
    // Schließen lädt noch einmal – die Zeile zeigt dann, was in ChurchTools steht.
    fireEvent.click(within(f).getByRole('button', { name: 'Fenster schließen' }));
    expect(aktualisiert).toHaveBeenCalledTimes(3);
  });

  it('der rote Tag in „Noch offen“ öffnet dasselbe Fenster', async () => {
    zeige();
    const t = await warte();
    // „Ton ×2“ steht am So 22.11. (beide Plätze frei).
    fireEvent.click(within(t).getByRole('button', { name: 'Plätze Ton am So, 22.11. ändern' }));
    const f = await fenster();
    expect(within(f).getByText('Plätze – Ton · So, 22.11.')).toBeTruthy();
  });

  it('„−“ geht nicht unter die Belegten (Knopf aus, Hinweis wie im Regler); darüber geht es', async () => {
    const { anzahl } = zeige();
    await warte();
    // Mi 02.12.: 2 von 2 belegt → − gesperrt.
    fireEvent.click(plaetzeKnopf('Ton', 'Mi, 02.12.', '2 von 2')!);
    let f = await fenster();
    expect(
      within(f).getByRole<HTMLButtonElement>('button', { name: 'Ton: ein Platz weniger' }).disabled,
    ).toBe(true);
    expect(f.textContent).toContain('Erst jemanden herausnehmen');
    fireEvent.click(within(f).getByRole('button', { name: 'Fenster schließen' }));
    // So 29.11.: 2 von 3 → − geht auf 2.
    fireEvent.click(plaetzeKnopf('Ton', 'So, 29.11.', '2 von 3')!);
    f = await fenster();
    fireEvent.click(within(f).getByRole('button', { name: 'Ton: ein Platz weniger' }));
    await waitFor(() => expect(anzahl).toHaveBeenCalledWith(22, 6, 3, 2));
  });

  it('liegt ein Entwurf auf einem freien Platz: „+“ geht, „−“ stoppt dort – mit Hinweis (19.11.2026: die Entwürfe gehen mit)', async () => {
    const { anzahl } = zeige({ entwuerfeDaten: [AUF_FREIEN] });
    await warte();
    await waitFor(() => expect(plaetzeKnopf('Ton', 'So, 29.11.', '3 von 3')).toBeTruthy());
    fireEvent.click(plaetzeKnopf('Ton', 'So, 29.11.', '3 von 3')!);
    const f = await fenster();
    expect(f.textContent).toContain('Auf den freien Plätzen liegen Entwürfe');
    expect(f.textContent).not.toContain('erst senden oder entfernen');
    // Die Zahlen im Fenster wie in der Zeile („3 von 3“) – nicht „frei 1“ nach ChurchTools allein (17.11.2026).
    expect(f.textContent).toContain('belegt 3 · Plätze 3 · frei 0 (mit Entwürfen)');
    expect(
      within(f).getByRole<HTMLButtonElement>('button', { name: 'Ton: ein Platz weniger' }).disabled,
    ).toBe(true);
    fireEvent.click(within(f).getByRole('button', { name: 'Ton: ein Platz mehr' }));
    await waitFor(() => expect(anzahl).toHaveBeenCalledWith(22, 6, 3, 4));
    // „frei“ rechnet mit der neuen Zahl im Fenster, nicht mit der vom Öffnen.
    await waitFor(() =>
      expect(f.textContent).toContain('belegt 3 · Plätze 4 · frei 1 (mit Entwürfen)'),
    );
  });

  it('ein Entwurf auf einem BELEGTEN Platz (Zurückziehen) hält die Zahl nicht fest: „−“ geht bis zu den Belegten', async () => {
    const zurueck = entwurf({
      ort: { eventId: 20, serviceId: 6, index: 1 },
      ziel: { art: 'frei' },
      gesehen: { art: 'zusage', personId: 5 },
    });
    const { anzahl } = zeige({ entwuerfeDaten: [zurueck] });
    await warte();
    // Das Zurückziehen zählt schon als frei: „0 von 3“ (ChurchTools: Anna steht noch da, belegt 1).
    await waitFor(() => expect(plaetzeKnopf('Ton', 'Fr, 20.11.', '0 von 3')).toBeTruthy());
    fireEvent.click(plaetzeKnopf('Ton', 'Fr, 20.11.', '0 von 3')!);
    const f = await fenster();
    fireEvent.click(within(f).getByRole('button', { name: 'Ton: ein Platz weniger' }));
    await waitFor(() => expect(anzahl).toHaveBeenCalledWith(20, 6, 3, 2));
    fireEvent.click(await within(f).findByRole('button', { name: 'Ton: ein Platz weniger' }));
    await waitFor(() => expect(anzahl).toHaveBeenCalledWith(20, 6, 2, 1));
    // Bei 1 (dem belegten Platz) ist Schluss.
    await waitFor(() => expect(within(f).getByLabelText('Ton: 1 Plätze')).toBeTruthy());
    expect(
      within(f).getByRole<HTMLButtonElement>('button', { name: 'Ton: ein Platz weniger' }).disabled,
    ).toBe(true);
  });

  it('darf man die Entwürfe der Gruppe nicht ändern (Schublade nur zum Lesen), bleibt die alte Sperre – „−“ und „+“, mit dem alten Satz', async () => {
    const { anzahl } = zeige({
      entwuerfe: {
        laden: () => Promise.resolve(daten([AUF_FREIEN], { stand: 'nur-lesen' })),
      },
    });
    await warte();
    await waitFor(() => expect(plaetzeKnopf('Ton', 'So, 29.11.', '3 von 3')).toBeTruthy());
    fireEvent.click(plaetzeKnopf('Ton', 'So, 29.11.', '3 von 3')!);
    const f = await fenster();
    expect(f.textContent).toContain('Hier liegt ein Entwurf – erst senden oder entfernen.');
    for (const name of ['Ton: ein Platz weniger', 'Ton: ein Platz mehr'])
      expect(within(f).getByRole<HTMLButtonElement>('button', { name }).disabled).toBe(true);
    expect(anzahl).not.toHaveBeenCalled();
  });

  it('gingen Entwürfe mit, lädt „Planen“ die Entwürfe neu – sonst arbeitet die Matrix mit den alten Nummern weiter', async () => {
    const mit = vi.fn((_e: number, _s: number, _g: number, neu: number) =>
      Promise.resolve({
        ok: true as const,
        anzahl: neu,
        entwuerfe: { umgetragen: ['21|6|1'], offen: 0, unklar: false },
      } satisfies AnzahlErgebnis),
    );
    const laden = vi.fn(() => Promise.resolve(daten([])));
    zeige({ entwuerfe: { anzahl: mit, laden } });
    await warte();
    expect(laden).toHaveBeenCalledTimes(1);
    fireEvent.click(plaetzeKnopf('Ton', 'So, 22.11.', '0 von 2')!);
    const f = await fenster();
    fireEvent.click(within(f).getByRole('button', { name: 'Ton: ein Platz mehr' }));
    await waitFor(() => expect(mit).toHaveBeenCalledTimes(1));
    await waitFor(() => expect(laden).toHaveBeenCalledTimes(2));
  });

  it('ging nichts mit (keine Entwürfe an diesem Dienst): kein unnötiges Neuladen der Entwürfe', async () => {
    const laden = vi.fn(() => Promise.resolve(daten([])));
    const { anzahl } = zeige({ entwuerfe: { laden } });
    await warte();
    fireEvent.click(plaetzeKnopf('Ton', 'So, 22.11.', '0 von 2')!);
    const f = await fenster();
    fireEvent.click(within(f).getByRole('button', { name: 'Ton: ein Platz mehr' }));
    await waitFor(() => expect(anzahl).toHaveBeenCalledTimes(1));
    expect(await screen.findByText('Ton: jetzt 3 Plätze.')).toBeTruthy();
    expect(laden).toHaveBeenCalledTimes(1);
  });

  it('gingen Entwürfe NICHT mit, steht es im Fenster – die Zahl gilt, die Entwürfe laden neu', async () => {
    const offen = vi.fn((_e: number, _s: number, _g: number, neu: number) =>
      Promise.resolve({
        ok: true as const,
        anzahl: neu,
        entwuerfe: { umgetragen: [], offen: 2, unklar: false },
      } satisfies AnzahlErgebnis),
    );
    const laden = vi.fn(() => Promise.resolve(daten([])));
    zeige({ entwuerfe: { anzahl: offen, laden } });
    await warte();
    fireEvent.click(plaetzeKnopf('Ton', 'So, 22.11.', '0 von 2')!);
    const f = await fenster();
    fireEvent.click(within(f).getByRole('button', { name: 'Ton: ein Platz mehr' }));
    expect(await within(f).findByText(/2 Entwürfe konnten nicht mitgehen/)).toBeTruthy();
    await waitFor(() => expect(laden).toHaveBeenCalledTimes(2));
  });

  it('ein Fehler beim Speichern erscheint im Fenster – mit der Meldung des Reglers', async () => {
    const anzahl = vi.fn(() =>
      Promise.resolve({ ok: false, grund: 'konflikt', jetzt: 4 } as AnzahlErgebnis),
    );
    zeige({ entwuerfe: { anzahl } });
    await warte();
    fireEvent.click(plaetzeKnopf('Ton', 'So, 22.11.', '0 von 2')!);
    const f = await fenster();
    fireEvent.click(within(f).getByRole('button', { name: 'Ton: ein Platz mehr' }));
    expect(
      await within(f).findByText(
        'Ton: Jemand hat die Zahl eben geändert – jetzt 4. Nichts geändert.',
      ),
    ).toBeTruthy();
    expect(within(f).getByLabelText('Ton: 4 Plätze')).toBeTruthy();
  });

  it('abgesagter Termin: kein Regler – weder in der Zeile noch am roten Tag', async () => {
    zeige();
    const t = await warte();
    expect(plaetzeKnopf('Ton', 'Fr, 04.12.', '0 von 2')).toBeNull();
    expect(within(t).queryByRole('button', { name: 'Plätze Ton am Fr, 04.12. ändern' })).toBeNull();
    // Die Zahl steht trotzdem da (neutral, nicht rot).
    const zelle = within(t)
      .getAllByText('0 von 2')
      .find((e) => e.closest('td')?.className.includes('abgesagt'));
    expect(zelle).toBeTruthy();
    expect(
      zelle!.closest('span.' + zelle!.parentElement!.className.split(' ')[0])!.className,
    ).not.toMatch(/offenTag/);
  });

  it('ohne Recht, den Dienst zu planen: nichts zum Anklicken, die Zahlen stehen trotzdem da', async () => {
    const start = startFuer({
      rechte: {
        planbareDienstgruppen: [],
        sichtbareDienstgruppen: [3, 4],
        ablaufKalender: [],
        terminKalender: [],
        abwesenheitenAller: false,
      },
    });
    zeige({ start });
    const t = await warte();
    expect(within(t).getAllByText('0 von 2').length).toBeGreaterThan(0);
    expect(screen.queryAllByRole('button', { name: /Plätze .* ändern/ })).toHaveLength(0);
  });
});

describe('Plätze-Fach der Matrix nach einer Änderung', () => {
  it('rechnet mit dem NEUEN Plan – nicht mit den Plätzen vom Öffnen (19.11.2026, beim Durchklicken gefunden)', async () => {
    // Am Mi hat Ton 2 belegte Plätze; ein Entwurf wartet schon auf Platz 3 (noch „ohne Platz“).
    const auf3 = entwurf({
      ort: { eventId: MI, serviceId: 6, index: 3 },
      ziel: { art: 'person', personId: 11, name: 'Carla Test' },
    });
    const { anzahl, aktualisiert } = zeige({ unteransicht: 'matrix', entwuerfeDaten: [auf3] });
    const knoepfe = await screen.findAllByRole('button', {
      name: 'Plätze Technik am Mi, 02.12. ändern',
    });
    fireEvent.click(knoepfe[0]);
    const f = await fenster();
    fireEvent.click(within(f).getByRole('button', { name: 'Ton: ein Platz mehr' }));
    await waitFor(() => expect(anzahl).toHaveBeenCalledWith(MI, 6, 2, 3));
    await waitFor(() => expect(aktualisiert).toHaveBeenCalledTimes(1));
    await waitFor(() =>
      expect(within(f).getByRole('button', { name: 'Ton: ein Platz mehr' })).toHaveProperty(
        'disabled',
        false,
      ),
    );
    // Der neue Plan hat Platz 3 – frei, mit dem Entwurf darauf: „−“ hört bei 3 auf.
    expect(within(f).getByRole('button', { name: 'Ton: ein Platz weniger' })).toHaveProperty(
      'disabled',
      true,
    );
    expect(within(f).getByText(/Auf den freien Plätzen liegen Entwürfe/)).toBeTruthy();
  });
});

describe('Dienst voll – „Platz dazunehmen“', () => {
  const vollKlick = async () => {
    await warte();
    fireEvent.click(await eintragenKnopf('Daniel Test', 'Ton', 'Mi, 02.12.'));
    return screen.findByRole('alertdialog');
  };

  it('erhöht erst die Platzzahl in ChurchTools und legt nach dem Neuladen – auf dem neuen Platz – den Entwurf an', async () => {
    const { anzahl, speichern, aktualisiert } = zeige();
    const f = await vollKlick();
    expect(f.textContent).toContain('Ton am 02.12. ist voll (2 von 2).');
    expect(f.textContent).toContain(
      'Ton bekommt sofort einen dritten Platz (in ChurchTools gespeichert). Daniel Test wird als Entwurf eingetragen.',
    );
    fireEvent.click(within(f).getByRole('button', { name: 'Platz dazunehmen (3)' }));
    await waitFor(() => expect(speichern).toHaveBeenCalledTimes(1));
    // Erst die Plätze (2 → 3, derselbe Port wie der Regler), dann das Neuladen, dann der Entwurf.
    expect(anzahl).toHaveBeenCalledWith(MI, 6, 2, 3);
    // Zweimal: einmal nach jeder Platzänderung (`Planen`), einmal beim Warten auf den neuen Platz (`usePlatzDazu`).
    expect(aktualisiert).toHaveBeenCalledTimes(2);
    expect(anzahl.mock.invocationCallOrder[0]).toBeLessThan(speichern.mock.invocationCallOrder[0]);
    expect(aktualisiert.mock.invocationCallOrder[0]).toBeLessThan(
      speichern.mock.invocationCallOrder[0],
    );
    // Auf den NEUEN Platz (Nummer 3), als Anfrage (Vorgabe), ohne Versions-Schutz.
    expect(speichern.mock.calls[0][1]).toBe(3);
    expect(speichern.mock.calls[0][2]).toMatchObject({
      ort: { eventId: MI, serviceId: 6, index: 3 },
      ziel: { art: 'person', personId: 12, name: 'Daniel Test' },
      modus: 'anfrage',
      gesehen: { art: 'frei' },
    });
    expect(speichern.mock.calls[0][3]).toBeNull();
    expect(await screen.findByText('Daniel Test eingetragen – noch nicht gesendet.')).toBeTruthy();
    expect(screen.queryByRole('alertdialog')).toBeNull();
    // Die Zeile „Plätze“ zeigt jetzt den dritten Platz – belegt vom Entwurf.
    await waitFor(() => expect(plaetzeKnopf('Ton', 'Mi, 02.12.', '3 von 3')).toBeTruthy());
  });

  it('der Modus kommt aus der Vorgabe des Dienstes (direkt) – wie beim normalen Klick', async () => {
    const { speichern } = zeige({ direkt: [6] });
    const f = await vollKlick();
    fireEvent.click(within(f).getByRole('button', { name: 'Platz dazunehmen (3)' }));
    await waitFor(() => expect(speichern).toHaveBeenCalledTimes(1));
    expect(speichern.mock.calls[0][2]).toMatchObject({ modus: 'direkt' });
  });

  it('mit Warnung (abwesend) steht sie im selben Fenster: „… und trotzdem eintragen?“', async () => {
    zeige();
    await warte();
    // Mi 02.12.: voll, Daniel ist dort nicht abwesend – das Fenster hat keine Warnung. Die gibt es nur am Do (Daniel krank,
    // eigener Test unten, mit einem Entwurf am Dienst).
    fireEvent.click(await eintragenKnopf('Daniel Test', 'Ton', 'Mi, 02.12.'));
    const f = await screen.findByRole('alertdialog');
    expect(within(f).getByText('Ton ist voll')).toBeTruthy();
    expect(f.textContent).toContain('Platz dazunehmen und eintragen?');
  });

  it('Abbrechen: nichts wird erhöht, nichts eingetragen', async () => {
    const { anzahl, speichern } = zeige();
    const f = await vollKlick();
    fireEvent.click(within(f).getByRole('button', { name: 'Abbrechen' }));
    expect(screen.queryByRole('alertdialog')).toBeNull();
    expect(anzahl).not.toHaveBeenCalled();
    expect(speichern).not.toHaveBeenCalled();
  });

  it('scheitert das Erhöhen: kein Entwurf, die Meldung des Reglers', async () => {
    const anzahl = vi.fn(() =>
      Promise.resolve({ ok: false, grund: 'konflikt', jetzt: 3 } as AnzahlErgebnis),
    );
    const { speichern, aktualisiert } = zeige({ entwuerfe: { anzahl } });
    const f = await vollKlick();
    fireEvent.click(within(f).getByRole('button', { name: 'Platz dazunehmen (3)' }));
    expect(
      await screen.findByText('Ton: Jemand hat die Zahl eben geändert – jetzt 3. Nichts geändert.'),
    ).toBeTruthy();
    expect(speichern).not.toHaveBeenCalled();
    // Jemand hat die Zahl geändert: der Plan wird neu geladen, damit er zeigt, was jetzt dasteht.
    expect(aktualisiert).toHaveBeenCalledTimes(1);
  });

  it('scheitert das Erhöhen mit einem Fehler ohne neuen Stand (ChurchTools antwortet nicht): kein Entwurf, kein Neuladen', async () => {
    const anzahl = vi.fn(() =>
      Promise.resolve({ ok: false, grund: 'voruebergehend' } as AnzahlErgebnis),
    );
    const { speichern, aktualisiert } = zeige({ entwuerfe: { anzahl } });
    const f = await vollKlick();
    fireEvent.click(within(f).getByRole('button', { name: 'Platz dazunehmen (3)' }));
    expect(await screen.findByText(/ChurchTools antwortet gerade nicht/)).toBeTruthy();
    expect(speichern).not.toHaveBeenCalled();
    expect(aktualisiert).not.toHaveBeenCalled();
  });

  it('scheitert erst der Entwurf: der Platz bleibt, es erscheint die Meldung des Entwurfs', async () => {
    const speichern = vi.fn(() =>
      Promise.resolve({ ok: false, grund: 'konflikt' } as EntwurfErgebnis),
    );
    const { anzahl } = zeige({ entwuerfe: { speichern } });
    const f = await vollKlick();
    fireEvent.click(within(f).getByRole('button', { name: 'Platz dazunehmen (3)' }));
    expect(await screen.findByText(/hat eben jemand den Platz geändert/)).toBeTruthy();
    expect(anzahl).toHaveBeenCalledTimes(1);
    expect(speichern).toHaveBeenCalledTimes(1);
    // Der Platz bleibt: die Zeile „Plätze“ zeigt 3 Plätze, keiner belegt vom Entwurf.
    await waitFor(() => expect(plaetzeKnopf('Ton', 'Mi, 02.12.', '2 von 3')).toBeTruthy());
  });

  it('Erfolg erst glauben, wenn der neue Platz da ist: kommt er nicht, entsteht kein Entwurf – nach der Wartezeit eine Meldung', async () => {
    const { anzahl, speichern } = zeige({ neuLadenKlappt: false });
    const f = await vollKlick();
    vi.useFakeTimers({ shouldAdvanceTime: true });
    fireEvent.click(within(f).getByRole('button', { name: 'Platz dazunehmen (3)' }));
    await waitFor(() => expect(anzahl).toHaveBeenCalledTimes(1));
    // Der Aufruf meldet „ok“ – aber der Termin hat den neuen Platz nie gezeigt: kein Entwurf.
    await act(async () => {
      await vi.advanceTimersByTimeAsync(19_000);
    });
    expect(speichern).not.toHaveBeenCalled();
    await act(async () => {
      await vi.advanceTimersByTimeAsync(2_000);
    });
    expect(speichern).not.toHaveBeenCalled();
    expect(screen.getByText(/der Termin ließ sich aber nicht neu laden/)).toBeTruthy();
  });

  it('liegt am Dienst ein Entwurf, geht „Platz dazunehmen“ trotzdem (19.11.2026: die Entwürfe gehen mit)', async () => {
    const { anzahl, speichern } = zeige({ entwuerfeDaten: [ERSETZT] });
    await warte();
    await waitFor(() =>
      expect(screen.queryByRole('status', { name: 'Noch nicht gesendet' })).toBeTruthy(),
    );
    // Do 03.12.: voll, Carla ersetzt Ben (Entwurf) – Daniel ist dort krank: die Warnung steht im selben Fenster.
    fireEvent.click(await eintragenKnopf('Daniel Test', 'Ton', 'Do, 03.12.'));
    const f = await screen.findByRole('alertdialog');
    expect(within(f).getByText('Bitte prüfen')).toBeTruthy();
    expect(f.textContent).not.toContain('Erst senden oder Entwürfe entfernen');
    fireEvent.click(within(f).getByRole('button', { name: 'Platz dazunehmen (3)' }));
    await waitFor(() => expect(anzahl).toHaveBeenCalledWith(DO, 6, 2, 3));
    expect(speichern).not.toHaveBeenCalled(); // der neue Platz ist erst nach dem Neuladen da
  });

  it('der Entwurf, der mit umgezogen ist, muss neu geladen sein, bevor der neue angelegt wird – nicht auf einem Platz, der falsch frei aussieht', async () => {
    // Wie 1 → 2: Der Entwurf zieht um; erst wenn er in den geladenen Entwürfen steht, kommt der neue Entwurf.
    const umgezogen = entwurf({
      ort: { eventId: MI, serviceId: 6, index: 2 },
      ziel: { art: 'frei' },
      gesehen: { art: 'zusage', personId: 8 },
    });
    const mit = vi.fn((_e: number, _s: number, _g: number, neu: number) =>
      Promise.resolve({
        ok: true as const,
        anzahl: neu,
        entwuerfe: { umgetragen: [ortSchluessel(umgezogen.ort)], offen: 0, unklar: false },
      } satisfies AnzahlErgebnis),
    );
    // Die Entwürfe kommen nach dem Plan an – der neue Entwurf darf nicht vorher angelegt werden.
    let fertig: () => void = () => {};
    let aufrufe = 0;
    const laden = vi.fn(() => {
      aufrufe++;
      if (aufrufe === 1) return Promise.resolve(daten([]));
      return new Promise<ReturnType<typeof daten>>((ok) => {
        fertig = () => ok(daten([umgezogen]));
      });
    });
    const { speichern, aktualisiert } = zeige({ entwuerfe: { anzahl: mit, laden } });
    const f = await vollKlick();
    fireEvent.click(within(f).getByRole('button', { name: 'Platz dazunehmen (3)' }));
    await waitFor(() => expect(aktualisiert).toHaveBeenCalledTimes(2));
    // Der Plan hat den neuen Platz …
    await waitFor(() => expect(plaetzeKnopf('Ton', 'Mi, 02.12.', '2 von 3')).toBeTruthy());
    await act(async () => {
      await new Promise((r) => setTimeout(r, 50));
    });
    // … aber der umgezogene Entwurf ist noch nicht da: noch kein neuer Entwurf.
    expect(speichern).not.toHaveBeenCalled();
    await act(async () => {
      fertig();
    });
    await waitFor(() => expect(speichern).toHaveBeenCalledTimes(1));
    expect(laden).toHaveBeenCalledTimes(2);
    expect(speichern.mock.calls[0][1]).toBe(3);
  });

  it('gingen Entwürfe nicht mit: kein neuer Entwurf, eine Meldung, Plan und Entwürfe laden neu', async () => {
    const offen = vi.fn((_e: number, _s: number, _g: number, neu: number) =>
      Promise.resolve({
        ok: true as const,
        anzahl: neu,
        entwuerfe: { umgetragen: [], offen: 1, unklar: false },
      } satisfies AnzahlErgebnis),
    );
    const laden = vi.fn(() => Promise.resolve(daten([])));
    const { speichern, aktualisiert } = zeige({ entwuerfe: { anzahl: offen, laden } });
    const f = await vollKlick();
    fireEvent.click(within(f).getByRole('button', { name: 'Platz dazunehmen (3)' }));
    expect(await screen.findByText(/1 Entwurf konnte nicht mitgehen/)).toBeTruthy();
    expect(screen.getByText(/Daniel Test wurde nicht eingetragen/)).toBeTruthy();
    expect(speichern).not.toHaveBeenCalled();
    expect(aktualisiert).toHaveBeenCalledTimes(1);
    await waitFor(() => expect(laden).toHaveBeenCalledTimes(2));
  });

  it('abgesagter Termin: kein Eintragen, also auch kein Dazunehmen', async () => {
    const { anzahl } = zeige();
    await warte();
    expect(screen.queryByRole('button', { name: /für Ton am Fr, 04.12. eintragen/ })).toBeNull();
    expect(anzahl).not.toHaveBeenCalled();
  });
});
