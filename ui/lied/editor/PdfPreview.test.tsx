// @vitest-environment jsdom
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { render, act } from '@testing-library/react';
import type { MitB } from '../schreibweise';

/**
 * Die PDF-Vorschau des Editors holt ihr Logo über den Liedzugriff der App (LW1b-1, 06.11.2026) – vorher direkt aus der
 * Musik-App (`useAppLogo`). Geprüft wird, dass das Logo des Zugriffs beim Blatt ankommt; sonst stünde der Text in der
 * Vorschau wieder höher als auf dem fertigen Blatt (19.10.2026).
 */
type Optionen = {
  logo?: unknown;
  eigenerAblauf?: string;
  semitones?: number;
  displayKey?: string;
  originalImKopf?: string;
  mitB?: MitB;
};
const pdf = vi.hoisted(() => ({ optionen: [] as Optionen[] }));
vi.mock('../chordPdf', () => ({
  generateChordPdf: (_lied: unknown, optionen: Optionen) => {
    pdf.optionen.push(optionen);
    // Danach bricht die Vorschau ab („ungültiger Zwischenstand") – pdf.js braucht dieser Test nicht.
    throw new Error('nur mitschreiben');
  },
}));
vi.mock('pdfjs-dist', () => ({}));
vi.mock('../../teilen/pdfSetup', () => ({}));

const { transposeChord } = await import('@shared/lieder/transpose');
const { LiedZugriffKontext } = await import('../liedZugriff');
const { PdfPreview } = await import('./PdfPreview');

const LOGO = { erkennung: 'Logo der Gemeinde' } as unknown as HTMLImageElement;

beforeEach(() => {
  vi.useFakeTimers();
  pdf.optionen.length = 0;
  globalThis.ResizeObserver = class {
    observe() {}
    disconnect() {}
  } as unknown as typeof ResizeObserver;
});
afterEach(() => {
  vi.useRealTimers();
});

describe('PdfPreview – Logo aus dem Liedzugriff', () => {
  it('gibt das Logo des Zugriffs an das Blatt weiter', () => {
    const zugriff = { useBlattLogo: () => LOGO } as unknown as import('../liedZugriff').LiedZugriff;
    render(
      <LiedZugriffKontext.Provider value={zugriff}>
        <PdfPreview title="Treu" text={'{title: Treu}\n[D]Zeile'} semitones={0} />
      </LiedZugriffKontext.Provider>,
    );
    // Die Vorschau wartet 350 ms, bis das Tippen ruht.
    act(() => {
      vi.advanceTimersByTime(400);
    });
    expect(pdf.optionen).toHaveLength(1);
    expect(pdf.optionen[0].logo).toBe(LOGO);
  });

  it('ohne Logo (lädt noch, fehlt, ausgeblendet) entsteht das Blatt ohne', () => {
    const zugriff = { useBlattLogo: () => null } as unknown as import('../liedZugriff').LiedZugriff;
    render(
      <LiedZugriffKontext.Provider value={zugriff}>
        <PdfPreview title="Treu" text={'{title: Treu}\n[D]Zeile'} semitones={0} />
      </LiedZugriffKontext.Provider>,
    );
    act(() => {
      vi.advanceTimersByTime(400);
    });
    expect(pdf.optionen[0].logo).toBeNull();
  });

  it('#1216: zeigt den eigenen Ablauf IMMER – man baut ihn im Editor gerade, egal wie der persönliche Schalter steht', () => {
    const zugriff = { useBlattLogo: () => null } as unknown as import('../liedZugriff').LiedZugriff;
    render(
      <LiedZugriffKontext.Provider value={zugriff}>
        <PdfPreview
          title="Treu"
          text={'{flow: B, A}\n{comment: A}\na\n{comment: B}\nb'}
          semitones={0}
        />
      </LiedZugriffKontext.Provider>,
    );
    act(() => {
      vi.advanceTimersByTime(400);
    });
    expect(pdf.optionen[0].eigenerAblauf).toBe('gesungen');
  });
});

describe('PdfPreview – Tonart im Kopf beim Transponieren', () => {
  function optionenFuer(text: string, semitones: number): Optionen {
    const zugriff = { useBlattLogo: () => null } as unknown as import('../liedZugriff').LiedZugriff;
    render(
      <LiedZugriffKontext.Provider value={zugriff}>
        <PdfPreview title="Treu" text={text} semitones={semitones} />
      </LiedZugriffKontext.Provider>,
    );
    act(() => {
      vi.advanceTimersByTime(400);
    });
    return pdf.optionen[0];
  }

  it.each([
    ['Dur', 'G', 2, 'A'],
    ['Moll', 'Am', 2, 'Bm'],
    ['aus Bb wird B', 'Bb', 1, 'B'],
    ['abwärts', 'G', -2, 'F'],
    ['Halbton mit b', 'G', 1, 'Ab'],
    ['b-Tonart bleibt mit b', 'F', 1, 'Gb'],
  ])('%s: {key: %s} um %i → %s', (_name, key, semitones, ziel) => {
    const o = optionenFuer(`{key: ${key}}\n[${key}]Zeile`, semitones);
    expect(o.displayKey).toBe(ziel);
    expect(o.originalImKopf).toBe(key);
    // Dieselbe Schreibweise wie der Akkord darunter.
    expect(o.displayKey).toBe(transposeChord(key, semitones, !!o.mitB?.griff?.includes(0)));
  });

  it.each([
    ['±0 bleibt „Bb“ und wird nicht zu „A#“', '{key: Bb}\n[Bb]Zeile', 0],
    ['ohne {key}', '[G]Zeile', 2],
    ['unlesbarer {key}', '{key: ?}\n[G]Zeile', 2],
  ])('%s: Kopf wie heute', (_name, text, semitones) => {
    const o = optionenFuer(text, semitones);
    expect(o).not.toHaveProperty('displayKey');
    expect(o).not.toHaveProperty('originalImKopf');
  });
});
