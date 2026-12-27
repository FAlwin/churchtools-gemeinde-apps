// @vitest-environment jsdom
import { act, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { RAD_ZURUECK_MS, TextRad } from './TextRad';

/** Drei Einträge je 100px, das Fenster ist 100px breit – jsdom misst nichts, darum von Hand. */
const drehen = vi.fn<(o: { left: number }) => void>();
beforeEach(() => {
  vi.useFakeTimers();
  drehen.mockClear();
  const proto = HTMLElement.prototype;
  vi.spyOn(proto, 'offsetWidth', 'get').mockReturnValue(100);
  vi.spyOn(proto, 'clientWidth', 'get').mockReturnValue(100);
  vi.spyOn(proto, 'offsetLeft', 'get').mockImplementation(function (this: HTMLElement) {
    return Number(this.dataset.id ?? 0) * 100;
  });
  proto.scrollTo = drehen as never;
});
afterEach(() => vi.useRealTimers());

const EINTRAEGE = [
  { id: 1, text: 'Lied' },
  { id: 2, text: 'Gebet', laeuft: true },
  { id: 3, text: 'Segen' },
];

it('dreht auf das Aktuelle, und nach dem Durchschauen von selbst zurück – ohne etwas auszulösen', () => {
  const tipp = vi.fn();
  render(<TextRad label="Ablauf" eintraege={EINTRAEGE} aktuell={2} onTipp={tipp} />);
  expect(drehen).toHaveBeenLastCalledWith(expect.objectContaining({ left: 200 }));
  drehen.mockClear();

  const rad = screen.getByRole('group', { name: 'Ablauf' });
  rad.scrollLeft = 300;
  fireEvent.scroll(rad);
  act(() => void vi.advanceTimersByTime(RAD_ZURUECK_MS - 1));
  expect(drehen).not.toHaveBeenCalled();
  act(() => void vi.advanceTimersByTime(1));
  expect(drehen).toHaveBeenCalledWith(expect.objectContaining({ left: 200 }));
  expect(tipp).not.toHaveBeenCalled();
});

it('ein Tipp meldet den Eintrag; der laufende trägt den roten Punkt', () => {
  const tipp = vi.fn();
  render(<TextRad label="Ablauf" eintraege={EINTRAEGE} aktuell={2} onTipp={tipp} />);
  fireEvent.click(screen.getByText('Segen'));
  expect(tipp).toHaveBeenCalledWith(3);
  expect(screen.getAllByRole('img', { name: 'läuft gerade' })).toHaveLength(1);
});
