// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { einstellungenAlsText } from '@shared/anmeldung/formular';
import { neueEinstellungen } from '@shared/anmeldung/vorlagen';
import { App } from './App';
import { vergissInstanzen } from './laden';
import { absagen } from './senden';

/**
 * „Deine Anmeldung“ (A6-4) gegen ein nachgestelltes ChurchTools – `signoutdata` und `signout` so, wie am 16.10.2026
 * an der Test-Instanz gemessen (ohne Login, Schlüssel aus der Mail). Jeder Fehlerfall einzeln.
 */
function einstellungen() {
  const e = neueEinstellungen('einfach');
  e.preis.grundpreis.betragCent = 1500;
  e.bezahlung = { ...e.bezahlung, iban: 'DE89370400440532013000', kontoinhaber: 'Gemeinde e.V.' };
  e.kontakt = 'kinder@gemeinde.test';
  return e;
}
const GRUPPE = {
  id: 66,
  name: 'Kinderbibeltag',
  information: { note: einstellungenAlsText(einstellungen()), imageUrl: null },
  maxMemberCount: null,
  currentMemberCount: 2,
  allowWaitinglist: false,
  canSignUp: true,
};
const person = (id: number, title: string) => ({ domainIdentifier: String(id), title });
const daten = (personen: { domainIdentifier: string; title: string }[]) => ({
  status: 200,
  body: {
    data: {
      requester: { title: 'Erna Muster', domainAttributes: { lastName: 'Muster' } },
      requesterEmail: 'erna@beispiel.test',
      group: { title: 'Kinderbibeltag' },
      selfSignOutPersons: personen,
      leaderSignOutPersons: [],
      groupHasAutoAccept: true,
    },
  },
});
const BEIDE = daten([person(84, 'Kalle Muster'), person(85, 'Kira Muster')]);
const NUR_KIRA = daten([person(85, 'Kira Muster')]);

type Antwort = { status: number; body?: unknown } | 'netz';
let antworten: Record<string, Antwort[]>;
let aufrufe: {
  methode: string;
  pfad: string;
  suche: string;
  body?: unknown;
  credentials?: string;
}[];

beforeEach(() => {
  aufrufe = [];
  vergissInstanzen();
  antworten = {
    // Die Liste der Gemeinde auf dem Webspace (#843) – ohne sie spricht das Formular kein ChurchTools an.
    'GET /instanzen.json': [{ status: 200, body: ['test.church.tools'] }],
    'GET /api/publicgroups/66': [{ status: 200, body: { data: GRUPPE } }],
    'GET /api/info': [{ status: 200, body: { siteName: 'Gemeinde Test' } }],
    'GET /api/publicgroups/66/signoutdata': [BEIDE],
    'POST /api/publicgroups/66/signout': [{ status: 204 }],
  };
  vi.spyOn(globalThis, 'fetch').mockImplementation((input, init) => {
    const url = new URL(String(input));
    const methode = (init?.method ?? 'GET').toUpperCase();
    aufrufe.push({
      methode,
      pfad: url.pathname,
      suche: url.search,
      body: typeof init?.body === 'string' ? JSON.parse(init.body) : undefined,
      credentials: init?.credentials,
    });
    const liste = antworten[`${methode} ${url.pathname}`] ?? [{ status: 404 }];
    const a = liste.length > 1 ? liste.shift()! : liste[0];
    if (a === 'netz') return Promise.reject(new TypeError('Failed to fetch'));
    return Promise.resolve(
      a.status === 204
        ? new Response(null, { status: 204 })
        : new Response(JSON.stringify(a.body ?? {}), {
            status: a.status,
            headers: { 'Content-Type': 'application/json' },
          }),
    );
  });
  window.location.hash = '#test.church.tools/66/abmelden/ltmB5wFTNw2N8Izw1bJ3';
});
afterEach(() => {
  vi.restoreAllMocks();
  window.location.hash = '';
});

const signouts = () => aufrufe.filter((a) => a.pfad.endsWith('/signout'));

async function kalleAbsagen() {
  render(<App />);
  const kalle = (await screen.findByText('Kalle Muster')).closest('div')!.parentElement!;
  fireEvent.click(within(kalle).getByRole('button', { name: 'Absagen' }));
  fireEvent.click(screen.getByRole('button', { name: 'Ja, absagen' }));
}

describe('Deine Anmeldung (A6-4)', () => {
  it('zeigt die Angemeldeten, die Bezahlung und den Kontakt – im Design der Veranstaltung, ohne Login', async () => {
    render(<App />);
    expect(await screen.findByRole('heading', { name: 'Kinderbibeltag' })).toBeTruthy();
    expect(screen.getByText('Kalle Muster')).toBeTruthy();
    expect(screen.getByText('Kira Muster')).toBeTruthy();
    expect(screen.getByText('erna@beispiel.test')).toBeTruthy();
    const bank = screen.getByRole('region', { name: 'Bezahlung' });
    expect(bank.textContent).toMatch(/DE89 3704 0044 0532 0130 00/);
    expect(bank.textContent).toMatch(/Gemeinde e\.V\./);
    // Zweimal: bei „Etwas ändern?“ und in der Fußzeile.
    const kontakte = screen.getAllByRole('link', { name: 'kinder@gemeinde.test' });
    expect(kontakte.map((a) => a.getAttribute('href'))).toEqual([
      'mailto:kinder@gemeinde.test',
      'mailto:kinder@gemeinde.test',
    ]);
    expect(
      screen
        .getByRole('link', { name: 'Noch jemanden anmelden (neue Anmeldung)' })
        .getAttribute('href'),
    ).toBe(`${window.location.origin}/#test.church.tools/66`);
    expect(screen.getByText(/neue, eigene Anmeldung ausfüllen – diese hier bleibt/)).toBeTruthy();
    expect(aufrufe.find((a) => a.pfad.endsWith('/signoutdata'))?.suche).toBe(
      '?token=ltmB5wFTNw2N8Izw1bJ3',
    );
    expect(aufrufe.every((a) => a.credentials === 'omit')).toBe(true);
    expect(signouts()).toHaveLength(0);
  });

  it('Bezahlung: Tage nach der Anmeldung, festes Datum – und nach dem Datum „gleich“ nur für die, die noch nicht überwiesen haben', async () => {
    const satz = async (bezahlung: Partial<ReturnType<typeof einstellungen>['bezahlung']>) => {
      const e = einstellungen();
      e.bezahlung = { ...e.bezahlung, ...bezahlung };
      const gruppe = {
        ...GRUPPE,
        information: { ...GRUPPE.information, note: einstellungenAlsText(e) },
      };
      antworten['GET /api/publicgroups/66'] = [{ status: 200, body: { data: gruppe } }];
      const { unmount } = render(<App />);
      const text = (await screen.findByRole('region', { name: 'Bezahlung' })).textContent;
      unmount();
      return text;
    };
    expect(await satz({ fristTage: 14 })).toContain('Anmeldung bis 14 Tage nach der Anmeldung.');
    expect(await satz({ fristTage: 0 })).toContain('aus deiner Anmeldung.');
    expect(await satz({ fristTage: 0, fristAm: '2999-05-01' })).toContain('bis zum 01.05.2999.');
    expect(await satz({ fristTage: 0, fristAm: '2020-05-01' })).toContain(
      'bis zum 01.05.2020. Hast du noch nicht überwiesen, dann bitte gleich.',
    );
  });

  it('Absagen mit Rückfrage → signout mit Schlüssel und Person, nachgelesen, dann „abgesagt“', async () => {
    antworten['GET /api/publicgroups/66/signoutdata'] = [BEIDE, NUR_KIRA];
    await kalleAbsagen();
    expect(await screen.findByText(/– abgesagt/)).toBeTruthy();
    expect(signouts().map((a) => a.body)).toEqual([
      { token: 'ltmB5wFTNw2N8Izw1bJ3', personIds: [84] },
    ]);
    // Nach dem Absagen nachgelesen – und Kira bleibt angemeldet.
    expect(aufrufe.filter((a) => a.pfad.endsWith('/signoutdata'))).toHaveLength(2);
    expect(screen.getAllByRole('button', { name: 'Absagen' })).toHaveLength(1);
  });

  it('„Nein, angemeldet bleiben“ → nichts geschickt', async () => {
    render(<App />);
    fireEvent.click((await screen.findAllByRole('button', { name: 'Absagen' }))[0]);
    fireEvent.click(screen.getByRole('button', { name: 'Nein, angemeldet bleiben' }));
    expect(screen.queryByRole('button', { name: 'Ja, absagen' })).toBeNull();
    expect(signouts()).toHaveLength(0);
  });

  it('204, aber die Person steht noch da → keine Erfolgsmeldung, sondern Fehler', async () => {
    await kalleAbsagen();
    expect((await screen.findByRole('alert')).textContent).toMatch(/nicht übernommen/);
    expect(screen.queryByText(/– abgesagt/)).toBeNull();
    expect(screen.getByRole('button', { name: 'Ja, absagen' })).toBeTruthy();
  });

  it('vorübergehend (503 beim Absagen) → Meldung, Rückfrage bleibt, zweiter Klick schickt erneut', async () => {
    antworten['POST /api/publicgroups/66/signout'] = [{ status: 503 }, { status: 204 }];
    antworten['GET /api/publicgroups/66/signoutdata'] = [BEIDE, NUR_KIRA];
    await kalleAbsagen();
    expect(await screen.findByRole('alert')).toBeTruthy();
    expect(screen.queryByText(/– abgesagt/)).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'Ja, absagen' }));
    expect(await screen.findByText(/– abgesagt/)).toBeTruthy();
    expect(signouts()).toHaveLength(2);
  });

  it('„Austreten“-Link mit fremder Instanz (#843) → „gibt es hier nicht“, kein Schlüssel geht an die fremde Seite', async () => {
    window.location.hash = '#fremde-seite.example/66/abmelden/ltmB5wFTNw2N8Izw1bJ3';
    render(<App />);
    expect(
      await screen.findByRole('heading', { name: 'Diese Anmeldung gibt es hier nicht' }),
    ).toBeTruthy();
    expect(aufrufe.filter((a) => a.pfad !== '/instanzen.json')).toEqual([]);
  });

  it('falscher oder verbrauchter Link (404) → „Dieser Link gilt nicht“, ohne „Nochmal“', async () => {
    antworten['GET /api/publicgroups/66/signoutdata'] = [{ status: 404 }];
    render(<App />);
    expect(await screen.findByRole('heading', { name: 'Dieser Link gilt nicht' })).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Noch einmal versuchen' })).toBeNull();
  });

  it('vorübergehend (503 beim Laden) → „Nochmal“ lädt neu', async () => {
    antworten['GET /api/publicgroups/66/signoutdata'] = [{ status: 503 }, BEIDE];
    render(<App />);
    fireEvent.click(await screen.findByRole('button', { name: 'Noch einmal versuchen' }));
    expect(await screen.findByText('Kalle Muster')).toBeTruthy();
  });

  it('Veranstaltung nicht mehr freigegeben (403) → trotzdem absagen, Name aus ChurchTools', async () => {
    antworten['GET /api/publicgroups/66'] = [{ status: 403 }];
    render(<App />);
    expect(await screen.findByRole('heading', { name: 'Kinderbibeltag' })).toBeTruthy();
    expect(screen.getAllByRole('button', { name: 'Absagen' })).toHaveLength(2);
    // Ohne Einstellungen keine Bankdaten und kein Kontakt.
    expect(screen.queryByRole('region', { name: 'Bezahlung' })).toBeNull();
    expect(screen.getByText(/Wende dich dafür an den Veranstalter/)).toBeTruthy();
  });

  it('niemand mehr angemeldet → Hinweis statt leerer Liste', async () => {
    antworten['GET /api/publicgroups/66/signoutdata'] = [daten([])];
    render(<App />);
    expect(await screen.findByText(/niemand mehr angemeldet/)).toBeTruthy();
  });
});

describe('Leitung bestätigt jede Anmeldung (H3)', () => {
  const angefragt = (d: typeof BEIDE) => ({
    ...d,
    body: { data: { ...d.body.data, groupHasAutoAccept: false } },
  });
  const seite = () => document.body.textContent ?? '';

  it('sagt nicht „angemeldet“, sondern woran man die Zusage erkennt – und bittet erst danach ums Überweisen', async () => {
    antworten['GET /api/publicgroups/66/signoutdata'] = [angefragt(BEIDE)];
    render(<App />);
    const teil = await screen.findByRole('region', { name: 'Anfrage oder Anmeldung' });
    expect(teil.textContent).toMatch(/Gesendet über erna@beispiel\.test/);
    expect(teil.textContent).toMatch(
      /Fest ist dein Platz, sobald du die Bestätigung per Mail hast/,
    );
    expect(seite()).not.toMatch(/✓ angemeldet|Angemeldet über/);
    const bank = screen.getByRole('region', { name: 'Bezahlung' }).textContent;
    expect(bank).toMatch(/^BezahlungBitte überweise erst, wenn die Bestätigung da ist/);
    expect(bank).toMatch(/DE89 3704/);
  });

  it('Zurückziehen mit Rückfrage – derselbe Weg wie Absagen, danach „zurückgezogen“', async () => {
    antworten['GET /api/publicgroups/66/signoutdata'] = [angefragt(BEIDE), angefragt(NUR_KIRA)];
    render(<App />);
    const kalle = (await screen.findByText('Kalle Muster')).closest('div')!.parentElement!;
    fireEvent.click(within(kalle).getByRole('button', { name: 'Zurückziehen' }));
    expect(screen.getByText('Für Kalle wirklich zurückziehen?')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Ja, zurückziehen' }));
    expect(await screen.findByText(/– zurückgezogen/)).toBeTruthy();
    expect(signouts().map((a) => a.body)).toEqual([
      { token: 'ltmB5wFTNw2N8Izw1bJ3', personIds: [84] },
    ]);
  });

  it('steht nur die Leitung da, fehlt der Satz zum festen Platz – sie wartet auf keine Bestätigung', async () => {
    const e = { ...einstellungen(), leitung: [85] };
    antworten['GET /api/publicgroups/66'] = [
      {
        status: 200,
        body: {
          data: { ...GRUPPE, information: { note: einstellungenAlsText(e), imageUrl: null } },
        },
      },
    ];
    antworten['GET /api/publicgroups/66/signoutdata'] = [angefragt(NUR_KIRA)];
    render(<App />);
    expect(await screen.findByText('Leitung – hier nicht absagen')).toBeTruthy();
    expect(seite()).not.toMatch(/Fest ist dein Platz/);
  });

  it('auch wenn die Veranstaltung selbst nicht mehr lesbar ist', async () => {
    antworten['GET /api/publicgroups/66/signoutdata'] = [angefragt(BEIDE)];
    antworten['GET /api/publicgroups/66'] = [{ status: 403 }];
    render(<App />);
    expect(await screen.findByRole('region', { name: 'Anfrage oder Anmeldung' })).toBeTruthy();
  });
});

describe('Die Leitung sagt hier nicht ab (R2-1)', () => {
  /** ChurchTools zählt Leiter als „in der Gruppe“ – die Veranstaltung nennt sie in ihren Einstellungen. */
  const mitLeitung = (leitung: number[]) => {
    const g = { ...GRUPPE, information: { ...GRUPPE.information } };
    g.information.note = einstellungenAlsText({ ...einstellungen(), leitung });
    return { status: 200, body: { data: g } };
  };

  it('ein Leiter bekommt keinen Knopf „Absagen“, sondern den Hinweis – die anderen schon', async () => {
    antworten['GET /api/publicgroups/66'] = [mitLeitung([84])];
    render(<App />);
    const kalle = (await screen.findByText('Kalle Muster')).closest('div')!.parentElement!;
    expect(within(kalle).queryByRole('button', { name: 'Absagen' })).toBeNull();
    expect(within(kalle).getByText('Leitung – hier nicht absagen')).toBeTruthy();
    const kira = screen.getByText('Kira Muster').closest('div')!.parentElement!;
    expect(within(kira).getByRole('button', { name: 'Absagen' })).toBeTruthy();
    expect(within(kira).queryByText(/Leitung/)).toBeNull();
    expect(signouts()).toHaveLength(0);
  });

  it('ohne Angabe in der Veranstaltung (alte Veranstaltung) gilt alles wie bisher: jeder mit „Absagen“', async () => {
    render(<App />);
    await screen.findByText('Kalle Muster');
    expect(screen.getAllByRole('button', { name: 'Absagen' })).toHaveLength(2);
    expect(screen.queryByText(/Leitung – hier nicht absagen/)).toBeNull();
  });

  it('zweite Sicherung: `absagen` schickt für eine Person aus der Leitung nichts an ChurchTools', async () => {
    const ort = { instanz: 'test.church.tools', gruppeId: 66, token: 'ltmB5wFTNw2N8Izw1bJ3' };
    await expect(absagen(ort, 84, { leitung: [84, 90] })).rejects.toThrow(
      /Leitung sagt hier nicht ab/,
    );
    expect(signouts()).toHaveLength(0);
    // Gegenprobe: eine andere Person geht durch (204 + nachgelesen; Kalle steht danach nicht mehr da).
    antworten['GET /api/publicgroups/66/signoutdata'] = [NUR_KIRA];
    await absagen(ort, 84, { leitung: [90] });
    expect(signouts().map((a) => a.body)).toEqual([{ token: ort.token, personIds: [84] }]);
  });
});

describe('Ein gewöhnlicher Formular-Link bleibt das Formular', () => {
  it('Fuß des Formulars nennt den Kontakt – nicht „Antwort auf die Bestätigungsmail“ (die kommt von noreply)', async () => {
    window.location.hash = '#test.church.tools/66';
    render(<App />);
    await screen.findByRole('button', { name: 'Verbindlich anmelden' });
    const fuss = document.querySelector('footer')!;
    expect(fuss.textContent).not.toMatch(/Bestätigungsmail/);
    expect(
      within(fuss).getByRole('link', { name: 'kinder@gemeinde.test' }).getAttribute('href'),
    ).toBe('mailto:kinder@gemeinde.test');
  });

  it('#instanz/gruppe ohne „abmelden“ → Anmeldeformular, kein signoutdata', async () => {
    window.location.hash = '#test.church.tools/66';
    render(<App />);
    expect(await screen.findByRole('button', { name: 'Verbindlich anmelden' })).toBeTruthy();
    await waitFor(() => expect(aufrufe.some((a) => a.pfad.endsWith('/signoutdata'))).toBe(false));
  });
});
