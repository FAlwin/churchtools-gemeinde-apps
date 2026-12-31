// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import {
  JONAS,
  LOTTE,
  MIRIAM,
  familie,
  preise,
  setze,
  stand,
  verlauf,
} from '@shared/anmeldung/familie.testdaten';
import type { OeffentlicheEinstellungen } from '@shared/anmeldung/formular';
import type { MitgliedRoh } from '@shared/anmeldung/liste';
import { BEZAHLT, STICHTAG, mitglieder } from '@shared/anmeldung/liste.testdaten';
import { aufschluesselungMitHand } from '@shared/anmeldung/zahlung';
import { AnmeldungenReiter } from './AnmeldungenReiter';
import { NACHRUECKEN_ERST, NUR_LEITUNG_HEBT_AN } from './anmeldungText';
import * as B from './bestaetigen';
import * as W from './bewegung';

/**
 * **Bestätigen und Ablehnen im Fenster** (H3): was zu sehen ist, was gerechnet wird und was an das Schreiben geht. Miriam
 * 150 €, Jonas und Lotte je 90 €, 20 € Rabatt ab dem zweiten Kind.
 */
vi.mock('./mitglieder', () => ({ gruppenfelderLaden: vi.fn() }));
vi.mock('@ui/teilen/listenPdf', () => ({ listenPdf: vi.fn(() => new Promise(() => {})) }));
vi.mock('./bestaetigen', () => ({ bestaetigenLassen: vi.fn() }));
vi.mock('./bewegung', () => ({
  ablehnenLassen: vi.fn(),
  absagenLassen: vi.fn(),
  nachrueckenLassen: vi.fn(),
}));

type Fall = Partial<{
  x: OeffentlicheEinstellungen;
  max: number | null;
  haelt: boolean;
  darf: boolean;
  bearbeiten: boolean;
  mails: boolean;
  anfrageMail: boolean;
}>;
function oeffne(roh: MitgliedRoh[], fall: Fall = {}) {
  cleanup();
  render(
    <AnmeldungenReiter
      id={165}
      veranstaltung="Zeltlager"
      e={fall.x ?? preise()}
      maxPlaetze={fall.max === undefined ? 20 : fall.max}
      anfragen={{ an: true, haelt: fall.haelt ?? true }}
      warteliste
      anmeldeschluss={null}
      entwurf={false}
      zustand={{ art: 'fertig', stand: { ...stand(roh, verlauf), verlaufGekuerzt: false } }}
      stichtag={STICHTAG}
      heute="2026-10-20"
      darf={fall.darf ?? true}
      bearbeiten={fall.bearbeiten ?? true}
      zahlarten={['Bar']}
      mitBestaetigung={fall.mails ?? true}
      anfrageMail={fall.anfrageMail}
      onNeuLaden={vi.fn()}
      onGespeichert={vi.fn()}
      startOffen="AAAAAA"
    />,
  );
}
const angefragt = (x = preise()) => familie(x, 31000, 'requested', 'requested', 'requested');
const f = () => within(screen.getByRole('dialog'));
const text = () => (screen.getByRole('dialog').textContent ?? '').replace(/\s+/g, ' ');
const klick = (name: string | RegExp) => fireEvent.click(f().getByRole('button', { name }));
const da = (name: string | RegExp) => f().queryAllByRole('button', { name }).length;
const haken = (name: string | RegExp) => fireEvent.click(f().getByRole('checkbox', { name }));
const plan = () => vi.mocked(B.bestaetigenLassen).mock.calls[0][3];

beforeEach(() => {
  vi.mocked(B.bestaetigenLassen).mockImplementation(async (_i, _e, _x, p) => ({
    fertig: p.schritte,
    abbruch: null,
  }));
  vi.mocked(W.ablehnenLassen).mockImplementation(async (_i, _e, p) => ({
    fertig: p.personen,
    abbruch: null,
    zurueck: async () => {},
  }));
});
afterEach(() => {
  cleanup();
  vi.clearAllMocks();
});

describe('Bestätigen', () => {
  it('alle sind angehakt, 310 €; der Knopf zählt mit und schickt den Plan', async () => {
    oeffne(angefragt());
    klick('3 Personen bestätigen');
    expect(
      f()
        .getAllByRole<HTMLInputElement>('checkbox')
        .every((c) => c.checked),
    ).toBe(true);
    expect(text()).toMatch(/Betrag für Miriam, Jonas und Lotte310,00/);
    expect(text()).toMatch(/je Person eine Bestätigung.*nur in der Mail für Miriam Beispiel/);
    klick('3 Personen bestätigen');
    await waitFor(() => expect(text()).toContain('3 Personen sind bestätigt.'));
    expect(plan().schritte.map((s) => s.personId)).toEqual([JONAS, LOTTE, MIRIAM]);
    // Die Bestätigung aus ChurchTools sagt alles – keine zweite Mail.
    expect(da('Mail schreiben')).toBe(0);
  });

  it('Haken weg: Betrag rechnet mit, Lotte bleibt angefragt; danach die Mail, für wen er gilt', async () => {
    oeffne(angefragt());
    klick('3 Personen bestätigen');
    haken(/Lotte/);
    expect(text()).toMatch(/Lotte bleibt angefragt/);
    expect(text()).toMatch(/Betrag für Miriam und Jonas310,00.€ 240,00/);
    expect(text()).toMatch(/Für wen der Betrag gilt, kann diese Mail nicht sagen/);
    klick('2 Personen bestätigen');
    await waitFor(() => expect(text()).toContain('sind bestätigt. Lotte bleibt angefragt.'));
    klick('Mail schreiben');
    expect(text()).toMatch(/Miriam und Jonas sind bei „Zeltlager“ fest dabei/);
    expect(text()).toMatch(/Lotte ist noch angefragt.*Der Betrag gilt nur für Miriam und Jonas/);
    expect(text()).toContain('240,00');
  });

  it('niemand angehakt → kein Ja', () => {
    oeffne(angefragt());
    klick('3 Personen bestätigen');
    for (const n of [/Miriam/, /Jonas/, /Lotte/]) haken(n);
    expect(text()).toContain('Wählt mindestens eine Person aus.');
    expect(f().getByRole<HTMLButtonElement>('button', { name: 'Bestätigen' }).disabled).toBe(true);
  });

  it('eine Person allein: kein Haken', () => {
    oeffne(angefragt().slice(0, 1));
    klick('Bestätigen');
    expect(f().queryAllByRole('checkbox')).toHaveLength(0);
    expect(da('Miriam bestätigen')).toBe(1);
  });

  it('später dazu: „Kommt dazu“ 70 €', () => {
    const x = preise();
    const roh = familie(x, 24000, 'active', 'active', 'requested');
    setze(roh, MIRIAM, {
      [x.ctFelder.aufschluesselung]: 'Lotte Beispiel: angefragt – Betrag folgt mit der Bestätigung',
    });
    oeffne(roh);
    klick('Lotte bestätigen');
    expect(text()).toMatch(/Kommt dazu für Lotte70,00/);
    expect(text()).toContain('Schon bestätigt: Miriam und Jonas.');
  });

  it('Betrag von Hand: bei allen bleibt er, beim Teil steht die Rechnung im Feld und lässt sich ändern', async () => {
    const x = preise();
    const roh = angefragt(x);
    setze(roh, MIRIAM, {
      [x.ctFelder.betrag]: '250,00 €',
      [x.ctFelder.aufschluesselung]: aufschluesselungMitHand('Gesamt', 25000, '2026-10-18'),
    });
    oeffne(roh);
    klick('3 Personen bestätigen');
    expect(f().queryByRole('textbox')).toBeNull();
    haken(/Lotte/);
    expect(text()).toMatch(/von Hand auf 250,00.€ gesetzt.*240,00/);
    const feld = f().getByRole<HTMLInputElement>('textbox', {
      name: /Betrag für Miriam und Jonas/,
    });
    expect(feld.value).toBe('240');
    const ja = () => f().getByRole<HTMLButtonElement>('button', { name: '2 Personen bestätigen' });
    fireEvent.change(feld, { target: { value: 'viel' } });
    expect(ja().disabled).toBe(true);
    fireEvent.change(feld, { target: { value: '200' } });
    fireEvent.click(ja());
    await waitFor(() => expect(B.bestaetigenLassen).toHaveBeenCalled());
    expect(plan().haupt?.betragCent).toBe(20000);
  });

  it('kostenlos: kein Wort über Geld', () => {
    const x = preise();
    x.preis = { ...x.preis, alter: [], grundpreis: { ...x.preis.grundpreis, betragCent: 0 } };
    oeffne(familie(x, 0, 'requested', 'requested', 'requested'), { x });
    klick('3 Personen bestätigen');
    haken(/Lotte/);
    expect(text()).not.toMatch(/€|Betrag/);
  });

  it('schon bezahlt: Die Mail bittet nicht noch einmal ums Geld', async () => {
    const x = preise();
    const roh = angefragt(x);
    setze(roh, MIRIAM, { [BEZAHLT]: '1' });
    oeffne(roh);
    klick('3 Personen bestätigen');
    haken(/Lotte/);
    klick('2 Personen bestätigen');
    await waitFor(() => expect(da('Mail schreiben')).toBe(1));
    klick('Mail schreiben');
    expect(text()).toMatch(/Bezahlt sind schon 310,00.€\. 70,00.€ davon überweisen wir zurück/);
    expect(text()).not.toContain('Bitte überweise');
  });

  it('Miriam ist in ChurchTools schon bestätigt, jetzt die Übrigen: Die angekündigte Mail kommt', async () => {
    oeffne(familie(preise(), 31000, 'active', 'requested', 'requested'));
    klick('2 Personen bestätigen');
    expect(text()).toMatch(/Der Betrag steht nicht darin.*fertige Mail/);
    klick('2 Personen bestätigen');
    await waitFor(() => expect(da('Mail schreiben')).toBe(1));
    klick('Mail schreiben');
    expect(text()).toMatch(/Miriam, Jonas und Lotte sind.*310,00/);
  });

  it('ohne eingerichtete Mails gibt es danach immer „Mail schreiben“', async () => {
    oeffne(angefragt(), { mails: false });
    klick('3 Personen bestätigen');
    expect(text()).toContain('nicht eingerichtet');
    klick('3 Personen bestätigen');
    await waitFor(() => expect(da('Mail schreiben')).toBe(1));
  });
});

describe('Grenze', () => {
  const voll = () => [...angefragt(), ...mitglieder('CCCCCC', [true, true], 30)];

  it('zählt nur Bestätigte und rechnet mit jedem Haken: fragt erst, wenn es nicht reicht', async () => {
    oeffne(voll(), { max: 4 });
    klick('3 Personen bestätigen');
    expect(text()).toMatch(
      /Nur noch 2 Plätze frei \(2 von 4 bestätigt\).*von 4 auf 5 Plätze anheben\?/,
    );
    haken(/Lotte/);
    expect(text()).not.toContain('anheben');
    haken(/Lotte/);
    klick('Ja, anheben und bestätigen');
    await waitFor(() => expect(plan().anheben).toEqual({ personen: { von: 4, auf: 5 } }));
  });

  it('Mitarbeiter: bestätigen ja, anheben nein – mit weniger Haken geht es', () => {
    oeffne(voll(), { max: 4, darf: false });
    klick('3 Personen bestätigen');
    expect(text()).toContain(NUR_LEITUNG_HEBT_AN);
    expect(da(/anheben/)).toBe(0);
    expect(
      f().getByRole<HTMLButtonElement>('button', { name: '3 Personen bestätigen' }).disabled,
    ).toBe(true);
    haken(/Lotte/);
    expect(
      f().getByRole<HTMLButtonElement>('button', { name: '2 Personen bestätigen' }).disabled,
    ).toBe(false);
  });

  it('nur ansehen: keine Knöpfe', () => {
    oeffne(angefragt(), { darf: false, bearbeiten: false });
    expect(da(/bestätigen|blehnen/i)).toBe(0);
  });
});

describe('Ablehnen', () => {
  it('eine von dreien: neuer Betrag für die Übrigen, der Platz wird frei; danach die Absage-Mail', async () => {
    oeffne(angefragt());
    fireEvent.click(f().getAllByRole('button', { name: 'Ablehnen' })[2]);
    expect(text()).toContain('Lotte Beispiel ablehnen?');
    expect(text()).toMatch(/bekommt keinen Platz\. Der Platz wird wieder frei/);
    expect(text()).toMatch(/Neuer Betrag für Miriam und Jonas310,00.€ 240,00/);
    klick('Ja, ablehnen');
    await waitFor(() => expect(text()).toContain('Lotte Beispiel ist abgelehnt.'));
    expect(vi.mocked(W.ablehnenLassen).mock.calls[0][2].personen.map((p) => p.personId)).toEqual([
      LOTTE,
    ]);
    expect(da('Rückgängig')).toBe(1);
    klick('Mail schreiben');
    expect(text()).toMatch(/Leider können wir Lotte diesmal keinen Platz geben/);
  });

  it('„Rückgängig“ schickt die Mail „Anfrage eingegangen“ noch einmal – der Hinweis steht davor und geht danach', async () => {
    oeffne(angefragt(), { anfrageMail: true });
    klick('Alle ablehnen');
    klick('Ja, ablehnen');
    await waitFor(() =>
      expect(text()).toMatch(/stellt die Anfragen wieder her.*„Anfrage eingegangen“ noch einmal/),
    );
    klick('Rückgängig');
    await waitFor(() => expect(text()).not.toContain('noch einmal'));
    oeffne(angefragt());
    klick('Alle ablehnen');
    klick('Ja, ablehnen');
    await waitFor(() => expect(text()).toContain('sind abgelehnt.'));
    expect(text()).not.toContain('Anfrage eingegangen');
  });

  it('schon bezahlt: nennt, was zurückgeht – bei einer nur ihren Teil, bei allen alles', () => {
    const roh = angefragt();
    setze(roh, MIRIAM, { [BEZAHLT]: '1' });
    oeffne(roh);
    fireEvent.click(f().getAllByRole('button', { name: 'Ablehnen' })[2]);
    expect(text()).toMatch(/Schon bezahlt – 70,00.€ zahlt ihr zurück/);
    oeffne(roh);
    klick('Alle ablehnen');
    expect(text()).toMatch(/Schon bezahlt – 310,00.€ zahlt ihr zurück/);
  });

  it('alle ablehnen; hält eine Anfrage keinen Platz, wird auch keiner frei', () => {
    oeffne(angefragt(), { haelt: false });
    klick('Alle ablehnen');
    expect(text()).toMatch(
      /Jonas Beispiel, Lotte Beispiel und Miriam Beispiel bekommen keinen Platz/,
    );
    expect(text()).not.toContain('wieder frei');
  });

  it('schon jemand bestätigt: Für sie ändert sich nichts', () => {
    const x = preise();
    const roh = familie(x, 24000, 'active', 'active', 'requested');
    setze(roh, MIRIAM, {
      [x.ctFelder.aufschluesselung]: 'Lotte Beispiel: angefragt – Betrag folgt mit der Bestätigung',
    });
    oeffne(roh);
    klick('Ablehnen');
    expect(text()).toContain('Für Miriam und Jonas ändert sich nichts, auch nicht der Betrag.');
    expect(text()).not.toContain('Neuer Betrag');
  });
});

describe('Die Anmeldung selbst', () => {
  it('Betrag gilt noch für Offene mit: richtigstellen, und bezahlt erst beim Richtigen', async () => {
    oeffne(familie(preise(), 31000, 'requested', 'active', 'requested'));
    expect(text()).toMatch(/Für Jonas allein sind es 90,00/);
    // Der Betrag steht bei Miriam, die nur angefragt hat – dort gibt es nichts zu bezahlen.
    expect(da(/bezahlt markieren/)).toBe(0);
    klick('Richtigstellen');
    expect(text()).toMatch(/gehen an Jonas über/);
    klick('Ja, richtigstellen');
    await waitFor(() => expect(text()).toContain('Der Betrag ist richtiggestellt.'));
    expect([plan().schritte, plan().haupt?.personId]).toEqual([[], JONAS]);
  });

  it('eine wartet, eine ist angefragt: erst die Anfrage, dann nachrücken', () => {
    oeffne(familie(preise(), 24000, 'requested', 'requested', 'waiting'));
    expect(f().getByText(NACHRUECKEN_ERST)).toBeTruthy();
    expect(da(/nachrücken/i)).toBe(0);
    expect(da('2 Personen bestätigen')).toBe(1);
  });
});
