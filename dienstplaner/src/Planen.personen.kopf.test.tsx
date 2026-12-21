// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { _bremseLoesen, _vergissCsrf } from '@ui/ct/verbindung';
import { planAus } from '@shared/dienstplan/plan';
import type { RohTermin } from '@shared/dienstplan/termine';
import type { GruppenStand, PersonenDaten } from '@shared/dienstplan/personenDaten';
import { startFuer } from './start.testutil';
import { Planen } from './Planen';
import { keineRegel } from './zielLage.testutil';

/**
 * **„Personen“ mit dem Terminkopf der Matrix** (Alwin, 21.12.2026, Entwürfe `planen-personen-wie-matrix.html` A und
 * `planen-personen-handy.html` N2 + K1): Kachel und Name öffnen den Termin, die Predigtserie steht auch ohne die Matrix,
 * am Handy schrumpfen Namen und Kopf beim Scrollen. Plan aus dem Erzeuger (`planAus`), ChurchTools nur nachgespielt.
 */
function json(status: number, body: unknown): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json' },
  });
}

const START = startFuer({ rechte: { ...startFuer().rechte, ablaufKalender: [2] } });
const ROH = [
  { id: 10, name: 'Gottesdienst', startDate: '2026-10-18T08:00:00Z' },
  { id: 11, name: 'Gebetsabend', startDate: '2026-10-21T17:00:00Z' },
].map((t) => ({
  ...t,
  endDate: t.startDate,
  calendar: { domainIdentifier: '2' },
  eventServices: [{ serviceId: 6, personId: null, name: null }],
})) as RohTermin[];
const PLAN = planAus(ROH, {
  ichId: 1,
  dienste: START.dienste,
  dienstgruppen: START.dienstgruppen,
  zeitzone: 'Europe/Berlin',
  planbar: () => true,
  ganzSichtbar: () => true,
});
// Alle Gruppen der Dienste mit denselben Mitgliedern – zwei Davids, damit der kurze Name sie unterscheiden muss.
const person = (id: number, name: string) => ({
  id,
  name,
  bild: null,
  initialen: name.slice(0, 2),
});
const MITGLIEDER = [person(5, 'David Penner'), person(6, 'David Peters'), person(7, 'Lea Muster')];
const lader = (ids: readonly number[]) =>
  Promise.resolve<PersonenDaten>(
    new Map<number, GruppenStand>(
      ids.map((g) => [g, { art: 'da', mitglieder: MITGLIEDER, abwesenheiten: [] }]),
    ),
  );

let gelesen: string[] = [];
beforeEach(() => {
  _bremseLoesen();
  _vergissCsrf();
  gelesen = [];
  vi.spyOn(globalThis, 'fetch').mockImplementation((input) => {
    const url = new URL(String(input));
    const agenda = /^\/api\/events\/(\d+)\/agenda$/.exec(url.pathname);
    if (agenda) {
      gelesen.push(agenda[1]);
      return Promise.resolve(
        json(200, {
          data: {
            calendarId: 2,
            isLocked: false,
            series: agenda[1] === '10' ? 'Der Römerbrief' : null,
            items: [],
          },
        }),
      );
    }
    return Promise.resolve(json(200, { data: url.pathname.endsWith('/whoami') ? { id: 1 } : [] }));
  });
});
afterEach(() => {
  vi.restoreAllMocks();
  cleanup();
  localStorage.clear();
});

function zeige(onTermin = vi.fn<(id: number) => void>()) {
  localStorage.setItem('dienstplaner.planen.ansicht', JSON.stringify({ unteransicht: 'raster' }));
  render(
    <Planen
      ladeZauberRegeln={keineRegel}
      zustand={{ art: 'fertig', zeilen: [], plan: PLAN, wochen: 8 }}
      handy={false}
      onNochmal={() => {}}
      onMehr={() => {}}
      mehrMoeglich={false}
      ladeZeitraum={() => new Promise<never>(() => {})}
      heute="2026-10-14"
      ablauf={{ start: START, zeitzone: 'Europe/Berlin' }}
      ladePersonen={lader}
      onTermin={onTermin}
    />,
  );
  return onTermin;
}
const raster = () => screen.findByRole('table', { name: 'Personen und ihre Einsätze' });

describe('Planen › Personen – Terminkopf wie in der Matrix', () => {
  it('der Name im Kopf öffnet den Termin', async () => {
    const onTermin = zeige();
    const t = await raster();
    fireEvent.click(within(t).getByRole('button', { name: 'Gebetsabend' }));
    expect(onTermin).toHaveBeenLastCalledWith(11);
  });

  it('die Datumskachel öffnet den Termin ebenso', async () => {
    const onTermin = zeige();
    const t = await raster();
    const kopf = within(t).getAllByRole('columnheader')[2]; // Name, Einsätze, dann der erste Termin
    // Die Kachel ist für Vorleser versteckt (der Name ist ihr Weg) – deshalb über das DOM.
    fireEvent.click(kopf.querySelector('button[aria-hidden="true"]')!);
    expect(onTermin).toHaveBeenLastCalledWith(10);
  });

  it('Kopf mit Wochentag · Uhrzeit und „N frei“ wie in der Matrix', async () => {
    zeige();
    const t = await raster();
    const kopf = within(t).getAllByRole('columnheader')[2];
    expect(kopf.textContent).toContain('So · 10:00');
    expect(kopf.textContent).toContain('1 frei');
  });

  it('die Predigtserie steht auch, ohne dass die Matrix je offen war – jeder Ablauf nur einmal gelesen', async () => {
    zeige();
    const t = await raster();
    await waitFor(() => expect(within(t).getByText('Der Römerbrief')).toBeTruthy());
    expect([...gelesen].sort()).toEqual(['10', '11']);
  });
});

describe('Planen › Personen – am Handy schrumpfen beim Scrollen', () => {
  const scrolle = (el: HTMLElement, links: number, oben: number, hoch = 2000) => {
    Object.defineProperty(el, 'scrollHeight', { value: hoch, configurable: true });
    Object.defineProperty(el, 'clientHeight', { value: 500, configurable: true });
    el.scrollLeft = links;
    el.scrollTop = oben;
    fireEvent.scroll(el);
  };

  it('waagerecht gewischt: die Tabelle wird schmal, der kurze Name unterscheidet die Davids', async () => {
    zeige();
    const t = await raster();
    await waitFor(() => expect(within(t).getAllByText('David Pen.').length).toBeGreaterThan(0));
    expect(within(t).getAllByText('David Pet.').length).toBeGreaterThan(0);
    expect(within(t).getAllByText('Lea').length).toBeGreaterThan(0);
    expect(t.hasAttribute('data-schmal')).toBe(false);
    scrolle(t.parentElement!, 80, 0);
    expect(t.hasAttribute('data-schmal')).toBe(true);
    scrolle(t.parentElement!, 0, 0);
    expect(t.hasAttribute('data-schmal')).toBe(false);
  });

  it('nach unten gescrollt: jeder Terminkopf wird klein, ganz oben wieder groß', async () => {
    zeige();
    const t = await raster();
    const klein = () => t.querySelectorAll('thead [data-klein]').length;
    expect(klein()).toBe(0);
    scrolle(t.parentElement!, 0, 200);
    expect(klein()).toBe(PLAN.spalten.length);
    scrolle(t.parentElement!, 0, 0);
    expect(klein()).toBe(0);
  });
});
