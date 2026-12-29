// @vitest-environment jsdom
import { describe, it, expect, vi } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { DEFAULT_SITE_CONFIG } from '@shared/types/index';
import { knopfFolge } from '@ui/fenster/fenster.testutil';

/** Nur die Speicher-Mutation als Attrappe – geprüft wird das Fenster selbst (E6-O F3, #726). */
const mutate = vi.fn();
vi.mock('../hooks/useSiteConfig', () => ({
  useUpdateSiteConfig: () => ({ mutate, isPending: false }),
}));

const { LinksManager } = await import('./LinksManager');

describe('LinksManager im ChurchTools-Aufbau', () => {
  it('eigenes Fenster „Links verwalten“, unten Abbrechen und Speichern', () => {
    render(<LinksManager site={DEFAULT_SITE_CONFIG} onClose={vi.fn()} />);
    expect(screen.getByRole('dialog', { name: 'Links verwalten' })).toBeTruthy();
    expect(knopfFolge()[0]).toBe('Fenster schließen');
    expect(knopfFolge().slice(-2)).toEqual(['Abbrechen', 'Speichern']);
    cleanup();
  });

  it('speichert nur Web-Adressen', () => {
    const mit = (url: string) => ({
      ...DEFAULT_SITE_CONFIG,
      links: [{ id: 'a', label: 'Seite', url, showOnLogin: false }],
    });
    for (const [url, geht] of [
      ['https://example.org', true],
      ['javascript:alert(1)', false],
      ['https://a b', false],
    ] as const) {
      mutate.mockClear();
      render(<LinksManager site={mit(url)} onClose={vi.fn()} />);
      fireEvent.click(screen.getByRole('button', { name: 'Speichern' }));
      expect(mutate.mock.calls.length, url).toBe(geht ? 1 : 0);
      cleanup();
    }
  });
});
