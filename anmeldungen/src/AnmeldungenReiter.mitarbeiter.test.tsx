// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import type { MitgliedRoh, VerlaufRoh } from '@shared/anmeldung/liste';
import { FELDER, STICHTAG, absage, e, mitglieder, stand } from '@shared/anmeldung/liste.testdaten';
import type { OeffentlicheEinstellungen } from '@shared/anmeldung/formular';
import { AnmeldungenReiter } from './AnmeldungenReiter';
import { NUR_LEITUNG_HEBT_AN } from './anmeldungText';
import * as M from './mitglieder';

vi.mock('./mitglieder', () => ({ gruppenfelderLaden: vi.fn() }));
vi.mock('@ui/teilen/listenPdf', () => ({ listenPdf: vi.fn(() => new Promise(() => {})) }));
vi.mock('@ui/teilen/excel', () => ({ downloadExcel: vi.fn(), shareExcel: vi.fn() }));

/**
 * **Wer darf was im Reiter „Anmeldungen“?** (Alwin, 31.12.2026: Mitarbeiter bearbeiten Anmeldungen, richten aber nichts ein)
 * – drei Fälle: einrichten, nur bearbeiten, nur ansehen.
 */
const FAELLE = {
  einrichten: { darf: true, bearbeiten: true },
  bearbeiten: { darf: false, bearbeiten: true },
  ansehen: { darf: false, bearbeiten: false },
};
type Fall = keyof typeof FAELLE;

/** Jonas hat einen Platz, Lena wartet – aus derselben Anmeldung. */
const HALB = () => mitglieder('AAAAAA', [true, false], 10);
function zeigen(
  fall: Fall,
  {
    roh = HALB(),
    max = 20,
    verlauf = [],
    ohneVerlauf = false,
    einst = e(),
  }: {
    roh?: MitgliedRoh[];
    max?: number | null;
    verlauf?: VerlaufRoh[];
    ohneVerlauf?: boolean;
    einst?: OeffentlicheEinstellungen;
  } = {},
) {
  cleanup();
  render(
    <AnmeldungenReiter
      id={165}
      veranstaltung="Zeltlager"
      e={einst}
      maxPlaetze={max}
      warteliste
      anmeldeschluss={null}
      entwurf={false}
      zustand={{
        art: 'fertig',
        stand: {
          ...stand(roh, verlauf),
          verlaufGekuerzt: false,
          ...(ohneVerlauf ? { ohneVerlauf: true as const } : {}),
        },
      }}
      stichtag={STICHTAG}
      heute="2026-10-19"
      {...FAELLE[fall]}
      zahlarten={['Bar']}
      onNeuLaden={vi.fn()}
      onGespeichert={vi.fn()}
    />,
  );
}
const klick = (name: string | RegExp) => fireEvent.click(screen.getByRole('button', { name }));
const da = (name: string | RegExp) => screen.queryAllByRole('button', { name }).length > 0;
const imFenster = (name: string | RegExp) =>
  within(screen.getByRole('dialog')).queryAllByRole('button', { name }).length > 0;
const oeffnen = () => fireEvent.click(screen.getAllByRole('button', { name: /Maria Beispiel/ })[0]);
/** Einmal für jeden Fall: `[einrichten, bearbeiten, ansehen]`. */
const jeFall = <T,>(tun: (f: Fall) => T): T[] =>
  (['einrichten', 'bearbeiten', 'ansehen'] as const).map(tun);

beforeEach(() => {
  vi.mocked(M.gruppenfelderLaden).mockResolvedValue(FELDER);
});
afterEach(() => {
  cleanup();
  vi.clearAllMocks();
});

describe('Anmeldungen bearbeiten: auch Mitarbeiter', () => {
  it.each([
    ['Von Hand', () => da('Von Hand')],
    ['Nachrücken im Hinweis', () => (klick(/^Warteliste/), da('Lena nachrücken lassen'))],
    ['Nachrücken im Fenster', () => (oeffnen(), imFenster('Nachrücken lassen'))],
    ['Absagen', () => (oeffnen(), imFenster('Absagen'))],
    ['Person dazu', () => (oeffnen(), imFenster('＋ Person dazu'))],
    ['bezahlt', () => (oeffnen(), imFenster('Als bezahlt markieren'))],
    ['Betrag ändern', () => (oeffnen(), imFenster('Betrag ändern'))],
  ])('%s: ja, ja, nein', (_name, zuSehen) => {
    expect(jeFall((f) => (zeigen(f), zuSehen()))).toEqual([true, true, false]);
  });

  it('Zurückholen: ja, ja, nein', () => {
    const mit = { verlauf: [absage(mitglieder('BBBBBB', [true], 12)[0], '2026-10-18', 1)] };
    expect(
      jeFall((f) => {
        zeigen(f, mit);
        klick(/^Abgesagt/);
        return screen.queryAllByText('Zurückholen').length > 0;
      }),
    ).toEqual([true, true, false]);
  });
});

describe('Einrichten: nicht für Mitarbeiter', () => {
  it('Rundmail und Ansichten fürs Team: ja, nein, nein', () => {
    expect(jeFall((f) => (zeigen(f), da('＋ Ansicht')))).toEqual([true, false, false]);
    expect(
      jeFall((f) => {
        zeigen(f);
        klick('Mehr zur Liste');
        return screen.queryByRole('menuitem', { name: 'Rundmail' }) !== null;
      }),
    ).toEqual([true, false, false]);
  });

  it('voll: Die Leitung wird gefragt, Mitarbeiter lesen, wer anheben kann – ohne „Ja“', () => {
    zeigen('einrichten', { max: 1 });
    oeffnen();
    klick('Nachrücken lassen');
    expect(imFenster('Ja, anheben und nachrücken')).toBe(true);

    zeigen('bearbeiten', { max: 1 });
    oeffnen();
    klick('Nachrücken lassen');
    const text = screen.getByRole('dialog').textContent;
    expect(text).toContain(`Kein Platz frei (1 von 1 belegt). ${NUR_LEITUNG_HEBT_AN}`);
    expect(text).toContain('Bis dahin wartet Lena weiter.');
    expect(imFenster(/^Ja|Nachrücken lassen|anheben/)).toBe(false);
  });

  it('voll beim Zurückholen (und Von Hand): „Ja, anheben“ nur für die Leitung', () => {
    const mit = { max: 1, verlauf: [absage(mitglieder('BBBBBB', [true], 12)[0], '2026-10-18', 1)] };
    const fenster = (f: Fall) => {
      zeigen(f, mit);
      klick(/^Abgesagt/);
      fireEvent.click(screen.getByText('Zurückholen'));
      return screen.getByRole('dialog').textContent;
    };
    expect(fenster('einrichten')).toContain('Ja, anheben');
    expect(fenster('bearbeiten')).toContain(NUR_LEITUNG_HEBT_AN);
    expect(imFenster(/anheben/)).toBe(false);
  });

  it('Platz frei: Mitarbeiter bekommen die normale Rückfrage', () => {
    zeigen('bearbeiten');
    oeffnen();
    klick('Nachrücken lassen');
    expect(imFenster('Nachrücken lassen')).toBe(true);
  });
});

describe('was Mitarbeitern fehlt, steht da', () => {
  it('Verlauf nicht lesbar: „Abgesagt“ behauptet nicht, dass niemand abgesagt hat', () => {
    zeigen('bearbeiten', { ohneVerlauf: true });
    klick(/^Abgesagt/);
    expect(screen.getByText(/Hier fehlen Absagen/)).toBeTruthy();
    expect(screen.queryByText('Niemand hat abgesagt.')).toBeNull();
    zeigen('einrichten');
    klick(/^Abgesagt/);
    expect(screen.queryByText(/Hier fehlen Absagen/)).toBeNull();
    expect(screen.getByText('Niemand hat abgesagt.')).toBeTruthy();
  });

  it('„höchstens … Anmeldungen“: Das Formular stellt erst die Leitung um – der Satz steht nur bei Mitarbeitern', () => {
    const einst = { ...e(), begrenzung: { anmeldungen: 5, personen: null } };
    expect(
      jeFall((f) => (zeigen(f, { einst }), screen.queryByText(/stellt sich erst um/) !== null)),
    ).toEqual([false, true, false]);
    zeigen('bearbeiten');
    expect(screen.queryByText(/stellt sich erst um/)).toBeNull();
  });
});
