// @vitest-environment jsdom
/** Einteilung, PR 5a: Mitarbeiter, „Einstellungen …“, Auswahl „Alle/Teilnehmer/Mitarbeiter“, Gruppen „nur Mitarbeiter“. */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import * as V from '@ui/ct/verbindung';
import { EMPFOHLEN } from '@shared/anmeldung/baukasten';
import { standAus, wertAus, type EinteilungWert } from '@shared/anmeldung/einteilungAblage';
import { setzeGeburtsdatum, type Feld } from '@shared/anmeldung/formular';
import { neueEinstellungen } from '@shared/anmeldung/vorlagen';
import { einteilungPort } from './einteilungAnschluss';
import { VERANSTALTUNG, mitglied, nachbau } from './einteilungCt.testutil';
import { ladeEinteilung } from './einteilungLaden';
import { FRAGE_FEHLT } from './einteilungTexte';
import { EinteilungReiter } from './EinteilungReiter';

vi.mock('@ui/ct/verbindung', async (original) => ({
  ...(await original<typeof V>()),
  ctAnfrage: vi.fn(),
  ctDaten: vi.fn(),
  ctAlleSeiten: vi.fn(),
}));
vi.mock('@ui/ct/modulPort', async () =>
  (await import('./nachweisArten.testutil')).modulPortImTest(),
);

const FELD = 50;
const FRAGE = 60;
let n: ReturnType<typeof nachbau>;
/** Nummern der Antworten auf „Ich komme als …“. */
let als: Record<'Teilnehmer' | 'Mitarbeiter' | 'Küche', string>;

beforeEach(() => {
  sessionStorage.clear();
  localStorage.clear();
  n = nachbau();
  n.anschliessen(vi.mocked(V));
  n.ct.feld(FELD, 'Zimmer', 'select', ['Rot', 'Blau', 'Küche']);
  n.ct.feld(FRAGE, 'Ich komme als …', 'radioselect', ['Teilnehmer', 'Mitarbeiter', 'Küche']);
  const nr = (name: string) => n.ct.felder.get(FRAGE)!.options!.find((o) => o.name === name)!.id;
  als = {
    Teilnehmer: nr('Teilnehmer'),
    Mitarbeiter: nr('Mitarbeiter'),
    Küche: nr('Küche'),
  };
  n.ct.mitglieder = [
    mitglied(1, { [FRAGE]: als.Teilnehmer }, { vor: 'Mia', nach: 'Berg' }),
    mitglied(2, {}, { vor: 'Ben', nach: 'Ernst' }),
    mitglied(3, { [FRAGE]: als.Teilnehmer }, { vor: 'Leon', nach: 'Weber' }),
    mitglied(7, { [FRAGE]: als.Mitarbeiter }, { vor: 'Miriam', nach: 'Kern' }),
    mitglied(8, { [FRAGE]: als.Küche }, { vor: 'Tobias', nach: 'Mohr' }),
    mitglied(9, {}, { vor: 'David', nach: 'Lang', groupTypeRoleId: 35 }),
  ];
  n.ct.personen = [1, 2, 3, 7, 8, 9].map((id) => ({
    id,
    sexId: id === 1 || id === 7 ? 2 : 1,
    birthday: id < 5 ? '2018-03-01' : '1990-03-01',
  }));
});
afterEach(cleanup);

const basis = neueEinstellungen('einfach');
const als_: Feld = {
  id: 'als',
  art: 'eigen',
  typ: 'radio',
  frage: 'Ich komme als …',
  hilfe: '',
  zustand: 'freiwillig',
  antworten: ['Teilnehmer', 'Mitarbeiter', 'Küche'],
};
const mitDatum = setzeGeburtsdatum(basis.formular, true);
const E = {
  ...basis,
  ctFelder: { ...basis.ctFelder, als: FRAGE },
  formular: {
    ...mitDatum,
    person: [...mitDatum.person, EMPFOHLEN.find((x) => x.id === 'anrede')!.feld, als_],
  },
};

/** Der gespeicherte Wert, bevor man öffnet. */
async function gespeichert(aendern: (w: EinteilungWert) => EinteilungWert) {
  const f = n.ct.felder.get(FELD)!;
  await einteilungPort(VERANSTALTUNG, FELD).wertAendern(() =>
    aendern(wertAus(standAus(f.options!, null, {}), null, FELD)),
  );
  n.ct.geschrieben = [];
}
const mitWahl = (w: EinteilungWert): EinteilungWert => ({
  ...w,
  personen: {
    ...w.personen,
    mitarbeiter: { feld: FRAGE, antworten: [als.Mitarbeiter, als.Küche] },
  },
});
const mitKueche = (w: EinteilungWert): EinteilungWert => ({
  ...mitWahl(w),
  gruppen: { ...w.gruppen, [kueche()]: { farbe: 3, fuer: 'ma' } },
});
const kueche = () => n.ct.felder.get(FELD)!.options![2].id;

async function zeigen() {
  render(
    <EinteilungReiter
      veranstaltung={VERANSTALTUNG}
      titel="Sommerlager"
      gemeinde={null}
      feld={FELD}
      einteilungen={[{ feld: FELD, name: 'Zimmer' }]}
      onWechsel={() => {}}
      e={E}
      stichtag="2027-07-01"
      onGespeichert={() => {}}
    />,
  );
  await screen.findByRole('heading', { name: 'Zimmer' });
}
const knopf = (name: string | RegExp) => screen.getByRole('button', { name });
const da = (name: string | RegExp) => screen.queryByRole('button', { name }) !== null;
const tippe = (e: Element) => fireEvent.click(e);
const kachel = (name: string) =>
  screen
    .getAllByRole('button', { name: new RegExp(`^${name}`) })
    .find((b) => b.textContent?.startsWith(name))!;
const menue = (name: string) => {
  tippe(knopf('Mehr'));
  tippe(screen.getByRole('menuitem', { name }));
};
const anzeigen = (was: string) => {
  tippe(knopf(/^Anzeigen:/));
  tippe(screen.getByRole('menuitem', { name: was }));
};

describe('Wer Mitarbeiter ist', () => {
  it('ohne Wahl nur die Leitung; die Einstellung wirkt sofort und gilt erst mit „Speichern“', async () => {
    await gespeichert((w) => w);
    await zeigen();
    expect(screen.getByText('0 von 5 Teilnehmern eingeteilt')).toBeTruthy();
    menue('Einstellungen …');
    const fenster = within(screen.getByRole('dialog', { name: 'Einstellungen' }));
    tippe(fenster.getByRole('button', { name: 'Personen' }));
    fireEvent.change(fenster.getByRole('combobox', { name: 'Frage im Formular' }), {
      target: { value: String(FRAGE) },
    });
    tippe(fenster.getByRole('button', { name: 'Übernehmen' }));
    expect(screen.getByText('0 von 4 Teilnehmern eingeteilt')).toBeTruthy();
    expect(screen.getByText(/1 Änderung nicht gespeichert/)).toBeTruthy();
    expect(n.ct.geschrieben).toEqual([]);
    tippe(knopf('Speichern'));
    await screen.findByText('Gespeichert.');
    expect(n.ct.wert()[0]).toMatchObject({
      personen: { mitarbeiter: { feld: FRAGE, antworten: [als.Mitarbeiter] } },
    });
  });

  it('am Mitarbeiter steht kein Alter, am Teilnehmer schon', async () => {
    await gespeichert(mitWahl);
    await zeigen();
    expect(knopf(/Mia Berg/).textContent).toContain('9 J.');
    expect(knopf(/Miriam Kern/).textContent).not.toContain('J.');
  });

  it('die Frage liegt über der eigenen Sicherheitsstufe: gesagt, statt still alle als Teilnehmer zu zählen', async () => {
    await gespeichert(mitWahl);
    n.ct.felder.get(FRAGE)!.securityLevel = 4;
    await zeigen();
    expect(screen.getByText(FRAGE_FEHLT)).toBeTruthy();
  });
});

describe('Anzeigen: Alle, Teilnehmer, Mitarbeiter', () => {
  it('ändert Liste, Zahlen und Kacheln – nie die Einteilung; das Gerät merkt es sich', async () => {
    // Ein Mitarbeiter mehr als Teilnehmer, sonst sähe man nicht, welche Art gezählt wird.
    n.ct.mitglieder.push(mitglied(10, { [FRAGE]: als.Mitarbeiter }, { vor: 'Nora', nach: 'Pohl' }));
    await gespeichert(mitWahl);
    await zeigen();
    tippe(knopf(/Mia Berg/));
    tippe(knopf(/Miriam Kern/));
    tippe(kachel('Rot'));
    expect(kachel('Rot').textContent).toContain('1 von 1');
    expect(kachel('Rot').textContent).toContain('Mitarbeiter: Miriam');

    anzeigen('Mitarbeiter');
    expect(screen.getByText('1 von 4 Mitarbeitern eingeteilt')).toBeTruthy();
    expect(da(/Ben Ernst/)).toBe(false);
    expect(da(/Tobias Mohr/)).toBe(true);
    expect(screen.queryByRole('heading', { name: 'Mitarbeiter' })).toBeNull();
    expect(kachel('Rot').textContent).toBe('Rot1 von 2Miriam');

    anzeigen('Teilnehmer');
    expect(screen.getByText('1 von 3 Teilnehmern eingeteilt')).toBeTruthy();
    expect([da(/Ben Ernst/), da(/Tobias Mohr/)]).toEqual([true, false]);
    expect(kachel('Rot').textContent).toBe('Rot1 von 1Mia');
    expect(screen.getByText(/2 Änderungen nicht gespeichert/)).toBeTruthy();

    cleanup();
    await zeigen();
    expect(knopf('Anzeigen: Teilnehmer')).toBeTruthy();
  });

  it('hebt die Auswahl auf: Wer gewählt ist, ist auch zu sehen', async () => {
    await gespeichert(mitWahl);
    await zeigen();
    tippe(knopf(/Miriam Kern/));
    anzeigen('Teilnehmer');
    expect(screen.queryByText(/^1 gewählt/)).toBeNull();
  });

  it('ohne einen Mitarbeiter keine Auswahl – auch eine gemerkte verbirgt dann niemanden', async () => {
    localStorage.setItem('anmeldungen:einteilung-anzeige', 'ma');
    n.ct.mitglieder = n.ct.mitglieder.slice(0, 3);
    await zeigen();
    expect(da(/^Anzeigen:/)).toBe(false);
    expect(da(/Mia Berg/)).toBe(true);
  });

  it('alle Mitarbeiter haben eine Gruppe: das steht da', async () => {
    await gespeichert(mitWahl);
    await zeigen();
    anzeigen('Mitarbeiter');
    for (const wer of [/Miriam Kern/, /Tobias Mohr/, /David Lang/]) tippe(knopf(wer));
    tippe(kachel('Blau'));
    expect(screen.getByText('Alle Mitarbeiter haben eine Gruppe.')).toBeTruthy();
  });
});

describe('Gruppe „nur Mitarbeiter“', () => {
  it('ohne Planzahl; zählt bei den übrigen nicht mit; ein Teilnehmer darin „passt nicht“', async () => {
    await gespeichert(mitKueche);
    await zeigen();
    expect(kachel('Küche').textContent).toBe('Küche0 Mitarbeiter');
    const balken = (name: string) => kachel(name).querySelector('[aria-hidden="true"]');
    expect([balken('Küche'), !!balken('Rot')]).toEqual([null, true]);
    tippe(knopf(/Tobias Mohr/));
    tippe(kachel('Küche'));
    expect(kachel('Küche').textContent).toBe('Küche1 MitarbeiterTobias');
    // Drei Teilnehmer, zwei Gruppen für alle.
    expect(kachel('Rot').textContent).toBe('Rot0 von 2');

    tippe(knopf(/Mia Berg/));
    tippe(kachel('Küche'));
    expect(kachel('Küche').textContent).toBe('Küche1 MitarbeiterTobias1 passt nicht');
    expect(kachel('Rot').textContent).toBe('Rot0 von 1');
    tippe(kachel('Küche'));
    expect(knopf(/Mia Berg/).textContent).toContain('nicht „nur Mitarbeiter“');
    expect(knopf(/Tobias Mohr/).textContent).not.toContain('nicht „nur');
    // Ausgeblendete Teilnehmer: Der Hinweis sähe sonst aus, als meinte er Tobias.
    anzeigen('Mitarbeiter');
    expect(kachel('Küche').textContent).toBe('Küche1 MitarbeiterTobias');
  });
});

describe('Eingrenzen nach den Antworten der Mitarbeiter', () => {
  it('ein Knopf je gewählter Antwort, nur wer noch keine Gruppe hat; folgt der Anzeige', async () => {
    await gespeichert(mitWahl);
    await zeigen();
    menue('Suchen und eingrenzen');
    expect(da('Jungen 2')).toBe(true);
    expect(da('Mitarbeiter 1')).toBe(true);
    expect(da(/^Teilnehmer \d/)).toBe(false);
    tippe(knopf('Küche 1'));
    expect([da(/Tobias Mohr/), da(/Miriam Kern/)]).toEqual([true, false]);
    tippe(knopf(/Tobias Mohr/));
    tippe(kachel('Rot'));
    expect(da('Küche 1')).toBe(false);
    anzeigen('Mitarbeiter');
    expect([da('Jungen 2'), da('Mitarbeiter 1')]).toEqual([false, true]);
  });
});

describe('Abfragen an ChurchTools', () => {
  it('Mitarbeiter kosten keine: dieselben wie ohne Wahl, auch bei mehr Personen nur die Pakete zu 50', async () => {
    const lesen = async () => {
      const aufrufe: string[] = [];
      n.ct.vor = (a) => aufrufe.push(a.replace(/\?.*/, ''));
      await ladeEinteilung(VERANSTALTUNG, FELD);
      n.ct.vor = null;
      return aufrufe.sort();
    };
    await gespeichert((w) => w);
    // Modul und Rollen merkt sich die App beim ersten Mal.
    await lesen();
    const ohne = await lesen();
    await gespeichert(mitWahl);
    expect(await lesen()).toEqual(ohne);
    expect(ohne.filter((a) => a.endsWith('/members'))).toHaveLength(1);
    expect(ohne.filter((a) => a.endsWith('/persons'))).toHaveLength(1);

    for (let id = 100; id < 160; id++)
      n.ct.mitglieder.push(mitglied(id, { [FRAGE]: als.Mitarbeiter }));
    expect(await lesen()).toEqual([...ohne, 'GET /persons'].sort());
  });
});
