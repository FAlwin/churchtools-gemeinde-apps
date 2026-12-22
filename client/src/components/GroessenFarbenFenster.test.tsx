// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { GroessenFarbenFenster } from './GroessenFarbenFenster';
import { setStilKonto, setStilLied, stilKonto, stilLied } from '../utils/blattStil';

/** Fenster „Größen und Farben“ (OS4, Variante A): Farben je Textart, „Dieses Lied | Alle Lieder“, Auge der Akkorde. */
function zeige(over: { nurText?: boolean; mitAuge?: boolean } = {}) {
  const onNurText = vi.fn();
  const onNurTextAlle = vi.fn();
  render(
    <GroessenFarbenFenster
      songId={12}
      versionKey="original"
      nurText={over.nurText ?? false}
      onNurText={over.mitAuge === false ? undefined : onNurText}
      onNurTextAlle={onNurTextAlle}
      onClose={vi.fn()}
    />,
  );
  return { onNurText, onNurTextAlle };
}

/** Farbpalette einer Textart aufklappen und eine Farbe wählen. */
function waehle(name: string, farbe: string) {
  fireEvent.click(screen.getByRole('button', { name: `Farbe: ${name}` }));
  const palette = screen.getByRole('radiogroup', { name: `Farbe: ${name}` });
  fireEvent.click(within(palette).getByRole('radio', { name: farbe }));
}

afterEach(cleanup);
beforeEach(() => localStorage.clear());

describe('GroessenFarbenFenster', () => {
  it('„Dieses Lied“ (Vorgabe) schreibt die Farbe an das Lied', () => {
    zeige();
    waehle('Akkorde', 'Blau');
    expect(stilLied(12, 'original')).toEqual({ farben: { akkorde: 'Blau' } });
    expect(stilKonto()).toEqual({});
  });

  it('„Alle Lieder“ schreibt ins Konto; eigene Werte des Lieds bleiben stehen (blauer Punkt)', () => {
    setStilLied(12, 'original', { farben: { titel: 'Rot' } });
    zeige();
    fireEvent.click(screen.getByText('Alle Lieder'));
    expect(screen.getByText('Dieses Lied hat eigene Werte – sie gelten hier weiter.')).toBeTruthy();
    expect(screen.getAllByLabelText('eigener Wert in diesem Lied')).toHaveLength(1);
    waehle('Titel', 'Grün');
    expect(stilKonto()).toEqual({ farben: { titel: 'Grün' } });
    expect(stilLied(12, 'original')).toEqual({ farben: { titel: 'Rot' } });
  });

  it('„Eigene Werte dieses Lieds entfernen“ – das Lied folgt wieder „Alle Lieder“', () => {
    setStilLied(12, 'original', { farben: { teil: 'Rot' } });
    setStilKonto({ farben: { titel: 'Blau' } });
    zeige();
    fireEvent.click(screen.getByRole('button', { name: 'Eigene Werte dieses Lieds entfernen' }));
    expect(stilLied(12, 'original')).toEqual({});
    expect(stilKonto()).toEqual({ farben: { titel: 'Blau' } });
  });

  it('Auge der Akkorde: für dieses Lied „Nur Text“ des Lieds, für alle Lieder die Konto-Vorgabe', () => {
    const { onNurText, onNurTextAlle } = zeige();
    fireEvent.click(screen.getByRole('button', { name: 'Akkorde ausblenden (Nur Text)' }));
    expect(onNurText).toHaveBeenCalledWith(true);
    fireEvent.click(screen.getByText('Alle Lieder'));
    fireEvent.click(screen.getByRole('button', { name: 'Akkorde ausblenden (Nur Text)' }));
    expect(onNurTextAlle).toHaveBeenCalledWith(true);
  });

  it('zeigt das Lied ein Dokument, gibt es für „Dieses Lied“ kein Auge', () => {
    zeige({ mitAuge: false });
    expect(screen.queryByRole('button', { name: /Akkorde (zeigen|ausblenden)/ })).toBeNull();
  });
});
