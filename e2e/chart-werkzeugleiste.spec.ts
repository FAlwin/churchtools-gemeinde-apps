import { test, expect, type Page } from '@playwright/test';
import { TOUR_CHART, TOUR_TEIL_FUER_TEIL } from '../client/src/utils/onboarding';

/**
 * **Werkzeugleiste und „Notizen von …“ aus der Mal-Leiste** (28.12.2026). Als E2E, weil es um das Zusammenspiel geht:
 * Die Mal-Ebene speichert verzögert, und erst danach darf auf die fremden Notizen umgeschaltet werden.
 */
const BASIS = 'song999001_a999001_voriginal_0';

async function vorbereiten(page: Page, ansicht: 'blaettern' | 'scrollen') {
  await page.addInitScript(
    ([tour, teil, a]) => {
      localStorage.setItem(`worship:onboard-${tour}`, '1');
      localStorage.setItem(`worship:onboard-${teil}`, '1');
      localStorage.setItem('worship:liedansicht', a);
    },
    [TOUR_CHART, TOUR_TEIL_FUER_TEIL, ansicht] as const,
  );
  await page.route('**/api/annotations/sharers*', (r) =>
    r.fulfill({ json: [{ id: 5, name: 'Anna Probe', songs: [999001] }] }),
  );
  await page.route('**/api/annotations/of/5*', (r) =>
    r.fulfill({
      json: {
        [BASIS]: {
          texts: [{ id: 1, fx: 0.5, fy: 0.3, text: 'leiser', color: '#000', sizeCqh: 2 }],
        },
      },
    }),
  );
  await page.route('**/api/settings/of/5*', (r) => r.fulfill({ json: {} }));
  await page.goto('/?demo=chart&team=1');
  await expect(page.locator('canvas').first()).toBeVisible({ timeout: 30_000 });
}

const pfeil = (page: Page) => page.getByRole('button', { name: 'Notizen von …' });
const fenster = (page: Page) => page.getByRole('dialog', { name: 'Notizen von …' });

/** Eigene Anmerkungen im Gerät (Striche oder Texte) – alle Seiten, ohne Entwurf und Spiegel. */
const eigene = (page: Page) =>
  page.evaluate(() =>
    Object.keys(localStorage)
      .filter((k) => k.startsWith('worship_docdraw_') && localStorage.getItem(k))
      .sort(),
  );

test.describe('Werkzeugleiste', () => {
  test.use({ viewport: { width: 1180, height: 820 } });

  test('Pfeil öffnet die Liste darunter, ein Tipp daneben oder Escape schließt sie', async ({
    page,
  }) => {
    await vorbereiten(page, 'blaettern');
    await pfeil(page).click();
    await expect(fenster(page).getByRole('button', { name: /Anna/ })).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(fenster(page)).toBeHidden();
    // „Anmerken“ selbst malt sofort.
    await page.getByRole('button', { name: 'Anmerken', exact: true }).click();
    await expect(page.getByRole('button', { name: 'Stift' })).toBeVisible();
  });

  for (const ansicht of ['blaettern', 'scrollen'] as const) {
    test(`beim Malen (${ansicht}): ohne Wahl weitermalen, mit Wahl erst speichern`, async ({
      page,
    }) => {
      await vorbereiten(page, ansicht);
      await page.getByRole('button', { name: 'Anmerken', exact: true }).click();
      const stift = page.getByRole('button', { name: 'Stift' });
      await expect(stift).toBeVisible({ timeout: 15_000 });

      // Stufe 1 und Stufe 2 schließen – beide Male wird weitergemalt.
      for (const stufe of [1, 2]) {
        await pfeil(page).click();
        await expect(fenster(page)).toBeVisible();
        if (stufe === 2) await fenster(page).getByRole('button', { name: /Anna/ }).click();
        await page.keyboard.press('Escape');
        await expect(page.getByRole('dialog')).toBeHidden();
        await expect(stift).toBeVisible();
      }

      // Ein Strich und sofort (vor dem gesammelten Speichern) die Notizen wählen.
      const flaeche = page
        .locator(
          ansicht === 'blaettern'
            ? 'canvas[class*="annoCanvas"]'
            : '[data-testid="rollen-malen"] canvas',
        )
        .nth(ansicht === 'blaettern' ? 1 : 0);
      await expect(flaeche).toBeVisible();
      const b = (await flaeche.boundingBox())!;
      const y = b.y + Math.min(b.height, 600) * 0.4;
      await page.mouse.move(b.x + b.width * 0.3, y);
      await page.mouse.down();
      await page.mouse.move(b.x + b.width * 0.5, y, { steps: 5 });
      await page.mouse.up();
      await pfeil(page).click();
      await fenster(page).getByRole('button', { name: /Anna/ }).click();
      await page
        .getByRole('button', { name: /Original/ })
        .first()
        .click();

      await expect(page.getByText('Notizen von Anna Probe ·')).toBeVisible();
      await expect(stift).toBeHidden();
      await expect.poll(() => eigene(page), { timeout: 10_000 }).not.toEqual([]);
      // Zurück: der Strich ist noch da.
      await page.getByRole('button', { name: 'Zurück zu den eigenen Notizen' }).click();
      expect(await eigene(page)).not.toEqual([]);
    });
  }

  test('beim Ansehen öffnen „Andere Person“ und „Andere Version“ dieselbe Liste', async ({
    page,
  }) => {
    await vorbereiten(page, 'blaettern');
    await pfeil(page).click();
    await fenster(page).getByRole('button', { name: /Anna/ }).click();
    await page
      .getByRole('button', { name: /Original/ })
      .first()
      .click();
    await page.getByRole('button', { name: 'Andere Person wählen' }).click();
    await expect(fenster(page).getByRole('button', { name: /Anna/ })).toBeInViewport();
    await page.keyboard.press('Escape');
    await page
      .getByRole('button', { name: 'Anderes Arrangement oder andere Version wählen' })
      .click();
    await expect(page.getByRole('dialog', { name: 'Notizen von Anna Probe' })).toBeInViewport();
  });
});

test.describe('Werkzeugleiste am Handy', () => {
  for (const [width, height] of [
    [360, 700],
    [375, 667],
    [844, 390],
  ] as const) {
    test(`${width}×${height}: die Liste liegt neben der Mal-Leiste und bleibt im Bild`, async ({
      page,
    }) => {
      await page.setViewportSize({ width, height });
      await vorbereiten(page, 'blaettern');
      // Viele Personen: die Liste scrollt in sich.
      await page.route('**/api/annotations/sharers*', (r) =>
        r.fulfill({
          json: Array.from({ length: 15 }, (_, i) => ({
            id: 5 + i,
            name: `Person ${i + 1}`,
            songs: [999001],
          })),
        }),
      );
      const imBild = async () => {
        const f = (await fenster(page).boundingBox())!;
        expect(f.x).toBeGreaterThanOrEqual(0);
        expect(f.y).toBeGreaterThanOrEqual(0);
        expect(f.x + f.width).toBeLessThanOrEqual(width);
        expect(f.y + f.height).toBeLessThanOrEqual(height);
        await fenster(page)
          .getByRole('button', { name: /Person 15/ })
          .scrollIntoViewIfNeeded();
        await expect(fenster(page).getByRole('button', { name: /Person 15/ })).toBeInViewport();
        return f;
      };
      await pfeil(page).click();
      await imBild();
      // Die Spitze zeigt auf den Pfeil.
      const p = (await pfeil(page).boundingBox())!;
      const z = (await fenster(page).locator('[data-zeiger]').boundingBox())!;
      expect(Math.abs(z.x + z.width / 2 - (p.x + p.width / 2))).toBeLessThan(8);
      await page.keyboard.press('Escape');

      await page.getByRole('button', { name: 'Anmerken', exact: true }).click();
      await expect(page.getByRole('button', { name: 'Stift' })).toBeVisible();
      const leiste = (await page.locator('[data-malleiste]').boundingBox())!;
      await pfeil(page).click();
      const f = await imBild();
      expect(f.x + f.width).toBeLessThanOrEqual(leiste.x);
    });
  }
});
