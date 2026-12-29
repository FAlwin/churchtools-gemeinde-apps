// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { OriginalNotenblatt } from './OriginalNotenblatt';

/**
 * Vor dem Speichern eines GEÄNDERTEN Notenblatts macht das Liedblatt die Notizen fest (OSN) – vorher, nicht danach.
 */
const reihenfolge: string[] = [];
const speichern = vi.fn(() => {
  reihenfolge.push('speichern');
  return Promise.resolve(true);
});

vi.mock('@ui/lied/useNotenblatt', () => ({
  useNotenblatt: () => ({
    text: () => Promise.resolve('[C]alt'),
    speichern,
    laeuft: false,
    fehler: null,
  }),
}));
vi.mock('@ui/lied/useLiedinfoQuelle', () => ({ useLiedinfoQuelle: () => undefined }));
vi.mock('@ui/lied/editor/ChordEditor', () => ({
  ChordEditor: ({ onSave }: { onSave: (t: string) => void }) => (
    <>
      <button onClick={() => onSave('[C]alt')}>gleich</button>
      <button onClick={() => onSave('[C]neu')}>anders</button>
    </>
  ),
}));

beforeEach(() => {
  reihenfolge.length = 0;
});
afterEach(() => {
  cleanup();
  vi.clearAllMocks();
});

async function zeige() {
  render(
    <OriginalNotenblatt
      songId={1}
      arrangementId={2}
      titel="Lied"
      vorSpeichern={() => reihenfolge.push('festmachen')}
      onClose={vi.fn()}
    />,
  );
  await screen.findByText('anders');
}

describe('OriginalNotenblatt – erst festmachen, dann speichern', () => {
  it('geänderter Text', async () => {
    await zeige();
    fireEvent.click(screen.getByText('anders'));
    expect(reihenfolge).toEqual(['festmachen', 'speichern']);
  });

  it('unveränderter Text: nichts festmachen', async () => {
    await zeige();
    fireEvent.click(screen.getByText('gleich'));
    expect(reihenfolge).toEqual(['speichern']);
  });
});
