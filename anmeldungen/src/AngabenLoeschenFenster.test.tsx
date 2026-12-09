// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { ApiError } from '@ui/ct/fehler';
import { plusTage } from '@shared/ct/datum';
import { heuteImKalender } from '@shared/ct/zeit';
import { austragenRueckfrage, loeschGrundText } from '@shared/anmeldung/nachweisLoeschen';
import * as Austragen from './nachweisAustragen';
import * as Angaben from './nachweisAngaben';
import { AngabenLoeschenFenster } from './AngabenLoeschenFenster';
import type { PersonMitStand } from './nachweisPersonen';

/**
 * Das Fenster „Angaben löschen?“ (N5b) mit ersetztem Austragen/Behalten – was ChurchTools tut, prüft
 * `nachweisAustragen.test.ts`; hier: Vorauswahl, Gründe, Behalten, Rückfrage, ehrliche Meldungen.
 */
vi.mock('./nachweisAustragen', async (original) => ({
  ...(await original<typeof import('./nachweisAustragen')>()),
  personenAustragen: vi.fn(),
}));
vi.mock('./nachweisAngaben', async (original) => ({
  ...(await original<typeof import('./nachweisAngaben')>()),
  nachweisBehalten: vi.fn(),
}));
const austragen = vi.mocked(Austragen.personenAustragen);
const behalten = vi.mocked(Angaben.nachweisBehalten);

const HEUTE = heuteImKalender();
const ART = { id: 61, name: 'Führungszeugnis', gruppenName: 'Nachweis: Führungszeugnis' };
const person = (personId: number, name: string, vorschlag: PersonMitStand['vorschlag']) =>
  ({ personId, name, vorschlag }) as PersonMitStand;
const BEN = person(20, 'Ben Alt', {
  art: 'zuletzt',
  tag: plusTage(HEUTE, -400),
  veranstaltung: 'Kinderfreizeit',
});
const MIA = person(21, 'Mia Muster', { art: 'eingetragen', tag: plusTage(HEUTE, -395) });

const onClose = vi.fn();
const onFertig = vi.fn();
const oeffnen = (personen = [BEN, MIA]) =>
  render(
    <AngabenLoeschenFenster
      art={ART}
      personen={personen}
      heute={HEUTE}
      onClose={onClose}
      onFertig={onFertig}
    />,
  );
const austragenKnopf = () =>
  screen.getByRole<HTMLButtonElement>('button', { name: /^\d+ austragen$/ });
const ergebnis = (
  ausgang: [number, Austragen.AustragAusgang][],
  text: string,
): Awaited<ReturnType<typeof Austragen.personenAustragen>> => ({
  ausgang: new Map(ausgang),
  allesGut: ausgang.every(([, a]) => a.art === 'ausgetragen'),
  text,
});

beforeEach(() => {
  onClose.mockReset();
  onFertig.mockReset();
  austragen.mockReset();
  behalten.mockReset();
});
afterEach(cleanup);

describe('Angaben löschen? – Ansicht', () => {
  it('Untertitel, Info-Text, je Person der Grund, alle vorausgewählt, „2 austragen“', () => {
    oeffnen();
    expect(
      screen.getByText('Führungszeugnis · 2 Personen ohne Einsatz seit 12 Monaten'),
    ).toBeTruthy();
    expect(screen.getByText(/„Behalten“ heißt: noch 12 Monate/)).toBeTruthy();
    expect(screen.getByText(loeschGrundText(BEN.vorschlag!))).toBeTruthy();
    expect(screen.getByText(loeschGrundText(MIA.vorschlag!))).toBeTruthy();
    expect(screen.getByLabelText<HTMLInputElement>(/Ben Alt/).checked).toBe(true);
    expect(screen.getByLabelText<HTMLInputElement>(/Mia Muster/).checked).toBe(true);
    expect(austragenKnopf().textContent).toBe('2 austragen');
  });

  it('Kästchen abwählen zählt mit; keiner gewählt: gesperrt', () => {
    oeffnen();
    fireEvent.click(screen.getByLabelText(/Ben Alt/));
    expect(austragenKnopf().textContent).toBe('1 austragen');
    fireEvent.click(screen.getByLabelText(/Mia Muster/));
    expect(austragenKnopf().disabled).toBe(true);
  });
});

describe('Behalten', () => {
  it('schreibt „behalten = heute“, meldet und nimmt die Zeile heraus', async () => {
    behalten.mockResolvedValue(undefined);
    oeffnen();
    fireEvent.click(screen.getAllByRole('button', { name: 'Behalten' })[0]);
    await screen.findByText('Ben Alt bleibt. Die Erweiterung fragt in 12 Monaten wieder.');
    expect(behalten).toHaveBeenCalledWith(61, 20, HEUTE);
    expect(screen.queryByText('Ben Alt')).toBeNull();
    expect(austragenKnopf().textContent).toBe('1 austragen');
    fireEvent.click(screen.getByRole('button', { name: 'Abbrechen' }));
    expect(onClose).toHaveBeenCalledWith(true);
  });

  it('der letzte behalten: das Fenster schließt mit der Meldung', async () => {
    behalten.mockResolvedValue(undefined);
    oeffnen([BEN]);
    fireEvent.click(screen.getByRole('button', { name: 'Behalten' }));
    await waitFor(() =>
      expect(onFertig).toHaveBeenCalledWith(
        'Ben Alt bleibt. Die Erweiterung fragt in 12 Monaten wieder.',
      ),
    );
  });

  it('scheitert: Meldung im Fenster, die Zeile bleibt', async () => {
    behalten.mockRejectedValue(new ApiError(503, 'ChurchTools antwortet nicht'));
    oeffnen();
    fireEvent.click(screen.getAllByRole('button', { name: 'Behalten' })[0]);
    await screen.findByRole('alert');
    expect(screen.getByText('Ben Alt')).toBeTruthy();
    expect(onFertig).not.toHaveBeenCalled();
  });
});

describe('Austragen', () => {
  it('alle aus der Gruppe, aber Angaben noch da: Fenster schließt mit der ehrlichen Meldung', async () => {
    const fehler = new ApiError(503, 'x');
    austragen.mockResolvedValue(
      ergebnis(
        [
          [20, { art: 'ausgetragen' }],
          [21, { art: 'ohneLoeschen', fehler }],
        ],
        '2 von 2 ausgetragen. Bei Mia Muster: Angaben noch nicht gelöscht – beim nächsten Öffnen erneut.',
      ),
    );
    oeffnen();
    fireEvent.click(austragenKnopf());
    fireEvent.click(
      within(screen.getByRole('alertdialog')).getByRole('button', { name: 'Austragen' }),
    );
    await waitFor(() => expect(onFertig).toHaveBeenCalledWith(expect.stringMatching(/^2 von 2/)));
  });

  it('erst die Rückfrage mit dem Entwurfstext – „Zurück“ tut nichts', () => {
    oeffnen();
    fireEvent.click(austragenKnopf());
    const dlg = screen.getByRole('alertdialog');
    expect(within(dlg).getByText('2 Personen austragen?')).toBeTruthy();
    expect(within(dlg).getByText(austragenRueckfrage(false, ART.gruppenName))).toBeTruthy();
    fireEvent.click(within(dlg).getByRole('button', { name: 'Zurück' }));
    expect(austragen).not.toHaveBeenCalled();
  });

  it('alles gut: nur die Gewählten, Fenster schließt mit „… ausgetragen.“', async () => {
    austragen.mockResolvedValue(
      ergebnis([[21, { art: 'ausgetragen' }]], 'Mia Muster ausgetragen.'),
    );
    oeffnen();
    fireEvent.click(screen.getByLabelText(/Ben Alt/));
    fireEvent.click(austragenKnopf());
    fireEvent.click(
      within(screen.getByRole('alertdialog')).getByRole('button', { name: 'Austragen' }),
    );
    await waitFor(() => expect(onFertig).toHaveBeenCalledWith('Mia Muster ausgetragen.'));
    expect(austragen).toHaveBeenCalledWith(61, [MIA]);
  });

  it('teilweise: Fenster bleibt offen, Meldung im Fenster, Ausgetragene fallen heraus', async () => {
    austragen.mockResolvedValue(
      ergebnis(
        [
          [20, { art: 'ausgetragen' }],
          [21, { art: 'nicht', fehler: new ApiError(403, 'kein Recht') }],
        ],
        '1 von 2 ausgetragen. Mia Muster nicht: kein Recht',
      ),
    );
    oeffnen();
    fireEvent.click(austragenKnopf());
    fireEvent.click(
      within(screen.getByRole('alertdialog')).getByRole('button', { name: 'Austragen' }),
    );
    expect((await screen.findByRole('alert')).textContent).toBe(
      '1 von 2 ausgetragen. Mia Muster nicht: kein Recht',
    );
    expect(onFertig).not.toHaveBeenCalled();
    expect(screen.queryByText('Ben Alt')).toBeNull();
    expect(screen.getByText('Mia Muster')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Abbrechen' }));
    expect(onClose).toHaveBeenCalledWith(true);
  });
});
