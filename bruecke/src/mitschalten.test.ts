/**
 * Tests des Mitschaltens (A17-2c-2) gegen nachgebaute Gegenstellen: ChurchTools (Ablauf, Live-Stand über die alte
 * Schnittstelle – ein Wechsel der Stelle setzt `switchdate`) und den Speicher der Erweiterung mit der Kategorie
 * „Live-Verlauf“. Entschieden wird über die echten Regeln (`mitschaltZiel`, `wechselSchreiben`, `verlaufSchreiben`), die
 * erwarteten Wechsel entstehen über `wechselAus` und `verlaufText` – nie als Literal.
 */
import type { AltAnfragePort } from '@shared/ct/altSchnittstelle';
import { liveListe } from '@shared/ct/liveAgenda';
import { zusammenfuehren, type Wechsel } from '@shared/ct/liveVerlauf';
import type { Wert } from '@shared/ct/modulDaten';
import type { CtAgenda, CtAgendaItem, CtEvent } from '@shared/ct/typen';
import type { VersionPort } from '@shared/ct/versionierterWert';
import {
  VERLAUF_KATEGORIE,
  verlaufText,
  wechselAusWert,
} from '@shared/dienstplan/liveVerlaufSpeicher';
import type { Merkliste } from '@shared/propresenter/ablage';
import { describe, expect, it } from 'vitest';
import { CtFehler } from '@shared/ct/ctVerbindung';
import { mitschalten } from './mitschalten';
import type { MitschaltBasis } from './runde';

const TERMIN = 397;
const AGENDA = 10_397;
const MODUL = 7;
const KAT = 60;
const WERTE_PFAD = `/custommodules/${MODUL}/customdatacategories/${KAT}/customdatavalues`;
const ZONE = 'Europe/Berlin';
/** 13.12.2026, 10:00 in Donrath. */
const T0 = Date.parse('2026-12-13T09:00:00Z');

const items: CtAgendaItem[] = [
  { id: 11, title: 'Begrüßung', type: 'normal', duration: 300 },
  { id: 12, title: 'Lobpreis', type: 'header', duration: 0 },
  { id: 13, title: 'Gebet', type: 'normal', duration: 300 },
  { id: 14, title: 'Predigt', type: 'normal', duration: 1800 },
];
const termin: CtEvent = {
  id: TERMIN,
  name: 'Gottesdienst',
  startDate: '2026-12-13T09:00:00Z',
  endDate: '2026-12-13T10:30:00Z',
};
const merk: Merkliste = {
  terminId: TERMIN,
  kennung: 'a1b2c3d4-0000-4000-8000-000000000001',
  playlist: 'PL-1',
  eintraege: [
    { uuid: 'U-11', key: 'p:11', gesendet: 'presentation' },
    { uuid: 'U-12', key: 'p:12', gesendet: 'header' },
    { uuid: 'U-13', key: 'p:13', gesendet: 'presentation' },
    { uuid: 'U-14', key: 'p:14', gesendet: 'placeholder' },
    { uuid: 'U-EIGEN', key: null, gesendet: null },
  ],
};

// ── ChurchTools ────────────────────────────────────────────────────────────────────────────────────────────────────────

class Ct {
  jetzt = T0;
  pos: number | null = null;
  addseconds = 0;
  switchdate: number | null = null;
  /** Was geschrieben wurde: Stelle + Zusatzzeit. */
  geschrieben: { stelle: number; zusatz: number }[] = [];
  ablaufGelesen = 0;
  /** Nur das LESEN des Live-Stands scheitert – geschrieben würde trotzdem (so sieht man, ob die Brücke es versucht). */
  lesenFehler = false;

  daten = <T>(pfad: string): Promise<T> => {
    if (pfad === `/events/${TERMIN}/agenda`) {
      this.ablaufGelesen++;
      return Promise.resolve({ id: AGENDA, items: structuredClone(items) } satisfies CtAgenda as T);
    }
    return Promise.reject(new CtFehler(404, pfad));
  };

  alt: AltAnfragePort = {
    anfrage: (func, felder) => {
      if (func === 'saveAgendaLivePosition') {
        const stelle = Number(felder.pos_id);
        if (stelle !== this.pos) this.switchdate = this.jetzt;
        this.pos = stelle;
        this.addseconds = Number(felder.addseconds);
        this.geschrieben.push({ stelle, zusatz: this.addseconds });
        return Promise.resolve(null);
      }
      if (this.lesenFehler) return Promise.reject(new CtFehler(503, 'weg'));
      return Promise.resolve({
        pos_id: this.pos,
        addseconds: this.addseconds,
        currentTime: this.jetzt,
        switchdate: this.switchdate === null ? null : new Date(this.switchdate).toISOString(),
      });
    },
    status: (e) => (e instanceof CtFehler ? e.status : null),
  };

  ctJetzt = () => this.jetzt;
}

// ── Speicher der Erweiterung (Kategorie „Live-Verlauf“) ────────────────────────────────────────────────────────────────

class Speicher {
  werte: Wert[] = [];
  kategorie = true;
  kategorieAngelegt = 0;
  /** So oft scheitert das Schreiben eines Werts noch vorübergehend. */
  schreibFehler = 0;
  lesenFehler = false;
  /** Wie oft gelesen wurde. */
  gelesen = 0;
  private naechste = 1;

  port: VersionPort = {
    kuerzel: () => 'dienstplaner',
    daten: <T>(pfad: string): Promise<T> => {
      this.gelesen++;
      if (pfad === '/custommodules')
        return Promise.resolve([{ id: MODUL, shorty: 'dienstplaner' }] as T);
      if (pfad === `/custommodules/${MODUL}/customdatacategories`) {
        if (this.lesenFehler) return Promise.reject(new CtFehler(503, 'weg'));
        return Promise.resolve(
          (this.kategorie ? [{ id: KAT, shorty: VERLAUF_KATEGORIE.kuerzel }] : []) as T,
        );
      }
      if (pfad === WERTE_PFAD) return Promise.resolve(structuredClone(this.werte) as T);
      return Promise.reject(new CtFehler(404, pfad));
    },
    schreibe: (pfad, a) => {
      if (pfad === `/custommodules/${MODUL}/customdatacategories`) {
        this.kategorieAngelegt++;
        this.kategorie = true;
        return Promise.resolve();
      }
      if (this.schreibFehler > 0) {
        this.schreibFehler--;
        return Promise.reject(new CtFehler(503, 'weg'));
      }
      const value = (a.json as { value: string }).value;
      if (a.method === 'POST' && pfad === WERTE_PFAD) {
        this.werte.push({ id: this.naechste++, dataCategoryId: KAT, value });
        return Promise.resolve();
      }
      const w = this.werte.find((x) => x.id === Number(pfad.split('/').pop()));
      if (!w) return Promise.reject(new CtFehler(404, pfad));
      w.value = value;
      return Promise.resolve();
    },
    fehler: (s, m) => new CtFehler(s, m),
    istKeinRecht: (e) => e instanceof CtFehler && e.status === 403,
    istNichtGefunden: (e) => e instanceof CtFehler && e.status === 404,
    istAbgemeldet: (e) => e instanceof CtFehler && e.status === 401,
    jetzt: () => new Date(T0).toISOString(),
  };

  /** Der Verlauf des Termins, wie er in der Ablage steht. */
  verlauf(): Wechsel[] {
    return this.werte.reduce<Wechsel[]>(
      (acc, w) => zusammenfuehren(acc, wechselAusWert(w, TERMIN) ?? []),
      [],
    );
  }

  /** Einen Verlauf hineinlegen – über den Erzeuger, wie die Live-Ansicht ihn ablegt. */
  legen(wechsel: Wechsel[]): void {
    this.werte.push({
      id: this.naechste++,
      dataCategoryId: KAT,
      value: verlaufText(TERMIN, wechsel) as string,
    });
  }
}

// ── Aufbau ─────────────────────────────────────────────────────────────────────────────────────────────────────────────

function aufbau(o: { eingeschaltet?: boolean | (() => boolean) } = {}) {
  const ct = new Ct();
  const sp = new Speicher();
  const basis: MitschaltBasis = { termin, merk, sperreBis: 0 };
  const log: string[] = [];
  const schalter = o.eingeschaltet;
  const eingeschaltet = typeof schalter === 'function' ? schalter : () => schalter ?? true;
  const m = mitschalten({
    ct,
    alt: ct.alt,
    speicher: sp.port,
    wer: 'Die Erweiterung „dienstplaner“',
    eingeschaltet,
    lage: () => basis,
    zeitzone: () => ZONE,
    log: (t) => log.push(t),
  });
  /** ProPresenter meldet „live“ – wie im Strom (`playlist/active`). */
  const live = async (item: string | null, playlist = 'PL-1') => {
    m.melde({
      url: 'playlist/active',
      data: {
        presentation: item && { playlist: { uuid: playlist }, item: { uuid: item, name: item } },
      },
    });
    await m.fertig();
  };
  return { ct, sp, basis, log, m, live };
}

const liste = liveListe(items, TERMIN);
/** Stelle eines Punkts in der Live-Ansicht (die Überschrift zählt nicht). */
const stelleVon = (id: number) => liste.findIndex((p) => p.id === id) + 1;

// ── Tests ──────────────────────────────────────────────────────────────────────────────────────────────────────────────

describe('Mitschalten – ProPresenter schaltet die Live-Ansicht mit', () => {
  it('Startwert nach dem Verbinden schaltet nie, der nächste Wechsel schon', async () => {
    const { ct, live } = aufbau();
    await live('U-11');
    expect(ct.geschrieben).toEqual([]);
    expect(ct.ablaufGelesen).toBe(0);
    await live('U-13');
    expect(ct.geschrieben).toEqual([{ stelle: stelleVon(13), zusatz: 0 }]);
  });

  it('nach dem Neuverbinden ist die erste Meldung wieder der Startwert', async () => {
    const { ct, m, live } = aufbau();
    await live('U-11');
    m.verbunden();
    await live('U-13');
    expect(ct.geschrieben).toEqual([]);
  });

  it('schreibt den Wechsel in den Live-Verlauf – nachgelesen, wie ein Klick', async () => {
    const { ct, sp, live } = aufbau();
    await live(null);
    await live('U-11');
    expect(ct.pos).toBe(stelleVon(11));
    expect(sp.verlauf().map((w) => [w.stelle, w.punktId, w.zeit])).toEqual([
      [stelleVon(11), 11, T0],
    ]);
  });

  it('Schalter aus: nichts wird gelesen oder geschrieben', async () => {
    const { ct, sp, live } = aufbau({ eingeschaltet: false });
    await live(null);
    await live('U-11');
    expect(ct.ablaufGelesen).toBe(0);
    expect(ct.geschrieben).toEqual([]);
    expect(sp.werte).toEqual([]);
  });

  it('der Schalter wird je Meldung neu gefragt – Planer schaltet aus und wieder an (A17-3)', async () => {
    let an = true;
    const { ct, live } = aufbau({ eingeschaltet: () => an });
    await live(null);
    an = false;
    await live('U-11');
    expect(ct.geschrieben).toEqual([]);
    an = true;
    await live('U-13');
    expect(ct.geschrieben).toEqual([{ stelle: stelleVon(13), zusatz: 0 }]);
  });

  it('Sperre nach dem eigenen Schreiben: kein Mitschalten – aber die Meldung zählt als vorige', async () => {
    const { ct, basis, live } = aufbau();
    await live('U-11');
    basis.sperreBis = T0 + 3_000;
    await live('U-13');
    expect(ct.geschrieben).toEqual([]);
    ct.jetzt = T0 + 5_000;
    // Dieselbe Meldung nach der Sperre ist „unverändert“ – sonst schaltete die Rückkopplung verspätet doch noch.
    await live('U-13');
    expect(ct.geschrieben).toEqual([]);
    await live('U-14');
    expect(ct.geschrieben).toEqual([{ stelle: stelleVon(14), zusatz: 0 }]);
  });

  it('fremde Playlist, eigener Eintrag, Überschrift: kein Schalten, keine Anfrage', async () => {
    const { ct, live } = aufbau();
    await live(null);
    await live('X-1', 'ANDERE');
    await live('U-EIGEN');
    expect(ct.ablaufGelesen).toBe(0);
    // Eine Überschrift des Ablaufs hat einen Schlüssel – erst der Ablauf zeigt, dass sie keine Stelle hat.
    await live('U-12');
    expect(ct.geschrieben).toEqual([]);
  });

  it('Playlist eines anderen Termins: kein Schalten', async () => {
    const { ct, basis, live } = aufbau();
    basis.merk = { ...merk, terminId: 999 };
    await live(null);
    await live('U-11');
    expect(ct.geschrieben).toEqual([]);
  });

  it('vor dem Termintag startet die Brücke Live nicht', async () => {
    const { ct, live } = aufbau();
    ct.jetzt = Date.parse('2026-12-12T22:30:00Z'); // 12.12., 23:30 in Donrath
    await live(null);
    await live('U-11');
    expect(ct.ablaufGelesen).toBe(1);
    expect(ct.geschrieben).toEqual([]);
  });

  it('steht ChurchTools schon dort, wird nicht geschrieben', async () => {
    const { ct, live } = aufbau();
    ct.pos = stelleVon(13);
    ct.switchdate = T0;
    await live(null);
    await live('U-13');
    expect(ct.geschrieben).toEqual([]);
  });

  it('Live-Stand nicht lesbar: nichts geschrieben, Meldung im Protokoll', async () => {
    const { ct, log, live } = aufbau();
    ct.lesenFehler = true;
    await live(null);
    await live('U-11');
    expect(ct.geschrieben).toEqual([]);
    expect(log.some((t) => t.includes('Live-Stand nicht lesbar'))).toBe(true);
  });

  it('Fehlklick (< 30 s zurück): Ausgleich in ChurchTools UND am Wechsel im Verlauf', async () => {
    const { ct, sp, live } = aufbau();
    await live(null);
    await live('U-11');
    ct.jetzt = T0 + 120_000;
    await live('U-13');
    ct.jetzt = T0 + 130_000;
    await live('U-11');
    // P11 lief 120 s, dann 10 s P13 → zurück: P11 läuft weiter, ausgeglichen auf 0 − 130 s.
    expect(ct.geschrieben.at(-1)).toEqual({ stelle: stelleVon(11), zusatz: -130 });
    const zurueck = sp.verlauf().find((w) => w.zeit === T0 + 130_000);
    expect(zurueck).toMatchObject({ stelle: stelleVon(11), ausgleich: -130 });
  });

  it('nach einem Fehlklick zählt die wirksame Zusatzzeit, nicht der Ausgleich in ChurchTools', async () => {
    const { ct, sp, live } = aufbau();
    await live(null);
    await live('U-11');
    ct.jetzt = T0 + 120_000;
    await live('U-13');
    ct.jetzt = T0 + 130_000;
    await live('U-11');
    ct.jetzt = T0 + 400_000;
    await live('U-14');
    const weiter = sp.verlauf().find((w) => w.zeit === T0 + 400_000);
    // In ChurchTools steht −130; der Punkt selbst hatte keine Zusatzzeit.
    expect(weiter).toMatchObject({ stelle: stelleVon(14), zusatzDavor: 0 });
  });

  it('liest den Verlauf frisch – was ein anderes Gerät geschrieben hat, zählt für den Fehlklick', async () => {
    const { ct, sp, live } = aufbau();
    // Ein Klick in der Live-Ansicht: P11 seit T0, P13 seit T0 + 120 s – die Brücke war nicht dabei.
    ct.pos = stelleVon(13);
    ct.switchdate = T0 + 120_000;
    sp.legen([
      { stelle: stelleVon(11), punktId: 11, titel: 'Begrüßung', zeit: T0 },
      { stelle: stelleVon(13), punktId: 13, titel: 'Gebet', zeit: T0 + 120_000, zusatzDavor: 0 },
    ]);
    ct.jetzt = T0 + 125_000;
    await live(null);
    await live('U-11');
    expect(ct.geschrieben.at(-1)).toEqual({ stelle: stelleVon(11), zusatz: -125 });
  });

  it('legt die Kategorie „Live-Verlauf“ nie an – geschaltet wird trotzdem', async () => {
    const { ct, sp, log, live } = aufbau();
    sp.kategorie = false;
    await live(null);
    await live('U-11');
    expect(ct.pos).toBe(stelleVon(11));
    expect(sp.kategorieAngelegt).toBe(0);
    expect(sp.werte).toEqual([]);
    expect(log.some((t) => t.includes('Live-Verlauf nicht gespeichert'))).toBe(true);
  });

  it('scheitert das Festhalten, bleibt der Wechsel in der Hand und kommt mit dem Nachtragen in den Verlauf', async () => {
    const { ct, sp, m, live } = aufbau();
    sp.schreibFehler = 1;
    await live(null);
    await live('U-11');
    expect(ct.pos).toBe(stelleVon(11));
    expect(sp.verlauf()).toEqual([]);
    await m.nachtragen();
    expect(sp.verlauf().map((w) => w.zeit)).toEqual([T0]);
    // Danach ist nichts mehr offen: ein weiteres Nachtragen fragt ChurchTools gar nicht erst.
    const vorher = sp.gelesen;
    await m.nachtragen();
    expect(sp.gelesen).toBe(vorher);
  });

  it('bleibt das Festhalten gestört, steht es einmal da – und dann die Entwarnung', async () => {
    const { sp, log, m, live } = aufbau();
    sp.schreibFehler = 2;
    await live(null);
    await live('U-11');
    await m.nachtragen();
    expect(log.filter((t) => t.includes('Live-Verlauf nicht gespeichert'))).toHaveLength(1);
    await m.nachtragen();
    expect(log.filter((t) => t === 'Live-Verlauf wieder gespeichert')).toHaveLength(1);
  });

  it('ein offener Wechsel geht beim nächsten Mitschalten mit', async () => {
    const { ct, sp, live } = aufbau();
    sp.schreibFehler = 1;
    await live(null);
    await live('U-11');
    ct.jetzt = T0 + 300_000;
    await live('U-13');
    expect(sp.verlauf().map((w) => w.zeit)).toEqual([T0, T0 + 300_000]);
  });

  it('von einem anderen Gerät überschrieben: der eigene Wechsel kommt beim nächsten Mitschalten wieder hinein', async () => {
    const { ct, sp, live } = aufbau();
    await live(null);
    await live('U-11');
    // Ein anderes Gerät schreibt seinen Stand über unseren Wert (ChurchTools prüft keine Version).
    sp.werte = [];
    sp.legen([{ stelle: 9, punktId: null, titel: '', zeit: T0 + 1 }]);
    ct.jetzt = T0 + 300_000;
    await live('U-13');
    expect(sp.verlauf().map((w) => w.zeit)).toEqual([T0, T0 + 1, T0 + 300_000]);
  });

  it('ohne Termin der Runde: nichts', async () => {
    const { ct, basis, live } = aufbau();
    basis.termin = null;
    await live(null);
    await live('U-11');
    expect(ct.geschrieben).toEqual([]);
  });

  it('Meldungen anderer Themen verbrauchen den Startwert nicht', async () => {
    const { ct, m, live } = aufbau();
    m.melde({ url: 'presentation/slide_index', data: {} });
    await live('U-11');
    expect(ct.geschrieben).toEqual([]);
    m.melde({ url: 'presentation/slide_index', data: {} });
    await live('U-13');
    expect(ct.geschrieben).toEqual([{ stelle: stelleVon(13), zusatz: 0 }]);
  });
});
