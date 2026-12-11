import { describe, expect, it } from 'vitest';
import { bildRefSchema, type BildRef } from './modell';
import { PLATZHALTER_BILD } from './vorlagen';
import {
  BILDER_SEITE_TITEL,
  ablageBildHochladen,
  ablageBildLoeschen,
  ablageBilderAus,
  ablageHochladen,
  ablageSchriftenAus,
  ablageBilderLesen,
  ablagePfad,
  bildIdAusAdresse,
  bilderKategorieName,
  bildablageSicherstellen,
  ctBildAdresse,
  istCtBild,
  type AblagePort,
  type BilderPort,
} from './bilder';
import type { Benutzung } from './bildBenutzung';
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

// ── Die Dateien der Bildablage (W4-2a) ─────────────────────────────────────────────────────────────────────────────────

const hashZu = (id: number): string => id.toString(16).padStart(8, '0').repeat(4);
/** Ein Eintrag der Dateiliste, wie ChurchTools ihn liefert (gemessen 11.12.2026, gekürzt). */
const roh = (id: number, name: string, angelegt: string | null, w = 3000, h = 2000) => ({
  id,
  name,
  imageUrl: `${BASIS}/images/${id}/${hashZu(id)}`,
  fileUrl: `${BASIS}/files/${id}`,
  imageMetadata: { aspectRatio: w / h, width: w, height: h },
  type: 'file',
  size: 1_136_348,
  meta: angelegt ? { createdDate: angelegt, modifiedDate: angelegt } : {},
});
const SCHRIFT = {
  id: 2599,
  name: 'Quicksand.woff2',
  fileUrl: `${BASIS}/files/2599`,
  type: 'file',
  size: 40_000,
};

describe('ablageBilderAus – die Dateiliste als Bilder', () => {
  it('Nicht-Bilder (ohne imageUrl) bleiben weg', () => {
    const l = ablageBilderAus([roh(1, 'a.jpg', '2026-12-01T10:00:00Z'), SCHRIFT]);
    expect(l.map((b) => b.name)).toEqual(['a.jpg']);
  });

  it('neueste zuerst; ohne Datum und bei Gleichstand zählt die Dateinummer absteigend', () => {
    const l = ablageBilderAus([
      roh(5, 'alt.jpg', '2026-12-01T10:00:00Z'),
      roh(9, 'neu.jpg', '2026-12-11T09:11:33Z'),
      roh(7, 'gleich-a.jpg', '2026-12-05T10:00:00Z'),
      roh(8, 'gleich-b.jpg', '2026-12-05T10:00:00Z'),
      roh(3, 'ohne-datum.jpg', null),
      roh(4, 'ohne-datum-neuer.jpg', null),
    ]);
    expect(l.map((b) => b.name)).toEqual([
      'neu.jpg',
      'gleich-b.jpg',
      'gleich-a.jpg',
      'alt.jpg',
      'ohne-datum-neuer.jpg',
      'ohne-datum.jpg',
    ]);
  });

  it('baut das BildRef aus Kennung und Maßen – und das besteht das Schema und hat eine Adresse', () => {
    const [b] = ablageBilderAus([roh(2539, 'w42-form.jpg', '2026-12-11T09:11:33Z', 3000, 3000)]);
    expect(b.bild).toEqual({ id: `2539/${hashZu(2539)}`, breite: 3000, hoehe: 3000 });
    expect(bildRefSchema.safeParse(b.bild).success).toBe(true);
    expect(ctBildAdresse(BASIS, b.bild, 480)).toContain(`/images/2539/${hashZu(2539)}?w=480`);
    expect(b).toMatchObject({ dateiId: 2539, name: 'w42-form.jpg', groesse: 1_136_348 });
  });

  it('fehlen oder passen die Maße nicht, stehen sie nicht im BildRef (kein undefined im Baustein)', () => {
    const e = { ...roh(11, 'x.jpg', null), imageMetadata: { width: 0, height: 'viel' } };
    const [b] = ablageBilderAus([e]);
    expect('breite' in b.bild).toBe(false);
    expect('hoehe' in b.bild).toBe(false);
  });

  it('kaputte Einträge und Nicht-Listen werfen nicht', () => {
    expect(ablageBilderAus(null)).toEqual([]);
    expect(ablageBilderAus({ data: [] })).toEqual([]);
    expect(
      ablageBilderAus([
        null,
        3,
        'x',
        { imageUrl: 7 },
        { id: 'zz', imageUrl: `${BASIS}/images/1/${hashZu(1)}` },
      ]),
    ).toEqual([]);
  });

  it('bildIdAusAdresse: nur …/images/<dateiId>/<hash>, auch mit Abfrage', () => {
    expect(bildIdAusAdresse(`${BASIS}/images/4711/${HASH}`)).toBe(`4711/${HASH}`);
    expect(bildIdAusAdresse(`${BASIS}/images/4711/${HASH}?w=10`)).toBe(`4711/${HASH}`);
    expect(bildIdAusAdresse(`${BASIS}/files/4711`)).toBeNull();
    expect(bildIdAusAdresse(undefined)).toBeNull();
  });

  it('der Pfad: /files/wiki_<kategorie>/<seite> mit maskierter Seite', () => {
    expect(ablagePfad({ kategorie: 951, seite: 'a b/c' })).toBe('/files/wiki_951/a%20b%2Fc');
  });
});

describe('ablageSchriftenAus – dieselbe Dateiliste als Schriften (W4-3b)', () => {
  it('nur .woff2 mit fileUrl; Bilder und andere Dateien bleiben draußen, die Endung zählt ohne Rücksicht auf Groß-/Kleinschreibung', () => {
    const l = ablageSchriftenAus([
      roh(1, 'a.jpg', '2026-12-01T10:00:00Z'),
      SCHRIFT,
      { ...SCHRIFT, id: 2600, name: 'GROSS.WOFF2' },
      { ...SCHRIFT, id: 2601, name: 'alt.ttf' },
      { ...SCHRIFT, id: 2602, name: 'woff2' },
      { ...SCHRIFT, id: 2603, name: 'ohne-adresse.woff2', fileUrl: undefined },
      { ...SCHRIFT, id: 2604, name: 'leer.woff2', fileUrl: '' },
      { ...SCHRIFT, id: 2605, name: 'zahl.woff2', fileUrl: 7 },
    ]);
    expect(l.map((x) => x.name).sort()).toEqual(['GROSS.WOFF2', 'Quicksand.woff2']);
  });

  it('die Adresse ist die fileUrl aus der Liste – nicht selbst gebaut (auch relativ); Größe und Zeit kommen mit', () => {
    const [s] = ablageSchriftenAus([
      {
        ...SCHRIFT,
        fileUrl: '/?q=public/filedownload&id=2599&filename=Quicksand.woff2',
        meta: { createdDate: '2026-12-11T09:11:33Z' },
      },
    ]);
    expect(s).toEqual({
      dateiId: 2599,
      name: 'Quicksand.woff2',
      groesse: 40_000,
      erstellt: '2026-12-11T09:11:33Z',
      adresse: '/?q=public/filedownload&id=2599&filename=Quicksand.woff2',
    });
  });

  it('neueste zuerst – dieselbe Reihenfolge wie bei den Bildern', () => {
    const mit = (id: number, angelegt: string | null) => ({
      ...SCHRIFT,
      id,
      name: `s${id}.woff2`,
      meta: angelegt ? { createdDate: angelegt } : {},
    });
    const l = ablageSchriftenAus([
      mit(5, '2026-12-01T10:00:00Z'),
      mit(9, '2026-12-11T09:11:33Z'),
      mit(3, null),
      mit(4, null),
    ]);
    expect(l.map((x) => x.dateiId)).toEqual([9, 5, 4, 3]);
  });

  it('kaputte Einträge und Nicht-Listen werfen nicht', () => {
    expect(ablageSchriftenAus(null)).toEqual([]);
    expect(ablageSchriftenAus([null, 3, 'x', { name: 'a.woff2', fileUrl: 'x' }])).toEqual([]);
  });

  it('umgekehrt: ablageBilderAus lässt die Schriften weg (die Bilderliste zeigt keine)', () => {
    expect(ablageBilderAus([SCHRIFT])).toEqual([]);
  });
});

const ABLAGE = { kategorie: 951, seite: 'seite-1' };

/** Ein Nachbau der Ablage: `liste` ist, was ChurchTools gerade führt; `hochladen` verhält sich, wie der Test es will. */
function ablagePort(o: {
  liste: unknown[];
  hochladen?: (datei: File) => unknown;
  loeschen?: (pfad: string) => unknown;
  lesenSchlaegtFehl?: (nr: number) => boolean;
}) {
  const aufrufe = { lesen: 0, hochladen: 0, loeschen: [] as string[] };
  const port: AblagePort = {
    lesen: () => {
      aufrufe.lesen++;
      if (o.lesenSchlaegtFehl?.(aufrufe.lesen)) return Promise.reject(fehlerMit(504));
      return Promise.resolve(structuredClone(o.liste));
    },
    hochladen: async (_pfad, datei) => {
      aufrufe.hochladen++;
      return o.hochladen ? await o.hochladen(datei) : { data: [] };
    },
    loeschen: async (pfad) => {
      aufrufe.loeschen.push(pfad);
      return o.loeschen ? await o.loeschen(pfad) : null;
    },
    fehler: (status, meldung) => Object.assign(new Error(meldung), { status }),
  };
  return { port, aufrufe };
}
const DATEI = new File(['x'], 'neu.jpg', { type: 'image/jpeg' });

describe('ablageBildHochladen – ein 200 ist kein Beleg, die Liste entscheidet', () => {
  it('200, aber nicht in der Liste → Meldung (und das ist kein stiller Erfolg)', async () => {
    const { port } = ablagePort({
      liste: [roh(1, 'a.jpg', '2026-12-01T10:00:00Z')],
      hochladen: () => ({ data: [roh(2, 'neu.jpg', '2026-12-11T10:00:00Z')] }),
    });
    await expect(ablageBildHochladen(port, ABLAGE, DATEI)).rejects.toMatchObject({
      status: 502,
      message: expect.stringContaining('nicht zu finden'),
    });
  });

  it('wiedergefunden: das Bild, dessen Nummer die Antwort nannte – samt frischer Liste', async () => {
    const liste: unknown[] = [roh(1, 'a.jpg', '2026-12-01T10:00:00Z')];
    const { port } = ablagePort({
      liste,
      hochladen: () => {
        liste.push(
          roh(2, 'neu.jpg', '2026-12-11T10:00:00Z'),
          roh(3, 'fremd.jpg', '2026-12-11T10:00:01Z'),
        );
        return { data: [roh(2, 'neu.jpg', '2026-12-11T10:00:00Z')] };
      },
    });
    const r = await ablageBildHochladen(port, ABLAGE, DATEI);
    expect(r.neu.name).toBe('neu.jpg'); // nicht das fremde, neuere
    expect(r.liste.map((b) => b.name)).toEqual(['fremd.jpg', 'neu.jpg', 'a.jpg']);
  });

  it('nennt die Antwort keine Nummer, gilt das neueste Bild, das vorher nicht da war', async () => {
    const liste: unknown[] = [roh(1, 'a.jpg', '2026-12-01T10:00:00Z')];
    const { port } = ablagePort({
      liste,
      hochladen: () => {
        liste.push(roh(2, 'neu.jpg', '2026-12-11T10:00:00Z'));
        return null;
      },
    });
    expect((await ablageBildHochladen(port, ABLAGE, DATEI)).neu.name).toBe('neu.jpg');
  });

  it('Fehler beim Hochladen (504) → die Liste wird TROTZDEM neu gelesen; ist die Datei da, ist es ein Erfolg', async () => {
    const liste: unknown[] = [];
    const { port, aufrufe } = ablagePort({
      liste,
      hochladen: () => {
        liste.push(roh(2, 'neu.jpg', '2026-12-11T10:00:00Z'));
        throw fehlerMit(504);
      },
    });
    const r = await ablageBildHochladen(port, ABLAGE, DATEI);
    expect(r.neu.name).toBe('neu.jpg');
    expect(aufrufe.lesen).toBe(2); // vorher und nachher
  });

  it('Fehler beim Hochladen und nichts in der Liste → der Fehler selbst (z. B. kein Recht)', async () => {
    const { port, aufrufe } = ablagePort({
      liste: [],
      hochladen: () => {
        throw fehlerMit(403);
      },
    });
    await expect(ablageBildHochladen(port, ABLAGE, DATEI)).rejects.toMatchObject({ status: 403 });
    expect(aufrufe.lesen).toBe(2);
  });

  it('Lesefehler VOR dem Hochladen → es wird nichts hochgeladen', async () => {
    const { port, aufrufe } = ablagePort({ liste: [], lesenSchlaegtFehl: (n) => n === 1 });
    await expect(ablageBildHochladen(port, ABLAGE, DATEI)).rejects.toMatchObject({ status: 504 });
    expect(aufrufe.hochladen).toBe(0);
  });

  it('Hochladen ging durch, aber die Liste danach lässt sich nicht lesen → Meldung „vermutlich hochgeladen“, kein Verlust-Alarm', async () => {
    const { port } = ablagePort({ liste: [], lesenSchlaegtFehl: (n) => n === 2 });
    await expect(ablageBildHochladen(port, ABLAGE, DATEI)).rejects.toMatchObject({
      status: 502,
      message: expect.stringContaining('vermutlich hochgeladen'),
    });
  });

  it('ablageBilderLesen wirft einen Lesefehler, statt eine leere Liste zu melden', async () => {
    const { port } = ablagePort({ liste: [], lesenSchlaegtFehl: () => true });
    await expect(ablageBilderLesen(port, ABLAGE)).rejects.toMatchObject({ status: 504 });
  });
});

describe('ablageHochladen – dasselbe für Schriften (W4-3b)', () => {
  const WOFF = new File(['wOF2'], 'Meine_Schrift.woff2');
  const woff = (id: number, name: string, angelegt: string) => ({
    ...SCHRIFT,
    id,
    name,
    meta: { createdDate: angelegt },
  });

  it('findet die neue Schrift (Nummer aus der Antwort) und liefert die rohe Liste für BEIDE Listen', async () => {
    const liste: unknown[] = [roh(1, 'a.jpg', '2026-12-01T10:00:00Z'), SCHRIFT];
    const { port } = ablagePort({
      liste,
      hochladen: () => {
        liste.push(woff(2700, 'Meine_Schrift.woff2', '2026-12-11T10:00:00Z'));
        return { data: [{ id: 2700 }] };
      },
    });
    const r = await ablageHochladen(port, ABLAGE, WOFF, ablageSchriftenAus);
    expect(r.neu.dateiId).toBe(2700);
    expect(ablageSchriftenAus(r.roh).map((x) => x.name)).toEqual([
      'Meine_Schrift.woff2',
      'Quicksand.woff2',
    ]);
    expect(ablageBilderAus(r.roh).map((x) => x.name)).toEqual(['a.jpg']);
  });

  it('vorher/nachher zählt über die Dateinummer: eine schon vorhandene Schrift gleichen Namens ist nicht „neu“', async () => {
    const liste: unknown[] = [woff(2599, 'Meine_Schrift.woff2', '2026-12-01T10:00:00Z')];
    const { port } = ablagePort({
      liste,
      hochladen: () => {
        liste.push(woff(2700, 'Meine_Schrift.woff2', '2026-12-11T10:00:00Z'));
        return null;
      },
    });
    expect((await ablageHochladen(port, ABLAGE, WOFF, ablageSchriftenAus)).neu.dateiId).toBe(2700);
  });

  it('Fehler beim Hochladen, die Datei ist aber da → Erfolg; nicht gefunden → Meldung „in der Ablage“', async () => {
    const liste: unknown[] = [];
    const a = ablagePort({
      liste,
      hochladen: () => {
        liste.push(woff(2700, 'Meine_Schrift.woff2', '2026-12-11T10:00:00Z'));
        throw fehlerMit(504);
      },
    });
    expect((await ablageHochladen(a.port, ABLAGE, WOFF, ablageSchriftenAus)).neu.dateiId).toBe(
      2700,
    );
    const b = ablagePort({ liste: [], hochladen: () => ({ data: [{ id: 5 }] }) });
    await expect(ablageHochladen(b.port, ABLAGE, WOFF, ablageSchriftenAus)).rejects.toMatchObject({
      status: 502,
      message: expect.stringContaining('in der Ablage'),
    });
    const c = ablagePort({ liste: [], lesenSchlaegtFehl: (n) => n === 1 });
    await expect(ablageHochladen(c.port, ABLAGE, WOFF, ablageSchriftenAus)).rejects.toMatchObject({
      status: 504,
    });
    expect(c.aufrufe.hochladen).toBe(0);
  });
});

describe('ablageBildLoeschen – erst frisch prüfen, dann löschen, dann belegen, dass es weg ist (E-W34)', () => {
  const ZWEI = [roh(1, 'a.jpg', '2026-12-01T10:00:00Z'), roh(2, 'b.jpg', '2026-12-02T10:00:00Z')];
  const bildB = () => ablageBilderAus(ZWEI).find((b) => b.dateiId === 2)!;
  const frei = (): Promise<Benutzung> => Promise.resolve({ art: 'frei' });

  it('frei: DELETE /files/<dateiId>, danach liest es die Liste neu – Erfolg erst, wenn das Bild fehlt', async () => {
    const liste = structuredClone(ZWEI);
    const { port, aufrufe } = ablagePort({
      liste,
      loeschen: () => liste.splice(1, 1),
    });
    const neu = await ablageBildLoeschen(port, ABLAGE, bildB(), frei);
    expect(aufrufe.loeschen).toEqual(['/files/2']);
    expect(neu.map((b) => b.name)).toEqual(['a.jpg']);
  });

  it('benutzt → nichts gelöscht, die Meldung nennt die Seiten', async () => {
    const { port, aufrufe } = ablagePort({ liste: structuredClone(ZWEI) });
    await expect(
      ablageBildLoeschen(port, ABLAGE, bildB(), () =>
        Promise.resolve({ art: 'benutzt', wo: ['Start', 'Über uns'] }),
      ),
    ).rejects.toMatchObject({
      status: 409,
      message: expect.stringContaining('Wird benutzt auf: „Start“, „Über uns“'),
    });
    expect(aufrufe.loeschen).toEqual([]);
  });

  it('unklar (Lesefehler beim Prüfen) → nichts gelöscht', async () => {
    const { port, aufrufe } = ablagePort({ liste: structuredClone(ZWEI) });
    await expect(
      ablageBildLoeschen(port, ABLAGE, bildB(), () =>
        Promise.resolve({ art: 'unklar', grund: 'x' }),
      ),
    ).rejects.toMatchObject({
      status: 409,
      message: expect.stringContaining('lässt sich gerade nicht prüfen'),
    });
    expect(aufrufe.loeschen).toEqual([]);
  });

  it('204, aber das Bild steht noch in der Liste → Meldung statt Erfolg', async () => {
    const { port } = ablagePort({ liste: structuredClone(ZWEI), loeschen: () => null });
    await expect(ablageBildLoeschen(port, ABLAGE, bildB(), frei)).rejects.toMatchObject({
      status: 502,
      message: expect.stringContaining('noch in der Bildablage'),
    });
  });

  it('Fehler beim Löschen (504) und das Bild ist doch weg → Erfolg; ist es noch da → der Fehler selbst', async () => {
    const liste = structuredClone(ZWEI);
    const { port } = ablagePort({
      liste,
      loeschen: () => {
        liste.splice(1, 1);
        throw fehlerMit(504);
      },
    });
    expect((await ablageBildLoeschen(port, ABLAGE, bildB(), frei)).map((b) => b.name)).toEqual([
      'a.jpg',
    ]);
    const { port: port2 } = ablagePort({
      liste: structuredClone(ZWEI),
      loeschen: () => {
        throw fehlerMit(403);
      },
    });
    await expect(ablageBildLoeschen(port2, ABLAGE, bildB(), frei)).rejects.toMatchObject({
      status: 403,
    });
  });

  it('die Liste danach lässt sich nicht lesen → „lässt sich nicht prüfen“, kein Erfolg', async () => {
    const { port } = ablagePort({ liste: structuredClone(ZWEI), lesenSchlaegtFehl: () => true });
    await expect(ablageBildLoeschen(port, ABLAGE, bildB(), frei)).rejects.toMatchObject({
      status: 502,
      message: expect.stringContaining('gelöscht ist, lässt sich gerade nicht prüfen'),
    });
  });

  it('die Benutzung wird bei JEDEM Löschen neu gefragt – zwischenzeitlich benutzt → nicht gelöscht', async () => {
    const liste = structuredClone(ZWEI);
    const { port, aufrufe } = ablagePort({ liste, loeschen: () => liste.splice(1, 1) });
    let benutzt = false;
    const pruefen = (): Promise<Benutzung> =>
      Promise.resolve(benutzt ? { art: 'benutzt', wo: ['Neu'] } : { art: 'frei' });
    benutzt = true; // jemand hat das Bild inzwischen in eine Seite gesetzt
    await expect(ablageBildLoeschen(port, ABLAGE, bildB(), pruefen)).rejects.toMatchObject({
      status: 409,
    });
    expect(aufrufe.loeschen).toEqual([]);
  });
});
