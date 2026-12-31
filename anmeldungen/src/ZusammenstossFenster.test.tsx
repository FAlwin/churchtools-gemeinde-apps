// @vitest-environment jsdom
import { describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react';
import { ZusammenstossFenster } from './ZusammenstossFenster';

const gruppen = [
  { key: '1', name: 'Grün' },
  { key: '2', name: 'Blau' },
];
function zeigen() {
  const onFertig = vi.fn<(meine: Set<number>) => void>();
  render(
    <ZusammenstossFenster
      stoesse={[
        { personId: 1, gesehen: null, ihre: '1', meine: '2' },
        { personId: 2, gesehen: '2', ihre: '1', meine: null },
        { personId: 3, gesehen: null, ihre: null, meine: '9' },
      ]}
      gruppen={gruppen}
      nameVon={(id) => `Kind ${id}`}
      onFertig={onFertig}
    />,
  );
  return onFertig;
}

describe('Inzwischen anders eingeteilt', () => {
  it('„So lassen“ ist vorgewählt; ohne Gruppe heißt so; verschwundene Gruppe nur „So lassen“', () => {
    zeigen();
    const lassen = screen.getAllByRole<HTMLInputElement>('radio', { name: /So lassen/ });
    expect(lassen.map((r) => r.checked)).toEqual([true, true, true]);
    expect(screen.getByRole('radio', { name: 'So lassen (ohne Gruppe)' })).toBeTruthy();
    expect(screen.getByRole('radio', { name: 'Meine (ohne Gruppe)' })).toBeTruthy();
    expect(screen.getAllByRole('radio', { name: /Meine/ })).toHaveLength(2);
  });

  it('„Fertig“ gibt die mit „Meine“', () => {
    const onFertig = zeigen();
    fireEvent.click(screen.getByRole('radio', { name: 'Meine (Blau)' }));
    fireEvent.click(screen.getByRole('button', { name: 'Fertig' }));
    expect([...onFertig.mock.calls[0][0]]).toEqual([1]);
  });

  it('Schließen heißt alle „So lassen“', () => {
    const onFertig = zeigen();
    fireEvent.click(screen.getByRole('radio', { name: 'Meine (Blau)' }));
    fireEvent.click(screen.getByRole('button', { name: 'Fenster schließen' }));
    expect([...onFertig.mock.calls[0][0]]).toEqual([]);
  });
});
