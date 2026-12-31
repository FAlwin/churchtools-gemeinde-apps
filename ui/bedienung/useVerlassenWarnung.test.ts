// @vitest-environment jsdom
import { describe, expect, it } from 'vitest';
import { renderHook } from '@testing-library/react';
import { useVerlassenWarnung } from './useVerlassenWarnung';

function gefragt(): boolean {
  const e = new Event('beforeunload', { cancelable: true });
  window.dispatchEvent(e);
  return e.defaultPrevented;
}

describe('useVerlassenWarnung', () => {
  it('fragt nur, solange aktiv, und hört beim Verschwinden auf', () => {
    const { rerender, unmount } = renderHook(({ a }) => useVerlassenWarnung(a), {
      initialProps: { a: false },
    });
    expect(gefragt()).toBe(false);
    rerender({ a: true });
    expect(gefragt()).toBe(true);
    rerender({ a: false });
    expect(gefragt()).toBe(false);
    rerender({ a: true });
    unmount();
    expect(gefragt()).toBe(false);
  });
});
