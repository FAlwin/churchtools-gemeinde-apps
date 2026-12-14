// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { ApiError } from '@ui/ct/fehler';
import type { FuerWenStammdaten } from '@shared/anmeldung/fuerWen';
import * as E from './einrichten';
import { FuerWenFenster } from './FuerWenFenster';

vi.mock('./einrichten', () => ({ speichereFuerWen: vi.fn() }));
const m = vi.mocked(E);

const STAMM: FuerWenStammdaten = {
  zielgruppen: [
    { id: 2, name: 'men', nameTranslated: 'Männer' },
    { id: 3, name: 'women', nameTranslated: 'Frauen' },
    { id: 4, name: 'kids', nameTranslated: 'Kinder' },
  ],
  altersgruppen: [
    { id: 1, name: '0-12', start: 0, end: 12 },
    { id: 5, name: '13-17', start: 13, end: 17 },
    { id: 6, name: 'Teens', start: null, end: null },
  ],
};

function zeigen(wahl = { zielgruppeId: null as number | null, altersgruppeIds: [] as number[] }) {
  const onClose = vi.fn();
  const onGespeichert = vi.fn();
  render(
    <FuerWenFenster
      id={91}
      wahl={wahl}
      stamm={STAMM}
      onClose={onClose}
      onGespeichert={onGespeichert}
    />,
  );
  return { onClose, onGespeichert };
}

// Mit Klammern: Eine Rückgabe aus `beforeEach` gilt als Aufräum-Funktion – `mockReset()` gibt den Mock selbst zurück.
beforeEach(() => {
  m.speichereFuerWen.mockReset();
});
afterEach(cleanup);

describe('Fenster „Für wen?“', () => {
  it('Vorbelegung aus der Gruppe; „Keine – für alle“ ist wählbar; der Hinweis zu fehlenden Altersgruppen steht da', () => {
    zeigen({ zielgruppeId: 3, altersgruppeIds: [5] });
    expect(screen.getByRole<HTMLSelectElement>('combobox', { name: 'Zielgruppe' }).value).toBe('3');
    expect(screen.getByRole<HTMLInputElement>('checkbox', { name: /13-17/ }).checked).toBe(true);
    expect(screen.getByRole<HTMLInputElement>('checkbox', { name: /0-12/ }).checked).toBe(false);
    expect(screen.getByRole('option', { name: 'Keine – für alle' })).toBeTruthy();
    expect(
      screen.getByText(/Fehlt eine Altersgruppe \(z\. B\. 0–12\)\? Ein Admin legt sie/),
    ).toBeTruthy();
  });

  it('Speichern schickt Zielgruppe und die Altersgruppen in der Reihenfolge der Stammdaten', async () => {
    m.speichereFuerWen.mockResolvedValue();
    const { onGespeichert } = zeigen();
    fireEvent.change(screen.getByRole('combobox', { name: 'Zielgruppe' }), {
      target: { value: '3' },
    });
    fireEvent.click(screen.getByRole('checkbox', { name: /13-17/ }));
    fireEvent.click(screen.getByRole('checkbox', { name: /0-12/ }));
    fireEvent.click(screen.getByRole('button', { name: 'Speichern' }));
    await waitFor(() => expect(onGespeichert).toHaveBeenCalled());
    expect(m.speichereFuerWen).toHaveBeenCalledWith(91, {
      zielgruppeId: 3,
      altersgruppeIds: [1, 5],
    });
  });

  it('zurück auf „Keine“ und alle Haken weg: null und leere Liste', async () => {
    m.speichereFuerWen.mockResolvedValue();
    const { onGespeichert } = zeigen({ zielgruppeId: 3, altersgruppeIds: [1] });
    fireEvent.change(screen.getByRole('combobox', { name: 'Zielgruppe' }), {
      target: { value: '' },
    });
    fireEvent.click(screen.getByRole('checkbox', { name: /0-12/ }));
    fireEvent.click(screen.getByRole('button', { name: 'Speichern' }));
    await waitFor(() => expect(onGespeichert).toHaveBeenCalled());
    expect(m.speichereFuerWen).toHaveBeenCalledWith(91, {
      zielgruppeId: null,
      altersgruppeIds: [],
    });
  });

  it('403: die Meldung steht im Fenster, es schließt nicht', async () => {
    m.speichereFuerWen.mockImplementation(async () => {
      throw new ApiError(403, 'Das darf nur, wer die Gruppe bearbeiten darf.');
    });
    const { onGespeichert } = zeigen();
    fireEvent.click(screen.getByRole('button', { name: 'Speichern' }));
    expect((await screen.findByRole('alert')).textContent).toContain('bearbeiten darf');
    expect(onGespeichert).not.toHaveBeenCalled();
  });
});
