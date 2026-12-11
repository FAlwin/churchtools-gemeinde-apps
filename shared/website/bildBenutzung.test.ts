import { describe, expect, it } from 'vitest';
import {
  DIESER_BAUSTEIN,
  LOGO_NAME,
  bildBenutzung,
  bildBenutzungLesen,
  bildIdsDerEinstellungen,
  bildIdsDerSeite,
} from './bildBenutzung';
import type { Baustein } from './modell';
import { ENTWUERFE, JUGEND_ONLINE, ONLINE, fakeFreigabeSpeicher } from './freigabe.testutil';
import { fehlerMit } from './speicher.testutil';
import { einstellungenSpeichern, seiteSpeichern, websiteAusWerten } from './speicher';
import {
  abschnitt,
  baustein,
  einstellungen,
  gestaltung,
  seite,
  seiteMit,
  spalte,
} from './website.testdaten';

const B = { id: '201/aaaaaaaaaaaaaaaaaaaaaaaa' };
const ANDERES = { id: '202/bbbbbbbbbbbbbbbbbbbbbbbb' };
const JETZT = new Date('2026-12-11T10:00:00Z');

const mitBild = (
  id: string,
  titel: string,
  bausteine: Baustein[] = [baustein('bild', { id: 'b', bild: B })],
) => seiteMit(bausteine, { id, pfad: id, titel });

describe('bildIdsDerSeite: jede Stelle, an der eine Seite ein Bild nennt', () => {
  it('Bild, Bild und Text, Galerie, Abschnitt-Hintergrund, Spalten-Hintergrund', () => {
    const bausteine = [
      baustein('bild', { id: 'b1', bild: { id: 'i/1' } }),
      baustein('bildText', { id: 'b2', bild: { id: 'i/2' } }),
      baustein('galerie', {
        id: 'b3',
        bilder: [
          { bild: { id: 'i/3' }, alt: '' },
          { bild: { id: 'i/4' }, alt: '' },
        ],
      }),
    ];
    const s = seite({
      abschnitte: [
        abschnitt([], {
          gestaltung: gestaltung({
            hintergrund: { art: 'bild', bild: { id: 'i/5' }, abdunkeln: 20 },
          }),
          spalten: [
            spalte(bausteine, { hintergrund: { art: 'bild', bild: { id: 'i/6' }, abdunkeln: 0 } }),
          ],
        }),
      ],
    });
    expect([...bildIdsDerSeite(s)].sort()).toEqual(['i/1', 'i/2', 'i/3', 'i/4', 'i/5', 'i/6']);
  });

  it('das Logo steht in den Einstellungen', () => {
    expect([...bildIdsDerEinstellungen(einstellungen({ logo: B }))]).toEqual([B.id]);
    expect([...bildIdsDerEinstellungen(einstellungen())]).toEqual([]);
  });
});

describe('bildBenutzung (rein)', () => {
  const stand = (...seiten: ReturnType<typeof mitBild>[]) =>
    websiteAusWerten([]) && { ...websiteAusWerten([]), seiten };

  it('nirgends → frei', () => {
    expect(bildBenutzung(B.id, [stand(mitBild('a', 'A', [baustein('text')]))])).toEqual({
      art: 'frei',
    });
  });

  it('benutzt in Entwurf und online – je Titel einmal', () => {
    expect(
      bildBenutzung(B.id, [stand(mitBild('a', 'A')), stand(mitBild('a', 'A'), mitBild('c', 'C'))]),
    ).toEqual({ art: 'benutzt', wo: ['A', 'C'] });
  });

  it('ein anderes Bild in der Seite zählt nicht', () => {
    const s = mitBild('a', 'A', [baustein('bild', { id: 'b', bild: ANDERES })]);
    expect(bildBenutzung(B.id, [stand(s)])).toEqual({ art: 'frei' });
  });

  it('das Bild im Baustein, den man gerade bearbeitet, zählt auch (noch in keinem Stand)', () => {
    expect(bildBenutzung(B.id, [stand()], [B.id])).toEqual({
      art: 'benutzt',
      wo: [DIESER_BAUSTEIN],
    });
  });

  it('„ausserdem“ trägt den Namen, den der Aufrufer nennt (das Logo im Aussehen heißt „Logo“, nicht „Dieser Baustein“)', () => {
    expect(bildBenutzung(B.id, [stand()], [B.id], LOGO_NAME)).toEqual({
      art: 'benutzt',
      wo: [LOGO_NAME],
    });
  });

  it('das Logo steht gespeichert UND als „ausserdem“: „Logo“ erscheint nur einmal', () => {
    const gespeichert = { ...stand(), einstellungen: einstellungen({ logo: B }) };
    expect(bildBenutzung(B.id, [gespeichert], [B.id], LOGO_NAME)).toEqual({
      art: 'benutzt',
      wo: [LOGO_NAME],
    });
  });
});

/** Entwurf + online + Untergruppe Jugend, wie die Erweiterung sie liest. */
async function lage() {
  const s = fakeFreigabeSpeicher();
  s.neuesLog();
  return s;
}

describe('bildBenutzungLesen – frisch, aus ALLEN Kategorien, im Zweifel gesperrt', () => {
  it('reicht den Namen für „ausserdem“ durch (Vorgabe „Dieser Baustein“)', async () => {
    const s = await lage();
    expect(await bildBenutzungLesen(s.bereichsOrt, B.id, [B.id])).toEqual({
      art: 'benutzt',
      wo: [DIESER_BAUSTEIN],
    });
    expect(await bildBenutzungLesen(s.bereichsOrt, B.id, [B.id], LOGO_NAME)).toEqual({
      art: 'benutzt',
      wo: [LOGO_NAME],
    });
  });

  it('unbenutzt → frei', async () => {
    const s = await lage();
    await seiteSpeichern(s.entwurfsOrt, mitBild('a', 'A', [baustein('text')]), JETZT);
    expect(await bildBenutzungLesen(s.bereichsOrt, B.id)).toEqual({ art: 'frei' });
  });

  it('benutzt im Entwurf', async () => {
    const s = await lage();
    await seiteSpeichern(s.entwurfsOrt, mitBild('a', 'A'), JETZT);
    expect(await bildBenutzungLesen(s.bereichsOrt, B.id)).toEqual({ art: 'benutzt', wo: ['A'] });
  });

  it('benutzt nur online – der Entwurf hat das Bild längst ersetzt', async () => {
    const s = await lage();
    await seiteSpeichern(s.entwurfsOrt, mitBild('a', 'A', [baustein('text')]), JETZT);
    await seiteSpeichern(s.onlineOrt, mitBild('a', 'A'), JETZT);
    expect(await bildBenutzungLesen(s.bereichsOrt, B.id)).toEqual({ art: 'benutzt', wo: ['A'] });
  });

  it('benutzt nur in der Veröffentlicht-Kategorie einer Untergruppe', async () => {
    const s = await lage();
    await seiteSpeichern(s.jugendOrt, mitBild('j', 'Jugend-Seite'), JETZT);
    expect(await bildBenutzungLesen(s.bereichsOrt, B.id)).toEqual({
      art: 'benutzt',
      wo: ['Jugend-Seite'],
    });
    // Ohne die Untergruppe im Ort sähe man die Seite nicht – genau deshalb gehören alle Kategorien in den Ort.
    expect((await bildBenutzungLesen(s.freigabeOrt, B.id)).art).toBe('frei');
  });

  it('benutzt in Galerie und als Hintergrund', async () => {
    const s = await lage();
    await seiteSpeichern(
      s.entwurfsOrt,
      mitBild('g', 'Galerie-Seite', [
        baustein('galerie', { id: 'g', bilder: [{ bild: B, alt: '' }] }),
      ]),
      JETZT,
    );
    await seiteSpeichern(
      s.onlineOrt,
      seite({
        id: 'h',
        pfad: 'h',
        titel: 'Hintergrund-Seite',
        abschnitte: [
          abschnitt([baustein('text')], {
            gestaltung: gestaltung({ hintergrund: { art: 'bild', bild: B, abdunkeln: 10 } }),
          }),
        ],
      }),
      JETZT,
    );
    expect(await bildBenutzungLesen(s.bereichsOrt, B.id)).toEqual({
      art: 'benutzt',
      wo: ['Galerie-Seite', 'Hintergrund-Seite'],
    });
  });

  it('benutzt als Logo – im Entwurf und online', async () => {
    const s = await lage();
    await einstellungenSpeichern(s.entwurfsOrt, einstellungen({ logo: B }), JETZT);
    expect(await bildBenutzungLesen(s.bereichsOrt, B.id)).toEqual({
      art: 'benutzt',
      wo: [LOGO_NAME],
    });
    const t = await lage();
    await einstellungenSpeichern(t.onlineOrt, einstellungen({ logo: B }), JETZT);
    expect(await bildBenutzungLesen(t.bereichsOrt, B.id)).toEqual({
      art: 'benutzt',
      wo: [LOGO_NAME],
    });
  });

  it('Lesefehler in IRGENDEINER Kategorie → unklar (nie frei) – auch ein fehlendes Leserecht', async () => {
    for (const kategorie of [ENTWUERFE, ONLINE, JUGEND_ONLINE])
      for (const status of [504, 403]) {
        const s = await lage();
        s.steuerung.ausfall = (z) => (z.kategorie === kategorie ? fehlerMit(status) : undefined);
        expect((await bildBenutzungLesen(s.bereichsOrt, B.id)).art, `${kategorie}/${status}`).toBe(
          'unklar',
        );
      }
  });

  it('eine Seite, die sich nicht lesen lässt (ungültiger Inhalt, fehlende Teile), → unklar', async () => {
    const s = await lage();
    await seiteSpeichern(s.entwurfsOrt, mitBild('a', 'A', [baustein('text')]), JETZT);
    // Den Teil einer Seite wegnehmen: Der Kopf bleibt, der Inhalt ist nicht mehr vollständig lesbar.
    const teil = s.werte[ENTWUERFE].find((w) => w.value.includes('"website-teil"'))!;
    s.werte[ENTWUERFE].splice(s.werte[ENTWUERFE].indexOf(teil), 1);
    expect((await bildBenutzungLesen(s.bereichsOrt, B.id)).art).toBe('unklar');
  });

  it('liest bei jedem Aufruf neu (nicht aus dem Stand vom Öffnen)', async () => {
    const s = await lage();
    expect((await bildBenutzungLesen(s.bereichsOrt, B.id)).art).toBe('frei');
    await seiteSpeichern(s.entwurfsOrt, mitBild('a', 'A'), JETZT);
    expect((await bildBenutzungLesen(s.bereichsOrt, B.id)).art).toBe('benutzt');
  });
});
