import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { WURZEL } from './quelltexte.testutil';

/**
 * **Der Protokoll-Kasten schneidet nichts ab** (Alwin 21.11.2026, Live-Fund nach protokolle-v1.5.0): `.blatt` im Editor
 * nimmt `card-list`, und das setzt `overflow: hidden`. Stand ein To-Do ganz unten, wurde das Aufklapp-Feld „Wer kümmert
 * sich?“ (ebenso „Bis“ und das Termin-Datum) am unteren Rand des Kastens abgeschnitten – die meisten Namen waren nicht
 * erreichbar. Vitest liefert `.scss` leer aus, darum wird die Datei als Text gelesen.
 */
const scss = readFileSync(join(WURZEL, 'protokolle/src/ProtokollSchreiben.module.scss'), 'utf8');

/** Der Rumpf der ersten Regel `.blatt { … }` (ohne verschachtelte Regeln). */
function blattRegel(text: string): string {
  const start = text.indexOf('.blatt {');
  expect(start, '.blatt fehlt').toBeGreaterThanOrEqual(0);
  let tiefe = 0;
  for (let i = text.indexOf('{', start); i < text.length; i++) {
    if (text[i] === '{') tiefe++;
    if (text[i] === '}' && --tiefe === 0) return text.slice(start, i + 1);
  }
  return text.slice(start);
}

describe('Protokoll-Kasten im Editor', () => {
  it('nimmt card-list, hebt dessen overflow: hidden aber wieder auf (danach, damit es gewinnt)', () => {
    const regel = blattRegel(scss);
    const mixin = regel.indexOf('@include m.card-list');
    const sichtbar = regel.search(/\n\s*overflow:\s*visible;/);
    expect(mixin).toBeGreaterThanOrEqual(0);
    expect(sichtbar, 'overflow: visible fehlt in .blatt').toBeGreaterThan(mixin);
  });
});

/**
 * **„Neu ⌄“ auf dem Start wird nicht abgeschnitten** (Alwin 07.12.2026, Test-Instanz `test-07.12b`): Das Menü steht im Kopf
 * der Karte „Nächste Sitzungen“, die ebenfalls `card-list` nimmt – mit einer einzigen Sitzung darunter war nur „Neue
 * Sitzung“ zu sehen. Dieselbe Lehre wie oben, an der zweiten Stelle.
 */
describe('Karte „Nächste Sitzungen“ auf dem Start', () => {
  const startScss = readFileSync(join(WURZEL, 'protokolle/src/Startseite.module.scss'), 'utf8');
  const startTsx = readFileSync(join(WURZEL, 'protokolle/src/Startseite.tsx'), 'utf8');

  it('die Karte mit dem Menü trägt die Klasse mitMenue', () => {
    const zeile = startTsx
      .split('\n')
      .find((z) => z.includes('<section') && z.includes('aria-labelledby="naechste"'));
    expect(zeile, 'Karte „Nächste Sitzungen“ fehlt').toBeDefined();
    expect(zeile).toContain('styles.mitMenue');
  });

  it('mitMenue hebt overflow: hidden auf', () => {
    const start = startScss.indexOf('.mitMenue {');
    expect(start, '.mitMenue fehlt').toBeGreaterThanOrEqual(0);
    expect(startScss.slice(start, startScss.indexOf('}', start))).toMatch(
      /\n\s*overflow:\s*visible;/,
    );
  });
});

/**
 * **Das „⋯“-Menü der letzten Zeile im Reiter „Termine“ wird nicht abgeschnitten** (gefunden beim Festhalten von W18,
 * 07.12.2026): `.karte` nimmt `card-list`, jede Zeile trägt ein `MehrMenue`. In der Demo lag „Nicht eintragen“ 35 px
 * unter der Kante der Karte und war nicht erreichbar. Dritte Stelle derselben Lehre.
 */
describe('Karte im Reiter „Termine“', () => {
  const termineScss = readFileSync(join(WURZEL, 'protokolle/src/Termine.module.scss'), 'utf8');

  it('nimmt card-list, hebt dessen overflow: hidden aber wieder auf (danach, damit es gewinnt)', () => {
    const start = termineScss.indexOf('.karte {');
    expect(start, '.karte fehlt').toBeGreaterThanOrEqual(0);
    const regel = termineScss.slice(start, termineScss.indexOf('\n}', start));
    const mixin = regel.indexOf('@include m.card-list');
    expect(mixin).toBeGreaterThanOrEqual(0);
    expect(
      regel.search(/\n\s*overflow:\s*visible;/),
      'overflow: visible fehlt in .karte',
    ).toBeGreaterThan(mixin);
  });
});
