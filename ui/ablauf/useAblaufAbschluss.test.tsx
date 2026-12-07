// @vitest-environment jsdom
import { describe, it, expect, vi } from 'vitest';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import {
  ABSCHLIESSEN_TEXT,
  ABSCHLIESSEN_TITEL,
  useAblaufAbschluss,
  type AblaufAbschlussArgs,
} from './useAblaufAbschluss';

/**
 * Der gemeinsame Baustein von Dienstplaner und Musik-App (04.12.2026): Punkt fürs „⋯“, „Öffnen“-Knopf, Rückfrage,
 * Fehlermeldung. Hier die Regeln; die Verdrahtung je App prüfen deren eigene Tests.
 */
function Probe(p: AblaufAbschlussArgs) {
  const a = useAblaufAbschluss(p);
  return (
    <div>
      {a.option && <button onClick={a.option.onClick}>{a.option.label}</button>}
      {a.oeffnenKnopf}
      {a.dialog}
    </div>
  );
}

function zeige(o: Partial<AblaufAbschlussArgs> = {}) {
  const setzen = vi.fn<(zu: boolean) => Promise<unknown>>(() => Promise.resolve());
  render(<Probe abgeschlossen={false} darf setzen={setzen} {...o} />);
  return setzen;
}

describe('useAblaufAbschluss', () => {
  it('offen und mit Recht: der Punkt „Ablauf abschließen …“, kein „Öffnen“', () => {
    zeige();
    expect(screen.getByRole('button', { name: 'Ablauf abschließen …' })).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Ablauf öffnen' })).toBeNull();
  });

  it('abgeschlossen und mit Recht: „Öffnen“, kein Punkt', () => {
    zeige({ abgeschlossen: true });
    expect(screen.getByRole('button', { name: 'Ablauf öffnen' })).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Ablauf abschließen …' })).toBeNull();
  });

  it('ohne Recht: weder Punkt noch Knopf – offen wie abgeschlossen', () => {
    const { unmount } = render(<Probe abgeschlossen={false} darf={false} setzen={vi.fn()} />);
    expect(screen.queryByRole('button')).toBeNull();
    unmount();
    render(<Probe abgeschlossen darf={false} setzen={vi.fn()} />);
    expect(screen.queryByRole('button')).toBeNull();
  });

  it('Abschließen: erst die Rückfrage mit dem festen Wortlaut, `setzen(true)` erst nach „Abschließen“', async () => {
    const setzen = zeige();
    fireEvent.click(screen.getByRole('button', { name: 'Ablauf abschließen …' }));
    expect(screen.getByText(ABSCHLIESSEN_TITEL)).toBeTruthy();
    expect(screen.getByText(ABSCHLIESSEN_TEXT)).toBeTruthy();
    expect(setzen).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole('button', { name: 'Abschließen' }));
    await waitFor(() => expect(setzen).toHaveBeenCalledWith(true));
    expect(setzen).toHaveBeenCalledTimes(1);
  });

  it('Abbrechen in der Rückfrage schreibt nichts', () => {
    const setzen = zeige();
    fireEvent.click(screen.getByRole('button', { name: 'Ablauf abschließen …' }));
    fireEvent.click(screen.getByRole('button', { name: 'Abbrechen' }));
    expect(screen.queryByText(ABSCHLIESSEN_TITEL)).toBeNull();
    expect(setzen).not.toHaveBeenCalled();
  });

  it('Öffnen: sofort `setzen(false)`, ohne Rückfrage', async () => {
    const setzen = zeige({ abgeschlossen: true });
    fireEvent.click(screen.getByRole('button', { name: 'Ablauf öffnen' }));
    await waitFor(() => expect(setzen).toHaveBeenCalledWith(false));
    expect(screen.queryByText(ABSCHLIESSEN_TITEL)).toBeNull();
  });

  it('ein zweiter Klick, solange die Antwort aussteht, schreibt nicht doppelt', async () => {
    let fertig: () => void = () => {};
    const setzen = vi.fn(() => new Promise<void>((r) => (fertig = r)));
    zeige({ abgeschlossen: true, setzen });
    const knopf = screen.getByRole('button', { name: 'Ablauf öffnen' });
    fireEvent.click(knopf);
    fireEvent.click(knopf);
    expect(setzen).toHaveBeenCalledTimes(1);
    fertig();
    // Danach geht es wieder (der Klick wird wiederholt, bis die Sperre gelöst ist).
    await waitFor(() => {
      fireEvent.click(knopf);
      expect(setzen).toHaveBeenCalledTimes(2);
    });
  });

  it('Fehler: die Meldung des Schreibwegs steht in einem Fenster und lässt sich schließen', async () => {
    zeige({ abgeschlossen: true, setzen: () => Promise.reject(new Error('Keine Berechtigung.')) });
    fireEvent.click(screen.getByRole('button', { name: 'Ablauf öffnen' }));
    expect(await screen.findByText('Keine Berechtigung.')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'OK' }));
    expect(screen.queryByText('Keine Berechtigung.')).toBeNull();
  });

  it('Fehler ohne Text: die Standardmeldung – je nach Richtung', async () => {
    zeige({ abgeschlossen: true, setzen: () => Promise.reject(new Error('')) });
    fireEvent.click(screen.getByRole('button', { name: 'Ablauf öffnen' }));
    expect(await screen.findByText('Ablauf konnte nicht geöffnet werden.')).toBeTruthy();
  });

  it('Fehler beim Abschließen: „… nicht abgeschlossen werden.“', async () => {
    zeige({ setzen: () => Promise.reject(new Error('')) });
    fireEvent.click(screen.getByRole('button', { name: 'Ablauf abschließen …' }));
    fireEvent.click(screen.getByRole('button', { name: 'Abschließen' }));
    expect(await screen.findByText('Ablauf konnte nicht abgeschlossen werden.')).toBeTruthy();
  });
});
