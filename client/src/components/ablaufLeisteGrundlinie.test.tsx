// @vitest-environment jsdom
import { describe, it, expect, afterEach } from 'vitest';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { cleanup, render, screen } from '@testing-library/react';
import { AblaufLeiste } from './AblaufLeiste';

/**
 * **Titel, Tonart und Fassung auf einer Grundlinie** (#1231, Alwin 02.12.2026: „1 Treu E · Alwin Test ⌄“ – Tonart und
 * Fassung saßen höher als der Titel). Ursache: `.lied` richtete seine Teile MITTIG aus, und Titel (14/16 px) und Info
 * (12/13 px) haben verschiedene Schriftgrößen – mittig ausgerichtet liegen ihre Grundlinien nicht übereinander.
 *
 * jsdom rechnet kein Layout – der eigentliche Beleg ist die Messung im Browser (PR #1231). Hier zwei Wächter, jeder
 * für sich gegengeprobt: (1) Nummer, Titel und Info stecken in EINER Zeile, der Pfeil nicht; (2) diese Zeile und die
 * Info richten sich an der Grundlinie aus.
 */
afterEach(cleanup);

const scss = readFileSync(join(__dirname, 'BlattKopf.module.scss'), 'utf8');
const regel = (klasse: string) => new RegExp(`\\n\\.${klasse} \\{([^}]*)\\}`).exec(scss)?.[1] ?? '';

describe('Ablauf-Leiste: eine Grundlinie (#1231)', () => {
  it('Nummer, Titel und Info teilen sich eine Zeile – der Pfeil steht daneben', () => {
    render(
      <AblaufLeiste
        lieder={[{ idx: 0, titel: 'Treu' }]}
        mitNummer
        sichtbar={new Set([0])}
        gewaehlt={0}
        info={<span data-testid="info">E · Alwin Test</span>}
        menuOffen={false}
        liedFensterOffen={false}
        onTipp={() => {}}
      />,
    );
    const zeile = screen.getByText('Treu').parentElement!;
    expect(zeile.contains(screen.getByText('1'))).toBe(true);
    expect(zeile.contains(screen.getByTestId('info'))).toBe(true);
    expect(zeile.querySelector('svg')).toBeNull();
    expect(zeile.parentElement!.querySelector(':scope > svg')).not.toBeNull();
  });

  it('die Zeile und die Info richten sich an der Grundlinie aus, nicht mittig', () => {
    expect(regel('liedZeile')).toMatch(/align-items:\s*baseline/);
    expect(regel('info')).toMatch(/align-items:\s*baseline/);
    expect(regel('infoTeil')).toMatch(/align-items:\s*baseline/);
  });
});
