// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest';
import { act, fireEvent, render, screen } from '@testing-library/react';
import { AnmerkungenAmOriginal } from './AnmerkungenAmOriginal';

/**
 * Der Hinweis nach „Ablauf ändern“ am Original bleibt stehen, bis er beantwortet ist (Alwin, 21.12.2026: vorher lief
 * er als `showToast` nach sechs Sekunden ab).
 */
afterEach(() => vi.useRealTimers());

function zeige() {
  const onUebernehmen = vi.fn();
  const onSchliessen = vi.fn();
  render(
    <AnmerkungenAmOriginal
      meldung="Version „Kurz“ mit eigenem Ablauf angelegt."
      onUebernehmen={onUebernehmen}
      onSchliessen={onSchliessen}
    />,
  );
  return { onUebernehmen, onSchliessen };
}

describe('AnmerkungenAmOriginal', () => {
  it('nennt die Meldung und sagt, wo die Anmerkungen liegen', () => {
    zeige();
    expect(
      screen.getByText(
        'Version „Kurz“ mit eigenem Ablauf angelegt. Deine Anmerkungen liegen am Original.',
      ),
    ).toBeTruthy();
  });

  it('verschwindet nicht von selbst – auch nach einer Minute steht er noch', () => {
    vi.useFakeTimers();
    zeige();
    act(() => {
      vi.advanceTimersByTime(60_000);
    });
    expect(screen.getByRole('button', { name: 'Übernehmen …' })).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Schließen' })).toBeTruthy();
  });

  it('„Übernehmen …“ und „Schließen“ melden sich je einzeln', () => {
    const { onUebernehmen, onSchliessen } = zeige();
    fireEvent.click(screen.getByRole('button', { name: 'Schließen' }));
    expect(onSchliessen).toHaveBeenCalledTimes(1);
    expect(onUebernehmen).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole('button', { name: 'Übernehmen …' }));
    expect(onUebernehmen).toHaveBeenCalledTimes(1);
  });
});
