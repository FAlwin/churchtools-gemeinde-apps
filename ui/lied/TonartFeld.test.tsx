// @vitest-environment jsdom
import { describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, within } from '@testing-library/react';
import { TonartFeld } from './TonartFeld';
import { gleicheTonart } from '@shared/lieder/transpose';

/**
 * Tonart wählen statt eintippen (Alwin, 18.12.2026): ein Feld, das das Fenster „Tonart wählen“ öffnet – dasselbe
 * Raster wie beim Transponieren. Genutzt von Arrangement, Neues Lied und Liedinfo im Editor.
 */
const fenster = () => screen.getByRole('dialog', { name: 'Tonart wählen' });

describe('gleicheTonart', () => {
  it('# und b sind dieselbe Tonart, Dur und Moll nicht', () => {
    expect(gleicheTonart('Bb', 'A#')).toBe(true);
    expect(gleicheTonart('Ebm', 'D#m')).toBe(true);
    expect(gleicheTonart('E', 'E')).toBe(true);
    expect(gleicheTonart('E', 'Em')).toBe(false);
    expect(gleicheTonart('', 'C')).toBe(false);
  });
});

describe('TonartFeld', () => {
  it('zeigt die Tonart; ein Tipp öffnet das Raster mit Dur und Moll, die aktuelle markiert', () => {
    render(<TonartFeld wert="Bb" onWaehle={vi.fn()} />);
    expect(screen.queryByRole('dialog')).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'Bb' }));
    const f = within(fenster());
    expect(f.getAllByRole('button', { pressed: true }).map((b) => b.textContent)).toEqual(['A#']);
    expect(f.getByRole('button', { name: 'C#m' })).toBeTruthy();
  });

  it('eine Wahl geht hinaus und schließt das Fenster', () => {
    const onWaehle = vi.fn();
    render(<TonartFeld wert="" onWaehle={onWaehle} />);
    expect(screen.getByRole('button', { name: 'Tonart wählen' })).toBeTruthy(); // Platzhalter
    fireEvent.click(screen.getByRole('button', { name: 'Tonart wählen' }));
    fireEvent.click(within(fenster()).getByRole('button', { name: 'D' }));
    expect(onWaehle).toHaveBeenCalledWith('D');
    expect(screen.queryByRole('dialog')).toBeNull();
  });

  it('„Ohne Tonart“ nur, wenn leer erlaubt ist und eine Tonart gewählt ist', () => {
    const onWaehle = vi.fn();
    const { rerender } = render(<TonartFeld wert="E" onWaehle={onWaehle} />);
    fireEvent.click(screen.getByRole('button', { name: 'E' }));
    expect(within(fenster()).queryByRole('button', { name: 'Ohne Tonart' })).toBeNull();
    rerender(<TonartFeld wert="" onWaehle={onWaehle} leerErlaubt />);
    expect(within(fenster()).queryByRole('button', { name: 'Ohne Tonart' })).toBeNull();
    rerender(<TonartFeld wert="E" onWaehle={onWaehle} leerErlaubt />);
    fireEvent.click(within(fenster()).getByRole('button', { name: 'Ohne Tonart' }));
    expect(onWaehle).toHaveBeenCalledWith('');
  });

  it('gesperrt: zeigt die Tonart, öffnet aber nichts', () => {
    render(<TonartFeld wert="G" onWaehle={vi.fn()} gesperrt />);
    const knopf = screen.getByRole<HTMLButtonElement>('button', { name: 'G' });
    expect(knopf.disabled).toBe(true);
    fireEvent.click(knopf);
    expect(screen.queryByRole('dialog')).toBeNull();
  });

  it('eine Angabe außerhalb des Rasters (z. B. „D/F#“) bleibt stehen, nichts ist markiert', () => {
    render(<TonartFeld wert="D/F#" onWaehle={vi.fn()} />);
    fireEvent.click(screen.getByRole('button', { name: 'D/F#' }));
    expect(within(fenster()).queryAllByRole('button', { pressed: true })).toHaveLength(0);
  });
});
