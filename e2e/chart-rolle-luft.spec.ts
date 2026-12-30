import { test, expect, type Page } from '@playwright/test';
import { HINT_LASSO_MENUE, TOUR_CHART, TOUR_TEIL_FUER_TEIL } from '../client/src/utils/onboarding';

/**
 * **Striche in der Luft zwischen zwei Teilen der Rolle** (TF-CHART-25): Diese Luft gibt es nur im Scroll-Modus, nicht auf
 * den A4-Seiten, auf denen gespeichert wird. Bis 30.12.2026 ging verloren, was dort gemalt war; jetzt rückt es an den
 * Nachbarteil. Die Regel prüft `ui/lied/strichLuft.test.ts`; hier geht es um echte Leinwände: malen, speichern, neu laden.
 */
test.use({ viewport: { width: 820, height: 1180 } });

const SEITE = 'worship_docdraw_song999009_a999009_voriginal_0';

async function oeffnen(page: Page) {
  await page.goto('/?demo=chart&lied=lang');
  await expect(page.getByTestId('trennbalken').first()).toBeVisible({ timeout: 30_000 });
}

async function malenAn(page: Page) {
  await page.getByRole('button', { name: 'Anmerken', exact: true }).click();
  const malen = page.getByTestId('rollen-malen');
  await expect(malen).toBeVisible({ timeout: 30_000 });
  return (await malen.boundingBox())!;
}

async function malenAus(page: Page) {
  await page.getByRole('button', { name: 'Anmerken beenden' }).click();
  await expect(page.getByTestId('rollen-malen')).toHaveCount(0);
}

async function strich(page: Page, x: number, y: number, nachX: number, nachY = y) {
  await page.mouse.move(x, y);
  await page.mouse.down();
  await page.mouse.move((x + nachX) / 2, (y + nachY) / 2, { steps: 6 });
  await page.mouse.move(nachX, nachY, { steps: 6 });
  await page.mouse.up();
}

/** Die Zeilen (mm) der gespeicherten A4-Seite, in denen bei `mm` von links Striche stehen – als [von, bis]. */
async function laeufe(page: Page, mm: number): Promise<[number, number][]> {
  return page.evaluate(
    async ({ key, mm }) => {
      const daten = localStorage.getItem(key);
      if (!daten) return [];
      const img = new Image();
      img.src = daten;
      await img.decode();
      const c = document.createElement('canvas');
      c.width = img.width;
      c.height = img.height;
      const ctx = c.getContext('2d')!;
      ctx.drawImage(img, 0, 0);
      const jeMm = c.width / 210;
      const d = ctx.getImageData(Math.round(mm * jeMm), 0, 1, c.height).data;
      const out: [number, number][] = [];
      let von = -1;
      for (let y = 0; y <= c.height; y++) {
        const da = y < c.height && d[y * 4 + 3] > 100;
        if (da && von < 0) von = y;
        if (!da && von >= 0) {
          out.push([von / jeMm, (y - 1) / jeMm]);
          von = -1;
        }
      }
      return out;
    },
    { key: SEITE, mm },
  );
}

/** Wie viel Farbiges (Striche, nicht Schrift) die gezeigte Rolle in diesem Streifen des Bildschirms hat. */
async function farbeAufDerRolle(page: Page, y0: number, y1: number): Promise<number> {
  return page
    .getByTestId('scroll-deck')
    .locator('canvas')
    .first()
    .evaluate(
      (el, b) => {
        const c = el as HTMLCanvasElement;
        const r = c.getBoundingClientRect();
        if (!c.width || !r.width) return 0;
        const s = c.width / r.width;
        const oben = Math.max(0, Math.round((b.y0 - r.top) * s));
        const d = c
          .getContext('2d')!
          .getImageData(0, oben, c.width, Math.round((b.y1 - b.y0) * s)).data;
        let n = 0;
        for (let i = 0; i < d.length; i += 4)
          if (Math.max(d[i], d[i + 1], d[i + 2]) - Math.min(d[i], d[i + 1], d[i + 2]) > 60) n++;
        return n;
      },
      { y0, y1 },
    );
}

test.beforeEach(async ({ page }) => {
  await page.addInitScript(
    (touren: string[]) => {
      for (const t of touren) localStorage.setItem(`worship:onboard-${t}`, '1');
      localStorage.setItem('worship:liedansicht', 'scrollen');
    },
    [TOUR_CHART, TOUR_TEIL_FUER_TEIL, HINT_LASSO_MENUE],
  );
});

test('ein Strich nur in der Luft ist nach dem Neuladen noch da – und wandert beim nächsten Speichern nicht weiter', async ({
  page,
}) => {
  await oeffnen(page);
  const b = await malenAn(page);
  const mm = b.width / 210;
  // Der Balken über Vers 2 – der Strich liegt knapp darunter, mitten in der Luft.
  const balken = (await page.getByTestId('trennbalken').nth(1).boundingBox())!;
  const y = balken.y + 3 * mm;
  await strich(page, b.x + 100 * mm, y, b.x + 130 * mm);
  await expect.poll(() => laeufe(page, 115), { timeout: 5_000 }).toHaveLength(1);
  await malenAus(page);
  // Zu sehen am Nachbarteil: höchstens so weit weg, wie die Luft hoch ist.
  await expect
    .poll(() => farbeAufDerRolle(page, balken.y - 12 * mm, balken.y + 14 * mm))
    .toBeGreaterThan(50);

  // Als käme die Seite von einem anderen Gerät: schmaler gezeichnet, beim Umrechnen verwischt der Rand stärker.
  await page.evaluate(async (key) => {
    const img = new Image();
    img.src = localStorage.getItem(key)!;
    await img.decode();
    const c = document.createElement('canvas');
    c.width = Math.round(img.width * 0.6);
    c.height = Math.round(img.height * 0.6);
    c.getContext('2d')!.drawImage(img, 0, 0, c.width, c.height);
    localStorage.setItem(key, c.toDataURL());
  }, SEITE);
  await page.reload();
  await expect(page.getByTestId('trennbalken').first()).toBeVisible({ timeout: 30_000 });
  const [erst] = await laeufe(page, 115);
  // Viermal speichern: jeweils ein Strich weit weg, auf dem Text von Vers 1.
  const lagen: [number, number][] = [];
  for (let i = 0; i < 4; i++) {
    const n = await malenAn(page);
    const b1 = (await page.getByTestId('trennbalken').nth(0).boundingBox())!;
    await strich(page, n.x + (20 + 15 * i) * mm, b1.y + 30 * mm, n.x + (30 + 15 * i) * mm);
    await expect.poll(() => laeufe(page, 25 + 15 * i), { timeout: 5_000 }).toHaveLength(1);
    await malenAus(page);
    const l = await laeufe(page, 115);
    expect(l).toHaveLength(1);
    lagen.push(l[0]);
  }
  // Ein Bildpunkt des groben Bilds (0,29 mm) darf beim ersten Umrechnen dazukommen, danach bewegt sich nichts mehr.
  expect(Math.abs(lagen[0][0] - erst[0])).toBeLessThan(0.35);
  expect(Math.abs(lagen[0][1] - erst[1])).toBeLessThan(0.35);
  expect(lagen[3]).toEqual(lagen[0]);
});

test('Radierer und Rückgängig in der Luft wirken auch auf das Gespeicherte', async ({ page }) => {
  await oeffnen(page);
  const b = await malenAn(page);
  const mm = b.width / 210;
  const balken = (await page.getByTestId('trennbalken').nth(1).boundingBox())!;
  const y = balken.y + 3 * mm;
  await strich(page, b.x + 100 * mm, y, b.x + 130 * mm);
  await expect.poll(() => laeufe(page, 115), { timeout: 5_000 }).toHaveLength(1);
  await page.getByRole('button', { name: 'Rückgängig' }).click();
  await expect.poll(() => laeufe(page, 115), { timeout: 5_000 }).toHaveLength(0);
  await page.getByRole('button', { name: 'Wiederherstellen' }).click();
  await expect.poll(() => laeufe(page, 115), { timeout: 5_000 }).toHaveLength(1);
  await page.getByRole('button', { name: 'Radierer' }).click();
  await strich(page, b.x + 95 * mm, y, b.x + 135 * mm);
  await expect.poll(() => laeufe(page, 115), { timeout: 5_000 }).toHaveLength(0);
});

test('Lasso: in die Luft geschoben wird abgelegt und steht danach am Teil darunter – ohne Hinweis', async ({
  page,
}) => {
  await oeffnen(page);
  const b = await malenAn(page);
  const mm = b.width / 210;
  const balken = (await page.getByTestId('trennbalken').nth(1).boundingBox())!;
  const y = balken.y - 20 * mm;
  await strich(page, b.x + 100 * mm, y, b.x + 130 * mm);
  await expect.poll(() => laeufe(page, 115), { timeout: 5_000 }).toHaveLength(1);
  const [vorher] = await laeufe(page, 115);

  await page.getByRole('button', { name: 'Lasso', exact: true }).click();
  await page.mouse.move(b.x + 95 * mm, y - 4 * mm);
  await page.mouse.down();
  for (const [x, dy] of [
    [135, -4],
    [135, 4],
    [95, 4],
    [95, -4],
  ])
    await page.mouse.move(b.x + x * mm, y + dy * mm, { steps: 6 });
  await page.mouse.up();
  await expect(page.getByTestId('lasso-auswahl')).toBeVisible();
  await strich(page, b.x + 115 * mm, y, b.x + 115 * mm, balken.y + 4 * mm);
  await page.mouse.click(b.x + 40 * mm, y);
  await expect(page.getByTestId('lasso-auswahl')).toHaveCount(0);
  await expect(page.getByText('Hier wird nichts gespeichert')).toHaveCount(0);
  await expect
    .poll(async () => (await laeufe(page, 115)).map((l) => l[0] > vorher[0] + 5), {
      timeout: 5_000,
    })
    .toEqual([true]);
});
