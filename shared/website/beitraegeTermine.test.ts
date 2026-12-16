import { describe, expect, it } from 'vitest';
import {
  InhalteUnlesbar,
  beitraegeAusCt,
  bildreihenfolgeFestigen,
  termineAusCt,
} from './beitraegeTermine';
import { VERFASSER, ctBeitrag, ctBildUrl, ctTermin } from './beitraegeTermine.testutil';
import type { Beitrag } from './render';

const HASH = 'abcdef0123456789abcdef0123456789';

describe('beitraegeAusCt', () => {
  it('liest einen Beitrag: Nummer als Text, Titel, Text unverändert, Datum, Gruppe, Bilder in der Reihenfolge von „images“', () => {
    const roh = ctBeitrag({
      id: 22,
      titel: 'Gartentag im Advent',
      inhalt: 'Liebe Gemeinde,\r\n\r\n**kein Markdown**\n',
      bilder: [4012, 4010, 4011],
    });
    expect(beitraegeAusCt([roh])).toEqual([
      {
        id: '22',
        titel: 'Gartentag im Advent',
        text: 'Liebe Gemeinde,\r\n\r\n**kein Markdown**\n',
        datum: '2026-12-15T10:16:03Z',
        gruppenId: 460,
        gruppenName: 'Gemeindeinfos',
        bilder: [
          { bild: { id: `4012/${HASH}` } },
          { bild: { id: `4010/${HASH}` } },
          { bild: { id: `4011/${HASH}` } },
        ],
      },
    ]);
  });

  it('der Verfasser kommt nie vor: weder Name noch Bildadresse noch Dateinummer seines Bildes', () => {
    const roh = ctBeitrag({ bilder: [4010] });
    // Gegenprobe: die Rohdaten tragen ihn wirklich.
    expect(JSON.stringify(roh)).toContain(VERFASSER.name);
    expect(JSON.stringify(roh)).toContain(`/images/${VERFASSER.bildDatei}/`);
    const aus = JSON.stringify(beitraegeAusCt([roh]));
    expect(aus).not.toContain(VERFASSER.name);
    expect(aus).not.toContain(String(VERFASSER.bildDatei));
    expect(aus).not.toContain('actor');
    expect(aus).not.toContain('createdPerson');
  });

  it('das Datum: erst „publishedDate“, dann „publicationDate“, dann „meta.createdDate“', () => {
    const datum = (roh: Record<string, unknown>) => beitraegeAusCt([ctBeitrag({ roh })])[0].datum;
    expect(datum({})).toBe('2026-12-15T10:16:03Z');
    expect(datum({ publishedDate: null })).toBe('2026-12-14T09:00:00Z'); // publicationDate ist null: createdDate
    expect(datum({ publishedDate: null, publicationDate: '2026-12-20T08:00:00Z' })).toBe(
      '2026-12-20T08:00:00Z',
    );
    expect(datum({ publishedDate: undefined, publicationDate: null })).toBe('2026-12-14T09:00:00Z');
  });

  it('Titel darf leer sein (auch fehlen), ohne Gruppe fehlen Nummer und Name der Gruppe', () => {
    const [b] = beitraegeAusCt([ctBeitrag({ titel: null, gruppe: null })]);
    expect(b.titel).toBe('');
    expect(b).not.toHaveProperty('gruppenId');
    expect(b).not.toHaveProperty('gruppenName');
  });

  it('Bilder: fehlt „images“, gelten die aus „imagesMeta“; was keine Bildadresse ist, fällt weg; keine Doppelten', () => {
    const roh = ctBeitrag({ bilder: [4010, 4011] });
    const ohneImages = { ...roh, images: undefined };
    expect(beitraegeAusCt([ohneImages])[0].bilder.map((b) => b.bild.id)).toEqual([
      `4010/${HASH}`,
      `4011/${HASH}`,
    ]);
    const gemischt = {
      ...roh,
      images: [
        ctBildUrl(4010),
        'https://ct.beispiel.example/files/9/x.pdf',
        42,
        null,
        `${ctBildUrl(4010)}?w=800`,
        ctBildUrl(4011),
      ],
    };
    expect(beitraegeAusCt([gemischt])[0].bilder.map((b) => b.bild.id)).toEqual([
      `4010/${HASH}`,
      `4011/${HASH}`,
    ]);
  });

  it('Beschreibung: über dieselbe Bildkennung zugeordnet; leer, Leerraum und null bedeuten kein Feld', () => {
    const [b] = beitraegeAusCt([
      ctBeitrag({
        bilder: [4010, 4011, 4012],
        beschreibungen: { 4010: '  Die Gruppe beim Laubharken ', 4011: '   ', 4012: null },
      }),
    ]);
    expect(b.bilder).toEqual([
      { bild: { id: `4010/${HASH}` }, beschreibung: 'Die Gruppe beim Laubharken' },
      { bild: { id: `4011/${HASH}` } },
      { bild: { id: `4012/${HASH}` } },
    ]);
    // Die Beschreibung folgt dem Bild, nicht der Stelle in der Liste: „imagesMeta“ in anderer Reihenfolge und mit anderer Adressform.
    const roh = ctBeitrag({ bilder: [4010, 4011], beschreibungen: { 4011: 'Zweites' } });
    const umgedreht = {
      ...roh,
      imagesMeta: [...(roh.imagesMeta as object[])].reverse().map((m) => ({
        ...m,
        imageUrl: `${(m as { imageUrl: string }).imageUrl}?w=1`,
      })),
    };
    expect(beitraegeAusCt([umgedreht])[0].bilder).toEqual([
      { bild: { id: `4010/${HASH}` } },
      { bild: { id: `4011/${HASH}` }, beschreibung: 'Zweites' },
    ]);
  });

  it('eine leere Liste ist gültig', () => {
    expect(beitraegeAusCt([])).toEqual([]);
  });

  it('keine Liste → InhalteUnlesbar (nie still leer), die Meldung nennt keine Inhalte', () => {
    for (const roh of [undefined, null, {}, 'Text', 42, { data: [] }]) {
      expect(() => beitraegeAusCt(roh)).toThrow(InhalteUnlesbar);
    }
    try {
      beitraegeAusCt({ geheimer: VERFASSER.name });
    } catch (e) {
      expect((e as Error).message).not.toContain(VERFASSER.name);
      expect((e as Error).message).toMatch(/bisherige Website bleibt/);
    }
  });

  it('ein Eintrag ohne brauchbare Nummer oder Zeitpunkt → InhalteUnlesbar', () => {
    for (const roh of [
      ctBeitrag({ roh: { id: null } }),
      ctBeitrag({ roh: { id: 'abc' } }),
      ctBeitrag({ roh: { id: undefined } }),
      ctBeitrag({ roh: { publishedDate: 'gestern', publicationDate: null } }),
      ctBeitrag({ roh: { publishedDate: null, publicationDate: null, meta: {} } }),
      ctBeitrag({ roh: { publishedDate: null, publicationDate: null, meta: null } }),
      null,
      'Eintrag',
    ])
      expect(() => beitraegeAusCt([ctBeitrag(), roh]), JSON.stringify(roh)).toThrow(
        InhalteUnlesbar,
      );
  });

  it('feste Sortierung: neueste zuerst, bei gleichem Zeitpunkt die höhere Nummer zuerst – egal in welcher Reihenfolge es kommt', () => {
    const e = (id: number, publishedDate: string) => ctBeitrag({ id, roh: { publishedDate } });
    const eingabe = [
      e(5, '2026-12-01T10:00:00Z'),
      e(7, '2026-12-03T10:00:00Z'),
      e(9, '2026-12-03T10:00:00Z'),
      e(2, '2026-12-03T10:00:00Z'),
      e(11, '2026-11-01T10:00:00Z'),
    ];
    const erwartet = ['9', '7', '2', '5', '11'];
    expect(beitraegeAusCt(eingabe).map((b) => b.id)).toEqual(erwartet);
    expect(beitraegeAusCt([...eingabe].reverse()).map((b) => b.id)).toEqual(erwartet);
    expect(
      beitraegeAusCt([eingabe[2], eingabe[4], eingabe[0], eingabe[3], eingabe[1]]).map((b) => b.id),
    ).toEqual(erwartet);
  });
});

describe('termineAusCt', () => {
  it('liest einen Termin: Beginn und Ende aus „calculated“ in „appointment“ – das äußere, veraltete Paar zählt nicht', () => {
    const [t] = termineAusCt([ctTermin()]);
    expect(t).toEqual({
      titel: 'Gebetsabend',
      beginn: '2026-12-16T18:30:00Z',
      ende: '2026-12-16T20:00:00Z',
      ganztaegig: false,
      kalenderId: 7,
      ort: 'Gemeindehaus, kleiner Saal',
    });
  });

  it('nur das äußere Paar vorhanden (ältere Form): es gilt als Rückfall', () => {
    const roh = ctTermin({ titel: 'Alt' });
    const alt = {
      base: (roh.appointment as { base: object }).base,
      calculated: (roh.appointment as { calculated: object }).calculated,
    };
    expect(termineAusCt([alt])[0].titel).toBe('Alt');
    expect(termineAusCt([alt])[0].kalenderId).toBe(7);
  });

  it('ganztägig: nur der Tag, Ende einschließlich; mehrtägig bleibt mehrtägig', () => {
    const [eintag, mehrtag] = termineAusCt([
      ctTermin({ ganztaegig: true, beginn: '2026-08-01', ende: '2026-08-01' }),
      ctTermin({ id: 302, ganztaegig: true, beginn: '2026-08-03', ende: '2026-08-07' }),
    ]);
    expect(eintag).toMatchObject({ ganztaegig: true, beginn: '2026-08-01', ende: '2026-08-01' });
    expect(mehrtag).toMatchObject({ beginn: '2026-08-03', ende: '2026-08-07' });
  });

  it('Ort: „name“, sonst „meetingAt“, sonst „Straße, PLZ Ort“ aus dem, was da ist, sonst kein Feld', () => {
    const ort = (adresse: Record<string, unknown> | null) =>
      termineAusCt([ctTermin({ adresse })])[0].ort;
    expect(ort({ name: 'Gemeindehaus', street: 'Musterweg 1', zip: '53797', city: 'Lohmar' })).toBe(
      'Gemeindehaus',
    );
    expect(ort({ name: ' ', meetingAt: 'Am Eingang', street: 'Musterweg 1' })).toBe('Am Eingang');
    expect(ort({ street: 'Musterweg 1', zip: '53797', city: 'Lohmar' })).toBe(
      'Musterweg 1, 53797 Lohmar',
    );
    expect(ort({ street: 'Musterweg 1' })).toBe('Musterweg 1');
    expect(ort({ zip: '53797', city: 'Lohmar' })).toBe('53797 Lohmar');
    expect(ort({ city: 'Lohmar' })).toBe('Lohmar');
    expect(ort({ name: null, street: '', zip: null, city: '  ', meetingAt: null })).toBeUndefined();
    expect(ort(null)).toBeUndefined();
    expect(termineAusCt([ctTermin({ adresse: null })])[0]).not.toHaveProperty('ort');
  });

  it('Untertitel, Beschreibung und Bild nur, wenn vorhanden (Leerraum zählt als leer); das Bild mit Maßen', () => {
    const leer = termineAusCt([ctTermin({ untertitel: '  ', beschreibung: ' \n ' })])[0];
    expect(leer).not.toHaveProperty('untertitel');
    expect(leer).not.toHaveProperty('beschreibung');
    expect(leer).not.toHaveProperty('bild');
    const voll = termineAusCt([
      ctTermin({
        untertitel: 'mit Kinderprogramm',
        beschreibung: 'Ein Nachmittag.\n\nKuchen!',
        bild: 4020,
      }),
    ])[0];
    expect(voll).toMatchObject({
      untertitel: 'mit Kinderprogramm',
      beschreibung: 'Ein Nachmittag.\n\nKuchen!',
      bild: { id: `4020/${HASH}`, breite: 1200, hoehe: 800 },
    });
    // Maße, die nicht taugen, fehlen – das Bild bleibt.
    const rohMitBild = ctTermin({ bild: 4020 });
    const base = (rohMitBild.appointment as { base: Record<string, unknown> }).base;
    base.image = { imageUrl: ctBildUrl(4020), imageMetadata: { width: 'breit', height: -3 } };
    expect(termineAusCt([rohMitBild])[0].bild).toEqual({ id: `4020/${HASH}` });
    // Ein Bild ohne ChurchTools-Adresse gibt es nicht.
    base.image = { imageUrl: 'https://fremd.example/bild.png' };
    expect(termineAusCt([rohMitBild])[0]).not.toHaveProperty('bild');
  });

  it('der Link des Termins und „isInternal“ werden nicht übernommen', () => {
    const roh = ctTermin();
    expect(JSON.stringify(roh)).toContain('beispiel.example/anmeldung');
    expect(JSON.stringify(termineAusCt([roh]))).not.toMatch(/anmeldung|link|isInternal/);
  });

  it('eine leere Liste ist gültig; keine Liste, kein Eintrag oder fehlende Nummer/Kalender/Zeit → InhalteUnlesbar', () => {
    expect(termineAusCt([])).toEqual([]);
    for (const roh of [undefined, null, {}, 'x'])
      expect(() => termineAusCt(roh)).toThrow(InhalteUnlesbar);
    const ohne = (feld: string, wert: unknown) => {
      const t = ctTermin();
      const innen = t.appointment as {
        base: Record<string, unknown>;
        calculated: Record<string, unknown>;
      };
      if (feld === 'startDate' || feld === 'endDate') innen.calculated[feld] = wert;
      else innen.base[feld] = wert;
      return t;
    };
    for (const kaputt of [
      ohne('id', null),
      ohne('id', 'x'),
      ohne('calendar', null),
      ohne('calendar', { id: null }),
      ohne('startDate', undefined),
      ohne('startDate', 'bald'),
      ohne('endDate', undefined),
      ohne('endDate', 12),
      null,
      'Termin',
    ])
      expect(() => termineAusCt([ctTermin(), kaputt])).toThrow(InhalteUnlesbar);
  });

  it('feste Sortierung: nach Beginn, bei Gleichstand nach Termin-Nummer – egal in welcher Reihenfolge es kommt', () => {
    const t = (id: number, beginn: string) =>
      ctTermin({ id, titel: `T${id}`, beginn, ende: beginn });
    const eingabe = [
      t(9, '2026-12-20T10:00:00Z'),
      t(4, '2026-12-16T10:00:00Z'),
      t(3, '2026-12-16T10:00:00Z'),
      t(1, '2026-12-30T10:00:00Z'),
    ];
    const erwartet = ['T3', 'T4', 'T9', 'T1'];
    expect(termineAusCt(eingabe).map((x) => x.titel)).toEqual(erwartet);
    expect(termineAusCt([...eingabe].reverse()).map((x) => x.titel)).toEqual(erwartet);
  });
});

describe('bildreihenfolgeFestigen', () => {
  const beitrag = (id: number, bilder: number[]) => beitraegeAusCt([ctBeitrag({ id, bilder })])[0];
  const ids = (b: Beitrag) => b.bilder.map((x) => x.bild.id.split('/')[0]);

  it('derselbe Satz Bilder in anderer Reihenfolge (ChurchTools hat keine feste) → aufsteigend nach Dateinummer', () => {
    const a = beitrag(1, [4012, 4010, 4011]);
    const b = beitrag(1, [4011, 4012, 4010]);
    expect(ids(bildreihenfolgeFestigen([a], [b])[0])).toEqual(['4010', '4011', '4012']);
    expect(ids(bildreihenfolgeFestigen([b], [a])[0])).toEqual(['4010', '4011', '4012']);
  });

  it('Dateinummern sind Zahlen, keine Zeichenfolgen (9 vor 10)', () => {
    const a = beitrag(1, [10, 9, 100]);
    const b = beitrag(1, [100, 10, 9]);
    expect(ids(bildreihenfolgeFestigen([a], [b])[0])).toEqual(['9', '10', '100']);
  });

  it('gleiche Reihenfolge in beiden Abrufen → unverändert (ChurchTools hat eine feste, auch wenn sie nicht aufsteigend ist)', () => {
    const a = beitrag(1, [4012, 4010, 4011]);
    const b = beitrag(1, [4012, 4010, 4011]);
    expect(ids(bildreihenfolgeFestigen([a], [b])[0])).toEqual(['4012', '4010', '4011']);
  });

  it('andere Bilder, andere Anzahl oder Beitrag fehlt im zweiten Abruf → unverändert', () => {
    const a = beitrag(1, [4012, 4010]);
    expect(ids(bildreihenfolgeFestigen([a], [beitrag(1, [4010, 4013])])[0])).toEqual([
      '4012',
      '4010',
    ]);
    expect(ids(bildreihenfolgeFestigen([a], [beitrag(1, [4010, 4012, 4013])])[0])).toEqual([
      '4012',
      '4010',
    ]);
    expect(ids(bildreihenfolgeFestigen([a], [beitrag(2, [4010, 4012])])[0])).toEqual([
      '4012',
      '4010',
    ]);
    expect(bildreihenfolgeFestigen([a], [])).toEqual([a]);
  });

  it('die Beschreibung bleibt am Bild; die Eingaben werden nicht verändert; andere Beiträge bleiben wie sie sind', () => {
    const a = beitraegeAusCt([
      ctBeitrag({ id: 1, bilder: [4012, 4010], beschreibungen: { 4012: 'zwölf' } }),
    ])[0];
    const b = beitrag(1, [4010, 4012]);
    const andere = beitrag(2, [4015, 4014]);
    const vorher = JSON.stringify([a, andere, b]);
    const aus = bildreihenfolgeFestigen([a, andere], [b, andere]);
    expect(aus[0].bilder).toEqual([
      { bild: { id: `4010/${HASH}` } },
      { bild: { id: `4012/${HASH}` }, beschreibung: 'zwölf' },
    ]);
    expect(aus[1]).toBe(andere);
    expect(JSON.stringify([a, andere, b])).toBe(vorher);
  });
});
