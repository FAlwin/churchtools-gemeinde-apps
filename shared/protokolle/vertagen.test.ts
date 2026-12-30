import { describe, expect, it } from 'vitest';
import { anfangsDokument } from './beginnen';
import type { Block } from './dokument';
import type { Sitzung } from './sitzungen';
import { freigabeHinweise } from './freigabe';
import {
  herkunftText,
  istVertagbar,
  malVertagt,
  ohneNotiz,
  punktInhalt,
  punktVertagen,
  punktZurueckholen,
  vertagId,
  vertagtBloecke,
  vertagtePunkte,
  type VertagenAuftrag,
} from './vertagen';
import {
  ablehnen,
  angebotenBei,
  annehmen,
  aufsNaechsteMal,
  beanspruchen,
  offeneFuer,
  vorschlaegeOrdnen,
  zielVon,
  zumEinfuegen,
  zuordnen,
  darfAendern,
  imProtokoll,
  istVorschlag,
  neuerVorschlag,
  NAECHSTE,
  vertagtVon,
  vorschlagBloecke,
  zielSitzung,
  type Vorschlag,
} from './vorschlaege';
import { ausFormular, ausVorlage } from './vorlagen';

const ICH = { person: 1, name: 'Alwin Friesen' };
const AM = '2027-02-02T20:00:00Z';
const BEGINN = '2027-02-02T18:00:00Z';
const ZONE = 'Europe/Berlin';

const t = (text: string) => [{ type: 'text', text, styles: {} }];
const top = (id: string, titel: string, children: Block[] = []): Block => ({
  id,
  type: 'heading',
  props: { level: 1 },
  content: t(titel),
  children,
});
const b = (id: string, type: string, text: string, props?: Record<string, unknown>): Block => ({
  id,
  type,
  ...(props ? { props } : {}),
  content: t(text),
  children: [],
});

const DOK: Block[] = [
  top('p1', 'Bau', [b('k', 'paragraph', 'eingerückt')]),
  b('p1a', 'paragraph', ''),
  b('p1b', 'paragraph', 'Angebot fehlt'),
  b('p1c', 'beschluss', 'Wir streichen'),
  b('p1d', 'aufgabe', 'Farbe holen', { aufgabe: 'a1' }),
  b('p1e', 'termin', 'Einsatz', { datum: '2027-03-14' }),
  b('p1f', 'termin', 'irgendwann', { datum: '' }),
  b('p1g', 'paragraph', ''),
  top('p2', 'Offene To-Dos'),
  { id: 'v', type: 'verweis', props: { art: 'offene-aufgaben' }, children: [] },
  top('p3', 'Leer'),
  { id: 'l', type: 'divider', children: [] },
  { id: 'u', type: 'heading', props: { level: 2 }, content: t('Unterpunkt'), children: [] },
  b('e', 'paragraph', ''),
];

const auftrag = (teil: Partial<VertagenAuftrag> = {}): VertagenAuftrag => ({
  gruppe: 11,
  sitzung: 's1',
  beginn: BEGINN,
  punkt: 'p1',
  titel: ' Bau ',
  vorschlaege: [],
  ich: ICH,
  am: AM,
  ...teil,
});
const vertagt = (teil: Partial<VertagenAuftrag> = {}) => punktVertagen(undefined, auftrag(teil));

const sitzung = (schluessel: string, id: string | null, beginn: string): Sitzung =>
  ({
    schluessel,
    titel: 'Leitung',
    beginn,
    ende: null,
    termin: null,
    treffen: null,
    kopf: id ? { sitzung: id, status: 'entwurf' } : null,
  }) as unknown as Sitzung;

describe('Vertagen – der Vorschlag', () => {
  it('legt einen offenen Vorschlag fürs nächste Mal an, mit fester ID je Sitzung und Punkt', () => {
    const v = vertagt();
    expect(v).toMatchObject({
      titel: 'Bau',
      stand: 'offen',
      ziel: { art: 'naechste', nach: BEGINN },
      vertagt: { sitzung: 's1', punkt: 'p1', beginn: BEGINN, mal: 1 },
    });
    expect(istVorschlag(v)).toBe(true);
    expect(vertagt().id).toBe(v.id);
    expect(v.id).toBe(vertagId('s1', 'p1'));
    expect(vertagt({ punkt: 'p3' }).id).not.toBe(v.id);
    expect(vertagt({ punkt: `vorschlag-${v.id}`, sitzung: 's2' }).id.length).toBe(
      vertagId('s2', 'p1').length,
    );
    expect(vertagt({ titel: 'x'.repeat(200) }).titel).toHaveLength(120);
  });

  it('schon offen bleibt unverändert, nur ein zurückgezogener wird wieder geöffnet', () => {
    const v = vertagt();
    expect(punktVertagen(v, auftrag({ titel: 'Neu' }))).toBe(v);
    const gestrichen = ablehnen(v, '', ICH, AM);
    expect(punktVertagen(gestrichen, auftrag())).toBe(gestrichen);
    const zurueck = punktZurueckholen(v, ICH, AM);
    const wieder = punktVertagen(zurueck, auftrag({ titel: 'Neu' }));
    expect(wieder).toMatchObject({ stand: 'offen', titel: 'Neu' });
    expect(wieder.verlauf.map((e) => e.art)).toEqual(['vertagt', 'zurueckgezogen', 'vertagt']);
  });

  it('zählt: je „Nächstes Mal“ und je weiterem Vertagen, zurückgezogene Runden nicht', () => {
    const v = aufsNaechsteMal(vertagt(), { beginn: BEGINN }, ICH, AM);
    expect(malVertagt(v)).toBe(2);
    const wieder = punktVertagen(punktZurueckholen(v, ICH, AM), auftrag());
    expect(malVertagt(wieder)).toBe(1);
    const naechstes = vertagt({ sitzung: 's2', punkt: `vorschlag-${v.id}`, vorschlaege: [v] });
    expect(naechstes.vertagt?.mal).toBe(3);
  });

  it('zurückholen nur, solange offen', () => {
    const v = vertagt();
    const weg = punktZurueckholen(v, ICH, AM);
    expect(weg.stand).toBe('zurueckgezogen');
    expect(punktZurueckholen(weg, ICH, AM)).toBe(weg);
    expect(() => punktZurueckholen(imProtokoll(v, 's2', ICH, AM), ICH, AM)).toThrow(
      'schon in eine andere Sitzung übernommen',
    );
    const an = annehmen(v, sitzung('a', 's2', BEGINN), ICH, AM);
    expect(() => punktZurueckholen(an, ICH, AM)).toThrow('schon in eine andere Sitzung übernommen');
    expect(() => punktZurueckholen(ablehnen(v, '', ICH, AM), ICH, AM)).toThrow('gestrichen');
  });

  it('der Vermerk bleibt nach Streichen, Übernehmen und Verschieben – nur Zurückholen nimmt ihn weg', () => {
    const v = vertagt();
    for (const x of [
      v,
      ablehnen(v, '', ICH, AM),
      imProtokoll(v, 's2', ICH, AM),
      aufsNaechsteMal(v, { beginn: BEGINN }, ICH, AM),
    ])
      expect([...vertagtePunkte([x], 's1').keys()]).toEqual(['p1']);
    expect(vertagtePunkte([punktZurueckholen(v, ICH, AM)], 's1').size).toBe(0);
    expect(vertagtePunkte([v], 's2').size).toBe(0);
  });

  it('ein kaputtes Feld gilt als fehlend, der Vorschlag bleibt gültig', () => {
    const kaputt = { ...vertagt(), vertagt: { sitzung: 's1' } } as unknown as Vorschlag;
    expect(vertagtVon(kaputt)).toBeNull();
    expect(istVorschlag(kaputt)).toBe(true);
    expect(darfAendern(kaputt, 1)).toBe(true);
  });

  it('niemand ändert oder zieht einen vertagten zurück', () => {
    expect(darfAendern(vertagt(), 1)).toBe(false);
    const normal = neuerVorschlag({
      id: 'n',
      gruppe: 11,
      titel: 'n',
      text: '',
      ziel: NAECHSTE,
      ich: ICH,
      am: AM,
    });
    expect(darfAendern(normal, 1)).toBe(true);
  });

  it('gehört nie zu seiner Herkunftssitzung – auch wenn deren Beginn später liegt', () => {
    const v = vertagt();
    const verschoben = sitzung('alt', 's1', '2027-02-09T18:00:00Z');
    const naechste = sitzung('neu', null, '2027-03-02T18:00:00Z');
    expect(zielSitzung(v, [verschoben, naechste], '2027-02-03', ZONE)).toBe(naechste);
    expect(zielSitzung(v, [verschoben], '2027-02-03', ZONE)).toBeNull();
  });
});

describe('Vertagen – gesammelt und bei jeder kommenden Sitzung angeboten', () => {
  const herkunft = sitzung('p:s1', 's1', BEGINN);
  const frueher = sitzung('g:0', null, '2027-01-05T18:00:00Z');
  const gebet = sitzung('g:1', 's2', '2027-02-09T18:00:00Z');
  const leitung = sitzung('g:2', 's3', '2027-03-02T18:00:00Z');
  const kommend = [frueher, herkunft, gebet, leitung];
  /** Weit nach allen Sitzungen – „ab heute“ darf hier nichts mehr ausmachen. */
  const SPAET = '2027-06-01';
  const bei = (v: Vorschlag, k = kommend) =>
    k.filter((s) => angebotenBei(v, s, k, SPAET, ZONE)).map((s) => s.schluessel);
  const normal = neuerVorschlag({
    id: 'n',
    gruppe: 11,
    titel: 'Kaffee',
    text: '',
    ziel: NAECHSTE,
    ich: ICH,
    am: AM,
  });

  it('jede spätere Sitzung – auch ein erst nachträglich begonnenes Protokoll', () => {
    expect(bei(vertagt())).toEqual(['g:1', 'g:2']);
    // Auch wenn die Liste der kommenden die Sitzung (noch) nicht kennt.
    expect(angebotenBei(vertagt(), gebet, [], SPAET, ZONE)).toBe(true);
  });

  it('nie bei der Herkunft, auch wenn deren Beginn später liegt; nie in einem freigegebenen Protokoll', () => {
    const verschoben = sitzung('p:s1', 's1', '2027-02-20T18:00:00Z');
    expect(bei(vertagt(), [verschoben])).toEqual([]);
    const frei = { ...gebet, kopf: { ...gebet.kopf!, status: 'frei' as const } };
    expect(bei(vertagt(), [frei, leitung])).toEqual(['g:2']);
  });

  it('„Nächstes Mal“: bei dieser und früheren weg, bei allen späteren da', () => {
    expect(bei(aufsNaechsteMal(vertagt(), gebet, ICH, AM))).toEqual(['g:2']);
  });

  it('zugeordnet: nur dort – gibt es sie nicht mehr oder ist sie frei, wieder gesammelt ab nach ihrem Beginn', () => {
    const z = zuordnen(vertagt(), gebet, ICH, AM);
    expect(bei(z)).toEqual(['g:1']);
    expect(bei(z, [frueher, herkunft, leitung])).toEqual(['g:2']);
    const frei = { ...gebet, kopf: { ...gebet.kopf!, status: 'frei' as const } };
    expect(bei(z, [herkunft, frei, leitung])).toEqual(['g:2']);
    // „nach deren Beginn“, nicht schon ab der Herkunft.
    const dazwischen = sitzung('g:3', 's4', '2027-02-05T18:00:00Z');
    expect(bei(z, [dazwischen, leitung])).toEqual(['g:2']);
  });

  it('„Sitzung wählen“ zählt nicht als weiteres Vertagen; bei normalen bleibt „verschoben“', () => {
    const z = zuordnen(vertagt(), gebet, ICH, AM);
    expect(malVertagt(z)).toBe(1);
    expect(z.verlauf.at(-1)!.art).toBe('geaendert');
    expect(zuordnen(normal, gebet, ICH, AM).verlauf.at(-1)!.art).toBe('verschoben');
  });

  it('wird nie von selbst eingefügt, auch nicht bei „Direkt eintragen“ – Normales schon', () => {
    const beide = [vertagt(), normal];
    const ids = (s: Sitzung) =>
      zumEinfuegen(beide, s, true, [s], '2027-02-03', ZONE).map((v) => v.id);
    expect(ids(gebet)).toEqual(['n']);
    expect(offeneFuer(beide, gebet, [gebet], '2027-02-03', ZONE)).toHaveLength(2);
  });

  it('normale Vorschläge gehören weiter zu genau einer Sitzung, ab heute', () => {
    expect(offeneFuer([normal], gebet, kommend, '2027-02-03', ZONE)).toEqual([normal]);
    expect(offeneFuer([normal], leitung, kommend, '2027-02-03', ZONE)).toEqual([]);
    expect(offeneFuer([normal], gebet, kommend, SPAET, ZONE)).toEqual([]);
  });

  it('die Karte nennt ihn einmal und nicht je Sitzung; zugeordnet steht er bei seiner Sitzung', () => {
    const o = vorschlaegeOrdnen([vertagt(), normal], kommend, '2027-02-03', ZONE);
    expect(o.vertagt.map((v) => v.titel)).toEqual(['Bau']);
    expect(o.gruppen.flatMap((g) => g.vorschlaege)).toEqual([normal]);
    const z = zuordnen(vertagt(), leitung, ICH, AM);
    const p = vorschlaegeOrdnen([z], kommend, '2027-02-03', ZONE);
    expect(p.vertagt).toEqual([]);
    expect(p.gruppen.map((g) => [g.sitzung?.schluessel, g.vorschlaege.length])).toEqual([
      ['g:2', 1],
    ]);
    expect(z.ziel).toEqual(zielVon(leitung));
  });

  it('beanspruchen: nur, solange offen – für dieses Protokoll schon vergeben bleibt, wie er ist', () => {
    const an = beanspruchen(vertagt(), vertagt(), gebet, 's2', ICH, AM);
    expect(an).toMatchObject({ stand: 'angenommen', ziel: { sitzung: 's2' } });
    expect(beanspruchen(an, vertagt(), gebet, 's2', ICH, AM)).toBe(an);
    expect(() => beanspruchen(an, vertagt(), leitung, 's3', ICH, AM)).toThrow(
      'inzwischen schon vergeben',
    );
    const drin = imProtokoll(an, 's2', ICH, AM);
    expect(beanspruchen(drin, vertagt(), gebet, 's2', ICH, AM)).toBe(drin);
    expect(() => beanspruchen(drin, vertagt(), leitung, 's3', ICH, AM)).toThrow(
      'inzwischen schon vergeben',
    );
    expect(() =>
      beanspruchen(ablehnen(vertagt(), '', ICH, AM), vertagt(), gebet, 's2', ICH, AM),
    ).toThrow();
  });

  it('beanspruchen: schon übernommen geht nur, wenn sich seitdem nichts geändert hat', () => {
    // Übernommen, als es zur Sitzung noch kein Protokoll gab.
    const an = annehmen(
      vertagt(),
      { ...gebet, kopf: null, termin: { kalender: 4, id: 141 } },
      ICH,
      AM,
    );
    // Frisch gelesen ist es ein anderes Objekt mit demselben Inhalt.
    const meins = beanspruchen(structuredClone(an), an, gebet, 's2', ICH, AM);
    expect(meins).toMatchObject({ stand: 'angenommen', ziel: { sitzung: 's2' } });
    expect(meins.verlauf).toEqual(an.verlauf);
    // Inzwischen für ein anderes Protokoll nachgetragen, verschoben oder eingefügt: Konflikt.
    for (const frisch of [
      meins,
      imProtokoll(meins, 's2', ICH, AM),
      aufsNaechsteMal(an, gebet, ICH, AM),
    ])
      expect(() => beanspruchen(frisch, an, leitung, 's3', ICH, AM)).toThrow(
        'inzwischen schon vergeben',
      );
  });

  it('der Freigabe-Hinweis zählt Vertagte nicht mit', () => {
    const hinweise = (offeneVorschlaege: Vorschlag[]) =>
      freigabeHinweise({
        dokument: [],
        aufgaben: new Map(),
        anwesenheit: null,
        offeneVorschlaege,
      }).hinweise;
    expect(hinweise([vertagt()])).toEqual([]);
    expect(hinweise([vertagt(), normal])).toMatchObject([
      { text: '1 Vorschlag noch offen – er rutscht zur nächsten Sitzung', einzeln: ['Kaffee'] },
    ]);
  });

  it('nennt die Sitzung, aus der er kommt – fehlt der Titel oder ist er kaputt, wie bisher', () => {
    const mit = vertagt({ sitzungTitel: ' Leitungssitzung ' });
    expect(mit.vertagt!.titel).toBe('Leitungssitzung');
    expect(herkunftText(mit.vertagt!, ZONE)).toBe('vertagt aus „Leitungssitzung“ vom 2. Februar');
    for (const titel of [undefined, '', '  ', 7, {}]) {
      const x = { ...mit, vertagt: { ...mit.vertagt!, titel } } as unknown as Vorschlag;
      expect(vertagtVon(x)).not.toBeNull();
      expect(herkunftText(vertagtVon(x)!, ZONE)).toBe('vertagt aus der Sitzung vom 2. Februar');
    }
    expect(JSON.stringify(vertagtBloecke(mit, null, ZONE))).toContain(
      'vertagt aus „Leitungssitzung“ vom 2. Februar 2027',
    );
    expect(vertagt().vertagt).not.toHaveProperty('titel');
  });
});

describe('Vertagen – das Dokument', () => {
  it('der Inhalt eines Punkts reicht bis zum nächsten; vertagbar ist nur ein Punkt mit Titel ohne festen Teil', () => {
    expect(punktInhalt(DOK, 'p3')?.map((x) => x.id)).toEqual(['p3', 'l', 'u', 'e']);
    expect(punktInhalt(DOK, 'p1b')).toBeNull();
    expect(istVertagbar(DOK, 'p1')).toBe(true);
    expect(istVertagbar(DOK, 'p2')).toBe(false);
    expect(istVertagbar(DOK, 'u')).toBe(false);
    expect(istVertagbar([top('x', '  ')], 'x')).toBe(false);
  });

  it('nimmt die Notizen mit; Beschluss, To-Do und Termin werden Text', () => {
    const v = vertagt();
    const neu = vertagtBloecke(v, punktInhalt(DOK, 'p1'), ZONE);
    const id = `vorschlag-${v.id}`;
    expect(neu[0]).toMatchObject({ id, type: 'heading', content: t('Bau') });
    expect(neu[0].children?.[0]).toMatchObject({ id: `${id}-notiz-1`, content: t('eingerückt') });
    expect(neu[1]).toMatchObject({
      id: `${id}-von`,
      content: [{ text: 'vertagt aus der Sitzung vom 2. Februar 2027', styles: { italic: true } }],
    });
    const text = (x: Block) => (x.content as { text: string }[]).map((s) => s.text).join('');
    expect(neu.slice(2, -1).map((x) => [x.type, text(x)])).toEqual([
      ['paragraph', 'Angebot fehlt'],
      ['paragraph', 'Beschluss vom 2. Februar: Wir streichen'],
      ['paragraph', 'To-Do vom 2. Februar: Farbe holen'],
      ['paragraph', 'Termin am 14. März: Einsatz'],
      ['paragraph', 'Termin: irgendwann'],
    ]);
    expect(neu.at(-1)).toMatchObject({ id: `${id}-text`, content: [] });
    expect(neu.slice(2).every((x) => !x.props)).toBe(true);
  });

  it('ohne Quelle bleibt der Titel', () => {
    const v = vertagt();
    expect(vertagtBloecke(v, null, ZONE).map((x) => x.id.replace(`vorschlag-${v.id}`, ''))).toEqual(
      ['', '-von', '-text'],
    );
  });

  it('beim zweiten Mal stapelt sich der Vermerk nicht; „vorgeschlagen von“ bleibt', () => {
    const normal = neuerVorschlag({
      id: 'n',
      gruppe: 11,
      titel: 'Thema',
      text: '',
      ziel: NAECHSTE,
      ich: { person: 19, name: 'Peter' },
      am: AM,
    });
    const eins = vertagt({ punkt: 'vorschlag-n' });
    const dok1 = vertagtBloecke(eins, vorschlagBloecke(normal), ZONE);
    const zwei = vertagt({ sitzung: 's2', punkt: dok1[0].id, vorschlaege: [eins] });
    const dok2 = vertagtBloecke(zwei, dok1, ZONE);
    const drei = vertagt({ sitzung: 's3', punkt: dok2[0].id, vorschlaege: [zwei] });
    const zeilen = vertagtBloecke(drei, dok2, ZONE).map((x) =>
      (x.content as { text: string }[]).map((s) => s.text).join(''),
    );
    expect(zeilen).toEqual([
      'Thema',
      'vertagt aus der Sitzung vom 2. Februar 2027 · 3\u2011mal vertagt',
      'vorgeschlagen von Peter',
      '',
    ]);
  });

  it('Punkte ohne Notiz: Vermerk, unveränderter Text und Mitgebrachtes zählen nicht', () => {
    const mitText = neuerVorschlag({
      id: 'n',
      gruppe: 11,
      titel: 'Vorschlag',
      text: 'Darum',
      ziel: NAECHSTE,
      ich: ICH,
      am: AM,
    });
    const mit = vertagt();
    const dok = [
      ...DOK,
      ...vorschlagBloecke(mitText),
      ...vertagtBloecke(mit, punktInhalt(DOK, 'p1'), ZONE),
    ];
    expect(ohneNotiz(dok, [mitText, mit], 's9')).toEqual([
      { blockId: 'p3', titel: 'Leer', mitgebracht: false },
      { blockId: 'vorschlag-n', titel: 'Vorschlag', mitgebracht: false },
      { blockId: `vorschlag-${mit.id}`, titel: 'Bau', mitgebracht: true },
    ]);
    // Geändert zählt als Notiz.
    const geaendert = vorschlagBloecke({ ...mitText, text: 'Darum, und so' });
    expect(ohneNotiz(geaendert, [mitText], 's9')).toEqual([]);
    // Schon vertagt: nicht dabei.
    expect(ohneNotiz(DOK, [vertagt({ punkt: 'p3' })], 's1')).toEqual([]);
  });

  it('Text wörtlich aus der Vorlage ist keine Notiz – ergänzt oder unter einem anderen Punkt schon', () => {
    const vorlage = ausFormular(
      {
        name: 'V',
        punkte: [{ titel: 'Bau', text: 'Stand?\nKosten?', verweis: null, jedesMal: false }],
        aufgaben: [],
      },
      'v',
      (() => {
        let n = 0;
        return () => `v${++n}`;
      })(),
    );
    const frage = (titel: string, ...absaetze: string[]) =>
      ohneNotiz(
        [top('p', titel), ...absaetze.map((a, i) => b(`a${i}`, 'paragraph', a))],
        [],
        's1',
        (x, y) => ausVorlage([vorlage], x, y),
      ).map((p) => p.titel);
    expect(frage('Bau', 'Stand?', 'Kosten?')).toEqual(['Bau']);
    expect(frage('Bau', 'Stand? Läuft.')).toEqual([]);
    expect(frage('Bau', 'Stand?', 'Läuft.')).toEqual([]);
    expect(frage('Technik', 'Stand?')).toEqual([]);
  });

  it('„Wie letztes Mal“ lässt vertagte Punkte samt Abschnitt weg', () => {
    let n = 0;
    const neu = anfangsDokument(
      { art: 'letztes', dokument: DOK, vertagt: new Set(['p1']) },
      () => `n${++n}`,
    );
    expect(
      neu.map((x) => (x.content as { text: string }[] | undefined)?.[0].text ?? x.type),
    ).toEqual(['Offene To-Dos', 'verweis', 'Leer']);
  });
});
