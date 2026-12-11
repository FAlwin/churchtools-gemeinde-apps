import { describe, expect, it } from 'vitest';
import { bildRefSchema, type BildRef } from './modell';
import { PLATZHALTER_BILD } from './vorlagen';
import {
  BILDER_SEITE_TITEL,
  bilderKategorieName,
  bildablageSicherstellen,
  ctBildAdresse,
  istCtBild,
  type BilderPort,
} from './bilder';
import { BILDER_ART, bilderAusWerten, bilderSetzen, istBilderWert } from './mailWerte';
import { websiteAusWerten } from './speicher';
import { fakeSpeicher, fehlerMit } from './speicher.testutil';

const HASH = '0123456789abcdef0123456789abcdef';
const CT_BILD: BildRef = { id: `4711/${HASH}` };
const BASIS = 'https://ecg.church.tools';

describe('ctBildAdresse – die eine Adress-Funktion für Vorschau und Bau-Dienst', () => {
  it('baut <basis>/images/<dateiId>/<hash> mit Breite, WebP und Qualität', () => {
    expect(ctBildAdresse(BASIS, CT_BILD, 800)).toBe(
      `${BASIS}/images/4711/${HASH}?w=800&h=auto&fit=max&fm=webp&q=80`,
    );
  });

  it('ein Schrägstrich am Ende der Basis stört nicht', () => {
    expect(ctBildAdresse(`${BASIS}/`, CT_BILD, 400)).toBe(
      `${BASIS}/images/4711/${HASH}?w=400&h=auto&fit=max&fm=webp&q=80`,
    );
  });

  it('der Platzhalter und alles, was nicht dem Muster entspricht, hat keine Adresse (null)', () => {
    expect(ctBildAdresse(BASIS, PLATZHALTER_BILD, 800)).toBeNull();
    for (const id of [
      '',
      '4711',
      '4711/',
      '/abcdef0123456789abcd',
      'x/0123456789abcdef0123456789abcdef',
      '4711/zzzzzzzzzzzzzzzzzz',
      '4711/abcdef', // Hash zu kurz
      `4711/${HASH}/mehr`,
      `4711/${HASH}?w=1`,
      `../4711/${HASH}`,
      `4711/${HASH}\n`,
    ])
      expect(ctBildAdresse(BASIS, { id }, 800), id).toBeNull();
  });

  it('`bildRefSchema` nimmt beides an: den Platzhalter und die ChurchTools-Kennung', () => {
    expect(bildRefSchema.safeParse(PLATZHALTER_BILD).success).toBe(true);
    expect(bildRefSchema.safeParse(CT_BILD).success).toBe(true);
    expect(istCtBild(CT_BILD)).toBe(true);
    expect(istCtBild(PLATZHALTER_BILD)).toBe(false);
  });
});

describe('Wert website-bilder', () => {
  it('kein Wert: null; schreiben und lesen; steht es schon so da, wird nichts geschrieben', async () => {
    const s = fakeSpeicher();
    expect(bilderAusWerten([])).toBeNull();
    await bilderSetzen(s.ort, 12, 'uuid-1');
    expect(bilderAusWerten(s.werte)).toMatchObject({
      art: BILDER_ART,
      kategorie: 12,
      seite: 'uuid-1',
    });
    expect(istBilderWert(s.werte[0])).toBe(true);
    const schreibzugriffe = s.log.filter((z) => z.art !== 'LESEN').length;
    await bilderSetzen(s.ort, 12, 'uuid-1');
    expect(s.log.filter((z) => z.art !== 'LESEN')).toHaveLength(schreibzugriffe);
  });

  it('ein anderer Stand ändert den vorhandenen Wert – kein zweiter', async () => {
    const s = fakeSpeicher();
    await bilderSetzen(s.ort, 12, 'uuid-1');
    await bilderSetzen(s.ort, 13, 'uuid-2');
    expect(s.werte).toHaveLength(1);
    expect(bilderAusWerten(s.werte)).toMatchObject({ kategorie: 13, seite: 'uuid-2' });
  });

  it('das Lesen der Website meldet ihn nicht als Problem und zählt ihn nicht als Inhalt', async () => {
    const s = fakeSpeicher();
    await bilderSetzen(s.ort, 12, 'uuid-1');
    const w = websiteAusWerten(s.werte);
    expect(w.probleme).toEqual([]);
    expect(w.seiten).toEqual([]);
  });
});

/** Ein Wiki im Arbeitsspeicher plus der Speicher der Erweiterung – gebaut wie `BilderPort`, damit getestet wird, was wirklich aufgerufen wird. */
function wikiAufbauen() {
  const s = fakeSpeicher();
  const wiki = {
    kategorien: [] as { id: number; name: string }[],
    seiten: new Map<number, { identifier: string }[]>(),
    posts: [] as string[],
    /** ChurchTools „nimmt an“ (201), legt aber nichts an. */
    ignoriere: null as 'kategorie' | 'seite' | null,
    /** Der Wert bleibt unbeschreibbar (503). */
    wertFehler: false,
  };
  const port: BilderPort = {
    ...s.port,
    daten: ((pfad: string) => {
      if (pfad === '/wiki/categories')
        return Promise.resolve(wiki.kategorien.map((k) => ({ ...k })));
      const m = /^\/wiki\/categories\/(\d+)\/pages$/.exec(pfad);
      if (m) return Promise.resolve([...(wiki.seiten.get(Number(m[1])) ?? [])]);
      return s.port.daten(pfad);
    }) as BilderPort['daten'],
    schreibe: (pfad, auftrag) => {
      if (wiki.wertFehler) return Promise.reject(fehlerMit(503));
      return s.port.schreibe(pfad, auftrag);
    },
    anlegen: ((pfad: string, json: unknown) => {
      wiki.posts.push(pfad);
      if (pfad === '/wiki/categories') {
        const id = 300 + wiki.kategorien.length + 1;
        if (wiki.ignoriere !== 'kategorie')
          wiki.kategorien.push({ id, name: (json as { name: string }).name });
        return Promise.resolve({ id });
      }
      const k = Number(/categories\/(\d+)\//.exec(pfad)?.[1]);
      const identifier = `uuid-${k}-${(wiki.seiten.get(k) ?? []).length}`;
      if (wiki.ignoriere !== 'seite')
        wiki.seiten.set(k, [...(wiki.seiten.get(k) ?? []), { identifier }]);
      return Promise.resolve({ identifier });
    }) as BilderPort['anlegen'],
  };
  return { s, wiki, port };
}

describe('bildablageSicherstellen', () => {
  it('Wert fehlt: legt Kategorie und Seite an, liest nach, schreibt DANN den Wert (und liest ihn nach)', async () => {
    const { s, wiki, port } = wikiAufbauen();
    const b = await bildablageSicherstellen(port, s.ort, 'Website');
    expect(wiki.kategorien).toEqual([{ id: 301, name: bilderKategorieName('Website') }]);
    expect(wiki.kategorien[0].name).toBe('Website: Bilder · Website');
    expect(wiki.seiten.get(301)).toHaveLength(1);
    expect(wiki.posts).toEqual(['/wiki/categories', '/wiki/categories/301/pages']);
    expect(b).toMatchObject({ kategorie: 301, seite: 'uuid-301-0' });
    expect(bilderAusWerten(s.werte)).toMatchObject({ kategorie: 301, seite: 'uuid-301-0' });
    expect(BILDER_SEITE_TITEL).toBe('Bilder');
  });

  it('vorhanden (Kategorie und Seite stehen im Wiki): wiederverwendet, nichts angelegt, nichts geschrieben', async () => {
    const { s, wiki, port } = wikiAufbauen();
    await bildablageSicherstellen(port, s.ort, 'Website');
    wiki.posts.length = 0;
    const schreibzugriffe = s.log.filter((z) => z.art !== 'LESEN').length;
    const b = await bildablageSicherstellen(port, s.ort, 'Website');
    expect(b).toMatchObject({ kategorie: 301, seite: 'uuid-301-0' });
    expect(wiki.posts).toEqual([]);
    expect(s.log.filter((z) => z.art !== 'LESEN')).toHaveLength(schreibzugriffe);
  });

  it('Kategorie im Wiki gelöscht: eine neue wird angelegt, der Wert zeigt danach auf die neue', async () => {
    const { s, wiki, port } = wikiAufbauen();
    await bildablageSicherstellen(port, s.ort, 'Website');
    wiki.kategorien = [];
    wiki.seiten.clear();
    const b = await bildablageSicherstellen(port, s.ort, 'Website');
    expect(b.kategorie).toBe(301); // der Nachbau vergibt wieder die erste Nummer
    expect(wiki.posts).toHaveLength(4);
    expect(s.werte).toHaveLength(1);
    expect(bilderAusWerten(s.werte)).toMatchObject({ kategorie: 301, seite: 'uuid-301-0' });
  });

  it('nur die Seite ist weg: die Kategorie bleibt, die Seite „Bilder“ wird neu angelegt', async () => {
    const { s, wiki, port } = wikiAufbauen();
    await bildablageSicherstellen(port, s.ort, 'Website');
    wiki.seiten.clear();
    wiki.posts.length = 0;
    const b = await bildablageSicherstellen(port, s.ort, 'Website');
    expect(wiki.posts).toEqual(['/wiki/categories/301/pages']);
    expect(wiki.kategorien).toHaveLength(1);
    expect(b.kategorie).toBe(301);
  });

  it('ChurchTools meldet „angelegt“, die Kategorie steht aber nicht in der Liste: wirft, schreibt keinen Wert', async () => {
    const { s, wiki, port } = wikiAufbauen();
    wiki.ignoriere = 'kategorie';
    await expect(bildablageSicherstellen(port, s.ort, 'Website')).rejects.toMatchObject({
      status: 502,
    });
    expect(s.werte).toEqual([]);
    expect(wiki.posts).toEqual(['/wiki/categories']); // keine Seite in einer Kategorie, die es nicht gibt
  });

  it('die Seite „Bilder“ steht nicht in der Seitenliste: wirft, schreibt keinen Wert', async () => {
    const { s, wiki, port } = wikiAufbauen();
    wiki.ignoriere = 'seite';
    await expect(bildablageSicherstellen(port, s.ort, 'Website')).rejects.toMatchObject({
      status: 502,
    });
    expect(s.werte).toEqual([]);
  });

  it('der Wert lässt sich nicht schreiben (503): wirft; Kategorie und Seite bleiben stehen (nichts wird gelöscht)', async () => {
    const { s, wiki, port } = wikiAufbauen();
    wiki.wertFehler = true;
    await expect(
      bildablageSicherstellen(port, { ...s.ort, p: port }, 'Website'),
    ).rejects.toMatchObject({ status: 503 });
    expect(wiki.kategorien).toHaveLength(1);
    expect(wiki.seiten.get(301)).toHaveLength(1);
    expect(s.werte).toEqual([]);
  });

  it('der Wert zeigt auf eine Kategorie, die es noch gibt, aber ohne die Seite: nur die Seite wird ergänzt', async () => {
    const { s, wiki, port } = wikiAufbauen();
    wiki.kategorien.push({ id: 555, name: 'irgendwas' });
    await bilderSetzen(s.ort, 555, 'weg');
    const b = await bildablageSicherstellen(port, s.ort, 'Website');
    expect(b.kategorie).toBe(555);
    expect(wiki.posts).toEqual(['/wiki/categories/555/pages']);
  });

  it('Lesefehler des Wikis (504) werden geworfen – es wird nichts „frisch angelegt“', async () => {
    const { s, wiki, port } = wikiAufbauen();
    await bildablageSicherstellen(port, s.ort, 'Website');
    wiki.posts.length = 0;
    const kaputt: BilderPort = {
      ...port,
      daten: (pfad: string) =>
        pfad.startsWith('/wiki') ? Promise.reject(fehlerMit(504)) : port.daten(pfad),
    };
    await expect(bildablageSicherstellen(kaputt, s.ort, 'Website')).rejects.toMatchObject({
      status: 504,
    });
    expect(wiki.posts).toEqual([]);
  });
});
