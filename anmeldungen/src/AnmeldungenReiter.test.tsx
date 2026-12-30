// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { AnmeldungenReiter, type MitgliederZustand } from './AnmeldungenReiter';
import type { Mail, NachrueckPlan } from '@shared/anmeldung/bewegung';
import type { Bedingung } from '@shared/anmeldung/bedingungen';
import { MailAnsicht, MailKnoepfe } from './AnmeldungAktion';
import { fertigHinweis } from './anmeldungText';
import { fensterKnoepfe } from '@ui/fenster/fenster.testutil';
import * as Z from './zahlung';
import * as B from './bewegung';
import * as H from './vonHand';
import * as P from '@ui/ct/personen';
import * as M from './mitglieder';
import * as R from './rundmail';
import * as E from './einrichten';
import * as T from '@ui/teilen/sharePdf';
import * as LP from '@ui/teilen/listenPdf';
import {
  FELDER,
  PERSONEN,
  STICHTAG,
  absage,
  dazu,
  e,
  mitglieder,
  stand,
} from '@shared/anmeldung/liste.testdaten';
import { mitgliederstandAus } from '@shared/anmeldung/liste';
import { antworten } from '@shared/anmeldung/senden.testdaten';
import { EMPFOHLEN } from '@shared/anmeldung/baukasten';
import type { Feld } from '@shared/anmeldung/formular';
import { ansichtDruckSpalten } from '@shared/anmeldung/ansichten';
import { druckWahlFuer, teilnehmerSpalten } from '@shared/anmeldung/druckliste';
import {
  istAntwortSpalte,
  namensSpalten,
  sichtbareSpalten,
  spaltenKatalog,
  spaltenWahl,
  wahlAusSpalten,
} from '@shared/anmeldung/tabelle';

vi.mock('./zahlung', () => ({
  zahlungSpeichern: vi.fn().mockResolvedValue(undefined),
  betragAendern: vi.fn().mockResolvedValue(undefined),
  betragWiederherstellen: vi.fn().mockResolvedValue(undefined),
}));
const zm = vi.mocked(Z);
vi.mock('./bewegung', () => ({
  // Alle aus dem Plan sind nachgerückt.
  nachrueckenLassen: vi.fn(async (_id: number, _e: unknown, plan: NachrueckPlan) => ({
    fertig: [plan, ...plan.weitere],
    abbruch: null,
  })),
  absagenLassen: vi.fn(),
}));
const bm = vi.mocked(B);
vi.mock('./vonHand', () => ({
  gleichNamige: vi.fn(),
  meinName: vi.fn(),
  vonHandAnmelden: vi.fn(),
  GibtEsSchon: class extends Error {},
}));
const hm = vi.mocked(H);
// Die Suche selbst kommt aus dem Baustein (`ui/bedienung/PersonenSuche` → `ui/ct/personen`).
vi.mock('@ui/ct/personen', () => ({ personenSuchen: vi.fn() }));
const pm = vi.mocked(P);
vi.mock('./mitglieder', () => ({ gruppenfelderLaden: vi.fn() }));
// Das PDF der Druckliste wird echt gebaut – nur das Scheitern stellt ein Test ein.
vi.mock('@ui/teilen/listenPdf', async (original) => {
  const echt = await original<typeof import('@ui/teilen/listenPdf')>();
  return { ...echt, listenPdf: vi.fn(echt.listenPdf) };
});
vi.mock('./rundmail', () => ({
  platzhalterLaden: vi.fn(),
  vorschauLaden: vi.fn(),
  rundmailSenden: vi.fn(),
  UnklarObVerschickt: class extends Error {},
}));
const rm = vi.mocked(R);
vi.mock('./einrichten', async (original) => ({
  ...(await original<typeof import('./einrichten')>()),
  aendereEinstellungen: vi.fn().mockResolvedValue(undefined),
}));
const em = vi.mocked(E);
vi.mock('@ui/teilen/sharePdf', () => ({ sharePdf: vi.fn(), downloadPdf: vi.fn() }));
const tm = vi.mocked(T);
const mm = vi.mocked(M);

/**
 * Reiter „Anmeldungen“ (A7-1, Zahlung A7-2). Die Daten kommen aus dem, was das Formular schreibt (`liste.testdaten.ts`); gerechnet
 * wird in `shared/anmeldung/liste.ts` (dort getestet) – hier nur, was man sieht und anklickt.
 */
function zeigen(
  zustand: MitgliederZustand | null,
  max: number | null = 10,
  entwurf = false,
  darf = true,
  mitBestaetigung = false,
  startRundmail = false,
  einst = e(),
  startOffen: string | null = null,
  warteliste = true,
) {
  const onNeuLaden = vi.fn();
  const onGespeichert = vi.fn();
  render(
    <AnmeldungenReiter
      id={165}
      veranstaltung="Kinderfreizeit"
      e={einst}
      maxPlaetze={max}
      warteliste={warteliste}
      anmeldeschluss={null}
      entwurf={entwurf}
      zustand={zustand}
      stichtag={STICHTAG}
      heute="2026-10-19"
      darf={darf}
      zahlarten={['Überweisung', 'Bar']}
      onNeuLaden={onNeuLaden}
      onGespeichert={onGespeichert}
      mitBestaetigung={mitBestaetigung}
      startRundmail={startRundmail}
      startOffen={startOffen}
    />,
  );
  return Object.assign(onNeuLaden, { onGespeichert });
}
/** Die Spaltenköpfe ohne die schmale Nadel-Spalte vorn (U2-4). */
const spaltenKoepfe = () =>
  screen.getAllByRole('columnheader').filter((k) => k.getAttribute('aria-label') !== 'Angeheftet');
/** Die Zeile der Tabelle zu einem Namen (U2-1: der Name ist der Knopf, die Zeile drumherum). */
const zeile = (name: string) => screen.getByRole('button', { name }).closest('tr')!;
const fertig = (
  roh = mitglieder('AAAAAA', [true, false], 10),
  verlauf = [dazu(10, '2026-10-17')],
) => ({ art: 'fertig', stand: { ...stand(roh, verlauf), verlaufGekuerzt: false } }) as const;

/** Einen Eintrag des „⋯“-Menüs der Liste wählen (B7: Spalten, Druckliste, Rundmail liegen dort). */
const menuPunkt = (name: string) => {
  fireEvent.click(screen.getByRole('button', { name: 'Mehr zur Liste' }));
  fireEvent.click(screen.getByRole('menuitem', { name }));
};

describe('Reiter Anmeldungen', () => {
  // Die Zahlen (Plätze, Warteliste, Zahlung offen) stehen seit U1 oben auf der Seite – getestet in `Einstieg.test.tsx`.
  it('eine Zeile je Anmeldung; „frei, aber jemand wartet“ steht nur im Reiter Warteliste (U2-1)', () => {
    zeigen(fertig());
    expect(screen.queryByText('1 von 10')).toBeNull();
    expect(zeile('Maria Beispiel').textContent).toMatch(
      /Maria Beispiel.*AAAAAA.*Jonas 9.*Lena 7.*Warteliste 1.*6,00 €.*offen/s,
    );
    // Unter „Alle“ kein Hinweis mehr – er stand vorher dreimal (Kachel, Nachprüfung, über der Liste).
    expect(screen.queryByText(/Als Nächste wartet/)).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: /^Warteliste/ }));
    expect(screen.getByText(/9 Plätze frei – 1 wartet\./)).toBeTruthy();
    expect(screen.getByText(/Als Nächste wartet Lena Beispiel \(seit 17\.10\.\)/)).toBeTruthy();
  });

  it('alle warten (das Formular schreibt „0,00 €“) → „Betrag beim Nachrücken“ statt „0,00 €“', () => {
    zeigen(fertig(mitglieder('AAAAAA', [false, false], 10)));
    expect(zeile('Maria Beispiel').textContent).toMatch(/beim Nachrücken/);
    expect(zeile('Maria Beispiel').textContent).not.toMatch(/0,00 €/);
  });

  it('kein Hinweis, wenn niemand wartet oder alles voll ist', () => {
    zeigen(fertig(mitglieder('AAAAAA', [true, true], 10)));
    fireEvent.click(screen.getByRole('button', { name: /^Warteliste/ }));
    expect(screen.queryByText(/warten?\./)).toBeNull();
    cleanup();
    // Voll (1 von 1), eine wartet – ChurchTools hat recht, niemand kann nachrücken.
    zeigen(fertig(), 1);
    fireEvent.click(screen.getByRole('button', { name: /^Warteliste/ }));
    expect(zeile('Maria Beispiel')).toBeTruthy();
    expect(screen.queryByText(/Als Nächste wartet/)).toBeNull();
  });

  it('Klick öffnet das Fenster: einmal oben mit Unterschrift, je Person die Antworten', () => {
    zeigen(fertig());
    fireEvent.click(screen.getByRole('button', { name: /Maria Beispiel/ }));
    expect(screen.getByText('Für die ganze Anmeldung · gilt für Jonas, Lena')).toBeTruthy();
    expect(screen.getByRole('img', { name: 'Unterschrift' })).toBeTruthy();
    // Die Unterschrift steht auch als Spalte in der Tabelle – hier die im Fenster.
    expect(
      within(screen.getByRole('dialog')).getByText('✓ Maria Beispiel, 17.10.2026'),
    ).toBeTruthy();
    expect(screen.getByText('Jonas Beispiel, 9')).toBeTruthy();
    expect(screen.getByText('Nüsse')).toBeTruthy();
    expect(screen.getAllByText('Warteliste 1').length).toBeGreaterThan(0);
    // Fenster wie ChurchTools (E6-O F4): nur das X (seit 02.11.2026 ohne „Schließen“ unten) – nichts zum Abbrechen.
    expect(fensterKnoepfe()[0]).toBe('Fenster schließen');
    expect(fensterKnoepfe()).not.toContain('Schließen');
    expect(fensterKnoepfe()).not.toContain('Abbrechen');
    fireEvent.click(screen.getByRole('button', { name: 'Fenster schließen' }));
    expect(screen.queryByText(/Für die ganze Anmeldung/)).toBeNull();
  });

  it('im Fenster je Person: Platz oder Warteliste, Link zur Person in ChurchTools; Abgesagte mit Grund', () => {
    zeigen(fertig());
    fireEvent.click(screen.getByRole('button', { name: /Maria Beispiel/ }));
    const fenster = within(screen.getByRole('dialog'));
    expect(fenster.getByText('hat einen Platz')).toBeTruthy();
    expect(fenster.getByText('Warteliste 1')).toBeTruthy();
    const links = fenster.getAllByRole('link', { name: 'In ChurchTools' });
    expect(links).toHaveLength(2);
    for (const l of links)
      expect(l.getAttribute('href')).toMatch(/\/\?q=churchdb#PersonView\/searchEntry:%23\d+\/$/);
    cleanup();
    const [jonas, lena] = mitglieder('AAAAAA', [true, false], 10);
    zeigen(fertig([lena], [absage(jonas, '2026-10-18', 10)]));
    fireEvent.click(screen.getByRole('button', { name: /Maria Beispiel/ }));
    expect(
      within(screen.getByRole('dialog')).getByText(
        /Jonas Beispiel – am 18\.10\. selbst abgesagt \(Link in der Mail\)/,
      ),
    ).toBeTruthy();
  });

  it('Filter Warteliste, Abgesagt und Suche', () => {
    const [jonas, lena] = mitglieder('AAAAAA', [true, false], 10);
    zeigen(fertig([lena], [absage(jonas, '2026-10-18', 10)]));
    fireEvent.click(screen.getByRole('button', { name: /^Warteliste/ }));
    // Eine Zeile je Anmeldung, mit dem Warteplatz als Spalte.
    expect(screen.getByRole('columnheader', { name: 'Warteplatz' })).toBeTruthy();
    expect(zeile('Maria Beispiel').textContent).toMatch(/Lena 7.*Warteliste 1/);
    fireEvent.click(screen.getByRole('button', { name: /^Abgesagt/ }));
    const ab = zeile('Jonas Beispiel');
    expect(within(ab).getByText(/am 18\.10\. selbst abgesagt/)).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: /^Alle/ }));
    fireEvent.change(screen.getByRole('searchbox', { name: 'Name suchen' }), {
      target: { value: 'xyz' },
    });
    expect(screen.getByText('Niemand mit „xyz“ gefunden.')).toBeTruthy();
  });

  it('Entwurf, ohne Recht, Fehler mit „Nochmal“', () => {
    zeigen(null, 10, true);
    expect(screen.getByText('Noch keine Anmeldungen.')).toBeTruthy();
    cleanup();
    zeigen({ art: 'verboten' });
    expect(screen.getByText(/Mitglieder dieser Gruppe sehen darf/)).toBeTruthy();
    cleanup();
    const neu = zeigen({ art: 'fehler', text: 'ChurchTools antwortet gerade nicht.' });
    fireEvent.click(screen.getByRole('button', { name: 'Nochmal' }));
    expect(neu).toHaveBeenCalled();
  });
});

describe('„⋯“-Menü der Liste (B7, E24)', () => {
  beforeEach(() => {
    rm.platzhalterLaden.mockResolvedValue(new Map());
  });
  const ohneMenue = () => expect(screen.queryByRole('menu')).toBeNull();
  const punkte = () => {
    fireEvent.click(screen.getByRole('button', { name: 'Mehr zur Liste' }));
    const namen = screen.getAllByRole('menuitem').map((x) => x.textContent);
    fireEvent.click(screen.getByRole('button', { name: 'Mehr zur Liste' }));
    return namen;
  };

  // Jeder Eintrag einzeln (Lehre 05.08.2026): erst geht das Menü zu, dann öffnet sich das Fenster – nicht umgekehrt.
  for (const [name, fenster] of [
    ['Spalten', /Spalten/],
    ['Druckliste', /Druckliste/],
    ['Rundmail', /Rundmail/],
  ] as const)
    it(`„${name}“ öffnet sein Fenster und schließt das Menü`, () => {
      zeigen(fertig());
      menuPunkt(name);
      ohneMenue();
      expect(screen.getByRole('dialog', { name: fenster })).toBeTruthy();
    });

  it('„Von Hand“ ist der eine grüne Knopf, kein Eintrag im Menü; die Leiste hat keinen blauen Knopf', () => {
    zeigen(fertig());
    expect(punkte()).toEqual(['Spalten', 'Druckliste', 'Als Excel herunterladen', 'Rundmail']);
    expect(screen.getByRole('button', { name: 'Von Hand' })).toBeTruthy();
  });

  it('„Von Hand“ am Handy (R3): das schwebende Plus statt des grünen Quadrats', () => {
    try {
      vi.stubGlobal('matchMedia', (q: string) => ({
        matches: q.includes('max-width'),
        media: q,
        addEventListener: () => {},
        removeEventListener: () => {},
      }));
      zeigen(fertig());
      const plus = screen.getByRole('button', { name: 'Von Hand' });
      expect(plus.className).toMatch(/plus/);
      expect(plus.className).not.toMatch(/(^|[\s_])neu([\s_]|$)/);
      fireEvent.click(plus);
      expect(screen.getByRole('dialog')).toBeTruthy();
    } finally {
      vi.unstubAllGlobals();
    }
  });

  it('„Von Hand“ am Handy ohne Recht: auch kein Plus', () => {
    try {
      vi.stubGlobal('matchMedia', (q: string) => ({
        matches: q.includes('max-width'),
        media: q,
        addEventListener: () => {},
        removeEventListener: () => {},
      }));
      zeigen(fertig(), 10, false, false);
      expect(screen.queryByRole('button', { name: 'Von Hand' })).toBeNull();
    } finally {
      vi.unstubAllGlobals();
    }
  });

  it('ohne Recht: kein „Von Hand“, kein „Rundmail“ – Spalten und Druckliste bleiben', () => {
    zeigen(fertig(), 10, false, false);
    expect(screen.queryByRole('button', { name: 'Von Hand' })).toBeNull();
    expect(punkte()).toEqual(['Spalten', 'Druckliste', 'Als Excel herunterladen']);
  });

  it('ohne Anmeldungen: kein Menü, wo nichts zu tun ist', () => {
    zeigen(fertig([], []));
    expect(screen.queryByRole('button', { name: 'Mehr zur Liste' })).toBeNull();
  });
});

describe('Tabelle (U2-1)', () => {
  const zwei = () =>
    fertig(
      [...mitglieder('AAAAAA', [true, true], 10), ...mitglieder('BBBBBB', [true, false], 20)],
      [dazu(10, '2026-10-17'), dazu(20, '2026-10-18')],
    );
  const nummern = () =>
    screen
      .getAllByRole('row')
      .map((r) => /[A-Z]{6}/.exec(r.textContent ?? '')?.[0])
      .filter(Boolean);

  it('Reiter mit der Zahl ihrer Zeilen; Spalten mit den Fragen der Anmeldung; Summenzeile', () => {
    zeigen(zwei());
    expect(screen.getByRole('button', { name: 'Alle 2' })).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Zahlung offen 2' })).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Warteliste 1' })).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Abgesagt 0' })).toBeTruthy();
    const kopf = spaltenKoepfe().map((k) => k.textContent);
    expect(kopf.slice(0, 3)).toEqual(['Name', 'Nr.', 'Personen']);
    expect(kopf).toContain('Telefon');
    expect(kopf.slice(-3)).toEqual(['Betrag', 'Bezahlt', 'Angemeldet am']);
    // Lange Fragen sind auf zwei Zeilen gekürzt – ganz stehen sie beim Darüberfahren (echte Prüfung U2-1).
    for (const k of spaltenKoepfe()) expect(k.getAttribute('title')).toBe(k.textContent);
    // Druckliste und Rundmail liegen im „⋯“-Menü (B7), jeder Eintrag mit Linien-Symbol und Wort.
    fireEvent.click(screen.getByRole('button', { name: 'Mehr zur Liste' }));
    for (const name of ['Spalten', 'Druckliste', 'Als Excel herunterladen', 'Rundmail'])
      expect(screen.getByRole('menuitem', { name }).querySelector('svg')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Mehr zur Liste' }));
    const summe = screen.getAllByRole('row').at(-1)!.textContent;
    expect(summe).toMatch(/^2 Anmeldungen/);
    expect(summe).toMatch(/3 Personen\+ 1 auf der Warteliste/);
    expect(summe).toMatch(/2 ausgefüllt/);
    expect(summe).toMatch(/18,00 €18,00 € offen · 0,00 € eingegangen/);
  });

  it('Spaltenkopf sortiert: auf, ab, wieder nach Anmeldetag; ein anderer Reiter beginnt ohne Wahl', () => {
    zeigen(zwei());
    expect(nummern()).toEqual(['AAAAAA', 'BBBBBB']);
    const personen = () => screen.getByRole('columnheader', { name: /Personen/ });
    fireEvent.click(within(personen()).getByRole('button', { name: 'Personen' }));
    expect(personen().getAttribute('aria-sort')).toBe('ascending');
    expect(nummern()).toEqual(['BBBBBB', 'AAAAAA']);
    fireEvent.click(within(personen()).getByRole('button', { name: 'Personen' }));
    expect(personen().getAttribute('aria-sort')).toBe('descending');
    expect(nummern()).toEqual(['AAAAAA', 'BBBBBB']);
    fireEvent.click(within(personen()).getByRole('button', { name: 'Personen' }));
    expect(personen().getAttribute('aria-sort')).toBeNull();
    fireEvent.click(within(personen()).getByRole('button', { name: 'Personen' }));
    fireEvent.click(screen.getByRole('button', { name: /^Zahlung offen/ }));
    expect(personen().getAttribute('aria-sort')).toBeNull();
  });

  it('ein Klick in die Zeile (nicht nur auf den Namen) öffnet die Anmeldung', () => {
    zeigen(fertig());
    fireEvent.click(within(zeile('Maria Beispiel')).getByText('AAAAAA'));
    expect(screen.getByText('Für die ganze Anmeldung · gilt für Jonas, Lena')).toBeTruthy();
  });

  it('Abgesagt: „Zurückholen“ nur mit Recht; die Suche findet auch Absagen', () => {
    const [jonas, lena] = mitglieder('AAAAAA', [true, false], 10);
    zeigen(fertig([lena], [absage(jonas, '2026-10-18', 10)]));
    fireEvent.click(screen.getByRole('button', { name: /^Abgesagt/ }));
    expect(zeile('Jonas Beispiel').textContent).toMatch(/Zurückholen$/);
    fireEvent.change(screen.getByRole('searchbox', { name: 'Name suchen' }), {
      target: { value: 'lena' },
    });
    expect(screen.getByText('Niemand mit „lena“ gefunden.')).toBeTruthy();
    cleanup();
    zeigen(fertig([lena], [absage(jonas, '2026-10-18', 10)]), 10, false, false);
    fireEvent.click(screen.getByRole('button', { name: /^Abgesagt/ }));
    expect(screen.getByText('Jonas Beispiel').closest('tr')!.textContent).not.toMatch(
      /Zurückholen/,
    );
  });
});

describe('Je Person (U2-2)', () => {
  const jePerson = () => fireEvent.click(screen.getByRole('button', { name: 'Je Person' }));
  const personen = () =>
    within(screen.getByRole('table', { name: 'Personen' }))
      .getAllByRole('row')
      .slice(1, -1)
      .map((r) => r.textContent);

  it('Umschalter: eine Zeile je Person, Reiter zählen Personen, Summe zählt Personen mit Platz', () => {
    zeigen(fertig());
    expect(screen.getByRole('button', { name: 'Je Anmeldung' }).getAttribute('aria-pressed')).toBe(
      'true',
    );
    jePerson();
    expect(screen.queryByRole('table', { name: 'Anmeldungen' })).toBeNull();
    expect(screen.getByRole('button', { name: 'Alle 2' })).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Warteliste 1' })).toBeTruthy();
    const kopf = spaltenKoepfe().map((k) => k.textContent);
    expect(kopf.slice(0, 4)).toEqual(['Vorname', 'Nachname', 'Status', 'Alter']);
    expect(kopf.slice(-2)).toEqual(['Betrag der Anmeldung', 'Bezahlt']);
    expect(personen()).toEqual([
      expect.stringMatching(/^JonasBeispielPlatz9.*AAAAAA.*6,00 €offen$/),
      expect.stringMatching(/^LenaBeispielWarteliste 17.*AAAAAA.*6,00 €offen$/),
    ]);
    const summe = screen.getAllByRole('row').at(-1)!.textContent;
    expect(summe).toMatch(/^1 Person\+ 1 auf der Warteliste/);
    // Der Betrag steht bei beiden Personen – gezählt wird er einmal.
    expect(summe).toMatch(/6,00 €6,00 € offen · 0,00 € eingegangen/);
  });

  it('Klick auf eine Person öffnet ihre Anmeldung; Warteliste je Person nach Warteplatz', () => {
    zeigen(fertig());
    jePerson();
    fireEvent.click(screen.getByRole('button', { name: 'Lena' }));
    expect(screen.getByText('Für die ganze Anmeldung · gilt für Jonas, Lena')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Fenster schließen' }));
    fireEvent.click(screen.getByRole('button', { name: /^Warteliste/ }));
    expect(screen.getByRole('columnheader', { name: 'Warteplatz' })).toBeTruthy();
    expect(personen()).toEqual([expect.stringMatching(/^LenaBeispiel1Warteliste 1/)]);
  });

  it('Umschalten setzt die Sortierung zurück; bei „Abgesagt“ kein Umschalter (Absagen sind je Person)', () => {
    zeigen(fertig());
    jePerson();
    const alter = () => screen.getByRole('columnheader', { name: /Alter/ });
    fireEvent.click(within(alter()).getByRole('button', { name: 'Alter' }));
    expect(personen()[0]).toMatch(/^Lena/);
    fireEvent.click(screen.getByRole('button', { name: 'Je Anmeldung' }));
    jePerson();
    expect(alter().getAttribute('aria-sort')).toBeNull();
    expect(personen()[0]).toMatch(/^Jonas/);
    fireEvent.click(screen.getByRole('button', { name: /^Abgesagt/ }));
    expect(screen.queryByRole('button', { name: 'Je Person' })).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: /^Alle/ }));
    // Die Wahl bleibt beim Reiterwechsel.
    expect(screen.getByRole('table', { name: 'Personen' })).toBeTruthy();
  });

  it('Einzelpersonen: kein Umschalter – jede Anmeldung ist genau eine Person (Alwins Test 10.12.2026)', () => {
    const einzeln = e();
    einzeln.wer = 'einzeln';
    zeigen(fertig(), 10, false, true, false, false, einzeln);
    expect(screen.queryByRole('button', { name: 'Je Person' })).toBeNull();
    expect(screen.queryByRole('button', { name: 'Je Anmeldung' })).toBeNull();
  });

  it('Suche je Person: nach dem Namen der Person oder der Anmeldung', () => {
    zeigen(fertig());
    jePerson();
    fireEvent.change(screen.getByRole('searchbox', { name: 'Name suchen' }), {
      target: { value: 'lena' },
    });
    expect(personen()).toEqual([expect.stringMatching(/^Lena/)]);
    fireEvent.change(screen.getByRole('searchbox', { name: 'Name suchen' }), {
      target: { value: 'maria' },
    });
    expect(personen()).toHaveLength(2);
  });
});

describe('Zahlung im Fenster (A7-2)', () => {
  const oeffnen = () => fireEvent.click(screen.getByRole('button', { name: /Maria Beispiel/ }));

  it('als bezahlt markieren: Zahlart wählen, bei der ersten Person, mit „Rückgängig“', async () => {
    const z = zeigen(fertig(mitglieder('AAAAAA', [true, true], 10)));
    oeffnen();
    fireEvent.click(screen.getByRole('button', { name: 'Bar' }));
    fireEvent.click(screen.getByRole('button', { name: 'Als bezahlt markieren' }));
    await waitFor(() => expect(z.onGespeichert).toHaveBeenCalled());
    expect(zm.zahlungSpeichern).toHaveBeenCalledWith(165, 10, {
      bezahlt: true,
      am: '2026-10-19',
      zahlart: 'Bar',
    });
    // „Rückgängig“ im Fenster selbst (Alwin, 19.10.2026) – nicht in der Leiste hinter dem Fenster.
    const zeile = screen.getByRole('status');
    expect(zeile.textContent).toMatch(/^Maria Beispiel: als bezahlt markiert \(Bar\)\./);
    fireEvent.click(within(zeile).getByRole('button', { name: 'Rückgängig' }));
    expect(await within(zeile).findByText('Rückgängig gemacht.')).toBeTruthy();
    expect(zm.zahlungSpeichern).toHaveBeenLastCalledWith(165, 10, {
      bezahlt: false,
      am: null,
      zahlart: null,
    });
    expect(z.onGespeichert).toHaveBeenCalledTimes(2);
    // Fenster zu und wieder auf → keine alte Änderung mehr.
    fireEvent.click(screen.getByRole('button', { name: 'Fenster schließen' }));
    oeffnen();
    expect(screen.queryByRole('status')).toBeNull();
  });

  it('bezahlt → Anzeige mit Zahlart, „Zurücksetzen“; in der Liste „✓ Bar“', async () => {
    const z = zeigen(fertig(mitglieder('AAAAAA', [true, true], 10, { bezahlt: true })));
    expect(zeile('Maria Beispiel').textContent).toMatch(/✓ Bar 18\.10\./);
    oeffnen();
    expect(screen.getByText('✓ bezahlt am 18.10.2026 · Bar')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Zurücksetzen' }));
    await waitFor(() => expect(z.onGespeichert).toHaveBeenCalled());
    expect(zm.zahlungSpeichern).toHaveBeenCalledWith(165, 10, {
      bezahlt: false,
      am: null,
      zahlart: null,
    });
  });

  it('Betrag ändern: nur ein gültiger, anderer Betrag; Rückgängig schreibt den alten zurück', async () => {
    const z = zeigen(fertig(mitglieder('AAAAAA', [true, true], 10)));
    oeffnen();
    fireEvent.click(screen.getByRole('button', { name: 'Betrag ändern' }));
    const feld = screen.getByLabelText('Neuer Betrag');
    const speichern = () => screen.getByRole('button', { name: 'Speichern' });
    expect(speichern()).toHaveProperty('disabled', true);
    fireEvent.change(feld, { target: { value: 'zehn' } });
    expect(screen.getByText(/Bitte einen Betrag/)).toBeTruthy();
    fireEvent.change(feld, { target: { value: '10' } });
    fireEvent.click(speichern());
    await waitFor(() => expect(z.onGespeichert).toHaveBeenCalled());
    expect(zm.betragAendern).toHaveBeenCalledWith(
      165,
      10,
      1000,
      expect.stringMatching(/Gesamt: 12,00 €$/),
      '2026-10-19',
    );
    fireEvent.click(within(screen.getByRole('status')).getByRole('button', { name: 'Rückgängig' }));
    await waitFor(() => expect(zm.betragWiederherstellen).toHaveBeenCalled());
    expect(zm.betragWiederherstellen).toHaveBeenCalledWith(165, 10, {
      betrag: '12,00 €',
      aufschluesselung: expect.stringMatching(/Gesamt: 12,00 €$/),
    });
  });

  it('ohne Recht nur Anzeige; erste Person abgesagt → nichts zum Klicken', () => {
    zeigen(fertig(mitglieder('AAAAAA', [true, true], 10)), 10, false, false);
    oeffnen();
    expect(screen.getByText('Noch nicht bezahlt.')).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Als bezahlt markieren' })).toBeNull();
    expect(screen.queryByRole('button', { name: 'Betrag ändern' })).toBeNull();
    cleanup();
    const [jonas, lena] = mitglieder('AAAAAA', [true, true], 10);
    zeigen(fertig([lena], [absage(jonas, '2026-10-18', 10)]));
    oeffnen();
    expect(
      screen.getByText(/hat selbst abgesagt \(Link in der Mail\)\. Ändern geht hier nicht mehr/),
    ).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Betrag ändern' })).toBeNull();
  });
});

describe('Nachrücken und Absagen (A7-3)', () => {
  // Wie Chrome 152: `scrollIntoView` gibt ein Promise zurück (jsdom kennt es gar nicht). Stand das als Rückgabe in einem
  // Effekt, hielt React es für die Aufräum-Funktion – „Mail schreiben“ ließ die Zeile verschwinden, die Seite wurde weiß.
  beforeEach(() => {
    Element.prototype.scrollIntoView = () => Promise.resolve() as unknown as void;
  });
  afterEach(() => {
    delete (Element.prototype as { scrollIntoView?: unknown }).scrollIntoView;
  });
  const oeffnen = () => fireEvent.click(screen.getByRole('button', { name: /Maria Beispiel/ }));
  const karte = (text: string) => screen.getByText(text).closest('div')!.parentElement!;

  it('Nachrücken: Rückfrage mit eigener Zahlung, danach „Mail schreiben“, aber kein Rückgängig', async () => {
    const z = zeigen(fertig());
    oeffnen();
    fireEvent.click(
      within(karte('Lena Beispiel, 7')).getByRole('button', { name: 'Nachrücken lassen' }),
    );
    expect(screen.getByText('Lena Beispiel nachrücken lassen?')).toBeTruthy();
    expect(screen.getByText('Neue Zahlung für Lena').nextSibling?.textContent).toBe('6,00 €');
    // Ohne eingerichtete Mails: wie gemessen nur „war erfolgreich“.
    expect(screen.getByText(/nur „Deine Anmeldung war erfolgreich“/)).toBeTruthy();
    // Fenster wie ChurchTools (E6-O F4): die Rückfrage hat ihre Knöpfe unten; ganz zu nur über das X.
    expect(fensterKnoepfe()).toEqual([
      'Zurück',
      'Fenster schließen',
      'Abbrechen',
      'Nachrücken lassen',
    ]);
    fireEvent.click(screen.getByRole('button', { name: 'Nachrücken lassen' }));
    await waitFor(() => expect(z.onGespeichert).toHaveBeenCalled());
    expect(bm.nachrueckenLassen).toHaveBeenCalledWith(
      165,
      expect.anything(),
      expect.objectContaining({
        personId: 11,
        zahlung: expect.objectContaining({ betragCent: 600 }),
      }),
    );
    const zeile = screen.getByRole('status');
    expect(zeile.textContent).toMatch(/^Lena Beispiel ist nachgerückt\./);
    expect(within(zeile).queryByRole('button', { name: 'Rückgängig' })).toBeNull();
    fireEvent.click(within(zeile).getByRole('button', { name: 'Mail schreiben' }));
    expect(screen.getByText('Kinderfreizeit: Lena hat einen Platz')).toBeTruthy();
    expect(
      screen.getByRole('link', { name: 'Im Mailprogramm öffnen' }).getAttribute('href'),
    ).toMatch(/^mailto:maria%40beispiel\.test\?subject=/);
    expect(fensterKnoepfe()).toEqual(['Zurück', 'Fenster schließen', 'Text kopieren']);
    Object.assign(navigator, { clipboard: { writeText: vi.fn().mockResolvedValue(undefined) } });
    fireEvent.click(screen.getByRole('button', { name: 'Text kopieren' }));
    expect(await screen.findByText('Kopiert.')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Zurück' }));
    expect(fensterKnoepfe()).not.toContain('Schließen');
    // „Kopiert.“ gehört zu dieser einen Mail – wer sie noch einmal öffnet, sieht es nicht mehr.
    fireEvent.click(
      within(screen.getByRole('status')).getByRole('button', { name: 'Mail schreiben' }),
    );
    expect(screen.queryByText('Kopiert.')).toBeNull();
  });

  it('der Knopf im Hinweis oben öffnet gleich die Rückfrage; voll → fragt nach der Grenze', () => {
    zeigen(fertig());
    fireEvent.click(screen.getByRole('button', { name: /^Warteliste/ }));
    fireEvent.click(screen.getByRole('button', { name: 'Lena nachrücken lassen' }));
    expect(screen.getByText('Lena Beispiel nachrücken lassen?')).toBeTruthy();
    cleanup();
    zeigen(fertig(), 1);
    oeffnen();
    fireEvent.click(
      within(karte('Lena Beispiel, 7')).getByRole('button', { name: 'Nachrücken lassen' }),
    );
    expect(screen.getByText('Grenze von 1 auf 2 Plätze anheben?')).toBeTruthy();
    expect(screen.getByText('Plätze').nextSibling?.textContent).toBe('1 von 1 → 2 von 2');
    // Nein: zurück in die Anmeldung, geschrieben wird nichts.
    bm.nachrueckenLassen.mockClear();
    fireEvent.click(screen.getByRole('button', { name: 'Abbrechen' }));
    expect(bm.nachrueckenLassen).not.toHaveBeenCalled();
    fireEvent.click(
      within(karte('Lena Beispiel, 7')).getByRole('button', { name: 'Nachrücken lassen' }),
    );
    fireEvent.click(screen.getByRole('button', { name: 'Ja, anheben und nachrücken' }));
    expect(bm.nachrueckenLassen.mock.calls[0][2].anheben).toEqual({ personen: { von: 1, auf: 2 } });
  });

  it('Alle nachrücken lassen: im Hinweis und im Fenster, eine Rückfrage, eine Mail für alle', async () => {
    const z = zeigen(fertig(mitglieder('AAAAAA', [false, false], 10)));
    fireEvent.click(screen.getByRole('button', { name: /^Warteliste/ }));
    fireEvent.click(screen.getByRole('button', { name: 'Alle 2 nachrücken lassen' }));
    expect(screen.getByText('Alle 2 nachrücken lassen?')).toBeTruthy();
    expect(screen.getByText('Zahlung der Anmeldung').nextSibling?.textContent).toBe('12,00 €');
    expect(screen.getByText(/eine Mail für alle zusammen/)).toBeTruthy();
    // Einzeln geht es weiter – und das Fenster bietet beides an.
    fireEvent.click(screen.getByRole('button', { name: 'Abbrechen' }));
    expect(screen.getAllByRole('button', { name: 'Nachrücken lassen' })).toHaveLength(2);
    const fenster = within(screen.getByRole('dialog'));
    fireEvent.click(fenster.getByRole('button', { name: 'Alle 2 nachrücken lassen' }));
    fireEvent.click(screen.getByRole('button', { name: 'Nachrücken lassen' }));
    await waitFor(() => expect(z.onGespeichert).toHaveBeenCalled());
    const zeile = screen.getByRole('status');
    expect(zeile.textContent).toMatch(/^Jonas Beispiel und Lena Beispiel sind nachgerückt\./);
    fireEvent.click(within(zeile).getByRole('button', { name: 'Mail schreiben' }));
    expect(screen.getByText('Kinderfreizeit: Jonas und Lena haben einen Platz')).toBeTruthy();
  });

  it('wartet nur eine Person der Anmeldung, gibt es „Alle“ nicht', () => {
    zeigen(fertig());
    fireEvent.click(screen.getByRole('button', { name: /^Warteliste/ }));
    oeffnen();
    expect(screen.queryByRole('button', { name: /^Alle \d nachrücken/ })).toBeNull();
  });

  it('Alle nachrücken, mittendrin abgebrochen: Das Fenster nennt, wer einen Platz hat und wer wartet', async () => {
    bm.nachrueckenLassen.mockImplementationOnce(async (_id, _e, plan) => ({
      fertig: [plan],
      abbruch: { fehler: new Error('Netz'), betragPruefen: true },
    }));
    const z = zeigen(fertig(mitglieder('AAAAAA', [false, false], 10)));
    oeffnen();
    fireEvent.click(screen.getByRole('button', { name: 'Alle 2 nachrücken lassen' }));
    fireEvent.click(screen.getByRole('button', { name: 'Nachrücken lassen' }));
    await waitFor(() => expect(z.onGespeichert).toHaveBeenCalled());
    const zeile = screen.getByRole('status');
    expect(zeile.textContent).toMatch(
      /^Jonas Beispiel hat einen Platz\. Lena Beispiel wartet noch\./,
    );
    expect(screen.getByText(/Danach ging es nicht weiter/).textContent).toMatch(/bitte prüfen/);
    // Der Betrag stimmt vielleicht nicht – dann keine fertige Mail damit.
    expect(within(zeile).queryByRole('button', { name: 'Mail schreiben' })).toBeNull();
  });

  it('voll nach Anmeldungen: Der Hinweis bleibt, solange der Rest einer Familie wartet – mit der passenden Person', () => {
    const x = { ...e(), begrenzung: { anmeldungen: 1, personen: null } };
    const fremd = mitglieder('BBBBBB', [false, false], 20).slice(0, 1);
    const familie = mitglieder('AAAAAA', [true, false], 10);
    familie[1].waitinglistPosition = 2;
    zeigen(fertig([...fremd, ...familie]), 1, false, true, false, false, x);
    fireEvent.click(screen.getByRole('button', { name: /^Warteliste/ }));
    expect(screen.getByText(/Rest einer Anmeldung wartet – 2 warten\./)).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Lena nachrücken lassen' }));
    expect(screen.getByText('Lena Beispiel nachrücken lassen?')).toBeTruthy();
    expect(screen.queryByText(/anheben\?/)).toBeNull();
    cleanup();
    // Wartet nur noch die fremde Anmeldung, ist es wirklich voll: kein Hinweis.
    familie[1].groupMemberStatus = 'active';
    zeigen(fertig([...fremd, ...familie]), 1, false, true, false, false, x);
    fireEvent.click(screen.getByRole('button', { name: /^Warteliste/ }));
    expect(screen.queryByText(/ChurchTools lässt niemanden von selbst/)).toBeNull();
  });

  it('Absagen: Rückfrage mit neuer Zahlung, danach Rückgängig im Fenster', async () => {
    const zurueck = vi.fn().mockResolvedValue(undefined);
    bm.absagenLassen.mockResolvedValue(zurueck);
    const z = zeigen(fertig(mitglieder('AAAAAA', [true, true], 10)));
    oeffnen();
    fireEvent.click(within(karte('Lena Beispiel, 7')).getByRole('button', { name: 'Absagen' }));
    expect(screen.getByText('Lena Beispiel absagen?')).toBeTruthy();
    expect(screen.getByText('Zahlung der Anmeldung').nextSibling?.textContent).toBe(
      '12,00 € 6,00 €',
    );
    expect(fensterKnoepfe()).toEqual(['Zurück', 'Fenster schließen', 'Abbrechen', 'Ja, absagen']);
    fireEvent.click(screen.getByRole('button', { name: 'Ja, absagen' }));
    await waitFor(() => expect(z.onGespeichert).toHaveBeenCalled());
    const zeile = screen.getByRole('status');
    expect(zeile.textContent).toMatch(/^Lena Beispiel ist abgesagt\./);
    expect(within(zeile).getByRole('button', { name: 'Mail schreiben' })).toBeTruthy();
    fireEvent.click(within(zeile).getByRole('button', { name: 'Rückgängig' }));
    await waitFor(() => expect(zurueck).toHaveBeenCalled());
    // Ohne eingerichtete Mails kein Hinweis auf eine zweite Bestätigung.
    expect(screen.queryByText(/schickt dabei die Bestätigung noch einmal/)).toBeNull();
  });

  it('Absagen mit Betrag von Hand: fragt nach dem Nachlass, „behalten“ ist vorgewählt, und schreibt die Antwort', async () => {
    bm.absagenLassen.mockResolvedValue(vi.fn());
    const x = e();
    const roh = mitglieder('AAAAAA', [true, true], 10);
    for (const y of roh[0].fields!) {
      if (Number(y.id) === x.ctFelder.betrag) y.value = '8,00 €';
      if (Number(y.id) === x.ctFelder.aufschluesselung)
        y.value = `${y.value as string}\nVon Hand geändert am 19.10.2026: 8,00 €`;
    }
    zeigen(fertig(roh));
    oeffnen();
    fireEvent.click(within(karte('Lena Beispiel, 7')).getByRole('button', { name: 'Absagen' }));
    expect(screen.getByText(/Ihr hattet 4,00 € Nachlass gegeben/)).toBeTruthy();
    const summe = () => screen.getByText('Zahlung der Anmeldung').nextSibling?.textContent;
    expect(summe()).toBe('8,00 € 2,00 €');
    fireEvent.click(screen.getByRole('button', { name: 'Ohne Nachlass: 6,00\u00a0€' }));
    expect(summe()).toBe('8,00 € 6,00 €');
    // Abbrechen und noch einmal öffnen: wieder „behalten“.
    fireEvent.click(screen.getByRole('button', { name: 'Abbrechen' }));
    fireEvent.click(within(karte('Lena Beispiel, 7')).getByRole('button', { name: 'Absagen' }));
    expect(summe()).toBe('8,00 € 2,00 €');
    fireEvent.click(screen.getByRole('button', { name: 'Ohne Nachlass: 6,00\u00a0€' }));
    bm.absagenLassen.mockClear();
    fireEvent.click(screen.getByRole('button', { name: 'Ja, absagen' }));
    await waitFor(() => expect(bm.absagenLassen).toHaveBeenCalled());
    expect(bm.absagenLassen.mock.calls[0][2].haupt).toMatchObject({ betragCent: 600 });
  });

  it('Absagen mit Bestätigungsmails (A9-1): das Fenster sagt, dass „Rückgängig“ sie noch einmal schickt', async () => {
    bm.absagenLassen.mockResolvedValue(vi.fn().mockResolvedValue(undefined));
    const z = zeigen(fertig(mitglieder('AAAAAA', [true, true], 10)), 10, false, true, true);
    oeffnen();
    fireEvent.click(within(karte('Lena Beispiel, 7')).getByRole('button', { name: 'Absagen' }));
    fireEvent.click(screen.getByRole('button', { name: 'Ja, absagen' }));
    await waitFor(() => expect(z.onGespeichert).toHaveBeenCalled());
    expect(
      screen.getByText(
        '„Rückgängig“ trägt Lena wieder ein – ChurchTools schickt dabei die Bestätigung noch einmal.',
      ),
    ).toBeTruthy();
    // Eine Absage hat keinen Ablauf – „Mail schreiben“ bleibt (A9-2b).
    expect(
      within(screen.getByRole('status')).getByRole('button', { name: 'Mail schreiben' }),
    ).toBeTruthy();
    // Nach dem Rückgängigmachen ist der Satz erledigt und verschwindet (echte Prüfung 24.10.2026).
    fireEvent.click(within(screen.getByRole('status')).getByRole('button', { name: 'Rückgängig' }));
    await waitFor(() =>
      expect(screen.queryByText(/schickt dabei die Bestätigung noch einmal/)).toBeNull(),
    );
  });

  it('Nachrücken mit Bestätigungsmails (A9-1): die Rückfrage nennt die Bestätigung mit Betrag', () => {
    zeigen(fertig(), 10, false, true, true);
    oeffnen();
    fireEvent.click(
      within(karte('Lena Beispiel, 7')).getByRole('button', { name: 'Nachrücken lassen' }),
    );
    expect(
      screen.getByText(/ChurchTools schickt Lena die Bestätigung mit Betrag und Bankdaten\./),
    ).toBeTruthy();
    expect(screen.queryByText(/war erfolgreich/)).toBeNull();
  });

  it('Nachrücken mit Bestätigungsmails (A9-2b): danach kein „Mail schreiben“ – die Bestätigung kommt von selbst', async () => {
    const z = zeigen(fertig(), 10, false, true, true);
    oeffnen();
    fireEvent.click(
      within(karte('Lena Beispiel, 7')).getByRole('button', { name: 'Nachrücken lassen' }),
    );
    fireEvent.click(screen.getByRole('button', { name: 'Nachrücken lassen' }));
    await waitFor(() => expect(z.onGespeichert).toHaveBeenCalled());
    const zeile = screen.getByRole('status');
    expect(zeile.textContent).toMatch(/^Lena Beispiel ist nachgerückt\./);
    expect(within(zeile).queryByRole('button', { name: 'Mail schreiben' })).toBeNull();
  });

  it('während des Absagens: X und „Abbrechen“ gesperrt (E6-O F4)', () => {
    bm.absagenLassen.mockReturnValue(new Promise(() => {}));
    zeigen(fertig(mitglieder('AAAAAA', [true, true], 10)));
    oeffnen();
    fireEvent.click(within(karte('Lena Beispiel, 7')).getByRole('button', { name: 'Absagen' }));
    fireEvent.click(screen.getByRole('button', { name: 'Ja, absagen' }));
    expect(fensterKnoepfe()).toEqual([
      'Zurück',
      'Fenster schließen',
      'Abbrechen',
      'Einen Moment …',
    ]);
    for (const name of ['Fenster schließen', 'Abbrechen'])
      expect(screen.getByRole('button', { name })).toHaveProperty('disabled', true);
  });

  it('ohne Recht keine Knöpfe zum Nachrücken oder Absagen', () => {
    zeigen(fertig(), 10, false, false);
    expect(screen.queryByRole('button', { name: 'Lena nachrücken lassen' })).toBeNull();
    oeffnen();
    expect(screen.queryByRole('button', { name: 'Nachrücken lassen' })).toBeNull();
    expect(screen.queryByRole('button', { name: 'Absagen' })).toBeNull();
  });
});

describe('Anmeldung von Hand (A7-4a)', () => {
  beforeEach(() => {
    Element.prototype.scrollIntoView = () => Promise.resolve() as unknown as void;
    mm.gruppenfelderLaden.mockResolvedValue(FELDER);
    hm.meinName.mockResolvedValue('Alwin Friesen');
    pm.personenSuchen.mockResolvedValue([
      {
        personId: 10,
        vor: 'Jonas',
        nach: 'Beispiel',
        geburtstag: '2017-05-01',
        email: null,
        adresse: null,
      },
      {
        personId: 50,
        vor: 'Paul',
        nach: 'Probe',
        geburtstag: '2016-04-03',
        email: null,
        adresse: null,
      },
    ]);
  });
  afterEach(() => {
    delete (Element.prototype as { scrollIntoView?: unknown }).scrollIntoView;
  });
  const feld = (id: string) => document.getElementById(id) as HTMLInputElement;
  const tippen = (id: string, wert: string) =>
    fireEvent.change(feld(id), { target: { value: wert } });

  it('suchen → wer dabei ist, ist gesperrt; wartet jemand, kommt Paul hinten an – oder bekommt trotzdem einen Platz', async () => {
    const zurueck = vi.fn().mockResolvedValue(undefined);
    hm.vonHandAnmelden.mockResolvedValue({
      personId: 50,
      warteplatz: null,
      rueckgaengig: zurueck,
      adresseFehlt: false,
      anredeFehlt: false,
    });
    const z = zeigen(fertig());
    fireEvent.click(screen.getByRole('button', { name: 'Von Hand' }));
    // Fenster wie ChurchTools (E6-O F4): erst suchen – nur das X (seit 02.11.2026 ohne „Abbrechen“ unten).
    expect(fensterKnoepfe()).not.toContain('Abbrechen');
    fireEvent.change(screen.getByRole('searchbox', { name: 'Name' }), {
      target: { value: 'Probe' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Suchen' }));
    const jonas = await screen.findByRole('button', { name: /Jonas Beispiel/ });
    expect([(jonas as HTMLButtonElement).disabled, jonas.textContent]).toEqual([
      true,
      expect.stringMatching(/schon dabei/),
    ]);
    fireEvent.click(screen.getByRole('button', { name: /Paul Probe/ }));

    expect(screen.getByText('Paul Probe anmelden')).toBeTruthy();
    // Ohne eingerichtete Mails (A9-1): ChurchTools schickt nichts.
    expect(screen.getByText(/keine Mail – danach gibt es „Mail schreiben“/)).toBeTruthy();
    expect(fensterKnoepfe().slice(-2)).toEqual(['Abbrechen', 'Anmelden']);
    // Seit 02.11.2026: „‹“ oben einen Schritt zurück, unten „Abbrechen · …“ (Entwurf „Fenster mit Zurück“).
    expect(fensterKnoepfe()[0]).toBe('Zurück');
    // Name aus ChurchTools – gesperrt; Unterschrift gibt es nur als Schalter.
    expect(feld('af-personen.0.pname-vor').disabled).toBe(true);
    expect(screen.getByRole('button', { name: 'Unterschrift liegt auf Papier vor' })).toBeTruthy();
    // Lena wartet → Paul käme hinten an.
    expect(screen.getByText('Warteliste 2')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: /Trotzdem einen Platz geben/ }));
    expect(screen.getByText('einen Platz')).toBeTruthy();
    expect(within(screen.getByRole('dialog')).getByText('Betrag').nextSibling?.textContent).toBe(
      '6,00 €',
    );

    fireEvent.click(screen.getByRole('button', { name: 'Anmelden' }));
    expect(screen.getByText('Bitte die markierten Felder ausfüllen.')).toBeTruthy();
    expect(hm.vonHandAnmelden).not.toHaveBeenCalled();

    tippen('af-anmeldung.name-vor', 'Petra');
    tippen('af-anmeldung.name-nach', 'Probe');
    tippen('af-anmeldung.tel', '0170 1');
    tippen('af-anmeldung.eltern-0-vor', 'Petra');
    tippen('af-anmeldung.eltern-0-nach', 'Probe');
    tippen('af-anmeldung.eltern-0-tel', '0170 1');
    fireEvent.click(screen.getByLabelText(/einverstanden/));
    fireEvent.click(screen.getByRole('radio', { name: 'Ja' }));
    fireEvent.click(screen.getByRole('button', { name: 'Unterschrift liegt auf Papier vor' }));
    fireEvent.click(screen.getByRole('button', { name: 'Anmelden' }));
    await waitFor(() => expect(z.onGespeichert).toHaveBeenCalled());

    const [gruppe, plan] = hm.vonHandAnmelden.mock.calls[0];
    const x = e();
    expect(gruppe).toBe(165);
    expect(plan.person).toEqual({ art: 'da', personId: 50, geburtstagNachtragen: null });
    expect(plan.platz).toMatchObject({ status: 'active', anheben: null });
    expect(plan.felder[x.ctFelder.betrag]).toBe('6,00 €');
    expect(plan.felder[x.ctFelder.kontakt]).toBe('Petra Probe');
    expect(plan.felder[x.ctFelder.sign]).toMatch(/^✓ auf Papier – vermerkt von Alwin Friesen, /);
    expect(plan.felder[plan.nrFeld!]).toMatch(/^[2-9A-Z]{6}$/);
  });

  it('mit Bestätigungsmails (A9-1): Von Hand nennt die Bestätigung statt „keine Mail“', async () => {
    zeigen(fertig(), 10, false, true, true);
    fireEvent.click(screen.getByRole('button', { name: 'Von Hand' }));
    fireEvent.change(screen.getByRole('searchbox', { name: 'Name' }), {
      target: { value: 'Probe' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Suchen' }));
    fireEvent.click(await screen.findByRole('button', { name: /Paul Probe/ }));
    expect(screen.getByText(/schickt die Bestätigung an die E-Mail-Adresse/)).toBeTruthy();
    expect(screen.queryByText(/keine Mail/)).toBeNull();
  });

  it('neue Person: gleicher Name → „dieselbe Person?“; trotzdem neu → Hinweis, dass sie in ChurchTools bleibt', async () => {
    pm.personenSuchen.mockResolvedValue([]);
    hm.gleichNamige.mockResolvedValue([
      { personId: 77, vor: 'Nina', nach: 'Neu', geburtstag: null, email: null, adresse: null },
    ]);
    hm.vonHandAnmelden.mockResolvedValue({
      personId: 200,
      warteplatz: 2,
      rueckgaengig: vi.fn(),
      adresseFehlt: false,
      anredeFehlt: false,
    });
    zeigen(fertig());
    fireEvent.click(screen.getByRole('button', { name: 'Von Hand' }));
    fireEvent.change(screen.getByRole('searchbox', { name: 'Name' }), {
      target: { value: 'Nina Neu' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Suchen' }));
    fireEvent.click(await screen.findByRole('button', { name: /neue Person anlegen/ }));
    expect(
      [screen.getByLabelText('Vorname'), screen.getByLabelText('Nachname')].map(
        (x) => (x as HTMLInputElement).value,
      ),
    ).toEqual(['Nina', 'Neu']);
    expect(fensterKnoepfe().slice(-2)).toEqual(['Abbrechen', 'Weiter']);
    // Seit 02.11.2026: „‹“ oben einen Schritt zurück, unten „Abbrechen · …“ (Entwurf „Fenster mit Zurück“).
    expect(fensterKnoepfe()[0]).toBe('Zurück');
    fireEvent.change(screen.getByLabelText('Geburtsdatum'), { target: { value: '2017-01-02' } });
    fireEvent.click(screen.getByRole('button', { name: 'Weiter' }));
    expect(await screen.findByText(/In ChurchTools gibt es schon Nina Neu\./)).toBeTruthy();
    expect(screen.getByRole('button', { name: /Nina Neu.*Diese nehmen/ })).toBeTruthy();
    expect(fensterKnoepfe().slice(-2)).toEqual(['Abbrechen', 'Trotzdem neu anlegen']);
    expect(fensterKnoepfe()[0]).toBe('Zurück');
    fireEvent.click(screen.getByRole('button', { name: 'Trotzdem neu anlegen' }));
    expect(screen.getByText('Nina Neu anmelden')).toBeTruthy();
  });
});

describe('Kein Platz frei: Von Hand, Person dazu und Zurückholen fragen nach der Grenze', () => {
  beforeEach(() => {
    Element.prototype.scrollIntoView = () => Promise.resolve() as unknown as void;
    mm.gruppenfelderLaden.mockResolvedValue(FELDER);
    hm.meinName.mockResolvedValue('Alwin Friesen');
    pm.personenSuchen.mockResolvedValue([
      {
        personId: 50,
        vor: 'Paul',
        nach: 'Probe',
        geburtstag: '2016-04-03',
        email: null,
        adresse: null,
      },
    ]);
  });
  afterEach(() => {
    delete (Element.prototype as { scrollIntoView?: unknown }).scrollIntoView;
  });
  const paulSuchen = async () => {
    fireEvent.change(screen.getByRole('searchbox', { name: 'Name' }), {
      target: { value: 'Paul' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Suchen' }));
    fireEvent.click(await screen.findByRole('button', { name: /Paul Probe/ }));
  };
  const [jonas, lena] = mitglieder('AAAAAA', [true, true], 10);
  const WEGE = [
    {
      name: 'Von Hand',
      knopf: 'Anmelden',
      stand: () => fertig([jonas, lena]),
      belegt: 2,
      auf: async () => {
        fireEvent.click(screen.getByRole('button', { name: 'Von Hand' }));
        await paulSuchen();
      },
    },
    {
      name: 'Person dazu',
      knopf: 'Anmelden',
      stand: () => fertig([jonas, lena]),
      belegt: 2,
      auf: async () => {
        fireEvent.click(screen.getByRole('button', { name: /Maria Beispiel/ }));
        fireEvent.click(screen.getByRole('button', { name: '＋ Person dazu' }));
        await paulSuchen();
      },
    },
    {
      name: 'Zurückholen',
      knopf: 'Zurückholen',
      stand: () => fertig([jonas], [dazu(10, '2026-10-17'), absage(lena, '2026-10-19', 1)]),
      belegt: 1,
      auf: async () => {
        fireEvent.click(screen.getByRole('button', { name: /Abgesagt/ }));
        fireEvent.click(screen.getByRole('button', { name: 'Lena Beispiel' }));
        await screen.findByText(/in die Anmeldung von Maria Beispiel/);
      },
    },
  ];
  const knopf = (name: string) => screen.getByRole<HTMLButtonElement>('button', { name });

  describe.each(WEGE)('$name', (w) => {
    const frage = `Grenze von ${w.belegt} auf ${w.belegt + 1} Plätze anheben?`;

    it('mit Warteliste: vorgewählt ist Nein (Warteliste), erst mit Ja gibt es einen Platz', async () => {
      zeigen(w.stand(), w.belegt);
      await w.auf();
      expect(screen.getByText(frage)).toBeTruthy();
      expect(knopf('Nein, Warteliste').getAttribute('aria-pressed')).toBe('true');
      expect(screen.getByText('Warteliste 1')).toBeTruthy();
      fireEvent.click(knopf('Ja, anheben'));
      expect(screen.getByText('einen Platz')).toBeTruthy();
      fireEvent.click(knopf('Nein, Warteliste'));
      expect(screen.getByText('Warteliste 1')).toBeTruthy();
    });

    it('ohne Warteliste: Ohne Ja ist der Knopf gesperrt', async () => {
      zeigen(w.stand(), w.belegt, false, true, false, false, e(), null, false);
      await w.auf();
      expect(screen.getByText(frage)).toBeTruthy();
      expect(knopf(w.knopf).disabled).toBe(true);
      fireEvent.click(knopf('Ja, anheben'));
      expect(knopf(w.knopf).disabled).toBe(false);
    });
  });

  it('das Ja geht mit dem Schritt der Grenze zum Schreiben', async () => {
    hm.vonHandAnmelden.mockResolvedValue({
      personId: 11,
      warteplatz: null,
      rueckgaengig: vi.fn(),
      adresseFehlt: false,
      anredeFehlt: false,
    });
    zeigen(WEGE[2].stand(), 1);
    await WEGE[2].auf();
    fireEvent.click(knopf('Ja, anheben'));
    fireEvent.click(knopf('Zurückholen'));
    await waitFor(() => expect(hm.vonHandAnmelden).toHaveBeenCalled());
    expect(hm.vonHandAnmelden.mock.calls.at(-1)![1].platz).toMatchObject({
      status: 'active',
      ja: true,
      anheben: { personen: { von: 1, auf: 2 } },
    });
  });
});

describe('Person dazu (A7-4b)', () => {
  beforeEach(() => {
    Element.prototype.scrollIntoView = () => Promise.resolve() as unknown as void;
    mm.gruppenfelderLaden.mockResolvedValue(FELDER);
    pm.personenSuchen.mockResolvedValue([
      {
        personId: 50,
        vor: 'Paul',
        nach: 'Beispiel',
        geburtstag: '2018-04-03',
        email: null,
        adresse: null,
      },
    ]);
  });
  afterEach(() => {
    delete (Element.prototype as { scrollIntoView?: unknown }).scrollIntoView;
  });

  it('aus dem Fenster der Anmeldung: nur die Fragen der Person, gleiche Nr., eigene Zahlung; Abbrechen führt zurück', async () => {
    hm.vonHandAnmelden.mockResolvedValue({
      personId: 50,
      warteplatz: null,
      rueckgaengig: vi.fn(),
      adresseFehlt: false,
      anredeFehlt: false,
    });
    const z = zeigen(fertig());
    fireEvent.click(screen.getByRole('button', { name: /Maria Beispiel/ }));
    fireEvent.click(screen.getByRole('button', { name: '＋ Person dazu' }));
    expect(screen.getByText('Person zur Anmeldung dazu')).toBeTruthy();
    // „‹“ → zurück in die Anmeldung (02.11.2026; das X schließt seitdem alles).
    fireEvent.click(screen.getByRole('button', { name: 'Zurück' }));
    expect(screen.getByRole('button', { name: '＋ Person dazu' })).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: '＋ Person dazu' }));
    fireEvent.click(screen.getByRole('button', { name: 'Fenster schließen' }));
    expect(screen.queryByRole('dialog')).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: /Maria Beispiel/ }));
    fireEvent.click(screen.getByRole('button', { name: '＋ Person dazu' }));

    fireEvent.change(screen.getByRole('searchbox', { name: 'Name' }), {
      target: { value: 'Paul' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Suchen' }));
    fireEvent.click(await screen.findByRole('button', { name: /Paul Beispiel/ }));
    expect(screen.getByText(/zur Anmeldung von Maria Beispiel · Anmelde-Nr\. AAAAAA/)).toBeTruthy();
    expect(screen.queryByText('Für die Anmeldung')).toBeNull();
    expect(screen.queryByRole('button', { name: 'Unterschrift liegt auf Papier vor' })).toBeNull();
    // Lena wartet → Paul käme hinten an; trotzdem einen Platz → eigene Zahlung.
    expect(screen.getByText('Neue Zahlung für Paul').nextSibling?.textContent).toBe(
      'folgt beim Nachrücken',
    );
    fireEvent.click(screen.getByRole('button', { name: /Trotzdem einen Platz geben/ }));
    expect(screen.getByText('Neue Zahlung für Paul').nextSibling?.textContent).toBe('6,00 €');
    fireEvent.click(screen.getByRole('radio', { name: 'Ja' }));
    fireEvent.click(screen.getByRole('button', { name: 'Anmelden' }));
    await waitFor(() => expect(z.onGespeichert).toHaveBeenCalled());

    const plan = hm.vonHandAnmelden.mock.calls.at(-1)![1];
    const x = e();
    expect(plan.felder[plan.nrFeld!]).toBe('AAAAAA');
    expect(plan.felder[x.ctFelder.kontakt]).toBeUndefined();
    expect(plan.felder[x.ctFelder.betrag]).toBe('6,00 €');
    expect(plan.felder[x.ctFelder.aufschluesselung]).toMatch(/^Dazu angemeldet am /);
  });

  it('F1e: eine Frage der Person, die auf eine Kontakt-Frage schaut, erscheint wie im Formular', async () => {
    const x = e();
    // Allergien nur, wenn ein Telefon angegeben ist – Maria hat eins.
    x.formular.person.find((f) => f.id === 'allergy')!.bed = {
      modus: 'eine',
      regeln: [{ feld: 'tel', op: 'ausgefuellt' }],
    };
    zeigen(fertig(), 10, false, true, false, false, x);
    fireEvent.click(screen.getByRole('button', { name: /Maria Beispiel/ }));
    fireEvent.click(screen.getByRole('button', { name: '＋ Person dazu' }));
    fireEvent.change(screen.getByRole('searchbox', { name: 'Name' }), {
      target: { value: 'Paul' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Suchen' }));
    fireEvent.click(await screen.findByRole('button', { name: /Paul Beispiel/ }));
    expect(screen.getByText(/zur Anmeldung von Maria Beispiel/)).toBeTruthy();
    expect(screen.getByLabelText(/Allergien/)).toBeTruthy();
  });

  it('ohne Anmelde-Nr. (ältere Anmeldung) gibt es „Person dazu“ nicht', () => {
    zeigen(fertig(mitglieder(undefined, [true, false], 10)));
    fireEvent.click(screen.getAllByRole('button', { name: /Maria Beispiel/ })[0]);
    expect(screen.queryByRole('button', { name: '＋ Person dazu' })).toBeNull();
  });
});

describe('Zurückholen (A7-4c)', () => {
  beforeEach(() => {
    Element.prototype.scrollIntoView = () => Promise.resolve() as unknown as void;
    mm.gruppenfelderLaden.mockResolvedValue(FELDER);
    hm.vonHandAnmelden.mockResolvedValue({
      personId: 11,
      warteplatz: null,
      rueckgaengig: vi.fn(),
      adresseFehlt: false,
      anredeFehlt: false,
    });
  });
  afterEach(() => {
    delete (Element.prototype as { scrollIntoView?: unknown }).scrollIntoView;
  });
  const mitAbsage = () => {
    const [jonas, lena] = mitglieder('AAAAAA', [true, false], 10);
    return fertig(
      [jonas],
      [dazu(10, '2026-10-17'), dazu(11, '2026-10-17'), absage(lena, '2026-10-19', 1)],
    );
  };

  it('aus dem Fenster der Anmeldung: „‹“ und „Abbrechen“ führen dorthin zurück, das X schließt (02.11.2026)', () => {
    zeigen(mitAbsage());
    const oeffnen = () => {
      fireEvent.click(screen.getByRole('button', { name: /Maria Beispiel/ }));
      fireEvent.click(screen.getByRole('button', { name: 'Zurückholen' }));
      expect(screen.getByText('Lena Beispiel zurückholen?')).toBeTruthy();
    };
    oeffnen();
    fireEvent.click(screen.getByRole('button', { name: 'Zurück' }));
    expect(screen.queryByText('Lena Beispiel zurückholen?')).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'Zurückholen' }));
    fireEvent.click(screen.getByRole('button', { name: 'Abbrechen' }));
    expect(screen.getByRole('button', { name: 'Zurückholen' })).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Fenster schließen' }));
    oeffnen();
    fireEvent.click(screen.getByRole('button', { name: 'Fenster schließen' }));
    expect(screen.queryByRole('dialog')).toBeNull();
  });

  it('aus der Liste: kein „‹“ – es gibt keinen Vorgänger', () => {
    zeigen(mitAbsage());
    fireEvent.click(screen.getByRole('button', { name: /Abgesagt/ }));
    fireEvent.click(screen.getByRole('button', { name: 'Lena Beispiel' }));
    expect(screen.queryByRole('button', { name: 'Zurück' })).toBeNull();
  });

  it('Filter „Abgesagt“: Zeile anklicken → Rückfrage mit Platz und eigener Zahlung → zurück mit den alten Antworten', async () => {
    const z = zeigen(mitAbsage());
    fireEvent.click(screen.getByRole('button', { name: /Abgesagt/ }));
    fireEvent.click(screen.getByRole('button', { name: 'Lena Beispiel' }));
    expect(screen.getByText('Lena Beispiel zurückholen?')).toBeTruthy();
    // Solange die Felder laden, steht nicht kurz der Satz für „allein“ da.
    expect(screen.queryByText(/Kontakt, Unterschrift, Fragen/)).toBeNull();
    expect(await screen.findByText(/in die Anmeldung von Maria Beispiel/)).toBeTruthy();
    await waitFor(() =>
      expect(screen.getByText('Neue Zahlung für Lena').nextSibling?.textContent).toBe('6,00 €'),
    );
    expect(fensterKnoepfe()).toEqual(['Fenster schließen', 'Abbrechen', 'Zurückholen']);
    fireEvent.click(screen.getByRole('button', { name: 'Zurückholen' }));
    await waitFor(() => expect(z.onGespeichert).toHaveBeenCalled());
    const [, plan] = hm.vonHandAnmelden.mock.calls.at(-1)!;
    const x = e();
    expect(plan.person).toEqual({ art: 'da', personId: 11, geburtstagNachtragen: null });
    expect([plan.felder[x.ctFelder.foto], plan.felder[plan.nrFeld!]]).toEqual(['114', 'AAAAAA']);
    expect(plan.felder[x.ctFelder.aufschluesselung]).toMatch(/^Zurückgeholt am /);
  });

  it.each([
    [false, 'ohne Abläufe: danach „Mail schreiben“'],
    [true, 'mit Bestätigungsmails (A9-2b): danach kein „Mail schreiben“'],
  ])('Zurückholen %s – %s', async (mitBestaetigung) => {
    const z = zeigen(mitAbsage(), 10, false, true, mitBestaetigung);
    fireEvent.click(screen.getByRole('button', { name: /Abgesagt/ }));
    fireEvent.click(screen.getByRole('button', { name: 'Lena Beispiel' }));
    await waitFor(() =>
      expect(screen.getByText('Neue Zahlung für Lena').nextSibling?.textContent).toBe('6,00 €'),
    );
    fireEvent.click(screen.getByRole('button', { name: 'Zurückholen' }));
    await waitFor(() => expect(z.onGespeichert).toHaveBeenCalled());
    const zeile = await screen.findByRole('status');
    expect(zeile.textContent).toMatch(/Lena Beispiel ist zurück/);
    expect(!!within(zeile).queryByRole('button', { name: 'Mail schreiben' })).toBe(
      !mitBestaetigung,
    );
  });

  it('eigene Zahlung einer Zurückgeholten: Titel „– zurückgeholt“, nicht „Anmeldung (…)“', () => {
    const x = e();
    const roh = mitglieder('AAAAAA', [true, false], 10);
    roh[1].groupMemberStatus = 'active';
    roh[1].fields!.push(
      { id: x.ctFelder.betrag, value: '6,00 €' },
      { id: x.ctFelder.aufschluesselung, value: 'Zurückgeholt am 22.10.2026\nFür Lena: 6,00 €' },
    );
    zeigen(fertig(roh));
    fireEvent.click(screen.getByRole('button', { name: /Maria Beispiel/ }));
    expect(screen.getByText('Lena – zurückgeholt')).toBeTruthy();
    expect(screen.getByText('Gilt nur für Lena.')).toBeTruthy();
  });

  it('im Fenster der Anmeldung unter „Abgesagt“; Abbrechen führt zurück in die Anmeldung', () => {
    zeigen(mitAbsage());
    fireEvent.click(screen.getByRole('button', { name: /Maria Beispiel/ }));
    fireEvent.click(screen.getByRole('button', { name: 'Zurückholen' }));
    expect(screen.getByText('Lena Beispiel zurückholen?')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Abbrechen' }));
    expect(screen.getByRole('button', { name: '＋ Person dazu' })).toBeTruthy();
  });

  it('in der Suche von „Von Hand“: wer abgesagt hat, wird zurückgeholt statt neu angemeldet', async () => {
    pm.personenSuchen.mockResolvedValue([
      {
        personId: 11,
        vor: 'Lena',
        nach: 'Beispiel',
        geburtstag: '2019-02-02',
        email: null,
        adresse: null,
      },
    ]);
    zeigen(mitAbsage());
    fireEvent.click(screen.getByRole('button', { name: 'Von Hand' }));
    fireEvent.change(screen.getByRole('searchbox', { name: 'Name' }), {
      target: { value: 'Lena' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Suchen' }));
    fireEvent.click(await screen.findByRole('button', { name: /Lena Beispiel.*zurückholen/ }));
    expect(screen.getByText('Lena Beispiel zurückholen?')).toBeTruthy();
    expect(await screen.findByText(/keine Mail – danach gibt es „Mail schreiben“/)).toBeTruthy();
  });

  it('mit Bestätigungsmails (A9-1): Zurückholen nennt die Bestätigung statt „keine Mail“', async () => {
    pm.personenSuchen.mockResolvedValue([
      {
        personId: 11,
        vor: 'Lena',
        nach: 'Beispiel',
        geburtstag: '2019-02-02',
        email: null,
        adresse: null,
      },
    ]);
    zeigen(mitAbsage(), 10, false, true, true);
    fireEvent.click(screen.getByRole('button', { name: 'Von Hand' }));
    fireEvent.change(screen.getByRole('searchbox', { name: 'Name' }), {
      target: { value: 'Lena' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Suchen' }));
    fireEvent.click(await screen.findByRole('button', { name: /Lena Beispiel.*zurückholen/ }));
    expect(await screen.findByText(/schickt die Bestätigung an die E-Mail-Adresse/)).toBeTruthy();
    expect(screen.queryByText(/keine Mail/)).toBeNull();
  });

  it('ohne Recht zum Ändern: Zeile nur zum Ansehen', () => {
    zeigen(mitAbsage(), 10, false, false);
    fireEvent.click(screen.getByRole('button', { name: /Abgesagt/ }));
    expect(screen.queryByRole('button', { name: /Lena Beispiel/ })).toBeNull();
  });
});

describe('Mehrere Zahlungen', () => {
  it('eigene Zahlung (dazu angemeldet): eigener Titel, „gilt nur für“ statt „für die ganze Anmeldung“', () => {
    const x = e();
    const roh = mitglieder('AAAAAA', [true, false], 10);
    roh[1].groupMemberStatus = 'active';
    roh[1].waitinglistPosition = null;
    roh[1].fields!.push(
      { id: x.ctFelder.betrag, value: '6,00 €' },
      {
        id: x.ctFelder.aufschluesselung,
        value: 'Dazu angemeldet am 22.10.2026\nFür Lena: 6,00 €',
      },
    );
    zeigen(fertig(roh));
    fireEvent.click(screen.getByRole('button', { name: /Maria Beispiel/ }));
    expect(screen.getByText('Lena – dazu angemeldet')).toBeTruthy();
    expect(screen.getAllByText('Gilt für die ganze Anmeldung.')).toHaveLength(1);
    expect(screen.getByText('Gilt nur für Lena.')).toBeTruthy();
  });
});

describe('Mail schreiben', () => {
  const mail: Mail = { an: null, betreff: 'Kinderfreizeit: Anmeldung für Paula', text: 'Hallo' };
  const mitKnoepfen = (m: Mail) =>
    render(
      <>
        <MailAnsicht mail={m} kopiert={null} />
        <MailKnoepfe mail={m} onKopiert={() => {}} />
      </>,
    );

  it('ohne E-Mail-Adresse: kein Knopf zum Mailprogramm, dafür der Hinweis zum Kopieren', () => {
    mitKnoepfen(mail);
    expect(screen.queryByRole('link', { name: 'Im Mailprogramm öffnen' })).toBeNull();
    expect(screen.getByText(/Ohne E-Mail-Adresse: Text kopieren/)).toBeTruthy();
    cleanup();
    mitKnoepfen({ ...mail, an: 'friesen.alwin+a7h@ecg-donrath.de' });
    expect(screen.getByText(/Öffnet dein Mailprogramm/)).toBeTruthy();
    expect(
      screen.getByRole('link', { name: 'Im Mailprogramm öffnen' }).getAttribute('href'),
    ).toMatch(/^mailto:friesen\.alwin%2Ba7h%40ecg-donrath\.de\?/);
  });

  it('Kopieren: das Ergebnis meldet die Ansicht – gelungen oder mit Hinweis zum Markieren', async () => {
    const kopiert = vi.fn();
    Object.assign(navigator, { clipboard: { writeText: vi.fn().mockResolvedValue(undefined) } });
    render(<MailKnoepfe mail={mail} onKopiert={kopiert} />);
    fireEvent.click(screen.getByRole('button', { name: 'Text kopieren' }));
    await waitFor(() => expect(kopiert).toHaveBeenCalledWith('ja'));
    expect(navigator.clipboard.writeText).toHaveBeenCalledWith(
      'Kinderfreizeit: Anmeldung für Paula\n\nHallo',
    );
    cleanup();
    render(<MailAnsicht mail={mail} kopiert="nein" />);
    expect(screen.getByText(/Kopieren ging nicht/)).toBeTruthy();
  });
});

describe('Rundmail aus dem Hinweis „verschoben“ (K1, V6)', () => {
  beforeEach(() => rm.platzhalterLaden.mockResolvedValue(new Map()));
  it('öffnet sich, sobald die Liste da ist – einmal; ohne Recht nicht', async () => {
    zeigen(fertig(), 10, false, true, false, true);
    expect(await screen.findByRole('dialog', { name: /Rundmail/ })).toBeTruthy();
    cleanup();
    zeigen(fertig(), 10, false, false, false, true);
    expect(screen.queryByRole('dialog', { name: /Rundmail/ })).toBeNull();
  });
});

describe('Rundmail (A7-5)', () => {
  const CT = new Map([
    ['Angemeldet von', '{{{groupMemberField.angemeldet-von}}}'],
    ['Anmelde-Nr.', '{{{groupMemberField.anmelde-nr-}}}'],
    ['Betrag', '{{{groupMemberField.betrag}}}'],
  ]);
  beforeEach(() => {
    rm.platzhalterLaden.mockResolvedValue(CT);
    rm.rundmailSenden.mockResolvedValue({ bestaetigt: 1 });
  });

  it('Rückfrage „jetzt senden?“: „Abbrechen“ führt zum Schreiben zurück – der Text bleibt (02.11.2026)', async () => {
    zeigen(fertig());
    fireEvent.click(screen.getByRole('button', { name: /Zahlung offen/ }));
    menuPunkt('Rundmail');
    fireEvent.change(screen.getByLabelText('Betreff'), {
      target: { value: 'Mein eigener Betreff' },
    });
    const senden = screen.getByRole<HTMLButtonElement>('button', { name: 'Senden …' });
    await waitFor(() => expect(senden.disabled).toBe(false));
    fireEvent.click(senden);
    fireEvent.click(screen.getByRole('button', { name: 'Abbrechen' }));
    expect(screen.queryByText('1 Mail jetzt senden?')).toBeNull();
    expect(screen.getByLabelText<HTMLInputElement>('Betreff').value).toBe('Mein eigener Betreff');
    fireEvent.click(screen.getByRole('button', { name: 'Senden …' }));
    fireEvent.click(screen.getByRole('button', { name: 'Zurück' }));
    expect(screen.getByLabelText<HTMLInputElement>('Betreff').value).toBe('Mein eigener Betreff');
    expect(rm.rundmailSenden).not.toHaveBeenCalled();
  });

  it('Zahlungserinnerung an „Zahlung offen“: je Anmeldung eine Mail, Platzhalter für ChurchTools, Rückfrage, verschickt', async () => {
    zeigen(fertig());
    fireEvent.click(screen.getByRole('button', { name: /Zahlung offen/ }));
    menuPunkt('Rundmail');
    // Aus dem Filter „Zahlung offen“ → gleich mit der Zahlungserinnerung.
    expect(screen.getByLabelText<HTMLInputElement>('Betreff').value).toBe(
      'Kinderfreizeit: Bitte noch überweisen',
    );
    expect(screen.getByText(/1 Mail/)).toBeTruthy();
    // Platzhalter der Person gelten für die, an die die Mail geht (echter Test 22.10.2026).
    expect(screen.getByText(/gelten für die Person, an die die Mail geht/)).toBeTruthy();
    const senden = screen.getByRole<HTMLButtonElement>('button', { name: 'Senden …' });
    await waitFor(() => expect(senden.disabled).toBe(false));
    // Fenster wie ChurchTools (E6-O F4): „Vorschau“ als zweiter Weg, „Senden …“ zuletzt.
    expect(fensterKnoepfe().slice(-3)).toEqual(['Abbrechen', 'Vorschau', 'Senden …']);
    fireEvent.click(senden);
    expect(screen.getByText('1 Mail jetzt senden?')).toBeTruthy();
    expect(fensterKnoepfe()).toEqual([
      'Zurück',
      'Fenster schließen',
      'Abbrechen',
      'Ja, 1 Mail senden',
    ]);
    fireEvent.click(screen.getByRole('button', { name: 'Ja, 1 Mail senden' }));
    await screen.findByText(/laut Protokoll von ChurchTools übernommen/);
    expect(fensterKnoepfe()).toEqual(['Fenster schließen']);
    const [gruppe, an, betreff, html] = rm.rundmailSenden.mock.calls[0];
    expect([gruppe, an, betreff]).toEqual([
      165,
      [{ personId: 10, email: 'maria@beispiel.test' }],
      'Kinderfreizeit: Bitte noch überweisen',
    ]);
    expect(html).toMatch(/^<p>Hallo \{\{\{groupMemberField\.angemeldet-von\}\}\},<\/p>/);
    expect(html).toContain('{{{groupMemberField.betrag}}}');
  });

  it('unbekannter Platzhalter → Hinweis, Senden gesperrt; eigener Text wird nicht still durch eine Vorlage ersetzt', async () => {
    zeigen(fertig());
    menuPunkt('Rundmail');
    await waitFor(() => expect(rm.platzhalterLaden).toHaveBeenCalled());
    fireEvent.change(screen.getByLabelText('Betreff'), { target: { value: 'Hallo' } });
    fireEvent.change(screen.getByLabelText('Text'), { target: { value: 'Größe: [Schuhgröße]' } });
    expect(
      await screen.findByText(/Diese Platzhalter kennt ChurchTools hier nicht: \[Schuhgröße\]/),
    ).toBeTruthy();
    expect(screen.getByRole<HTMLButtonElement>('button', { name: 'Senden …' }).disabled).toBe(true);
    fireEvent.click(screen.getByRole('button', { name: 'Infos vorab' }));
    expect(screen.getByText(/Deinen Text durch die Vorlage ersetzen\?/)).toBeTruthy();
    expect(screen.getByLabelText<HTMLTextAreaElement>('Text').value).toBe('Größe: [Schuhgröße]');
    fireEvent.click(screen.getByRole('button', { name: 'Ja, ersetzen' }));
    expect(screen.getByLabelText<HTMLTextAreaElement>('Text').value).toMatch(
      /^Hallo \[Angemeldet von\],/,
    );
  });

  it('Vorschau (E6-O F4): „‹“ oben zurück, unten „Abbrechen · Senden …“ (02.11.2026)', async () => {
    rm.vorschauLaden.mockResolvedValue({ betreff: 'Kinderfreizeit', html: '<p>Hallo</p>' });
    zeigen(fertig());
    fireEvent.click(screen.getByRole('button', { name: /Zahlung offen/ }));
    menuPunkt('Rundmail');
    const vorschau = screen.getByRole<HTMLButtonElement>('button', { name: 'Vorschau' });
    await waitFor(() => expect(vorschau.disabled).toBe(false));
    fireEvent.click(vorschau);
    await screen.findByTitle('Vorschau der Mail');
    expect(fensterKnoepfe().slice(-2)).toEqual(['Abbrechen', 'Senden …']);
    // Seit 02.11.2026: „‹“ oben einen Schritt zurück, unten „Abbrechen · …“ (Entwurf „Fenster mit Zurück“).
    expect(fensterKnoepfe()[0]).toBe('Zurück');
    fireEvent.click(screen.getByRole('button', { name: 'Zurück' }));
    expect(screen.getByLabelText('Betreff')).toBeTruthy();
  });

  it('unklar, ob verschickt → Meldung, kein zweites Senden', async () => {
    rm.rundmailSenden.mockRejectedValue(
      Object.assign(new R.UnklarObVerschickt(), { message: 'unklar – bitte erst nachsehen' }),
    );
    zeigen(fertig());
    menuPunkt('Rundmail');
    fireEvent.click(screen.getByRole('button', { name: 'Zahlungserinnerung' }));
    const senden = screen.getByRole<HTMLButtonElement>('button', { name: 'Senden …' });
    await waitFor(() => expect(senden.disabled).toBe(false));
    fireEvent.click(senden);
    const ja = screen.getByRole('button', { name: 'Ja, 1 Mail senden' });
    fireEvent.click(ja);
    expect(await screen.findByText('unklar – bitte erst nachsehen')).toBeTruthy();
    expect(
      screen.getByRole<HTMLButtonElement>('button', { name: 'Ja, 1 Mail senden' }).disabled,
    ).toBe(true);
  });
});

describe('Filter über die Spaltenüberschrift (R2)', () => {
  // AAAAAA bezahlt, BBBBBB und CCCCCC offen; in CCCCCC keine Allergien und kein Telefon.
  const ohneAllergie = () => {
    const a = antworten();
    a.anmeldung.tel = '';
    a.personen = a.personen.map((p) => ({ ...p, allergy: '' }));
    return a;
  };
  // Jede Anmeldung mit eigener Adresse – die Rundmail zählt Mails je Anmeldung.
  const mitAdresse = new Map([
    ...PERSONEN,
    ...[20, 21, 30, 31].map(
      (id) => [id, { ...PERSONEN.get(10)!, email: `p${id}@beispiel.test` }] as const,
    ),
  ]);
  const drei = () =>
    ({
      art: 'fertig',
      stand: {
        ...mitgliederstandAus(
          [
            ...mitglieder('AAAAAA', [true, true], 10, { bezahlt: true }),
            ...mitglieder('BBBBBB', [true, false], 20),
            ...mitglieder('CCCCCC', [true, true], 30, { antworten: ohneAllergie() }),
          ],
          [dazu(10, '2026-10-17'), dazu(20, '2026-10-18'), dazu(30, '2026-10-19')],
          FELDER,
          new Set([35]),
          mitAdresse,
        ),
        verlaufGekuerzt: false,
      },
    }) as const;
  const nummern = () =>
    within(screen.getByRole('table', { name: 'Anmeldungen' }))
      .getAllByRole('row')
      .map((r) => /[A-Z]{6}/.exec(r.textContent ?? '')?.[0])
      .filter(Boolean);
  // Über dem Fenster steht der Kurzname der Spalte (lange Fragen gekürzt).
  const fenster = (name: string) =>
    screen.getByRole('dialog', { name: new RegExp(`^${name.slice(0, 20)}`) });
  /** Eine Antwort ankreuzen bzw. eine Art wählen – Antworten heißen mit ihrer Anzahl („offen (2)“). */
  const wahlIn = (f: HTMLElement, wahl: string) =>
    within(f).queryByRole('checkbox', { name: new RegExp(`^${wahl} \\(`) }) ??
    within(f).getByLabelText(wahl);
  const chips = () => screen.queryAllByTitle('Filter ändern').map((c) => c.textContent);
  const filtern = (spalte: string, wahl: string, weiter?: () => void) => {
    fireEvent.click(screen.getByRole('button', { name: `Nach „${spalte}“ filtern` }));
    const f = fenster(spalte);
    fireEvent.click(wahlIn(f, wahl));
    weiter?.();
    fireEvent.click(within(f).getByRole('button', { name: 'Anwenden' }));
  };
  const summe = () =>
    screen.getByRole('table', { name: 'Anmeldungen' }).querySelector('tfoot')!.textContent;

  it('Trichter öffnet das Fenster dort: Antworten mit Anzahl; Anwenden filtert Zeilen und Summen, „n von m“', () => {
    zeigen(drei());
    expect(nummern()).toEqual(['AAAAAA', 'BBBBBB', 'CCCCCC']);
    expect(screen.queryByText(/von 3/)).toBeNull();
    // Name, Nr. und „Angemeldet am“ findet die Suche bzw. gibt es nicht zum Filtern.
    for (const k of ['Name', 'Nr.', 'Angemeldet am'])
      expect(screen.queryByRole('button', { name: `Nach „${k}“ filtern` })).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'Nach „Bezahlt“ filtern' }));
    const f = fenster('Bezahlt');
    expect(within(f).getByRole('checkbox', { name: 'bezahlt (1)' })).toBeTruthy();
    expect(within(f).getByRole('checkbox', { name: 'offen (2)' })).toBeTruthy();
    expect(within(f).getByRole<HTMLButtonElement>('button', { name: 'Anwenden' }).disabled).toBe(
      true,
    );
    fireEvent.click(wahlIn(f, 'offen'));
    fireEvent.click(within(f).getByRole('button', { name: 'Anwenden' }));
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(nummern()).toEqual(['BBBBBB', 'CCCCCC']);
    expect(screen.getByText('2 von 3').parentElement!.textContent).toBe('2 von 3 Anmeldungen');
    expect(chips()).toEqual(['Bezahlt: offen']);
    // Summen nur über das Gefilterte: 6 € + 12 € offen.
    expect(summe()).toMatch(/2 Anmeldungen/);
    expect(summe()).toMatch(/18,00 €/);
    // Die festen Reiter zählen weiter alle.
    expect(screen.getByRole('button', { name: 'Alle 3' })).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Filter „Bezahlt“ ändern' })).toBeTruthy();
  });

  it('mehrere Filter gelten zusammen; × und „Alle Filter entfernen“; ein anderer Reiter beginnt ohne Filter', () => {
    zeigen(drei());
    filtern('Bezahlt', 'offen');
    filtern('Telefon', 'ist leer');
    expect(nummern()).toEqual(['CCCCCC']);
    expect(screen.getByText('1 von 3')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Filter „Telefon“ entfernen' }));
    expect(nummern()).toEqual(['BBBBBB', 'CCCCCC']);
    fireEvent.click(screen.getByRole('button', { name: 'Alle Filter entfernen' }));
    expect(nummern()).toEqual(['AAAAAA', 'BBBBBB', 'CCCCCC']);
    expect(chips()).toEqual([]);
    filtern('Telefon', 'ist ausgefüllt');
    expect(nummern()).toEqual(['AAAAAA', 'BBBBBB']);
    fireEvent.click(screen.getByRole('button', { name: /^Zahlung offen/ }));
    expect(chips()).toEqual([]);
    expect(nummern()).toEqual(['BBBBBB', 'CCCCCC']);
  });

  it('Zahl ab/bis; passt nichts, steht es da – mit „Alle Filter entfernen“', () => {
    zeigen(drei());
    fireEvent.click(screen.getByRole('button', { name: 'Nach „Betrag“ filtern' }));
    fireEvent.change(within(fenster('Betrag')).getByLabelText('ab'), { target: { value: '7' } });
    fireEvent.click(within(fenster('Betrag')).getByRole('button', { name: 'Anwenden' }));
    expect(nummern()).toEqual(['AAAAAA', 'CCCCCC']);
    expect(chips()).toEqual(['Betrag: ab 7 €']);
    filtern('Bezahlt', 'bezahlt');
    filtern('Telefon', 'ist leer');
    expect(screen.queryByRole('table', { name: 'Anmeldungen' })).toBeNull();
    expect(screen.getByText(/Keine Anmeldung passt zu den Filtern/)).toBeTruthy();
    fireEvent.click(screen.getAllByRole('button', { name: 'Alle Filter entfernen' })[0]);
    expect(nummern()).toEqual(['AAAAAA', 'BBBBBB', 'CCCCCC']);
  });

  it('Chip antippen öffnet den Filter wieder (gewählt, was gilt); „Filter entfernen“; Escape schließt', () => {
    zeigen(drei());
    filtern('Bezahlt', 'offen');
    fireEvent.click(screen.getByTitle('Filter ändern'));
    const f = fenster('Bezahlt');
    expect(wahlIn(f, 'offen')).toHaveProperty('checked', true);
    fireEvent.keyDown(document, { key: 'Escape' });
    expect(screen.queryByRole('dialog')).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'Filter „Bezahlt“ ändern' }));
    fireEvent.click(within(fenster('Bezahlt')).getByRole('button', { name: 'Filter entfernen' }));
    expect(nummern()).toEqual(['AAAAAA', 'BBBBBB', 'CCCCCC']);
    expect(chips()).toEqual([]);
  });

  it('je Person filtert Personen; zurück je Anmeldung zählt eine Anmeldung, wenn eine Person passt (E4)', () => {
    zeigen(drei());
    fireEvent.click(screen.getByRole('button', { name: 'Je Person' }));
    filtern('Allergien oder Unverträglichkeiten', 'ist ausgefüllt');
    const leute = within(screen.getByRole('table', { name: 'Personen' }))
      .getAllByRole('row')
      .slice(1, -1)
      .map((r) => /^(Jonas|Lena)/.exec(r.textContent ?? '')?.[0]);
    expect(leute).toEqual(['Jonas', 'Jonas']);
    expect(screen.getByText('2 von 6').parentElement!.textContent).toBe('2 von 6 Personen');
    // Die Anzahl hinter jeder Antwort rechnet mit den übrigen Filtern: nur noch die beiden mit Allergie.
    fireEvent.click(screen.getByRole('button', { name: /^Nach „Dürfen Fotos/ }));
    const fotos = fenster('Dürfen Fotos');
    expect(within(fotos).getByRole('checkbox', { name: 'Ja (2)' })).toBeTruthy();
    expect(within(fotos).getByRole('checkbox', { name: 'Nein (0)' })).toBeTruthy();
    fireEvent.keyDown(document, { key: 'Escape' });
    fireEvent.click(screen.getByRole('button', { name: 'Je Anmeldung' }));
    expect(nummern()).toEqual(['AAAAAA', 'BBBBBB']);
    expect(chips()[0]).toMatch(/^Allergien.*: ausgefüllt$/);
  });

  it('Rundmail nimmt das Gefilterte – ohne Wahl „Alle / Zahlung offen / Warteliste“', async () => {
    rm.platzhalterLaden.mockResolvedValue(new Map());
    zeigen(drei());
    filtern('Bezahlt', 'offen');
    menuPunkt('Rundmail an diese 2');
    const f = screen.getByRole('dialog', { name: /Rundmail/ });
    expect(
      within(f).getByText(/Die gefilterten Anmeldungen der Tabelle: Bezahlt: offen/),
    ).toBeTruthy();
    expect(within(f).queryByRole('button', { name: /^Alle Anmeldungen/ })).toBeNull();
    expect(within(f).getByText(/2 Mails/)).toBeTruthy();
    // Ohne Filter wie bisher: die Wahl und alle drei.
    fireEvent.click(within(f).getByRole('button', { name: 'Fenster schließen' }));
    fireEvent.click(screen.getByRole('button', { name: 'Alle Filter entfernen' }));
    menuPunkt('Rundmail');
    const g = screen.getByRole('dialog', { name: /Rundmail/ });
    expect(within(g).getByRole('button', { name: 'Alle Anmeldungen 3' })).toBeTruthy();
    expect(within(g).getByText(/3 Mails/)).toBeTruthy();
  });

  it('⋯ zählt je Person die Personen der Druckliste, die Rundmail Anmeldungen (eine Mail je Anmeldung)', () => {
    zeigen(drei());
    fireEvent.click(screen.getByRole('button', { name: 'Je Person' }));
    filtern('Bezahlt', 'offen');
    fireEvent.click(screen.getByRole('button', { name: 'Mehr zur Liste' }));
    const punkte = screen.getAllByRole('menuitem').map((m) => m.textContent);
    expect(punkte).toContain('Druckliste (nur diese 4)');
    expect(punkte).toContain('Rundmail an diese 2');
  });

  it('Druckliste nimmt das Gefilterte – mit Filter je Person nur die passenden Personen', async () => {
    zeigen(drei());
    filtern('Telefon', 'ist ausgefüllt');
    fireEvent.click(screen.getByRole('button', { name: 'Je Person' }));
    filtern('Allergien oder Unverträglichkeiten', 'ist ausgefüllt');
    // Je Person zählt der Menüpunkt die Personen – wie die Tabelle.
    menuPunkt('Druckliste (nur diese 2)');
    const f = screen.getByRole('dialog', { name: /Druckliste/ });
    expect(within(f).getByText(/Nur, wer zu den Filtern der Tabelle passt/)).toBeTruthy();
    const vorschau = within(f).getByLabelText('Vorschau');
    expect(within(vorschau).getAllByText('Beispiel, Jonas')).toHaveLength(2);
    expect(within(vorschau).queryByText('Beispiel, Lena')).toBeNull();
  });

  describe('Eigene Ansichten (U3)', () => {
    beforeEach(() => {
      em.aendereEinstellungen.mockReset();
      em.aendereEinstellungen.mockResolvedValue(e());
    });
    /** Was gespeichert würde – die Änderung, angewandt auf die frisch gelesenen Einstellungen. */
    const gespeichert = (x = e(), nr = 0) =>
      em.aendereEinstellungen.mock.calls[nr][1](x).ansichten ?? [];
    const mitAnsichten = () => ({
      ...e(),
      ansichten: [
        { id: 'offen', name: 'Noch offen', filter: [{ spalte: 'bezahlt', werte: ['offen'] }] },
        {
          id: 'allerg',
          name: 'Allergien',
          filter: [{ spalte: 'frage:allergy', text: 'ausgefuellt' as const }],
          jePerson: true,
        },
      ],
    });
    const zeigenMit = (darf = true) =>
      zeigen(drei(), 10, false, darf, false, false, mitAnsichten());
    const reiter = (name: RegExp) => screen.getByRole('button', { name });

    it('„Als Ansicht speichern“: Name, was mitkommt, fürs Team – danach eigener Reiter mit Punkt', () => {
      zeigen(drei());
      // Ohne Filter gibt es nichts zu speichern.
      expect(screen.queryByRole('button', { name: 'Als Ansicht speichern' })).toBeNull();
      filtern('Bezahlt', 'offen');
      fireEvent.click(screen.getByRole('button', { name: 'Als Ansicht speichern' }));
      const f = screen.getByRole('dialog', { name: 'Als Ansicht speichern' });
      expect(within(f).getByText('Bezahlt: offen')).toBeTruthy();
      expect(within(f).getByText(/ganze Team/)).toBeTruthy();
      fireEvent.click(within(f).getByRole('button', { name: 'Speichern' }));
      expect(within(f).getByRole('alert').textContent).toBe('Bitte einen Namen eingeben.');
      fireEvent.change(within(f).getByLabelText('Name der Ansicht'), { target: { value: 'alle' } });
      fireEvent.click(within(f).getByRole('button', { name: 'Speichern' }));
      expect(within(f).getByRole('alert').textContent).toBe('„alle“ gibt es schon.');
      fireEvent.change(within(f).getByLabelText('Name der Ansicht'), {
        target: { value: 'Noch offen' },
      });
      fireEvent.click(within(f).getByRole('button', { name: 'Speichern' }));
      expect(screen.queryByRole('dialog')).toBeNull();
      const neu = reiter(/^Noch offen 2/);
      expect(neu.getAttribute('aria-pressed')).toBe('true');
      expect(neu.getAttribute('title')).toBe('Eigene Ansicht des Teams');
      expect(chips()).toEqual(['Bezahlt: offen']);
      const [a] = gespeichert();
      expect(a).toMatchObject({
        name: 'Noch offen',
        filter: [{ spalte: 'bezahlt', werte: ['offen'] }],
      });
      expect(a.id).toMatch(/^[a-z0-9]+$/);
      // Zurück in „Alle“: dort gilt der Filter nicht – in der Ansicht schon.
      fireEvent.click(reiter(/^Alle \d/));
      expect(nummern()).toEqual(['AAAAAA', 'BBBBBB', 'CCCCCC']);
      fireEvent.click(reiter(/^Noch offen/));
      expect(nummern()).toEqual(['BBBBBB', 'CCCCCC']);
    });

    it('Ansicht öffnen bringt Filter und „je Person“ mit; ändern → „Verwerfen“ / „Änderungen speichern“', () => {
      zeigenMit();
      expect(reiter(/^Noch offen 2/)).toBeTruthy();
      expect(reiter(/^Allergien 2/)).toBeTruthy();
      fireEvent.click(reiter(/^Allergien/));
      expect(screen.getByRole('table', { name: 'Personen' })).toBeTruthy();
      expect(chips()).toEqual(['Allergien oder Unverträglichk…: ausgefüllt']);
      expect(screen.queryByRole('button', { name: 'Änderungen speichern' })).toBeNull();
      fireEvent.click(screen.getByRole('button', { name: 'Alle Filter entfernen' }));
      expect(screen.getByText('Diese Ansicht hat keinen Filter.')).toBeTruthy();
      fireEvent.click(screen.getByRole('button', { name: 'Verwerfen' }));
      expect(chips()).toEqual(['Allergien oder Unverträglichk…: ausgefüllt']);
      fireEvent.click(screen.getByRole('button', { name: 'Je Anmeldung' }));
      fireEvent.click(screen.getByRole('button', { name: 'Änderungen speichern' }));
      expect(gespeichert(mitAnsichten())[1]).toEqual({
        id: 'allerg',
        name: 'Allergien',
        filter: [{ spalte: 'frage:allergy', text: 'ausgefuellt' }],
      });
      expect(screen.queryByRole('button', { name: 'Änderungen speichern' })).toBeNull();
    });

    it('⋯ → Diese Ansicht: umbenennen, nach rechts, löschen mit „Rückgängig“ direkt darunter', () => {
      zeigenMit();
      fireEvent.click(reiter(/^Noch offen/));
      fireEvent.click(screen.getByRole('button', { name: 'Mehr zur Liste' }));
      const punkte = screen.getAllByRole('menuitem').map((m) => m.textContent);
      expect(punkte.slice(0, 5)).toEqual([
        'Ansicht umbenennen',
        'Spalten dieser Ansicht',
        'Ansicht nach links',
        'Ansicht nach rechts',
        'Ansicht löschen',
      ]);
      expect(
        screen.getByRole<HTMLButtonElement>('menuitem', { name: 'Ansicht nach links' }).disabled,
      ).toBe(true);
      expect(punkte).not.toContain('Spalten');
      expect(punkte).toContain('Rundmail an diese 2');
      fireEvent.click(screen.getByRole('menuitem', { name: 'Ansicht nach rechts' }));
      expect(gespeichert(mitAnsichten()).map((x: { id: string }) => x.id)).toEqual([
        'allerg',
        'offen',
      ]);
      menuPunkt('Ansicht umbenennen');
      const f = screen.getByRole('dialog', { name: 'Ansicht umbenennen' });
      fireEvent.change(within(f).getByLabelText('Name der Ansicht'), {
        target: { value: 'Offen' },
      });
      fireEvent.click(within(f).getByRole('button', { name: 'Speichern' }));
      expect(reiter(/^Offen 2/)).toBeTruthy();
      menuPunkt('Ansicht löschen');
      expect(screen.queryByRole('button', { name: /^Offen/ })).toBeNull();
      expect(reiter(/^Alle \d/).getAttribute('aria-pressed')).toBe('true');
      expect(screen.getByRole('status').textContent).toMatch(/^Ansicht „Offen“ gelöscht\./);
      fireEvent.click(screen.getByRole('button', { name: 'Rückgängig' }));
      expect(reiter(/^Offen 2/).getAttribute('aria-pressed')).toBe('true');
      expect(chips()).toEqual(['Bezahlt: offen']);
      expect(em.aendereEinstellungen).toHaveBeenCalledTimes(4);
    });

    it('„Spalten dieser Ansicht“ merkt die Spalten in der Ansicht – die des Teams bleiben', () => {
      zeigenMit();
      fireEvent.click(reiter(/^Noch offen/));
      menuPunkt('Spalten dieser Ansicht');
      const f = screen.getByRole('dialog');
      fireEvent.click(within(f).getByRole('checkbox', { name: 'Angemeldet am' }));
      fireEvent.click(within(f).getByRole('button', { name: 'Übernehmen' }));
      expect(spaltenKoepfe().map((k) => k.textContent)).not.toContain('Angemeldet am');
      const [offen] = gespeichert(mitAnsichten());
      expect(offen.tabelle?.anmeldung?.aus).toContain('am');
      expect(em.aendereEinstellungen.mock.calls[0][1](mitAnsichten()).tabelle).toBeUndefined();
      // In „Alle“ steht die Spalte weiter.
      fireEvent.click(reiter(/^Alle \d/));
      expect(spaltenKoepfe().map((k) => k.textContent)).toContain('Angemeldet am');
    });

    it('„＋ Ansicht“ legt eine leere Ansicht an; höchstens 12', () => {
      zeigen(drei());
      fireEvent.click(screen.getByRole('button', { name: '＋ Ansicht' }));
      const f = screen.getByRole('dialog', { name: 'Neue Ansicht' });
      expect(within(f).getByText(/keiner – du kannst ihn danach/)).toBeTruthy();
      fireEvent.change(within(f).getByLabelText('Name der Ansicht'), { target: { value: 'Leer' } });
      fireEvent.click(within(f).getByRole('button', { name: 'Speichern' }));
      expect(reiter(/^Leer 3/).getAttribute('aria-pressed')).toBe('true');
      expect(screen.getByText('Diese Ansicht hat keinen Filter.')).toBeTruthy();
      cleanup();
      const voll = {
        ...e(),
        ansichten: Array.from({ length: 12 }, (_, i) => ({
          id: `v${i}`,
          name: `V${i}`,
          filter: [],
        })),
      };
      zeigen(drei(), 10, false, true, false, false, voll);
      fireEvent.click(screen.getByRole('button', { name: '＋ Ansicht' }));
      expect(screen.queryByRole('dialog')).toBeNull();
      expect(screen.getByRole('alert').textContent).toMatch(/Höchstens 12 eigene Ansichten/);
    });

    it('„＋ Ansicht“ (Paket D): Hakenliste unter dem Namen – gespeichert werden genau die gewählten Spalten', () => {
      zeigen(drei());
      fireEvent.click(screen.getByRole('button', { name: '＋ Ansicht' }));
      const f = screen.getByRole('dialog', { name: 'Neue Ansicht' });
      const haken = () => within(f).getAllByRole<HTMLInputElement>('checkbox');
      // Vorgewählt: was die Tabelle jetzt zeigt (ohne den Namen – der steht immer vorn und ist keine Wahl).
      const ohneName = sichtbareSpalten(spaltenWahl(e(), 'anmeldung')).filter(
        (k) => !namensSpalten('anmeldung').includes(k),
      );
      // In der Liste stehen erst die Spalten „Zur Anmeldung“, dann die „Antworten“.
      const teamSichtbar = [
        ...ohneName.filter((k) => !istAntwortSpalte(k)),
        ...ohneName.filter(istAntwortSpalte),
      ];
      const titel = (k: string) =>
        spaltenKatalog(e(), 'anmeldung').find((x) => x.schluessel === k)!.titel;
      expect(
        haken()
          .filter((c) => c.checked)
          .map((c) => c.parentElement?.textContent),
      ).toEqual(teamSichtbar.map(titel));
      expect(within(f).queryByRole('checkbox', { name: 'Name' })).toBeNull();
      fireEvent.click(within(f).getByRole('button', { name: 'Keine' }));
      expect(haken().some((c) => c.checked)).toBe(false);
      fireEvent.click(within(f).getByRole('checkbox', { name: 'Telefon' }));
      fireEvent.change(within(f).getByLabelText('Name der Ansicht'), {
        target: { value: 'Nur Telefon' },
      });
      fireEvent.click(within(f).getByRole('button', { name: 'Speichern' }));
      const [neu] = em.aendereEinstellungen.mock.calls[0][1](e()).ansichten!;
      expect(neu.tabelle).toEqual({ anmeldung: wahlAusSpalten(e(), 'anmeldung', ['frage:tel']) });
      // Die Tabelle zeigt die Ansicht sofort mit diesen Spalten.
      const koepfe = spaltenKoepfe().map((k) => k.textContent);
      expect(koepfe).toContain('Telefon');
      expect(koepfe).not.toContain('Angemeldet am');
    });

    it('ohne Recht: Ansichten nutzen und filtern ja – anlegen, ändern, löschen nein', () => {
      zeigenMit(false);
      expect(screen.queryByRole('button', { name: '＋ Ansicht' })).toBeNull();
      filtern('Bezahlt', 'offen');
      expect(screen.queryByRole('button', { name: 'Als Ansicht speichern' })).toBeNull();
      fireEvent.click(reiter(/^Noch offen/));
      fireEvent.click(screen.getByRole('button', { name: 'Alle Filter entfernen' }));
      expect(screen.getByRole('button', { name: 'Verwerfen' })).toBeTruthy();
      expect(screen.queryByRole('button', { name: 'Änderungen speichern' })).toBeNull();
      fireEvent.click(screen.getByRole('button', { name: 'Mehr zur Liste' }));
      expect(screen.getAllByRole('menuitem').map((m) => m.textContent)).toEqual([
        'Spalten dieser Ansicht',
        'Druckliste (nur diese 3)',
        'Als Excel herunterladen',
      ]);
      // Spalten umstellen geht – nur hier, bis die Seite neu lädt.
      fireEvent.click(screen.getByRole('menuitem', { name: 'Spalten dieser Ansicht' }));
      const f = screen.getByRole('dialog');
      fireEvent.click(within(f).getByRole('checkbox', { name: 'Angemeldet am' }));
      fireEvent.click(within(f).getByRole('button', { name: 'Übernehmen' }));
      expect(spaltenKoepfe().map((k) => k.textContent)).not.toContain('Angemeldet am');
      expect(em.aendereEinstellungen).not.toHaveBeenCalled();
    });
  });
});

describe('Druckliste (A8-1)', () => {
  // Seit E6-O F4 ist das Fenster ein „dialog“ – gesucht wird nur darin, nicht auf der Seite dahinter.
  const fenster = () => screen.getByRole('dialog');
  // Das PDF ist fertig, sobald „Teilen …“ geht – nach jeder Änderung wird es neu gebaut.
  const pdfFertig = () =>
    waitFor(() =>
      expect(
        within(fenster()).getByRole<HTMLButtonElement>('button', { name: 'Teilen …' }).disabled,
      ).toBe(false),
    );
  const oeffnen = async () => {
    menuPunkt('Druckliste');
    await pdfFertig();
  };

  it('Vorschau mit Platz; Warteliste zuschaltbar; unverändert herunterladen merkt nichts', async () => {
    zeigen(fertig());
    await oeffnen();
    const vorschau = within(fenster()).getByLabelText('Vorschau');
    expect(within(vorschau).getByText('Beispiel, Jonas')).toBeTruthy();
    expect(within(vorschau).queryByText('1. Beispiel, Lena')).toBeNull();
    fireEvent.click(within(fenster()).getByRole('button', { name: 'Auch Warteliste (2)' }));
    expect(within(vorschau).getByText('1. Beispiel, Lena')).toBeTruthy();
    await pdfFertig();
    // Fenster wie ChurchTools (E6-O F4): beide Wege unten, „Teilen …“ zuletzt; „Heruntergeladen“ steht im Inhalt.
    expect(fensterKnoepfe().slice(-3)).toEqual(['Abbrechen', 'Herunterladen', 'Teilen …']);
    fireEvent.click(within(fenster()).getByRole('button', { name: 'Herunterladen' }));
    await waitFor(() => expect(tm.downloadPdf).toHaveBeenCalledTimes(1));
    expect(within(fenster()).getByRole('status').textContent).toBe('Heruntergeladen');
    expect(tm.downloadPdf.mock.calls[0][1]).toBe('Kinderfreizeit – Teilnehmer');
    expect(em.aendereEinstellungen).not.toHaveBeenCalled();
  });

  it('Spalten: „Alle“ wählt jede, „Keine“ keine (Alwins Test 10.12.2026)', async () => {
    zeigen(fertig());
    await oeffnen();
    // Die Hakenliste (Paket D, `SpaltenHaken`) – die Listen oben (Teilnehmer, Küche …) sind Knöpfe, keine Haken.
    const haken = () => within(fenster()).getAllByRole<HTMLInputElement>('checkbox');
    expect(haken().length).toBeGreaterThan(2);
    fireEvent.click(within(fenster()).getByRole('button', { name: 'Keine' }));
    expect(haken().every((x) => !x.checked)).toBe(true);
    fireEvent.click(within(fenster()).getByRole('button', { name: 'Alle' }));
    expect(haken().every((x) => x.checked)).toBe(true);
  });

  it('„Heruntergeladen“ gilt nur für das PDF, das heruntergeladen wurde – eine andere Wahl nimmt es weg', async () => {
    zeigen(fertig());
    await oeffnen();
    fireEvent.click(within(fenster()).getByRole('button', { name: 'Herunterladen' }));
    expect(within(fenster()).getByRole('status').textContent).toBe('Heruntergeladen');
    fireEvent.click(within(fenster()).getByRole('button', { name: 'Auch Warteliste (2)' }));
    await pdfFertig();
    expect(within(fenster()).queryByRole('status')).toBeNull();
  });

  it('lässt sich das PDF nicht bauen: Fehler im Fenster, kein Teilen', async () => {
    vi.mocked(LP.listenPdf).mockRejectedValueOnce(new Error('jsPDF'));
    zeigen(fertig());
    menuPunkt('Druckliste');
    expect((await within(fenster()).findByRole('alert')).textContent).toMatch(
      /antwortet gerade nicht/,
    );
    expect(
      within(fenster()).getByRole<HTMLButtonElement>('button', { name: 'PDF wird erstellt …' })
        .disabled,
    ).toBe(true);
  });

  it('andere Spalten → beim Teilen gemerkt; ohne Recht nicht', async () => {
    const r = zeigen(fertig());
    await oeffnen();
    fireEvent.click(within(fenster()).getByRole('checkbox', { name: 'Telefon' }));
    // Wer Haken setzt, stellt frei zusammen (Paket D).
    expect(
      within(fenster())
        .getByRole('button', { name: 'Frei zusammenstellen' })
        .getAttribute('aria-pressed'),
    ).toBe('true');
    await pdfFertig();
    fireEvent.click(within(fenster()).getByRole('button', { name: 'Teilen …' }));
    expect(tm.sharePdf).toHaveBeenCalledTimes(1);
    await waitFor(() => expect(r.onGespeichert).toHaveBeenCalled());
    const aendern = em.aendereEinstellungen.mock.calls[0][1];
    expect(aendern(e()).druck).toEqual({
      spalten: ['alter', 'kontakt', 'frage:tel'],
      sortierung: 'nachname',
    });

    cleanup();
    em.aendereEinstellungen.mockClear();
    zeigen(fertig(), 10, false, false);
    await oeffnen();
    fireEvent.click(within(fenster()).getByRole('checkbox', { name: 'Telefon' }));
    await pdfFertig();
    fireEvent.click(within(fenster()).getByRole('button', { name: 'Teilen …' }));
    expect(em.aendereEinstellungen).not.toHaveBeenCalled();
  });

  it('Listen nach dem Formular, „＋ weitere“ öffnet den Rest mit Hinweis (A8-2)', async () => {
    zeigen(fertig());
    await oeffnen();
    // Kinder-Event: Küche und Abholliste passen, Zimmer (keine Auswahl im Preis) erst hinter „＋ weitere“.
    expect(screen.getByRole('button', { name: 'Küche & Allergien' })).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Zimmer' })).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'Abholliste' }));
    await pdfFertig();
    expect(
      within(screen.getByLabelText('Vorschau')).getByText('Abgeholt von / Uhrzeit'),
    ).toBeTruthy();
    // Spalten gibt es nur bei den Teilnehmern (im Fenster – die Tabelle dahinter hat ihre eigene Spalte „Telefon“).
    expect(
      within(screen.getByRole('dialog')).queryByRole('checkbox', { name: 'Telefon' }),
    ).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: '＋ weitere' }));
    fireEvent.click(screen.getByRole('button', { name: 'Zimmer' }));
    expect(screen.getByText(/Im Preis gibt es keine Auswahl/)).toBeTruthy();
    await pdfFertig();
    fireEvent.click(screen.getByRole('button', { name: 'Herunterladen' }));
    await waitFor(() => expect(tm.downloadPdf).toHaveBeenCalled());
    expect(tm.downloadPdf.mock.calls.at(-1)![1]).toBe('Kinderfreizeit – Zimmer');
  });

  describe('Hakenliste, Ansichten als Vorlage, Unten zählen (Paket D)', () => {
    beforeEach(() => {
      em.aendereEinstellungen.mockReset();
      em.aendereEinstellungen.mockResolvedValue(e());
    });
    /** Eine eigene Ansicht „T-Shirts“ mit Alter und Fotos – ihre Spalten kommen aus dem Erzeuger `wahlAusSpalten`. */
    const mitAnsicht = (kurz = true) => {
      const x = e();
      if (kurz) x.formular.person.find((f) => f.id === 'foto')!.kurz = 'Fotos';
      return {
        ...x,
        ansichten: [
          {
            id: 'shirt',
            name: 'T-Shirts',
            filter: [],
            jePerson: true,
            tabelle: { person: wahlAusSpalten(x, 'person', ['alter', 'frage:foto']) },
          },
        ],
      };
    };
    const angehakt = () =>
      within(fenster())
        .getAllByRole<HTMLInputElement>('checkbox')
        .filter((c) => c.checked)
        .map((c) => c.parentElement?.textContent);
    const gedrueckt = (name: string) =>
      within(fenster()).getByRole('button', { name }).getAttribute('aria-pressed');
    const ausDemMenue = (name: RegExp) => {
      fireEvent.click(screen.getByRole('button', { name: 'Mehr zur Liste' }));
      fireEvent.click(screen.getByRole('menuitem', { name }));
    };

    it('Spalten als Hakenliste in zwei Gruppen, mit dem Kurznamen statt der ganzen Frage', async () => {
      zeigen(fertig(), 10, false, true, false, false, mitAnsicht());
      await oeffnen();
      const f = within(fenster());
      expect(f.getByRole('region', { name: 'Zur Person' })).toBeTruthy();
      const antworten = f.getByRole('region', { name: 'Antworten' });
      expect(within(antworten).getByRole('checkbox', { name: 'Fotos' })).toBeTruthy();
      expect(within(antworten).queryByRole('checkbox', { name: /Dürfen Fotos/ })).toBeNull();
      // Die Frage steht im title – für lange, per CSS gekürzte Überschriften.
      expect(within(antworten).getByTitle('Fotos')).toBeTruthy();
      // Tabellenkopf der Vorschau: ebenfalls der Kurzname.
      fireEvent.click(within(antworten).getByRole('checkbox', { name: 'Fotos' }));
      expect(
        within(within(fenster()).getByLabelText('Vorschau')).getByRole('columnheader', {
          name: 'Fotos',
        }),
      ).toBeTruthy();
    });

    it('Zeile „Liste“: feste Listen, deine Ansichten (Punkt), „Frei zusammenstellen“ – eine Ansicht belegt die Spalten vor', async () => {
      const x = mitAnsicht();
      zeigen(fertig(), 10, false, true, false, false, x);
      await oeffnen();
      expect(gedrueckt('Teilnehmer')).toBe('true');
      expect(within(fenster()).getByRole('button', { name: 'Frei zusammenstellen' })).toBeTruthy();
      fireEvent.click(within(fenster()).getByRole('button', { name: 'T-Shirts' }));
      expect(gedrueckt('T-Shirts')).toBe('true');
      // Erwartet: genau die Spalten, die die Ansicht der Druckliste mitgibt – Titel aus dem Katalog der Druckliste.
      const erwartet = ansichtDruckSpalten(x, x.ansichten[0]).map(
        (k) => teilnehmerSpalten(x).find((s) => s.schluessel === k)!.titel,
      );
      expect(erwartet).toEqual(['Alter', 'Fotos']);
      expect(angehakt()).toEqual(erwartet);
      await pdfFertig();
      const vorschau = within(fenster()).getByLabelText('Vorschau');
      expect(
        within(vorschau)
          .getAllByRole('columnheader')
          .map((c) => c.textContent),
      ).toEqual(['Name', ...erwartet]);
      // Das Blatt heißt wie die Ansicht – auch die Datei.
      fireEvent.click(within(fenster()).getByRole('button', { name: 'Herunterladen' }));
      await waitFor(() => expect(tm.downloadPdf).toHaveBeenCalled());
      expect(tm.downloadPdf.mock.calls.at(-1)![1]).toBe('Kinderfreizeit – T-Shirts');
      // Ein Haken ändern → „Frei zusammenstellen“.
      fireEvent.click(within(fenster()).getByRole('checkbox', { name: 'Telefon' }));
      expect(gedrueckt('Frei zusammenstellen')).toBe('true');
      expect(gedrueckt('T-Shirts')).toBe('false');
      // Zurück auf „Teilnehmer“: die gemerkten Spalten der Veranstaltung.
      fireEvent.click(within(fenster()).getByRole('button', { name: 'Teilnehmer' }));
      expect(angehakt()).toEqual(
        druckWahlFuer(x).spalten.map(
          (k) => teilnehmerSpalten(x).find((s) => s.schluessel === k)!.titel,
        ),
      );
    });

    it('aus einer Ansicht geöffnet (Reiter aktiv): sie ist vorgewählt; ihre Spalten werden nicht als Druck-Wahl der Veranstaltung gemerkt', async () => {
      zeigen(fertig(), 10, false, true, false, false, mitAnsicht());
      fireEvent.click(screen.getByRole('button', { name: /^T-Shirts/ }));
      ausDemMenue(/^Druckliste/);
      await pdfFertig();
      expect(gedrueckt('T-Shirts')).toBe('true');
      expect(gedrueckt('Teilnehmer')).toBe('false');
      expect(angehakt()).toEqual(['Alter', 'Fotos']);
      fireEvent.click(within(fenster()).getByRole('button', { name: 'Teilen …' }));
      expect(tm.sharePdf).toHaveBeenCalled();
      expect(em.aendereEinstellungen).not.toHaveBeenCalled();
    });

    it('„Als Ansicht merken …“ nur bei „Frei zusammenstellen“ – öffnet „Neue Ansicht“ mit genau diesen Spalten und speichert sie', async () => {
      const x = mitAnsicht();
      zeigen(fertig(), 10, false, true, false, false, x);
      await oeffnen();
      expect(within(fenster()).queryByRole('button', { name: /Als Ansicht merken/ })).toBeNull();
      fireEvent.click(within(fenster()).getByRole('button', { name: 'Keine' }));
      fireEvent.click(within(fenster()).getByRole('checkbox', { name: 'Telefon' }));
      fireEvent.click(within(fenster()).getByRole('checkbox', { name: 'Fotos' }));
      fireEvent.click(within(fenster()).getByRole('button', { name: 'Als Ansicht merken …' }));
      await waitFor(() =>
        expect(screen.getByRole('dialog', { name: 'Neue Ansicht' })).toBeTruthy(),
      );
      expect(screen.queryByRole('dialog', { name: 'Druckliste' })).toBeNull();
      const neu = within(screen.getByRole('dialog', { name: 'Neue Ansicht' }));
      expect(
        neu
          .getAllByRole<HTMLInputElement>('checkbox')
          .filter((c) => c.checked)
          .map((c) => c.parentElement?.textContent),
      ).toEqual(['Fotos', 'Telefon']);
      fireEvent.change(neu.getByLabelText('Name der Ansicht'), { target: { value: 'Fotoliste' } });
      fireEvent.click(neu.getByRole('button', { name: 'Speichern' }));
      const gespeichert = em.aendereEinstellungen.mock.calls[0][1](x).ansichten ?? [];
      expect(gespeichert).toHaveLength(2);
      expect(gespeichert[1]).toMatchObject({
        name: 'Fotoliste',
        jePerson: true,
        tabelle: { person: wahlAusSpalten(x, 'person', ['frage:foto', 'frage:tel']) },
      });
    });

    it('Unten zählen: von selbst an, sobald eine Auswahl-Spalte gewählt ist – Vorschau und PDF zählen gleich', async () => {
      zeigen(fertig(), 10, false, true, false, false, mitAnsicht());
      await oeffnen();
      // Ohne Auswahl-Spalte gibt es den Schalter nicht.
      expect(within(fenster()).queryByRole('button', { name: /Unten zählen/ })).toBeNull();
      fireEvent.click(within(fenster()).getByRole('checkbox', { name: 'Fotos' }));
      const schalter = within(fenster()).getByRole('button', { name: /Unten zählen/ });
      expect(schalter.getAttribute('aria-pressed')).toBe('true');
      await pdfFertig();
      const vorschau = within(fenster()).getByLabelText('Vorschau');
      expect(within(vorschau).getByText('Fotos', { selector: 'b' })).toBeTruthy();
      expect(within(vorschau).getByText('Ja: 1')).toBeTruthy();
      // Das PDF bekommt dieselbe Zählung wie die Vorschau (EINE Rechnung: `DruckTabelle.zaehlung`).
      const blatt = vi.mocked(LP.listenPdf).mock.calls.at(-1)![0];
      expect(blatt.zaehlung).toEqual([{ titel: 'Fotos', zahlen: ['Ja: 1'] }]);
      // Ausschalten → weg, in Vorschau und PDF.
      fireEvent.click(schalter);
      await pdfFertig();
      expect(within(vorschau).queryByText('Ja: 1')).toBeNull();
      expect(vi.mocked(LP.listenPdf).mock.calls.at(-1)![0].zaehlung).toBeUndefined();
    });
  });
});

describe('Spalten wählen (U2-3)', () => {
  beforeEach(() => {
    em.aendereEinstellungen.mockReset();
    em.aendereEinstellungen.mockResolvedValue(e());
  });
  const kopf = () => spaltenKoepfe().map((k) => k.textContent);
  const fenster = () => screen.getByRole('dialog');
  const spalten = () => menuPunkt('Spalten');
  const haken = (name: string) =>
    fireEvent.click(within(fenster()).getByRole('checkbox', { name }));
  const uebernehmen = () =>
    fireEvent.click(within(fenster()).getByRole('button', { name: 'Übernehmen' }));
  /** Was gespeichert würde – die Änderung, angewandt auf die frisch gelesenen Einstellungen. */
  const gespeichert = () => em.aendereEinstellungen.mock.calls[0][1](e()).tabelle;

  it('ausblenden → die Tabelle zeigt es sofort, gemerkt fürs Team (nur die Abweichung)', async () => {
    const r = zeigen(fertig());
    expect(kopf()).toContain('Angemeldet am');
    spalten();
    expect(screen.getByRole('dialog', { name: 'Spalten – je Anmeldung' })).toBeTruthy();
    expect(within(fenster()).getByText('Gilt für alle im Team.', { exact: false })).toBeTruthy();
    haken('Angemeldet am');
    // Erst „Übernehmen“ ändert etwas.
    expect(kopf()).toContain('Angemeldet am');
    uebernehmen();
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(kopf()).not.toContain('Angemeldet am');
    await waitFor(() => expect(r.onGespeichert).toHaveBeenCalled());
    expect(em.aendereEinstellungen.mock.calls[0][0]).toBe(165);
    expect(gespeichert()?.anmeldung?.aus).toEqual(['am']);
    expect(gespeichert()?.person).toBeUndefined();
  });

  it('„Keine“ lässt nur die Angehefteten, „Alle“ zeigt wieder jede Spalte (Alwins Test 10.12.2026)', () => {
    zeigen(fertig());
    const vorher = kopf();
    spalten();
    fireEvent.click(within(fenster()).getByRole('button', { name: 'Keine' }));
    uebernehmen();
    expect(kopf()).toEqual(['Name']);
    spalten();
    fireEvent.click(within(fenster()).getByRole('button', { name: 'Alle' }));
    uebernehmen();
    expect(kopf()).toEqual(vorher);
  });

  it('anheften: mehrere, vorn in der Reihenfolge des Anheftens; nur die erste bleibt am Handy stehen (Klasse)', () => {
    zeigen(fertig());
    spalten();
    fireEvent.click(within(fenster()).getByRole('button', { name: '„Telefon“ anheften' }));
    expect(within(fenster()).getByRole('region', { name: 'Angeheftet' }).textContent).toMatch(
      /Name1\..*Telefon2\./s,
    );
    expect(
      within(fenster())
        .getByRole('button', { name: '„Telefon“ nicht mehr anheften' })
        .getAttribute('aria-pressed'),
    ).toBe('true');
    uebernehmen();
    expect(kopf().slice(0, 3)).toEqual(['Name', 'Telefon', 'Nr.']);
    const name = screen.getByRole('columnheader', { name: 'Name' });
    const tel = screen.getByRole('columnheader', { name: 'Telefon' });
    expect(name.className).toMatch(/ersteFest/);
    expect(name.className).not.toMatch(/festEnde/);
    expect(tel.className).toMatch(/fest/);
    expect(tel.className).toMatch(/festEnde/);
    expect(tel.className).not.toMatch(/ersteFest/);
    expect(screen.getByRole('columnheader', { name: 'Nr.' }).className).not.toMatch(/fest/);
  });

  it('verschieben mit den Pfeilen; angeheftet ist das Häkchen gesperrt; die letzte Spalte bleibt', () => {
    zeigen(fertig());
    spalten();
    expect(within(fenster()).getByRole('checkbox', { name: 'Name' })).toHaveProperty(
      'disabled',
      true,
    );
    expect(within(fenster()).getByRole('button', { name: '„Nr.“ nach oben' })).toHaveProperty(
      'disabled',
      true,
    );
    fireEvent.click(within(fenster()).getByRole('button', { name: '„Nr.“ nach unten' }));
    uebernehmen();
    expect(kopf().slice(0, 3)).toEqual(['Name', 'Personen', 'Nr.']);
    spalten();
    // „Wie zu Beginn“ holt die Vorgabe zurück – gleicht sie der gemerkten Wahl nicht, wird sie gemerkt.
    fireEvent.click(within(fenster()).getByRole('button', { name: 'Wie zu Beginn' }));
    uebernehmen();
    expect(kopf().slice(0, 3)).toEqual(['Name', 'Nr.', 'Personen']);
  });

  it('je Person eigene Wahl: die Fragen der Anmeldung stehen unter „Ausgeblendet“ und lassen sich zeigen', async () => {
    zeigen(fertig());
    fireEvent.click(screen.getByRole('button', { name: 'Je Person' }));
    expect(kopf()).not.toContain('Telefon');
    spalten();
    expect(screen.getByRole('dialog', { name: 'Spalten – je Person' })).toBeTruthy();
    expect(
      within(within(fenster()).getByRole('region', { name: 'Ausgeblendet' })).getByRole(
        'checkbox',
        { name: 'Telefon' },
      ),
    ).toBeTruthy();
    haken('Telefon');
    uebernehmen();
    expect(kopf()).toContain('Telefon');
    await waitFor(() => expect(em.aendereEinstellungen).toHaveBeenCalled());
    expect(gespeichert()?.person?.aus).not.toContain('frage:tel');
    expect(gespeichert()?.anmeldung).toBeUndefined();
    // Die Ansicht je Anmeldung bleibt, wie sie war.
    fireEvent.click(screen.getByRole('button', { name: 'Je Anmeldung' }));
    expect(kopf()).toContain('Angemeldet am');
  });

  it('ohne Recht: gilt nur hier, nichts wird gespeichert; unverändert übernehmen speichert auch nichts', () => {
    zeigen(fertig(), 10, false, false);
    spalten();
    expect(within(fenster()).getByText(/gilt nur hier, bis die Seite neu lädt/)).toBeTruthy();
    haken('Angemeldet am');
    uebernehmen();
    expect(kopf()).not.toContain('Angemeldet am');
    expect(em.aendereEinstellungen).not.toHaveBeenCalled();
    cleanup();
    zeigen(fertig());
    spalten();
    uebernehmen();
    expect(em.aendereEinstellungen).not.toHaveBeenCalled();
  });

  it('Sortierung nach einer ausgeblendeten Spalte fällt weg; Fehler beim Speichern wird genannt', async () => {
    em.aendereEinstellungen.mockRejectedValue(new Error('kaputt'));
    zeigen(fertig());
    fireEvent.click(
      within(screen.getByRole('columnheader', { name: 'Angemeldet am' })).getByRole('button'),
    );
    spalten();
    haken('Angemeldet am');
    uebernehmen();
    expect((await screen.findByRole('alert')).textContent).toMatch(
      /Die Spalten sind nur hier umgestellt, nicht für das Team gemerkt/,
    );
    expect(kopf()).not.toContain('Angemeldet am');
    // Wieder eingeblendet: nicht mehr sortiert – die Liste stand nach einer Spalte, die man nicht sah.
    spalten();
    haken('Angemeldet am');
    uebernehmen();
    expect(
      screen.getByRole('columnheader', { name: 'Angemeldet am' }).getAttribute('aria-sort'),
    ).toBeNull();
  });

  it('bei „Abgesagt“ kein Knopf „Spalten“ (feste Spalten)', () => {
    zeigen(fertig());
    const hatSpalten = () => {
      fireEvent.click(screen.getByRole('button', { name: 'Mehr zur Liste' }));
      const da = screen.queryByRole('menuitem', { name: 'Spalten' }) !== null;
      fireEvent.click(screen.getByRole('button', { name: 'Mehr zur Liste' }));
      return da;
    };
    expect(hatSpalten()).toBe(true);
    fireEvent.click(screen.getByRole('button', { name: /^Abgesagt/ }));
    expect(hatSpalten()).toBe(false);
  });
});

describe('Zeilen anheften (U2-4)', () => {
  afterEach(() => {
    vi.restoreAllMocks();
    localStorage.clear();
  });
  /** Drei Anmeldungen: AAAAAA bezahlt, BBBBBB offen, CCCCCC wartet (alle „Maria Beispiel“ – die Nr. unterscheidet). */
  const drei = () =>
    fertig(
      [
        ...mitglieder('AAAAAA', [true, true], 10, { bezahlt: true }),
        ...mitglieder('BBBBBB', [true, false], 20),
        ...mitglieder('CCCCCC', [false, false], 30),
      ],
      [dazu(10, '2026-10-17'), dazu(20, '2026-10-18'), dazu(30, '2026-10-19')],
    );
  const tabelle = () => screen.getByRole('table', { name: /Anmeldungen|Personen/ });
  const reihe = () =>
    within(tabelle())
      .getAllByRole('row')
      .slice(1, -1)
      .map((r) => /([A-Z]{6})/.exec(r.textContent ?? '')?.[1]);
  const nadeln = () =>
    within(tabelle()).getAllByRole('button', { name: /oben anheften|nicht mehr anheften/ });
  const gemerkt = () =>
    JSON.parse(localStorage.getItem('anmeldungen.zeilen-oben.165') ?? '[]') as string[];

  it('Nadel heftet eine Zeile oben an, gemerkt auf diesem Gerät – nach dem Neuladen noch oben', () => {
    zeigen(drei());
    expect(reihe()).toEqual(['AAAAAA', 'BBBBBB', 'CCCCCC']);
    expect(screen.getByRole('columnheader', { name: 'Angeheftet' })).toBeTruthy();
    fireEvent.click(nadeln()[2]);
    expect(reihe()).toEqual(['CCCCCC', 'AAAAAA', 'BBBBBB']);
    const an = nadeln()[0];
    expect(an.getAttribute('aria-pressed')).toBe('true');
    expect(an.getAttribute('aria-label')).toBe('Zeile nicht mehr anheften');
    expect(an.closest('tr')!.className).toMatch(/oben/);
    expect(an.closest('tr')!.className).toMatch(/trenn/);
    expect(gemerkt()).toHaveLength(1);
    // Die Nadel öffnet nicht das Fenster der Anmeldung.
    expect(screen.queryByRole('dialog')).toBeNull();
    cleanup();
    zeigen(drei());
    expect(reihe()).toEqual(['CCCCCC', 'AAAAAA', 'BBBBBB']);
    fireEvent.click(nadeln()[0]);
    expect(reihe()).toEqual(['AAAAAA', 'BBBBBB', 'CCCCCC']);
    expect(gemerkt()).toEqual([]);
  });

  it('bleibt beim Sortieren oben; die Sortierung gilt darunter', () => {
    zeigen(drei());
    fireEvent.click(nadeln()[0]); // AAAAAA
    const nr = () =>
      within(screen.getByRole('columnheader', { name: /^Nr\./ })).getByRole('button');
    fireEvent.click(nr());
    fireEvent.click(nr()); // absteigend
    expect(reihe()).toEqual(['AAAAAA', 'CCCCCC', 'BBBBBB']);
  });

  it('folgt dem Reiter: nur dort oben, wo die Zeile ohnehin steht', () => {
    zeigen(drei());
    fireEvent.click(screen.getByRole('button', { name: /^Warteliste/ }));
    // Ohne Nadel nach dem Warteplatz (beide 1 → wie die Liste).
    expect(reihe()).toEqual(['BBBBBB', 'CCCCCC']);
    fireEvent.click(screen.getByRole('button', { name: /^Alle/ }));
    fireEvent.click(nadeln()[2]); // CCCCCC – alle warten, nichts zu zahlen
    fireEvent.click(screen.getByRole('button', { name: /^Zahlung offen/ }));
    expect(reihe()).toEqual(['BBBBBB']);
    expect(within(tabelle()).getAllByRole('row')[1].className).not.toMatch(/oben/);
    fireEvent.click(screen.getByRole('button', { name: /^Warteliste/ }));
    expect(reihe()).toEqual(['CCCCCC', 'BBBBBB']);
  });

  it('je Person eigene Nadeln; bei „Abgesagt“ keine', () => {
    zeigen(drei());
    fireEvent.click(nadeln()[1]); // Anmeldung BBBBBB
    fireEvent.click(screen.getByRole('button', { name: 'Je Person' }));
    expect(nadeln().every((n) => n.getAttribute('aria-pressed') === 'false')).toBe(true);
    const letzte = nadeln().at(-1)!;
    const wer = letzte.closest('tr')!.textContent;
    fireEvent.click(letzte);
    expect(nadeln()[0].getAttribute('aria-pressed')).toBe('true');
    expect(nadeln()[0].closest('tr')!.textContent).toBe(wer);
    expect(reihe()[0]).toBe('CCCCCC');
    fireEvent.click(screen.getByRole('button', { name: /^Abgesagt/ }));
    expect(screen.queryByRole('columnheader', { name: 'Angeheftet' })).toBeNull();
  });

  it('was es nicht mehr gibt, fällt beim nächsten Anheften aus dem Speicher; ohne Speicher geht es trotzdem', () => {
    localStorage.setItem('anmeldungen.zeilen-oben.165', JSON.stringify(['längst-abgesagt']));
    zeigen(drei());
    fireEvent.click(nadeln()[0]);
    expect(gemerkt()).toHaveLength(1);
    expect(gemerkt()).not.toContain('längst-abgesagt');
    cleanup();
    localStorage.clear();
    vi.spyOn(Storage.prototype, 'getItem').mockImplementation(() => {
      throw new Error('gesperrt');
    });
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw new Error('gesperrt');
    });
    zeigen(drei());
    fireEvent.click(nadeln()[2]);
    expect(reihe()[0]).toBe('CCCCCC');
  });
});

describe('Sprung aus der Nachprüfung (F1e)', () => {
  it('mit `startOffen` ist das Fenster dieser Anmeldung gleich offen', () => {
    zeigen(fertig(), 10, false, true, false, false, e(), 'AAAAAA');
    expect(screen.getByRole('dialog')).toBeTruthy();
    expect(screen.getByText('Für die ganze Anmeldung · gilt für Jonas, Lena')).toBeTruthy();
  });
});

// ── F2d: Anmeldung von Hand in Schritten (Klick-Runde 8: „auch in Schritten“; Entwurf f2-schritte-v1, Von Hand) ──
describe('Von Hand in Schritten (F2d)', () => {
  beforeEach(() => {
    Element.prototype.scrollIntoView = () => Promise.resolve() as unknown as void;
    mm.gruppenfelderLaden.mockResolvedValue(FELDER);
    hm.meinName.mockResolvedValue('Alwin Friesen');
    pm.personenSuchen.mockResolvedValue([
      {
        personId: 50,
        vor: 'Paul',
        nach: 'Probe',
        geburtstag: '2016-04-03',
        email: null,
        adresse: null,
      },
    ]);
    hm.vonHandAnmelden.mockResolvedValue({
      personId: 50,
      warteplatz: null,
      rueckgaengig: vi.fn(),
      adresseFehlt: false,
      anredeFehlt: false,
    });
  });
  afterEach(() => {
    delete (Element.prototype as { scrollIntoView?: unknown }).scrollIntoView;
  });
  const feld = (id: string) => document.getElementById(id) as HTMLInputElement;
  const tippen = (id: string, wert: string) =>
    fireEvent.change(feld(id), { target: { value: wert } });
  const schritt = (id: string, frage: string, bed?: Bedingung) => ({
    id,
    art: 'eigen' as const,
    typ: 'schritt' as const,
    frage,
    hilfe: '',
    zustand: 'freiwillig' as const,
    antworten: [],
    ...(bed ? { bed } : {}),
  });
  const TEL: Bedingung = { modus: 'eine', regeln: [{ feld: 'tel', op: 'ausgefuellt' }] };
  /** Kontakt auf Seite 1, „Kind“ mit den Fragen je Person, „Fotos“ (nur mit Telefon) vor der Foto-Erlaubnis. */
  function inSchritten() {
    const x = e();
    x.preis.extras = [{ bezeichnung: 'Bettwäsche leihen', preisCent: 800, gilt: 'person' }];
    const p = x.formular.person;
    p.unshift(schritt('s2', 'Kind'));
    p.splice(
      p.findIndex((f) => f.id === 'foto'),
      0,
      schritt('s3', 'Fotos', TEL),
    );
    return x;
  }
  const stufe = () => screen.getByText(/^Schritt \d von \d/).textContent;
  async function paulWaehlen(x: ReturnType<typeof e>) {
    zeigen(fertig(), 10, false, true, false, false, x);
    fireEvent.click(screen.getByRole('button', { name: 'Von Hand' }));
    fireEvent.change(screen.getByRole('searchbox', { name: 'Name' }), {
      target: { value: 'Probe' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Suchen' }));
    fireEvent.click(await screen.findByRole('button', { name: /Paul Probe/ }));
  }

  it('blättert wie das Formular: Weiter prüft nur die Seite, der Schritt „Fotos“ kommt mit dem Telefon dazu, am Ende Platz und Anmelden', async () => {
    await paulWaehlen(inSchritten());
    expect(stufe()).toBe('Schritt 1 von 2 · Deine Angaben');
    expect(fensterKnoepfe().slice(-2)).toEqual(['Abbrechen', 'Weiter']);
    // Fragen je Person, Unterschrift, Platz und Betrag kommen später.
    expect(screen.queryByText('Paul Probe', { selector: 'h3' })).toBeNull();
    expect(screen.queryByRole('button', { name: 'Unterschrift liegt auf Papier vor' })).toBeNull();
    expect(screen.queryByText('Warteliste 2')).toBeNull();
    expect(screen.queryByText(/Bettwäsche leihen/)).toBeNull();

    fireEvent.click(screen.getByRole('button', { name: 'Weiter' }));
    expect(screen.getByText('Bitte die markierten Felder ausfüllen.')).toBeTruthy();
    // Die fehlenden Felder sind markiert – wie beim Anmelden.
    expect(screen.getAllByText('Bitte Vornamen eintragen.').length).toBeGreaterThan(0);
    expect(stufe()).toBe('Schritt 1 von 2 · Deine Angaben');

    tippen('af-anmeldung.name-vor', 'Petra');
    tippen('af-anmeldung.name-nach', 'Probe');
    tippen('af-anmeldung.tel', '0170 1');
    tippen('af-anmeldung.eltern-0-vor', 'Petra');
    tippen('af-anmeldung.eltern-0-nach', 'Probe');
    tippen('af-anmeldung.eltern-0-tel', '0170 1');
    fireEvent.click(screen.getByLabelText(/einverstanden/));
    // Mit Telefon gibt es „Fotos“ – drei Schritte.
    expect(stufe()).toBe('Schritt 1 von 3 · Deine Angaben');
    fireEvent.click(screen.getByRole('button', { name: 'Weiter' }));
    expect(screen.queryByText('Bitte die markierten Felder ausfüllen.')).toBeNull();
    expect(stufe()).toBe('Schritt 2 von 3 · Kind');
    expect(screen.getByText('Paul Probe', { selector: 'h3' })).toBeTruthy();
    expect(screen.queryByText('Für die Anmeldung')).toBeNull();
    expect(screen.queryByRole('radio', { name: 'Ja' })).toBeNull();

    fireEvent.click(screen.getByRole('button', { name: 'Weiter' }));
    expect(stufe()).toBe('Schritt 3 von 3 · Fotos');
    expect(fensterKnoepfe().slice(-2)).toEqual(['Abbrechen', 'Anmelden']);
    expect(screen.getByText('Warteliste 2')).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Unterschrift liegt auf Papier vor' })).toBeTruthy();
    expect(screen.getByText(/Bettwäsche leihen/)).toBeTruthy();
    // Die Foto-Erlaubnis ist Pflicht – ohne sie bleibt es bei der Meldung.
    fireEvent.click(screen.getByRole('button', { name: 'Anmelden' }));
    expect(screen.getByText('Bitte die markierten Felder ausfüllen.')).toBeTruthy();
    expect(hm.vonHandAnmelden).not.toHaveBeenCalled();

    // „‹“ oben: eine Seite zurück, die Antworten bleiben, die Meldung geht weg.
    fireEvent.click(screen.getByRole('button', { name: 'Zurück' }));
    expect(screen.queryByText('Bitte die markierten Felder ausfüllen.')).toBeNull();
    expect(stufe()).toBe('Schritt 2 von 3 · Kind');
    fireEvent.click(screen.getByRole('button', { name: 'Zurück' }));
    expect(feld('af-anmeldung.tel').value).toBe('0170 1');
    fireEvent.click(screen.getByRole('button', { name: 'Weiter' }));
    fireEvent.click(screen.getByRole('button', { name: 'Weiter' }));

    fireEvent.click(screen.getByRole('radio', { name: 'Ja' }));
    fireEvent.click(screen.getByRole('button', { name: 'Unterschrift liegt auf Papier vor' }));
    fireEvent.click(screen.getByRole('button', { name: 'Anmelden' }));
    await waitFor(() => expect(hm.vonHandAnmelden).toHaveBeenCalled());
    const plan = hm.vonHandAnmelden.mock.calls[0][1];
    expect(plan.felder[e().ctFelder.kontakt]).toBe('Petra Probe');
  });

  it('auf der ersten Seite führt „‹“ zurück zur Suche', async () => {
    await paulWaehlen(inSchritten());
    fireEvent.click(screen.getByRole('button', { name: 'Zurück' }));
    // Suchtext und Treffer stehen noch da – man wählt neu, ohne nochmal zu suchen.
    expect(screen.getByRole('searchbox', { name: 'Name' })).toHaveProperty('value', 'Probe');
    expect(
      within(screen.getByRole('list', { name: 'Gefunden' })).getByRole('button', {
        name: /Paul Probe/,
      }),
    ).toBeTruthy();
  });

  it('Person dazu: nur Seiten mit Fragen je Person; eine Pflichtfrage in einem übersprungenen Kontakt-Schritt hält nicht auf', async () => {
    const x = e();
    // „Mitarbeit“ am Ende der Kontakt-Fragen nur ohne Telefon – Maria hat eins. Die Allergien (Pflicht) stehen vor
    // dem ersten Schritt der Personen, gehören also zu „Mitarbeit“ und werden übersprungen.
    x.formular.anmeldung.push(
      schritt('s2', 'Mitarbeit', { modus: 'eine', regeln: [{ feld: 'tel', op: 'leer' }] }),
    );
    const p = x.formular.person;
    const allergie = p.splice(
      p.findIndex((f) => f.id === 'allergy'),
      1,
    )[0];
    p.unshift({ ...allergie, zustand: 'pflicht' }, schritt('s3', 'Kind'));
    pm.personenSuchen.mockResolvedValue([
      {
        personId: 50,
        vor: 'Paul',
        nach: 'Beispiel',
        geburtstag: '2018-04-03',
        email: null,
        adresse: null,
      },
    ]);
    const z = zeigen(fertig(), 10, false, true, false, false, x);
    fireEvent.click(screen.getByRole('button', { name: /Maria Beispiel/ }));
    fireEvent.click(screen.getByRole('button', { name: '＋ Person dazu' }));
    fireEvent.change(screen.getByRole('searchbox', { name: 'Name' }), {
      target: { value: 'Paul' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Suchen' }));
    fireEvent.click(await screen.findByRole('button', { name: /Paul Beispiel/ }));
    // Schritt 1 (nur Kontakt) und „Mitarbeit“ (übersprungen) fallen weg.
    expect(stufe()).toBe('Schritt 1 von 1 · Kind');
    expect(screen.queryByLabelText(/Allergien/)).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: /Trotzdem einen Platz geben/ }));
    fireEvent.click(screen.getByRole('radio', { name: 'Ja' }));
    fireEvent.click(screen.getByRole('button', { name: 'Anmelden' }));
    expect(screen.queryByText('Bitte die markierten Felder ausfüllen.')).toBeNull();
    await waitFor(() => expect(z.onGespeichert).toHaveBeenCalled());
  });
});

// ── F3b: freie Antwort bei der Anmeldung von Hand ──
describe('Von Hand: freie Antwort (F3b)', () => {
  const NOCH_NICHT = 'Weiß ich noch nicht';
  const TEXT_SPALTE = 999;
  beforeEach(() => {
    Element.prototype.scrollIntoView = () => Promise.resolve() as unknown as void;
    const felder = new Map(FELDER);
    felder.set(612, {
      ...FELDER.get(612)!,
      options: [...(FELDER.get(612)!.options ?? []), { id: '117', name: NOCH_NICHT }],
    });
    felder.set(TEXT_SPALTE, {
      id: TEXT_SPALTE,
      name: `Fotos (${NOCH_NICHT})`,
      fieldTypeCode: 'text',
    });
    mm.gruppenfelderLaden.mockResolvedValue(felder);
    hm.meinName.mockResolvedValue('Alwin Friesen');
    pm.personenSuchen.mockResolvedValue([
      {
        personId: 50,
        vor: 'Paul',
        nach: 'Probe',
        geburtstag: '2016-04-03',
        email: null,
        adresse: null,
      },
    ]);
    hm.vonHandAnmelden.mockResolvedValue({
      personId: 50,
      warteplatz: null,
      rueckgaengig: vi.fn(),
      adresseFehlt: false,
      anredeFehlt: false,
    });
  });
  afterEach(() => {
    delete (Element.prototype as { scrollIntoView?: unknown }).scrollIntoView;
  });
  const tippen = (id: string, wert: string) =>
    fireEvent.change(document.getElementById(id)!, { target: { value: wert } });

  it('Text der freien Antwort: Feld klappt auf, ist bei Pflicht nötig und landet in seiner Spalte', async () => {
    const x = e();
    x.formular.person.find((f) => f.id === 'foto')!.frei = { name: NOCH_NICHT, textfeld: 'auf' };
    x.ctFelder = { ...x.ctFelder, 'foto.frei': TEXT_SPALTE };
    zeigen(fertig(), 10, false, true, false, false, x);
    fireEvent.click(screen.getByRole('button', { name: 'Von Hand' }));
    fireEvent.change(screen.getByRole('searchbox', { name: 'Name' }), {
      target: { value: 'Probe' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Suchen' }));
    fireEvent.click(await screen.findByRole('button', { name: /Paul Probe/ }));
    tippen('af-anmeldung.name-vor', 'Petra');
    tippen('af-anmeldung.name-nach', 'Probe');
    tippen('af-anmeldung.tel', '0170 1');
    tippen('af-anmeldung.eltern-0-vor', 'Petra');
    tippen('af-anmeldung.eltern-0-nach', 'Probe');
    tippen('af-anmeldung.eltern-0-tel', '0170 1');
    fireEvent.click(screen.getByLabelText(/einverstanden/));
    fireEvent.click(screen.getByRole('radio', { name: NOCH_NICHT }));
    fireEvent.click(screen.getByRole('button', { name: /Trotzdem einen Platz geben/ }));
    fireEvent.click(screen.getByRole('button', { name: 'Anmelden' }));
    expect(screen.getByText(`Bitte „${NOCH_NICHT}“ eintragen.`)).toBeTruthy();
    expect(hm.vonHandAnmelden).not.toHaveBeenCalled();
    tippen('af-personen.0.foto-frei', 'fragt die Eltern');
    fireEvent.click(screen.getByRole('button', { name: 'Anmelden' }));
    await waitFor(() => expect(hm.vonHandAnmelden).toHaveBeenCalled());
    const plan = hm.vonHandAnmelden.mock.calls[0][1];
    expect(plan.felder[x.ctFelder.foto]).toBe('117');
    expect(plan.felder[TEXT_SPALTE]).toBe('fragt die Eltern');
  });
});

describe('Adresse im Fenster einer Anmeldung (F4b)', () => {
  /** Jonas wohnt in Lohmar, Lena in Engelskirchen – aus dem Profil. */
  const mitAdressen = () =>
    ({
      art: 'fertig',
      stand: {
        ...mitgliederstandAus(
          mitglieder('AAAAAA', [true, false], 10),
          [dazu(10, '2026-10-17')],
          FELDER,
          new Set([35]),
          new Map([
            [
              10,
              {
                ...PERSONEN.get(10)!,
                adresse: { strasse: 'Hauptstr. 4', plz: '53797', ort: 'Lohmar' },
              },
            ],
            [
              11,
              {
                ...PERSONEN.get(11)!,
                adresse: { strasse: 'Am Bach 2', plz: '51766', ort: 'Engelskirchen' },
              },
            ],
          ]),
        ),
        verlaufGekuerzt: false,
      },
    }) as const;
  const mitBaustein = () => {
    const x = e();
    x.formular.anmeldung.splice(2, 0, {
      ...EMPFOHLEN.find((y) => y.id === 'adresse')!.feld,
    });
    return x;
  };

  it('fragt das Formular nach der Adresse, steht je Person die aus ihrem Profil', () => {
    zeigen(mitAdressen(), 10, false, true, false, false, mitBaustein());
    fireEvent.click(screen.getByRole('button', { name: /Maria Beispiel/ }));
    const fenster = within(screen.getByRole('dialog'));
    expect(fenster.getByText('Hauptstr. 4, 53797 Lohmar')).toBeTruthy();
    expect(fenster.getByText('Am Bach 2, 51766 Engelskirchen')).toBeTruthy();
  });

  it('fragt es nicht, bleibt die Adresse aus dem Profil verborgen', () => {
    zeigen(mitAdressen());
    fireEvent.click(screen.getByRole('button', { name: /Maria Beispiel/ }));
    expect(within(screen.getByRole('dialog')).queryByText('Hauptstr. 4, 53797 Lohmar')).toBeNull();
  });
});

describe('Adresse von Hand (F4c, Entwurf f4c-von-hand-v1)', () => {
  const BACH = { strasse: 'Am Bach 2', plz: '51766', ort: 'Engelskirchen' };
  beforeEach(() => {
    Element.prototype.scrollIntoView = () => Promise.resolve() as unknown as void;
    mm.gruppenfelderLaden.mockResolvedValue(FELDER);
    hm.meinName.mockResolvedValue('Alwin Friesen');
    hm.vonHandAnmelden.mockResolvedValue({
      personId: 50,
      warteplatz: null,
      rueckgaengig: vi.fn(),
      adresseFehlt: false,
      anredeFehlt: false,
    });
  });
  afterEach(() => {
    delete (Element.prototype as { scrollIntoView?: unknown }).scrollIntoView;
  });
  /** Kinder-Event ohne Pflichtfragen (außer dem Namen), die Adresse einmal je Anmeldung. */
  const einst = () => {
    const x = e();
    const frei = (f: Feld): Feld =>
      f.art === 'fest' || f.zustand !== 'pflicht' ? f : { ...f, zustand: 'freiwillig' };
    x.formular.anmeldung = x.formular.anmeldung.map(frei);
    x.formular.person = x.formular.person.map(frei);
    x.formular.anmeldung.splice(2, 0, { ...EMPFOHLEN.find((y) => y.id === 'adresse')!.feld });
    return x;
  };
  const feld = (id: string) => document.getElementById(id) as HTMLInputElement;
  const tippen = (id: string, wert: string) =>
    fireEvent.change(feld(id), { target: { value: wert } });
  async function paulNehmen(adresse: typeof BACH | null) {
    pm.personenSuchen.mockResolvedValue([
      { personId: 50, vor: 'Paul', nach: 'Probe', geburtstag: '2016-04-03', email: null, adresse },
    ]);
    zeigen(fertig(), 10, false, true, false, false, einst());
    fireEvent.click(screen.getByRole('button', { name: 'Von Hand' }));
    fireEvent.change(screen.getByRole('searchbox', { name: 'Name' }), {
      target: { value: 'Probe' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Suchen' }));
    fireEvent.click(await screen.findByRole('button', { name: /Paul Probe/ }));
    tippen('af-anmeldung.name-vor', 'Petra');
    tippen('af-anmeldung.name-nach', 'Probe');
  }
  const anmelden = async () => {
    fireEvent.click(screen.getByRole('button', { name: 'Anmelden' }));
    await waitFor(() => expect(hm.vonHandAnmelden).toHaveBeenCalled());
    return hm.vonHandAnmelden.mock.calls[0][1].adresse;
  };

  it('bekannt, gleiche Adresse: vorbelegt, „steht schon so da“ – nichts zu schreiben', async () => {
    await paulNehmen(BACH);
    expect(feld('af-anmeldung.adresse-strasse').value).toBe('Am Bach 2');
    expect(screen.getByText('So steht es schon in ChurchTools.')).toBeTruthy();
    expect(await anmelden()).toBeNull();
  });

  it('bekannt, andere Adresse: zeigt die alte; ohne Schalter bleibt sie', async () => {
    await paulNehmen(BACH);
    tippen('af-anmeldung.adresse-ort', 'Overath');
    expect(screen.getByText('Am Bach 2, 51766 Engelskirchen')).toBeTruthy();
    expect(
      screen.getByText('Ohne das bleibt die Adresse in ChurchTools, wie sie ist.'),
    ).toBeTruthy();
    expect(await anmelden()).toBeNull();
  });

  it('bekannt, andere Adresse: mit Schalter wird ersetzt – die alte geht für „Rückgängig“ mit', async () => {
    await paulNehmen(BACH);
    tippen('af-anmeldung.adresse-ort', 'Overath');
    fireEvent.click(screen.getByRole('button', { name: 'Adresse in ChurchTools ersetzen' }));
    expect(await anmelden()).toEqual({ neu: { ...BACH, ort: 'Overath' }, vorher: BACH });
  });

  it('bekannt ohne Adresse: was eingetragen wird, kommt ins Profil', async () => {
    await paulNehmen(null);
    expect(screen.queryByText(/noch keine Adresse/)).toBeNull();
    tippen('af-anmeldung.adresse-strasse', 'Hauptstr. 4');
    expect(screen.getByText(/In ChurchTools hat Paul Probe noch keine Adresse/)).toBeTruthy();
    expect(await anmelden()).toEqual({
      neu: { strasse: 'Hauptstr. 4', plz: '', ort: '' },
      vorher: null,
    });
  });

  /** Person dazu bei Marias Anmeldung – Jonas (erste Person) wohnt in Lohmar. */
  async function dazuMit(paul: typeof BACH | null) {
    pm.personenSuchen.mockResolvedValue([
      {
        personId: 50,
        vor: 'Paul',
        nach: 'Beispiel',
        geburtstag: '2018-04-03',
        email: null,
        adresse: paul,
      },
    ]);
    const stand = mitgliederstandAus(
      mitglieder('AAAAAA', [true, true], 10),
      [dazu(10, '2026-10-17')],
      FELDER,
      new Set([35]),
      new Map([
        [
          10,
          {
            ...PERSONEN.get(10)!,
            adresse: { strasse: 'Hauptstr. 4', plz: '53797', ort: 'Lohmar' },
          },
        ],
        [11, { ...PERSONEN.get(11)! }],
      ]),
    );
    zeigen(
      { art: 'fertig', stand: { ...stand, verlaufGekuerzt: false } },
      10,
      false,
      true,
      false,
      false,
      einst(),
    );
    fireEvent.click(screen.getByRole('button', { name: /Maria Beispiel/ }));
    fireEvent.click(screen.getByRole('button', { name: '＋ Person dazu' }));
    fireEvent.change(screen.getByRole('searchbox', { name: 'Name' }), {
      target: { value: 'Paul' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Suchen' }));
    fireEvent.click(await screen.findByRole('button', { name: /Paul Beispiel/ }));
  }

  it('Person dazu, einmal je Anmeldung: die Adresse der Anmeldung ergänzt ein leeres Profil – ersetzt nie', async () => {
    await dazuMit(null);
    expect(screen.queryByLabelText(/^Straße/)).toBeNull();
    expect(await anmelden()).toEqual({
      neu: { strasse: 'Hauptstr. 4', plz: '53797', ort: 'Lohmar' },
      vorher: null,
    });
    cleanup();
    hm.vonHandAnmelden.mockClear();
    await dazuMit(BACH);
    expect(screen.queryByRole('button', { name: 'Adresse in ChurchTools ersetzen' })).toBeNull();
    expect(await anmelden()).toBeNull();
  });

  it('kam die Adresse nicht an, sagt der Hinweis es – auch zusammen mit „neu angelegt“', () => {
    expect(fertigHinweis('Paul Probe', false, false)).toEqual({});
    expect(fertigHinweis('Paul Probe', false, true).hinweis).toBe(
      'Die Adresse ließ sich nicht in ChurchTools speichern – bitte dort bei Paul Probe von Hand eintragen.',
    );
    expect(fertigHinweis('Paul Probe', true, true).hinweis).toMatch(
      /^Paul Probe wurde in ChurchTools neu angelegt\..* Die Adresse ließ sich nicht/,
    );
  });
});

describe('Anrede (E77): im Fenster einer Anmeldung und von Hand', () => {
  const mitBaustein = () => {
    const x = e();
    x.formular.person.splice(1, 0, { ...EMPFOHLEN.find((y) => y.id === 'anrede')!.feld });
    return x;
  };
  const mitWorte = (worte?: 'geschlecht') => {
    const x = mitBaustein();
    x.formular.person[1] = { ...x.formular.person[1], worte };
    return x;
  };

  it.each([
    [undefined, 'Herr'],
    ['geschlecht', 'männlich'],
  ] as const)(
    'im Fenster: je Person aus dem Profil, in den Worten des Felds (%s)',
    (worte, wort) => {
      const stand = mitgliederstandAus(
        mitglieder('AAAAAA', [true, false], 10),
        [dazu(10, '2026-10-17')],
        FELDER,
        new Set([35]),
        new Map([
          [10, { ...PERSONEN.get(10)!, sexId: 1 }],
          [11, { ...PERSONEN.get(11)!, sexId: 3 }],
        ]),
      );
      zeigen(
        { art: 'fertig', stand: { ...stand, verlaufGekuerzt: false } },
        10,
        false,
        true,
        false,
        false,
        mitWorte(worte),
      );
      fireEvent.click(screen.getByRole('button', { name: /Maria Beispiel/ }));
      const fenster = within(screen.getByRole('dialog'));
      expect(fenster.getAllByText('Anrede')).toHaveLength(1);
      expect(fenster.getByText(wort)).toBeTruthy();
    },
  );

  describe('von Hand', () => {
    beforeEach(() => {
      Element.prototype.scrollIntoView = () => Promise.resolve() as unknown as void;
      mm.gruppenfelderLaden.mockResolvedValue(FELDER);
      hm.meinName.mockResolvedValue('Alwin Friesen');
      hm.vonHandAnmelden.mockResolvedValue({
        personId: 50,
        warteplatz: null,
        rueckgaengig: vi.fn(),
        adresseFehlt: false,
        anredeFehlt: false,
      });
    });
    afterEach(() => {
      delete (Element.prototype as { scrollIntoView?: unknown }).scrollIntoView;
    });
    const einst = (anredePflicht = false) => {
      const x = mitBaustein();
      const frei = (f: Feld): Feld =>
        f.art === 'fest' || f.zustand !== 'pflicht' ? f : { ...f, zustand: 'freiwillig' };
      x.formular.anmeldung = x.formular.anmeldung.map(frei);
      x.formular.person = x.formular.person.map((f) =>
        anredePflicht && f.typ === 'anrede' ? { ...f, zustand: 'pflicht' } : frei(f),
      );
      return x;
    };
    const radio = (name: string) => screen.getByRole<HTMLInputElement>('radio', { name });
    async function paulNehmen(sexId?: number, anredePflicht = false) {
      pm.personenSuchen.mockResolvedValue([
        {
          personId: 50,
          vor: 'Paul',
          nach: 'Probe',
          geburtstag: '2016-04-03',
          email: null,
          adresse: null,
          ...(sexId === undefined ? {} : { sexId }),
        },
      ]);
      zeigen(fertig(), 10, false, true, false, false, einst(anredePflicht));
      fireEvent.click(screen.getByRole('button', { name: 'Von Hand' }));
      fireEvent.change(screen.getByRole('searchbox', { name: 'Name' }), {
        target: { value: 'Probe' },
      });
      fireEvent.click(screen.getByRole('button', { name: 'Suchen' }));
      fireEvent.click(await screen.findByRole('button', { name: /Paul Probe/ }));
      fireEvent.change(document.getElementById('af-anmeldung.name-vor')!, {
        target: { value: 'Petra' },
      });
      fireEvent.change(document.getElementById('af-anmeldung.name-nach')!, {
        target: { value: 'Probe' },
      });
    }
    const anmelden = async () => {
      fireEvent.click(screen.getByRole('button', { name: 'Anmelden' }));
      await waitFor(() => expect(hm.vonHandAnmelden).toHaveBeenCalled());
      return hm.vonHandAnmelden.mock.calls[0][1].anrede;
    };

    it('steht schon eine im Profil: vorbelegt und gesperrt – nichts zu schreiben', async () => {
      await paulNehmen(1);
      expect(radio('Herr').checked).toBe(true);
      expect(radio('Herr').disabled).toBe(true);
      expect(radio('Frau').disabled).toBe(true);
      expect(await anmelden()).toBeNull();
    });

    it('„divers“ im Profil: nichts vorbelegt, aber gesperrt – wird nie überschrieben', async () => {
      await paulNehmen(3);
      expect(radio('Frau').checked).toBe(false);
      expect(radio('Frau').disabled).toBe(true);
      expect(await anmelden()).toBeNull();
    });

    it('ohne Anrede im Profil: was gewählt wird, kommt ins Profil (Frau → 2)', async () => {
      await paulNehmen(0);
      expect(radio('Frau').disabled).toBe(false);
      fireEvent.click(radio('Frau'));
      expect(await anmelden()).toBe('2');
    });

    it('ohne Anrede im Profil und nichts gewählt: nichts zu schreiben', async () => {
      await paulNehmen();
      expect(await anmelden()).toBeNull();
    });

    it('Pflicht-Anrede, „divers“ im Profil: gesperrt, aber keine Sackgasse – anmelden geht', async () => {
      await paulNehmen(3, true);
      expect(radio('Frau').disabled).toBe(true);
      expect(await anmelden()).toBeNull();
    });

    it('Pflicht-Anrede ohne Angabe im Profil: bleibt Pflicht', async () => {
      await paulNehmen(0, true);
      fireEvent.click(screen.getByRole('button', { name: 'Anmelden' }));
      expect(await screen.findByText('Bitte die markierten Felder ausfüllen.')).toBeTruthy();
      expect(hm.vonHandAnmelden).not.toHaveBeenCalled();
    });
  });

  it('kam die Anrede nicht an, sagt der Hinweis es', () => {
    expect(fertigHinweis('Paul Probe', false, false, true).hinweis).toBe(
      'Die Anrede ließ sich nicht in ChurchTools speichern – bitte dort bei Paul Probe von Hand eintragen.',
    );
    expect(fertigHinweis('Paul Probe', false, false)).toEqual({});
  });
});
