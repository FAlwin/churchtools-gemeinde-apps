// @vitest-environment jsdom
import { describe, it, expect, afterEach, beforeEach, vi } from 'vitest';
import { render, screen, cleanup, fireEvent, within, act } from '@testing-library/react';
import { KapoSeite, KAPO_MAX } from './KapoSeite';
import { ohneKapo, setOhneKapo } from '../utils/ohneKapo';

/**
 * **Kapo-Seite** (OS5, Entwurf 4): Bund −/+ für das Lied, darunter „Akkord ohne Kapo“ für alle Lieder mit Vorschau.
 */
function zeige(capo = 0) {
  const onPick = vi.fn();
  const onClose = vi.fn();
  // Spielt das Blatt nach: erst festmachen, dann ändern.
  const onAlleAendern = vi.fn((aendern: () => void) => aendern());
  render(
    <KapoSeite
      onAlleAendern={onAlleAendern}
      capo={capo}
      shapeKey="F"
      soundingKey="G"
      onPick={onPick}
      onClose={onClose}
      zurueck={vi.fn()}
    />,
  );
  return { onPick, onClose, onAlleAendern };
}

const vorschau = () => screen.getByTestId('kapo-vorschau').textContent;

afterEach(cleanup);
beforeEach(() => localStorage.clear());

describe('KapoSeite – Bund', () => {
  it('+ setzt den nächsten Bund, ohne das Fenster zu schließen', () => {
    const { onPick, onClose } = zeige(2);
    expect(screen.getByText('Bund 2')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Kapo mehr' }));
    expect(onPick).toHaveBeenCalledWith(3);
    fireEvent.click(screen.getByRole('button', { name: 'Kapo weniger' }));
    expect(onPick).toHaveBeenLastCalledWith(1);
    expect(onClose).not.toHaveBeenCalled();
  });

  it(`geht von „Ohne Kapo“ bis Bund ${KAPO_MAX}; an den Grenzen sperrt der Knopf`, () => {
    zeige(0);
    expect(screen.getByText('Ohne Kapo')).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Kapo weniger' })).toHaveProperty('disabled', true);
    cleanup();
    zeige(KAPO_MAX);
    expect(screen.getByRole('button', { name: 'Kapo mehr' })).toHaveProperty('disabled', true);
  });

  it('nennt gegriffene und klingende Tonart', () => {
    zeige(2);
    expect(screen.getByText(/Gegriffen wird in F, ohne Kapo ist es G/)).toBeTruthy();
  });
});

describe('KapoSeite – Akkord ohne Kapo (für alle Lieder)', () => {
  it('Vorgabe „Nicht zeigen“: keine weiteren Wahlen, die Vorschau zeigt nur gegriffene Akkorde (Beispiel Kapo 2)', () => {
    zeige(0);
    expect(screen.queryByRole('group', { name: 'Schreibweise' })).toBeNull();
    expect(screen.getByText('Vorschau (Beispiel mit Kapo 2)')).toBeTruthy();
    expect(vorschau()).toBe('FDu bist hier, du bleibst Cnah');
  });

  it('Kapo 4 greift in Eb – mit b, wie auf dem Blatt', () => {
    zeige(4);
    expect(vorschau()).toBe('EbDu bist hier, du bleibst Bbnah');
  });

  it('„Dahinter“ mit Klammern: Einstellung gespeichert, Vorschau wie das Blatt', () => {
    zeige(2);
    fireEvent.click(screen.getByRole('button', { name: 'Dahinter' }));
    expect(ohneKapo().stelle).toBe('dahinter');
    expect(vorschau()).toBe('FGDu bist hier, du bleibst CDnah');
    fireEvent.click(screen.getByRole('button', { name: 'F (G)' }));
    expect(vorschau()).toBe('F(G)Du bist hier, du bleibst C(D)nah');
    fireEvent.click(screen.getByRole('button', { name: 'Davor' }));
    expect(vorschau()).toBe('(G)FDu bist hier, du bleibst (D)Cnah');
  });

  it('Größe und Farbe werden gespeichert; die Farbe erscheint in der Vorschau', () => {
    act(() => {
      setOhneKapo({ stelle: 'dahinter' });
    });
    zeige(2);
    fireEvent.click(screen.getByRole('button', { name: 'Kleiner' }));
    fireEvent.click(
      within(screen.getByRole('radiogroup', { name: 'Farbe' })).getByRole('radio', { name: 'Rot' }),
    );
    expect(ohneKapo()).toMatchObject({ klein: true, farbe: 'Rot' });
    const kling = within(screen.getByTestId('kapo-vorschau')).getByText('G');
    expect(kling.style.color).toBe('rgb(231, 0, 11)');
  });
});

describe('KapoSeite – erst festmachen, dann ändern (OSN)', () => {
  it('jeder neue Wert läuft über `onAlleAendern` – vorher steht noch der alte', () => {
    setOhneKapo({ stelle: 'dahinter' });
    const { onAlleAendern } = zeige(2);
    onAlleAendern.mockImplementation((aendern) => {
      const vorher = ohneKapo();
      aendern();
      expect(ohneKapo()).not.toBe(vorher);
    });
    fireEvent.click(screen.getByRole('button', { name: 'Davor' }));
    fireEvent.click(screen.getByRole('button', { name: 'F (G)' }));
    fireEvent.click(screen.getByRole('button', { name: 'Kleiner' }));
    expect(onAlleAendern).toHaveBeenCalledTimes(3);
  });

  it('derselbe Wert noch einmal: nichts festmachen, nichts schreiben', () => {
    setOhneKapo({ stelle: 'dahinter' });
    const { onAlleAendern } = zeige(2);
    fireEvent.click(screen.getByRole('button', { name: 'Dahinter' }));
    fireEvent.click(screen.getByRole('button', { name: 'F G' }));
    fireEvent.click(screen.getByRole('button', { name: 'Gleich groß' }));
    expect(onAlleAendern).not.toHaveBeenCalled();
  });
});
