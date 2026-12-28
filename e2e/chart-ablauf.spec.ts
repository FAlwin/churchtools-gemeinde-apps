import { expect, test, type Page } from '@playwright/test';
import {
  TOUR_CHART,
  TOUR_LIVE,
  TOUR_SETLIST,
  TOUR_SETLIST_EDIT,
  TOUR_TEIL_FUER_TEIL,
  TOUR_TERMINE,
} from '../client/src/utils/onboarding';

/**
 * **„Ablauf im Liedblatt“ ohne „Live“** (27.12.2026). Der erste Teil läuft mit der ECHTEN App gegen den ChurchTools-Stub: nur
 * so ist belegt, dass `App.tsx` den Ablauf weiterreicht und **keine Live-Anfrage** hinausgeht. Der zweite nutzt die Demo für
 * Menü und Fußleiste.
 */
const rad = (page: Page) => page.getByRole('group', { name: 'Ablauf' });
const gewaehlt = (page: Page) =>
  page.getByRole('navigation', { name: 'Lieder im Ablauf' }).locator('[aria-current="true"]');

async function vorbereiten(page: Page, speicher: Record<string, string>) {
  await page.addInitScript(
    ({ touren, werte }) => {
      for (const t of touren) localStorage.setItem(`worship:onboard-${t}`, '1');
      localStorage.setItem('worship:onboard-hint-vollbild', '1');
      for (const [k, v] of Object.entries(werte)) localStorage.setItem(k, v);
    },
    {
      touren: [
        TOUR_TERMINE,
        TOUR_CHART,
        TOUR_SETLIST,
        TOUR_SETLIST_EDIT,
        TOUR_TEIL_FUER_TEIL,
        TOUR_LIVE,
      ],
      werte: speicher,
    },
  );
}

async function anmelden(page: Page) {
  await page.goto('/');
  await page.getByLabel(/E-Mail/i).fill('test@example.org');
  await page.getByLabel(/Passwort/i).fill('egal-der-stub-prueft-nicht');
  await page.getByRole('button', { name: /Anmelden/i }).click();
}

/** Anmelden und das Lied aus dem Ablauf öffnen; zählt dabei jede Anfrage an die Live-Wege. */
async function liedAusDemAblauf(page: Page, speicher: Record<string, string>) {
  await vorbereiten(page, speicher);
  const live: string[] = [];
  page.on('request', (r) => {
    if (/\/api\/services\/\d+\/live/.test(r.url())) live.push(r.url());
  });
  await anmelden(page);
  await page.getByText('Gottesdienst (Stub)').click();
  await page.getByText('Testlied aus ChurchTools').first().click();
  await expect(page.locator('canvas').first()).toBeVisible({ timeout: 30_000 });
  return live;
}

test.describe('Handy, echte App', () => {
  test.use({ viewport: { width: 390, height: 844 } });

  test('Schalter an: Ablauf unten, Tipp auf Gebet tut nichts, keine Live-Anfrage', async ({
    page,
  }) => {
    const live = await liedAusDemAblauf(page, { 'worship:ablauf-im-liedblatt': '1' });
    await expect(rad(page).getByRole('button', { name: 'Begrüßung' })).toBeAttached();
    await rad(page).getByRole('button', { name: 'Begrüßung' }).click();
    await expect(gewaehlt(page)).toContainText('Testlied');
    await expect(page.getByText(/Nächstes/)).toHaveCount(0);
    expect(live).toEqual([]);
  });

  test('Gegenprobe: mit „Live mitschalten“ geht eine Live-Anfrage hinaus', async ({ page }) => {
    const live = await liedAusDemAblauf(page, {
      'worship:ablauf-im-liedblatt': '1',
      'worship:live-mitschalten': '1',
    });
    await expect.poll(() => live.length).toBeGreaterThan(0);
    // Der Stub-Nutzer darf nicht steuern: kein Knopf „Live“, der Ablauf steht trotzdem da.
    await expect(rad(page).getByRole('button', { name: 'Begrüßung' })).toBeAttached();
    await expect(page.getByRole('button', { name: 'Live mitschalten' })).toHaveCount(0);
  });

  test('einzelnes Lied aus der Liederliste: kein Ablauf', async ({ page }) => {
    await vorbereiten(page, { 'worship:ablauf-im-liedblatt': '1' });
    await anmelden(page);
    await page.getByRole('button', { name: 'Lieder', exact: true }).click();
    await page.getByText('Testlied aus ChurchTools').first().click();
    await expect(page.locator('canvas').first()).toBeVisible({ timeout: 30_000 });
    await expect(rad(page)).toHaveCount(0);
    await expect(page.getByRole('button', { name: 'Ablauf zeigen' })).toHaveCount(0);
  });

  test('dasselbe Lied zweimal: Der Tipp aufs zweite führt zum zweiten', async ({ page }) => {
    await page.route('**/api/services/*/setlist', async (route) => {
      const antwort = await route.fetch();
      const punkte = (await antwort.json()) as { id: number; song: unknown }[];
      const erstes = punkte.find((p) => p.song)!;
      await route.fulfill({ response: antwort, json: [...punkte, { ...erstes, id: 99 }] });
    });
    await liedAusDemAblauf(page, { 'worship:ablauf-im-liedblatt': '1' });
    await expect(gewaehlt(page)).toContainText('1');
    await rad(page).getByRole('button', { name: 'Testlied aus ChurchTools' }).last().click();
    await expect(gewaehlt(page)).toContainText('2Testlied');
  });

  test('Schalter aus: wie bisher, kein Ablauf unten', async ({ page }) => {
    await liedAusDemAblauf(page, {});
    await expect(rad(page)).toHaveCount(0);
  });
});

test.describe('iPad quer, Demo', () => {
  test.use({ viewport: { width: 1180, height: 820 } });

  async function oeffnen(page: Page, adresse: string, speicher: Record<string, string> = {}) {
    await vorbereiten(page, speicher);
    await page.goto(adresse);
    await expect(page.locator('canvas').first()).toBeVisible({ timeout: 30_000 });
  }

  for (const art of ['Blättern', 'Scrollen'] as const) {
    test(`${art}: Menü von links, Tipp aufs Lied öffnet es, Gebet tut nichts`, async ({ page }) => {
      await oeffnen(
        page,
        '/?demo=chart&ablauf=1',
        art === 'Scrollen' ? { 'worship:liedansicht': 'scrollen' } : {},
      );
      await page.getByRole('button', { name: 'Ablauf zeigen' }).click();
      const menue = page.getByRole('dialog', { name: 'Ablauf' });
      await expect(menue.getByText('Gebet')).toBeVisible();
      await expect(menue.getByRole('button', { name: /Live hierher/ })).toHaveCount(0);
      await menue.getByText('Gebet').click();
      await expect(menue).toBeVisible();
      await menue.getByText(/3 Treu/).click();
      await expect(menue).toBeHidden();
      await expect(gewaehlt(page)).toContainText('Treu');
      await expect(page.getByRole('button', { name: 'Live mitschalten' })).toHaveCount(0);
    });
  }

  test('Live an und aus: erst das Live-Menü, danach wieder der einfache Ablauf', async ({
    page,
  }) => {
    await oeffnen(page, '/?demo=chart&ablauf=1&live=1');
    const knopf = page.getByRole('button', { name: 'Live mitschalten' });
    const menue = page.getByRole('dialog', { name: 'Ablauf' });
    await knopf.click();
    await expect(knopf.locator('[data-an="true"]')).toBeVisible();
    await page.getByRole('button', { name: 'Ablauf zeigen' }).click();
    await expect(menue.getByText('läuft')).toBeVisible();
    await page.keyboard.press('Escape');
    await knopf.click();
    await page.getByRole('button', { name: 'Ablauf zeigen' }).click();
    await expect(menue.getByText('Gebet')).toBeVisible();
    await expect(menue.getByText('läuft')).toHaveCount(0);
    await expect(menue.getByRole('button', { name: /Live hierher/ })).toHaveCount(0);
  });
});

test.describe('Handy, Demo', () => {
  test.use({ viewport: { width: 390, height: 844 } });

  test('Scrollen: schon der erste Tipp im Ablauf unten scrollt zum Lied', async ({ page }) => {
    await vorbereiten(page, { 'worship:liedansicht': 'scrollen' });
    await page.goto('/?demo=chart&ablauf=1');
    await expect(page.locator('canvas').first()).toBeVisible({ timeout: 30_000 });
    await rad(page).getByRole('button', { name: 'Treu' }).click();
    await expect(gewaehlt(page)).toContainText('Treu');
    await expect
      .poll(() => page.evaluate("document.querySelector('[data-eigener-scroll]').scrollTop"))
      .toBeGreaterThan(0);
  });

  test('Tipp auf ein Lied im Ablauf unten öffnet sein Blatt', async ({ page }) => {
    await vorbereiten(page, {});
    await page.goto('/?demo=chart&ablauf=1');
    await expect(page.locator('canvas').first()).toBeVisible({ timeout: 30_000 });
    await rad(page).getByRole('button', { name: 'Treu' }).click();
    await expect(gewaehlt(page)).toContainText('Treu');
  });
});
