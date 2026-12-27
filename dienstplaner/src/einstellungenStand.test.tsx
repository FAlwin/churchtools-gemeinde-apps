// @vitest-environment jsdom
import { afterEach, describe, expect, it } from 'vitest';
import { act, cleanup, renderHook, waitFor } from '@testing-library/react';
import type { Dienstgruppe } from '@shared/ct/dienstgruppen';
import { STANDARD_BETRIEBSART } from '@shared/ct/liveAgenda';
import type { Versioniert } from '@shared/ct/versionierterWert';
import { VORSCHLAG_PLAN, VORSCHLAG_PUNKTE, type AbfragenInhalt } from '@shared/dienstplan/abfragen';
import { standardInhalt, type AbfragenStand } from '@shared/dienstplan/abfragenSpeicher';
import type { EinstellungenStand } from '@shared/dienstplan/liveEinstellungen';
import { standardRegeln, type ZauberRegeln } from '@shared/dienstplan/zauberRegeln';
import type { ZauberRegelnStand } from '@shared/dienstplan/zauberRegelnSpeicher';
import type { PpEinstellungStand } from '@shared/propresenter/einstellung';
import { VERFUEGBARKEIT_WAHL } from './abfragenTexte';
import { BETRIEBSART_WAHL } from './einstellungenTexte';
import {
  anzeigeStand,
  BILDSCHIRME_STAND,
  erinnerungenStand,
  liveStand,
  ppStand,
  sichtbareBereiche,
  STAND_LAEDT,
  STAND_NICHT_GELESEN,
  verfuegbarkeitStand,
  zauberStand,
} from './einstellungenStand';
import { ANZEIGE_FELDER, STANDARD_ANZEIGE, type MeineAnzeige } from './meineAnzeige';
import { EINSTELLUNGEN_BEREICHE } from './reiter';
import { useErinnerungsplan } from './useErinnerungsplan';
import { useZauberRegeln } from './useZauberRegeln';
import { folgeSatz, regelSatz, vorrangSatz } from './zielTexte';

/**
 * **Die Stand-Zeilen der Übersicht** (EO-1) – gegen die ECHTEN Hooks der Bereiche gefüttert, nicht gegen handgeschriebene
 * Zustände: Der Fehler, den diese Zeilen vermeiden müssen, ist ein Standardwert („Aus“, „Bis Beginn …“), der nach einem Lesefehler
 * wie gelesen aussieht – genau den setzen die Hooks in diesem Fall ein. Die Sätze kommen aus den Erzeugern (`regelSatz`,
 * `folgeSatz`, `vorrangSatz`, `BETRIEBSART_WAHL`, `VERFUEGBARKEIT_WAHL`), nicht aus Literalen.
 */
const ICH = { personId: 1, name: 'Alwin' };
const MUSIK: Dienstgruppe = { id: 4, name: 'Musik', fuerAlle: false };

afterEach(cleanup);

describe('Meine Anzeige', () => {
  it('Alles / Nichts / „N von 6“ – die zwei Spalten zählen nur mit, wenn der Rückblick an ist', () => {
    expect(anzeigeStand(STANDARD_ANZEIGE).text).toBe('Alles wird gezeigt');
    const nichts = Object.fromEntries(
      ANZEIGE_FELDER.map((f) => [f, false]),
    ) as unknown as MeineAnzeige;
    expect(anzeigeStand(nichts).text).toBe('Nichts wird gezeigt');
    expect(
      anzeigeStand({ ...STANDARD_ANZEIGE, minutenKnoepfe: false, schnittBeimPlanen: false }).text,
    ).toBe('4 von 6 werden gezeigt');
    // Rückblick aus: die beiden Spalten (Wert „an“ bleibt erhalten) zählen nicht mit
    expect(anzeigeStand({ ...STANDARD_ANZEIGE, rueckblick: false }).text).toBe(
      '3 von 6 werden gezeigt',
    );
    // Rückblick aus und die Spalten sowieso aus: dieselbe Zahl
    expect(
      anzeigeStand({
        ...STANDARD_ANZEIGE,
        rueckblick: false,
        spalteSchnitt: false,
        spalteAbweichung: false,
      }).text,
    ).toBe('3 von 6 werden gezeigt');
    expect(ANZEIGE_FELDER).toHaveLength(6);
  });
});

describe('Verfügbarkeit fragen und Erinnerungen per Mail – mit useErinnerungsplan', () => {
  const version = (inhalt: AbfragenInhalt): Versioniert<AbfragenInhalt> => ({
    version: 1,
    zeit: 'z',
    von: ICH,
    inhalt,
  });
  const stand = (inhalt: AbfragenInhalt, teil: Partial<AbfragenStand> = {}): AbfragenStand => ({
    inhalt,
    gespeichert: version(inhalt),
    unlesbar: false,
    fehler: null,
    ...teil,
  });
  const hook = (lesen: () => Promise<AbfragenStand>) =>
    renderHook(() =>
      useErinnerungsplan(
        {
          anschluss: {
            lesen,
            speichern: () => Promise.resolve({ ok: true, daten: null }),
            ich: ICH,
          },
          gruppen: [MUSIK],
          heute: '2026-12-01',
        },
        MUSIK.id,
      ),
    );
  const bereit = async (lesen: () => Promise<AbfragenStand>) => {
    const h = hook(lesen);
    await waitFor(() => expect(h.result.current.laedt).toBe(false));
    return h;
  };

  it('beim Laden: „Wird geladen …“ – nicht „Aus“ und nicht die Art', () => {
    const h = hook(() => new Promise(() => {}));
    expect(erinnerungenStand(h.result.current)).toEqual(STAND_LAEDT);
    expect(verfuegbarkeitStand(h.result.current)).toEqual(STAND_LAEDT);
  });

  it('Lesefehler, Lesen wirft, unlesbar: „Konnte nicht gelesen werden“ – nie „Aus“ als stünde es so da', async () => {
    for (const lesen of [
      () => Promise.resolve(stand(standardInhalt(), { fehler: 'voruebergehend' })),
      () => Promise.reject(new Error('Netz')),
      () => Promise.resolve(stand(standardInhalt(), { unlesbar: true })),
    ]) {
      const h = await bereit(lesen);
      expect(erinnerungenStand(h.result.current)).toEqual(STAND_NICHT_GELESEN);
      expect(verfuegbarkeitStand(h.result.current)).toEqual(STAND_NICHT_GELESEN);
      h.unmount();
    }
  });

  it('Standard: „Aus“; die Art als Wort der Auswahl', async () => {
    const h = await bereit(() => Promise.resolve(stand(standardInhalt())));
    expect(erinnerungenStand(h.result.current)).toEqual({ text: 'Aus' });
    expect(verfuegbarkeitStand(h.result.current).text).toBe(
      VERFUEGBARKEIT_WAHL.find((w) => w.wert === 'zusagen')?.label,
    );
  });

  it('An: Zahl der Zeitpunkte aus dem Plan; „nicht eingerichtet“ nur, solange nichts in ChurchTools steht', async () => {
    const mit = (einrichtung: AbfragenInhalt['einrichtung']) => () =>
      Promise.resolve(stand({ ...standardInhalt(), plan: VORSCHLAG_PLAN, einrichtung }));
    const n = VORSCHLAG_PUNKTE.length;
    const ohne = await bereit(mit(null));
    expect(erinnerungenStand(ohne.result.current)).toEqual({
      text: `An · ${n} Zeitpunkte`,
      etikett: { ton: 'rot', text: 'nicht eingerichtet' },
    });
    const da = await bereit(mit({ gruppeId: 5, routineId: 6 }));
    expect(erinnerungenStand(da.result.current)).toEqual({ text: `An · ${n} Zeitpunkte` });
  });

  it('ein Zeitpunkt: Einzahl; gezeigt wird der Entwurf, auch ungespeichert', async () => {
    const h = await bereit(() =>
      Promise.resolve(stand({ ...standardInhalt(), plan: VORSCHLAG_PLAN })),
    );
    const e = h.result.current.entwurf;
    expect(e).not.toBeNull();
    act(() => h.result.current.setEntwurf({ ...e!, punkte: e!.punkte.slice(0, 1) }));
    expect(erinnerungenStand(h.result.current).text).toBe('An · 1 Zeitpunkt');
    act(() => h.result.current.setEntwurf({ ...e!, punkte: [] }));
    expect(erinnerungenStand(h.result.current)).toEqual({ text: 'Aus' });
    act(() => h.result.current.setArt('abwesend'));
    expect(verfuegbarkeitStand(h.result.current).text).toBe(
      VERFUEGBARKEIT_WAHL.find((w) => w.wert === 'abwesend')?.label,
    );
  });
});

describe('Zauberstab – mit useZauberRegeln', () => {
  const hook = (lesen: () => Promise<ZauberRegelnStand>) =>
    renderHook(() =>
      useZauberRegeln(
        {
          lesen: lesen,
          speichern: (() => Promise.resolve({ ok: true, daten: null })) as never,
          ich: ICH,
          gruppen: [MUSIK],
          heute: '2026-12-01',
        },
        MUSIK.id,
      ),
    );
  const stand = (
    inhalt: ZauberRegeln,
    teil: Partial<ZauberRegelnStand> = {},
  ): ZauberRegelnStand => ({
    inhalt,
    gespeichert: { version: 1, zeit: 'z', von: ICH, inhalt },
    unlesbar: false,
    fehler: null,
    ...teil,
  });
  const bereit = async (lesen: () => Promise<ZauberRegelnStand>) => {
    const h = hook(lesen);
    await waitFor(() => expect(h.result.current.laedt).toBe(false));
    return h;
  };

  it('beim Laden und bei Lesefehlern keine „Ohne eigene Regeln“', async () => {
    expect(zauberStand(hook(() => new Promise(() => {})).result.current)).toEqual(STAND_LAEDT);
    for (const lesen of [
      () => Promise.resolve(stand(standardRegeln(), { fehler: 'voruebergehend' })),
      () => Promise.resolve(stand(standardRegeln(), { unlesbar: true })),
    ]) {
      const h = await bereit(lesen);
      expect(zauberStand(h.result.current)).toEqual(STAND_NICHT_GELESEN);
      h.unmount();
    }
  });

  it('ohne Regel: „Ohne eigene Regeln“', async () => {
    const h = await bereit(() => Promise.resolve(stand(standardRegeln())));
    expect(zauberStand(h.result.current).text).toBe('Ohne eigene Regeln');
  });

  it('die Sätze der eingeschalteten Regeln – aus den Erzeugern, mit „ · “', async () => {
    const r = standardRegeln();
    const regeln: ZauberRegeln = {
      ...r,
      ziel: { ...r.ziel, an: true, min: 1, max: 3 },
      folge: { an: true, max: 2 },
      vorrang: { an: true, woerter: ['Abendmahl'], termine: {} },
    };
    const h = await bereit(() => Promise.resolve(stand(regeln)));
    expect(zauberStand(h.result.current).text).toBe(
      [regelSatz(regeln.ziel), folgeSatz(2), vorrangSatz(['Abendmahl'])].join(' · '),
    );
    // nur Folge: nur dieser Satz
    const nurFolge = await bereit(() =>
      Promise.resolve(stand({ ...r, folge: { an: true, max: 3 } })),
    );
    expect(zauberStand(nurFolge.result.current).text).toBe(folgeSatz(3));
  });

  it('ungültige Felder: „Bitte Eingaben prüfen“ – gezeigt wird der Entwurf', async () => {
    const r = standardRegeln();
    const h = await bereit(() => Promise.resolve(stand({ ...r, ziel: { ...r.ziel, an: true } })));
    const e = h.result.current.entwurf!;
    act(() => h.result.current.setEntwurf({ ...e, min: '3', max: '2' }));
    expect(zauberStand(h.result.current).text).toBe('Bitte Eingaben prüfen');
    act(() => h.result.current.setEntwurf({ ...e, min: '1', max: '2' }));
    expect(zauberStand(h.result.current).text).not.toBe('Bitte Eingaben prüfen');
  });
});

describe('Live-Ansicht', () => {
  const s = (teil: Partial<EinstellungenStand> = {}): EinstellungenStand => ({
    betriebsart: STANDARD_BETRIEBSART,
    leitungSteuert: true,
    gespeichert: null,
    unlesbar: false,
    fehler: null,
    ...teil,
  });
  const wort = (w: (typeof BETRIEBSART_WAHL)[number]['wert']) =>
    BETRIEBSART_WAHL.find((x) => x.wert === w)?.label;

  it('noch nicht gelesen: „Wird geladen …“', () => {
    expect(liveStand(null, STANDARD_BETRIEBSART)).toEqual(STAND_LAEDT);
  });

  it('Lesefehler (die Seite setzt dann die Standard-Betriebsart ein): „Konnte nicht gelesen werden“, nicht deren Wort', () => {
    expect(liveStand(s({ fehler: 'voruebergehend' }), STANDARD_BETRIEBSART)).toEqual(
      STAND_NICHT_GELESEN,
    );
  });

  it('unlesbar: nicht gelesen – solange nichts anderes gewählt ist', () => {
    expect(liveStand(s({ unlesbar: true }), STANDARD_BETRIEBSART)).toEqual(STAND_NICHT_GELESEN);
    expect(liveStand(s({ unlesbar: true }), 'klicken').text).toBe(wort('klicken'));
  });

  it('gelesen: das Wort der gewählten Betriebsart – auch ungespeichert', () => {
    for (const b of BETRIEBSART_WAHL) {
      expect(liveStand(s({ betriebsart: 'immer-uhr' }), b.wert).text).toBe(b.label);
    }
  });
});

describe('ProPresenter und Bildschirme', () => {
  const schalter = (teil: Partial<PpEinstellungStand> = {}): PpEinstellungStand => ({
    inhalt: { mitschalten: true },
    gespeichert: null,
    unlesbar: false,
    fehler: null,
    ...teil,
  });
  const etikett = { ton: 'gruen', text: 'Verbunden' } as const;

  it('Schalter an/aus – mit dem Etikett des Abschnitts', () => {
    expect(
      ppStand({ ablageFehler: false, schalter: schalter(), mitschalten: true, etikett }),
    ).toEqual({
      text: 'Schaltet die Live-Ansicht mit',
      etikett,
    });
    expect(
      ppStand({ ablageFehler: false, schalter: schalter(), mitschalten: false, etikett }).text,
    ).toBe('Schaltet die Live-Ansicht nicht mit');
  });

  it('Schalter noch nicht gelesen oder Lesefehler: nie „schaltet mit“ aus dem Standard', () => {
    expect(ppStand({ ablageFehler: false, schalter: null, mitschalten: true, etikett }).text).toBe(
      STAND_LAEDT.text,
    );
    expect(
      ppStand({
        ablageFehler: false,
        schalter: schalter({ fehler: 'voruebergehend' }),
        mitschalten: true,
        etikett,
      }).text,
    ).toBe(STAND_NICHT_GELESEN.text);
  });

  it('die Ablage ließ sich nie lesen: „Konnte nicht gelesen werden“, ohne Etikett', () => {
    expect(ppStand({ ablageFehler: true, schalter: schalter(), mitschalten: true })).toEqual(
      STAND_NICHT_GELESEN,
    );
  });

  it('nicht eingerichtet (A17-6d): ohne Ablage „Brücke einrichten“, mit Ablage „Noch meldet sich keine Brücke“ – auch vor dem Schalter', () => {
    const e = { ton: 'neutral' as const, text: 'Nicht eingerichtet' };
    expect(
      ppStand({
        ablageFehler: false,
        fehlt: { ablage: false },
        schalter: null,
        mitschalten: true,
        etikett: e,
      }),
    ).toEqual({ text: 'Brücke einrichten', etikett: e });
    expect(
      ppStand({ ablageFehler: false, fehlt: { ablage: true }, schalter: null, mitschalten: true })
        .text,
    ).toBe('Noch meldet sich keine Brücke');
  });

  it('Bildschirme: der feste Satz', () => {
    expect(BILDSCHIRME_STAND.text).toBe('Adresse für Bühne, Infoscreen oder ProPresenter');
  });
});

describe('sichtbareBereiche', () => {
  const alle = {
    darfAendern: true,
    dienstgruppen: true,
    zauber: true,
    propresenter: true,
    einrichtung: true,
  };

  it('Planer sehen alle – in der Reihenfolge von EINSTELLUNGEN_BEREICHE', () => {
    expect(sichtbareBereiche(alle)).toEqual([...EINSTELLUNGEN_BEREICHE]);
  });

  it('Mitglieder: Meine Anzeige und Live-Ansicht, dazu ProPresenter, wenn es Rechner gibt', () => {
    const m = {
      darfAendern: false,
      dienstgruppen: false,
      zauber: false,
      propresenter: false,
      einrichtung: false,
    };
    expect(sichtbareBereiche(m)).toEqual(['anzeige', 'live']);
    expect(sichtbareBereiche({ ...m, propresenter: true })).toEqual([
      'anzeige',
      'live',
      'propresenter',
    ]);
  });

  it('ohne Zauberstab-Anschluss keine Zeile Zauberstab; ohne Dienstgruppe keine der drei Bereiche', () => {
    expect(sichtbareBereiche({ ...alle, zauber: false })).not.toContain('zauberstab');
    const ohne = sichtbareBereiche({ ...alle, dienstgruppen: false, zauber: false });
    for (const b of ['verfuegbarkeit', 'erinnerungen', 'zauberstab'] as const)
      expect(ohne).not.toContain(b);
  });
});
