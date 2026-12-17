// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { ZahlWahl } from './ZahlWahl';

afterEach(cleanup);

const mal = (n: number) => `${n}-mal`;
const zeige = (o: Partial<Parameters<typeof ZahlWahl>[0]> = {}) => {
  const onChange = vi.fn();
  render(
    <ZahlWahl label="Mindestens" wert={1} min={0} max={3} onChange={onChange} text={mal} {...o} />,
  );
  return {
    onChange,
    weniger: () => screen.getByRole<HTMLButtonElement>('button', { name: 'Mindestens weniger' }),
    mehr: () => screen.getByRole<HTMLButtonElement>('button', { name: 'Mindestens mehr' }),
  };
};

describe('ZahlWahl (EO-2b)', () => {
  it('ist eine Gruppe mit Beschriftung und zeigt den Wert als Text', () => {
    zeige();
    expect(
      within(screen.getByRole('group', { name: 'Mindestens' })).getByText('1-mal'),
    ).toBeTruthy();
  });

  it('− und + zählen um eins und melden die neue Zahl', () => {
    const { onChange, weniger, mehr } = zeige();
    fireEvent.click(weniger());
    expect(onChange).toHaveBeenLastCalledWith(0);
    fireEvent.click(mehr());
    expect(onChange).toHaveBeenLastCalledWith(2);
  });

  it('an den Grenzen sperrt der Knopf – kein stilles Festklemmen', () => {
    zeige({ wert: 0 });
    expect(
      screen.getByRole<HTMLButtonElement>('button', { name: 'Mindestens weniger' }).disabled,
    ).toBe(true);
    cleanup();
    zeige({ wert: 3 });
    expect(
      screen.getByRole<HTMLButtonElement>('button', { name: 'Mindestens mehr' }).disabled,
    ).toBe(true);
  });

  it('mit „keine Grenze“: − von der Untergrenze geht dorthin, + von dort auf den gewünschten Wert', () => {
    const a = zeige({ wert: 0, ohneGrenze: true });
    expect(a.weniger().disabled).toBe(false);
    fireEvent.click(a.weniger());
    expect(a.onChange).toHaveBeenLastCalledWith(null);
    cleanup();
    const b = zeige({ wert: null, ohneGrenze: true, ausKeineGrenze: 2 });
    expect(screen.getByText('keine Grenze')).toBeTruthy();
    expect(b.weniger().disabled).toBe(true);
    fireEvent.click(b.mehr());
    expect(b.onChange).toHaveBeenLastCalledWith(2);
  });

  it('ein leerer Wert ohne „keine Grenze“ erlaubt + (setzt die Vorgabe), aber kein −', () => {
    const { onChange, weniger, mehr } = zeige({ wert: null, ausKeineGrenze: 1 });
    expect(weniger().disabled).toBe(true);
    fireEvent.click(mehr());
    expect(onChange).toHaveBeenLastCalledWith(1);
  });

  it('gesperrt: beide Knöpfe aus', () => {
    const { weniger, mehr } = zeige({ disabled: true });
    expect(weniger().disabled).toBe(true);
    expect(mehr().disabled).toBe(true);
  });
});
