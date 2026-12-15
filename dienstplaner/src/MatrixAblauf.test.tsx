// @vitest-environment jsdom
import { StrictMode } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { mehrEintrag, mehrEintragOder } from './mehrMenue.testutil';
import { act, cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { _bremseLoesen, _vergissCsrf } from '@ui/ct/verbindung';
import { planAus } from '@shared/dienstplan/plan';
import type { RohTermin } from '@shared/dienstplan/termine';
import { startFuer } from './start.testutil';
import { leseAnsicht } from './planenAnsicht';
import { Planen } from './Planen';
import { keineRegel } from './zielLage.testutil';
import { leisesFeldKlasse } from './leisesFeld.testutil';

/**
 * **Der Ablauf in der Matrix** (E6-6a, Entwurf `e6-6-entwurf-2.html`) – mit dem echten Laden (`ladeAblauf`) und dem
 * echten Schreibweg, nur ChurchTools ist ersetzt. Die Spalten kommen aus dem Erzeuger (`planAus`), nicht aus
 * handgeschriebenen Plänen – sonst stimmten Kalender und Admins des Termins nur im Test.
 */
function json(status: number, body: unknown): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json' },
  });
}

const ROH = [
  // Kalender 2: darf man bearbeiten (`edit agenda` für 2).
  {
    id: 10,
    name: 'Gottesdienst',
    startDate: '2026-10-18T08:00:00Z',
    calendar: { domainIdentifier: '2' },
  },
  // Kalender 5: nur ansehen.
  {
    id: 11,
    name: 'Gebetsabend',
    startDate: '2026-10-21T17:00:00Z',
    calendar: { domainIdentifier: '5' },
  },
  // Abgesagt – nur ansehen, auch mit Recht.
  {
    id: 12,
    name: 'Gemeindeversammlung',
    startDate: '2026-10-23T17:00:00Z',
    isCanceled: true,
    calendar: { domainIdentifier: '2' },
  },
  // Ohne Ablauf, mit Recht.
  {
    id: 13,
    name: 'Gottesdienst',
    startDate: '2026-10-25T09:00:00Z',
    calendar: { domainIdentifier: '2' },
  },
].map((t) => ({
  ...t,
  eventServices: [{ serviceId: 6, personId: null, name: null }],
})) as RohTermin[];

const START = startFuer({ rechte: { ...startFuer().rechte, ablaufKalender: [2] } });
const PLAN = planAus(ROH, {
  ichId: 1,
  dienste: START.dienste,
  dienstgruppen: START.dienstgruppen,
  zeitzone: 'Europe/Berlin',
  planbar: () => true,
  ganzSichtbar: () => true,
});

const ABLAUF_10 = [
  {
    id: 1,
    type: 'normal',
    title: 'Soundcheck',
    isBeforeEvent: true,
    duration: 1800,
    note: 'Mikros prüfen',
    responsible: {
      text: 'Technik-Team',
      persons: [{ service: '[Ton]', person: { title: 'Tom Test', initials: 'TT' } }],
    },
  },
  { id: 2, type: 'header', title: 'Ankommen' },
  {
    id: 3,
    type: 'song',
    title: 'Lied',
    song: { songId: 41, arrangementId: 410, title: 'Du großer Gott', key: 'C' },
    duration: 300,
  },
];

/**
 * ChurchTools zum Nachspielen: Abläufe je Termin (10 und 11 haben einen, 12 und 13 nicht), Schreiben an Termin 10.
 * `ablauf11` ersetzt die Antwort für Termin 11 (Fehler); `gesperrt10` schließt den Ablauf von Termin 10 ab.
 */
function ct(
  o: {
    ablauf11?: () => Response;
    erstesNeuLesenHalten?: boolean;
    gesperrt10?: boolean;
    /** Predigtserie der Termine 10 und 11 (`series`); ein `PUT …/agenda` an 10 setzt sie wie ChurchTools. */
    serie10?: string | null;
    serie11?: string | null;
  } = {},
) {
  let items = ABLAUF_10.map((i, n) => ({ ...i, position: n }));
  let serie10 = o.serie10 ?? null;
  /** Die Rümpfe aller `PUT …/agenda` (Ablauf selbst, nicht seine Punkte). */
  const ablaufRuempfe: unknown[] = [];
  const schreiben: string[] = [];
  const gelesen: string[] = [];
  // Das erste Lesen von Termin 10 nach dem ersten Schreiben hält an (mit dem Stand von DAMALS), bis `weiter()`.
  let gehalten: (() => void) | null = null;
  let weiter = () => {};
  const spy = vi.spyOn(globalThis, 'fetch').mockImplementation((input, init) => {
    const url = new URL(String(input));
    const methode = init?.method ?? 'GET';
    if (url.pathname.endsWith('/csrftoken')) return Promise.resolve(json(200, { data: 'tok' }));
    if (methode !== 'GET') {
      schreiben.push(`${methode} ${url.pathname}`);
      if (methode === 'PUT' && url.pathname.endsWith('/agenda')) {
        const rumpf = JSON.parse(String(init?.body)) as { series?: string | null };
        ablaufRuempfe.push(rumpf);
        if ('series' in rumpf) serie10 = rumpf.series?.trim() || null;
        return Promise.resolve(json(200, { data: {} }));
      }
      const id = Number(url.pathname.split('/').pop());
      if (methode === 'PATCH') {
        const rumpf = JSON.parse(String(init?.body)) as { title?: string };
        items = items.map((i) => (i.id === id ? { ...i, title: rumpf.title ?? i.title } : i));
      }
      return Promise.resolve(new Response(null, { status: 204 }));
    }
    const agenda = /^\/api\/events\/(\d+)\/agenda$/.exec(url.pathname);
    if (agenda) {
      gelesen.push(agenda[1]);
      if (agenda[1] === '10') {
        const antwort = json(200, {
          data: { calendarId: 2, isLocked: o.gesperrt10 === true, series: serie10, items },
        });
        if (o.erstesNeuLesenHalten && schreiben.length === 1 && !gehalten) {
          return new Promise<Response>((r) => {
            gehalten = () => r(antwort);
            weiter = gehalten;
          });
        }
        return Promise.resolve(antwort);
      }
      if (agenda[1] === '11') {
        return Promise.resolve(
          o.ablauf11?.() ??
            json(200, {
              data: {
                calendarId: 5,
                isLocked: false,
                series: o.serie11 ?? null,
                items: [{ id: 90, title: 'Gebet' }],
              },
            }),
        );
      }
      return Promise.resolve(json(404, { message: 'Not found.' }));
    }
    if (url.pathname === '/api/songs') {
      return Promise.resolve(
        json(200, {
          data: [{ id: 41, name: 'Du großer Gott', author: 'Carl Boberg', arrangements: [] }],
        }),
      );
    }
    // `custommodules` (keine Musik-App) und `whoami` für die Fehler-Übersetzung.
    return Promise.resolve(json(200, { data: url.pathname.endsWith('/whoami') ? { id: 1 } : [] }));
  });
  return { spy, schreiben, gelesen, ablaufRuempfe, weiter: () => weiter() };
}

function zeige(o: { handy?: boolean; start?: typeof START; onVorlagen?: () => void } = {}) {
  render(
    <StrictMode>
      <Planen
        ladeZauberRegeln={keineRegel}
        zustand={{ art: 'fertig', zeilen: [], plan: PLAN, wochen: 8 }}
        handy={o.handy ?? false}
        onNochmal={() => {}}
        onMehr={() => {}}
        mehrMoeglich={false}
        ladeZeitraum={() => new Promise<never>(() => {})}
        heute="2026-10-14"
        ablauf={{ start: o.start ?? START, zeitzone: 'Europe/Berlin' }}
        onVorlagen={o.onVorlagen}
      />
    </StrictMode>,
  );
}

/** Die Zellen der Gruppenzeile „Ablauf“ (ohne die Kopfzelle). */
const gruppenZeile = () =>
  screen
    .getByRole('button', { name: /^Ablauf$/ })
    .closest('tr')!
    .querySelectorAll('td');
/** Die Zelle mit dem Ablauf eines Termins (Spalte `n`, 0 = erster Termin). */
const ablaufZelle = (n: number) =>
  screen
    .getByRole('button', { name: /^Ablauf$/ })
    .closest('tr')!
    .nextElementSibling!.querySelectorAll('td')[n];

/** Den ersten Punkt in einer Zelle antippen – der Stift an der Zeile ist weg (B8), die Zeile selbst öffnet das Fenster. */
const ersterPunkt = (zelle: Element) =>
  fireEvent.click(zelle.querySelector<HTMLElement>('[data-tour="edit-item"]')!);

beforeEach(() => {
  _vergissCsrf();
  _bremseLoesen();
  localStorage.clear();
});
afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

describe('Matrix – Ablauf (E6-6a)', () => {
  it('oben über den Dienstgruppen, aufgeklappt, je Termin „N Punkte“ bzw. „kein Ablauf“', async () => {
    ct();
    zeige();
    await waitFor(() =>
      expect([...gruppenZeile()].map((td) => td.textContent)).toEqual([
        '3 Punkte',
        '1 Punkt',
        'kein Ablauf',
        'kein Ablauf',
      ]),
    );
    // Oben im Rumpf „Infos & Dateien“ (T1b, Alwin 02.11.2026), direkt darunter der Ablauf – vor den Dienstgruppen.
    const zeilen = screen.getAllByRole('rowheader').map((r) => r.textContent);
    expect(zeilen[0]).toBe('Infos & Dateien');
    expect(zeilen.indexOf('Ablauf')).toBeGreaterThan(0);
    expect(zeilen.indexOf('Ablauf')).toBeLessThan(zeilen.findIndex((t) => t?.includes('Technik')));
    expect(screen.getByRole('button', { name: /^Ablauf$/ }).getAttribute('aria-expanded')).toBe(
      'true',
    );
  });

  it('schmale Form: Uhrzeit, Dauer, Titel samt Liedname – ohne Zuständige, Notiz und Lied-Karte', async () => {
    ct();
    zeige();
    const zelle = await waitFor(() => {
      const z = ablaufZelle(0);
      expect(within(z).getByText('Soundcheck')).toBeTruthy();
      return z;
    });
    expect(within(zelle).getByText('30 Min')).toBeTruthy();
    expect(within(zelle).getByText('Ankommen')).toBeTruthy();
    expect(within(zelle).getByText('Du großer Gott')).toBeTruthy();
    expect(within(zelle).queryByText(/Tom Test|Technik-Team/)).toBeNull();
    expect(within(zelle).queryByText('Mikros prüfen')).toBeNull();
    // Keine Lied-Karte (Tonart · Autor) und keine Kreise mit Kürzeln.
    expect(within(zelle).queryByText(/Carl Boberg/)).toBeNull();
    expect(within(zelle).queryByText('TT')).toBeNull();
  });

  it('ein Lied antippen öffnet die Lied-Ansicht (wie in der Termin-Ansicht)', async () => {
    ct();
    zeige();
    await waitFor(() => expect(within(ablaufZelle(0)).getByText('Du großer Gott')).toBeTruthy());
    fireEvent.click(within(ablaufZelle(0)).getByText('Du großer Gott'));
    const fenster = await screen.findByRole('dialog');
    expect(within(fenster).getByText('Du großer Gott')).toBeTruthy();
    expect(within(fenster).getByText(/Carl Boberg/)).toBeTruthy();
  });

  it('EIN „Ablauf bearbeiten“ öffnet alle Termine, die man bearbeiten darf; die übrigen tragen ein Schloss; „Fertig“ schließt', async () => {
    ct();
    zeige();
    await waitFor(() => expect(within(ablaufZelle(0)).getByText('Soundcheck')).toBeTruthy());
    // Nur ansehen: keine Griffe, kein „Ablauf anlegen“.
    expect(screen.queryAllByRole('button', { name: 'Verschieben' })).toHaveLength(0);
    expect(screen.queryByRole('button', { name: /Ablauf anlegen/ })).toBeNull();

    mehrEintrag('Ablauf bearbeiten');
    // Termin 10 (Kalender 2): Griffe, und das grüne Plus steht oben neben „3 Punkte“ – nicht mehr als „+ Punkt“ unter
    // dem Ablauf (E6-6c).
    expect(within(ablaufZelle(0)).getAllByRole('button', { name: 'Verschieben' })).toHaveLength(3);
    expect(within(ablaufZelle(0)).queryByRole('button', { name: /Punkt/ })).toBeNull();
    expect(
      within(gruppenZeile()[0]).getByRole('button', {
        name: 'Eintrag hinzufügen – Gottesdienst, So, 18.10.',
      }),
    ).toBeTruthy();
    // Wo man nur ansieht oder kein Ablauf ist, gibt es kein Plus.
    for (const n of [1, 2, 3]) {
      expect(
        within(gruppenZeile()[n]).queryByRole('button', { name: /Eintrag hinzufügen/ }),
      ).toBeNull();
    }
    // Termin 11 (Kalender 5) und 12 (abgesagt): nur ansehen, mit Schloss in der Gruppenzeile.
    expect(within(ablaufZelle(1)).queryAllByRole('button', { name: 'Verschieben' })).toHaveLength(
      0,
    );
    expect(within(gruppenZeile()[1]).getByLabelText('Nur ansehen')).toBeTruthy();
    expect(within(gruppenZeile()[2]).getByLabelText('Nur ansehen')).toBeTruthy();
    expect(within(ablaufZelle(2)).queryByRole('button', { name: /Ablauf anlegen/ })).toBeNull();
    // Termin 13 (ohne Ablauf, mit Recht): „Ablauf anlegen“ erst jetzt.
    const leer = within(ablaufZelle(3)).getByRole('button', { name: /Ablauf anlegen/ });
    // Das leise gestrichelte Feld (R10, B8) wie in der Musik-App – nicht ein eigener Knopf daneben.
    expect(leer.className).toBe(leisesFeldKlasse());
    expect(within(gruppenZeile()[0]).queryByLabelText(/ansehen/)).toBeNull();

    fireEvent.click(screen.getByRole('button', { name: 'Fertig' }));
    expect(screen.queryAllByRole('button', { name: 'Verschieben' })).toHaveLength(0);
  });

  it('„Ablauf bearbeiten“ liegt im „⋯“-Menü (R6, B3), nicht in der Tabelle; im Bearbeiten steht „Fertig“ als blauer Knopf in der Zeile', async () => {
    ct();
    zeige();
    await waitFor(() => expect(within(ablaufZelle(0)).getByText('Soundcheck')).toBeTruthy());
    // Kein eigener Knopf mehr in der Zeile – und „Fertig“ gibt es erst im Bearbeiten.
    expect(screen.queryByRole('button', { name: /Ablauf bearbeiten/ })).toBeNull();
    expect(screen.queryByRole('button', { name: 'Fertig' })).toBeNull();
    const eintrag = mehrEintragOder('Ablauf bearbeiten')!;
    expect(eintrag.closest('table')).toBeNull();
    mehrEintrag('Ablauf bearbeiten');
    // Das Menü ist zu, die Aktion lief (nicht vom Schließen zurückgesetzt): es wird bearbeitet.
    expect(screen.queryByRole('menu', { name: 'Mehr' })).toBeNull();
    expect(screen.getByRole('button', { name: 'Fertig' }).textContent).toBe('Fertig');
    expect(within(ablaufZelle(0)).getAllByRole('button', { name: 'Verschieben' })).toHaveLength(3);
    // Im Bearbeiten ist „Ablauf bearbeiten“ nicht noch einmal im Menü.
    expect(mehrEintragOder('Ablauf bearbeiten')).toBeNull();
  });

  it('„Vorlagen“ (E10-V3a) liegt im „⋯“-Menü und öffnet die Seite; ohne Anschluss kein Eintrag', async () => {
    ct();
    const onVorlagen = vi.fn();
    zeige({ onVorlagen });
    await waitFor(() => expect(within(ablaufZelle(0)).getByText('Soundcheck')).toBeTruthy());
    expect(screen.queryByRole('button', { name: /Ablaufvorlagen/ })).toBeNull();
    mehrEintrag('Vorlagen');
    expect(onVorlagen).toHaveBeenCalledTimes(1);
    expect(screen.queryByRole('menu', { name: 'Mehr' })).toBeNull();
    cleanup();
    zeige();
    expect(mehrEintragOder('Vorlagen')).toBeNull();
  });

  it('das Plus neben „N Punkte“ klappt das kleine Menü auf – kein Blatt von unten – und öffnet das Punkt-Fenster', async () => {
    ct();
    zeige();
    await waitFor(() => expect(within(ablaufZelle(0)).getByText('Soundcheck')).toBeTruthy());
    mehrEintrag('Ablauf bearbeiten');
    const plus = within(gruppenZeile()[0]).getByRole('button', {
      name: 'Eintrag hinzufügen – Gottesdienst, So, 18.10.',
    });
    fireEvent.click(plus);
    // Das Menü steht beim Plus, in der Gruppenzeile.
    const menue = within(gruppenZeile()[0]).getByRole('menu', { name: 'Option wählen' });
    expect(screen.queryByRole('dialog', { name: 'Option wählen' })).toBeNull();
    fireEvent.click(within(menue).getByRole('menuitem', { name: 'Programmpunkt hinzufügen' }));
    expect(await screen.findByRole('dialog', { name: 'Neuer Eintrag' })).toBeTruthy();
  });

  it('abgeschlossener Ablauf: im Bearbeiten das Schloss statt des Plus', async () => {
    ct({ gesperrt10: true });
    zeige();
    await waitFor(() => expect(within(ablaufZelle(0)).getByText('Soundcheck')).toBeTruthy());
    mehrEintrag('Ablauf bearbeiten');
    expect(within(gruppenZeile()[0]).getByLabelText('Abgeschlossen – nur ansehen')).toBeTruthy();
    expect(
      within(gruppenZeile()[0]).queryByRole('button', { name: /Eintrag hinzufügen/ }),
    ).toBeNull();
  });

  it('ohne Recht an allen gezeigten Terminen: kein „Ablauf bearbeiten“', async () => {
    ct();
    zeige({ start: startFuer() });
    await waitFor(() => expect(gruppenZeile()[0].textContent).toBe('3 Punkte'));
    // Das Menü gibt es (Teilen, Hilfe) – nur „Ablauf bearbeiten“ steht nicht darin.
    expect(mehrEintragOder('Teilen')).not.toBeNull();
    expect(mehrEintragOder('Ablauf bearbeiten')).toBeNull();
  });

  it('bearbeiten: Punkt antippen → Punkt-Fenster, ein PUT, danach neu gelesen – auch im StrictMode', async () => {
    const c = ct();
    zeige();
    await waitFor(() => expect(within(ablaufZelle(0)).getByText('Soundcheck')).toBeTruthy());
    mehrEintrag('Ablauf bearbeiten');
    ersterPunkt(ablaufZelle(0));
    fireEvent.change(screen.getByPlaceholderText('Titel'), { target: { value: 'Technik-Check' } });
    const vorher = c.gelesen.filter((id) => id === '10').length;
    fireEvent.click(screen.getByRole('button', { name: 'Speichern' }));
    await waitFor(() => expect(c.schreiben).toEqual(['PATCH /api/events/10/agenda/items/1']));
    // Neu gelesen und übernommen – auch nach „Fertig“ steht der neue Titel in der schmalen Ansicht.
    await waitFor(() =>
      expect(c.gelesen.filter((id) => id === '10').length).toBeGreaterThan(vorher),
    );
    fireEvent.click(screen.getByRole('button', { name: 'Fertig' }));
    expect(await within(ablaufZelle(0)).findByText('Technik-Check')).toBeTruthy();
  });

  it('zweimal schnell gespeichert: ein langsames älteres Neu-Lesen überschreibt das neuere nicht', async () => {
    const c = ct({ erstesNeuLesenHalten: true });
    zeige();
    await waitFor(() => expect(within(ablaufZelle(0)).getByText('Soundcheck')).toBeTruthy());
    mehrEintrag('Ablauf bearbeiten');
    const speichere = async (titel: string, nr: number) => {
      ersterPunkt(ablaufZelle(0));
      fireEvent.change(screen.getByPlaceholderText('Titel'), { target: { value: titel } });
      fireEvent.click(screen.getByRole('button', { name: 'Speichern' }));
      await waitFor(() => expect(c.schreiben).toHaveLength(nr));
      await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
    };
    await speichere('Eins', 1); // das Neu-Lesen danach hängt – mit dem Stand „Eins“
    const zehn = () => c.gelesen.filter((id) => id === '10').length;
    const vorher = zehn();
    await speichere('Zwei', 2); // dieses kommt sofort – mit „Zwei“
    // Erst wenn das neuere Lesen angekommen und übernommen ist, kommt die alte Antwort.
    await waitFor(() => expect(zehn()).toBeGreaterThan(vorher));
    await act(() => new Promise((r) => setTimeout(r, 30)));
    c.weiter(); // jetzt erst die alte Antwort
    fireEvent.click(screen.getByRole('button', { name: 'Fertig' }));
    expect(await within(ablaufZelle(0)).findByText('Zwei')).toBeTruthy();
    await new Promise((r) => setTimeout(r, 50));
    expect(within(ablaufZelle(0)).queryByText('Eins')).toBeNull();
  });

  it('zugeklappt merkt sich das Gerät; der Stift klappt wieder auf', async () => {
    ct();
    zeige();
    await waitFor(() => expect(gruppenZeile()[0].textContent).toBe('3 Punkte'));
    fireEvent.click(screen.getByRole('button', { name: /^Ablauf$/ }));
    expect(screen.getByRole('button', { name: /^Ablauf$/ }).getAttribute('aria-expanded')).toBe(
      'false',
    );
    expect(screen.queryByText('Soundcheck')).toBeNull();
    expect(leseAnsicht().ablaufZu).toBe(true);

    // Neu geöffnet: weiter zu – die Anzahl steht trotzdem da.
    cleanup();
    zeige();
    expect(screen.getByRole('button', { name: /^Ablauf$/ }).getAttribute('aria-expanded')).toBe(
      'false',
    );
    await waitFor(() => expect(gruppenZeile()[0].textContent).toBe('3 Punkte'));
    mehrEintrag('Ablauf bearbeiten');
    expect(screen.getByRole('button', { name: /^Ablauf$/ }).getAttribute('aria-expanded')).toBe(
      'true',
    );
    expect(leseAnsicht().ablaufZu).toBe(false);
  });

  it('ließ sich ein Ablauf nicht laden: „nicht geladen“ – „Erneut versuchen“ lädt ihn nochmal', async () => {
    let einmal = true;
    const c = ct({
      ablauf11: () => {
        if (!einmal) return json(200, { data: { items: [{ id: 90, title: 'Gebet' }] } });
        einmal = false;
        return json(502, {});
      },
    });
    zeige();
    await waitFor(() => expect(gruppenZeile()[1].textContent).toBe('nicht geladen'));
    expect(within(ablaufZelle(1)).getByText(/Ablauf nicht geladen/)).toBeTruthy();
    fireEvent.click(within(ablaufZelle(1)).getByRole('button', { name: 'Erneut versuchen' }));
    expect(await within(ablaufZelle(1)).findByText('Gebet')).toBeTruthy();
    expect(gruppenZeile()[1].textContent).toBe('1 Punkt');
    expect(c.gelesen.filter((id) => id === '11')).toHaveLength(2);
  });
});

describe('Matrix am Handy – Ablauf (E6-6a)', () => {
  it('der gewählte Termin wie in der Termin-Ansicht: mit Zuständigen und Notiz; geladen nur dieser', async () => {
    const c = ct();
    zeige({ handy: true });
    expect(await screen.findByText(/Tom Test/)).toBeTruthy();
    expect(screen.getByText('TT')).toBeTruthy();
    expect(screen.getByText('Mikros prüfen')).toBeTruthy();
    expect(screen.getByText('3 Punkte')).toBeTruthy();
    expect([...new Set(c.gelesen)]).toEqual(['10']);
  });

  it('am Handy ist „Bearbeiten“ der KopfKnopf wie in der Musik-App statt des frei stehenden Stifts; im Bearbeiten „Fertig“ (Abnahme 20.11.2026)', async () => {
    ct();
    zeige({ handy: true });
    await screen.findByText(/Tom Test/);
    const knopf = screen.getByRole('button', { name: 'Ablauf bearbeiten – Gottesdienst' });
    expect(knopf.textContent).toContain('Bearbeiten');
    fireEvent.click(knopf);
    const fertig = screen.getByRole('button', { name: 'Fertig – Gottesdienst' });
    expect(fertig.textContent).toContain('Fertig');
    fireEvent.click(fertig);
    expect(screen.getByRole('button', { name: 'Ablauf bearbeiten – Gottesdienst' })).toBeTruthy();
  });

  it('Bearbeiten wie in der Termin-Ansicht – aber ohne „Neu aufsetzen …“', async () => {
    ct();
    // Mit dem Vorlagen-Recht für den Kalender: Der Link fehlt trotzdem – es liegt nicht am Recht, sondern an der Matrix.
    zeige({
      handy: true,
      start: startFuer({
        rechte: { ...startFuer().rechte, ablaufKalender: [2], vorlagenKalender: null },
      }),
    });
    await screen.findByText(/Tom Test/);
    fireEvent.click(screen.getByRole('button', { name: 'Ablauf bearbeiten – Gottesdienst' }));
    expect(screen.getAllByRole('button', { name: 'Verschieben' })).toHaveLength(3);
    expect(screen.queryByRole('button', { name: /Neu aufsetzen/ })).toBeNull();
    // „Als Vorlage …“ (E10-V5) gehört wie „Neu aufsetzen …“ nur in die Termin-Ansicht.
    expect(screen.queryByRole('button', { name: /Als Vorlage/ })).toBeNull();
  });
});

/**
 * **Predigtserie im Spaltenkopf** (Alwin, 27.11.2026, Entwurf `predigtserie-matrix-3.html` C): kursiv mit Buch unter dem
 * Termin-Namen, nur wenn gesetzt; im „Ablauf bearbeiten“ antippbar (mit Recht, nicht abgeschlossen) – derselbe Schreibweg
 * wie in der Termin-Ansicht, nur `{ series }`.
 */
describe('Matrix – Predigtserie im Spaltenkopf', () => {
  /** Der Spaltenkopf eines Termins (Spalte `n`, 0 = erster Termin). */
  const kopf = (n: number) => screen.getAllByRole('columnheader')[n + 1];

  it('steht im Kopf, wo eine gesetzt ist – mit ganzem Titel beim Darüberfahren; ohne Serie nichts', async () => {
    ct({ serie10: 'Der Römerbrief – Gerecht aus Glauben allein', serie11: 'Die Psalmen' });
    zeige();
    await waitFor(() =>
      expect(within(kopf(0)).getByText('Der Römerbrief – Gerecht aus Glauben allein')).toBeTruthy(),
    );
    expect(
      within(kopf(0)).getByTitle('Predigtserie: Der Römerbrief – Gerecht aus Glauben allein'),
    ).toBeTruthy();
    expect(within(kopf(1)).getByText('Die Psalmen')).toBeTruthy();
    // Termin 13 hat keinen Ablauf, 12 keinen mit Serie: kein Eintrag.
    expect(within(kopf(3)).queryByTitle(/Predigtserie/)).toBeNull();
    // In der Ansicht ist nichts antippbar.
    expect(screen.queryByRole('button', { name: /Predigtserie/ })).toBeNull();
  });

  it('im „Ablauf bearbeiten“: antippen, ändern, speichern → nur { series }, danach steht die neue Serie im Kopf', async () => {
    const c = ct({ serie10: 'Die Psalmen', serie11: 'Jona' });
    zeige();
    await waitFor(() => expect(within(kopf(0)).getByText('Die Psalmen')).toBeTruthy());
    mehrEintrag('Ablauf bearbeiten');
    // Termin 11 (nur ansehen): die Serie steht da, ist aber kein Knopf.
    expect(within(kopf(1)).getByText('Jona')).toBeTruthy();
    expect(within(kopf(1)).queryByRole('button', { name: /Predigtserie/ })).toBeNull();
    // Termin 13 hat keinen Ablauf – also auch keine Serie zum Setzen.
    expect(within(kopf(3)).queryByRole('button', { name: /Predigtserie/ })).toBeNull();

    fireEvent.click(within(kopf(0)).getByRole('button', { name: /Predigtserie: Die Psalmen/ }));
    const fenster = await screen.findByRole('dialog', { name: 'Predigtserie' });
    fireEvent.change(within(fenster).getByRole('textbox'), { target: { value: 'Römerbrief' } });
    fireEvent.click(within(fenster).getByRole('button', { name: 'Speichern' }));
    await waitFor(() => expect(c.ablaufRuempfe).toEqual([{ series: 'Römerbrief' }]));
    expect(c.schreiben).toEqual(['PUT /api/events/10/agenda']);
    expect(await within(kopf(0)).findByText('Römerbrief')).toBeTruthy();
    expect(screen.queryByRole('dialog', { name: 'Predigtserie' })).toBeNull();
  });

  it('im Bearbeiten ohne Serie: leises „Predigtserie …“ zum Setzen; abgeschlossen: nichts zum Antippen', async () => {
    ct();
    zeige();
    await waitFor(() => expect(within(ablaufZelle(0)).getByText('Soundcheck')).toBeTruthy());
    expect(within(kopf(0)).queryByText('Predigtserie …')).toBeNull();
    mehrEintrag('Ablauf bearbeiten');
    expect(within(kopf(0)).getByRole('button', { name: /Predigtserie setzen/ })).toBeTruthy();
    cleanup();
    vi.restoreAllMocks();

    ct({ gesperrt10: true, serie10: 'Die Psalmen' });
    zeige();
    await waitFor(() => expect(within(kopf(0)).getByText('Die Psalmen')).toBeTruthy());
    mehrEintrag('Ablauf bearbeiten');
    expect(within(kopf(0)).queryByRole('button', { name: /Predigtserie/ })).toBeNull();
  });
});
