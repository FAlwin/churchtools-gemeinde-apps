import { test, expect, type Page } from '@playwright/test';
import { jsPDF } from 'jspdf';
import { TOUR_CHART, TOUR_TEIL_FUER_TEIL } from '../client/src/utils/onboarding';

/**
 * **Mehrseitige Notenblätter (PDF) im Scroll-Modus:** Ändert sich die Breite oder baut etwas die Seiten neu auf, bleiben
 * dieselbe Seite und dieselbe Stelle oben stehen. Nur im echten Browser prüfbar – es geht um gemessene Höhen.
 */
test.use({ viewport: { width: 820, height: 1180 } });

function notenPdf(): Buffer {
  const d = new jsPDF();
  for (let i = 1; i <= 5; i++) {
    if (i > 1) d.addPage();
    d.setFontSize(40);
    d.text(`Noten Seite ${i}`, 20, 30);
    for (let y = 50; y < 290; y += 12) d.line(10, y, 200, y);
  }
  return Buffer.from(d.output('arraybuffer'));
}

const deck = (page: Page) => page.getByTestId('scroll-deck');

/** Welche Seite oben steht und wie weit sie hinausgescrollt ist (Anteil ihrer Höhe). */
const stand = (page: Page) =>
  deck(page).evaluate((el) => {
    const seiten = [
      ...el.querySelectorAll<HTMLElement>('[data-testid="scroll-inhalt"] > *'),
    ].filter((x) => x.style.aspectRatio);
    const oben = seiten.findLastIndex((s) => s.offsetTop <= el.scrollTop + 1);
    const s = seiten[oben];
    if (!s) return { zahl: 0, breite: 0, seite: -1, anteil: 0 };
    return {
      zahl: seiten.length,
      breite: s.offsetWidth,
      seite: oben,
      anteil: (el.scrollTop - s.offsetTop) / s.offsetHeight,
    };
  });

/** Lied 2 zeigt sein PDF; oben steht dessen dritte Seite, zu 30 % hinausgescrollt (Seite 4 im Ablauf). */
async function aufSeiteDrei(page: Page) {
  const pdf = notenPdf();
  await page.route('**/api/**', (r) => r.abort());
  await page.route('**/api/songs/*/files/77', (r) =>
    r.fulfill({ contentType: 'application/pdf', body: pdf }),
  );
  await page.addInitScript(
    (touren: string[]) => {
      for (const t of touren) localStorage.setItem(`worship:onboard-${t}`, '1');
      localStorage.setItem('worship:liedansicht', 'scrollen');
      localStorage.setItem('worship_view_999002', '77');
    },
    [TOUR_CHART, TOUR_TEIL_FUER_TEIL],
  );
  await page.goto('/?demo=chart&lied=noten');
  await expect(deck(page)).toBeVisible({ timeout: 30_000 });
  await expect.poll(async () => (await stand(page)).zahl, { timeout: 30_000 }).toBe(7);
  // Safari verankert beim Umbruch nicht selbst (`overflow-anchor`) – Chromium verdeckte den Fehler zur Hälfte.
  await page.addStyleTag({ content: '* { overflow-anchor: none !important; }' });
  await deck(page).evaluate((el) => {
    const s = [...el.querySelectorAll<HTMLElement>('[data-testid="scroll-inhalt"] > *')][3];
    el.scrollTop = s.offsetTop + s.offsetHeight * 0.3;
  });
  await page.waitForTimeout(200);
  const s = await stand(page);
  expect(s.seite).toBe(3);
  expect(s.anteil).toBeCloseTo(0.3, 2);
  return s;
}

test('Drehen: dieselbe Seite und Stelle des Notenblatts bleiben oben – hin und zurück', async ({
  page,
}) => {
  const vorher = await aufSeiteDrei(page);
  await page.setViewportSize({ width: 1180, height: 820 });
  await expect.poll(async () => (await stand(page)).breite).toBeGreaterThan(vorher.breite);
  await page.waitForTimeout(300);
  const quer = await stand(page);
  expect(quer.seite).toBe(3);
  expect(quer.anteil).toBeCloseTo(0.3, 2);
  await page.setViewportSize({ width: 820, height: 1180 });
  await expect.poll(async () => (await stand(page)).breite).toBe(vorher.breite);
  await page.waitForTimeout(300);
  const hoch = await stand(page);
  expect(hoch.seite).toBe(3);
  expect(hoch.anteil).toBeCloseTo(0.3, 2);
});

test('Ein Lied davor bekommt mehr Seiten: das Notenblatt bleibt an seiner Stelle', async ({
  page,
}) => {
  await aufSeiteDrei(page);
  // Wie nach dem Abgleich mit einem anderen Gerät: Lied 1 zeigt jetzt auch sein PDF (1 Rolle → 5 Seiten).
  await page.evaluate(() => {
    localStorage.setItem('worship_view_999001', '77');
    window.dispatchEvent(new Event('focus'));
  });
  await expect.poll(async () => (await stand(page)).zahl, { timeout: 30_000 }).toBe(11);
  await page.waitForTimeout(300);
  const s = await stand(page);
  expect(s.seite).toBe(7);
  expect(s.anteil).toBeCloseTo(0.3, 2);
});
