// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { ApiError } from '@ui/ct/fehler';
import { EinladungBereich } from './EinladungBereich';
import { einladungEinrichten, einladungLesen } from './einladung';

/** Der Bereich „Einladung zu ChurchTools“ im Fenster „Einstellungen der Gemeinde“ (L4) – Lesen/Einrichten ersetzt. */
vi.mock('./einladung', () => ({ einladungLesen: vi.fn(), einladungEinrichten: vi.fn() }));
const lesen = vi.mocked(einladungLesen);
const einrichten = vi.mocked(einladungEinrichten);
afterEach(cleanup);

const knopf = () => screen.queryByRole('button', { name: 'Einrichten' });

describe('Bereich „Einladung zu ChurchTools“', () => {
  it('nicht eingerichtet: Knopf „Einrichten“; danach frisch gelesen → „Eingerichtet“ mit Gruppe, kein Knopf', async () => {
    lesen
      .mockResolvedValueOnce({ art: 'fehlt' })
      .mockResolvedValueOnce({ art: 'eingerichtet', id: 77, name: 'Zugang zu ChurchTools' });
    einrichten.mockResolvedValue({ id: 77, name: 'Zugang zu ChurchTools' });
    render(<EinladungBereich bereit />);
    expect(await screen.findByText('Noch nicht eingerichtet.')).toBeTruthy();
    fireEvent.click(knopf()!);
    expect(
      await screen.findByText(/Eingerichtet: Gruppe „Zugang zu ChurchTools“ \(Nr\. 77\)/),
    ).toBeTruthy();
    expect(einrichten).toHaveBeenCalledTimes(1);
    expect(knopf()).toBeNull();
  });

  it('vorübergehender Fehler beim Lesen: Meldung und „Noch einmal versuchen“ – kein „Einrichten“', async () => {
    lesen.mockRejectedValue(new ApiError(503, 'ChurchTools antwortet nicht.'));
    render(<EinladungBereich bereit />);
    expect(await screen.findByRole('button', { name: 'Noch einmal versuchen' })).toBeTruthy();
    expect(knopf()).toBeNull();
  });

  it('Einrichten scheitert: Fehler steht da, der Bereich zeigt den neuen Stand', async () => {
    lesen.mockResolvedValue({ art: 'fehlt' });
    einrichten.mockRejectedValue(new ApiError(409, 'Zwei Gruppen „Zugang zu ChurchTools“.'));
    render(<EinladungBereich bereit />);
    fireEvent.click(await screen.findByRole('button', { name: 'Einrichten' }));
    expect(await screen.findByText(/Zwei Gruppen/)).toBeTruthy();
    expect(lesen).toHaveBeenCalledTimes(2);
  });

  it('Einstellungen noch nicht gespeichert: Knopf gesperrt, mit Hinweis', async () => {
    lesen.mockResolvedValue({ art: 'fehlt' });
    render(<EinladungBereich bereit={false} />);
    expect(
      (await screen.findByRole<HTMLButtonElement>('button', { name: 'Einrichten' })).disabled,
    ).toBe(true);
    expect(
      screen.getByText('Erst die Einstellungen oben speichern, dann einrichten.'),
    ).toBeTruthy();
  });
});
