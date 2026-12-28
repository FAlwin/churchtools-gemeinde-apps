import { test, expect, type Locator, type Page } from '@playwright/test';
import { cursorInZeile } from './werkzeug';

/**
 * **Werkzeugleiste der Text-Karte: Rückgängig und Wiederholen bleiben ganz zu sehen** (28.12.2026, Alwin). Die
 * Leiste brach nur bis 479px Fensterbreite um, braucht in einer Zeile aber 529px – maßgeblich ist die Breite der
 * Text-Karte: ab 480px (Text allein) und ab 768px bis gut 970px (Text neben der Vorschau) ragten die Pfeile hinaus.
 * Messbar nur im echten Browser.
 */
const BREITEN = [
  [390, 844],
  [500, 900],
  [768, 1024],
  [820, 1180],
  [834, 1112],
  [970, 1390], // Alwins iPad hochkant
  [1180, 820],
] as const;

/** Liegt ganz in der Text-Karte und im Fenster, und in der Mitte liegt nichts darüber. */
async function ganzZuSehen(page: Page, knopf: Locator) {
  const karte = (await page.getByRole('region', { name: 'Text' }).boundingBox())!;
  const k = (await knopf.boundingBox())!;
  expect(k.x).toBeGreaterThanOrEqual(karte.x);
  expect(k.x + k.width).toBeLessThanOrEqual(karte.x + karte.width);
  expect(k.x + k.width).toBeLessThanOrEqual(page.viewportSize()!.width);
  expect(
    await knopf.evaluate((el) => {
      const r = el.getBoundingClientRect();
      return el.contains(document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2));
    }),
  ).toBe(true);
}

for (const [width, height] of BREITEN) {
  test.describe(`${width}px`, () => {
    test.use({ viewport: { width, height } });

    test('beide Pfeile ganz sichtbar und antippbar, „Einfügen“ nicht abgeschnitten', async ({
      page,
    }) => {
      await page.goto('/?demo=editor');
      await cursorInZeile(page, 'jedem neuen Tag', 3);
      await page.keyboard.type('X');
      const zurueck = page.getByRole('button', { name: 'Rückgängig' });
      const vor = page.getByRole('button', { name: 'Wiederholen' });

      await ganzZuSehen(page, zurueck);
      await zurueck.click();
      await ganzZuSehen(page, vor);
      await vor.click();
      await expect(page.locator('.cm-line', { hasText: 'Du Xbist' })).toBeVisible();

      for (const name of ['Nur Text', 'Akkorde & Text', 'ChordPro-Text']) {
        await page.getByRole('button', { name, exact: true }).click();
        await ganzZuSehen(page, zurueck);
        await ganzZuSehen(page, vor);
      }

      await page.getByRole('button', { name: 'Einfügen', exact: true }).click();
      // Erster und zweiter Eintrag der linken/rechten Spalte: seitlich nicht abgeschnitten, nichts darüber.
      for (const name of ['Vers', 'Refrain']) {
        const eintrag = page.getByRole('button', { name, exact: true });
        const b = (await eintrag.boundingBox())!;
        expect(b.x).toBeGreaterThanOrEqual(0);
        expect(b.x + b.width).toBeLessThanOrEqual(width);
        expect(
          await eintrag.evaluate((el) => {
            const r = el.getBoundingClientRect();
            return el.contains(document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2));
          }),
        ).toBe(true);
      }
    });
  });
}
