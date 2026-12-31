// @vitest-environment jsdom
/// <reference types="node" />
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react';
import { RueckgaengigLeiste } from './Rueckgaengig';

const scss = (pfad: string) =>
  readFileSync(fileURLToPath(new URL(pfad, import.meta.url).href), 'utf8');
const regel = (text: string, klasse: string) =>
  new RegExp(`^\\.${klasse} \\{([^}]*)\\}`, 'm').exec(text)![1];

describe('Leiste der App oben in der Einteilung (H4)', () => {
  it('nimmt keinen Platz: Höhe 0, und der Abstand des Rahmens ist zurückgenommen', () => {
    const gap = /gap: (\d+)px/.exec(
      regel(scss('../../ui/erweiterung/ErweiterungsSeite.module.scss'), 'seite'),
    )![1];
    const seite = scss('./VeranstaltungSeite.module.scss');
    const anker = regel(seite, 'obenAnker');
    expect(anker).toMatch(/height: 0;/);
    expect(anker).toContain(`margin-bottom: -${gap}px;`);
    expect(regel(seite, 'leisteOben')).toContain('position: absolute;');
  });

  it('ein laufendes „Rückgängig“ übersteht den Wechsel des Bereichs', () => {
    const rueckgaengig = vi.fn(() => new Promise<void>(() => {}));
    const leiste = (oben: boolean) => (
      <RueckgaengigLeiste
        aenderung={{ text: 'Geändert.', rueckgaengig }}
        onRueckgaengig={() => {}}
        onSchliessen={() => {}}
        oben={oben}
      />
    );
    const { rerender } = render(leiste(false));
    fireEvent.click(screen.getByRole('button', { name: 'Rückgängig' }));
    rerender(leiste(true));
    expect(screen.getByText('Wird rückgängig gemacht …')).toBeTruthy();
  });
});
