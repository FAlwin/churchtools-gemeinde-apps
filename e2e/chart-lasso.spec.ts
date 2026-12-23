import { test, expect, type Page } from '@playwright/test';
import { HINT_LASSO_MENUE, TOUR_CHART, TOUR_TEIL_FUER_TEIL } from '../client/src/utils/onboarding';
import { oeffneWerkzeug } from './werkzeug';

/**
 * **Lasso** (#615, Alwin 17.10.2026): einkreisen, verschieben, vergrößern – beim Blättern und auf der Rolle.
 * Als E2E, weil es um echte Leinwände geht (Ausschneiden, Ablegen, als Bild speichern); jsdom hat keine.
 *
 * Geprüft wird am gespeicherten Bild der A4-Seite, nicht an der Anzeige: Dort muss der Strich nach dem
 * Ablegen an der neuen Stelle stehen und an der alten nicht mehr.
 */
const SEITE = 'worship_docdraw_song999001_a999001_voriginal_0';

/** Schon gesehen – sonst läge ihr Fenster über dem Blatt. */
const TOUREN = [TOUR_CHART, TOUR_TEIL_FUER_TEIL, HINT_LASSO_MENUE];

async function vorbereiten(
  page: Page,
  ansicht: 'blaettern' | 'scrollen',
  texte?: unknown[],
  spalten: 1 | 2 = 1,
  touren = TOUREN,
) {
  await page.addInitScript(
    ({ touren, ansicht, texte, seite, spalten }) => {
      for (const t of touren) localStorage.setItem(`worship:onboard-${t}`, '1');
      localStorage.setItem('worship:liedansicht', ansicht);
      if (texte) localStorage.setItem(`${seite}_text`, JSON.stringify(texte));
      // Zwei Spalten auf A4: Auf der Rolle stehen die Teile in schmalen Streifen – rechts daneben gibt es
      // keine A4-Stelle (#615).
      if (spalten === 2) localStorage.setItem('worship_cols_999001', '2');
    },
    { touren, ansicht, texte, seite: SEITE, spalten },
  );
  await page.goto('/?demo=chart');
  // Erst wenn das Blatt steht, gibt es die Werkzeuge (je nach Breite als Menü oder einzeln).
  await expect(page.getByRole('button', { name: /^(Werkzeuge|Anmerken)$/ }).first()).toBeVisible({
    timeout: 30_000,
  });
  await expect(page.locator('canvas').first()).toBeVisible({ timeout: 30_000 });
}

/** Ein Zug mit der Maus durch die Punkte (Bildschirm-Koordinaten). */
async function zug(page: Page, punkte: [number, number][]) {
  await page.mouse.move(...punkte[0]);
  await page.mouse.down();
  for (const p of punkte.slice(1)) await page.mouse.move(p[0], p[1], { steps: 6 });
  await page.mouse.up();
}

/** Ein Rechteck als Lasso-Form um (x0,y0)–(x1,y1). */
const umkreisen = (x0: number, y0: number, x1: number, y1: number): [number, number][] => [
  [x0, y0],
  [x1, y0],
  [x1, y1],
  [x0, y1],
  [x0, y0 + 2],
];

/** Deckkraft im gespeicherten Bild der A4-Seite an einer Stelle (Anteile 0..1) – das Maximum ringsum. */
async function strichBei(page: Page, fx: number, fy: number): Promise<number> {
  return page.evaluate(
    async ({ key, fx, fy }) => {
      const daten = localStorage.getItem(key);
      if (!daten) return 0;
      const img = new Image();
      img.src = daten;
      await img.decode();
      const c = document.createElement('canvas');
      c.width = img.width;
      c.height = img.height;
      const ctx = c.getContext('2d')!;
      ctx.drawImage(img, 0, 0);
      const x = Math.round(fx * c.width);
      const y = Math.round(fy * c.height);
      const d = ctx.getImageData(x - 3, y - 3, 7, 7).data;
      let max = 0;
      for (let i = 3; i < d.length; i += 4) max = Math.max(max, d[i]);
      return max;
    },
    { key: SEITE, fx, fy },
  );
}

/**
 * In welcher Höhe (Anteil 0..1) das gespeicherte Bild der A4-Seite bei `fx` einen Strich hat – die Mitte der deckenden
 * Zeilen, −1 ohne Strich. Seit OS2 hat die Rolle zwischen den Teilen mehr Luft als A4: Wo ein Strich auf der Rolle
 * landet, liegt auf A4 weiter oben. Die Tests messen deshalb, wo er auf A4 steht, und prüfen die Bewegung von dort.
 */
async function strichZeile(page: Page, fx: number): Promise<number> {
  return page.evaluate(
    async ({ key, fx }) => {
      const daten = localStorage.getItem(key);
      if (!daten) return -1;
      const img = new Image();
      img.src = daten;
      await img.decode();
      const c = document.createElement('canvas');
      c.width = img.width;
      c.height = img.height;
      const ctx = c.getContext('2d')!;
      ctx.drawImage(img, 0, 0);
      const d = ctx.getImageData(Math.round(fx * c.width), 0, 1, c.height).data;
      const zeilen: number[] = [];
      for (let y = 0; y < c.height; y++) if (d[y * 4 + 3] > 100) zeilen.push(y);
      if (zeilen.length === 0) return -1;
      return (zeilen[0] + zeilen[zeilen.length - 1]) / 2 / c.height;
    },
    { key: SEITE, fx },
  );
}

test.describe('Blättern', () => {
  test.use({ viewport: { width: 390, height: 760 } });

  test('einkreisen, verschieben, ablegen – und Rückgängig holt es zurück', async ({ page }) => {
    await vorbereiten(page, 'blaettern');
    await oeffneWerkzeug(page, 'Anmerken');
    const anno = page.locator('canvas[class*="annoCanvas"]').nth(1);
    await expect(anno).toBeVisible({ timeout: 30_000 });
    const b = (await anno.boundingBox())!;
    const anteil = (x: number, y: number) => [(x - b.x) / b.width, (y - b.y) / b.height] as const;

    // Ein Strich, dann das Lasso drumherum.
    const y = b.y + b.height * 0.3;
    await zug(page, [
      [b.x + 80, y],
      [b.x + 180, y],
    ]);
    await expect.poll(() => strichBei(page, ...anteil(b.x + 130, y))).toBeGreaterThan(100);
    await page.getByRole('button', { name: 'Lasso', exact: true }).click();
    await zug(page, umkreisen(b.x + 60, y - 20, b.x + 200, y + 20));
    const auswahl = page.getByTestId('lasso-auswahl');
    await expect(auswahl).toBeVisible();

    // Im Rahmen 100 px nach unten ziehen, daneben tippen = ablegen.
    await zug(page, [
      [b.x + 130, y],
      [b.x + 130, y + 50],
      [b.x + 130, y + 100],
    ]);
    await page.mouse.click(b.x + 20, b.y + b.height - 20);
    await expect(auswahl).toHaveCount(0);

    await expect.poll(() => strichBei(page, ...anteil(b.x + 130, y + 100))).toBeGreaterThan(100);
    expect(await strichBei(page, ...anteil(b.x + 130, y))).toBe(0);

    // EIN Schritt zurück: der Strich steht wieder oben – nicht doppelt, nicht weg.
    await page.getByRole('button', { name: 'Rückgängig' }).click();
    await expect.poll(() => strichBei(page, ...anteil(b.x + 130, y))).toBeGreaterThan(100);
    expect(await strichBei(page, ...anteil(b.x + 130, y + 100))).toBe(0);
  });

  // Schwesterstelle zum Rücksprung auf der Rolle (23.12.2026): beim Blättern bleibt die Anmerkungs-Leinwand dieselbe.
  test('verschoben und gleich beendet: in keinem Bild an der alten Stelle, in jedem an der neuen', async ({
    page,
  }) => {
    await vorbereiten(page, 'blaettern');
    await oeffneWerkzeug(page, 'Anmerken');
    const anno = page.locator('canvas[class*="annoCanvas"]').nth(1);
    await expect(anno).toBeVisible({ timeout: 30_000 });
    const b = (await anno.boundingBox())!;
    const y = b.y + b.height * 0.3;
    await zug(page, [
      [b.x + 80, y],
      [b.x + 180, y],
    ]);
    await page.getByRole('button', { name: 'Lasso', exact: true }).click();
    await zug(page, umkreisen(b.x + 60, y - 20, b.x + 200, y + 20));
    await expect(page.getByTestId('lasso-auswahl')).toBeVisible();
    await zug(page, [
      [b.x + 130, y],
      [b.x + 130, y + 50],
      [b.x + 130, y + 100],
    ]);
    await page.getByRole('button', { name: 'Anmerken beenden' }).click();
    const bilder = await page.evaluate(
      async (pt) => {
        /** Etwas Farbiges an der Stelle – auf irgendeiner Leinwand dort (Seite, Anmerkungen, Auswahl). */
        const farbig = (x: number, yy: number) =>
          [...document.querySelectorAll('canvas')].some((c) => {
            const r = c.getBoundingClientRect();
            if (!c.width || !r.width || x < r.left || x > r.right || yy < r.top || yy > r.bottom)
              return false;
            const sx = c.width / r.width;
            const d = c
              .getContext('2d')!
              .getImageData(
                Math.round((x - r.left) * sx),
                Math.round((yy - r.top) * sx),
                1,
                1,
              ).data;
            return d[3] > 50 && Math.max(d[0], d[1], d[2]) - Math.min(d[0], d[1], d[2]) > 60;
          });
        let alt = 0;
        let neuFehlt = 0;
        for (let i = 0; i < 60; i++) {
          await new Promise((r) => requestAnimationFrame(() => r(null)));
          if (farbig(pt.x, pt.alt)) alt++;
          if (!farbig(pt.x, pt.neu)) neuFehlt++;
        }
        return { alt, neuFehlt };
      },
      { x: b.x + 130, alt: y, neu: y + 100 },
    );
    expect(bilder).toEqual({ alt: 0, neuFehlt: 0 });
  });

  test('der Griff vergrößert – Strich und Text gleichmäßig', async ({ page }) => {
    await vorbereiten(page, 'blaettern', [
      { id: 7, fx: 0.5, fy: 0.5, text: 'Bass!', color: '#d92d20', sizeCqh: 2 },
    ]);
    await oeffneWerkzeug(page, 'Anmerken');
    const anno = page.locator('canvas[class*="annoCanvas"]').nth(1);
    await expect(anno).toBeVisible({ timeout: 30_000 });
    const b = (await anno.boundingBox())!;
    const mx = b.x + b.width * 0.5;
    const my = b.y + b.height * 0.5;
    const anteil = (x: number, y: number) => [(x - b.x) / b.width, (y - b.y) / b.height] as const;
    // Ein kurzer Strich unter dem Text.
    await zug(page, [
      [mx - 50, my + 10],
      [mx - 20, my + 10],
    ]);
    await expect.poll(() => strichBei(page, ...anteil(mx - 35, my + 10))).toBeGreaterThan(100);

    await page.getByRole('button', { name: 'Lasso', exact: true }).click();
    await zug(page, umkreisen(mx - 60, my - 30, mx + 60, my + 30));
    const griff = page.getByTestId('lasso-griff');
    await expect(griff).toBeVisible();
    const g = (await griff.boundingBox())!;
    // Rahmen 120 px breit → 120 px nach rechts = doppelt so groß.
    await zug(page, [
      [g.x + g.width / 2, g.y + g.height / 2],
      [g.x + g.width / 2 + 120, g.y + g.height / 2],
    ]);
    // Werkzeug wechseln legt ebenfalls ab.
    await page.getByRole('button', { name: 'Stift' }).click();
    await expect(page.getByTestId('lasso-auswahl')).toHaveCount(0);

    const texte = await page.evaluate(
      (k) => JSON.parse(localStorage.getItem(`${k}_text`)!) as { sizeCqh: number; fx: number }[],
      SEITE,
    );
    expect(texte).toHaveLength(1);
    expect(texte[0].sizeCqh).toBeCloseTo(4, 0);
    // Die Mitte der Auswahl wandert mit: vom linken oberen Eck aus vergrößert.
    expect(texte[0].fx).toBeGreaterThan(0.55);
    // Der Strich ebenso – gespeichert, obwohl erst der Werkzeugwechsel ihn abgelegt hat:
    // (mx−35 | my+10) liegt 25 | 40 px vom Eck (mx−60 | my−30) entfernt, verdoppelt 50 | 80.
    await expect.poll(() => strichBei(page, ...anteil(mx - 10, my + 50))).toBeGreaterThan(100);
    expect(await strichBei(page, ...anteil(mx - 35, my + 10))).toBe(0);
  });
});

/** Wie viele Striche das gespeicherte Bild der A4-Seite bei `fx` übereinander hat – ihre Mitten (Anteil der Höhe). */
async function strichMitten(page: Page, fx: number): Promise<number[]> {
  return page.evaluate(
    async ({ key, fx }) => {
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
      const d = ctx.getImageData(Math.round(fx * c.width), 0, 1, c.height).data;
      const mitten: number[] = [];
      let von = -1;
      for (let y = 0; y <= c.height; y++) {
        const da = y < c.height && d[y * 4 + 3] > 100;
        if (da && von < 0) von = y;
        if (!da && von >= 0) {
          mitten.push((von + y - 1) / 2 / c.height);
          von = -1;
        }
      }
      return mitten;
    },
    { key: SEITE, fx },
  );
}

/** Das „⋯“ der Auswahl öffnen und einen Eintrag wählen (LM1). */
async function auswahlMenue(page: Page, eintrag: 'Duplizieren' | 'Löschen') {
  await page.getByRole('button', { name: 'Menü der Auswahl' }).click();
  await page.getByRole('menuitem', { name: eintrag }).click();
}

test.describe('Menü der Auswahl beim Blättern (LM1)', () => {
  test.use({ viewport: { width: 390, height: 760 } });

  /** Ein Strich von x = 80 bis 180 auf 30 % Höhe, mit dem Lasso ausgewählt. */
  async function strichAusgewaehlt(page: Page) {
    await vorbereiten(page, 'blaettern', [
      { id: 7, fx: 0.3, fy: 0.32, text: 'Bass!', color: '#d92d20', sizeCqh: 1.5 },
    ]);
    await oeffneWerkzeug(page, 'Anmerken');
    const anno = page.locator('canvas[class*="annoCanvas"]').nth(1);
    await expect(anno).toBeVisible({ timeout: 30_000 });
    const b = (await anno.boundingBox())!;
    const y = b.y + b.height * 0.3;
    await zug(page, [
      [b.x + 80, y],
      [b.x + 180, y],
    ]);
    const fx = 130 / b.width;
    await expect.poll(() => strichMitten(page, fx)).toHaveLength(1);
    await page.getByRole('button', { name: 'Lasso', exact: true }).click();
    await zug(page, umkreisen(b.x + 60, y - 20, b.x + 200, y + 30));
    await expect(page.getByTestId('lasso-auswahl')).toBeVisible();
    return { b, y, fx };
  }
  const texte = (page: Page) =>
    page.evaluate(
      (k) => JSON.parse(localStorage.getItem(`${k}_text`) ?? '[]') as { id: number; fy: number }[],
      SEITE,
    );

  test('Löschen: Strich und Text sind weg, ein Rückgängig holt beide zurück', async ({ page }) => {
    const { fx } = await strichAusgewaehlt(page);
    await auswahlMenue(page, 'Löschen');
    await expect(page.getByTestId('lasso-auswahl')).toHaveCount(0);
    await expect.poll(() => strichMitten(page, fx)).toHaveLength(0);
    expect(await texte(page)).toHaveLength(0);
    await page.getByRole('button', { name: 'Rückgängig' }).click();
    await expect.poll(() => strichMitten(page, fx)).toHaveLength(1);
    expect(await texte(page)).toHaveLength(1);
  });

  test('Duplizieren: die Kopie liegt daneben und ist ausgewählt, beides gespeichert – ein Schritt', async ({
    page,
  }) => {
    const { b, y, fx } = await strichAusgewaehlt(page);
    const [oben] = await strichMitten(page, fx);
    await auswahlMenue(page, 'Duplizieren');
    // Unbewegt abgelegt: Original und Kopie stehen da, vier Hundertstel der Breite auseinander.
    await expect(page.getByTestId('lasso-auswahl')).toBeVisible();
    await page.mouse.click(b.x + 20, b.y + b.height - 20);
    await expect(page.getByTestId('lasso-auswahl')).toHaveCount(0);
    await expect.poll(() => strichMitten(page, fx)).toHaveLength(2);
    const zwei = await strichMitten(page, fx);
    expect(zwei[0]).toBeCloseTo(oben, 2);
    expect(zwei[1] - zwei[0]).toBeCloseTo((0.04 * b.width) / b.height, 2);
    const t = await texte(page);
    expect(new Set(t.map((x) => x.id)).size).toBe(2);

    await page.getByRole('button', { name: 'Rückgängig' }).click();
    await expect.poll(() => strichMitten(page, fx)).toHaveLength(1);
    expect((await strichMitten(page, fx))[0]).toBeCloseTo(oben, 2);
    expect(await texte(page)).toHaveLength(1);

    // Noch einmal, diesmal die Kopie weggezogen: Das Original bleibt stehen.
    await zug(page, umkreisen(b.x + 60, y - 20, b.x + 200, y + 30));
    await auswahlMenue(page, 'Duplizieren');
    await zug(page, [
      [b.x + 130, y + 10],
      [b.x + 130, y + 60],
      [b.x + 130, y + 110],
    ]);
    await page.getByRole('button', { name: 'Stift' }).click();
    await expect.poll(() => strichMitten(page, fx)).toHaveLength(2);
    const gezogen = await strichMitten(page, fx);
    expect(gezogen[0]).toBeCloseTo(oben, 2);
    expect(gezogen[1] - gezogen[0]).toBeCloseTo((100 + 0.04 * b.width) / b.height, 2);
  });

  test('die Kopie gelöscht: Rückgängig holt sie wieder, das zweite nimmt das Duplizieren zurück', async ({
    page,
  }) => {
    const { fx } = await strichAusgewaehlt(page);
    await auswahlMenue(page, 'Duplizieren');
    await auswahlMenue(page, 'Löschen');
    await expect.poll(() => strichMitten(page, fx)).toHaveLength(1);
    await page.getByRole('button', { name: 'Rückgängig' }).click();
    await expect.poll(() => strichMitten(page, fx)).toHaveLength(2);
    await page.getByRole('button', { name: 'Rückgängig' }).click();
    await expect.poll(() => strichMitten(page, fx)).toHaveLength(1);
  });

  test('beim Ziehen verschwindet „⋯“, am rechten Rand klappt das Menü ins Bild', async ({
    page,
  }) => {
    const { b, y } = await strichAusgewaehlt(page);
    const knopf = page.getByRole('button', { name: 'Menü der Auswahl' });
    await page.mouse.move(b.x + 130, y);
    await page.mouse.down();
    await page.mouse.move(b.x + 200, y + 5);
    await page.mouse.move(b.x + 280, y + 5);
    await expect(knopf).toHaveCount(0);
    await page.mouse.up();
    await knopf.click();
    // Die Ecke läge unter der Werkzeugleiste – der Knopf weicht aus und bleibt ganz zu sehen.
    const k = (await knopf.boundingBox())!;
    const leiste = (await page.getByRole('button', { name: 'Lasso', exact: true }).boundingBox())!;
    expect(k.x + k.width).toBeLessThanOrEqual(leiste.x);
    const menue = (await page.getByRole('menu').boundingBox())!;
    expect(menue.x).toBeGreaterThanOrEqual(0);
    expect(menue.x + menue.width).toBeLessThanOrEqual(390);
  });

  test('erstes Mal, Rahmen bis unter die Werkzeugleiste: nach „Verstanden“ ist „⋯“ zu treffen', async ({
    page,
  }) => {
    await vorbereiten(
      page,
      'blaettern',
      undefined,
      1,
      TOUREN.filter((t) => t !== HINT_LASSO_MENUE),
    );
    await oeffneWerkzeug(page, 'Anmerken');
    const anno = page.locator('canvas[class*="annoCanvas"]').nth(1);
    await expect(anno).toBeVisible({ timeout: 30_000 });
    const b = (await anno.boundingBox())!;
    const y = b.y + b.height * 0.3;
    await zug(page, [
      [b.x + 80, y],
      [b.x + 180, y],
    ]);
    await page.getByRole('button', { name: 'Lasso', exact: true }).click();
    await zug(page, umkreisen(b.x + 60, y - 20, b.x + 345, y + 30));
    // Die Ecke des Rahmens liegt unter der Leiste – der Knopf ist ausgewichen, und der Hinweis zeigt auf IHN.
    const leiste = (await page.getByRole('button', { name: 'Stift' }).boundingBox())!;
    const rahmen = (await page.getByTestId('lasso-auswahl').boundingBox())!;
    expect(rahmen.x + rahmen.width).toBeGreaterThan(leiste.x);
    const loch = (await page.locator('[role="dialog"] [class*="hole"]').boundingBox())!;
    await page.getByRole('button', { name: 'Verstanden' }).click();
    const knopf = page.getByRole('button', { name: 'Menü der Auswahl' });
    const k = (await knopf.boundingBox())!;
    const getroffen = await page.evaluate(
      ([x, y]) => document.elementFromPoint(x, y)?.closest('button')?.getAttribute('aria-label'),
      [k.x + k.width / 2, k.y + k.height / 2],
    );
    expect(getroffen).toBe('Menü der Auswahl');
    expect(Math.abs(loch.x + loch.width / 2 - (k.x + k.width / 2))).toBeLessThan(3);
  });
});

test.describe('Menü der Auswahl auf der Rolle (LM1)', () => {
  test.use({ viewport: { width: 390, height: 420 } });

  async function strichAusgewaehlt(page: Page, spalten: 1 | 2) {
    await vorbereiten(page, 'scrollen', undefined, spalten);
    await oeffneWerkzeug(page, 'Anmerken');
    const malen = page.getByTestId('rollen-malen');
    await expect(malen).toBeVisible({ timeout: 30_000 });
    const b = (await malen.boundingBox())!;
    const y = b.y + 110;
    await zug(page, [
      [b.x + 80, y],
      [b.x + 160, y],
    ]);
    const fx = 120 / b.width;
    await expect.poll(() => strichMitten(page, fx), { timeout: 5_000 }).toHaveLength(1);
    await page.getByRole('button', { name: 'Lasso', exact: true }).click();
    await zug(page, umkreisen(b.x + 65, y - 12, b.x + 175, y + 12));
    await expect(page.getByTestId('lasso-auswahl')).toBeVisible();
    return { malen, b, y, fx };
  }

  test('Duplizieren und Löschen kommen auf der A4-Seite an, Rückgängig ebenso', async ({
    page,
  }) => {
    const { b, y, fx } = await strichAusgewaehlt(page, 1);
    const [erster] = await strichMitten(page, fx);
    await auswahlMenue(page, 'Duplizieren');
    await page.mouse.click(b.x + 30, y + 70);
    await expect(page.getByTestId('lasso-auswahl')).toHaveCount(0);
    await expect.poll(() => strichMitten(page, fx), { timeout: 5_000 }).toHaveLength(2);
    const zwei = await strichMitten(page, fx);
    expect(Math.min(...zwei.map((m) => Math.abs(m - erster)))).toBeLessThan(0.003);
    // 4 % der Seitenbreite, in mm auf A4.
    expect((zwei[1] - zwei[0]) * 297).toBeCloseTo(0.04 * 210, 0);
    await page.getByRole('button', { name: 'Rückgängig' }).click();
    await expect.poll(() => strichMitten(page, fx), { timeout: 5_000 }).toHaveLength(1);

    await zug(page, umkreisen(b.x + 65, y - 12, b.x + 175, y + 12));
    await auswahlMenue(page, 'Löschen');
    await expect.poll(() => strichMitten(page, fx), { timeout: 5_000 }).toHaveLength(0);
    await page.getByRole('button', { name: 'Rückgängig' }).click();
    await expect.poll(() => strichMitten(page, fx), { timeout: 5_000 }).toHaveLength(1);
  });

  test('Kopie neben den Streifen geschoben (2 Spalten): Hinweis, und mit Stift aus geht nichts verloren', async ({
    page,
  }) => {
    const { malen, b, y, fx } = await strichAusgewaehlt(page, 2);
    await auswahlMenue(page, 'Duplizieren');
    await zug(page, [
      [b.x + 120, y],
      [b.x + 200, y],
      [b.x + 270, y],
    ]);
    await page.mouse.click(b.x + 30, y + 40);
    await expect(page.getByText('Hier wird nichts gespeichert')).toBeVisible();
    // Von dort geht auch kein weiteres Duplizieren – erst muss sie stehen dürfen.
    await auswahlMenue(page, 'Duplizieren');
    await expect(page.getByText('Hier wird nichts gespeichert')).toBeVisible();
    await page.getByRole('button', { name: 'Anmerken beenden' }).click();
    await expect(malen).toHaveCount(0);
    await expect.poll(() => strichMitten(page, fx), { timeout: 5_000 }).toHaveLength(2);
  });
});

test.describe('Rolle', () => {
  test.use({ viewport: { width: 390, height: 420 } });

  test('auf der Rolle verschoben – gespeichert auf der A4-Seite an der neuen Stelle', async ({
    page,
  }) => {
    await vorbereiten(page, 'scrollen');
    await oeffneWerkzeug(page, 'Anmerken');
    const malen = page.getByTestId('rollen-malen');
    await expect(malen).toBeVisible({ timeout: 30_000 });
    const b = (await malen.boundingBox())!;
    const fx = 130 / b.width;
    // Auf dem Text von Vers 1 (in der Luft zwischen den Teilen ginge der Strich verloren, OS2).
    const y = b.y + 110;
    await zug(page, [
      [b.x + 80, y],
      [b.x + 180, y],
    ]);
    await expect.poll(() => strichZeile(page, fx), { timeout: 5_000 }).toBeGreaterThan(0);
    const fy0 = await strichZeile(page, fx);

    await page.getByRole('button', { name: 'Lasso', exact: true }).click();
    await zug(page, umkreisen(b.x + 60, y - 15, b.x + 200, y + 15));
    await expect(page.getByTestId('lasso-auswahl')).toBeVisible();
    // 15 px nach oben – im selben Teil; 30 nach unten läge seit OS2 in der Luft darunter (dort sperrt das Ablegen).
    await zug(page, [
      [b.x + 130, y],
      [b.x + 130, y - 8],
      [b.x + 130, y - 15],
    ]);
    await page.mouse.click(b.x + 30, y + 70);
    await expect(page.getByTestId('lasso-auswahl')).toHaveCount(0);

    // 15 px höher auf der Rolle = so viele mm höher auf A4 (derselbe Teil), an der alten Stelle nichts.
    const fy1 = fy0 - (15 * 210) / b.width / 297;
    await expect.poll(() => strichBei(page, fx, fy1), { timeout: 5_000 }).toBeGreaterThan(100);
    expect(await strichBei(page, fx, fy0)).toBe(0);
  });

  test('ein Text unter dem letzten Teil lässt sich greifen und zurechtrücken', async ({ page }) => {
    await vorbereiten(page, 'scrollen');
    // Knapp über dem Ende der ersten Rolle: auf A4 Leerraum unter dem letzten Teil – auf der Rolle steht er
    // genauso darunter (#626).
    const rolle = (await page.getByTestId('scroll-deck').locator('canvas').first().boundingBox())!;
    const hoeheMm = (rolle.height * 210) / rolle.width;
    await page.evaluate(
      ({ k, fy }) =>
        localStorage.setItem(
          `${k}_text`,
          JSON.stringify([
            { id: 3, fx: 0.5, fy, text: 'Schluss!', color: '#d92d20', sizeCqh: 1.2 },
          ]),
        ),
      { k: SEITE, fy: (hoeheMm - 4) / 297 },
    );
    await page.reload();
    await expect(page.getByRole('button', { name: /^(Werkzeuge|Anmerken)$/ }).first()).toBeVisible({
      timeout: 30_000,
    });
    await oeffneWerkzeug(page, 'Anmerken');
    const malen = page.getByTestId('rollen-malen');
    await expect(malen).toBeVisible({ timeout: 30_000 });
    const text = page.getByTestId('scroll-deck').getByText('Schluss!');
    await text.scrollIntoViewIfNeeded();
    const vorher = await page.evaluate(
      (k) => JSON.parse(localStorage.getItem(`${k}_text`)!)[0].fy as number,
      SEITE,
    );
    const t = (await text.boundingBox())!;
    const m = (await malen.boundingBox())!;
    // Er steht auf der Rolle, auf der gemalt wird – sonst prüfte der Test die falsche.
    expect(t.y).toBeGreaterThan(m.y);
    expect(t.y + t.height).toBeLessThan(m.y + m.height);

    await page.getByRole('button', { name: 'Lasso', exact: true }).click();
    const cx = t.x + t.width / 2;
    const cy = t.y + t.height / 2;
    await zug(page, umkreisen(cx - 50, cy - 10, cx + 50, cy + 10));
    await expect(page.getByTestId('lasso-auswahl')).toBeVisible();
    await zug(page, [
      [cx, cy],
      [cx, cy - 40],
      [cx, cy - 80],
    ]);
    await page.mouse.click(m.x + 20, cy - 110);
    await expect(page.getByTestId('lasso-auswahl')).toHaveCount(0);

    // Genau einmal gespeichert – nicht in der Lücke geblieben und zusätzlich im Teil.
    await expect
      .poll(() =>
        page.evaluate((k) => {
          const alle = JSON.parse(localStorage.getItem(`${k}_text`) ?? '[]') as { text: string }[];
          return alle.filter((x) => x.text === 'Schluss!').length;
        }, SEITE),
      )
      .toBe(1);
    const nachher = await page.evaluate(
      (k) => JSON.parse(localStorage.getItem(`${k}_text`)!)[0].fy as number,
      SEITE,
    );
    // 80 px nach oben auf der Rolle = so viele mm weiter oben auf A4.
    expect((vorher - nachher) * 297).toBeCloseTo((80 * 210) / m.width, 0);

    // Rückgängig: wieder an der Stelle, an der die Rolle ihn vorher zeigte – aber nicht verloren.
    await page.getByRole('button', { name: 'Rückgängig' }).click();
    await expect
      .poll(() =>
        page.evaluate((k) => {
          const alle = JSON.parse(localStorage.getItem(`${k}_text`) ?? '[]') as { text: string }[];
          return alle.filter((x) => x.text === 'Schluss!').length;
        }, SEITE),
      )
      .toBe(1);
    await expect(page.getByTestId('scroll-deck').getByText('Schluss!')).toBeVisible();
  });

  test('neben den Streifen geschoben (2 Spalten): Hinweis statt Verlust – Rückgängig lässt den Strich, wo er war', async ({
    page,
  }) => {
    await vorbereiten(page, 'scrollen', undefined, 2);
    await oeffneWerkzeug(page, 'Anmerken');
    const malen = page.getByTestId('rollen-malen');
    await expect(malen).toBeVisible({ timeout: 30_000 });
    const b = (await malen.boundingBox())!;
    const fx = 130 / b.width;
    const y = b.y + 110;
    await zug(page, [
      [b.x + 80, y],
      [b.x + 180, y],
    ]);
    await expect.poll(() => strichZeile(page, fx), { timeout: 5_000 }).toBeGreaterThan(0);
    const fy0 = await strichZeile(page, fx);

    await page.getByRole('button', { name: 'Lasso', exact: true }).click();
    await zug(page, umkreisen(b.x + 60, y - 15, b.x + 200, y + 15));
    await expect(page.getByTestId('lasso-auswahl')).toBeVisible();
    // Nach rechts, über den Rand des schmalen Streifens hinaus – dort gibt es keine A4-Stelle.
    await zug(page, [
      [b.x + 130, y],
      [b.x + 200, y],
      [b.x + 270, y],
    ]);
    await page.mouse.click(b.x + 30, y + 40);
    await expect(page.getByText('Hier wird nichts gespeichert')).toBeVisible();
    await expect(page.getByTestId('lasso-auswahl')).toBeVisible();
    // Gesperrt ist die ganze Auswahl (nicht nur oben): der Hinweis bleibt darüber.
    await expect(page.getByText('Hier wird nichts gespeichert')).not.toHaveAttribute('data-unten');

    // Rückgängig legt zwingend ab – zurück an die alte Stelle – und nimmt dann den Lasso-Schritt zurück.
    await page.getByRole('button', { name: 'Rückgängig' }).click();
    await expect(page.getByTestId('lasso-auswahl')).toHaveCount(0);
    await page.waitForTimeout(1_000); // Speichern der Rolle läuft verzögert
    expect(await strichBei(page, fx, fy0)).toBeGreaterThan(100);
  });

  test('oben über den Teil hinaus geschoben: der Hinweis steht UNTER der Auswahl, nicht über der Zielstelle', async ({
    page,
  }) => {
    await vorbereiten(page, 'scrollen');
    await oeffneWerkzeug(page, 'Anmerken');
    const malen = page.getByTestId('rollen-malen');
    await expect(malen).toBeVisible({ timeout: 30_000 });
    const b = (await malen.boundingBox())!;
    const fx = 130 / b.width;
    const y = b.y + 150;
    await zug(page, [
      [b.x + 80, y],
      [b.x + 180, y],
    ]);
    await expect.poll(() => strichZeile(page, fx), { timeout: 5_000 }).toBeGreaterThan(0);

    await page.getByRole('button', { name: 'Lasso', exact: true }).click();
    await zug(page, umkreisen(b.x + 60, y - 15, b.x + 200, y + 15));
    await expect(page.getByTestId('lasso-auswahl')).toBeVisible();
    // Nach oben, bis die obere Kante über den oberen Rand der Rolle hinausragt.
    await zug(page, [
      [b.x + 130, y],
      [b.x + 130, y - 70],
      [b.x + 130, b.y - 20],
    ]);
    await page.mouse.click(b.x + 30, y + 40);
    const hinweis = page.getByText('Hier wird nichts gespeichert');
    await expect(hinweis).toBeVisible();
    await expect(hinweis).toHaveAttribute('data-unten', '');
    const h = (await hinweis.boundingBox())!;
    const r = (await page.getByTestId('lasso-auswahl').boundingBox())!;
    expect(h.y).toBeGreaterThanOrEqual(r.y + r.height);
  });

  test('großer Rahmen, Strich im Teil: abgelegt wird, auch wenn der leere Rand in die Luft darüber ragt', async ({
    page,
  }) => {
    await vorbereiten(page, 'scrollen');
    await oeffneWerkzeug(page, 'Anmerken');
    const malen = page.getByTestId('rollen-malen');
    await expect(malen).toBeVisible({ timeout: 30_000 });
    const b = (await malen.boundingBox())!;
    // Unter jedem Trennbalken liegt Luft (auf A4 gibt es sie nicht), dann der Teil.
    const [balken, naechster] = await Promise.all([
      page.getByTestId('trennbalken').nth(0).boundingBox(),
      page.getByTestId('trennbalken').nth(1).boundingBox(),
    ]);
    // Mitten im Teil zwischen den beiden Balken.
    const y = (balken!.y + naechster!.y) / 2 + 6;
    await zug(page, [
      [b.x + 80, y],
      [b.x + 180, y],
    ]);
    const fx = 130 / b.width;
    await expect.poll(() => strichZeile(page, fx), { timeout: 5_000 }).toBeGreaterThan(0);

    await page.getByRole('button', { name: 'Lasso', exact: true }).click();
    // Die Form beginnt direkt unter dem Balken – in der Luft, wo nichts gespeichert werden kann.
    await zug(page, umkreisen(b.x + 60, balken!.y + balken!.height + 3, b.x + 200, y + 8));
    await expect(page.getByTestId('lasso-auswahl')).toBeVisible();
    await zug(page, [
      [b.x + 130, y],
      [b.x + 145, y + 2],
    ]);
    await page.mouse.click(b.x + 30, y + 30);
    await expect(page.getByTestId('lasso-auswahl')).toHaveCount(0);
    await expect(page.getByText('Hier wird nichts gespeichert')).toHaveCount(0);
  });

  test('ein Strich aus der Lücke am Seitenende (über dem nächsten Teil) lässt sich greifen', async ({
    page,
  }) => {
    // Langes Lied: Seite 1 endet mit einer Lücke, die Rolle zeigt sie über dem sechsten Teil.
    await page.addInitScript((touren: string[]) => {
      for (const t of touren) localStorage.setItem(`worship:onboard-${t}`, '1');
      localStorage.setItem('worship:liedansicht', 'scrollen');
    }, TOUREN);
    await page.goto('/?demo=chart&lied=lang');
    await expect(page.locator('canvas').first()).toBeVisible({ timeout: 30_000 });
    // Ein roter Strich ganz unten auf A4-Seite 1 (287 mm) – dort steht auf A4 nichts.
    await page.evaluate(() => {
      const c = document.createElement('canvas');
      c.width = 1191;
      c.height = 1684;
      const ctx = c.getContext('2d')!;
      ctx.strokeStyle = '#ff0000';
      ctx.lineWidth = 10;
      const mm = c.width / 210;
      ctx.beginPath();
      ctx.moveTo(60 * mm, 287 * mm);
      ctx.lineTo(150 * mm, 287 * mm);
      ctx.stroke();
      localStorage.setItem('worship_docdraw_song999009_a999009_voriginal_0', c.toDataURL());
    });
    await page.reload();
    await expect(page.getByRole('button', { name: /^(Werkzeuge|Anmerken)$/ }).first()).toBeVisible({
      timeout: 30_000,
    });
    await oeffneWerkzeug(page, 'Anmerken');
    await expect(page.getByTestId('rollen-malen')).toBeVisible({ timeout: 30_000 });

    /** Bildschirm-Zeilen, in denen die Anzeige der Rolle bei x = 105 mm Rot zeigt. */
    const rot = () =>
      page.getByTestId('scroll-deck').evaluate((el) => {
        const c = el.querySelector('canvas');
        // Fern vom Bildschirm gibt die Rolle ihre Leinwand frei (0 × 0) – dann ist noch nichts zu lesen.
        if (!c?.height) return [];
        const r = c.getBoundingClientRect();
        const d = c.getContext('2d')!.getImageData(Math.round(c.width / 2), 0, 1, c.height).data;
        const zeilen: number[] = [];
        for (let y = 0; y < c.height; y++) {
          const i = y * 4;
          if (d[i] > 180 && d[i + 1] < 90 && d[i + 2] < 90)
            zeilen.push(r.top + (y * r.height) / c.height);
        }
        return zeilen;
      });
    await expect.poll(async () => (await rot()).length).toBeGreaterThan(0);
    // Hinscrollen: der Strich in die Bildmitte.
    const vorher = await rot();
    await page
      .getByTestId('scroll-deck')
      .evaluate((el, y) => (el.scrollTop += y - window.innerHeight / 2), vorher[0]);
    await expect.poll(async () => Math.round((await rot())[0])).toBeLessThan(260);
    const y = (await rot())[0];
    const b = (await page.getByTestId('rollen-malen').boundingBox())!;
    const xMm = (mm: number) => b.x + (mm * b.width) / 210;

    await page.getByRole('button', { name: 'Lasso', exact: true }).click();
    await zug(page, umkreisen(xMm(50), y - 12, xMm(160), y + 12));
    await expect(page.getByTestId('lasso-auswahl')).toBeVisible();
    await zug(page, [
      [xMm(105), y],
      [xMm(105), y - 15],
      [xMm(105), y - 30],
    ]);
    await page.mouse.click(xMm(20), y + 40);
    await expect(page.getByTestId('lasso-auswahl')).toHaveCount(0);
    await page.getByRole('button', { name: 'Anmerken beenden' }).click();

    // Die Rolle zeigt ihn jetzt 30 px höher – und an der alten Stelle nicht mehr (dort wäre er doppelt,
    // wenn er auf der A4-Seite in der Lücke geblieben wäre).
    await expect
      .poll(async () => {
        const z = await rot();
        return z.length > 0 && z.every((v) => Math.abs(v - (y - 30)) < 8);
      })
      .toBe(true);
  });

  // 23.12.2026 (Alwin, iPad): Kringel mit dem Lasso verschoben, „Anmerken beenden“, während die Auswahl noch schwebte –
  // er sprang kurz an die alte Stelle zurück, bis das Speichern der Rolle durch war.
  test('verschoben und gleich beendet: in keinem Bild an der alten Stelle, in jedem an der neuen', async ({
    page,
  }) => {
    await vorbereiten(page, 'scrollen');
    await oeffneWerkzeug(page, 'Anmerken');
    const malen = page.getByTestId('rollen-malen');
    await expect(malen).toBeVisible({ timeout: 30_000 });
    const b = (await malen.boundingBox())!;
    const y = b.y + 110;
    await zug(page, [
      [b.x + 80, y],
      [b.x + 180, y],
    ]);
    await expect
      .poll(() => strichZeile(page, 130 / b.width), { timeout: 5_000 })
      .toBeGreaterThan(0);
    await page.getByRole('button', { name: 'Lasso', exact: true }).click();
    await zug(page, umkreisen(b.x + 60, y - 15, b.x + 200, y + 15));
    await expect(page.getByTestId('lasso-auswahl')).toBeVisible();
    await zug(page, [
      [b.x + 130, y],
      [b.x + 130, y - 8],
      [b.x + 130, y - 15],
    ]);
    // Die Auswahl schwebt noch – sofort beenden und jedes Bild ansehen.
    await page.getByRole('button', { name: 'Anmerken beenden' }).click();
    const bilder = await page.evaluate(
      async (pt) => {
        const farbig = (x: number, yy: number, c?: HTMLCanvasElement) => {
          if (!c || !c.width) return false;
          const r = c.getBoundingClientRect();
          if (!r.width) return false;
          const sx = c.width / r.width;
          const d = c
            .getContext('2d')!
            .getImageData(Math.round((x - r.left) * sx), Math.round((yy - r.top) * sx), 1, 1).data;
          return d[3] > 50 && Math.max(d[0], d[1], d[2]) - Math.min(d[0], d[1], d[2]) > 60;
        };
        let alt = 0;
        let neuFehlt = 0;
        for (let i = 0; i < 60; i++) {
          await new Promise((r) => requestAnimationFrame(() => r(null)));
          const ebene =
            document.querySelector<HTMLCanvasElement>('[data-testid="rollen-malen"] canvas') ??
            undefined;
          const seite =
            document.querySelector<HTMLCanvasElement>('[data-testid="scroll-deck"] canvas') ??
            undefined;
          if (farbig(pt.x, pt.alt, ebene) || farbig(pt.x, pt.alt, seite)) alt++;
          if (!farbig(pt.x, pt.neu, ebene) && !farbig(pt.x, pt.neu, seite)) neuFehlt++;
        }
        return { alt, neuFehlt };
      },
      { x: b.x + 130, alt: y, neu: y - 15 },
    );
    expect(bilder).toEqual({ alt: 0, neuFehlt: 0 });
    await expect(malen).toHaveCount(0);
  });

  test('neben den Streifen geschoben und Stift aus: zurück an die alte Stelle, nicht verloren', async ({
    page,
  }) => {
    await vorbereiten(page, 'scrollen', undefined, 2);
    await oeffneWerkzeug(page, 'Anmerken');
    const malen = page.getByTestId('rollen-malen');
    await expect(malen).toBeVisible({ timeout: 30_000 });
    const b = (await malen.boundingBox())!;
    const fx = 130 / b.width;
    const y = b.y + 110;
    await zug(page, [
      [b.x + 80, y],
      [b.x + 180, y],
    ]);
    await expect.poll(() => strichZeile(page, fx), { timeout: 5_000 }).toBeGreaterThan(0);
    const fy0 = await strichZeile(page, fx);
    await page.getByRole('button', { name: 'Lasso', exact: true }).click();
    await zug(page, umkreisen(b.x + 60, y - 15, b.x + 200, y + 15));
    await expect(page.getByTestId('lasso-auswahl')).toBeVisible();
    await zug(page, [
      [b.x + 130, y],
      [b.x + 200, y],
      [b.x + 270, y],
    ]);
    // Stift aus, während die Auswahl noch neben dem Streifen schwebt.
    await page.getByRole('button', { name: 'Anmerken beenden' }).click();
    await expect(malen).toHaveCount(0);
    await page.waitForTimeout(1_000); // Speichern der Rolle läuft verzögert
    expect(await strichBei(page, fx, fy0)).toBeGreaterThan(100);
  });

  /** Einen roten Strich quer über die erste A4-Seite des Demo-Lieds legen, bei `yMm`. */
  async function roterStrich(page: Page, yMm: number | number[]) {
    await page.evaluate(
      ({ hoehen, seite }) => {
        const c = document.createElement('canvas');
        c.width = 1191;
        c.height = 1684;
        const ctx = c.getContext('2d')!;
        const mm = c.width / 210;
        ctx.strokeStyle = '#ff0000';
        ctx.lineWidth = 8;
        for (const y of hoehen) {
          ctx.beginPath();
          ctx.moveTo(60 * mm, y * mm);
          ctx.lineTo(150 * mm, y * mm);
          ctx.stroke();
        }
        localStorage.setItem(seite, c.toDataURL());
      },
      { hoehen: typeof yMm === 'number' ? [yMm] : yMm, seite: SEITE },
    );
    await page.reload();
    await expect(page.getByRole('button', { name: /^(Werkzeuge|Anmerken)$/ }).first()).toBeVisible({
      timeout: 30_000,
    });
  }

  /** Bildschirm-Zeilen, in denen die erste Rolle bei x = 105 mm Rot zeigt. */
  async function rotAufDerRolle(page: Page): Promise<number[]> {
    return page.getByTestId('scroll-deck').evaluate((el) => {
      const c = el.querySelector('canvas');
      // Fern vom Bildschirm gibt die Rolle ihre Leinwand frei (0 × 0): `getImageData` würfe, und das bricht auch ein
      // `expect.poll` ab – daran scheiterte der #626-Test in der CI ab und zu im ersten Anlauf.
      if (!c?.height) return [];
      const r = c.getBoundingClientRect();
      const d = c.getContext('2d')!.getImageData(Math.round(c.width / 2), 0, 1, c.height).data;
      const zeilen: number[] = [];
      for (let y = 0; y < c.height; y++) {
        const i = y * 4;
        if (d[i] > 180 && d[i + 1] < 90 && d[i + 2] < 90)
          zeilen.push(r.top + (y * r.height) / c.height);
      }
      return zeilen;
    });
  }

  test('ein Strich unter dem letzten Teil: das Lasso nimmt ihn mit, gespeichert an der neuen Stelle (#626)', async ({
    page,
  }) => {
    await vorbereiten(page, 'scrollen');
    const rolle = (await page.getByTestId('scroll-deck').locator('canvas').first().boundingBox())!;
    // Das Demo-Lied ist kurz: 250 mm auf A4 liegen weit unter dem letzten Teil, die Rolle zeigt den Strich darunter.
    expect((rolle.height * 210) / rolle.width).toBeLessThan(230);
    await roterStrich(page, 250);

    // Wo die Rolle ihn zeigt (die Luft der Rolle schiebt ihn tiefer als 250 mm) – hinscrollen in die Bildmitte.
    // Vor dem Stift: Beim Malen zeigt die Mal-Ebene die Striche, nicht mehr die Rolle.
    await expect.poll(async () => (await rotAufDerRolle(page)).length).toBeGreaterThan(0);
    const vorher = await rotAufDerRolle(page);
    await page
      .getByTestId('scroll-deck')
      .evaluate((el, y) => (el.scrollTop += y - window.innerHeight / 2), vorher[0]);
    await expect.poll(async () => Math.round((await rotAufDerRolle(page))[0])).toBeLessThan(260);
    const z = await rotAufDerRolle(page);
    const y = (z[0] + z[z.length - 1]) / 2;
    await oeffneWerkzeug(page, 'Anmerken');
    await expect(page.getByTestId('rollen-malen')).toBeVisible({ timeout: 30_000 });
    const b = (await page.getByTestId('rollen-malen').boundingBox())!;
    const xMm = (mm: number) => b.x + (mm * b.width) / 210;

    await page.getByRole('button', { name: 'Lasso', exact: true }).click();
    await zug(page, umkreisen(xMm(50), y - 6, xMm(160), y + 6));
    await expect(page.getByTestId('lasso-auswahl')).toBeVisible();
    await zug(page, [
      [xMm(105), y],
      [xMm(105), y - 15],
      [xMm(105), y - 30],
    ]);
    await page.mouse.click(xMm(20), y + 40);
    await expect(page.getByTestId('lasso-auswahl')).toHaveCount(0);
    await page.getByRole('button', { name: 'Anmerken beenden' }).click();
    // 30 px höher auf der Rolle = so viele mm höher auf A4; an der alten Stelle nichts mehr.
    const neuMm = 250 - (30 * 210) / b.width;
    await expect
      .poll(() => strichBei(page, 0.5, neuMm / 297), { timeout: 5_000 })
      .toBeGreaterThan(100);
    expect(await strichBei(page, 0.5, 250 / 297)).toBe(0);
  });

  test('ein Strich weit unten auf der A4-Seite: die Rolle wächst, er steht so weit unter dem Lied wie auf A4 (#626)', async ({
    page,
  }) => {
    await vorbereiten(page, 'scrollen');
    const canvas = page.getByTestId('scroll-deck').locator('canvas').first();
    const vorher = (await canvas.boundingBox())!;
    const liedMm = (vorher.height * 210) / vorher.width;
    // 260 und 270 mm: weit hinter dem Ende der Rolle (das Demo-Lied ist kurz).
    expect(liedMm).toBeLessThan(250);
    await roterStrich(page, [260, 270]);
    /** Wo (mm von oben) die Rolle bei x = 105 mm rote Striche zeigt – je Strich die Oberkante. */
    const rotMm = () =>
      canvas.evaluate((c: HTMLCanvasElement) => {
        if (!c.height) return [];
        const d = c.getContext('2d')!.getImageData(Math.round(c.width / 2), 0, 1, c.height).data;
        const kanten: number[] = [];
        let davor = false;
        for (let y = 0; y < c.height; y++) {
          const i = y * 4;
          const rot = d[i] > 180 && d[i + 1] < 90 && d[i + 2] < 90;
          if (rot && !davor) kanten.push((y * 210) / c.width);
          davor = rot;
        }
        return kanten;
      });
    await expect.poll(async () => (await rotMm()).length, { timeout: 10_000 }).toBe(2);
    const [oben, unten] = await rotMm();
    // Unter dem Lied ist die Rolle nur verschoben, nicht gestaucht: Die beiden Striche stehen 10 mm auseinander wie
    // auf A4. Darüber hat die Rolle mehr Luft zwischen den Teilen (OS2) – sie stehen also tiefer als auf A4.
    expect(unten - oben).toBeCloseTo(10, 0);
    expect(oben).toBeGreaterThan(260 - 0.7);
    // Die Rolle ist mitgewachsen.
    const nachher = (await canvas.boundingBox())!;
    expect((nachher.height * 210) / nachher.width).toBeGreaterThan(unten);
  });
});
