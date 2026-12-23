import { describe, expect, it } from 'vitest';
import { erstellePersonenAblage, type AblagePort } from '@shared/ct/personenAblage';
import { lageFuerBild, strichAbdruck } from './strichLage';
import type { StrichLage } from '@shared/types/index';

/**
 * Striche am Teil (OSN N7): Die Lage der Striche reist als eigenes Feld der Daten-Datei, das Bild als eigene Datei.
 * Geprüft wird der ganze Weg hin und zurück – und dass der Abdruck danach noch zum Bild passt. Sonst griffe die Lage
 * still nie, und jede Seite bliebe Altbestand.
 */
function speicher() {
  let naechste = 1;
  const dateien: { id: number; name: string; inhalt: Uint8Array }[] = [];
  const port: AblagePort = {
    meineId: () => Promise.resolve(19),
    lesen: () =>
      Promise.resolve({
        data: dateien.map((d) => ({ id: d.id, name: d.name, fileUrl: `u${d.id}` })),
      }),
    datei: (url) => Promise.resolve(dateien.find((d) => `u${d.id}` === url)!.inhalt),
    hochladen: (_p, name, inhalt) => {
      dateien.push({ id: naechste++, name, inhalt });
      return Promise.resolve();
    },
    loeschen: (id) => {
      dateien.splice(
        dateien.findIndex((d) => d.id === id),
        1,
      );
      return Promise.resolve();
    },
    fehler: (status, meldung) => Object.assign(new Error(meldung), { status }),
    istKeinRecht: () => false,
    istNichtGefunden: () => false,
  };
  return { port, dateien };
}

const KEY = 'song7_voriginal_0';
const BILD = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUg==';
const LAGE: StrichLage = {
  lage: 'abc',
  satz: {
    stuecke: [
      { teil: 0, original: 0, vorkommen: 0, seite: 0, spalte: 0, x: 15, y0: 30, y1: 80, imTeil: 0 },
    ],
    kopfEnde: 30,
    spalten: 1,
    seiten: 1,
  },
  abdruck: strichAbdruck(BILD),
};

describe('Personen-Ablage: Lage der Striche (OSN N7)', () => {
  it('Bild und Lage hin und zurück – der Abdruck passt danach noch', async () => {
    const s = speicher();
    await erstellePersonenAblage().schreibeAnmerkung(s.port, KEY, {
      strokes: BILD,
      strichLage: LAGE,
    });
    // Eine frische Ablage liest alles neu (kein Zwischenspeicher).
    const geholt = await erstellePersonenAblage().holeAnmerkungen(s.port, [7]);
    expect(geholt[KEY].strichLage).toEqual(LAGE);
    expect(lageFuerBild(geholt[KEY].strichLage, geholt[KEY].strokes ?? null)).toEqual(LAGE);
  });

  it('Lage löschen (null) lässt das Bild stehen', async () => {
    const s = speicher();
    const ablage = erstellePersonenAblage();
    await ablage.schreibeAnmerkung(s.port, KEY, { strokes: BILD, strichLage: LAGE });
    await ablage.schreibeAnmerkung(s.port, KEY, { strichLage: null });
    const geholt = await erstellePersonenAblage().holeAnmerkungen(s.port, [7]);
    expect(geholt[KEY].strokes).toBe(BILD);
    expect(geholt[KEY].strichLage).toBeUndefined();
  });

  it('ein Bild ohne Lage (älterer App-Stand) bleibt Altbestand', async () => {
    const s = speicher();
    const ablage = erstellePersonenAblage();
    await ablage.schreibeAnmerkung(s.port, KEY, { strokes: BILD, strichLage: LAGE });
    // Älterer App-Stand: schreibt nur das Bild neu, die Lage bleibt stehen.
    await ablage.schreibeAnmerkung(s.port, KEY, { strokes: 'data:image/png;base64,AAAA' });
    const geholt = await erstellePersonenAblage().holeAnmerkungen(s.port, [7]);
    expect(geholt[KEY].strichLage).toEqual(LAGE);
    expect(lageFuerBild(geholt[KEY].strichLage, geholt[KEY].strokes ?? null)).toBeNull();
  });
});
