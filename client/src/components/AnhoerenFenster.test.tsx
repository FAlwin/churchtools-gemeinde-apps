// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { AnhoerenFenster } from './AnhoerenFenster';

afterEach(cleanup);
const AUFNAHMEN = [
  { url: 'https://example.org/a', name: 'Spotify', ort: 'Spotify' },
  { url: 'https://example.org/b', name: 'Klavier', ort: 'example.org' },
];

describe('AnhoerenFenster', () => {
  it('jeder Link öffnet in einem neuen Tab, ohne der Seite dort die App zu verraten', () => {
    render(<AnhoerenFenster titel="Treu" aufnahmen={AUFNAHMEN} onClose={vi.fn()} />);
    expect(screen.getByRole('dialog', { name: 'Anhören: Treu' })).toBeTruthy();
    const links = screen.getAllByRole('link');
    expect(links.map((l) => l.getAttribute('href'))).toEqual(AUFNAHMEN.map((a) => a.url));
    for (const l of links) {
      expect(l.getAttribute('target')).toBe('_blank');
      expect(l.getAttribute('rel')).toBe('noopener noreferrer');
    }
    expect(links[1].textContent).toContain('Bei example.org öffnen');
  });

  it('lädt nichts von dort: kein Player, kein Bild', () => {
    const { container } = render(
      <AnhoerenFenster titel="Treu" aufnahmen={AUFNAHMEN} onClose={vi.fn()} />,
    );
    expect(container.querySelector('iframe, img, audio, video, script, link, [src]')).toBeNull();
  });

  it('Escape schließt', () => {
    const onClose = vi.fn();
    render(<AnhoerenFenster titel="Treu" aufnahmen={AUFNAHMEN} onClose={onClose} />);
    fireEvent.keyDown(document.body, { key: 'Escape' });
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it('weitergeblättert zu einem Lied ohne Aufnahmen: schließt sich selbst', () => {
    const onClose = vi.fn();
    const { rerender } = render(
      <AnhoerenFenster titel="Treu" aufnahmen={AUFNAHMEN} onClose={onClose} />,
    );
    expect(onClose).not.toHaveBeenCalled();
    rerender(<AnhoerenFenster titel="Heilig" aufnahmen={[]} onClose={onClose} />);
    expect(onClose).toHaveBeenCalledTimes(1);
    expect(screen.queryByRole('dialog')).toBeNull();
  });
});
