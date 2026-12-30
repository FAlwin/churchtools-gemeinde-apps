import { test, expect, type Page } from '@playwright/test';
import { oeffneWerkzeug } from './werkzeug';
import { TOUR_CHART, TOUR_TEIL_FUER_TEIL } from '../client/src/utils/onboarding';

/**
 * **Signal „Puls“ ohne Leisten:** Der Punkt schlägt sonst im Tempo-Knopf der Kopfzeile – sind die Leisten ausgeblendet,
 * steht er klein am linken Blattrand. Als E2E, weil es um die Lage geht: im weißen Rand, nie auf dem Text.
 */
const punkt = (page: Page) => page.locator('[data-puls-am-rand]');

async function starten(page: Page, scrollen: boolean, puls = true) {
  await page.addInitScript(
    ({ touren, scrollen, lauf }) => {
      for (const t of touren) localStorage.setItem(`worship:onboard-${t}`, '1');
      localStorage.setItem('worship:liedansicht', scrollen ? 'scrollen' : 'blaettern');
      localStorage.setItem('worship:klick-lauf', lauf);
    },
    {
      touren: [TOUR_CHART, TOUR_TEIL_FUER_TEIL],
      scrollen,
      lauf: JSON.stringify({ alle: { takte: 0, puls, rand: !puls, zahl: false } }),
    },
  );
  await page.goto('/?demo=chart&lied=lang');
  await expect(page.locator('canvas').first()).toBeVisible({ timeout: 30_000 });
  await oeffneWerkzeug(page, 'Tempo');
  await page.locator('[class*="tempoMenu"] [class*="start"]').click(); // schließt das Fenster
}

const leisten = (page: Page) => page.getByRole('navigation', { name: 'Lieder im Ablauf' });
const tipp = async (page: Page) => {
  const { width, height } = page.viewportSize()!;
  await page.mouse.click(width / 2, height / 2);
};

for (const [name, width, height, scrollen] of [
  ['iPad quer, Blättern', 1180, 820, false],
  ['iPad hochkant, Scrollen', 820, 1180, true],
  ['Handy, Blättern', 390, 844, false],
  ['Handy, Scrollen', 390, 844, true],
  ['Handy quer, Scrollen', 844, 390, true],
] as const)
  test(`${name}: Der Puls steht ohne Leisten am Rand, neben dem Text`, async ({ page }) => {
    await page.setViewportSize({ width, height });
    await starten(page, scrollen);
    await expect(leisten(page)).toBeVisible();
    await expect(punkt(page)).toHaveCount(0); // mit Leisten schlägt er im Tempo-Knopf

    await tipp(page);
    await expect(leisten(page)).toHaveCount(0);
    await expect(punkt(page)).toBeVisible();
    await expect(punkt(page).locator('[data-leuchtet]')).toHaveCount(1, { timeout: 3000 });

    // Ganz im freien Rand: Der Titelkasten beginnt 9, der Text 12 von 210 mm neben der Blattkante.
    const p = (await punkt(page).boundingBox())!;
    const blatt = (await page.locator('canvas').first().boundingBox())!;
    const ueberDemBlatt = p.y + p.height <= blatt.y;
    expect(ueberDemBlatt || p.x + p.width <= blatt.x + (blatt.width * 9) / 210).toBe(true);
    expect(p.x).toBeGreaterThanOrEqual(4); // neben dem blauen Strich des aktuellen Teils
    expect(await punkt(page).evaluate((el) => getComputedStyle(el).pointerEvents)).toBe('none');

    await tipp(page);
    await expect(leisten(page)).toBeVisible();
    await expect(punkt(page)).toHaveCount(0);
  });

test('Ohne Signal „Puls“ steht auch kein Punkt am Rand', async ({ page }) => {
  await starten(page, false, false);
  await tipp(page);
  await expect(leisten(page)).toHaveCount(0);
  await expect(page.locator('[data-blitz]')).toHaveCount(1, { timeout: 3000 });
  await expect(punkt(page)).toHaveCount(0);
});

test('Steht der Klick, steht auch kein Punkt am Rand', async ({ page }) => {
  await starten(page, false);
  await oeffneWerkzeug(page, 'Tempo');
  await page.getByRole('button', { name: 'Stoppen' }).click();
  await tipp(page); // schließt das Fenster
  await expect(page.locator('[class*="tempoMenu"]')).toHaveCount(0);
  await tipp(page);
  await expect(leisten(page)).toHaveCount(0);
  await expect(punkt(page)).toHaveCount(0);
});
