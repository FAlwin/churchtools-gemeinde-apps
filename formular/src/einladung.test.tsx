// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { einstellungenAlsText, type OeffentlicheEinstellungen } from '@shared/anmeldung/formular';
import { neueEinstellungen } from '@shared/anmeldung/vorlagen';
import { EINLADUNG_HAKEN, EINLADUNG_TEXT } from '@shared/anmeldung/einladung';
import { kontaktVon } from '@shared/anmeldung/senden';
import { AnmeldeFormular } from '@ui/anmeldeformular/AnmeldeFormular';
import { App } from './App';
import { vergissInstanzen } from './laden';
import { abschicken } from './senden';

/**
 * **Paket L, L4: der Haken „Zugang zu ChurchTools“** im öffentlichen Formular – gegen ein nachgestelltes ChurchTools wie
 * in `senden.test.tsx`. Die Veranstaltung 66 kennt die Einladungsgruppe 77 (E115). Mit Haken folgt NACH der Anmeldung
 * eine zweite Anmeldung des Kontakts in 77; scheitert sie, bleibt die Anmeldung gültig.
 */
const EINLADUNG = 77;

function einstellungen(mitGruppe = true): OeffentlicheEinstellungen {
  const e = neueEinstellungen('einfach');
  e.ctFelder = { kontakt: 580, tel: 603, note: 606, allergy: 609, link: 612, nr: 615 };
  return mitGruppe ? { ...e, einladungGruppe: EINLADUNG } : e;
}
const gruppe = (mitGruppe: boolean) => ({
  id: 66,
  name: 'Gemeindeessen',
  information: { note: einstellungenAlsText(einstellungen(mitGruppe)), imageUrl: null },
  maxMemberCount: null,
  currentMemberCount: 0,
  allowWaitinglist: false,
  canSignUp: true,
});
const FORM = {
  form: [
    { id: 2, type: 'person', name: 'firstName' },
    { id: 3, type: 'person', name: 'lastName' },
    { id: 14, type: 'person', name: 'email' },
    { id: 580, type: 'custom', name: 'Angemeldet von' },
    { id: 603, type: 'custom', name: 'Telefon' },
    { id: 606, type: 'custom', name: 'Bemerkungen' },
    { id: 609, type: 'custom', name: 'Allergien' },
    { id: 612, type: 'custom', name: 'Link zur Anmeldung' },
    { id: 615, type: 'custom', name: 'Anmelde-Nr.' },
    { id: -2, type: 'privacy', name: 'privacy' },
  ],
};
/** Das Formular der Einladungsgruppe – andere Feldnummern als die Veranstaltung, keine Gruppenfelder. */
const FORM_EINLADUNG = {
  form: [
    { id: 102, type: 'person', name: 'firstName' },
    { id: 103, type: 'person', name: 'lastName' },
    { id: 114, type: 'person', name: 'email' },
    { id: -2, type: 'privacy', name: 'privacy' },
  ],
};

type Antwort = { status: number; body?: unknown } | 'netz';
let antworten: Record<string, Antwort[]>;
let aufrufe: { methode: string; pfad: string; body?: unknown }[];

function ct(mitGruppe = true) {
  antworten = {
    'GET /instanzen.json': [{ status: 200, body: ['test.church.tools'] }],
    'GET /api/publicgroups/66': [{ status: 200, body: { data: gruppe(mitGruppe) } }],
    'GET /api/info': [{ status: 200, body: { siteName: 'Gemeinde Test' } }],
    'GET /api/config': [{ status: 200, body: { timezone: 'Europe/Berlin' } }],
    'POST /api/publicgroups/66/token': [{ status: 200, body: { data: { token: 'T1' } } }],
    'GET /api/publicgroups/66/form': [{ status: 200, body: { data: { token: 'T1', ...FORM } } }],
    'POST /api/publicgroups/66/signup': [{ status: 200, body: { verificationNotice: false } }],
    'POST /api/publicgroups/66/mailToLeaders': [{ status: 200, body: { data: 'ok' } }],
    'POST /api/publicgroups/77/token': [{ status: 200, body: { data: { token: 'E1' } } }],
    'GET /api/publicgroups/77/form': [
      { status: 200, body: { data: { token: 'E1', ...FORM_EINLADUNG } } },
    ],
    'POST /api/publicgroups/77/signup': [{ status: 200, body: { verificationNotice: false } }],
  };
}

beforeEach(() => {
  vi.useFakeTimers({ toFake: ['Date'] });
  vi.setSystemTime(new Date('2026-12-14T10:00:00Z'));
  aufrufe = [];
  vergissInstanzen();
  ct();
  vi.spyOn(globalThis, 'fetch').mockImplementation((input, init) => {
    const url = new URL(String(input));
    const methode = (init?.method ?? 'GET').toUpperCase();
    aufrufe.push({
      methode,
      pfad: url.pathname,
      body: typeof init?.body === 'string' ? JSON.parse(init.body) : undefined,
    });
    const liste = antworten[`${methode} ${url.pathname}`] ?? [{ status: 404 }];
    const a = liste.length > 1 ? liste.shift()! : liste[0];
    if (a === 'netz') return Promise.reject(new TypeError('Failed to fetch'));
    return Promise.resolve(
      new Response(JSON.stringify(a.body ?? {}), {
        status: a.status,
        headers: { 'Content-Type': 'application/json' },
      }),
    );
  });
  window.location.hash = '#test.church.tools/66';
});
afterEach(() => {
  cleanup();
  vi.useRealTimers();
  window.location.hash = '';
  window.history.replaceState(null, '', '/');
});

const haken = () => screen.queryByRole('checkbox', { name: EINLADUNG_HAKEN });
const anEinladung = () =>
  aufrufe.filter((a) => a.pfad.startsWith(`/api/publicgroups/${EINLADUNG}`));
const anmeldungen66 = () => aufrufe.filter((a) => a.pfad === '/api/publicgroups/66/signup');

async function ausfuellen() {
  render(<App />);
  await screen.findByRole('heading', { name: 'Gemeindeessen' });
  const feld = (id: string) => document.getElementById(id) as HTMLInputElement;
  fireEvent.change(feld('af-anmeldung.name-vor'), { target: { value: 'Maria' } });
  fireEvent.change(feld('af-anmeldung.name-nach'), { target: { value: 'Beispiel' } });
  fireEvent.change(feld('af-anmeldung.mail'), { target: { value: 'maria@beispiel.test' } });
  fireEvent.click(screen.getByRole('checkbox', { name: /einverstanden/ }));
}
function abschicken_() {
  vi.setSystemTime(new Date('2026-12-14T10:00:30Z'));
  fireEvent.click(screen.getByRole('button', { name: 'Verbindlich anmelden' }));
}

describe('Haken „Zugang zu ChurchTools“ (L4, E102)', () => {
  it('erscheint nur, wenn die Veranstaltung eine Einladungsgruppe kennt – nicht vorausgewählt', async () => {
    await ausfuellen();
    const h = haken() as HTMLInputElement;
    expect(h).toBeTruthy();
    expect(h.checked).toBe(false);
    cleanup();
    ct(false);
    await ausfuellen();
    expect(haken()).toBeNull();
  });

  it('ohne Haken: keine zweite Anmeldung, kein Satz zur Einladung', async () => {
    await ausfuellen();
    abschicken_();
    expect(await screen.findByText('Danke für die Anmeldung!')).toBeTruthy();
    expect(anmeldungen66()).toHaveLength(1);
    expect(anEinladung()).toEqual([]);
    for (const t of Object.values(EINLADUNG_TEXT)) expect(screen.queryByText(t)).toBeNull();
  });

  it('mit Haken: NACH der Anmeldung eine zweite des Kontakts in die Einladungsgruppe – nur Name, Mail, Datenschutz', async () => {
    await ausfuellen();
    fireEvent.click(haken()!);
    abschicken_();
    expect(await screen.findByText(EINLADUNG_TEXT.eingeladen)).toBeTruthy();
    expect(screen.getByText('Danke für die Anmeldung!')).toBeTruthy();
    const reihe = aufrufe.map((a) => `${a.methode} ${a.pfad}`);
    expect(reihe.indexOf('POST /api/publicgroups/77/signup')).toBeGreaterThan(
      reihe.indexOf('POST /api/publicgroups/66/signup'),
    );
    expect(anEinladung().map((a) => `${a.methode} ${a.pfad}`)).toEqual([
      'POST /api/publicgroups/77/token',
      'GET /api/publicgroups/77/form',
      'POST /api/publicgroups/77/signup',
    ]);
    const body = anEinladung()[2].body as { token: string; forms: { form: unknown[] }[] };
    expect(body.token).toBe('E1');
    expect(body.forms).toEqual([
      {
        form: [
          { id: '102', type: 'person', value: 'Maria' },
          { id: '103', type: 'person', value: 'Beispiel' },
          { id: '114', type: 'person', value: 'maria@beispiel.test' },
          { id: '-2', type: 'privacy', value: 'true' },
        ],
      },
    ]);
    // E120: Die Anmelde-Nr. steht bei der Veranstaltung, nicht in der Einladungsgruppe.
    const haupt = anmeldungen66()[0].body as { forms: { form: { id: string }[] }[] };
    expect(haupt.forms[0].form.some((f) => f.id === '615')).toBe(true);
  });

  it('eine schon bekannte Person bestätigt erst per Mail (verificationNotice)', async () => {
    antworten['POST /api/publicgroups/77/signup'] = [
      { status: 200, body: { verificationNotice: true, verificationEmail: 'maria@beispiel.test' } },
    ];
    await ausfuellen();
    fireEvent.click(haken()!);
    abschicken_();
    expect(await screen.findByText(EINLADUNG_TEXT.bestaetigen)).toBeTruthy();
    expect(screen.getByText('Danke für die Anmeldung!')).toBeTruthy();
  });

  it.each([
    ['ChurchTools antwortet nicht (503)', { status: 503 }],
    ['Fehler von ChurchTools (500)', { status: 500 }],
    ['kein Netz', 'netz' as const],
  ])(
    'scheitert die zweite Anmeldung (%s), bleibt die Anmeldung gültig – ein Satz, kein Fehler am Formular',
    async (_, fehler) => {
      antworten['POST /api/publicgroups/77/signup'] = [fehler];
      await ausfuellen();
      fireEvent.click(haken()!);
      abschicken_();
      expect(await screen.findByText(EINLADUNG_TEXT.gescheitert)).toBeTruthy();
      expect(screen.getByText('Danke für die Anmeldung!')).toBeTruthy();
      expect(screen.queryByRole('button', { name: 'Verbindlich anmelden' })).toBeNull();
      expect(screen.queryByRole('alert')).toBeNull();
      expect(anmeldungen66()).toHaveLength(1);
    },
  );

  it('scheitert schon die Anmeldung selbst, wird niemand eingeladen – die Eingaben bleiben', async () => {
    antworten['POST /api/publicgroups/66/signup'] = [{ status: 503 }];
    await ausfuellen();
    fireEvent.click(haken()!);
    abschicken_();
    expect(await screen.findByRole('alert')).toBeTruthy();
    expect(anEinladung()).toEqual([]);
    expect((haken() as HTMLInputElement).checked).toBe(true);
  });
});

describe('abschicken: eingeladen wird einmal (L4)', () => {
  const ORT = { instanz: 'test.church.tools', gruppeId: 66 };
  const ANTWORTEN = {
    anmeldung: {
      name: { vor: 'Maria', nach: 'Beispiel' },
      mail: 'maria@beispiel.test',
      priv: true,
    },
    personen: [{ pname: { vor: 'Maria', nach: 'Beispiel' } }],
  };
  const WAHL = { option: 0, extras: [] };

  it('„Noch einmal“ (`nur`) lädt nicht noch einmal ein; ohne `nur` mit dem Kontakt der Anmeldung', async () => {
    const e = einstellungen();
    await abschicken(ORT, e, ANTWORTEN, WAHL, '2026-12-14', 'https://a.test/', {
      nur: [0],
      nr: 'N1',
      einladung: EINLADUNG,
    });
    expect(anEinladung()).toEqual([]);
    const r = await abschicken(ORT, e, ANTWORTEN, WAHL, '2026-12-14', 'https://a.test/', {
      nr: 'N1',
      einladung: EINLADUNG,
    });
    expect(r.einladung).toBe('eingeladen');
    const body = anEinladung().at(-1)!.body as { forms: { form: { value: string }[] }[] };
    const k = kontaktVon(e, ANTWORTEN);
    expect(body.forms[0].form.slice(0, 3).map((f) => f.value)).toEqual([k.vor, k.nach, k.mail]);
  });

  it('Kinder anmelden: eingeladen wird der Elternteil (Kontakt), nicht das Kind', async () => {
    // `wer: 'kinder'` auf dem einfachen Formular – die Kinder-Vorlage fragt Felder, die dieses ChurchTools nicht hat.
    const e = { ...einstellungen(), wer: 'kinder' as const };
    const kinder = {
      anmeldung: {
        name: { vor: 'Eva', nach: 'Elternteil' },
        mail: 'eva@beispiel.test',
        priv: true,
      },
      personen: [{ pname: { vor: 'Kim', nach: 'Kind' } }],
    };
    const r = await abschicken(ORT, e, kinder, WAHL, '2026-12-14', 'https://a.test/', {
      nr: 'N2',
      einladung: EINLADUNG,
    });
    expect(r.einladung).toBe('eingeladen');
    const werte = (
      anEinladung().at(-1)!.body as { forms: { form: { value: string }[] }[] }
    ).forms[0].form.map((f) => f.value);
    expect(werte.slice(0, 3)).toEqual(['Eva', 'Elternteil', 'eva@beispiel.test']);
    expect(werte).not.toContain('Kim');
    // Die Hauptanmeldung meldet das Kind an.
    const haupt = JSON.stringify(anmeldungen66()[0].body);
    expect(haupt).toContain('Kim');
  });

  it('ohne Einladungsgruppe: kein Feld `einladung` im Ergebnis', async () => {
    const r = await abschicken(
      ORT,
      einstellungen(),
      ANTWORTEN,
      WAHL,
      '2026-12-14',
      'https://a.test/',
    );
    expect('einladung' in r).toBe(false);
    expect(anEinladung()).toEqual([]);
  });
});

describe('Login und Baukasten zeigen den Haken nie (L4)', () => {
  const ansicht = {
    basis: 'https://test.church.tools',
    name: 'Essen',
    gemeinde: 'Gemeinde Test',
    einstellungen: einstellungen(),
  };

  it('im Login (Seite „Anmelden“) kein Haken – auch wenn die Veranstaltung eine Einladungsgruppe kennt', () => {
    render(
      <AnmeldeFormular
        ansicht={ansicht}
        heute="2026-12-14"
        login={{
          personen: [{ vor: 'Anna', nach: 'Muster' }],
          kontakt: { vor: 'Anna', nach: 'Muster', mail: 'anna@beispiel.test' },
          weitereLink: null,
        }}
      />,
    );
    expect(haken()).toBeNull();
  });

  it('in der Vorschau ja (so sieht das Team, was Gäste sehen), im Baukasten nein', () => {
    render(<AnmeldeFormular ansicht={ansicht} heute="2026-12-14" vorschau />);
    expect(haken()).toBeTruthy();
    cleanup();
    render(
      <AnmeldeFormular
        ansicht={ansicht}
        heute="2026-12-14"
        vorschau
        baukasten={{ feld: (_f, _b, inhalt) => inhalt }}
      />,
    );
    expect(haken()).toBeNull();
  });
});
