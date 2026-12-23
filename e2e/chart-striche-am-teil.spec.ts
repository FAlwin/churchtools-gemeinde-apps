import { test, expect, type Page } from '@playwright/test';
import { TOUR_CHART, TOUR_TEIL_FUER_TEIL } from '../client/src/utils/onboarding';
import { oeffneWerkzeug } from './werkzeug';

/**
 * **Striche am Teil beim Blättern** (OSN N7b). Ein Strich, dann größere Schrift: Der Strich steht weiter an seinem
 * Teil (der Leser rechnet um), gespeichert wird beim bloßen Anzeigen nichts. Erst der nächste Strich zieht das Lied in
 * den neuen Satz um – danach steht der erste Strich genau einmal im Gerät, an der neuen Stelle, mit der neuen Lage.
 *
 * Als E2E, weil es um echte Leinwände geht (Bilder zusammensetzen, verschieben, speichern); jsdom hat keine.
 */
const SEITE = 'worship_docdraw_song999001_a999001_voriginal_0';
const LAGE = 'worship_doclage_song999001_a999001_voriginal_0';
const SCHRIFT = 'worship_fs_999001';

async function vorbereiten(page: Page) {
  // Nur beim ersten Laden: Danach stellt der Test die Schrift selbst um und lädt neu.
  await page.addInitScript(
    ({ tour, teil, schrift }) => {
      if (sessionStorage.getItem('e2e-vorbereitet')) return;
      sessionStorage.setItem('e2e-vorbereitet', '1');
      localStorage.setItem(`worship:onboard-${tour}`, '1');
      localStorage.setItem(`worship:onboard-${teil}`, '1');
      localStorage.setItem('worship:liedansicht', 'blaettern');
      localStorage.setItem(schrift, '20');
    },
    { tour: TOUR_CHART, teil: TOUR_TEIL_FUER_TEIL, schrift: SCHRIFT },
  );
  await page.goto('/?demo=chart');
  await blattDa(page);
}

async function blattDa(page: Page) {
  await expect(page.getByRole('button', { name: /^(Werkzeuge|Anmerken)$/ }).first()).toBeVisible({
    timeout: 30_000,
  });
  await expect(page.locator('canvas').first()).toBeVisible({ timeout: 30_000 });
}

async function zug(page: Page, punkte: [number, number][]) {
  await page.mouse.move(...punkte[0]);
  await page.mouse.down();
  for (const p of punkte.slice(1)) await page.mouse.move(p[0], p[1], { steps: 6 });
  await page.mouse.up();
}

/**
 * Die Mitte der deckenden Zeilen in Spalte `fx` (Anteil 0..1) – im gespeicherten Bild (`null`) oder auf der sichtbaren
 * Anmerkungs-Leinwand. −1 ohne Strich.
 */
async function strichZeile(page: Page, fx: number, sichtbar = false): Promise<number> {
  return page.evaluate(
    async ({ key, fx, sichtbar }) => {
      const c = document.createElement('canvas');
      const ctx = c.getContext('2d')!;
      if (sichtbar) {
        const el = document.querySelectorAll<HTMLCanvasElement>('canvas[class*="annoCanvas"]')[1];
        if (!el) return -1;
        c.width = el.width;
        c.height = el.height;
        ctx.drawImage(el, 0, 0);
      } else {
        const daten = localStorage.getItem(key);
        if (!daten) return -1;
        const img = new Image();
        img.src = daten;
        await img.decode();
        c.width = img.width;
        c.height = img.height;
        ctx.drawImage(img, 0, 0);
      }
      const d = ctx.getImageData(Math.round(fx * c.width), 0, 1, c.height).data;
      const zeilen: number[] = [];
      for (let y = 0; y < c.height; y++) if (d[y * 4 + 3] > 100) zeilen.push(y);
      if (zeilen.length === 0) return -1;
      return (zeilen[0] + zeilen[zeilen.length - 1]) / 2 / c.height;
    },
    { key: SEITE, fx, sichtbar },
  );
}

/** Alles, was im Gerät zu den Anmerkungen gehört – zum Vergleich „hat das Anzeigen etwas geschrieben?“. */
async function anmerkungenImGeraet(page: Page): Promise<Record<string, string>> {
  return page.evaluate(() => {
    const out: Record<string, string> = {};
    for (let i = 0; i < localStorage.length; i++) {
      const k = localStorage.key(i)!;
      if (k.startsWith('worship_doc')) out[k] = localStorage.getItem(k)!;
    }
    return out;
  });
}

test.describe('Striche am Teil (Blättern)', () => {
  test.use({ viewport: { width: 390, height: 760 } });

  test('Schrift größer: der Strich wandert mit seinem Teil, gespeichert wird erst beim nächsten Strich', async ({
    page,
  }) => {
    await vorbereiten(page);
    await oeffneWerkzeug(page, 'Anmerken');
    const anno = page.locator('canvas[class*="annoCanvas"]').nth(1);
    await expect(anno).toBeVisible({ timeout: 30_000 });
    let b = (await anno.boundingBox())!;
    const FX1 = 0.3;
    const FX2 = 0.6;
    // Ein Strich unter der ersten Zeile des Refrains (Demo-Lied, Schrift 20) – im zweiten Teil, nicht im Kopf.
    const y = b.y + b.height * 0.255;
    await zug(page, [
      [b.x + b.width * (FX1 - 0.05), y],
      [b.x + b.width * (FX1 + 0.05), y],
    ]);
    await expect.poll(() => strichZeile(page, FX1)).toBeGreaterThan(0);
    const vorher = await strichZeile(page, FX1);
    const lageVorher = await page.evaluate((k) => localStorage.getItem(k), LAGE);
    expect(lageVorher).not.toBeNull();

    // Schrift größer, neu laden.
    await page.evaluate((k) => localStorage.setItem(k, '28'), SCHRIFT);
    await page.reload();
    await blattDa(page);
    await oeffneWerkzeug(page, 'Anmerken');
    await expect(anno).toBeVisible({ timeout: 30_000 });
    const gespeichert = await anmerkungenImGeraet(page);

    // Zu sehen ist der Strich weiter unten – mit seinem Teil, der bei größerer Schrift tiefer beginnt.
    await expect
      .poll(() => strichZeile(page, FX1, true), { timeout: 10_000 })
      .toBeGreaterThan(vorher + 0.01);
    const angezeigt = await strichZeile(page, FX1, true);
    // Nur angezeigt: Im Gerät hat sich nichts geändert.
    expect(await anmerkungenImGeraet(page)).toEqual(gespeichert);

    // Der nächste Strich zieht um.
    b = (await anno.boundingBox())!;
    const y2 = b.y + b.height * 0.13;
    await zug(page, [
      [b.x + b.width * (FX2 - 0.05), y2],
      [b.x + b.width * (FX2 + 0.05), y2],
    ]);
    await expect.poll(() => strichZeile(page, FX2)).toBeGreaterThan(0);
    // Der erste Strich steht jetzt im Gerät dort, wo er zu sehen war – genau einmal, nicht mehr an der alten Stelle.
    await expect.poll(() => strichZeile(page, FX1)).toBeCloseTo(angezeigt, 2);
    const lageNachher = await page.evaluate((k) => localStorage.getItem(k), LAGE);
    expect(lageNachher).not.toBe(lageVorher);

    // Neu geladen: Gespeichertes und Angezeigtes sind dasselbe, nichts wandert ein zweites Mal.
    await page.reload();
    await blattDa(page);
    await oeffneWerkzeug(page, 'Anmerken');
    await expect
      .poll(() => strichZeile(page, FX1, true), { timeout: 10_000 })
      .toBeCloseTo(angezeigt, 2);
  });
});
