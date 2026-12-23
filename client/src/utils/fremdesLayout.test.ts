// @vitest-environment jsdom
import { beforeEach, describe, expect, it } from 'vitest';
import { TEAM_VIEW_LAGE_NS, TEAM_VIEW_NS, levelPrefix } from '@shared/keys/index';
import type { StrichLage } from '@shared/types/index';
import { strichAbdruck } from '@ui/lied/strichLage';
import { eigenesLayoutMoeglich } from './fremdesLayout';
import { textSchluessel } from './annotationKeys';

/**
 * Team-Notizen im eigenen Layout (OSN N7d-2, Entscheidung 4) – nur wenn sich alles an den Teil hängen lässt. Die Seiten
 * stehen im Spiegel, wie `loadViewMirror` sie schreibt.
 */
const PRAEFIX = TEAM_VIEW_NS + levelPrefix(7, 'original', false, 45);
const BILD = 'data:image/png;base64,QUJD';
const lage = (bild = BILD): StrichLage =>
  ({ lage: 'L', satz: { stuecke: [] }, abdruck: strichAbdruck(bild) }) as unknown as StrichLage;

function seite(n: number, o: { striche?: boolean; lage?: StrichLage; texte?: object[] }) {
  const key = PRAEFIX + n;
  if (o.striche) localStorage.setItem(key, BILD);
  if (o.lage)
    localStorage.setItem(
      TEAM_VIEW_LAGE_NS + key.slice(TEAM_VIEW_NS.length),
      JSON.stringify(o.lage),
    );
  if (o.texte) localStorage.setItem(textSchluessel(key), JSON.stringify(o.texte));
}
const ANKER = { teil: 0 };

beforeEach(() => localStorage.clear());

describe('eigenesLayoutMoeglich', () => {
  it('alle Striche mit Lage, alle Texte mit Anker: eigenes Layout', () => {
    seite(0, { striche: true, lage: lage(), texte: [{ id: 1, anker: ANKER }] });
    seite(1, { striche: true, lage: lage() });
    expect(eigenesLayoutMoeglich(PRAEFIX, true)).toBe(true);
  });

  it('eine Seite mit Strichen ohne Lage (Altbestand): ihr Layout', () => {
    seite(0, { striche: true, lage: lage() });
    seite(1, { striche: true });
    expect(eigenesLayoutMoeglich(PRAEFIX, true)).toBe(false);
  });

  it('eine Lage, die nicht zum Bild passt, zählt wie keine', () => {
    seite(0, { striche: true, lage: lage('anders') });
    expect(eigenesLayoutMoeglich(PRAEFIX, true)).toBe(false);
  });

  it('ein Text ohne Anker: ihr Layout – er stünde im eigenen an der falschen Stelle', () => {
    seite(0, { striche: true, lage: lage(), texte: [{ id: 1, anker: ANKER }, { id: 2 }] });
    expect(eigenesLayoutMoeglich(PRAEFIX, true)).toBe(false);
  });

  it('nur Texte ohne Anker, keine Striche: ihr Layout', () => {
    seite(0, { texte: [{ id: 1 }] });
    expect(eigenesLayoutMoeglich(PRAEFIX, true)).toBe(false);
  });

  it('anderes Arrangement auf dem Blatt: ihr Layout', () => {
    seite(0, { striche: true, lage: lage() });
    expect(eigenesLayoutMoeglich(PRAEFIX, false)).toBe(false);
  });

  it('Seiten einer anderen Ebene zählen nicht mit', () => {
    seite(0, { striche: true, lage: lage() });
    localStorage.setItem(TEAM_VIEW_NS + levelPrefix(7, 'original', true, 45) + '0', BILD);
    expect(eigenesLayoutMoeglich(PRAEFIX, true)).toBe(true);
  });
});
