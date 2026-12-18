// @vitest-environment jsdom
import { describe, it, expect, beforeEach } from 'vitest';
import { act, renderHook } from '@testing-library/react';
import { blattIstDunkel, useBlatt } from './useBlatt';
import { getBlatt, setBlatt } from '../utils/devicePrefs';

describe('Liedblatt hell/dunkel (OS3)', () => {
  beforeEach(() => {
    localStorage.clear();
    delete document.documentElement.dataset.theme;
  });

  it('Vorgabe ist hell – auch bei Unsinn im Speicher', () => {
    expect(getBlatt()).toBe('hell');
    localStorage.setItem('worship:blatt', 'lila');
    expect(getBlatt()).toBe('hell');
  });

  it('„Wie die App“ ist nur dunkel, wenn die App dunkel ist', () => {
    expect(blattIstDunkel('hell', true)).toBe(false);
    expect(blattIstDunkel('dunkel', false)).toBe(true);
    expect(blattIstDunkel('app', false)).toBe(false);
    expect(blattIstDunkel('app', true)).toBe(true);
  });

  it('zieht mit, wenn die App umschaltet und wenn die Einstellung sich ändert', async () => {
    const { result } = renderHook(() => useBlatt());
    expect(result.current.dunkel).toBe(false);
    act(() => setBlatt('app'));
    expect(result.current.blatt).toBe('app');
    expect(result.current.dunkel).toBe(false);
    document.documentElement.dataset.theme = 'dark';
    // Der MutationObserver meldet sich als Mikroaufgabe.
    await act(async () => {
      await Promise.resolve();
    });
    expect(result.current.dunkel).toBe(true);
    act(() => setBlatt('hell'));
    expect(result.current.dunkel).toBe(false);
    expect(localStorage.getItem('worship:blatt')).toBe('hell');
  });
});
