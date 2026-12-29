// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { einstellungenAlsText } from '@shared/anmeldung/formular';
import { neueEinstellungen } from '@shared/anmeldung/vorlagen';
import { UNKLAR } from '@shared/anmeldung/sendeSchleife';
import { App } from './App';
import { vergissInstanzen } from './laden';
import { anfrage } from './senden';

/**
 * Echt anmelden (A6-2, #548) gegen ein nachgestelltes ChurchTools – Token, Formular-Aufbau, Anmeldung, so wie am
 * 14.10.2026 an der Test-Instanz gemessen. Jeder Fehlerfall einzeln; die Eingaben bleiben stehen.
 */
function einstellungen() {
  const e = neueEinstellungen('einfach');
  e.ctFelder = { kontakt: 580, tel: 603, note: 606, allergy: 609, link: 612, schluessel: 615 };
  return e;
}
const GRUPPE = {
  id: 66,
  name: 'Gemeindeessen',
  information: { note: einstellungenAlsText(einstellungen()), imageUrl: null },
  maxMemberCount: null,
  currentMemberCount: 0,
  allowWaitinglist: false,
  canSignUp: true,
};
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
    { id: 615, type: 'custom', name: 'Anmelde-Schlüssel' },
    { id: -2, type: 'privacy', name: 'privacy' },
  ],
  addChildForm: [{ id: 16, type: 'person', name: 'birthday' }],
};

type Antwort = { status: number; body?: unknown } | 'netz';
let antworten: Record<string, Antwort[]>;
let aufrufe: { methode: string; pfad: string; body?: unknown; credentials?: string }[];

beforeEach(() => {
  // Nur die Uhr gestellt (A6-3: Mindest-Ausfüllzeit), die Zeitgeber laufen echt – `findBy…` wartet weiter.
  vi.useFakeTimers({ toFake: ['Date'] });
  vi.setSystemTime(new Date('2026-10-16T10:00:00Z'));
  aufrufe = [];
  vergissInstanzen();
  antworten = {
    // Die Liste der Gemeinde auf dem Webspace (#843) – ohne sie spricht das Formular kein ChurchTools an.
    'GET /instanzen.json': [{ status: 200, body: ['test.church.tools'] }],
    'GET /api/publicgroups/66': [{ status: 200, body: { data: GRUPPE } }],
    'GET /api/info': [{ status: 200, body: { siteName: 'Gemeinde Test' } }],
    'GET /api/config': [{ status: 200, body: { timezone: 'Europe/Berlin' } }],
    'POST /api/publicgroups/66/token': [{ status: 200, body: { data: { token: 'T1' } } }],
    'GET /api/publicgroups/66/form': [{ status: 200, body: { data: { token: 'T1', ...FORM } } }],
    'POST /api/publicgroups/66/signup': [
      { status: 200, body: { verificationNotice: false, verificationEmail: null } },
    ],
    // F7c: „Leiter kontaktieren“ (gemessen M2: 200 „Mail(s) sent successfully“).
    'POST /api/publicgroups/66/mailToLeaders': [
      { status: 200, body: { data: 'Mail(s) sent successfully' } },
    ],
  };
  vi.spyOn(globalThis, 'fetch').mockImplementation((input, init) => {
    const url = new URL(String(input));
    const methode = (init?.method ?? 'GET').toUpperCase();
    aufrufe.push({
      methode,
      pfad: url.pathname,
      body: typeof init?.body === 'string' ? JSON.parse(init.body) : undefined,
      credentials: init?.credentials,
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
  vi.useRealTimers();
  window.location.hash = '';
  window.history.replaceState(null, '', '/');
});

/** Seit A2-3b (E86) ist Person 1, wer ausfüllt: Ihr Name kommt aus „Deine Angaben“ (`kontaktnameEinsetzen`). */
async function ausfuellenUndAbschicken() {
  render(<App />);
  await screen.findByRole('heading', { name: 'Gemeindeessen' });
  const feld = (id: string) => document.getElementById(id) as HTMLInputElement;
  fireEvent.change(feld('af-anmeldung.name-vor'), { target: { value: 'Maria' } });
  fireEvent.change(feld('af-anmeldung.name-nach'), { target: { value: 'Beispiel' } });
  fireEvent.change(feld('af-anmeldung.mail'), { target: { value: 'maria@beispiel.test' } });
  fireEvent.change(feld('af-anmeldung.tel'), { target: { value: '0151 111' } });
  fireEvent.click(screen.getByRole('checkbox', { name: /einverstanden/ }));
  // Ein Mensch braucht länger als die Mindest-Ausfüllzeit (A6-3).
  vi.setSystemTime(new Date('2026-10-16T10:00:30Z'));
  fireEvent.click(screen.getByRole('button', { name: 'Verbindlich anmelden' }));
}
const geschickt = () => aufrufe.filter((a) => a.pfad.endsWith('/signup'));

describe('Absenden nur an die Instanzen der Gemeinde (#843)', () => {
  it('eine Adresse außerhalb von instanzen.json bekommt keine Eingaben – nicht einmal eine Anfrage', async () => {
    await expect(
      anfrage('https://fremde-seite.example/api/publicgroups/66/signup', {
        method: 'POST',
        body: JSON.stringify({ geheim: 'IBAN' }),
      }),
    ).rejects.toThrow('Der Link gehört nicht zu dieser Anmeldeseite');
    expect(aufrufe.filter((a) => a.pfad !== '/instanzen.json')).toEqual([]);
  });
});

describe('Echt anmelden (A6-2)', () => {
  it('Token → Formular → Anmeldung, ohne Login; nur die Teilnehmenden, Kontakt bei der ersten Person', async () => {
    await ausfuellenUndAbschicken();
    expect(await screen.findByText('Danke für die Anmeldung!')).toBeTruthy();
    // Ohne den einen Abruf der Liste erlaubter Instanzen (#843, nur beim ersten Laden) und die drei Ladeaufrufe
    // (Gruppe, Name, Zeitzone #847).
    const anCt = aufrufe.filter((a) => a.pfad !== '/instanzen.json');
    expect(anCt.map((a) => `${a.methode} ${a.pfad}`).slice(3)).toEqual([
      // #602/A6-5a: zuerst frisch nachsehen, wer einen Platz bekommt (Betrag), für die erste Person gleich mitbenutzt.
      'GET /api/publicgroups/66',
      'POST /api/publicgroups/66/token',
      'GET /api/publicgroups/66/form',
      'POST /api/publicgroups/66/signup',
      // F7c: danach die Team-Mail – mit eigenem Schlüssel.
      'POST /api/publicgroups/66/token',
      'POST /api/publicgroups/66/mailToLeaders',
    ]);
    expect(aufrufe.every((a) => a.credentials === 'omit')).toBe(true);
    const body = geschickt()[0].body as {
      token: string;
      forms: { form: { id: string; value: string }[] }[];
      hasAcceptedPrivacyForSelf: boolean;
    };
    expect(body.token).toBe('T1');
    expect(body.hasAcceptedPrivacyForSelf).toBe(true);
    // A6-4: „Austreten“ in der Mail von ChurchTools führt auf „Deine Anmeldung“ – auf unserer Seite.
    expect((body as unknown as { signOutUrlTemplate: string }).signOutUrlTemplate).toBe(
      `${window.location.origin}/#test.church.tools/$groupId/abmelden/$token`,
    );
    expect(body.forms).toHaveLength(1);
    const w = (id: string) => body.forms[0].form.find((x) => x.id === id)?.value;
    expect([w('2'), w('3'), w('14'), w('580'), w('603')]).toEqual([
      'Maria',
      'Beispiel',
      'maria@beispiel.test',
      'Maria Beispiel',
      '0151 111',
    ]);
    // A9-1: der Schlüssel dieser Anmeldung für den Link zu „Deine Anmeldung“ – nur der Schlüssel, das Ziel des Links baut
    // die Bestätigungsmail (Sicherheit 15.12.2026).
    expect(w('615')).toBe('T1');
    // Das alte Feld „Link zur Anmeldung“ wird nicht mehr geschrieben.
    expect(w('612')).toBeUndefined();
    // Nach einer echten Anmeldung kein „Zurück“ (sonst zweite Anmeldung).
    expect(screen.queryByRole('button', { name: 'Zurück zum Formular' })).toBeNull();
  });

  it('F7c Team-Mail: Absender ist, wer anmeldet; die Antworten als Liste (Markdown, M19)', async () => {
    await ausfuellenUndAbschicken();
    expect(await screen.findByText('Danke für die Anmeldung!')).toBeTruthy();
    const team = aufrufe.find((a) => a.pfad.endsWith('/mailToLeaders'))!.body as Record<
      string,
      string
    >;
    expect(team.token).toBe('T1');
    expect(team.name).toBe('Maria Beispiel');
    expect(team.email).toBe('maria@beispiel.test');
    expect(team.message).toMatch(
      /^\*\*Anmelde-Nr\.:\*\* [A-Z0-9]{6}\n\n- \*\*Telefon:\*\* 0151 111\n\n\*\*Maria Beispiel\*\* \(angemeldet\)$/,
    );
  });

  it('F7c Team-Mail aus: kein „Leiter kontaktieren“', async () => {
    const e = { ...einstellungen(), teamMail: { an: false, text: '', ohne: [] } };
    antworten['GET /api/publicgroups/66'] = [
      {
        status: 200,
        body: {
          data: {
            ...GRUPPE,
            information: { ...GRUPPE.information, note: einstellungenAlsText(e) },
          },
        },
      },
    ];
    await ausfuellenUndAbschicken();
    expect(await screen.findByText('Danke für die Anmeldung!')).toBeTruthy();
    expect(aufrufe.some((a) => a.pfad.endsWith('/mailToLeaders'))).toBe(false);
  });

  it('F7c Team-Mail scheitert (keine Leitung mit Mail-Adresse → 500): die Anmeldung steht trotzdem', async () => {
    antworten['POST /api/publicgroups/66/mailToLeaders'] = [{ status: 500 }];
    vi.spyOn(console, 'warn').mockImplementation(() => {});
    await ausfuellenUndAbschicken();
    expect(await screen.findByText('Danke für die Anmeldung!')).toBeTruthy();
    expect(console.warn).toHaveBeenCalledWith('Team-Mail nicht verschickt', expect.anything());
  });

  it('schon bekannt → „Fast geschafft“, bitte per Mail bestätigen', async () => {
    antworten['POST /api/publicgroups/66/signup'] = [
      { status: 200, body: { verificationNotice: true, verificationEmail: 'maria@beispiel.test' } },
    ];
    await ausfuellenUndAbschicken();
    expect(await screen.findByText('Fast geschafft!')).toBeTruthy();
    expect(screen.getByText(/bestätige die Anmeldung über den Link/).textContent).toMatch(
      /maria@beispiel\.test/,
    );
    // F7c (Klick-Runde 12): Die Team-Mail geht trotzdem sofort raus – mit Vermerk.
    const team = aufrufe.find((x) => x.pfad.endsWith('/mailToLeaders'))!.body as {
      message: string;
    };
    expect(team.message).toContain(
      '**Maria Beispiel** (muss die Anmeldung noch per Mail bestätigen)',
    );
    expect(team.message).toContain('Die Person muss ihre Anmeldung noch per Mail bestätigen');
  });

  it('unklar (503 beim Anmelden, L6 F4) → „vielleicht angekommen“, Eingaben bleiben, ein zweiter Klick schickt trotzdem erneut', async () => {
    antworten['POST /api/publicgroups/66/signup'] = [
      { status: 503 },
      { status: 200, body: { verificationNotice: false } },
    ];
    await ausfuellenUndAbschicken();
    expect((await screen.findByRole('alert')).textContent).toBe(UNKLAR);
    expect((document.getElementById('af-anmeldung.name-vor') as HTMLInputElement).value).toBe(
      'Maria',
    );
    fireEvent.click(screen.getByRole('button', { name: 'Verbindlich anmelden' }));
    expect(await screen.findByText('Danke für die Anmeldung!')).toBeTruthy();
    expect(geschickt()).toHaveLength(2);
  });

  it('vorübergehend (429 beim Anmelden: nichts angenommen) → Meldung, Eingaben bleiben, zweiter Klick schickt erneut', async () => {
    antworten['POST /api/publicgroups/66/signup'] = [
      { status: 429 },
      { status: 200, body: { verificationNotice: false } },
    ];
    await ausfuellenUndAbschicken();
    expect((await screen.findByRole('alert')).textContent).toMatch(/antwortet gerade nicht/);
    expect((document.getElementById('af-anmeldung.name-vor') as HTMLInputElement).value).toBe(
      'Maria',
    );
    fireEvent.click(screen.getByRole('button', { name: 'Verbindlich anmelden' }));
    expect(await screen.findByText('Danke für die Anmeldung!')).toBeTruthy();
    expect(geschickt()).toHaveLength(2);
  });

  it('keine Verbindung → eigene Meldung, Eingaben bleiben', async () => {
    antworten['POST /api/publicgroups/66/token'] = ['netz'];
    await ausfuellenUndAbschicken();
    expect((await screen.findByRole('alert')).textContent).toMatch(/Keine Verbindung/);
    expect(geschickt()).toHaveLength(0);
  });

  it('403 (voll oder geschlossen) → endgültige Meldung', async () => {
    antworten['POST /api/publicgroups/66/token'] = [{ status: 403 }];
    await ausfuellenUndAbschicken();
    expect((await screen.findByRole('alert')).textContent).toMatch(/gerade nicht anmelden/);
  });

  it('400 mit Meldung von ChurchTools → die Meldung steht da', async () => {
    antworten['POST /api/publicgroups/66/signup'] = [
      { status: 400, body: { translatedMessage: 'E-Mail ungültig' } },
    ];
    await ausfuellenUndAbschicken();
    expect((await screen.findByRole('alert')).textContent).toMatch(/„E-Mail ungültig“/);
  });

  it('Formular passt nicht zu ChurchTools (Feld fehlt) → nichts abgeschickt, Veranstalter Bescheid geben', async () => {
    antworten['GET /api/publicgroups/66/form'] = [
      { status: 200, body: { data: { ...FORM, form: FORM.form.filter((x) => x.id !== 580) } } },
    ];
    await ausfuellenUndAbschicken();
    expect((await screen.findByRole('alert')).textContent).toMatch(/nicht richtig eingerichtet/);
    expect(geschickt()).toHaveLength(0);
  });

  it('?probe → Trockenlauf: kein Token, keine Anmeldung', async () => {
    window.history.replaceState(null, '', '/?probe#test.church.tools/66');
    await ausfuellenUndAbschicken();
    expect(await screen.findByText(/Probelauf – abgeschickt wurde nichts/)).toBeTruthy();
    await waitFor(() => expect(aufrufe.some((a) => a.pfad.endsWith('/token'))).toBe(false));
  });
});

describe('Mehrere Personen (#602) – jede einzeln, Plätze beim Hinzufügen', () => {
  const gruppe = (aktuell: number, max: number | null, warteliste: boolean) => ({
    status: 200,
    body: {
      data: {
        ...GRUPPE,
        maxMemberCount: max,
        currentMemberCount: aktuell,
        allowWaitinglist: warteliste,
      },
    },
  });
  const feld = (id: string) => document.getElementById(id) as HTMLInputElement;

  async function zweiPersonen() {
    render(<App />);
    await screen.findByRole('heading', { name: 'Gemeindeessen' });
    fireEvent.change(feld('af-anmeldung.name-vor'), { target: { value: 'Maria' } });
    fireEvent.change(feld('af-anmeldung.name-nach'), { target: { value: 'Beispiel' } });
    fireEvent.change(feld('af-anmeldung.mail'), { target: { value: 'maria@beispiel.test' } });
    fireEvent.change(feld('af-anmeldung.tel'), { target: { value: '0151 111' } });
    fireEvent.click(screen.getByRole('button', { name: '+ Weitere Person' }));
    await waitFor(() => expect(document.getElementById('af-personen.1.pname-vor')).toBeTruthy());
    fireEvent.change(feld('af-personen.1.pname-vor'), { target: { value: 'Lea' } });
    fireEvent.change(feld('af-personen.1.pname-nach'), { target: { value: 'Beispiel' } });
    fireEvent.click(screen.getByRole('checkbox', { name: /einverstanden/ }));
  }
  const abschicken = () => {
    vi.setSystemTime(new Date('2026-10-16T10:00:30Z'));
    fireEvent.click(
      screen.getByRole('button', { name: /Verbindlich anmelden|Auf die Warteliste/ }),
    );
  };
  const vornamen = () =>
    geschickt().map((a) =>
      (a.body as { forms: { form: { id: string; value: string }[] }[] }).forms.map(
        (f) => f.form.find((x) => x.id === '2')?.value,
      ),
    );

  it('zwei Personen → zwei Anmeldungen mit eigenem Token, je eine Person; Kontakt nur bei der ersten', async () => {
    antworten['POST /api/publicgroups/66/token'] = [
      { status: 200, body: { data: { token: 'T1' } } },
      { status: 200, body: { data: { token: 'T2' } } },
    ];
    await zweiPersonen();
    abschicken();
    expect(await screen.findByText('Danke für die Anmeldung!')).toBeTruthy();
    expect(vornamen()).toEqual([['Maria'], ['Lea']]);
    const b = geschickt().map(
      (a) => a.body as { token: string; forms: { form: { id: string }[] }[] },
    );
    expect(b.map((x) => x.token)).toEqual(['T1', 'T2']);
    // A9-1: Jede Person bekommt IHREN Schlüssel – „Deine Anmeldung“ zeigt sonst die falsche Person.
    const link = (i: number) =>
      (b[i].forms[0].form as { id: string; value?: string }[]).find((x) => x.id === '615')?.value;
    expect([link(0), link(1)]).toEqual(['T1', 'T2']);
    const hat = (i: number, id: string) => b[i].forms[0].form.some((x) => x.id === id);
    expect([hat(0, '580'), hat(1, '580'), hat(0, '603'), hat(1, '603')]).toEqual([
      true,
      false,
      true,
      false,
    ]);
    const liste = screen.getByRole('list');
    expect(within(liste).getAllByText('✓ angemeldet')).toHaveLength(2);
    expect(screen.getByText(/für jede Person eine eigene/)).toBeTruthy();
  });

  it('mit Warteliste: beim Hinzufügen frisch gefragt → „Warteliste“ an der Person; danach je Person das Ergebnis', async () => {
    antworten['GET /api/publicgroups/66'] = [
      gruppe(3, 10, true), // Laden: 7 frei
      gruppe(9, 10, true), // „+ Weitere Person“: inzwischen nur noch 1 frei
      gruppe(9, 10, true), // vor Maria
      gruppe(10, 10, true), // vor Lea: voll → Warteliste
    ];
    await zweiPersonen();
    // Schildchen an Person 2 und der Satz darunter.
    expect(screen.getAllByText('Warteliste').map((x) => x.tagName)).toEqual(['SMALL', 'B']);
    expect(screen.getByText(/Für Person 2 ist kein Platz mehr frei/)).toBeTruthy();
    // Person 1 füllt aus (A2-3b): ihr Schildchen steht bei „Deine Angaben“.
    expect(screen.getByText('Du bekommst einen Platz')).toBeTruthy();
    abschicken();
    const liste = await screen.findByRole('list');
    expect(within(liste).getByText('✓ angemeldet')).toBeTruthy();
    expect(within(liste).getByText('Warteliste')).toBeTruthy();
    expect(vornamen()).toEqual([['Maria'], ['Lea']]);
  });

  it('ohne Warteliste und kein Platz mehr → „+ Weitere Person“ fügt nicht hinzu und ist gesperrt, mit Grund', async () => {
    antworten['GET /api/publicgroups/66'] = [gruppe(3, 10, false), gruppe(9, 10, false)];
    render(<App />);
    await screen.findByRole('heading', { name: 'Gemeindeessen' });
    const knopf = screen.getByRole('button', { name: '+ Weitere Person' });
    fireEvent.click(knopf);
    expect(await screen.findByText(/Kein Platz mehr frei/)).toBeTruthy();
    expect(document.getElementById('af-personen.1.pname-vor')).toBeNull();
    expect(knopf).toHaveProperty('disabled', true);
  });

  it('Platz-Abfrage beim Hinzufügen scheitert → trotzdem hinzugefügt (vorübergehend ist nicht ungültig)', async () => {
    antworten['GET /api/publicgroups/66'] = [gruppe(3, 10, false), { status: 503 }];
    await zweiPersonen();
    expect(feld('af-personen.1.pname-vor').value).toBe('Lea');
  });

  it('zweite scheitert (503) → Ergebnis je Person; „noch einmal“ schickt NUR die zweite', async () => {
    antworten['POST /api/publicgroups/66/signup'] = [
      { status: 200, body: { verificationNotice: false } },
      { status: 503 },
      { status: 200, body: { verificationNotice: false } },
    ];
    await zweiPersonen();
    abschicken();
    expect(await screen.findByText('Fast fertig')).toBeTruthy();
    expect(screen.getByText('nicht angemeldet')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Lea Beispiel noch einmal anmelden' }));
    await waitFor(() => expect(geschickt()).toHaveLength(3));
    expect(vornamen()).toEqual([['Maria'], ['Lea'], ['Lea']]);
    expect(await screen.findByText('Danke für die Anmeldung!')).toBeTruthy();
    expect(within(screen.getByRole('list')).getAllByText('✓ angemeldet')).toHaveLength(2);
  });

  it('dazwischen voll ohne Warteliste → zweite „kein Platz mehr“, nichts für sie geschickt', async () => {
    antworten['GET /api/publicgroups/66'] = [
      gruppe(3, 10, false),
      gruppe(3, 10, false),
      gruppe(9, 10, false),
      gruppe(10, 10, false),
    ];
    await zweiPersonen();
    abschicken();
    expect(await screen.findByText('kein Platz mehr')).toBeTruthy();
    expect(vornamen()).toEqual([['Maria']]);
    expect(screen.queryByRole('button', { name: /noch einmal anmelden/ })).toBeNull();
  });

  it('500 → ehrliche Meldung („Fehler gemeldet … Veranstalter Bescheid“), nicht „antwortet gerade nicht“', async () => {
    antworten['POST /api/publicgroups/66/signup'] = [{ status: 500 }];
    await ausfuellenUndAbschicken();
    const meldung = (await screen.findByRole('alert')).textContent;
    expect(meldung).toMatch(/Fehler gemeldet/);
    expect(meldung).toMatch(/Veranstalter Bescheid/);
  });
});

describe('A6-5a (#612): Anmelde-Nr. und Betrag nur für Personen mit Platz', () => {
  function mitPreis() {
    const e = einstellungen();
    e.preis.grundpreis.betragCent = 1500;
    e.ctFelder = { ...e.ctFelder, nr: 700, betrag: 701, aufschluesselung: 702 };
    return e;
  }
  const gruppe = (aktuell: number) => ({
    status: 200,
    body: {
      data: {
        ...GRUPPE,
        information: { note: einstellungenAlsText(mitPreis()), imageUrl: null },
        maxMemberCount: 10,
        currentMemberCount: aktuell,
        allowWaitinglist: true,
      },
    },
  });
  const formMitNr = {
    status: 200,
    body: {
      data: {
        token: 'T1',
        ...FORM,
        form: [
          ...FORM.form,
          { id: 700, type: 'custom', name: 'Anmelde-Nr.' },
          { id: 701, type: 'custom', name: 'Betrag' },
          { id: 702, type: 'custom', name: 'Aufschlüsselung' },
        ],
      },
    },
  };
  const feld = (id: string) => document.getElementById(id) as HTMLInputElement;
  const werte = (id: string) =>
    geschickt().map(
      (a) =>
        (a.body as { forms: { form: { id: string; value: string }[] }[] }).forms[0].form.find(
          (x) => x.id === id,
        )?.value,
    );

  async function zweiePersonen() {
    render(<App />);
    await screen.findByRole('heading', { name: 'Gemeindeessen' });
    fireEvent.change(feld('af-anmeldung.name-vor'), { target: { value: 'Maria' } });
    fireEvent.change(feld('af-anmeldung.name-nach'), { target: { value: 'Beispiel' } });
    fireEvent.change(feld('af-anmeldung.mail'), { target: { value: 'maria@beispiel.test' } });
    fireEvent.change(feld('af-anmeldung.tel'), { target: { value: '0151 111' } });
    fireEvent.click(screen.getByRole('button', { name: '+ Weitere Person' }));
    await waitFor(() => expect(document.getElementById('af-personen.1.pname-vor')).toBeTruthy());
    fireEvent.change(feld('af-personen.1.pname-vor'), { target: { value: 'Lea' } });
    fireEvent.change(feld('af-personen.1.pname-nach'), { target: { value: 'Beispiel' } });
    fireEvent.click(screen.getByRole('checkbox', { name: /einverstanden/ }));
  }

  it('1 Platz frei: das Formular zeigt 15 € und „Lea: Warteliste …“; geschickt wird dasselbe, Nr. bei beiden gleich', async () => {
    antworten['GET /api/publicgroups/66'] = [gruppe(3), gruppe(9), gruppe(9), gruppe(10)];
    antworten['GET /api/publicgroups/66/form'] = [formMitNr];
    await zweiePersonen();
    const preis = screen.getByRole('generic', { name: 'Preis' });
    expect(preis.textContent).toMatch(/Lea Beispiel: Warteliste – Betrag folgt beim Nachrücken/);
    // Die große Summe unten – nicht 30 € für beide.
    expect(document.querySelector('[class*="big"]')?.textContent).toBe('15,00 €');
    vi.setSystemTime(new Date('2026-10-16T10:00:30Z'));
    fireEvent.click(screen.getByRole('button', { name: 'Verbindlich anmelden' }));
    await screen.findByRole('list');
    expect(werte('701')).toEqual(['15,00 €', undefined]);
    expect(werte('702')[0]).toMatch(/Lea Beispiel: Warteliste – Betrag folgt beim Nachrücken/);
    const [a, b] = werte('700');
    expect(a).toMatch(/^[2-9A-HJKMNP-Z]{6}$/);
    expect(b).toBe(a);
  });

  it('„noch einmal“ schickt dieselbe Nr.', async () => {
    antworten['GET /api/publicgroups/66'] = [gruppe(3)];
    antworten['GET /api/publicgroups/66/form'] = [formMitNr];
    antworten['POST /api/publicgroups/66/signup'] = [
      { status: 200, body: { verificationNotice: false } },
      { status: 503 },
      { status: 200, body: { verificationNotice: false } },
    ];
    await zweiePersonen();
    vi.setSystemTime(new Date('2026-10-16T10:00:30Z'));
    fireEvent.click(screen.getByRole('button', { name: 'Verbindlich anmelden' }));
    fireEvent.click(
      await screen.findByRole('button', { name: 'Lea Beispiel noch einmal anmelden' }),
    );
    await waitFor(() => expect(geschickt()).toHaveLength(3));
    const nr = werte('700');
    expect(nr[0]).toMatch(/^[2-9A-HJKMNP-Z]{6}$/);
    expect(nr).toEqual([nr[0], nr[0], nr[0]]);
  });
});

describe('A6-5b (#616): Kontingent je Auswahl', () => {
  function zimmer(belegtZwei: number, belegtVier = 0) {
    const e = einstellungen();
    e.preis.grundpreis = {
      art: 'auswahl',
      betragCent: 0,
      gilt: 'person',
      auswahlName: 'Zimmer',
      optionen: [
        {
          name: 'Zweibettzimmer',
          preisCent: 5000,
          kontingent: 3,
          belegt: belegtZwei,
          personenJe: 2,
        },
        {
          name: 'Vierbettzimmer',
          preisCent: 4000,
          kontingent: 2,
          belegt: belegtVier,
          personenJe: 4,
        },
      ],
    };
    return e;
  }
  const gruppe = (e: ReturnType<typeof zimmer>) => ({
    status: 200,
    body: { data: { ...GRUPPE, information: { note: einstellungenAlsText(e), imageUrl: null } } },
  });
  const auswahl = () => document.getElementById('af-option') as HTMLSelectElement;

  it('ausgebuchte Option ist nicht wählbar („– ausgebucht“), vorausgewählt die erste freie', async () => {
    antworten['GET /api/publicgroups/66'] = [gruppe(zimmer(3))];
    render(<App />);
    await screen.findByRole('heading', { name: 'Gemeindeessen' });
    const [zwei, vier] = [...auswahl().options];
    expect([zwei.disabled, zwei.textContent]).toEqual([
      true,
      expect.stringMatching(/– ausgebucht$/),
    ]);
    expect(vier.disabled).toBe(false);
    expect(auswahl().value).toBe('1');
  });

  it('mehr Personen als vorgesehen → Hinweis, aber kein Hindernis', async () => {
    antworten['GET /api/publicgroups/66'] = [gruppe(zimmer(0))];
    render(<App />);
    await screen.findByRole('heading', { name: 'Gemeindeessen' });
    expect(screen.queryByText(/Passt das\?/)).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: '+ Weitere Person' }));
    fireEvent.click(await screen.findByRole('button', { name: '+ Weitere Person' }));
    await waitFor(() => expect(document.getElementById('af-personen.2.pname-vor')).toBeTruthy());
    expect(
      screen.getByText(/„Zweibettzimmer“ ist für 2 Personen gedacht – ihr meldet 3 an/),
    ).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Verbindlich anmelden' })).toHaveProperty(
      'disabled',
      false,
    );
  });

  it('beim Absenden inzwischen ausgebucht (frisch gelesen) → Meldung, nichts geschickt', async () => {
    antworten['GET /api/publicgroups/66'] = [gruppe(zimmer(2)), gruppe(zimmer(3))];
    await ausfuellenUndAbschicken();
    expect((await screen.findByRole('alert')).textContent).toMatch(
      /„Zweibettzimmer“ ist inzwischen ausgebucht/,
    );
    expect(geschickt()).toHaveLength(0);
    expect(aufrufe.some((a) => a.pfad.endsWith('/token'))).toBe(false);
  });

  it('alles ausgebucht → Hinweis, Absenden schickt nichts', async () => {
    antworten['GET /api/publicgroups/66'] = [gruppe(zimmer(3, 2))];
    await ausfuellenUndAbschicken();
    expect(screen.getByText(/Alle Möglichkeiten sind ausgebucht/)).toBeTruthy();
    await act(async () => {});
    // Das Formular versucht es gar nicht erst – nur das Laden hat ChurchTools gefragt.
    expect(
      aufrufe.filter((a) => a.methode === 'GET' && a.pfad === '/api/publicgroups/66'),
    ).toHaveLength(1);
    expect(aufrufe.some((a) => a.pfad.endsWith('/token'))).toBe(false);
  });
});

describe('#619: wer wartet, kommt zuerst', () => {
  it('Plätze frei, aber jemand wartet → Formular sagt „Warteliste“, Knopf „Auf die Warteliste“', async () => {
    antworten['GET /api/publicgroups/66'] = [
      {
        status: 200,
        body: {
          data: {
            ...GRUPPE,
            maxMemberCount: 10,
            currentMemberCount: 3,
            allowWaitinglist: true,
            requestedWaitinglistSeatsCount: 1,
          },
        },
      },
    ];
    render(<App />);
    await screen.findByRole('heading', { name: 'Gemeindeessen' });
    expect(screen.getByText(/Alle Plätze sind belegt/)).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Auf die Warteliste' })).toBeTruthy();
    // Oben nicht „noch 0 Plätze frei“.
    expect(screen.queryByText(/noch 0/)).toBeNull();
    expect(screen.getByText('ausgebucht')).toBeTruthy();
  });
});
