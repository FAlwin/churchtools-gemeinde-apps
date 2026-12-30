// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { ConfirmDialog } from './ConfirmDialog';
import { FensterKnopf } from './FensterKnopf';
import { Sheet } from './Sheet';

/**
 * Wer im Fenster Text markiert und außerhalb loslässt, behält das Fenster (30.12.2026). Der Browser schickt den `click`
 * dann an den Hintergrund – genau das stellen die Ereignisfolgen hier nach.
 */
afterEach(cleanup);

const FENSTER = [
  {
    name: 'Sheet mit Knöpfen',
    zeichne: (zu: () => void) => (
      <Sheet title="T" onClose={zu} knoepfe={<FensterKnopf>Speichern</FensterKnopf>}>
        <p>Text im Fenster</p>
      </Sheet>
    ),
  },
  {
    name: 'Sheet im alten Aufbau',
    zeichne: (zu: () => void) => (
      <Sheet title="T" onClose={zu}>
        <p>Text im Fenster</p>
      </Sheet>
    ),
  },
  {
    name: 'ConfirmDialog',
    zeichne: (zu: () => void) => (
      <ConfirmDialog
        title="T"
        message="Text im Fenster"
        confirmLabel="Ja"
        onConfirm={vi.fn()}
        onCancel={zu}
      />
    ),
  },
];

/** Der Hintergrund ist das äußerste Element des Fensters – direkt im Portal-Kasten an `body`. */
const hintergrund = () => {
  let el = screen.getByText('Text im Fenster');
  while (el.parentElement!.parentElement !== document.body) el = el.parentElement!;
  return el;
};

/** Drücken auf `von`, loslassen auf `bis`, dann der `click` am Ziel, das der Browser dafür wählt. */
const maus = (von: Element, bis: Element, klickAn: Element) => {
  fireEvent.pointerDown(von);
  fireEvent.pointerUp(bis);
  fireEvent.click(klickAn);
};

describe.each(FENSTER)('Klick daneben: $name', ({ zeichne }) => {
  it('schließt, wenn Druck und Loslassen auf dem Hintergrund liegen', () => {
    const zu = vi.fn();
    render(zeichne(zu));
    maus(hintergrund(), hintergrund(), hintergrund());
    expect(zu).toHaveBeenCalledTimes(1);
  });

  it('bleibt offen, wenn innen gedrückt und außen losgelassen wird (Text markiert)', () => {
    const zu = vi.fn();
    render(zeichne(zu));
    maus(screen.getByText('Text im Fenster'), hintergrund(), hintergrund());
    expect(zu).not.toHaveBeenCalled();
  });

  it('bleibt offen, wenn außen gedrückt und innen losgelassen wird', () => {
    const zu = vi.fn();
    render(zeichne(zu));
    maus(hintergrund(), screen.getByText('Text im Fenster'), hintergrund());
    expect(zu).not.toHaveBeenCalled();
  });

  it('schließt beim nächsten Klick daneben wieder', () => {
    const zu = vi.fn();
    render(zeichne(zu));
    maus(screen.getByText('Text im Fenster'), hintergrund(), hintergrund());
    maus(hintergrund(), hintergrund(), hintergrund());
    expect(zu).toHaveBeenCalledTimes(1);
  });
});

describe('Klick daneben, während etwas läuft', () => {
  it.each([
    [
      'Sheet',
      (zu: () => void) => (
        <Sheet title="T" onClose={zu} beschaeftigt knoepfe={<FensterKnopf>Speichern</FensterKnopf>}>
          <p>Text im Fenster</p>
        </Sheet>
      ),
    ],
    [
      'ConfirmDialog',
      (zu: () => void) => (
        <ConfirmDialog
          title="T"
          message="Text im Fenster"
          confirmLabel="Ja"
          beschaeftigt
          onConfirm={vi.fn()}
          onCancel={zu}
        />
      ),
    ],
  ])('%s schließt nie', (_name, zeichne) => {
    const zu = vi.fn();
    render(zeichne(zu));
    maus(hintergrund(), hintergrund(), hintergrund());
    expect(zu).not.toHaveBeenCalled();
  });
});
