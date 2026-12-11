import { describe, expect, it } from 'vitest';
import { bilderOhneBeschreibung, bildFundText, fehltVorDemOnline } from './bildPflicht';
import { gibFrei } from './freigabe';
import { ENTWUERFE, ONLINE, fakeFreigabeSpeicher } from './freigabe.testutil';
import { seiteSpeichern, websiteAusWerten } from './speicher';
import { statusAusWerten, statusSetzen } from './status';
import { PLATZHALTER_ALT, PLATZHALTER_BILD, VORLAGEN, neuerBaustein } from './vorlagen';
import {
  abschnitt,
  baustein,
  gestaltung,
  idZaehler,
  seite,
  seiteMit,
  spalte,
} from './website.testdaten';

const GUT = { id: '101/aaaaaaaaaaaaaaaaaaaaaaaa' };
const JETZT = new Date('2026-12-11T10:00:00Z');
const RITA = { person: 5, name: 'Rita Redakteurin', fenster: 'f1' };

const bild = (o: Record<string, unknown> = {}) =>
  baustein('bild', { id: 'b1', bild: GUT, alt: 'Das Gemeindehaus', ...o });

describe('bilderOhneBeschreibung (E-W35)', () => {
  it('eine vollständige Seite hat nichts, was fehlt', () => {
    expect(bilderOhneBeschreibung(seiteMit([bild()]))).toEqual([]);
  });

  it('leer, nur Leerzeichen und der Text der Vorlage fehlen – eine echte Beschreibung nicht', () => {
    for (const alt of ['', '   ', PLATZHALTER_ALT, `  ${PLATZHALTER_ALT} `])
      expect(bilderOhneBeschreibung(seiteMit([bild({ alt })]))).toHaveLength(1);
    expect(
      bilderOhneBeschreibung(seiteMit([bild({ alt: 'Bildbeschreibung der Kirche' })])),
    ).toEqual([]);
  });

  it('Bild und Text und Galerie-Bild n werden gefunden, mit der Nummer des Abschnitts', () => {
    const s = seite({
      abschnitte: [
        abschnitt([baustein('text')]),
        abschnitt([
          baustein('bildText', { id: 'bt', bild: GUT, alt: '' }),
          baustein('galerie', {
            id: 'ga',
            bilder: [
              { bild: GUT, alt: 'Eins' },
              { bild: GUT, alt: '' },
              { bild: GUT, alt: 'Drei' },
            ],
          }),
        ]),
      ],
    });
    expect(bilderOhneBeschreibung(s)).toEqual([
      { abschnitt: 2, baustein: 'bildText', bausteinId: 'bt', fehlt: 'beschreibung' },
      { abschnitt: 2, baustein: 'galerie', bausteinId: 'ga', bildNr: 2, fehlt: 'beschreibung' },
    ]);
    expect(bilderOhneBeschreibung(s).map(bildFundText)).toEqual([
      'Bildbeschreibung bei „Bild und Text“ in Abschnitt 2',
      'Bildbeschreibung bei „Galerie“ in Abschnitt 2 (Bild 2)',
    ]);
  });

  it('der Haken „Keine Beschreibung“ nimmt ein Bild aus der Pflicht – im Bild, in Bild und Text und in der Galerie', () => {
    const s = seiteMit([
      bild({ alt: '', ohneBeschreibung: true }),
      baustein('bildText', { id: 'bt', bild: GUT, alt: '', ohneBeschreibung: true }),
      baustein('galerie', {
        id: 'ga',
        bilder: [{ bild: GUT, alt: PLATZHALTER_ALT, ohneBeschreibung: true }],
      }),
    ]);
    expect(bilderOhneBeschreibung(s)).toEqual([]);
  });

  it('das Platzhalter-Bild fehlt – auch mit Beschreibung und auch mit dem Haken', () => {
    const s = seiteMit([
      bild({ bild: PLATZHALTER_BILD, alt: 'Etwas Schönes' }),
      baustein('bildText', { id: 'bt', bild: PLATZHALTER_BILD, alt: '', ohneBeschreibung: true }),
    ]);
    const funde = bilderOhneBeschreibung(s);
    expect(funde.map((f) => f.fehlt)).toEqual(['platzhalter', 'platzhalter']);
    expect(bildFundText(funde[0])).toBe('ein Bild bei „Bild“ in Abschnitt 1 (noch nicht gewählt)');
  });

  it('Hintergrundbilder sind Schmuck und zählen nie', () => {
    const s = seite({
      abschnitte: [
        abschnitt([baustein('text')], {
          gestaltung: gestaltung({
            hintergrund: { art: 'bild', bild: PLATZHALTER_BILD, abdunkeln: 30 },
          }),
          spalten: [
            spalte([baustein('text')], {
              hintergrund: { art: 'bild', bild: PLATZHALTER_BILD, abdunkeln: 0 },
            }),
          ],
        }),
      ],
    });
    expect(bilderOhneBeschreibung(s)).toEqual([]);
  });

  it('was die Vorlagen und „Baustein hinzufügen“ erzeugen, fehlt noch – gegen die Erzeuger, nicht gegen Literale', () => {
    const vorlagen = VORLAGEN.map((v) => seite({ abschnitte: [v.erzeugen(idZaehler())] }));
    const fehlend = vorlagen.flatMap((s) => bilderOhneBeschreibung(s));
    expect(fehlend.length).toBeGreaterThan(0);
    expect(fehlend.every((f) => f.fehlt === 'platzhalter')).toBe(true);
    for (const typ of ['bild', 'bildText', 'galerie'] as const) {
      const funde = bilderOhneBeschreibung(seiteMit([neuerBaustein(typ, idZaehler())]));
      expect(funde.length).toBeGreaterThan(0);
    }
    // Mit einem echten Bild, aber dem Text der Vorlage, fehlt die Beschreibung.
    const b = neuerBaustein('bild', idZaehler());
    if (b.typ !== 'bild') throw new Error('Bild erwartet');
    expect(bilderOhneBeschreibung(seiteMit([{ ...b, bild: GUT }])).map((f) => f.fehlt)).toEqual([
      'beschreibung',
    ]);
  });
});

describe('fehltVorDemOnline: der Hinweis', () => {
  it('nichts fehlt → null', () => {
    expect(fehltVorDemOnline(seiteMit([bild()]), 'einreichen')).toBeNull();
  });

  it('nennt die Stellen und den Tipp mit dem Haken – einmal für Einreichen, einmal für Veröffentlichen', () => {
    const s = seiteMit([
      bild({ alt: '' }),
      baustein('galerie', {
        id: 'ga',
        bilder: [
          { bild: GUT, alt: 'x' },
          { bild: GUT, alt: '' },
        ],
      }),
    ]);
    expect(fehltVorDemOnline(s, 'einreichen')).toBe(
      'Vor dem Einreichen fehlt noch: Bildbeschreibung bei „Bild“ in Abschnitt 1, Bildbeschreibung bei „Galerie“ in Abschnitt 1 (Bild 2). Ist ein Bild nur Deko, hake „Keine Beschreibung“ an.',
    );
    expect(fehltVorDemOnline(s, 'veroeffentlichen')).toMatch(/^Vor dem Veröffentlichen fehlt noch/);
  });

  it('fehlt nur ein Bild, sagt der Hinweis das ohne den Deko-Tipp; viele Funde werden gekürzt', () => {
    const nurBild = seiteMit([bild({ bild: PLATZHALTER_BILD })]);
    expect(fehltVorDemOnline(nurBild, 'einreichen')).toBe(
      'Vor dem Einreichen fehlt noch: ein Bild bei „Bild“ in Abschnitt 1 (noch nicht gewählt).',
    );
    const viele = seiteMit(Array.from({ length: 8 }, (_, i) => bild({ id: `b${i}`, alt: '' })));
    expect(fehltVorDemOnline(viele, 'einreichen')).toContain('und 3 weitere');
  });
});

describe('die Sperren: Speichern geht, Einreichen und Veröffentlichen nicht', () => {
  const ohne = () => seiteMit([bild({ alt: '' })], { id: 'a', pfad: 'a', titel: 'A' });
  const mit = () => seiteMit([bild()], { id: 'a', pfad: 'a', titel: 'A' });

  it('Speichern geht immer – auch mit fehlender Beschreibung', async () => {
    const s = fakeFreigabeSpeicher();
    await expect(seiteSpeichern(s.entwurfsOrt, ohne(), JETZT)).resolves.toBeUndefined();
    expect(websiteAusWerten(s.werte[ENTWUERFE]).seiten).toHaveLength(1);
  });

  it('Einreichen: gesperrt mit Hinweis, kein Status geschrieben; mit Beschreibung geht es', async () => {
    const s = fakeFreigabeSpeicher();
    await seiteSpeichern(s.entwurfsOrt, ohne(), JETZT);
    await expect(
      statusSetzen(s.entwurfsOrt, 'a', { zustand: 'eingereicht' }, RITA, JETZT),
    ).rejects.toThrow(
      /nicht eingereicht\. Vor dem Einreichen fehlt noch: Bildbeschreibung bei „Bild“/,
    );
    expect(statusAusWerten(s.werte[ENTWUERFE])).toEqual({});
    await seiteSpeichern(s.entwurfsOrt, mit(), JETZT);
    await statusSetzen(s.entwurfsOrt, 'a', { zustand: 'eingereicht' }, RITA, JETZT);
    expect(statusAusWerten(s.werte[ENTWUERFE]).a.zustand).toBe('eingereicht');
  });

  it('Zurückgeben und Löschen anfragen sind nicht gesperrt (kein Weg nach „online“)', async () => {
    const s = fakeFreigabeSpeicher();
    await seiteSpeichern(s.entwurfsOrt, ohne(), JETZT);
    await statusSetzen(s.entwurfsOrt, 'a', { zustand: 'loeschenAngefragt' }, RITA, JETZT);
    await statusSetzen(
      s.entwurfsOrt,
      'a',
      { zustand: 'zurueck', anmerkung: 'Bitte ändern' },
      RITA,
      JETZT,
    );
  });

  it('Veröffentlichen (gibFrei): gesperrt mit Hinweis, online bleibt leer; mit Beschreibung geht es', async () => {
    const s = fakeFreigabeSpeicher();
    await seiteSpeichern(s.entwurfsOrt, ohne(), JETZT);
    await expect(gibFrei(s.freigabeOrt, 'seite', 'a')).rejects.toThrow(
      /„A“ wurde nicht veröffentlicht\. Vor dem Veröffentlichen fehlt noch: Bildbeschreibung bei „Bild“ in Abschnitt 1/,
    );
    expect(s.schreibzugriffe(ONLINE)).toEqual([]);
    await seiteSpeichern(s.entwurfsOrt, mit(), JETZT);
    await gibFrei(s.freigabeOrt, 'seite', 'a');
    expect(websiteAusWerten(s.werte[ONLINE]).seiten).toHaveLength(1);
  });

  it('eine Seite, die schon online steht, bleibt online – auch wenn der Entwurf jetzt etwas Neues vermisst', async () => {
    const s = fakeFreigabeSpeicher();
    await seiteSpeichern(s.entwurfsOrt, mit(), JETZT);
    await gibFrei(s.freigabeOrt, 'seite', 'a');
    await seiteSpeichern(s.entwurfsOrt, ohne(), JETZT);
    await expect(gibFrei(s.freigabeOrt, 'seite', 'a')).rejects.toThrow(/fehlt noch/);
    expect(websiteAusWerten(s.werte[ONLINE]).seiten.map((x) => x.id)).toEqual(['a']);
  });
});
