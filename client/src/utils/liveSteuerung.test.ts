// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { LivePunkt, LiveStand } from '@shared/ct/liveAgenda';
import type { MitschaltAuftrag, MitschaltErgebnis } from '@shared/live/mitschalten';
import {
  LIVE_TAKT_MS,
  liveSteuerungFuer,
  liveSteuerungVergessen,
  LiveSteuerung,
  RUECKGAENGIG_MS,
  type LiveDienst,
} from './liveSteuerung';

const LISTE = ['Begrüßung', 'A', 'Gebet', 'B', 'Segen'].map(
  (title, i): LivePunkt => ({
    id: 11 + i,
    title,
    dauerSek: 60,
    liedOhneDauer: false,
    weggelassen: false,
    planBeginn: null,
    vorBeginn: false,
  }),
);

/** Ein Dienst, der wie ChurchTools rechnet; Antworten kommen erst, wenn der Test sie freigibt (`halten`). */
function aufbau() {
  let seit = 1000;
  const ct = {
    stelle: 2,
    halten: false,
    offenGelassen: [] as (() => void)[],
    standOk: true,
    /** Was das nächste Schalten statt des Normalen antwortet. */
    antwort: null as MitschaltErgebnis | null,
    auftraege: [] as MitschaltAuftrag[],
    fragen: 0,
    schalte(n: number) {
      ct.stelle = n;
      seit = Date.now();
    },
    stand: (): LiveStand => ({ stelle: ct.stelle, seit, zusatzSek: 0, serverZeit: Date.now() }),
    async frei() {
      ct.offenGelassen.splice(0).forEach((f) => f());
      await vi.advanceTimersByTimeAsync(0);
    },
  };
  const warten = () =>
    ct.halten ? new Promise<void>((r) => ct.offenGelassen.push(r)) : Promise.resolve();
  const dienst: LiveDienst = {
    liveTermin: vi.fn(async () => ({
      darf: true as const,
      agendaId: 9,
      tag: '2026-12-13',
      zeitzone: 'Europe/Berlin',
      betriebsart: 'klicken' as const,
      liste: LISTE,
    })),
    async liveStand() {
      ct.fragen++;
      const gelesen = ct.stand();
      const ok = ct.standOk;
      await warten();
      return ok ? { ok: true, stand: gelesen } : { ok: false, grund: 'voruebergehend' };
    },
    async liveSchalten(_e, a) {
      ct.auftraege.push(a);
      await warten();
      if (ct.antwort) {
        const r = ct.antwort;
        ct.antwort = null;
        return r;
      }
      const stelle = LISTE.findIndex((p) => p.id === a.ziel) + 1;
      if (stelle === ct.stelle) return { art: 'schon-dort', stand: ct.stand() };
      if (a.erwartet.stelle !== ct.stelle || a.erwartet.seit !== seit)
        return { art: 'inzwischen', stand: ct.stand() };
      vi.setSystemTime(Date.now() + 1);
      ct.schalte(stelle);
      return { art: 'geschaltet', stand: ct.stand(), offen: [], verlauf: null, fortgesetzt: false };
    },
  };
  const s = new LiveSteuerung(1, dienst);
  return { ct, dienst, s };
}

/** Bereit: Termin geladen, Blatt offen, „Live“ an, erster Stand da. */
async function bereit() {
  const a = aufbau();
  const stopp = a.s.verfolgen();
  await a.s.laden('x');
  a.s.schalteAn(true);
  await vi.advanceTimersByTimeAsync(0);
  return { ...a, stopp };
}
const stelle = (s: LiveSteuerung) => s.lesen().stand?.stelle;
const ziele = (ct: { auftraege: MitschaltAuftrag[] }) => ct.auftraege.map((a) => a.ziel);

beforeEach(() => {
  vi.useFakeTimers();
  vi.setSystemTime(new Date('2026-12-13T09:30:00Z'));
});
afterEach(() => {
  liveSteuerungVergessen();
  vi.useRealTimers();
});

describe('Takt', () => {
  it('fragt nur bei „an“, alle 5 s, und hört auf, wenn das Blatt zu ist', async () => {
    const { ct, s } = aufbau();
    await s.laden('x');
    const stopp = s.verfolgen();
    await vi.advanceTimersByTimeAsync(3 * LIVE_TAKT_MS);
    expect(ct.fragen).toBe(0);
    s.schalteAn(true);
    await vi.advanceTimersByTimeAsync(2 * LIVE_TAKT_MS);
    expect(ct.fragen).toBe(3);
    stopp();
    await vi.advanceTimersByTimeAsync(3 * LIVE_TAKT_MS);
    expect(ct.fragen).toBe(3);
  });

  it('App im Hintergrund: keine Frage; beim Zurückkehren sofort', async () => {
    const { ct } = await bereit();
    const v = vi.spyOn(document, 'visibilityState', 'get').mockReturnValue('hidden');
    await vi.advanceTimersByTimeAsync(4 * LIVE_TAKT_MS);
    const vorher = ct.fragen;
    v.mockReturnValue('visible');
    document.dispatchEvent(new Event('visibilitychange'));
    expect(vorher).toBe(1);
    expect(ct.fragen).toBe(2);
  });

  it('ohne Antwort: der Stand bleibt, erst nach zwei Fehlern „keine Verbindung“, dann wieder gut', async () => {
    const { ct, s } = await bereit();
    ct.standOk = false;
    await vi.advanceTimersByTimeAsync(LIVE_TAKT_MS);
    expect(s.lesen().verbunden).toBe(true);
    await vi.advanceTimersByTimeAsync(LIVE_TAKT_MS);
    expect(s.lesen()).toMatchObject({ verbunden: false, stand: { stelle: 2 } });
    ct.standOk = true;
    await vi.advanceTimersByTimeAsync(2 * LIVE_TAKT_MS);
    expect(s.lesen().verbunden).toBe(true);
  });

  it('eine Antwort von vor dem Schalten dreht die Anzeige nicht zurück', async () => {
    const { ct, s } = await bereit();
    ct.halten = true;
    await vi.advanceTimersByTimeAsync(LIVE_TAKT_MS); // Abfrage hängt, hat Stelle 2 gelesen
    const [abfrage] = ct.offenGelassen.splice(0);
    ct.halten = false;
    s.schalte(LISTE[2]);
    await vi.advanceTimersByTimeAsync(0);
    abfrage();
    await vi.advanceTimersByTimeAsync(0);
    expect(stelle(s)).toBe(3);
    expect(s.lesen().meldung).toEqual({ art: 'geschaltet', name: 'Gebet' });
  });
});

describe('Schalten', () => {
  it('gilt sofort, bestätigt wird später', async () => {
    const { ct, s } = await bereit();
    ct.halten = true;
    s.schalte(LISTE[2]);
    expect(stelle(s)).toBe(3);
    expect(s.lesen().meldung).toBeNull();
    await ct.frei();
    expect(s.lesen().meldung).toEqual({ art: 'geschaltet', name: 'Gebet' });
  });

  it('zwei schnelle Schritte: nacheinander, der zweite baut auf dem ersten auf', async () => {
    const { ct, s } = await bereit();
    ct.halten = true;
    s.schalte(LISTE[2]);
    s.schalte(LISTE[3]);
    expect(ct.auftraege).toHaveLength(1);
    await ct.frei();
    expect(ct.auftraege[1]).toMatchObject({ ziel: 14, erwartet: { stelle: 3 } });
    await ct.frei();
    expect(ct.stelle).toBe(4);
  });

  it('scheitert der erste, verfällt der zweite, und die Anzeige geht auf den echten Stand', async () => {
    const { ct, s } = await bereit();
    ct.halten = true;
    ct.antwort = { art: 'fehler', grund: 'voruebergehend' };
    s.schalte(LISTE[2]);
    s.schalte(LISTE[3]);
    await ct.frei();
    await ct.frei();
    expect(ziele(ct)).toEqual([13]);
    expect(stelle(s)).toBe(2);
    expect(s.lesen().meldung).toMatchObject({ art: 'fehler', nochmal: true });
  });

  it('„Nochmal“ versucht dasselbe Ziel – von selbst passiert nichts', async () => {
    const { ct, s } = await bereit();
    ct.antwort = { art: 'fehler', grund: 'voruebergehend' };
    s.schalte(LISTE[2]);
    await vi.advanceTimersByTimeAsync(4 * LIVE_TAKT_MS);
    expect(ziele(ct)).toEqual([13]);
    expect(s.lesen().meldung).toMatchObject({ nochmal: true });
    s.nochmal();
    await vi.advanceTimersByTimeAsync(0);
    expect(ct.stelle).toBe(3);
    expect(s.lesen().meldung).toEqual({ art: 'geschaltet', name: 'Gebet' });
  });

  it('kam der gescheiterte Versuch doch an, verschwindet die Meldung', async () => {
    const { ct, s } = await bereit();
    ct.antwort = { art: 'fehler', grund: 'voruebergehend' };
    ct.halten = true;
    s.schalte(LISTE[2]);
    vi.setSystemTime(Date.now() + 5);
    ct.schalte(3);
    ct.halten = false;
    await ct.frei();
    expect(s.lesen()).toMatchObject({ meldung: null, stand: { stelle: 3 } });
  });

  it('kommt der abgelaufene Versuch erst nach dem Nachsehen an, räumt die nächste Abfrage die Meldung weg', async () => {
    const { ct, s } = await bereit();
    ct.antwort = { art: 'fehler', grund: 'voruebergehend' };
    s.schalte(LISTE[2]);
    await vi.advanceTimersByTimeAsync(0);
    expect(ct.fragen).toBe(2); // sofort nachgesehen – da stand Live noch auf dem alten Punkt
    expect(s.lesen()).toMatchObject({ meldung: { nochmal: true }, stand: { stelle: 2 } });
    ct.schalte(3);
    await vi.advanceTimersByTimeAsync(LIVE_TAKT_MS);
    expect(s.lesen()).toMatchObject({ meldung: null, stand: { stelle: 3 } });
  });

  it('„Nochmal“, und der erste Versuch kam inzwischen an: nicht noch einmal geschaltet, keine Meldung', async () => {
    const { ct, s } = await bereit();
    ct.antwort = { art: 'fehler', grund: 'voruebergehend' };
    s.schalte(LISTE[2]);
    await vi.advanceTimersByTimeAsync(0);
    ct.schalte(3);
    const { seit } = ct.stand();
    s.nochmal();
    await vi.advanceTimersByTimeAsync(0);
    expect(ct.stand().seit).toBe(seit);
    expect(s.lesen()).toMatchObject({ meldung: null, rueck: null, stand: { stelle: 3 } });
  });

  it('scheitert es, nachdem weitergeblättert wurde: ohne „Nochmal“, aber sofort nachgesehen', async () => {
    const { ct, s } = await bereit();
    const stelleBlatt = { links: 0, aktiv: 0 };
    ct.halten = true;
    ct.antwort = { art: 'fehler', grund: 'voruebergehend' };
    s.schalte(LISTE[2], { vorher: stelleBlatt, nachher: { links: 1, aktiv: 1 } });
    s.geblaettert(2); // der Schritt selbst und noch einer
    await ct.frei();
    expect(s.lesen().meldung).toMatchObject({ art: 'fehler', nochmal: false });
    expect(ct.fragen).toBe(2);
  });

  it('scheitert „Rückgängig“, bleibt „Nochmal“, obwohl das Blatt dabei zurückging', async () => {
    const { ct, s } = await bereit();
    s.schalte(LISTE[2], { vorher: { links: 0, aktiv: 0 }, nachher: { links: 1, aktiv: 1 } });
    s.geblaettert(1);
    await vi.advanceTimersByTimeAsync(0);
    ct.antwort = { art: 'fehler', grund: 'voruebergehend' };
    s.zurueck();
    s.geblaettert(1);
    await vi.advanceTimersByTimeAsync(0);
    expect(s.lesen().meldung).toMatchObject({ nochmal: true });
    // Auch der zweite Versuch gilt für diese Stelle.
    ct.antwort = { art: 'fehler', grund: 'voruebergehend' };
    s.nochmal();
    await vi.advanceTimersByTimeAsync(0);
    expect(s.lesen().meldung).toMatchObject({ nochmal: true });
    s.geblaettert(1);
    expect(s.lesen().meldung).toBeNull();
  });

  it('nicht gespeicherte Wechsel gehen beim nächsten Schalten wieder mit, auch nach einem Fehler', async () => {
    const { ct, s } = await bereit();
    const offen = [{ um: 1 }] as unknown as MitschaltAuftrag['offen'];
    ct.schalte(3);
    ct.antwort = { art: 'geschaltet', stand: ct.stand(), offen, verlauf: null, fortgesetzt: false };
    s.schalte(LISTE[2]);
    await vi.advanceTimersByTimeAsync(0);
    ct.antwort = { art: 'fehler', grund: 'voruebergehend' };
    s.schalte(LISTE[3]);
    await vi.advanceTimersByTimeAsync(0);
    s.nochmal();
    await vi.advanceTimersByTimeAsync(0);
    expect(ct.auftraege.map((a) => a.offen)).toEqual([[], offen, offen]);
  });

  it('Recht weg: „Live“ geht aus und der Knopf verschwindet, mit Erklärung', async () => {
    const { ct, s } = await bereit();
    ct.antwort = { art: 'darf-nicht' };
    s.schalte(LISTE[2]);
    await vi.advanceTimersByTimeAsync(0);
    expect(s.lesen()).toMatchObject({
      an: false,
      termin: { darf: false },
      meldung: { art: 'fehler' },
    });
  });

  it('Punkt gelöscht: meldet es und holt die Punkte neu', async () => {
    const { ct, s, dienst } = await bereit();
    ct.antwort = { art: 'punkt-weg' };
    s.schalte(LISTE[2]);
    await vi.advanceTimersByTimeAsync(0);
    expect(s.lesen().meldung).toMatchObject({ art: 'fehler', nochmal: false });
    expect(dienst.liveTermin).toHaveBeenCalledTimes(2);
  });
});

describe('Rückgängig', () => {
  const BLATT = { vorher: { links: 0, aktiv: 0 }, nachher: { links: 1, aktiv: 1 } };

  it('geht 8 s lang, zur vorigen Stelle, und nimmt das Blatt mit', async () => {
    const { ct, s } = await bereit();
    s.schalte(LISTE[2], BLATT);
    await vi.advanceTimersByTimeAsync(RUECKGAENGIG_MS - 1);
    expect(s.zurueck()).toEqual(BLATT.vorher);
    await vi.advanceTimersByTimeAsync(0);
    expect(ct.stelle).toBe(2);
    expect(s.lesen()).toMatchObject({ rueck: null, meldung: null });
  });

  it('nach 8 s nicht mehr', async () => {
    const { ct, s } = await bereit();
    s.schalte(LISTE[2], BLATT);
    await vi.advanceTimersByTimeAsync(RUECKGAENGIG_MS);
    expect(s.lesen()).toMatchObject({ rueck: null, meldung: null });
    expect(s.zurueck()).toBeNull();
    expect(ziele(ct)).toEqual([13]);
  });

  it('hat inzwischen jemand anderes geschaltet, ist es weg – auch ohne dass wir es schon wissen', async () => {
    const { ct, s } = await bereit();
    s.schalte(LISTE[2]);
    await vi.advanceTimersByTimeAsync(1000);
    ct.schalte(4);
    s.zurueck();
    await vi.advanceTimersByTimeAsync(0);
    expect(ct.stelle).toBe(4);
    expect(s.lesen().meldung).toMatchObject({ art: 'fehler' });

    const b = await bereit();
    b.s.schalte(LISTE[2]);
    await vi.advanceTimersByTimeAsync(1000);
    b.ct.schalte(4);
    await vi.advanceTimersByTimeAsync(LIVE_TAKT_MS);
    expect(b.s.lesen()).toMatchObject({ rueck: null, meldung: null, stand: { stelle: 4 } });
  });

  it('noch während das Schalten läuft: wird danach zurückgenommen', async () => {
    const { ct, s } = await bereit();
    ct.halten = true;
    s.schalte(LISTE[2], BLATT);
    s.zurueck();
    expect(stelle(s)).toBe(2);
    await ct.frei();
    await ct.frei();
    expect(ziele(ct)).toEqual([13, 12]);
    expect(ct.stelle).toBe(2);
  });

  it('war jemand gleichzeitig dran („schon dort“), wird dessen Schalten nicht zurückgenommen', async () => {
    const { ct, s } = await bereit();
    ct.halten = true;
    s.schalte(LISTE[2]);
    s.zurueck();
    ct.schalte(3);
    await ct.frei();
    await ct.frei();
    expect(ziele(ct)).toEqual([13]);
    expect(ct.stelle).toBe(3);
    expect(stelle(s)).toBe(3);
  });

  it('nach „Starten“ geht es auf „nicht gestartet“ zurück', async () => {
    const { ct, s } = aufbau();
    ct.stelle = 0;
    await s.laden('x');
    s.verfolgen();
    s.schalteAn(true);
    await vi.advanceTimersByTimeAsync(0);
    s.schalte(LISTE[0]);
    await vi.advanceTimersByTimeAsync(0);
    s.zurueck();
    await vi.advanceTimersByTimeAsync(0);
    expect(ziele(ct)).toEqual([11, null]);
    expect(ct.stelle).toBe(0);
  });
});

describe('Laden und Termin', () => {
  it('ein Aussetzer beim Laden heißt nicht „darf nicht“ – es wird später noch einmal versucht', async () => {
    const { s, dienst } = aufbau();
    vi.mocked(dienst.liveTermin).mockRejectedValueOnce(new Error('weg'));
    s.verfolgen();
    await s.laden('x');
    expect(s.lesen().termin).toBeNull();
    await vi.advanceTimersByTimeAsync(30_000);
    expect(s.lesen().termin).toMatchObject({ darf: true });
  });

  it('nach dem Schließen neu geöffnet: Das Recht wird frisch geholt (inzwischen eingeteilt)', async () => {
    const { s, dienst } = aufbau();
    vi.mocked(dienst.liveTermin).mockResolvedValueOnce({ darf: false });
    const zu = s.verfolgen();
    await s.laden('x');
    expect(s.lesen().termin).toEqual({ darf: false });
    zu();
    s.verfolgen();
    await s.laden('x');
    expect(s.lesen().termin).toMatchObject({ darf: true });
  });

  it('wird der Abdruck während einer scheiternden Frage bekannt, zählt danach jede Änderung', async () => {
    const { s, dienst } = aufbau();
    s.verfolgen();
    vi.mocked(dienst.liveTermin).mockRejectedValueOnce(new Error('weg'));
    const erste = s.laden('');
    await s.laden('a');
    await erste;
    await vi.advanceTimersByTimeAsync(30_000);
    expect(dienst.liveTermin).toHaveBeenCalledTimes(2);
    await s.laden('b');
    expect(dienst.liveTermin).toHaveBeenCalledTimes(3);
  });

  it('nur ein geänderter Ablauf holt die Punkte neu; der erste bekannte Abdruck nicht', async () => {
    const { s, dienst } = aufbau();
    await s.laden('');
    await s.laden('a');
    await s.laden('a');
    expect(dienst.liveTermin).toHaveBeenCalledTimes(1);
    await s.laden('b');
    expect(dienst.liveTermin).toHaveBeenCalledTimes(2);
  });

  it('„an“ bleibt im selben Termin, ein anderer Termin (oder Abmelden) beginnt mit „aus“', async () => {
    const { dienst } = aufbau();
    const eins = liveSteuerungFuer(1, dienst);
    await eins.laden('x');
    eins.schalteAn(true);
    expect(liveSteuerungFuer(1, dienst).lesen().an).toBe(true);
    expect(liveSteuerungFuer(2, dienst).lesen().an).toBe(false);
    expect(liveSteuerungFuer(1, dienst).lesen().an).toBe(false);
    const neu = liveSteuerungFuer(1, dienst);
    await neu.laden('x');
    neu.schalteAn(true);
    liveSteuerungVergessen();
    expect(liveSteuerungFuer(1, dienst).lesen()).toMatchObject({ an: false, termin: null });
  });
});
