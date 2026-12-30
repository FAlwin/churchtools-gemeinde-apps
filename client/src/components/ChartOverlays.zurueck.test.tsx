// @vitest-environment jsdom
import { describe, it, expect, afterEach, vi } from 'vitest';
import { render, screen, cleanup, fireEvent } from '@testing-library/react';
import type { SetlistSong } from '@shared/types/index';
import { DEFAULT_SETTINGS } from '../utils/chartSettings';
import { ChartOverlays, type ChartOverlay } from './ChartOverlays';

/**
 * „‹“ in den Fenstern, die aus dem Lied-Menü aufgehen (Alwin, 02.11.2026: „Wechselt ein Screen im Fenster, soll es einen
 * Zurück-Pfeil geben“). Tonart und Kapo öffnen aus dem Lied-Menü – ihr Pfeil führt dorthin. Seit OS5 (18.12.2026)
 * öffnen die Abschnitte aus „Tonart wählen“ (dort steht „Einzelne Abschnitte“), ihr Pfeil führt also zur Tonart. Das X
 * schließt ganz. Unten steht kein „Schließen“/„Fertig“ mehr: Es täte dasselbe wie das X.
 */
const SONG = {
  id: 7,
  title: 'Treu',
  targetKey: 'G',
  originalKey: 'G',
  versions: [],
} as unknown as SetlistSong;

function zeige(overlay: ChartOverlay, sections: unknown[] = []) {
  const onOverlay = vi.fn();
  render(
    <ChartOverlays
      overlay={overlay}
      onOverlay={onOverlay}
      song={SONG}
      set={DEFAULT_SETTINGS}
      curKey="G"
      shapeKey="G"
      sections={sections as never}
      arrangements={[]}
      ablaufArrangementId={70}
      versions={[]}
      currentVersion={{ key: 'original', name: 'Original' } as never}
      isOriginal
      hasVersions={false}
      canEditSong={false}
      onSetting={vi.fn()}
      onSelectVersion={vi.fn()}
      onSharePdf={vi.fn()}
      onEditCurrent={vi.fn()}
      onOpenFiles={vi.fn()}
      onOpenAblauf={vi.fn()}
      onEditSong={vi.fn()}
      onEditNotenblatt={vi.fn()}
      onNewVersion={vi.fn()}
      onDeleteVersion={vi.fn()}
      onRenameVersion={vi.fn()}
      onStilAendern={vi.fn()}
    />,
  );
  return onOverlay;
}

afterEach(cleanup);

describe.each([
  ['key', 'Tonart wählen', 'menu'],
  ['capo', 'Kapo', 'menu'],
  ['sec', 'Abschnitte transponieren', 'key'],
] as const)('Fenster „%s“', (overlay, titel, zurueck) => {
  it(`„${titel}“: ‹ zurück nach „${zurueck}“, X schließt ganz, unten kein zweites Schließen`, () => {
    const onOverlay = zeige(overlay);
    expect(screen.getByRole('dialog', { name: titel })).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Zurück' }));
    expect(onOverlay).toHaveBeenLastCalledWith(zurueck);
    fireEvent.click(screen.getByRole('button', { name: 'Fenster schließen' }));
    expect(onOverlay).toHaveBeenLastCalledWith(null);
    for (const name of ['Schließen', 'Fertig', 'Abbrechen']) {
      expect(screen.queryByRole('button', { name })).toBeNull();
    }
  });
});

/** OS5: „Tonart wählen“ bleibt, wie es war – darunter neu „Einzelne Abschnitte“, nur wenn es Teile mit Akkorden gibt. */
describe('Tonart wählen › Einzelne Abschnitte (OS5)', () => {
  const TEILE = [{ type: 'verse', label: 'Vers 1', lines: [], index: 0 }];

  it('mit Teilen: „Abschnitte transponieren“ öffnet die Abschnitte', () => {
    const onOverlay = zeige('key', TEILE);
    fireEvent.click(screen.getByRole('button', { name: /Abschnitte transponieren/ }));
    expect(onOverlay).toHaveBeenLastCalledWith('sec');
  });

  it('bietet die gängigen Namen an: Eb, Ab, Bb statt D#, G#, A#', () => {
    zeige('key');
    for (const k of ['Eb', 'Ab', 'Bb', 'Bbm', 'F#'])
      expect(screen.getByRole('button', { name: k })).toBeTruthy();
    for (const k of ['D#', 'G#', 'A#', 'A#m'])
      expect(screen.queryByRole('button', { name: k })).toBeNull();
  });

  it('ohne Teile keine Zeile – kein Bedienelement ohne Zweck', () => {
    zeige('key');
    expect(screen.queryByText('Einzelne Abschnitte')).toBeNull();
  });
});

/** OS5: Der Bund wirkt sofort – das Kapo-Fenster bleibt offen, damit man mehrmals − oder + tippen kann. */
describe('Kapo-Seite: −/+ lässt das Fenster offen (OS5)', () => {
  it('„Kapo mehr“ schließt nichts', () => {
    const onOverlay = zeige('capo');
    fireEvent.click(screen.getByRole('button', { name: 'Kapo mehr' }));
    expect(onOverlay).not.toHaveBeenCalled();
  });
});
