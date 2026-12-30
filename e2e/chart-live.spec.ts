import { expect, test, type Page } from '@playwright/test';
import {
  liveSchritte,
  TOUR_CHART,
  TOUR_LIVE,
  TOUR_TEIL_FUER_TEIL,
} from '../client/src/utils/onboarding';

/**
 * **„Live mitschalten“ im Liedblatt** (LK2) – mit der Demo (`?demo=chart&live=1`), deren ChurchTools nur im Browser lebt.
 * Geprüft wird, was nur mit echter Geometrie und echten Eingaben auffällt: Wisch, Fußknopf und Pedal am letzten Paar, die
 * Leertaste nach einem Knopfdruck, und dass am Handy alles ins Bild passt. Die Regeln selbst: `useLiveBlatt.test.tsx`.
 */
const BAND = 'live-band';
const stelle = (page: Page) => page.evaluate(() => window.liveDemo?.stelle);
const geschaltet = (page: Page) => page.evaluate(() => window.liveDemo?.geschaltet);
const gewaehlt = (page: Page) =>
  page.getByRole('navigation', { name: 'Lieder im Ablauf' }).locator('[aria-current="true"]');
const weiter = (page: Page) => page.getByRole('button', { name: 'Weiter / nächste Seite' });

async function oeffnen(
  page: Page,
  adresse: string,
  o: { an?: boolean; scrollen?: boolean; tour?: boolean } = {},
) {
  await page.addInitScript(
    ({ touren, scrollen }) => {
      for (const t of touren) localStorage.setItem(`worship:onboard-${t}`, '1');
      localStorage.setItem('worship:onboard-hint-vollbild', '1');
      if (scrollen) localStorage.setItem('worship:liedansicht', 'scrollen');
    },
    {
      touren: [TOUR_CHART, TOUR_TEIL_FUER_TEIL, ...(o.tour ? [] : [TOUR_LIVE])],
      scrollen: o.scrollen ?? false,
    },
  );
  await page.goto(adresse);
  await expect(page.locator('canvas').first()).toBeVisible({ timeout: 30_000 });
  const live = page.getByRole('button', { name: 'Live mitschalten' });
  await expect(live).toBeVisible();
  if (o.an ?? true) {
    await live.click();
    // Rot wird er erst, wenn der Stand da ist – vorher schaltet Blättern noch nicht.
    await expect(live.locator('[data-an="true"]')).toBeVisible();
  }
}

test.describe('iPad quer', () => {
  test.use({ viewport: { width: 1180, height: 820 } });

  for (const art of ['Fußknopf', 'Pedal', 'Leertaste', 'Wisch'] as const) {
    test(`letztes Paar mit ${art}: Das Blatt bleibt, die Markierung springt, dann der Segen`, async ({
      page,
    }) => {
      await oeffnen(page, '/?demo=chart&live=1');
      const los = async () => {
        if (art === 'Fußknopf') return weiter(page).click();
        if (art === 'Pedal') return page.keyboard.press('ArrowRight');
        if (art === 'Leertaste') return page.keyboard.press('Space');
        await page.evaluate(() => {
          const ziel = document.elementFromPoint(700, 500)!;
          const finger = (x: number) =>
            new Touch({ identifier: 1, target: ziel, clientX: x, clientY: 500 });
          const senden = (typ: string, x: number, weg = false) =>
            ziel.dispatchEvent(
              new TouchEvent(typ, {
                bubbles: true,
                cancelable: true,
                touches: weg ? [] : [finger(x)],
                targetTouches: weg ? [] : [finger(x)],
                changedTouches: [finger(x)],
              }),
            );
          senden('touchstart', 700);
          senden('touchmove', 500);
          senden('touchmove', 300);
          senden('touchend', 300, true);
        });
      };
      await los();
      await expect.poll(() => stelle(page)).toBe(3);
      await expect(gewaehlt(page)).toContainText('Welch ein Freund');
      // Das Gebet ist vorbei. Der Knopf hatte den Fokus – die Leertaste (Pedal) darf ihn danach nicht noch einmal drücken.
      await page.getByTestId(BAND).getByRole('button', { name: 'Lied beginnt' }).click();
      await expect.poll(() => stelle(page)).toBe(4);
      await los();
      await expect.poll(() => stelle(page)).toBe(5);
      await expect(gewaehlt(page)).toContainText('Treu');
      await los();
      await expect.poll(() => stelle(page)).toBe(6);
      await expect(weiter(page)).toBeDisabled();
      expect(await geschaltet(page)).toEqual([3, 4, 5, 6]);
    });
  }

  test('Menü „Ablauf“: Ein Tipp aufs Lied öffnet nur das Blatt, „Live hierher“ schaltet, „Rückgängig“ nimmt zurück', async ({
    page,
  }) => {
    await oeffnen(page, '/?demo=chart&live=1');
    await page.getByRole('button', { name: 'Ablauf zeigen' }).click();
    const menue = page.getByRole('dialog');
    await menue.getByRole('button', { name: /^3 ?Treu/ }).click();
    await expect(menue).toBeHidden();
    expect(await geschaltet(page)).toEqual([]);
    await expect(page.getByTestId(BAND)).toContainText('Du schaust nur');
    await page.getByRole('button', { name: 'Live hierher' }).click();
    await expect.poll(() => stelle(page)).toBe(5);
    await page.getByRole('button', { name: 'Rückgängig' }).click();
    await expect.poll(() => stelle(page)).toBe(2);
  });

  test('letztes Paar, das Gebet läuft: „Weiter“ wählt das rechte Lied, ohne zu schalten', async ({
    page,
  }) => {
    await oeffnen(page, '/?demo=chart&live=1');
    await weiter(page).click();
    await expect.poll(() => stelle(page)).toBe(3);
    await expect(page.getByTestId(BAND)).toContainText('Jetzt: Gebet');
    await expect(gewaehlt(page)).toContainText('Welch ein Freund');
    await weiter(page).click();
    await expect(gewaehlt(page)).toContainText('Treu');
    await expect(weiter(page)).toBeDisabled();
    expect(await geschaltet(page)).toEqual([3]);
  });

  test('es geht nicht durch: „Nochmal“ steht da, bis weitergeblättert wird', async ({ page }) => {
    await oeffnen(page, '/?demo=chart&live=1');
    await page.evaluate(() => (window.liveDemo!.kaputt = true));
    await weiter(page).click();
    const nochmal = page.getByRole('button', { name: 'Nochmal' });
    await expect(nochmal).toBeVisible();
    await page.getByRole('navigation', { name: 'Lieder im Ablauf' }).getByText('Treu').click();
    await expect(nochmal).toBeHidden();
    expect(await geschaltet(page)).toEqual([]);
  });

  test('schaltet jemand anderes, bleibt mein Blatt stehen', async ({ page }) => {
    await oeffnen(page, '/?demo=chart&live=1');
    await page.evaluate(() => window.liveDemo!.fremd(5));
    await expect(page.getByTestId(BAND)).toContainText('Live läuft: Treu', { timeout: 10_000 });
    await expect(gewaehlt(page)).toContainText('Großer Gott');
    await page.getByRole('button', { name: 'Zurück zu Live' }).click();
    await expect(page.getByTestId(BAND)).toBeHidden();
    expect(await geschaltet(page)).toEqual([]);
  });
});

test('aus: Blättern schaltet nichts, der Fuß sieht aus wie immer', async ({ page }) => {
  await oeffnen(page, '/?demo=chart&live=1', { an: false });
  await expect(page.locator('[class*="ftrInfo"]')).toContainText('Nächstes Lied:');
  while (!(await weiter(page).isDisabled())) await weiter(page).click();
  expect(await geschaltet(page)).toEqual([]);
  await expect(page.getByTestId(BAND)).toBeHidden();
});

for (const [name, viewport] of [
  ['hoch', { width: 375, height: 667 }],
  ['quer', { width: 844, height: 390 }],
] as const)
  test.describe(`Handy ${name}`, () => {
    test.use({ viewport });

    test('Ablauf zum Durchwischen: „Weiter“ bleibt im Bild, ein Tipp aufs Gebet schaltet', async ({
      page,
    }) => {
      await oeffnen(page, '/?demo=chart&live=1');
      const rad = page.getByRole('group', { name: 'Ablauf' });
      await expect(rad).toBeVisible();
      // Das Rad schob „Weiter“ einmal ganz aus dem Bild.
      await expect(weiter(page)).toBeInViewport({ ratio: 1 });
      const mitteVon = async (text: string) => {
        const [a, b] = await Promise.all([
          rad.boundingBox(),
          rad.getByRole('button', { name: text }).boundingBox(),
        ]);
        return Math.abs(a!.x + a!.width / 2 - (b!.x + b!.width / 2));
      };
      await expect.poll(() => mitteVon('Großer Gott')).toBeLessThan(3);
      await rad.getByRole('button', { name: 'Gebet' }).click();
      await expect.poll(() => stelle(page)).toBe(3);
      await expect.poll(() => mitteVon('Gebet')).toBeLessThan(3);
      // Die Meldung steht über der Fußleiste, nicht darauf.
      const [meldung, fuss] = await Promise.all([
        page.getByRole('status').filter({ hasText: 'Rückgängig' }).boundingBox(),
        rad.boundingBox(),
      ]);
      expect(meldung!.y + meldung!.height).toBeLessThanOrEqual(fuss!.y);
    });
  });

test('Scrollen: Nur der Knopf schaltet, das Pedal scrollt', async ({ page }) => {
  await page.setViewportSize({ width: 820, height: 700 });
  await oeffnen(page, '/?demo=chart&live=1&lied=lang', { scrollen: true });
  await page.keyboard.press('ArrowDown');
  await expect
    .poll(() => page.getByTestId('scroll-deck').evaluate((d) => d.scrollTop))
    .toBeGreaterThan(50);
  expect(await geschaltet(page)).toEqual([]);
  await page.getByRole('button', { name: 'Live weiter: Gebet' }).click();
  await expect.poll(() => stelle(page)).toBe(3);
});

for (const [name, width, height, live, scrollen] of [
  ['iPad quer', 1180, 820, '1', false],
  ['iPad hochkant', 834, 1194, 'start', false],
  ['Handy', 390, 844, '1', false],
  ['iPad, Scrollen', 834, 1194, '1', true],
  ['Handy, Scrollen, noch nicht gestartet', 390, 844, 'start', true],
] as const)
  test(`Einführung (${name}): Jeder Schritt findet sein Ziel, und sie kommt nur einmal`, async ({
    page,
  }) => {
    await page.setViewportSize({ width, height });
    await oeffnen(page, `/?demo=chart&live=${live}`, { scrollen, tour: true });
    const titel = liveSchritte(scrollen).map((s) => s.title);
    const blase = page.getByRole('dialog').filter({ hasText: 'Schritt' });
    for (const [i, t] of titel.entries()) {
      await expect(blase).toContainText(`Schritt ${i + 1} von ${titel.length}`);
      await expect(blase).toContainText(t);
      await blase
        .getByRole('button', { name: i + 1 === titel.length ? 'Fertig' : 'Weiter' })
        .click();
    }
    await expect(blase).toHaveCount(0);
    const knopf = page.getByRole('button', { name: 'Live mitschalten' });
    await knopf.click();
    await knopf.click();
    await expect(knopf.locator('[data-an="true"]')).toBeVisible();
    await expect(blase).toHaveCount(0);
  });

test('Scrollen mit mehreren Liedern: „Live hierher“ und „Zurück zu Live“, auch zum letzten Lied', async ({
  page,
}) => {
  await page.setViewportSize({ width: 1180, height: 500 });
  await oeffnen(page, '/?demo=chart&live=1', { scrollen: true });
  await page.getByRole('navigation', { name: 'Lieder im Ablauf' }).getByText('Treu').click();
  await expect(gewaehlt(page)).toContainText('Treu');
  await expect(page.getByTestId(BAND)).toContainText('Du schaust nur');
  await page.getByRole('button', { name: 'Zurück zu Live' }).click();
  await expect(gewaehlt(page)).toContainText('Großer Gott');
  expect(await geschaltet(page)).toEqual([]);
  await page.evaluate(() => window.liveDemo!.fremd(5));
  await expect(page.getByTestId(BAND)).toContainText('Live läuft: Treu', { timeout: 10_000 });
  await page.getByRole('button', { name: 'Zurück zu Live' }).click();
  await expect(gewaehlt(page)).toContainText('Treu');
  await expect(page.getByTestId(BAND)).toBeHidden();
});
