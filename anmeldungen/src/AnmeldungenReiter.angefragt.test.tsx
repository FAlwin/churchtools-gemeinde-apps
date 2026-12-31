// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import type { AnfrageRegel } from '@shared/anmeldung/anfragen';
import type { MitgliedRoh, VerlaufRoh } from '@shared/anmeldung/liste';
import {
  FELDER,
  STICHTAG,
  absage,
  dazu,
  e,
  mitglieder,
  stand,
} from '@shared/anmeldung/liste.testdaten';
import { AnmeldungenReiter } from './AnmeldungenReiter';
import { DAZU_ERST } from './anmeldungText';
import * as M from './mitglieder';
import * as X from '@ui/teilen/excel';
import * as R from './rundmail';

vi.mock('./mitglieder', () => ({ gruppenfelderLaden: vi.fn() }));
vi.mock('@ui/teilen/listenPdf', () => ({ listenPdf: vi.fn(() => new Promise(() => {})) }));
vi.mock('@ui/teilen/excel', () => ({ downloadExcel: vi.fn(), shareExcel: vi.fn() }));
vi.mock('./rundmail', () => ({
  platzhalterLaden: vi.fn(),
  vorschauLaden: vi.fn(),
  rundmailSenden: vi.fn(),
  UnklarObVerschickt: class extends Error {},
}));

/** H3: Die Leitung bestätigt jede Anmeldung – was der Reiter „Anmeldungen“ dann zeigt und was er nicht anbietet. */
const status = (roh: MitgliedRoh[], ...s: string[]) =>
  roh.map((m, i) => ({
    ...m,
    groupMemberStatus: s[i],
    waitinglistPosition: s[i] === 'waiting' ? 1 : null,
  }));
const DAZU = [10, 11, 20, 21].map((id) => dazu(id, id < 20 ? '2026-10-17' : '2026-10-18'));
/** A: Jonas bestätigt, Lena angefragt. B: beide angefragt. */
const HALB = () => [
  ...status(mitglieder('AAAAAA', [true, true], 10), 'active', 'requested'),
  ...status(mitglieder('BBBBBB', [true, true], 20), 'requested', 'requested'),
];
function zeigen(
  roh: MitgliedRoh[] = HALB(),
  anfragen: AnfrageRegel | undefined = { an: true, haelt: true },
  verlauf: VerlaufRoh[] = DAZU,
) {
  render(
    <AnmeldungenReiter
      id={165}
      veranstaltung="Zeltlager"
      e={e()}
      maxPlaetze={20}
      anfragen={anfragen}
      warteliste
      anmeldeschluss={null}
      entwurf={false}
      zustand={{ art: 'fertig', stand: { ...stand(roh, verlauf), verlaufGekuerzt: false } }}
      stichtag={STICHTAG}
      heute="2026-10-19"
      darf
      zahlarten={['Bar']}
      onNeuLaden={vi.fn()}
      onGespeichert={vi.fn()}
    />,
  );
}
const klick = (name: string | RegExp) => fireEvent.click(screen.getByRole('button', { name }));
const menuPunkt = (name: string | RegExp) => {
  klick('Mehr zur Liste');
  fireEvent.click(screen.getByRole('menuitem', { name }));
};
const reiter = () =>
  screen
    .getAllByRole('button')
    .map((b) => b.textContent ?? '')
    .filter((t) => /^(Alle|Bestätigt|Angefragt|Zahlung offen|Warteliste|Abgesagt)\s*\d*$/.test(t));
const fenster = () => within(screen.getByRole('dialog'));
const oeffne = () => fireEvent.click(screen.getAllByRole('button', { name: /Maria Beispiel/ })[0]);

beforeEach(() => {
  vi.mocked(M.gruppenfelderLaden).mockResolvedValue(FELDER);
  vi.mocked(R.platzhalterLaden).mockResolvedValue(new Map());
});
afterEach(() => {
  cleanup();
  vi.clearAllMocks();
});

describe('Reiter', () => {
  it('„Bestätigt“ und „Angefragt“ – ohne Bestätigen wie bisher „Alle“', () => {
    zeigen();
    expect(reiter()).toEqual([
      'Bestätigt 1',
      'Angefragt 2',
      'Zahlung offen 1',
      'Warteliste 0',
      'Abgesagt 0',
    ]);
    cleanup();
    zeigen(mitglieder('AAAAAA', [true, true], 10), { an: false, haelt: false });
    expect(reiter()[0]).toBe('Alle 1');
    expect(reiter().some((t) => t.startsWith('Angefragt'))).toBe(false);
  });

  it('der Schalter ist wieder aus, aber es sind noch Anfragen offen: Sie verschwinden nicht', () => {
    zeigen(HALB(), { an: false, haelt: true });
    expect(reiter().slice(0, 2)).toEqual(['Bestätigt 1', 'Angefragt 2']);
  });

  it('„Angefragt“: Spalte „Angefragt am“ und der Satz, ob der Platz gehalten wird', () => {
    zeigen();
    expect(screen.queryByText('Angefragt am')).toBeNull();
    klick(/^Angefragt/);
    expect(screen.getByText('Angefragt am')).toBeTruthy();
    expect(screen.getByText(/Anfragen halten ihren Platz frei/)).toBeTruthy();
    cleanup();
    zeigen(HALB(), { an: true, haelt: false });
    klick(/^Angefragt/);
    expect(screen.getByText(/Anfragen halten keinen Platz frei/)).toBeTruthy();
  });

  it('leer: „Keine offenen Anfragen.“ und „Noch niemand ist bestätigt.“', () => {
    zeigen(mitglieder('AAAAAA', [true, true], 10));
    klick(/^Angefragt/);
    expect(screen.getByText('Keine offenen Anfragen.')).toBeTruthy();
    cleanup();
    zeigen(HALB().slice(2));
    expect(screen.getByText('Noch niemand ist bestätigt.')).toBeTruthy();
  });
});

describe('Papier, Datei und Rundmail', () => {
  it('Druckliste: nur Bestätigte, im Reiter „Angefragt“ gar nicht', () => {
    zeigen();
    menuPunkt(/^Druckliste/);
    const f = fenster();
    expect(f.getByText('Beispiel, Jonas')).toBeTruthy();
    expect(f.queryByText('Beispiel, Lena')).toBeNull();
    cleanup();
    // Auch mit „Auch Warteliste“ kommt nur dazu, wer wartet – nicht, wer erst angefragt hat.
    zeigen([
      ...HALB(),
      ...status(mitglieder('CCCCCC', [false, false], 30), 'waiting', 'waiting').slice(1),
    ]);
    menuPunkt(/^Druckliste/);
    fireEvent.click(fenster().getByRole('button', { name: /^Auch Warteliste/ }));
    expect(fenster().getAllByText(/Beispiel, Lena/)).toHaveLength(1);
    expect(fenster().getAllByText(/Beispiel, Jonas/)).toHaveLength(1);
    fireEvent.click(fenster().getByRole('button', { name: 'Zahlungen' }));
    const vorschau = fenster().getByLabelText('Vorschau').textContent;
    expect(vorschau).toMatch(/AAAAAA/);
    expect(vorschau).not.toMatch(/BBBBBB/);
    cleanup();
    zeigen();
    klick(/^Angefragt/);
    klick('Mehr zur Liste');
    expect(screen.queryByRole('menuitem', { name: /^Druckliste/ })).toBeNull();
  });

  it('Excel: „angefragt“ steht beim Namen, die Datei heißt nach dem Reiter', () => {
    zeigen();
    klick(/^Angefragt/);
    menuPunkt('Als Excel herunterladen');
    const [blatt, datei] = vi.mocked(X.downloadExcel).mock.calls.at(-1)!;
    expect(datei).toBe('Zeltlager – Angefragt');
    expect(blatt.zeilen).toHaveLength(2);
    expect(JSON.stringify(blatt.zeilen[0])).toMatch(/Lena \d+ \(angefragt\)/);
  });

  it('Rundmail an „Alle Anmeldungen“ lässt reine Anfragen aus; „Angefragt“ ist eigens wählbar', () => {
    zeigen();
    menuPunkt('Rundmail');
    expect(fenster().getByRole('button', { name: 'Alle Anmeldungen 1' })).toBeTruthy();
    expect(fenster().getByRole('button', { name: 'Angefragt 1' })).toBeTruthy();
    cleanup();
    zeigen(mitglieder('AAAAAA', [true, true], 10), { an: false, haelt: false });
    menuPunkt('Rundmail');
    expect(fenster().queryByRole('button', { name: /^Angefragt/ })).toBeNull();
  });
});

describe('Fenster einer Anmeldung mit offener Anfrage', () => {
  it('Jonas ist bestätigt, der Betrag gilt noch für beide: erst richtigstellen, dann absagen und dazunehmen', () => {
    zeigen();
    oeffne();
    const f = fenster();
    expect(f.getByText('angefragt')).toBeTruthy();
    expect(f.getByRole('button', { name: 'Richtigstellen' })).toBeTruthy();
    expect(f.getByRole('button', { name: 'Lena bestätigen' })).toBeTruthy();
    expect(f.queryByRole('button', { name: /absagen|ablehnen/i })).toBeNull();
    expect(f.queryByRole('button', { name: /Person dazu/ })).toBeNull();
    expect(f.getByText(DAZU_ERST)).toBeTruthy();
    cleanup();
    zeigen(mitglieder('AAAAAA', [true, true], 10));
    oeffne();
    expect(
      fenster().queryByRole('button', { name: /Richtigstellen|bestätigen|blehnen/ }),
    ).toBeNull();
    expect(fenster().getAllByRole('button', { name: /absagen/i }).length).toBeGreaterThan(0);
    expect(fenster().getByRole('button', { name: /Person dazu/ })).toBeTruthy();
  });

  it('niemand bestätigt: „angefragt am“, und bezahlt wird erst nach der Bestätigung', () => {
    zeigen(HALB().slice(2));
    klick(/^Angefragt/);
    oeffne();
    const f = fenster();
    expect(f.getByText(/angefragt am/)).toBeTruthy();
    expect(f.getByText(/Gezahlt wird erst, wenn die Anmeldung bestätigt ist/)).toBeTruthy();
    expect(f.queryByRole('button', { name: /bezahlt markieren/ })).toBeNull();
    cleanup();
    zeigen();
    oeffne();
    expect(fenster().getByRole('button', { name: /bezahlt markieren/ })).toBeTruthy();
  });

  it('Zurückholen in eine Anmeldung mit offener Anfrage wartet auch', async () => {
    const [jonas, lena] = mitglieder('AAAAAA', [true, true], 10);
    zeigen(status([jonas], 'requested'), undefined, [
      ...DAZU.slice(0, 2),
      absage(lena, '2026-10-19', 1),
    ]);
    klick(/^Abgesagt/);
    fireEvent.click(screen.getByRole('button', { name: 'Lena Beispiel' }));
    expect(await screen.findByText(DAZU_ERST)).toBeTruthy();
    expect(fenster().getByRole<HTMLButtonElement>('button', { name: 'Zurückholen' }).disabled).toBe(
      true,
    );
  });

  it('auch im Fenster der Anmeldung selbst gibt es kein „Zurückholen“', () => {
    const [jonas, lena] = mitglieder('AAAAAA', [true, true], 10);
    const verlauf = [...DAZU.slice(0, 2), absage(lena, '2026-10-19', 1)];
    zeigen(status([jonas], 'requested'), undefined, verlauf);
    klick(/^Angefragt/);
    oeffne();
    expect(fenster().getByText(/Lena Beispiel/)).toBeTruthy();
    expect(fenster().queryByRole('button', { name: 'Zurückholen' })).toBeNull();
    cleanup();
    zeigen([jonas], undefined, verlauf);
    oeffne();
    expect(fenster().getByRole('button', { name: 'Zurückholen' })).toBeTruthy();
  });

  it('Nachrücken aus dem Hinweis der Warteliste: erst die Anfrage', () => {
    const wartet = (...s: string[]) => status(mitglieder('AAAAAA', [true, true], 10), ...s);
    zeigen(wartet('requested', 'waiting'));
    klick(/^Warteliste/);
    expect(screen.getByText(/noch eine Anfrage offen/)).toBeTruthy();
    expect(screen.queryByRole('button', { name: /nachrücken/i })).toBeNull();
    cleanup();
    zeigen(wartet('active', 'waiting'));
    klick(/^Warteliste/);
    expect(screen.queryByText(/noch eine Anfrage offen/)).toBeNull();
    expect(screen.getAllByRole('button', { name: /nachrücken/i }).length).toBeGreaterThan(0);
  });
});

it('„Abgesagt“: eine zurückgezogene Anfrage heißt auch so', () => {
  const [jonas, lena] = mitglieder('AAAAAA', [true, true], 10);
  zeigen([jonas, { ...lena, groupMemberStatus: 'to_delete' }], undefined, [
    ...DAZU.slice(0, 2),
    {
      memberId: 11,
      previous: { membershipStatus: 'requested', fields: null },
      current: { membershipStatus: 'to_delete', fields: null },
      meta: { createdDate: '2026-10-19T10:00:00Z', createdPerson: { id: 11 } },
    },
  ]);
  klick(/^Abgesagt/);
  expect(screen.getByText(/Anfrage selbst zurückgezogen \(Link in der Mail\)/)).toBeTruthy();
});
