/**
 * **Die gemeinsamen Fälle für „Live weiterklicken“** (LK1): Browser und Server rufen denselben Kern über verschiedene Anschlüsse –
 * hier muss jeder Fall bei beiden gleich ausgehen. Aufgerufen aus `client/src/services/liveMitschalten.test.ts` und
 * `server/src/controllers/liveController.test.ts`.
 */
import { describe, expect, it } from 'vitest';
import type { LiveGrund, LiveStand } from '../ct/liveAgenda';
import { laeufeAus } from '../ct/liveVerlauf';
import type { LiveTermin, MitschaltAuftrag, MitschaltErgebnis } from './mitschalten';
import { AGENDA, LiveGegenstelle, PUNKT, T0, TERMIN } from './gegenstelle.testutil';

export interface LiveDienst {
  termin(eventId: number): Promise<LiveTermin>;
  stand(
    eventId: number,
    agendaId: number,
  ): Promise<{ ok: true; stand: LiveStand } | { ok: false; grund: LiveGrund }>;
  schalten(eventId: number, auftrag: MitschaltAuftrag): Promise<MitschaltErgebnis>;
}

const MINUTE = 60_000;

export function liveFaelle(
  name: string,
  aufbau: () => { ct: LiveGegenstelle; dienst: LiveDienst },
) {
  const auf = (
    ct: LiveGegenstelle,
    ziel: number | null,
    offen: MitschaltAuftrag['offen'] = [],
  ) => ({
    ziel,
    erwartet: ct.erwartet(),
    offen,
  });
  /** Live läuft auf Lied A, seit fünf Minuten. */
  const laeuft = () => {
    const a = aufbau();
    a.ct.schalte(2);
    a.ct.jetzt += 5 * MINUTE;
    return a;
  };

  describe(`${name}: Recht und Laden`, () => {
    it('eingeteilt: Punkte aus dem rohen Ablauf, ohne Überschrift', async () => {
      const { dienst } = aufbau();
      const t = await dienst.termin(TERMIN);
      expect(t).toMatchObject({ darf: true, agendaId: AGENDA, tag: '2026-12-13' });
      expect(t.darf && t.liste.map((p) => p.id)).toEqual(Object.values(PUNKT));
    });

    it('weder eingeteilt noch Leitung: kein Recht, und Schalten schreibt nichts', async () => {
      const { ct, dienst } = laeuft();
      ct.eingeteilt = false;
      expect(await dienst.termin(TERMIN)).toEqual({ darf: false });
      expect(await dienst.schalten(TERMIN, auf(ct, PUNKT.liedC))).toEqual({ art: 'darf-nicht' });
      expect(ct.geschrieben).toEqual([]);
    });

    it.each(['leitet', 'terminAdmin'] as const)(
      'nicht eingeteilt, aber %s: darf – bis die Einstellung es abschaltet',
      async (wer) => {
        const { ct, dienst } = aufbau();
        ct.eingeteilt = false;
        ct[wer] = true;
        expect((await dienst.termin(TERMIN)).darf).toBe(true);
        ct.leitungSteuert = false;
        expect((await dienst.termin(TERMIN)).darf).toBe(false);
      },
    );
  });

  describe(`${name}: Schalten`, () => {
    it('schaltet auf den Punkt und schreibt den Verlauf', async () => {
      const { ct, dienst } = laeuft();
      const r = await dienst.schalten(TERMIN, auf(ct, PUNKT.liedC));
      expect(r).toMatchObject({ art: 'geschaltet', offen: [], verlauf: null, fortgesetzt: false });
      expect(ct.geschrieben).toEqual([{ stelle: 4, zusatz: 0 }]);
      expect(ct.verlauf().map((w) => w.punktId)).toEqual([PUNKT.liedA, PUNKT.liedC]);
    });

    it('nach weniger als 30 Sekunden zurück: der alte Punkt läuft mit seiner Zeit weiter', async () => {
      const { ct, dienst } = laeuft();
      await dienst.schalten(TERMIN, auf(ct, PUNKT.liedC));
      ct.jetzt += 10_000;
      const r = await dienst.schalten(TERMIN, auf(ct, PUNKT.liedA));
      expect(r).toMatchObject({ art: 'geschaltet', fortgesetzt: true });
      expect(ct.pos).toBe(2);
      expect(ct.zusatz).toBe(-310);
    });

    it('jemand hat inzwischen woandershin geschaltet: nichts geschrieben', async () => {
      const { ct, dienst } = laeuft();
      const auftrag = auf(ct, PUNKT.liedC);
      ct.dazwischen = 5;
      expect(await dienst.schalten(TERMIN, auftrag)).toMatchObject({
        art: 'inzwischen',
        stand: { stelle: 5 },
      });
      expect(ct.geschrieben).toEqual([]);
    });

    it('hin und zurück durch jemand anderen: gleiche Stelle, neue Zeit – auch dann nichts', async () => {
      const { ct, dienst } = laeuft();
      const auftrag = auf(ct, PUNKT.liedC);
      ct.schalte(1);
      ct.jetzt += MINUTE;
      ct.schalte(2);
      expect((await dienst.schalten(TERMIN, auftrag)).art).toBe('inzwischen');
      expect(ct.geschrieben).toEqual([]);
    });

    it('andere Stelle bei gleicher Zeit gilt auch als „inzwischen geschaltet“', async () => {
      const { ct, dienst } = laeuft();
      const auftrag = auf(ct, PUNKT.liedC);
      auftrag.erwartet.stelle = 1;
      expect((await dienst.schalten(TERMIN, auftrag)).art).toBe('inzwischen');
      expect(ct.geschrieben).toEqual([]);
    });

    it('zwei tippen gleichzeitig: kein Doppelsprung', async () => {
      const { ct, dienst } = laeuft();
      const auftrag = auf(ct, PUNKT.liedC);
      ct.dazwischen = 4;
      expect((await dienst.schalten(TERMIN, auftrag)).art).toBe('schon-dort');
      expect(ct.geschrieben).toEqual([]);
    });

    it('der Punkt ist nicht mehr im Ablauf: nichts geschrieben', async () => {
      const { ct, dienst } = laeuft();
      ct.punkte = ct.punkte.filter((p) => p.id !== PUNKT.liedC);
      expect(await dienst.schalten(TERMIN, auf(ct, PUNKT.liedC))).toEqual({ art: 'punkt-weg' });
      expect(ct.geschrieben).toEqual([]);
    });

    it('starten erst am Termintag', async () => {
      const { ct, dienst } = aufbau();
      ct.jetzt = T0 - 24 * 60 * MINUTE;
      expect(await dienst.schalten(TERMIN, auf(ct, PUNKT.begruessung))).toEqual({
        art: 'zu-frueh',
      });
      expect(ct.geschrieben).toEqual([]);
    });

    it.each([false, true])(
      'Fehlstart rückgängig, später richtig gestartet: nur der zweite Start zählt (ohne Zeit: %s)',
      async (ohneZeit) => {
        const { ct, dienst } = aufbau();
        ct.resetOhneZeit = ohneZeit;
        await dienst.schalten(TERMIN, auf(ct, PUNKT.begruessung));
        ct.jetzt += 5000;
        expect((await dienst.schalten(TERMIN, auf(ct, null))).art).toBe('geschaltet');
        expect(ct.pos).toBe(0);
        ct.jetzt += 10 * MINUTE;
        const start = ct.jetzt;
        await dienst.schalten(TERMIN, auf(ct, PUNKT.begruessung));
        const punkte = laeufeAus(ct.verlauf()).laeufe.filter((l) => l.stelle > 0);
        expect(punkte.map((l) => l.seit)).toEqual([start]);
      },
    );
  });

  describe(`${name}: der Verlauf ist Beiwerk`, () => {
    it.each([
      ['kein Dienstplaner', (ct: LiveGegenstelle) => (ct.modulDa = false)],
      ['keine Ablage', (ct: LiveGegenstelle) => (ct.ablageDa = false)],
      ['kein Recht an der Ablage (401)', (ct: LiveGegenstelle) => (ct.ablageVerboten = true)],
      ['Speichern scheitert', (ct: LiveGegenstelle) => (ct.wertFehler = true)],
    ])('%s: geschaltet wird trotzdem, die Wechsel kommen zurück', async (_n, stoere) => {
      const { ct, dienst } = laeuft();
      stoere(ct);
      const r = await dienst.schalten(TERMIN, auf(ct, PUNKT.liedC));
      expect(r.art).toBe('geschaltet');
      if (r.art !== 'geschaltet') return;
      expect(r.verlauf).not.toBeNull();
      expect(r.verlauf).not.toBe('abgemeldet');
      expect(r.offen.map((w) => w.punktId)).toEqual([PUNKT.liedA, PUNKT.liedC]);
      expect(ct.angelegt).toBe(0);

      // Die Fehlklick-Regel greift auch ohne Ablage – über die mitgegebenen Wechsel.
      ct.jetzt += 10_000;
      const zurueck = await dienst.schalten(TERMIN, auf(ct, PUNKT.liedA, r.offen));
      expect(zurueck).toMatchObject({ art: 'geschaltet', fortgesetzt: true });
    });

    it('offene Wechsel werden beim nächsten Schalten nachgetragen', async () => {
      const { ct, dienst } = laeuft();
      ct.wertFehler = true;
      const r = await dienst.schalten(TERMIN, auf(ct, PUNKT.liedC));
      ct.wertFehler = false;
      ct.jetzt += 5 * MINUTE;
      const offen = r.art === 'geschaltet' ? r.offen : [];
      expect(await dienst.schalten(TERMIN, auf(ct, PUNKT.segen, offen))).toMatchObject({
        art: 'geschaltet',
        offen: [],
      });
      expect(ct.verlauf().map((w) => w.punktId)).toEqual([PUNKT.liedA, PUNKT.liedC, PUNKT.segen]);
    });
  });

  describe(`${name}: Fehler`, () => {
    it.each([401, 'anmeldeseite'] as const)('Sitzung stirbt mittendrin (%s)', async (art) => {
      const { ct, dienst } = laeuft();
      const auftrag = auf(ct, PUNKT.liedC);
      // Erst mit lebender Sitzung: Das CSRF-Token ist danach gemerkt.
      expect((await dienst.stand(TERMIN, AGENDA)).ok).toBe(true);
      ct.angemeldet = false;
      ct.toteSitzung = art;
      await expect(dienst.termin(TERMIN)).rejects.toMatchObject({ status: 401 });
      expect(await dienst.schalten(TERMIN, auftrag)).toEqual({
        art: 'fehler',
        grund: 'abgemeldet',
      });
      expect(await dienst.stand(TERMIN, AGENDA)).toEqual({ ok: false, grund: 'abgemeldet' });
      expect(ct.geschrieben).toEqual([]);
    });

    it.each([
      [403, 'kein-recht'],
      [429, 'voruebergehend'],
      [503, 'voruebergehend'],
      ['zeit', 'voruebergehend'],
    ] as const)('Live-Stand nicht lesbar (%s): %s, nichts geschrieben', async (stoerung, grund) => {
      const { ct, dienst } = laeuft();
      const auftrag = auf(ct, PUNKT.liedC);
      ct.liveLesen = stoerung;
      expect(await dienst.schalten(TERMIN, auftrag)).toEqual({ art: 'fehler', grund });
      expect(ct.geschrieben).toEqual([]);
    });
  });
}
