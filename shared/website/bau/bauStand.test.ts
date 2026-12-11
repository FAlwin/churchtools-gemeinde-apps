import { afterEach, describe, expect, it, vi } from 'vitest';
import { gibFrei, menueOhneOnlineSeiten, onlineSicht } from '../freigabe';
import type { Menue } from '../modell';
import {
  einheitSpeichern,
  einstellungenSpeichern,
  menueSpeichern,
  seiteSpeichern,
  websiteAusWerten,
} from '../speicher';
import { baustein, einstellungen, menue, seite, seiteMit } from '../website.testdaten';
import { fehlerMit } from '../freigabe.testutil';
import {
  bauStand,
  blockierendeWarnungen,
  istBlockierend,
  KEINE_EINSTELLUNGEN,
  type BauStand,
  type BauStandOk,
  type BauWarnung,
} from './bauStand';
import {
  ENTWUERFE,
  JUGEND,
  JUGEND_ONLINE,
  ONLINE,
  fakeFreigabeSpeicher,
  kategorienAus,
  websiteGrund,
} from './bau.testutil';

const T1 = new Date('2026-11-10T10:00:00Z');
const T2 = new Date('2026-11-11T10:00:00Z');
const T3 = new Date('2026-11-12T10:00:00Z');

const startseite = () => seite({ id: 'start', titel: 'Startseite', pfad: 'start' });
const andere = (id: string, o: Partial<ReturnType<typeof seite>> = {}) =>
  seiteMit([baustein('text', { id: `t-${id}`, markdown: `Text ${id}` })], {
    id,
    titel: `Seite ${id}`,
    pfad: id,
    startseite: undefined,
    ...o,
  });
const seiteLink = (seiteId: string) => ({ art: 'seite', seiteId }) as const;
const punkt = (titel: string, seiteId: string, unter?: Menue['eintraege'][number]['unter']) => ({
  titel,
  ziel: seiteLink(seiteId),
  ...(unter ? { unter } : {}),
});

const texte = (w: readonly BauWarnung[]): string[] => w.map((x) => x.text);

function ok(e: BauStand): BauStandOk {
  if (!e.ok) throw new Error(`Fehler-Ergebnis: ${e.meldung}`);
  return e;
}

afterEach(() => vi.useRealTimers());

describe('bauStand – der Normalfall', () => {
  it('Seiten, Menü und Einstellungen der Website; nichts zu warnen', async () => {
    const s = fakeFreigabeSpeicher();
    await websiteGrund(s, { menue: menue([punkt('Start', 'start'), punkt('Über uns', 'uns')]) });
    await seiteSpeichern(s.onlineOrt, startseite(), T1);
    await seiteSpeichern(s.onlineOrt, andere('uns'), T1);
    const r = ok(bauStand(kategorienAus(s)));
    expect(r.seiten.map((x) => x.id)).toEqual(['start', 'uns']);
    expect(r.menue.eintraege.map((e) => e.titel)).toEqual(['Start', 'Über uns']);
    expect(r.einstellungen).toEqual(einstellungen());
    expect(texte(r.warnungen)).toEqual([]);
  });

  it('eine Seite der Untergruppe wird ausgeliefert', async () => {
    const s = fakeFreigabeSpeicher();
    await websiteGrund(s);
    await seiteSpeichern(s.onlineOrt, startseite(), T1);
    await seiteSpeichern(s.jugendOrt, andere('jugend', { bereich: JUGEND }), T1);
    expect(ok(bauStand(kategorienAus(s))).seiten.map((x) => x.id)).toEqual(['jugend', 'start']); // nach Pfad sortiert: „jugend“ < „start“
  });
});

describe('bauStand – Einstellungen und Menü', () => {
  it('Einstellungen fehlen: Fehler, kein halber Bau', async () => {
    const s = fakeFreigabeSpeicher();
    await menueSpeichern(s.onlineOrt, menue(), T1);
    await seiteSpeichern(s.onlineOrt, startseite(), T1);
    const r = bauStand(kategorienAus(s));
    expect(r).toMatchObject({ ok: false, meldung: KEINE_EINSTELLUNGEN });
    expect(KEINE_EINSTELLUNGEN).toBe(
      'Die Einstellungen der Website sind nicht veröffentlicht – es wird nichts gebaut.',
    );
  });

  it('die Kategorie der Website fehlt ganz (nur eine Untergruppe gelesen): derselbe Fehler', async () => {
    const s = fakeFreigabeSpeicher();
    await seiteSpeichern(s.jugendOrt, andere('j', { bereich: JUGEND }), T1);
    const nurJugend = kategorienAus(s).filter((k) => k.bereich !== null);
    expect(bauStand(nurJugend)).toMatchObject({ ok: false, meldung: KEINE_EINSTELLUNGEN });
    expect(bauStand([])).toMatchObject({ ok: false, meldung: KEINE_EINSTELLUNGEN });
  });

  it('Einstellungen unlesbar (beschädigt): derselbe Fehler, mit der Ursache in den Warnungen', async () => {
    const s = fakeFreigabeSpeicher();
    await einheitSpeichern(s.onlineOrt, 'einstellungen', 'einstellungen', 'website:v1:{kaputt', T1);
    const r = bauStand(kategorienAus(s));
    expect(r).toMatchObject({ ok: false, meldung: KEINE_EINSTELLUNGEN });
    expect(texte(r.warnungen).join('\n')).toMatch(/beschädigt/);
  });

  it('nur das Menü fehlt: gültig, ohne Menü – mit Warnung', async () => {
    const s = fakeFreigabeSpeicher();
    await websiteGrund(s, { menue: null });
    await seiteSpeichern(s.onlineOrt, startseite(), T1);
    const r = ok(bauStand(kategorienAus(s)));
    expect(r.menue).toEqual({ eintraege: [] });
    expect(texte(r.warnungen)).toEqual([
      'Das Menü ist nicht veröffentlicht – die Website wird ohne Menü gebaut.',
    ]);
  });

  it('Menü und Einstellungen in der Kategorie einer Untergruppe gelten nicht (Warnung)', async () => {
    const s = fakeFreigabeSpeicher();
    await websiteGrund(s, { einstellungen: { name: 'Website' }, menue: menue([]) });
    await einstellungenSpeichern(s.jugendOrt, einstellungen({ name: 'Jugend' }), T3);
    await menueSpeichern(s.jugendOrt, menue([punkt('Jugend-Menü', 'start')]), T3);
    await seiteSpeichern(s.onlineOrt, startseite(), T1);
    const r = ok(bauStand(kategorienAus(s)));
    expect(r.einstellungen.name).toBe('Website');
    expect(r.menue.eintraege).toEqual([]);
    expect(texte(r.warnungen)).toEqual([
      `Untergruppe ${JUGEND}: Menü oder Einstellungen liegen in der Kategorie einer Untergruppe und werden ignoriert.`,
    ]);
  });

  it('Menüpunkte auf nicht veröffentlichte Seiten fallen weg – auch Unterpunkte –, andere Ziele bleiben', async () => {
    const s = fakeFreigabeSpeicher();
    const m = menue([
      punkt('Start', 'start'),
      punkt('Entwurf', 'nur-entwurf'),
      {
        titel: 'Mehr',
        ziel: seiteLink('uns'),
        unter: [
          { titel: 'Unterseite fehlt', ziel: seiteLink('nur-entwurf') },
          { titel: 'Extern', ziel: { art: 'extern', url: 'https://beispiel.de' } },
        ],
      },
      punkt('Elternpunkt weg', 'weg', [{ titel: 'Kind', ziel: seiteLink('uns') }]),
    ]);
    await websiteGrund(s, { menue: m });
    await seiteSpeichern(s.onlineOrt, startseite(), T1);
    await seiteSpeichern(s.onlineOrt, andere('uns'), T1);
    const r = ok(bauStand(kategorienAus(s)));
    expect(r.menue.eintraege.map((e) => e.titel)).toEqual(['Start', 'Mehr']);
    expect(r.menue.eintraege[1].unter?.map((u) => u.titel)).toEqual(['Extern']);
    expect(texte(r.warnungen)).toEqual([
      'Der Menüpunkt „Entwurf“ zeigt auf eine Seite, die nicht veröffentlicht ist – er fällt weg.',
      'Der Menüpunkt „Mehr › Unterseite fehlt“ zeigt auf eine Seite, die nicht veröffentlicht ist – er fällt weg.',
      'Der Menüpunkt „Elternpunkt weg“ zeigt auf eine Seite, die nicht veröffentlicht ist – er fällt weg (samt 1 Unterpunkt).',
    ]);
  });

  it('ein Menüpunkt auf eine Seite, die nur unlesbar online liegt, fällt weg (online heißt: wird ausgeliefert)', async () => {
    const s = fakeFreigabeSpeicher();
    await websiteGrund(s, { menue: menue([punkt('Kaputt', 'kaputt')]) });
    await einheitSpeichern(s.onlineOrt, 'seite', 'kaputt', 'website:v1:{nicht json', T1);
    const r = ok(bauStand(kategorienAus(s)));
    expect(r.menue.eintraege).toEqual([]);
    expect(r.seiten).toEqual([]);
  });

  it('dieselbe Bedingung wie der Hinweis der Freigabe (menueOhneOnlineSeiten): beide nennen dieselben Menüpunkte', async () => {
    const s = fakeFreigabeSpeicher();
    const m = menue([punkt('A', 'a'), punkt('B', 'b'), punkt('C', 'c')]);
    await websiteGrund(s, { menue: m });
    await seiteSpeichern(s.onlineOrt, andere('b'), T1);
    const kat = kategorienAus(s);
    const hinweis = menueOhneOnlineSeiten(m, [], kat[0].stand.staende);
    const gefallen = texte(ok(bauStand(kat)).warnungen).map((w) => /„(.+?)“/.exec(w)![1]);
    expect(hinweis).toEqual(['A', 'C']);
    expect(gefallen).toEqual(hinweis);
  });
});

describe('bauStand – eine Seite, mehrere Kopien', () => {
  /** Die Seite „x“ in Website (T-web) und Jugend (T-jugend) – die Kopien unterscheiden sich im Text. */
  async function zweiKopien(tWeb: Date, tJugend: Date) {
    const s = fakeFreigabeSpeicher();
    await websiteGrund(s);
    await seiteSpeichern(s.onlineOrt, startseite(), T1);
    await seiteSpeichern(s.onlineOrt, andere('x', { beschreibung: 'Kopie der Website' }), tWeb);
    await seiteSpeichern(
      s.jugendOrt,
      andere('x', { beschreibung: 'Kopie der Jugend', bereich: JUGEND }),
      tJugend,
    );
    return s;
  }
  const beschreibung = (e: BauStand) => ok(e).seiten.find((x) => x.id === 'x')?.beschreibung;

  it('die jüngste Kopie gilt – liegt sie in der Untergruppe (und die Website steht in der Eingabe vorn)', async () => {
    const s = await zweiKopien(T1, T2);
    expect(beschreibung(bauStand(kategorienAus(s)))).toBe('Kopie der Jugend');
  });

  it('die jüngste Kopie gilt – liegt sie bei der Website (die Untergruppe steht in der Eingabe vorn)', async () => {
    const s = await zweiKopien(T3, T2);
    expect(beschreibung(bauStand([...kategorienAus(s)].reverse()))).toBe('Kopie der Website');
  });

  it('die andere Kopie wird nie ausgeliefert und als Warnung gemeldet (Titel und Bereiche)', async () => {
    const s = await zweiKopien(T1, T2);
    const r = ok(bauStand(kategorienAus(s)));
    expect(r.seiten.filter((x) => x.id === 'x')).toHaveLength(1);
    expect(texte(r.warnungen)).toEqual([
      `Die Seite „Seite x“ steht in mehreren Bereichen (Website, Untergruppe ${JUGEND}). ` +
        `Es gilt die jüngste Kopie (Untergruppe ${JUGEND}); Website wird nicht ausgeliefert.`,
    ]);
  });

  it('gleiche Zeit: die Website gewinnt, in jeder Reihenfolge der Eingabe', async () => {
    const s = await zweiKopien(T2, T2);
    const kat = kategorienAus(s);
    expect(beschreibung(bauStand(kat))).toBe('Kopie der Website');
    expect(beschreibung(bauStand([...kat].reverse()))).toBe('Kopie der Website');
  });

  it('ist die jüngste Kopie nicht lesbar, wird die Seite nicht ausgeliefert – kein Rückfall auf die ältere', async () => {
    const s = await zweiKopien(T1, T1);
    await einheitSpeichern(s.jugendOrt, 'seite', 'x', 'website:v1:{kaputt', T3);
    const r = ok(bauStand(kategorienAus(s)));
    expect(r.seiten.map((x) => x.id)).toEqual(['start']);
    expect(texte(r.warnungen).join('\n')).toMatch(/nicht lesbar und wird nicht ausgeliefert/);
    expect(texte(r.warnungen).join('\n')).toMatch(/mehreren Bereichen/);
  });

  it('das Ergebnis hängt nicht von der Reihenfolge der Eingabe ab', async () => {
    const s = await zweiKopien(T1, T2);
    await seiteSpeichern(s.jugendOrt, andere('a-jugend', { bereich: JUGEND }), T1);
    const kat = kategorienAus(s);
    expect(bauStand([...kat].reverse())).toEqual(bauStand(kat));
  });
});

describe('bauStand – Unlesbares', () => {
  it('fremde, beschädigte und unvollständige Werte kommen als Warnung, die Seiten daneben bleiben', async () => {
    const s = fakeFreigabeSpeicher();
    await websiteGrund(s);
    await seiteSpeichern(s.onlineOrt, startseite(), T1);
    s.lege(ONLINE, 'das gehört nicht dazu');
    // Eine Seite, deren Teil fehlt: Kopf da, Inhalt nicht.
    await seiteSpeichern(s.onlineOrt, andere('halb'), T1);
    const teil = s.werte[ONLINE].findIndex(
      (w) => w.value.includes('website-teil') && w.value.includes('"halb"'),
    );
    s.werte[ONLINE].splice(teil, 1);
    const r = ok(bauStand(kategorienAus(s)));
    expect(r.seiten.map((x) => x.id)).toEqual(['start']);
    const text = texte(r.warnungen).join('\n');
    expect(text).toMatch(/gehört nicht zur Website-Erweiterung oder ist beschädigt/);
    expect(text).toMatch(/gerade nicht vollständig lesbar/);
  });
});

describe('bauStand – dasselbe wie die Freigabe unter „online“ versteht', () => {
  /** Die Seiten, die die Freigabe (mit dem Entwurf) als online ansieht – nach ID, mit Text. */
  const freigabeSicht = (s: ReturnType<typeof fakeFreigabeSpeicher>) => {
    const entwurf = websiteAusWerten(s.werte[ENTWUERFE]);
    return onlineSicht(entwurf, kategorienAus(s)).stand.seiten;
  };

  it('Freigeben, Bereichswechsel, halb gescheitertes Verschieben (in beide Richtungen): gleiche Seite', async () => {
    vi.useFakeTimers();
    const s = fakeFreigabeSpeicher();
    await websiteGrund(s);
    const ort = s.bereichsOrt;
    const v1 = { ...andere('x'), beschreibung: 'Stand 1' };
    const v2 = { ...andere('x', { bereich: JUGEND }), beschreibung: 'Stand 2' };
    const v3 = { ...andere('x'), beschreibung: 'Stand 3' };

    const gleich = () => {
      const bau = ok(bauStand(kategorienAus(s))).seiten.filter((x) => x.id === 'x');
      expect(bau).toEqual(freigabeSicht(s).filter((x) => x.id === 'x'));
      return bau[0]?.beschreibung;
    };

    vi.setSystemTime(T1);
    await seiteSpeichern(s.entwurfsOrt, v1, T1);
    await gibFrei(ort, 'seite', 'x');
    expect(gleich()).toBe('Stand 1');

    // In die Untergruppe: das Löschen in der Website scheitert → die Seite steht in BEIDEN, die in der Untergruppe ist jünger.
    vi.setSystemTime(T2);
    await seiteSpeichern(s.entwurfsOrt, v2, T2);
    s.steuerung.ausfall = (z) =>
      z.kategorie === ONLINE && z.art === 'DELETE' ? fehlerMit(403) : undefined;
    await gibFrei(ort, 'seite', 'x');
    expect(s.werte[ONLINE].length).toBeGreaterThan(2);
    expect(gleich()).toBe('Stand 2');

    // Zurück zur Website: das Löschen in der Untergruppe scheitert → wieder in beiden, jetzt ist die der Website jünger.
    vi.setSystemTime(T3);
    await seiteSpeichern(s.entwurfsOrt, v3, T3);
    s.steuerung.ausfall = (z) =>
      z.kategorie === JUGEND_ONLINE && z.art === 'DELETE' ? fehlerMit(403) : undefined;
    await gibFrei(ort, 'seite', 'x');
    expect(gleich()).toBe('Stand 3');

    // Aufgeräumt: nur noch eine Kopie.
    s.steuerung.ausfall = () => undefined;
    await gibFrei(ort, 'seite', 'x');
    expect(gleich()).toBe('Stand 3');
  });
});

describe('bauStand – Unterpunkte im Menü', () => {
  it('Freigabe-Hinweis und Bau nennen auch Unterpunkte gleich; ein Hauptpunkt ohne Seite fällt samt Unterpunkten nur einmal an', async () => {
    const s = fakeFreigabeSpeicher();
    const m = menue([
      punkt('A', 'a', [punkt('A1', 'a1')]),
      punkt('B', 'b', [punkt('B1', 'b1'), punkt('B2', 'b')]),
    ]);
    await websiteGrund(s, { menue: m });
    await seiteSpeichern(s.onlineOrt, andere('b'), T1);
    const kat = kategorienAus(s);
    const hinweis = menueOhneOnlineSeiten(m, [], kat[0].stand.staende);
    const gefallen = texte(ok(bauStand(kat)).warnungen)
      .filter((t) => t.startsWith('Der Menüpunkt'))
      .map((t) => /„(.+?)“/.exec(t)![1].split(' › ').pop());
    expect(hinweis).toEqual(['A', 'B1']);
    expect(gefallen).toEqual(hinweis);
  });
});

describe('bauStand – Art der Warnung und „blockiert?“', () => {
  it('nur „unlesbar“ blockiert; Hinweise (mehrfach, Menü) blockieren nie', async () => {
    const s = fakeFreigabeSpeicher();
    await websiteGrund(s, { menue: menue([punkt('Weg', 'weg')]) });
    await seiteSpeichern(s.onlineOrt, startseite(), T1);
    await seiteSpeichern(s.onlineOrt, andere('doppelt'), T1);
    await seiteSpeichern(s.jugendOrt, andere('doppelt', { bereich: JUGEND }), T2);
    const r = ok(bauStand(kategorienAus(s)));
    expect(r.warnungen.map((w) => w.art).sort()).toEqual(['mehrfach', 'menue']);
    expect(blockierendeWarnungen(r.warnungen)).toEqual([]);
    expect(istBlockierend({ art: 'unlesbar', text: 'x' })).toBe(true);
    expect(istBlockierend({ art: 'mehrfach', text: 'x' })).toBe(false);
  });
});
