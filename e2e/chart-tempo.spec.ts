import { test, expect } from '@playwright/test';
import { oeffneWerkzeug } from './werkzeug';
import { TOUR_CHART } from '../client/src/utils/onboarding';

/**
 * Tempo-Menü (#145): **Der Rahmen darf sich nicht bewegen.**
 *
 * Gemeldet mit zwei Bildschirmfotos: Beim Antippen wuchs das Menü in beide Richtungen und sprang
 * unter dem Finger weg. Ursache war zweierlei – `min-width` statt `width` (der lange Speichern-Knopf
 * bestimmte die Breite, sobald er auftauchte) und Elemente, die es nur zeitweise gab.
 *
 * Warum als E2E und nicht als Unit-Test: Es geht um gemessene Geometrie. Ein jsdom-Test kann
 * bestätigen, dass die Elemente im Baum stehen – das tut `TempoMenu.test.tsx` –, aber nicht, dass
 * der Kasten danach gleich groß ist. Genau diese Lücke hat beim Vollbild-Fehler (#319) zweimal
 * dazu geführt, dass ein Fix „grün" war und der Fehler blieb.
 */
test('Tempo-Menü: der Rahmen bleibt in jedem Zustand gleich', async ({ page }) => {
  // Die geführte Einführung würde die Klicks abfangen – vorab als gesehen markieren.
  await page.addInitScript((tour: string) => {
    localStorage.setItem(`worship:onboard-${tour}`, '1');
  }, TOUR_CHART);

  await page.goto('/?demo=chart');
  await expect(page.locator('canvas').first()).toBeVisible({ timeout: 30_000 });

  await oeffneWerkzeug(page, 'Tempo');
  const menu = page.locator('[class*="tempoMenu"]');
  await expect(menu).toBeVisible();

  /** Kasten auf ganze Pixel – Größe UND Stelle, denn beides sprang. */
  const rahmen = async () => {
    const b = await menu.boundingBox();
    if (!b) throw new Error('Menü nicht messbar');
    return {
      x: Math.round(b.x),
      y: Math.round(b.y),
      w: Math.round(b.width),
      h: Math.round(b.height),
    };
  };

  const start = await rahmen();

  // 1. Wert erhöhen → Speichern-Knopf und „Zurücksetzen" werden aktiv, Hinweistext wechselt.
  // Alle Knöpfe INNERHALB des Menüs suchen: Der Kopfzeilen-Knopf heißt „Tempo: Puls, Klick und
  // Tempo antippen" und passt sonst auf dieselbe Suche.
  await menu.getByRole('button', { name: 'Tempo erhöhen' }).click();
  expect(await rahmen()).toEqual(start);

  // 2. Antippen – der Zustand, in dem es gemeldet wurde.
  const tap = menu.getByRole('button', { name: /Tempo antippen/ });
  for (let i = 0; i < 4; i++) {
    await tap.click();
    await page.waitForTimeout(250);
  }
  expect(await rahmen()).toEqual(start);

  // 3. Dreistellige Zahl im Feld – die breiteste Beschriftung auf dem Speichern-Knopf.
  await menu.getByRole('textbox').fill('300');
  await page.waitForTimeout(150);
  expect(await rahmen()).toEqual(start);

  // 4. Zurück auf den Ausgangswert → Knöpfe wieder abgeblendet, Text wieder kurz.
  await menu.getByRole('button', { name: 'Zurücksetzen' }).click();
  await page.waitForTimeout(150);
  expect(await rahmen()).toEqual(start);
});

test('Tempo-Menü: die Kopfzeile zeigt das EINGESTELLTE Tempo', async ({ page }) => {
  // Puls und Klick laufen mit dem eingestellten Wert. Zeigte die Kopfzeile weiter das gespeicherte,
  // stünde dort eine Zahl, während eine andere tickt.
  await page.addInitScript((tour: string) => {
    localStorage.setItem(`worship:onboard-${tour}`, '1');
  }, TOUR_CHART);

  await page.goto('/?demo=chart');
  await expect(page.locator('canvas').first()).toBeVisible({ timeout: 30_000 });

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
  test(`Tempo-Fenster (${groesse.name}): Zeiger auf dem Knopf, Speichern erreichbar`, async ({
    page,
  }) => {
    await page.setViewportSize(groesse);
    await page.addInitScript((tour: string) => {
      localStorage.setItem(`worship:onboard-${tour}`, '1');
    }, TOUR_CHART);
    await page.goto('/?demo=chart');
    await expect(page.locator('canvas').first()).toBeVisible({ timeout: 30_000 });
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
    else expect(Math.round(b.width)).toBe(Math.min(700, groesse.width - 16));
    expect(b.y + b.height).toBeLessThanOrEqual(groesse.height);

    const speichern = menu.getByRole('button', { name: /in ChurchTools speichern/ });
    await speichern.scrollIntoViewIfNeeded();
    await expect(speichern).toBeInViewport();
  });
}
