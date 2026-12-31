// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { einstellungenAlsText, type OeffentlicheEinstellungen } from '@shared/anmeldung/formular';
import { neueEinstellungen } from '@shared/anmeldung/vorlagen';
import { App } from './App';
import { vergissInstanzen } from './laden';

/**
 * **Das öffentliche Formular, wenn die Leitung jede Anmeldung bestätigt** (H3) – gegen ein nachgestelltes ChurchTools
 * (`GET /publicgroups/{id}` wie am 30.12.2026 gemessen). Nirgends „verbindlich“, „angemeldet“ oder „überweise“.
 */
function einstellungen(preisCent = 1500): OeffentlicheEinstellungen {
  const e = neueEinstellungen('einfach');
  e.preis.grundpreis.betragCent = preisCent;
  e.plaetze = { ...e.plaetze, zeigen: 'immer' };
  e.ctFelder = {
    kontakt: 580,
    tel: 603,
    note: 606,
    allergy: 609,
    betrag: 701,
    aufschluesselung: 702,
  };
  return e;
}
const custom = (id: number, name: string) => ({ id, type: 'custom', name });
const FORM = {
  token: 'T1',
  form: [
    { id: 2, type: 'person', name: 'firstName' },
    { id: 3, type: 'person', name: 'lastName' },
    { id: 14, type: 'person', name: 'email' },
    custom(580, 'Angemeldet von'),
    custom(603, 'Telefon'),
    custom(606, 'Bemerkungen'),
    custom(609, 'Allergien'),
    custom(701, 'Betrag'),
    custom(702, 'Aufschlüsselung'),
    { id: -2, type: 'privacy', name: 'privacy' },
  ],
};

let gruppen: Record<string, unknown>[];
let bekannt: boolean;
let aufrufe: { pfad: string; body?: string }[];
const gruppe = (mehr: Record<string, unknown> = {}, preisCent = 1500) => ({
  id: 66,
  name: 'Sommerlager',
  information: { note: einstellungenAlsText(einstellungen(preisCent)), imageUrl: null },
  maxMemberCount: 40,
  currentMemberCount: 4,
  allowWaitinglist: true,
  canSignUp: true,
  autoAccept: false,
  signUpCountsTowardsSeats: true,
  ...mehr,
});

beforeEach(() => {
  vi.useFakeTimers({ toFake: ['Date'] });
  vi.setSystemTime(new Date('2026-12-30T10:00:00Z'));
  vergissInstanzen();
  gruppen = [gruppe()];
  bekannt = false;
  aufrufe = [];
  vi.spyOn(globalThis, 'fetch').mockImplementation((input, init) => {
    const pfad = new URL(String(input)).pathname;
    aufrufe.push({ pfad, body: typeof init?.body === 'string' ? init.body : undefined });
    const json = (x: unknown) => Promise.resolve(Response.json(x));
    if (pfad === '/instanzen.json') return json(['test.church.tools']);
    if (pfad.endsWith('/publicgroups/66'))
      return json({ data: gruppen.length > 1 ? gruppen.shift() : gruppen[0] });
    if (pfad.endsWith('/token')) return json({ data: { token: 'T1' } });
    if (pfad.endsWith('/form')) return json({ data: FORM });
    if (pfad.endsWith('/signup')) return json({ verificationNotice: bekannt });
    return json({});
  });
  window.location.hash = '#test.church.tools/66';
});
afterEach(() => {
  vi.useRealTimers();
  window.location.hash = '';
  window.history.replaceState(null, '', '/');
});

const feld = (id: string) => document.getElementById(id) as HTMLInputElement;
const seite = () => document.body.textContent ?? '';
const setze = (id: string, value: string) => fireEvent.change(feld(id), { target: { value } });

async function ausfuellen({ zweite = false } = {}) {
  render(<App />);
  await screen.findByRole('heading', { name: 'Sommerlager' });
  setze('af-anmeldung.name-vor', 'Maria');
  setze('af-anmeldung.name-nach', 'Beispiel');
  setze('af-anmeldung.mail', 'maria@beispiel.test');
  setze('af-anmeldung.tel', '0151 111');
  if (zweite) {
    fireEvent.click(screen.getByRole('button', { name: '+ Weitere Person' }));
    await waitFor(() => expect(feld('af-personen.1.pname-vor')).toBeTruthy());
    setze('af-personen.1.pname-vor', 'Lea');
    setze('af-personen.1.pname-nach', 'Beispiel');
  }
  fireEvent.click(screen.getByRole('checkbox', { name: /einverstanden/ }));
  vi.setSystemTime(new Date('2026-12-30T10:00:30Z'));
}
const abschicken = (name = 'Anfrage abschicken') =>
  fireEvent.click(screen.getByRole('button', { name }));

describe('Vor dem Absenden', () => {
  it('sagt, dass es eine Anfrage ist: Knopf, Hinweis, noch nicht überweisen; freie Plätze wie bisher', async () => {
    await ausfuellen();
    expect(screen.getByRole('button', { name: 'Anfrage abschicken' })).toBeTruthy();
    expect(screen.getByRole('note').textContent).toMatch(/Bis dahin ist es eine Anfrage/);
    expect(seite()).toMatch(/Bitte noch nicht überweisen\./);
    expect(seite()).toMatch(/noch 36 Plätze frei/);
    expect(seite()).not.toMatch(/Verbindlich/);
  });

  it('hält eine Anfrage keinen Platz: die Zahl der Plätze, nicht wie viele „frei“ sind', async () => {
    gruppen = [gruppe({ signUpCountsTowardsSeats: false })];
    await ausfuellen();
    expect(seite()).toMatch(/40 Plätze\. Die Leitung entscheidet, wer dabei ist\./);
    expect(seite()).not.toMatch(/Plätze frei/);
  });

  it.each([
    ['knapp', false, /40 Plätze\. Die Leitung entscheidet/, true],
    ['knapp', true, /Plätze/, false], // 36 frei ist nicht knapp
    ['nie', false, /40 Plätze/, false],
  ] as const)('Einstellung „%s“, Anfrage hält einen Platz: %s', async (zeigen, haelt, text, da) => {
    const e = einstellungen();
    e.plaetze = { zeigen, knappUnter: 5 };
    gruppen = [
      gruppe({
        signUpCountsTowardsSeats: haelt,
        information: { note: einstellungenAlsText(e), imageUrl: null },
      }),
    ];
    await ausfuellen();
    expect(text.test(seite())).toBe(da);
  });

  it('alles belegt: Warteliste wie bisher, ohne „Anfrage“', async () => {
    gruppen = [gruppe({ signUpCountsTowardsSeats: false, currentMemberCount: 40 })];
    await ausfuellen();
    expect(seite()).toMatch(/ausgebucht – Warteliste/);
    expect(screen.getByRole('button', { name: 'Auf die Warteliste' })).toBeTruthy();
    expect(screen.queryByRole('note')).toBeNull();
  });

  it('nur noch ein Platz für zwei: „fragst einen Platz an“ und „Warteliste“', async () => {
    gruppen = [gruppe({ currentMemberCount: 39 })];
    await ausfuellen({ zweite: true });
    expect(screen.getByText('Du fragst einen Platz an')).toBeTruthy();
    expect(seite()).toMatch(/Für Person 2 ist kein Platz mehr frei/);
    expect(seite()).not.toMatch(/bekommst einen Platz/);
  });

  it('kostet es nichts, steht nichts vom Überweisen da', async () => {
    gruppen = [gruppe({}, 0)];
    await ausfuellen();
    expect(seite()).toMatch(/Die Teilnahme ist kostenlos/);
    expect(seite()).not.toMatch(/überweis/);
  });

  it('ohne den Schalter in ChurchTools bleibt alles, wie es war', async () => {
    gruppen = [gruppe({ autoAccept: true })];
    await ausfuellen();
    expect(screen.queryByRole('note')).toBeNull();
    expect(seite()).not.toMatch(/Anfrage|noch nicht überweisen/);
    abschicken('Verbindlich anmelden');
    expect(await screen.findByText('Danke für die Anmeldung!')).toBeTruthy();
    expect(seite()).not.toMatch(/Anfrage|So geht es weiter/);
  });
});

describe('Nach dem Absenden', () => {
  it('eine Person: „angefragt“, wie es weitergeht, erst nach der Bestätigung überweisen', async () => {
    await ausfuellen();
    abschicken();
    expect(await screen.findByText('Deine Anfrage ist angekommen')).toBeTruthy();
    expect(screen.getByText('angefragt')).toBeTruthy();
    expect(seite()).toMatch(
      /Du bekommst jetzt eine E-Mail an maria@beispiel\.test, dass deine Anfrage da ist\. Die Leitung sieht sie sich an\. Sobald sie bestätigt, kommt eine zweite mit Betrag und Bankverbindung\. Erst dann ist dein Platz fest, und erst dann überweist du\./,
    );
    expect(seite()).not.toMatch(/angemeldet|Danke für die Anmeldung|Die Bestätigung kommt/);
    const geschickt = aufrufe.find((a) => a.pfad.endsWith('/signup'))!.body;
    expect(geschickt).toContain('Anmeldung vom 30.12.2026');
  });

  it('zwei Personen, eine davon auf der Warteliste: je Person ihr Stand', async () => {
    gruppen = [
      gruppe({ currentMemberCount: 39 }),
      gruppe({ currentMemberCount: 39 }),
      gruppe({ currentMemberCount: 39 }),
      gruppe({ currentMemberCount: 40 }),
    ];
    await ausfuellen({ zweite: true });
    abschicken();
    await screen.findByText('Deine Anfrage ist angekommen');
    expect(screen.getAllByRole('listitem').map((x) => x.textContent)).toEqual([
      'Maria Beispielangefragt',
      'Lea BeispielWarteliste',
    ]);
    expect(seite()).toMatch(/für jede Person eine eigene/);
    // „Die Bestätigung kommt per E-Mail“ klänge, als wäre schon entschieden.
    expect(seite()).not.toMatch(/Die Bestätigung kommt/);
  });

  it('schon bekannt: erst der Link in der Mail, dann ist es eine Anfrage – nicht „gültig“', async () => {
    bekannt = true;
    await ausfuellen();
    abschicken();
    expect(await screen.findByText('Fast geschafft!')).toBeTruthy();
    expect(seite()).toMatch(/erst dann geht deine Anfrage an die Leitung/);
    // „Anfrage eingegangen“ kommt erst nach dem Link – jetzt wäre es die falsche Mail.
    expect(seite()).not.toMatch(/Du bekommst jetzt/);
    expect(seite()).toMatch(/Erst dann ist dein Platz fest/);
    expect(seite()).not.toMatch(/gültig/);
  });

  it('kostet es nichts, steht nichts von Betrag oder Überweisen da', async () => {
    gruppen = [gruppe({}, 0)];
    await ausfuellen();
    abschicken();
    await screen.findByText('Deine Anfrage ist angekommen');
    expect(seite()).not.toMatch(/Betrag|überweis/);
  });

  it('Probelauf (?probe): zeigt dasselbe, schickt nichts', async () => {
    window.history.replaceState(null, '', '/?probe#test.church.tools/66');
    await ausfuellen();
    abschicken();
    expect(await screen.findByText('Deine Anfrage ist angekommen')).toBeTruthy();
    expect(aufrufe.some((a) => a.pfad.endsWith('/signup'))).toBe(false);
  });
});
