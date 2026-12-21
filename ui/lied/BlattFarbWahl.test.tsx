// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { BlattFarbWahl } from './BlattFarbWahl';
import { EIGENE_FARBEN_MAX, type BlattFarbe, type EigeneFarbe } from './blattFarben';

/** Farbauswahl des Liedblatts (Kasten Punkt 4): sieben feste, bis zu sieben eigene, ändern und entfernen. */
const GELB: EigeneFarbe = { id: 'e1', hex: '#ffd21e', dunkel: false };

function zeige(wert: BlattFarbe = 'Blau', eigene: EigeneFarbe[] = [], dunkel = false) {
  const onWahl = vi.fn();
  const onEigene = vi.fn();
  render(
    <BlattFarbWahl
      label="Farbe"
      wert={wert}
      eigene={eigene}
      dunkel={dunkel}
      ersatz="Blau"
      onWahl={onWahl}
      onEigene={onEigene}
    />,
  );
  return { onWahl, onEigene };
}

/** Farbwähler: ziehen (`input`) und schließen (`change`) wie im Browser. */
function waehle(feld: HTMLElement, ...hexe: string[]) {
  for (const hex of hexe) fireEvent.input(feld, { target: { value: hex } });
  fireEvent.change(feld, { target: { value: hexe[hexe.length - 1] } });
}

afterEach(cleanup);

describe('BlattFarbWahl', () => {
  it('zeigt die festen und die eigenen Farben; ein Tipp wählt', () => {
    const { onWahl } = zeige('Blau', [GELB]);
    const gruppe = screen.getByRole('radiogroup', { name: 'Farbe' });
    expect(within(gruppe).getAllByRole('radio')).toHaveLength(8);
    expect(within(gruppe).getByRole('radio', { name: 'Blau' }).getAttribute('aria-checked')).toBe(
      'true',
    );
    fireEvent.click(within(gruppe).getByRole('radio', { name: 'Eigene Farbe 1' }));
    expect(onWahl).toHaveBeenCalledWith('e1');
  });

  it('„+“: erst beim Schließen des Wählers EINE neue Farbe anlegen und wählen – auf dem gezeigten Blatt', () => {
    const { onWahl, onEigene } = zeige('Blau', [], true);
    const feld = screen.getByLabelText('Eigene Farbe hinzufügen');
    fireEvent.input(feld, { target: { value: '#112233' } });
    fireEvent.input(feld, { target: { value: '#223344' } });
    expect(onEigene).not.toHaveBeenCalled();
    fireEvent.change(feld, { target: { value: '#334455' } });
    expect(onEigene).toHaveBeenCalledTimes(1);
    const [liste] = onEigene.mock.calls[0] as [EigeneFarbe[]];
    expect(liste).toHaveLength(1);
    expect(liste[0]).toMatchObject({ hex: '#334455', dunkel: true });
    expect(onWahl).toHaveBeenCalledWith(liste[0].id);
  });

  it('bei sieben eigenen gibt es kein „+“ mehr', () => {
    const sieben = Array.from({ length: EIGENE_FARBEN_MAX }, (_, i) => ({ ...GELB, id: `e${i}` }));
    zeige('Blau', sieben);
    expect(screen.queryByLabelText('Eigene Farbe hinzufügen')).toBeNull();
    cleanup();
    zeige('Blau', sieben.slice(1));
    expect(screen.getByLabelText('Eigene Farbe hinzufügen')).toBeTruthy();
  });

  it('„Farbe ändern“ und „Entfernen“ nur, wenn eine eigene gewählt ist', () => {
    zeige('Blau', [GELB]);
    expect(screen.queryByText('Entfernen')).toBeNull();
    cleanup();
    const { onEigene } = zeige(GELB, [GELB], true);
    waehle(screen.getByLabelText('Farbe ändern'), '#00aa00');
    expect(onEigene).toHaveBeenCalledWith([{ id: 'e1', hex: '#00aa00', dunkel: true }]);
  });

  it('„Entfernen“ nimmt sie aus der Liste und wählt den Ersatz', () => {
    const { onWahl, onEigene } = zeige(GELB, [GELB]);
    fireEvent.click(screen.getByText('Entfernen'));
    expect(onEigene).toHaveBeenCalledWith([]);
    expect(onWahl).toHaveBeenCalledWith('Blau');
  });

  it('die Fläche hat die Farbe des gezeigten Blatts', () => {
    zeige('Blau', [], true);
    expect(screen.getByRole('radiogroup', { name: 'Farbe' }).getAttribute('data-blatt')).toBe(
      'dunkel',
    );
  });
});
