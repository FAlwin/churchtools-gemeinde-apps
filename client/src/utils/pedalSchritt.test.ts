import { describe, expect, it } from 'vitest';
import {
  halteStellen,
  pedalAngekommen,
  pedalAusgang,
  pedalZiel,
  platzUnten,
  zeilenStellen,
} from './pedalSchritt';
import { SCHRITT_ANTEIL } from './scrollPosition';

/** Bildschirm 600 px hoch; ⅔ davon aus derselben Konstante wie die App. */
const H = 600;
const SCHRITT = Math.round(H * SCHRITT_ANTEIL);

describe('pedalZiel – Teil für Teil (#609)', () => {
  it('vorwärts: die nächste Halte-Stelle, wenn sie schon zu sehen ist', () => {
    expect(pedalZiel(0, H, [0, 250, 900], 1)).toBe(250);
    // genau am unteren Rand zählt noch als sichtbar
    expect(pedalZiel(300, H, [0, 900], 1)).toBe(900);
  });

  it('vorwärts: ist der Teil länger als der Bildschirm, erst ⅔ – nichts wird übersprungen', () => {
    expect(pedalZiel(0, H, [0, 1500], 1)).toBe(SCHRITT);
    expect(pedalZiel(SCHRITT, H, [0, 1500], 1)).toBe(2 * SCHRITT);
  });

  it('vorwärts: wo man schon steht, ist keine Halte-Stelle (Rundung beim Scrollen)', () => {
    expect(pedalZiel(249, H, [0, 250, 700], 1)).toBe(700);
  });

  it('ohne Halte-Stellen in Reichweite: ⅔, in beide Richtungen', () => {
    expect(pedalZiel(1000, H, [], 1)).toBe(1000 + SCHRITT);
    expect(pedalZiel(1000, H, [], -1)).toBe(1000 - SCHRITT);
  });

  it('zurück: an den Anfang des aktuellen Teils, steht man mittendrin', () => {
    expect(pedalZiel(400, H, [0, 250, 900], -1)).toBe(250);
  });

  it('zurück: steht man am Teil-Anfang, zum vorigen', () => {
    expect(pedalZiel(250, H, [0, 250, 900], -1)).toBe(0);
  });

  it('zurück: liegt der Anfang mehr als einen Bildschirm oben, erst ⅔ – und nie unter 0', () => {
    expect(pedalZiel(2000, H, [0, 250], -1)).toBe(2000 - SCHRITT);
    expect(pedalZiel(100, H, [], -1)).toBe(0);
  });
});

describe('pedalAusgang – zweimal schnell = zwei Teile (OS1)', () => {
  const halte = [0, 250, 500, 750];

  it('ohne laufende Bewegung: von der Scroll-Position', () => {
    expect(pedalAusgang(120, null)).toBe(120);
  });

  it('läuft die Bewegung noch, vom Ziel – der zweite Tritt geht einen Teil weiter', () => {
    const erster = pedalZiel(0, H, halte, 1);
    expect(erster).toBe(250);
    // Der Befund aus der Vorführung: unterwegs bei 177 kommt der zweite Tritt.
    const laufend = { von: 0, ziel: erster };
    const zweiter = pedalZiel(pedalAusgang(177, laufend), H, halte, 1);
    expect(zweiter).toBe(500);
    // Ohne das gemerkte Ziel fand der Tritt dieselbe Halte-Stelle noch einmal.
    expect(pedalZiel(177, H, halte, 1)).toBe(250);
  });

  it('auch rückwärts: schnell vor und zurück landet wieder am Anfang', () => {
    const laufend = { von: 250, ziel: 500 };
    expect(pedalZiel(pedalAusgang(300, laufend), H, halte, -1)).toBe(250);
    // Rückwärts unterwegs (von 750 nach 500), der nächste Rückwärts-Tritt geht zu 250.
    expect(pedalZiel(pedalAusgang(640, { von: 750, ziel: 500 }), H, halte, -1)).toBe(250);
  });

  it('dreimal schnell = drei Teile', () => {
    let laufend = null as { von: number; ziel: number } | null;
    let oben = 0;
    for (let i = 0; i < 3; i++) {
      const ziel = pedalZiel(pedalAusgang(oben, laufend), H, halte, 1);
      laufend = { von: oben, ziel };
      oben += 10; // die Bewegung kommt kaum voran
    }
    expect(laufend?.ziel).toBe(750);
  });

  it('wer selbst woandershin gescrollt hat, für den gilt wieder die Scroll-Position', () => {
    expect(pedalAusgang(900, { von: 0, ziel: 250 })).toBe(900);
  });

  it('angekommen: dann ist das Ziel die Stelle selbst', () => {
    expect(pedalAngekommen(249, { von: 0, ziel: 250 })).toBe(true);
    expect(pedalAngekommen(200, { von: 0, ziel: 250 })).toBe(false);
  });
});

describe('Ende des Ablaufs (OS1)', () => {
  it('platzUnten: so viel, dass die letzte Halte-Stelle oben ankommt – nicht mehr', () => {
    // Inhalt 1000 hoch, letzter Teil beginnt bei 900: ohne Platz endet das Scrollen bei 400.
    expect(platzUnten([0, 500, 900], 1000, H)).toBe(500);
    // Der letzte Teil ist länger als der Bildschirm: kein Platz nötig.
    expect(platzUnten([0, 200], 1000, H)).toBe(0);
    expect(platzUnten([], 1000, H)).toBe(0);
  });

  it('pedalZiel: der ⅔-Schritt läuft nicht in den Platz unter dem Inhalt', () => {
    // Inhalt endet bei Scroll-Position 400; ohne sichtbare Halte-Stelle bleibt es dort.
    expect(pedalZiel(300, H, [0, 1500], 1, 400)).toBe(400);
  });

  it('pedalZiel: die letzte Halte-Stelle erreicht man trotzdem – und von dort geht es nicht zurück', () => {
    expect(pedalZiel(500, H, [0, 500, 900], 1, 400)).toBe(900);
    expect(pedalZiel(900, H, [0, 500, 900], 1, 400)).toBe(900);
  });
});

describe('halteStellen (OS1)', () => {
  it('Liedrolle: die mm aus dem Satzplan, umgerechnet', () => {
    expect(halteStellen([{ oben: 100, pxProMm: 2, halteMm: [0, 30.2, 80] }])).toEqual([
      100, 160, 260,
    ]);
  });

  it('hochgeladenes Dokument: der Anfang jeder Seite', () => {
    expect(
      halteStellen([
        { oben: 0, pxProMm: 2, halteMm: [0, 40] },
        { oben: 400, pxProMm: 2, halteMm: null },
        { oben: 960, pxProMm: 2, halteMm: null },
      ]),
    ).toEqual([0, 80, 400, 960]);
  });
});

describe('pedalZiel – passt ein Teil nicht, weiter an einer ganzen Zeile (OS2)', () => {
  // Ein langer Teil ab 100: Zeilen à 80 px bis 1700, der nächste Teil (Balken) bei 1760.
  const zeilen = Array.from({ length: 20 }, (_, i) => ({ y0: 100 + i * 80, y1: 180 + i * 80 }));
  const halte = [0, 100, 1760];

  it('vorwärts: die erste nicht ganz gelesene Zeile kommt nach oben', () => {
    // Von 100 aus sind die Zeilen bis 660 ganz zu sehen (bis 700 der Bildschirm); 660–740 ist angeschnitten.
    expect(pedalZiel(100, H, halte, 1, Infinity, zeilen)).toBe(660);
    // Ohne Zeilen (Gegenprobe): wie bisher ⅔.
    expect(pedalZiel(100, H, halte, 1)).toBe(100 + SCHRITT);
  });

  it('vorwärts: nichts wird übersprungen – Zeile für Zeile bis zum Balken des nächsten Teils', () => {
    let oben = 100;
    const ziele: number[] = [];
    for (let i = 0; i < 6 && oben < 1760; i++) {
      oben = pedalZiel(oben, H, halte, 1, Infinity, zeilen);
      ziele.push(oben);
    }
    expect(ziele).toEqual([660, 1220, 1760]);
    // Jede Zeile war einmal ganz zu sehen: die Ziele liegen an Zeilenanfängen bzw. am Balken.
    for (const z of ziele.slice(0, -1)) expect(zeilen.some((r) => r.y0 === z)).toBe(true);
  });

  it('vorwärts: fehlt bis zum Balken nur Luft, geht es zum Balken – nicht ⅔ in die Luft', () => {
    const kurz = [
      { y0: 100, y1: 580 },
      { y0: 900, y1: 980 },
    ];
    expect(pedalZiel(0, H, [0, 100, 660, 840], 1, Infinity, kurz)).toBe(100);
    expect(pedalZiel(100, H, [0, 100, 760, 840], 1, Infinity, kurz)).toBe(760);
  });

  it('zurück: spiegelbildlich, an einer Zeile ausgerichtet – nicht über den Teil-Anfang hinaus', () => {
    // Von 1220 zurück: die oberste Zeile, mit der 1220 noch auf den Bildschirm passt.
    expect(pedalZiel(1220, H, halte, -1, Infinity, zeilen)).toBe(660);
    expect(pedalZiel(660, H, halte, -1, Infinity, zeilen)).toBe(100);
    // Ohne Zeilen (Gegenprobe): ⅔.
    expect(pedalZiel(1220, H, halte, -1)).toBe(1220 - SCHRITT);
  });

  it('zeilenStellen: mm der Liedrolle in Bildpunkte, sortiert, nie angeschnitten gerundet', () => {
    expect(
      zeilenStellen([
        { oben: 1000, pxProMm: 2, halteMm: [0], zeilenMm: [{ y0: 10.3, y1: 20.3 }] },
        { oben: 0, pxProMm: 2, halteMm: [0], zeilenMm: [{ y0: 5, y1: 9 }] },
        { oben: 500, pxProMm: 2, halteMm: null },
      ]),
    ).toEqual([
      { y0: 10, y1: 18 },
      { y0: 1020, y1: 1041 },
    ]);
  });
});
