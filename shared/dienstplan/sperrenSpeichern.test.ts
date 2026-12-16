import { describe, expect, it } from 'vitest';
import type { Wert } from '../ct/modulDaten';
import { Fehler } from './einteilen.testutil';
import type { PlatzOrt } from './einteilen';
import { KAT, MODUL, speicher } from './entwuerfe.testutil';
import {
  entwurfEntfernen,
  entwurfSpeichern,
  entwurfUmziehen,
  inhaltAusWerten,
  type Entwurf,
} from './entwuerfe';
import { listeWert } from './personenliste.testutil';
import { reiheSetzen } from './personenliste';
import { personenlisteSpeichern } from './personenlisteSpeichern';
import { istGesperrt, type SperrAenderung } from './sperren';
import { sperrenAendern } from './sperrenSpeichern';
import { sperrenWert, sperrenWertAndereFassung } from './sperren.testutil';

const HEUTE = '2026-12-16';
const ort = (eventId: number, serviceId: number, index: number | null): PlatzOrt => ({
  eventId,
  serviceId,
  index,
});
const sperre = (...o: PlatzOrt[]): SperrAenderung => ({
  sperren: o,
  oeffnen: [],
  tage: new Map([
    [20, '2026-12-20'],
    [21, '2026-12-27'],
  ]),
});
const oeffne = (...o: PlatzOrt[]): SperrAenderung => ({ ...sperre(), oeffnen: o });
const sp = (id: number, x: Parameters<typeof sperrenWert>[0] = {}) => sperrenWert(x, id);
/** Was ein Leser nach dem Schreiben aus dem Speicher holt – die Wahrheit, gegen die jeder Test prüft. */
const gelesen = (werte: Wert[]) => inhaltAusWerten(werte).sperren;

const entwurf = (x: Partial<Entwurf> = {}): Entwurf => ({
  ort: { eventId: 20, serviceId: 7, index: 1 },
  ziel: { art: 'person', personId: 46, name: 'Anna Test' },
  modus: 'anfrage',
  gesehen: { art: 'frei' },
  von: { personId: 1, name: 'Alwin' },
  zeit: '2026-10-14T19:00:00.000Z',
  version: 1,
  ...x,
});
const entwurfWert = (id: number, e: Entwurf = entwurf()): Wert => ({
  id,
  dataCategoryId: KAT,
  value: JSON.stringify({ art: 'dienstplaner-entwurf', fassung: 1, ...e }),
});

describe('Schublade mit Entwurf, Personenliste und Sperren nebeneinander', () => {
  it('jede Art wird für sich gelesen', () => {
    const i = inhaltAusWerten([
      entwurfWert(5),
      listeWert({ reihe: [3] }, 900),
      sp(700, { termine: { '20': ['2026-12-20', { '7': [1] }] } }),
    ]);
    expect([...i.je.keys()]).toEqual(['20|7|1']);
    expect(i.personenliste?.reihe).toEqual([3]);
    expect(i.sperrenWert?.id).toBe(700);
    expect(i.sperren).toMatchObject({ termine: { '20': ['2026-12-20', { '7': [1] }] } });
    expect(i.sperrenDoppelt).toEqual([]);
  });

  it('ohne Sperren-Wert: null', () => {
    const i = inhaltAusWerten([entwurfWert(5)]);
    expect(i.sperren).toBeNull();
    expect(i.sperrenWert).toBeNull();
  });

  it('zwei lesbare Werte: es gewinnt dieselbe Regel wie bei den Entwürfen; der andere ist „doppelt“', () => {
    const i = inhaltAusWerten([sp(700, { version: 1 }), sp(701, { version: 2 })]);
    expect(i.sperrenWert?.id).toBe(701);
    expect(i.sperrenDoppelt.map((w) => w.id)).toEqual([700]);
  });

  it('ein unlesbarer Wert macht das Ganze unlesbar – die Entwürfe und die Liste bleiben heil', () => {
    const i = inhaltAusWerten([
      entwurfWert(5),
      listeWert({ reihe: [3] }, 900),
      sp(700),
      sperrenWertAndereFassung(701),
    ]);
    expect(i.sperren).toBe('unlesbar');
    expect(i.je.size).toBe(1);
    expect(i.personenliste?.reihe).toEqual([3]);
  });

  it('Entwurf speichern/entfernen/umziehen und die Personenliste fassen den Sperren-Wert nie an', async () => {
    const start = [
      entwurfWert(5),
      listeWert({ version: 1 }, 900),
      sp(700, { termine: { '20': ['2026-12-20', { '7': [1] }] } }),
      sp(701, { version: 0 }),
    ];
    const { s, port } = speicher(start);
    const vorher = s.werte.filter((w) => w.id === 700 || w.id === 701);
    await entwurfSpeichern(port, MODUL, KAT, { ...entwurf(), ort: ort(20, 7, 2) }, null);
    await entwurfUmziehen(port, MODUL, KAT, ort(20, 7, 2), ort(20, 7, 3), 1);
    await entwurfEntfernen(port, MODUL, KAT, ort(20, 7, 3), 2);
    await entwurfEntfernen(port, MODUL, KAT, ort(20, 7, 1), 1);
    await personenlisteSpeichern(port, MODUL, KAT, (alt) => reiheSetzen(alt, [4]), 1);
    expect(s.werte.filter((w) => w.id === 700 || w.id === 701)).toEqual(vorher);
  });
});

describe('Sperren speichern', () => {
  it('neu: es gibt noch keine → anlegen (POST), Version 1, nachgelesen – der Leser liest genau das', async () => {
    const { s, port } = speicher();
    const r = await sperrenAendern(port, MODUL, KAT, sperre(ort(20, 7, 2)), HEUTE);
    expect(r).toMatchObject({ ok: true, sperren: { version: 1 } });
    expect(s.schreibvorgaenge.map((a) => a.method)).toEqual(['POST']);
    expect(gelesen(s.werte)).toEqual(r.ok ? r.sperren : null);
    expect(istGesperrt(gelesen(s.werte) as never, ort(20, 7, 2))).toBe(true);
    expect(r.ok && r.bewirkt.sperren).toEqual([ort(20, 7, 2)]);
  });

  it('ändern: derselbe Wert (PUT), Version zählt hoch, Zeit ist neu; andere Sperren bleiben', async () => {
    const { s, port } = speicher([
      sp(700, { version: 1, termine: { '21': ['2026-12-27', { '8': [1] }] } }),
    ]);
    const r = await sperrenAendern(port, MODUL, KAT, sperre(ort(20, 7, 1)), HEUTE);
    expect(r).toMatchObject({ ok: true, sperren: { version: 2 } });
    expect(s.schreibvorgaenge.map((a) => a.method)).toEqual(['PUT']);
    expect(s.werte.map((w) => w.id)).toEqual([700]);
    expect(Object.keys((gelesen(s.werte) as { termine: object }).termine)).toEqual(['20', '21']);
  });

  it('eine fremde, gleichzeitig gespeicherte Änderung an anderen Plätzen geht nicht verloren (Delta auf den frischen Stand)', async () => {
    const { s, port } = speicher([sp(700, { version: 1 })]);
    // Der Planer hat noch den Stand ohne Sperren im Kopf; inzwischen hat ein anderer Termin 21 gesperrt.
    s.werte = [sp(700, { version: 2, termine: { '21': ['2026-12-27', { '8': [1] }] } })];
    const r = await sperrenAendern(port, MODUL, KAT, sperre(ort(20, 7, 1)), HEUTE);
    expect(r.ok).toBe(true);
    const g = gelesen(s.werte);
    expect(g).toMatchObject({ version: 3 });
    expect(istGesperrt(g as never, ort(21, 8, 1))).toBe(true);
    expect(istGesperrt(g as never, ort(20, 7, 1))).toBe(true);
  });

  it('bewirkt nichts (schon gesperrt) → Erfolg ohne Schreiben', async () => {
    const { s, port } = speicher([
      sp(700, { version: 4, termine: { '20': ['2026-12-20', { '7': [1] }] } }),
    ]);
    const r = await sperrenAendern(port, MODUL, KAT, sperre(ort(20, 7, 1)), HEUTE);
    expect(r).toMatchObject({
      ok: true,
      sperren: { version: 4 },
      bewirkt: { sperren: [], oeffnen: [] },
    });
    expect(s.schreibvorgaenge).toEqual([]);
    // Öffnen von etwas, das offen ist: ebenso.
    expect(await sperrenAendern(port, MODUL, KAT, oeffne(ort(20, 7, 2)), HEUTE)).toMatchObject({
      ok: true,
    });
    expect(s.schreibvorgaenge).toEqual([]);
    // ... auch ganz ohne Dokument.
    const leer = speicher();
    expect(await sperrenAendern(leer.port, MODUL, KAT, oeffne(ort(20, 7, 2)), HEUTE)).toMatchObject(
      { ok: true, sperren: null },
    );
    expect(leer.s.schreibvorgaenge).toEqual([]);
  });

  it('alles geöffnet: ein leeres Dokument wird geschrieben, nicht gelöscht', async () => {
    const { s, port } = speicher([
      sp(700, { version: 1, termine: { '20': ['2026-12-20', { '7': [1] }] } }),
    ]);
    const r = await sperrenAendern(port, MODUL, KAT, oeffne(ort(20, 7, 1)), HEUTE);
    expect(r).toMatchObject({ ok: true, sperren: { version: 2, termine: {} } });
    expect(s.schreibvorgaenge.map((a) => a.method)).toEqual(['PUT']);
    expect(s.werte).toHaveLength(1);
  });

  it('unlesbar: nichts geschrieben, nichts gelöscht – auch nicht beim Öffnen', async () => {
    const { s, port } = speicher([sperrenWertAndereFassung(701), entwurfWert(5)]);
    for (const a of [sperre(ort(20, 7, 1)), oeffne(ort(20, 7, 1))]) {
      expect(await sperrenAendern(port, MODUL, KAT, a, HEUTE)).toEqual({
        ok: false,
        grund: 'unlesbar',
      });
    }
    expect(s.schreibvorgaenge).toEqual([]);
  });

  it('zwei Werte liegen schon da: der Gewinner wird geändert, der Verlierer mitgelöscht (erst löschen, dann ändern)', async () => {
    const { s, port } = speicher([sp(700, { version: 2 }), sp(701, { version: 1 })]);
    const r = await sperrenAendern(port, MODUL, KAT, sperre(ort(20, 7, 1)), HEUTE);
    expect(r).toMatchObject({ ok: true, sperren: { version: 3 } });
    expect(s.schreibvorgaenge.map((a) => a.method)).toEqual(['DELETE', 'PUT']);
    expect(s.werte.map((w) => w.id)).toEqual([700]);
  });

  it('gleichzeitig angelegt (zwei POST), der andere gewinnt → konflikt mit dem Stand der anderen, nicht „gespeichert“', async () => {
    const { s, port } = speicher();
    s.vorher = (a) => {
      if (a.method !== 'POST') return;
      s.vorher = null;
      s.werte.push(
        sp(500, {
          version: 1,
          zeit: '2026-10-14T21:00:00.000Z',
          termine: { '21': ['2026-12-27', { '8': [1] }] },
        }),
      );
    };
    const r = await sperrenAendern(port, MODUL, KAT, sperre(ort(20, 7, 1)), HEUTE);
    expect(r).toMatchObject({ ok: false, grund: 'konflikt', jetzt: { version: 1 } });
    expect(r.ok === false && r.jetzt && istGesperrt(r.jetzt, ort(21, 8, 1))).toBe(true);
  });

  it('vorübergehend (Netz, 429, 5xx, Zeitüberschreitung), nicht angekommen → „vorübergehend“; nie ein zweiter Schreibversuch', async () => {
    for (const status of [503, 504, 429, null]) {
      const { s, port } = speicher([sp(700, { version: 1 })]);
      s.schreibenWirft = new Fehler(status);
      expect(await sperrenAendern(port, MODUL, KAT, sperre(ort(20, 7, 1)), HEUTE)).toMatchObject({
        ok: false,
        grund: 'voruebergehend',
        jetzt: { version: 1 },
      });
      expect(s.schreibvorgaenge).toHaveLength(1);
    }
  });

  it('vorübergehender Fehler, aber angekommen → Erfolg; nie ein zweiter Schreibversuch', async () => {
    const { s, port } = speicher();
    s.schreibenWirft = new Fehler(503);
    s.trotzdemSchreiben = true;
    expect(await sperrenAendern(port, MODUL, KAT, sperre(ort(20, 7, 1)), HEUTE)).toMatchObject({
      ok: true,
    });
    expect(s.schreibvorgaenge).toHaveLength(1);
  });

  it('abgemeldet / kein Recht beim Schreiben → genau das, nie ein zweiter Versuch', async () => {
    for (const [status, grund] of [
      [401, 'abgemeldet'],
      [403, 'kein-recht'],
    ] as const) {
      const { s, port } = speicher();
      s.schreibenWirft = new Fehler(status);
      expect(await sperrenAendern(port, MODUL, KAT, sperre(ort(20, 7, 1)), HEUTE)).toEqual({
        ok: false,
        grund,
      });
      expect(s.schreibvorgaenge).toHaveLength(1);
    }
  });

  it('beim Ändern inzwischen gelöscht (404) → konflikt; nichts wird wiederholt', async () => {
    const { s, port } = speicher([sp(700, { version: 1 })]);
    s.vorher = () => {
      s.werte = [];
    };
    const r = await sperrenAendern(port, MODUL, KAT, sperre(ort(20, 7, 1)), HEUTE);
    expect(r).toMatchObject({ ok: false, grund: 'konflikt', jetzt: null });
    expect(s.schreibvorgaenge).toHaveLength(1);
  });

  it('ChurchTools sagt OK, nachgelesen steht es nicht da → „nicht angekommen“', async () => {
    const { s, port } = speicher();
    s.verschlucken = true;
    expect(await sperrenAendern(port, MODUL, KAT, sperre(ort(20, 7, 1)), HEUTE)).toMatchObject({
      ok: false,
      grund: 'nicht-angekommen',
    });
    expect(s.schreibvorgaenge).toHaveLength(1);
  });

  it('Lesen scheitert vorher → nichts geschrieben; abgemeldet / kein Recht / vorübergehend getrennt', async () => {
    for (const [status, grund] of [
      [401, 'abgemeldet'],
      [403, 'kein-recht'],
      [502, 'voruebergehend'],
    ] as const) {
      const { s, port } = speicher();
      s.lesenWirft = new Fehler(status);
      expect(await sperrenAendern(port, MODUL, KAT, sperre(ort(20, 7, 1)), HEUTE)).toEqual({
        ok: false,
        grund,
      });
      expect(s.schreibvorgaenge).toEqual([]);
    }
  });

  it('Nachlesen: liegt danach ein Wert da, den wir nicht lesen → „unlesbar“, nicht „gespeichert“ und nicht „Konflikt“', async () => {
    const { s, port } = speicher();
    s.vorher = (a) => {
      if (a.method !== 'POST') return;
      s.vorher = null;
      // Ein anderer Schreiber (neuere Fassung) legt gleichzeitig seinen Wert an.
      s.werte.push(sperrenWertAndereFassung(500));
    };
    expect(await sperrenAendern(port, MODUL, KAT, sperre(ort(20, 7, 1)), HEUTE)).toEqual({
      ok: false,
      grund: 'unlesbar',
    });
  });

  it('Nachlesen: derselbe Stand (Version und Zeit), aber anderer Inhalt ist ein fremder Schreiber → Konflikt', async () => {
    const { s, port } = speicher();
    s.vorher = (a) => {
      if (a.method !== 'POST') return;
      s.vorher = null;
      // Gleiche Version und Zeit wie unser Wert – nur andere Plätze. Die höhere ID gewinnt bei sonst gleichem Stand.
      s.werte.push(
        sp(500, {
          version: 1,
          zeit: '2026-10-14T20:00:00.000Z',
          termine: { '21': ['2026-12-27', { '8': [1] }] },
        }),
      );
    };
    const r = await sperrenAendern(port, MODUL, KAT, sperre(ort(20, 7, 1)), HEUTE);
    expect(r).toMatchObject({ ok: false, grund: 'konflikt' });
    expect(r.ok === false && r.jetzt && istGesperrt(r.jetzt, ort(21, 8, 1))).toBe(true);
  });

  it('Nachlesen scheitert nach dem Schreiben → der Grund des Lesefehlers', async () => {
    const { s, port } = speicher();
    s.vorher = () => {
      s.vorher = null;
      s.lesenWirft = new Fehler(502);
    };
    expect(await sperrenAendern(port, MODUL, KAT, sperre(ort(20, 7, 1)), HEUTE)).toEqual({
      ok: false,
      grund: 'voruebergehend',
    });
  });

  it('zu groß für einen Wert → „zu groß“, nichts geschrieben', async () => {
    const { s, port } = speicher();
    const viele = Array.from({ length: 1200 }, (_, i) => ort(1000 + i, 7, 1));
    const tage = new Map(viele.map((o) => [o.eventId, '2026-12-20'] as const));
    const r = await sperrenAendern(port, MODUL, KAT, { sperren: viele, oeffnen: [], tage }, HEUTE);
    expect(r).toEqual({ ok: false, grund: 'zu-gross' });
    expect(s.schreibvorgaenge).toEqual([]);
  });

  it('der Tag der Sperren kommt zum Aufräumen mit: alte Termine fallen beim nächsten Schreiben raus', async () => {
    const { s, port } = speicher([sp(700, { termine: { '1': ['2026-09-01', { '7': [1] }] } })]);
    await sperrenAendern(port, MODUL, KAT, sperre(ort(20, 7, 1)), HEUTE);
    expect(Object.keys((gelesen(s.werte) as { termine: object }).termine)).toEqual(['20']);
  });
});
