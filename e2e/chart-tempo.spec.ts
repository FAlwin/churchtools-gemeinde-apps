import { test, expect, type Page } from '@playwright/test';
import { oeffneWerkzeug } from './werkzeug';
import { TOUR_CHART } from '../client/src/utils/onboarding';

const oeffneDemo = async (page: Page, lauf?: Record<string, unknown>) => {
  // Die geführte Einführung würde die Klicks abfangen – vorab als gesehen markieren.
  await page.addInitScript(
    ([tour, stand]) => {
      localStorage.setItem(`worship:onboard-${tour}`, '1');
      if (stand) localStorage.setItem('worship:klick-lauf', stand);
    },
    [TOUR_CHART, lauf ? JSON.stringify({ alle: lauf }) : ''],
  );
  await page.goto('/?demo=chart');
  await expect(page.locator('canvas').first()).toBeVisible({ timeout: 30_000 });
};

/**
 * Klick-Fenster (#145, Entwurf 4): **Was man gerade antippt, darf nicht unter dem Finger wegspringen.** Gemessene
 * Geometrie, darum im Browser. „Zurücksetzen“ und „in ChurchTools speichern“ kommen nur bei Bedarf – ganz unten, darüber
 * bleibt alles stehen.
 */
test('Klick-Fenster: Beim Verstellen des Tempos bleibt alles an seiner Stelle', async ({
  page,
}) => {
  await oeffneDemo(page);
  await oeffneWerkzeug(page, 'Tempo');
  const menu = page.locator('[class*="tempoMenu"]');
  const lage = async () => {
    const teile = [
      menu.getByRole('button', { name: 'Tempo erhöhen' }),
      menu.getByRole('button', { name: /^Tippen/ }),
      menu.getByRole('button', { name: 'Takt & Klang' }),
    ];
    const m = (await menu.boundingBox())!;
    const b = await Promise.all(teile.map((t) => t.boundingBox()));
    return [m.x, m.y, m.width, ...b.flatMap((r) => [r!.x, r!.y, r!.height])].map(Math.round);
  };
  // Die Vorführung hat kein Recht zum Speichern – dort steht statt des Knopfs der Grund, daneben „Zurücksetzen“.
  const zurueck = menu.getByRole('button', { name: 'Zurücksetzen' });

  const start = await lage();
  await expect(zurueck).toHaveCount(0);

  await menu.getByRole('button', { name: 'Tempo erhöhen' }).click();
  await expect(zurueck).toBeVisible();
  expect(await lage()).toEqual(start);

  const tippen = menu.getByRole('button', { name: /^Tippen/ });
  for (let i = 0; i < 4; i++) {
    await tippen.click();
    await page.waitForTimeout(250);
  }
  expect(await lage()).toEqual(start);

  await menu.getByRole('textbox').fill('300');
  await page.waitForTimeout(150);
  expect(await lage()).toEqual(start);

  await zurueck.click();
  await expect(zurueck).toHaveCount(0);
  expect(await lage()).toEqual(start);
});

/**
 * „Beim Weiterblättern starten“. Die Zahl steht als großes Schild auf dem Blatt; danach ist alles still. Ein Tastendruck
 * wie vom Fußpedal, kein Antippen – der Takt darf nicht darauf warten, dass der Browser Ton erlaubt.
 */
test('Weiterblättern: Das nächste Lied zählt von selbst ein und hört dann auf', async ({
  page,
}) => {
  await oeffneDemo(page, { auto: true, ton: true });
  const zahl = page.locator('[data-zaehlbild] > div').first();
  await page.waitForTimeout(800);
  await expect(zahl).toHaveCount(0); // beim Öffnen läuft nichts

  await page.keyboard.press('ArrowRight');
  await expect(zahl).toHaveText('1');
  await expect(zahl).toHaveText('4', { timeout: 4000 });
  await expect(zahl).toHaveCount(0);

  await page.keyboard.press('ArrowLeft'); // zurück: nichts
  await page.waitForTimeout(800);
  await expect(zahl).toHaveCount(0);
});

test('iPad quer: Auch das letzte Lied rechts zählt ein – beim zweiten „Weiter“, danach nichts', async ({
  page,
}) => {
  await page.setViewportSize({ width: 1180, height: 820 });
  await oeffneDemo(page, { auto: true, ton: true });
  const zahl = page.locator('[data-zaehlbild] > div').first();
  const gewaehlt = page
    .getByRole('navigation', { name: 'Lieder im Ablauf' })
    .locator('[aria-current="true"]');
  await page.waitForTimeout(800);

  // Das letzte Paar erscheint: gewählt ist und eingezählt wird das linke Lied.
  await page.keyboard.press('ArrowRight');
  await expect(gewaehlt).toContainText('2');
  await expect(zahl).toHaveText('4', { timeout: 4000 });
  await expect(zahl).toHaveCount(0);

  await page.keyboard.press('ArrowRight');
  await expect(gewaehlt).toContainText('Treu');
  await expect(zahl).toHaveText('4', { timeout: 4000 });
  await expect(zahl).toHaveCount(0);

  await page.keyboard.press('ArrowRight');
  await page.waitForTimeout(800);
  await expect(zahl).toHaveCount(0);
  await expect(gewaehlt).toContainText('Treu');
});

test('Klick-Fenster: die Kopfzeile zeigt das EINGESTELLTE Tempo', async ({ page }) => {
  // Der Klick läuft mit dem eingestellten Wert. Zeigte die Kopfzeile weiter das gespeicherte,
  // stünde dort eine Zahl, während eine andere tickt.
  await oeffneDemo(page);

  const kopfInfo = page
    .getByRole('navigation', { name: 'Lieder im Ablauf' })
    .locator('[aria-current="true"]')
    .locator('[class*="info"]')
    .first();
  const vorher = (await kopfInfo.innerText()).trim();

  await oeffneWerkzeug(page, 'Tempo');
  await page.locator('[class*="tempoMenu"]').getByRole('textbox').fill('137');
  await page.waitForTimeout(200);

  await expect(kopfInfo).toContainText('137');
  expect((await kopfInfo.innerText()).trim()).not.toBe(vorher);
});

/** Waagerechte Mitte des Zeigers und seines Knopfs – gemessen, weil nur das Auge sonst den Versatz sieht. */
for (const groesse of [
  { name: 'iPad quer', width: 1180, height: 820, voll: false },
  { name: 'iPad hochkant', width: 820, height: 1180, voll: false },
  { name: 'Handy hochkant', width: 390, height: 844, voll: true },
  { name: 'Handy quer', width: 844, height: 390, voll: true },
]) {
  test(`Tempo-Fenster (${groesse.name}): Zeiger auf dem Knopf, unterste Zeile erreichbar`, async ({
    page,
  }) => {
    await page.setViewportSize(groesse);
    await oeffneDemo(page);
    await oeffneWerkzeug(page, 'Tempo');

    const menu = page.locator('[class*="tempoMenu"]');
    const knopf = page.getByTitle('Tempo', { exact: true });
    const mitte = async (l: typeof menu) => {
      const b = (await l.boundingBox())!;
      return b.x + b.width / 2;
    };
    await expect
      .poll(async () =>
        Math.abs((await mitte(menu.locator('[data-zeiger]'))) - (await mitte(knopf))),
      )
      .toBeLessThan(3);

    const b = (await menu.boundingBox())!;
    if (groesse.voll) expect(Math.round(b.width)).toBe(groesse.width);
    else expect(Math.round(b.width)).toBe(340);
    expect(b.y + b.height).toBeLessThanOrEqual(groesse.height);

    // Kommt erst, wenn das Tempo abweicht.
    await menu.getByRole('button', { name: 'Tempo erhöhen' }).click();
    const unten = menu.getByRole('button', { name: 'Zurücksetzen' });
    await unten.scrollIntoViewIfNeeded();
    await expect(unten).toBeInViewport();
  });
}
