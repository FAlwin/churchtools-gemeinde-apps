// @vitest-environment jsdom
import { describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react';
import { SpeicherLeiste } from './SpeicherLeiste';

const knopf = (name: string) => screen.queryByRole<HTMLButtonElement>('button', { name });

describe('SpeicherLeiste', () => {
  it('Einzahl und Mehrzahl; Verwerfen und Speichern; Rückgängig nur, wenn angeboten', () => {
    const verwerfen = vi.fn();
    const speichern = vi.fn();
    const { rerender } = render(
      <SpeicherLeiste
        anzahl={1}
        speichert={false}
        onVerwerfen={verwerfen}
        onSpeichern={speichern}
      />,
    );
    expect(screen.getByRole('status').textContent).toBe('1 Änderung nicht gespeichert');
    expect(knopf('Rückgängig')).toBeNull();
    fireEvent.click(knopf('Verwerfen')!);
    fireEvent.click(knopf('Speichern')!);
    expect(verwerfen).toHaveBeenCalled();
    expect(speichern).toHaveBeenCalled();
    const zurueck = vi.fn();
    rerender(
      <SpeicherLeiste
        anzahl={2}
        speichert={false}
        onVerwerfen={verwerfen}
        onSpeichern={speichern}
        onRueckgaengig={zurueck}
      />,
    );
    expect(screen.getByRole('status').textContent).toBe('2 Änderungen nicht gespeichert');
    fireEvent.click(knopf('Rückgängig')!);
    expect(zurueck).toHaveBeenCalled();
  });

  it('beim Speichern: alles gesperrt, Fortschritt und „Anhalten“', () => {
    const anhalten = vi.fn();
    render(
      <SpeicherLeiste
        anzahl={120}
        speichert
        onVerwerfen={vi.fn()}
        onSpeichern={vi.fn()}
        onRueckgaengig={vi.fn()}
        lauf={{
          anzeige: { pause: null, fortschritt: { fertig: 38, von: 120 } },
          onAnhalten: anhalten,
        }}
      />,
    );
    expect(screen.getByRole('status').textContent).toContain('38 von 120');
    expect(knopf('Verwerfen')).toBeNull();
    expect(knopf('Rückgängig')).toBeNull();
    expect(knopf('Wird gespeichert …')!.disabled).toBe(true);
    fireEvent.click(knopf('Anhalten')!);
    expect(anhalten).toHaveBeenCalled();
  });

  it('Speichern kann allein gesperrt sein', () => {
    render(
      <SpeicherLeiste
        anzahl={1}
        speichert={false}
        speichernGesperrt
        onVerwerfen={vi.fn()}
        onSpeichern={vi.fn()}
      />,
    );
    expect(knopf('Speichern')!.disabled).toBe(true);
    expect(knopf('Verwerfen')!.disabled).toBe(false);
  });
});
