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

/** Ein Strich auf der Seite: senkrechte Mitte und waagerechte Ausdehnung, alles als Anteil 0..1. */
interface Strich {
  y: number;
  x0: number;
  x1: number;
}

/**
 * Alle Striche einer Seite, von oben nach unten – je ein Band aus deckenden Zeilen (Lücke > 3 Bildpunkte trennt). So
 * wird ein Strich gefunden, wo immer er steht: Seit N7b wandert er mit seinem Wort auch waagerecht.
 */
async function striche(page: Page, sichtbar = false, key = SEITE, ebene = 1): Promise<Strich[]> {
  return page.evaluate(
    async ({ key, sichtbar, ebene }) => {
      const c = document.createElement('canvas');
      const ctx = c.getContext('2d')!;
      if (sichtbar) {
        // Je Seite zwei Leinwände: [0] die angesehene fremde Ebene, [1] die eigene.
        const el = document.querySelectorAll<HTMLCanvasElement>('canvas[class*="annoCanvas"]')[
          ebene
        ];
        if (!el) return [];
        c.width = el.width;
        c.height = el.height;
        ctx.drawImage(el, 0, 0);
      } else {
        const daten = localStorage.getItem(key);
        if (!daten) return [];
        const img = new Image();
        img.src = daten;
        await img.decode();
        c.width = img.width;
        c.height = img.height;
        ctx.drawImage(img, 0, 0);
      }
      const d = ctx.getImageData(0, 0, c.width, c.height).data;
      const out: { y: number; x0: number; x1: number }[] = [];
      let band: { y0: number; y1: number; x0: number; x1: number } | null = null;
      const schliessen = () => {
        if (band)
          out.push({
            y: (band.y0 + band.y1) / 2 / c.height,
            x0: band.x0 / c.width,
            x1: band.x1 / c.width,
          });
        band = null;
      };
      for (let y = 0; y < c.height; y++) {
        let x0 = -1;
        let x1 = -1;
        for (let x = 0; x < c.width; x++)
          if (d[(y * c.width + x) * 4 + 3] > 100) {
            if (x0 < 0) x0 = x;
            x1 = x;
          }
        if (x0 < 0) {
          if (band && y - band.y1 > 3) schliessen();
          continue;
        }
        if (!band) band = { y0: y, y1: y, x0, x1 };
        else {
          band.y1 = y;
          band.x0 = Math.min(band.x0, x0);
          band.x1 = Math.max(band.x1, x1);
        }
      }
      schliessen();
      return out;
    },
    { key, sichtbar, ebene },
  );
}

/**
 * Wo auf der Seite Text steht: die Mitten der ersten Zeilen des Blatts (dunkle Bänder der Seiten-Leinwand), als Anteil.
 * Daran ist zu sehen, in welchem Satz das Blatt gerade steht.
 */
async function zeilenProfil(page: Page): Promise<number[]> {
  return page.evaluate(() => {
    const el = document.querySelector<HTMLCanvasElement>('canvas[class*="contentCanvas"]');
    if (!el) return [];
    const d = el.getContext('2d')!.getImageData(0, 0, el.width, el.height).data;
    const out: number[] = [];
    let y0 = -1;
    for (let y = 0; y < el.height && out.length < 6; y++) {
      let dunkel = false;
      for (let x = 0; x < el.width; x += 2) {
        const i = (y * el.width + x) * 4;
        if (d[i] + d[i + 1] + d[i + 2] < 200) {
          dunkel = true;
          break;
        }
      }
      if (dunkel && y0 < 0) y0 = y;
      if (!dunkel && y0 >= 0) {
        out.push(Math.round(((y0 + y) / 2 / el.height) * 1000) / 1000);
        y0 = -1;
      }
    }
    return out;
  });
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
    await expect.poll(async () => (await striche(page)).length).toBe(1);
    const [vorher] = await striche(page);
    const lageVorher = await page.evaluate((k) => localStorage.getItem(k), LAGE);
    expect(lageVorher).not.toBeNull();

    // Schrift größer, neu laden.
    await page.evaluate((k) => localStorage.setItem(k, '28'), SCHRIFT);
    await page.reload();
    await blattDa(page);
    await oeffneWerkzeug(page, 'Anmerken');
    await expect(anno).toBeVisible({ timeout: 30_000 });
    const gespeichert = await anmerkungenImGeraet(page);

    // Zu sehen ist der Strich genau einmal: weiter unten (sein Teil beginnt tiefer), weiter rechts (an seinem Wort, das
    // mit der Schrift breiter wird) und mit der Schrift gewachsen (28/20).
    await expect
      .poll(async () => (await striche(page, true)).map((s) => s.y), { timeout: 10_000 })
      .toEqual([expect.any(Number)]);
    await expect
      .poll(async () => (await striche(page, true))[0].y)
      .toBeGreaterThan(vorher.y + 0.01);
    const [angezeigt] = await striche(page, true);
    expect(angezeigt.x0).toBeGreaterThan(vorher.x0 + 0.01);
    expect((angezeigt.x1 - angezeigt.x0) / (vorher.x1 - vorher.x0)).toBeGreaterThan(1.25);
    // Nur angezeigt: Im Gerät hat sich nichts geändert.
    expect(await anmerkungenImGeraet(page)).toEqual(gespeichert);

    // Der nächste Strich (weiter oben, eigene Zeile) zieht um.
    b = (await anno.boundingBox())!;
    const y2 = b.y + b.height * 0.13;
    await zug(page, [
      [b.x + b.width * (FX2 - 0.05), y2],
      [b.x + b.width * (FX2 + 0.05), y2],
    ]);
    await expect.poll(async () => (await striche(page)).length).toBe(2);
    // Im Gerät stehen genau zwei Striche: oben der neue, darunter der erste – dort, wo er zu sehen war, nicht mehr an
    // der alten Stelle.
    const nahe = (a: Strich, b: Strich) =>
      Math.abs(a.y - b.y) < 0.005 && Math.abs(a.x0 - b.x0) < 0.005 && Math.abs(a.x1 - b.x1) < 0.005;
    const [, ersterImGeraet] = await striche(page);
    expect(nahe(ersterImGeraet, angezeigt)).toBe(true);
    const lageNachher = await page.evaluate((k) => localStorage.getItem(k), LAGE);
    expect(lageNachher).not.toBe(lageVorher);

    // Neu geladen: Gespeichertes und Angezeigtes sind dasselbe, nichts wandert ein zweites Mal.
    await page.reload();
    await blattDa(page);
    await oeffneWerkzeug(page, 'Anmerken');
    await expect.poll(async () => (await striche(page, true)).length, { timeout: 10_000 }).toBe(2);
    const [, ersterSichtbar] = await striche(page, true);
    expect(nahe(ersterSichtbar, angezeigt)).toBe(true);
  });
});

test.describe('Striche am Teil (Rolle)', () => {
  test.use({ viewport: { width: 390, height: 760 } });

  test('Schrift größer: auf der Rolle wandert der Strich mit, der nächste Strich zieht die A4-Seiten um', async ({
    page,
  }) => {
    await page.addInitScript(
      ({ tour, teil, schrift }) => {
        if (sessionStorage.getItem('e2e-vorbereitet')) return;
        sessionStorage.setItem('e2e-vorbereitet', '1');
        localStorage.setItem(`worship:onboard-${tour}`, '1');
        localStorage.setItem(`worship:onboard-${teil}`, '1');
        localStorage.setItem('worship:liedansicht', 'scrollen');
        localStorage.setItem(schrift, '20');
      },
      { tour: TOUR_CHART, teil: TOUR_TEIL_FUER_TEIL, schrift: SCHRIFT },
    );
    await page.goto('/?demo=chart');
    await blattDa(page);
    const malen = page.getByTestId('rollen-malen');

    // Ein kurzer Strich in der ersten Rolle (Demo-Lied, Schrift 20).
    await oeffneWerkzeug(page, 'Anmerken');
    await expect(malen).toBeVisible({ timeout: 30_000 });
    let box = (await malen.boundingBox())!;
    await zug(page, [
      [box.x + 60, box.y + 120],
      [box.x + 160, box.y + 120],
    ]);
    await expect.poll(async () => (await striche(page)).length, { timeout: 5_000 }).toBe(1);
    const [vorher] = await striche(page);
    await page.getByRole('button', { name: 'Anmerken beenden' }).click();
    await expect(malen).toHaveCount(0);

    // Schrift größer, neu laden – noch nichts angefasst: im Gerät steht alles wie vorher.
    await page.evaluate((k) => localStorage.setItem(k, '28'), SCHRIFT);
    await page.reload();
    await blattDa(page);
    const gespeichert = await anmerkungenImGeraet(page);

    // Malen auf der Rolle: zweiter Strich weiter oben, weiter rechts.
    await oeffneWerkzeug(page, 'Anmerken');
    await expect(malen).toBeVisible({ timeout: 30_000 });
    expect(await anmerkungenImGeraet(page)).toEqual(gespeichert);
    box = (await malen.boundingBox())!;
    await zug(page, [
      [box.x + 200, box.y + 60],
      [box.x + 320, box.y + 60],
    ]);
    // Auf der A4-Seite stehen jetzt genau zwei Striche: oben der neue, darunter der erste – weiter unten (sein Teil
    // beginnt tiefer), weiter rechts (an seinem Wort) und mit der Schrift gewachsen. Nicht mehr an der alten Stelle.
    await expect.poll(async () => (await striche(page)).length, { timeout: 5_000 }).toBe(2);
    const [neu, erster] = await striche(page);
    expect(neu.x0).toBeGreaterThan(0.5);
    expect(erster.y).toBeGreaterThan(vorher.y + 0.01);
    expect(erster.x0).toBeGreaterThan(vorher.x0 + 0.01);
    expect((erster.x1 - erster.x0) / (vorher.x1 - vorher.x0)).toBeGreaterThan(1.25);
  });
});

/**
 * **„Anmerkungen übernehmen“ zwischen „Akkorde & Text“ und „Nur Text“** (OSN N7d, Entscheidung 3): Die Striche kommen
 * über Teil, Zeile und Wort in den Satz der anderen Ansicht – nicht Seite auf Seite eingepasst. In „Nur Text“ fehlen die
 * Akkordzeilen, der Teil steht dort höher: Ein eingepasster Strich bliebe auf seiner alten Höhe (Gegenprobe), ein
 * umgesetzter steht höher und trägt die Lage der Ansicht.
 */
test.describe('Anmerkungen übernehmen (Nur Text ↔ Akkorde & Text)', () => {
  test.use({ viewport: { width: 390, height: 760 } });
  const NUR_TEXT = 'worship_docdraw_song999001_a999001_voriginal_lyr_0';
  const NUR_TEXT_LAGE = 'worship_doclage_song999001_a999001_voriginal_lyr_0';

  test('ein Strich aus „Akkorde & Text“ steht in „Nur Text“ an seiner Zeile, mit Lage', async ({
    page,
  }) => {
    await vorbereiten(page);
    await oeffneWerkzeug(page, 'Anmerken');
    const anno = page.locator('canvas[class*="annoCanvas"]').nth(1);
    await expect(anno).toBeVisible({ timeout: 30_000 });
    const b = (await anno.boundingBox())!;
    const y = b.y + b.height * 0.255;
    await zug(page, [
      [b.x + b.width * 0.25, y],
      [b.x + b.width * 0.35, y],
    ]);
    await expect.poll(async () => (await striche(page)).length).toBe(1);
    const [vorher] = await striche(page);
    await page.getByRole('button', { name: 'Anmerken beenden' }).click();

    // „Nur Text“ für dieses Lied, neu laden – dort ist noch nichts gemalt.
    await page.evaluate(() => localStorage.setItem('worship_lyrics_999001_original', '1'));
    await page.reload();
    await blattDa(page);
    await page
      .getByRole('navigation', { name: 'Lieder im Ablauf' })
      .locator('[aria-current="true"]')
      .click();
    await page.getByRole('button', { name: /Anmerkungen übernehmen/ }).click();
    await page.getByRole('button', { name: /Akkorde & Text/ }).click();
    await page.getByRole('button', { name: 'Übernehmen', exact: true }).click();

    await expect
      .poll(() => page.evaluate((k) => localStorage.getItem(k), NUR_TEXT), { timeout: 10_000 })
      .not.toBeNull();
    const lage = await page.evaluate((k) => localStorage.getItem(k), NUR_TEXT_LAGE);
    expect(lage).not.toBeNull();
    const [nachher] = await striche(page, false, NUR_TEXT);
    // Höher als in „Akkorde & Text“ (ohne Akkordzeilen rückt der Teil nach oben) – eingepasst stünde er gleich hoch.
    expect(nachher.y).toBeLessThan(vorher.y - 0.01);
    // Die Quelle bleibt unverändert.
    expect(await striche(page)).toEqual([vorher]);
  });
});

/**
 * **Team-Notizen im eigenen Layout** (OSN N7d-2, Entscheidung 4). Annas Strich wurde bei Schrift 20 gemalt, man selbst
 * liest bei 28. Hat jede ihrer Seiten mit Strichen eine Lage, steht er im eigenen Layout an seinem Teil – sonst bleibt
 * ihr Layout, und er steht, wo sie ihn gemalt hat. Angesehen wird nur: Im Gerät entsteht nichts Eigenes.
 */
test.describe('Team-Notizen ansehen', () => {
  test.use({ viewport: { width: 390, height: 760 } });
  const BASIS = 'song999001_a999001_voriginal_0';

  /** Einen Strich malen (wie Anna), Bild und Lage holen, die eigenen Anmerkungen wieder leeren. */
  async function annasStrich(page: Page, hoehe = 0.255) {
    await vorbereiten(page);
    await oeffneWerkzeug(page, 'Anmerken');
    const anno = page.locator('canvas[class*="annoCanvas"]').nth(1);
    await expect(anno).toBeVisible({ timeout: 30_000 });
    const b = (await anno.boundingBox())!;
    const y = b.y + b.height * hoehe;
    await zug(page, [
      [b.x + b.width * 0.25, y],
      [b.x + b.width * 0.35, y],
    ]);
    await expect.poll(async () => (await striche(page)).length).toBe(1);
    const [vorher] = await striche(page);
    const profil = await zeilenProfil(page);
    const daten = await page.evaluate(
      ([s, l]) => {
        const out = { strokes: localStorage.getItem(s)!, lage: localStorage.getItem(l)! };
        for (const k of Object.keys(localStorage))
          if (k.startsWith('worship_doc')) localStorage.removeItem(k);
        return out;
      },
      [SEITE, LAGE],
    );
    return { vorher, profil, ...daten };
  }

  async function ansehen(page: Page, seite: object, o: { schrift?: string; rolle?: boolean } = {}) {
    await page.route('**/api/annotations/sharers*', (r) =>
      r.fulfill({ json: [{ id: 5, name: 'Anna', songs: [999001] }] }),
    );
    await page.route('**/api/annotations/of/5*', (r) => r.fulfill({ json: { [BASIS]: seite } }));
    await page.route('**/api/settings/of/5*', (r) =>
      r.fulfill({ json: { worship_fs_999001: o.schrift ?? '20' } }),
    );
    await page.evaluate(
      ([k, rolle]) => {
        localStorage.setItem(k, '28');
        if (rolle) localStorage.setItem('worship:liedansicht', 'scrollen');
      },
      [SCHRIFT, o.rolle ? '1' : ''] as const,
    );
    await page.goto('/?demo=chart&team=1');
    await expect(page.locator('canvas').first()).toBeVisible({ timeout: 30_000 });
    await page.getByRole('button', { name: 'Notizen von …' }).click();
    await page.getByRole('button', { name: /Anna/ }).click();
    // Das Ansehen baut das Blatt einmal neu – im eigenen Layout mit den eigenen Maßen, sonst mit ihren. Darauf warten,
    // statt auf eine geratene Zeit.
    const stand = page.locator('[data-seiten-stand]');
    const vorher = await stand.getAttribute('data-seiten-stand');
    await page
      .getByRole('button', { name: /Original/ })
      .first()
      .click();
    await expect(stand).not.toHaveAttribute('data-seiten-stand', vorher!, { timeout: 15_000 });
    if (!o.rolle)
      await expect
        .poll(async () => (await striche(page, true, SEITE, 0)).length, { timeout: 10_000 })
        .toBe(1);
  }

  /** Die roten Zeilen auf der Rolle (wie `chart-lasso`), als Anteil der Rollenhöhe. */
  async function rotAufDerRolle(page: Page): Promise<number[]> {
    return page.getByTestId('scroll-deck').evaluate((el) => {
      const c = el.querySelector('canvas');
      // 0 × 0 = fern vom Bildschirm freigegeben (wie in `chart-lasso`) – `getImageData` würfe.
      if (!c?.height) return [];
      const d = c.getContext('2d')!.getImageData(0, 0, c.width, c.height).data;
      const zeilen: number[] = [];
      for (let y = 0; y < c.height; y++)
        for (let x = 0; x < c.width; x += 2) {
          const i = (y * c.width + x) * 4;
          if (d[i] > 180 && d[i + 1] < 90 && d[i + 2] < 90) {
            zeilen.push(Math.round((y / c.height) * 1000) / 1000);
            break;
          }
        }
      return zeilen;
    });
  }

  test('alle Striche mit Lage: im eigenen Layout an ihrem Teil, nichts gespeichert – Übernehmen behält die eigene Ansicht', async ({
    page,
  }) => {
    const { vorher, profil, strokes, lage } = await annasStrich(page);
    await ansehen(page, { strokes, texts: [], strichLage: JSON.parse(lage) as object });
    // Das Blatt steht im eigenen Satz (Schrift 28), nicht in ihrem.
    expect(await zeilenProfil(page)).not.toEqual(profil);
    const [angezeigt] = await striche(page, true, SEITE, 0);
    expect(angezeigt.y).toBeGreaterThan(vorher.y + 0.01);
    expect((angezeigt.x1 - angezeigt.x0) / (vorher.x1 - vorher.x0)).toBeGreaterThan(1.25);
    expect(await anmerkungenImGeraet(page)).toEqual({});

    // Übernehmen (Ersetzen): ihr Strich steht bei einem selbst, wo er eben zu sehen war, mit Lage; die Schrift bleibt 28.
    await page.getByRole('button', { name: 'Ersetzen', exact: true }).click();
    await page.getByRole('button', { name: 'Übernehmen', exact: true }).click();
    await expect.poll(async () => (await striche(page)).length, { timeout: 10_000 }).toBe(1);
    const [gespeichert] = await striche(page);
    expect(Math.abs(gespeichert.y - angezeigt.y)).toBeLessThan(0.005);
    expect(Math.abs(gespeichert.x0 - angezeigt.x0)).toBeLessThan(0.005);
    expect(await page.evaluate((k) => localStorage.getItem(k), LAGE)).not.toBeNull();
    expect(await page.evaluate((k) => localStorage.getItem(k), SCHRIFT)).toBe('28');
  });

  test('ein Strich ohne Lage: ihr Layout, der Strich steht, wo sie ihn gemalt hat', async ({
    page,
  }) => {
    const { vorher, profil, strokes } = await annasStrich(page);
    await ansehen(page, { strokes, texts: [] });
    // Das Blatt steht in ihrem Satz (Schrift 20).
    await expect.poll(() => zeilenProfil(page), { timeout: 10_000 }).toEqual(profil);
    const [angezeigt] = await striche(page, true, SEITE, 0);
    expect(Math.abs(angezeigt.y - vorher.y)).toBeLessThan(0.005);
    expect(Math.abs(angezeigt.x0 - vorher.x0)).toBeLessThan(0.005);
  });

  test('Strich mit Lage, aber ein Text ohne Anker: ihr Layout – der Strich wird dort nicht umgerechnet', async ({
    page,
  }) => {
    // Sie liest inzwischen bei 24, gemalt hat sie bei 20. In ihrem Layout steht der Strich, wie er gespeichert ist.
    const { vorher, strokes, lage } = await annasStrich(page);
    await ansehen(
      page,
      {
        strokes,
        texts: [{ id: 1, text: 'frei', fx: 0.5, fy: 0.6 }],
        strichLage: JSON.parse(lage) as object,
      },
      { schrift: '24' },
    );
    const [angezeigt] = await striche(page, true, SEITE, 0);
    expect(Math.abs(angezeigt.y - vorher.y)).toBeLessThan(0.005);
    expect(Math.abs(angezeigt.x0 - vorher.x0)).toBeLessThan(0.005);
  });

  test('Rolle: im eigenen Layout steht ihr Strich, wo ein eigener mit derselben Lage stünde', async ({
    page,
  }) => {
    // Weiter unten im Blatt: Dort steht ein Strich auf der Rolle mit Lage anders als ohne (gemessen) – oben im ersten
    // Teil fallen beide zusammen, die Probe wäre ohne Aussage.
    const { strokes, lage } = await annasStrich(page, 0.45);
    // Vergleich: derselbe Strich als EIGENER, Rolle bei Schrift 28.
    await page.evaluate(
      ([s, l, b, lg, k]) => {
        localStorage.setItem(s, b);
        localStorage.setItem(l, lg);
        localStorage.setItem(k, '28');
        localStorage.setItem('worship:liedansicht', 'scrollen');
      },
      [SEITE, LAGE, strokes, lage, SCHRIFT] as const,
    );
    await page.goto('/?demo=chart');
    await expect
      .poll(async () => (await rotAufDerRolle(page)).length, { timeout: 15_000 })
      .toBeGreaterThan(0);
    const eigen = await rotAufDerRolle(page);
    await page.evaluate(() => {
      for (const k of Object.keys(localStorage))
        if (k.startsWith('worship_doc')) localStorage.removeItem(k);
    });

    await ansehen(
      page,
      { strokes, texts: [], strichLage: JSON.parse(lage) as object },
      { rolle: true },
    );
    await expect
      .poll(async () => (await rotAufDerRolle(page)).length, { timeout: 15_000 })
      .toBeGreaterThan(0);
    const fremd = await rotAufDerRolle(page);
    expect(Math.abs(fremd[0] - eigen[0])).toBeLessThan(0.004);
    expect(Math.abs(fremd[fremd.length - 1] - eigen[eigen.length - 1])).toBeLessThan(0.004);
  });
});
