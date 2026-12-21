import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { EventEmitter } from 'node:events';
import { LAEUFT_DATEI, laufAnlegen, laufLesen, type Lauf } from './laeuft';
import { absturzHaken, programmRoute, programmStarten, type ProgrammSeite } from './programm';

let ordner: string;
beforeEach(() => {
  ordner = mkdtempSync(join(tmpdir(), 'bruecke-programm-'));
});
afterEach(() => rmSync(ordner, { recursive: true, force: true }));

const EIGEN = { pid: 100, id: 'eigeneeigene', version: '1.0.0', seit: '2026-12-21T13:00:00Z' };
const anderer = (o: Partial<Lauf> = {}): Lauf => ({
  pid: 200,
  port: 47817,
  id: 'andereandere',
  version: '0.9.0',
  seit: '2026-12-20T13:00:00Z',
  ...o,
});

function aufbau(
  o: {
    lebt?: (pid: number) => boolean;
    fragen?: (port: number) => Promise<string | null>;
    beimOeffnen?: () => void;
  } = {},
) {
  const ablauf: string[] = [];
  const log: string[] = [];
  const seite: ProgrammSeite & { geschlossen: boolean } = {
    geschlossen: false,
    port: () => 50001,
    adresse: () => 'http://127.0.0.1:50001',
    schliessen: async () => {
      seite.geschlossen = true;
      ablauf.push('seite zu');
    },
  };
  const start = () =>
    programmStarten({
      ordner,
      lauf: EIGEN,
      log: (t) => log.push(t),
      seiteOeffnen: async () => {
        ablauf.push('seite auf');
        o.beimOeffnen?.();
        return seite;
      },
      betriebStarten: () => {
        // Der Betrieb sieht den Ordner schon als seinen.
        ablauf.push(`betrieb (laeuft.json: ${laufLesen(ordner)?.id ?? '–'})`);
      },
      lebt: o.lebt ?? (() => true),
      fragen: o.fragen ?? (async () => null),
    });
  return { start, ablauf, log, seite };
}

describe('programmStarten – nur eine Brücke je Ordner (A17-6b)', () => {
  it('leerer Ordner: Seite auf, Ordner gehalten, erst dann Betrieb', async () => {
    const a = aufbau();
    const r = await a.start();
    expect(r.art).toBe('gestartet');
    expect(a.ablauf).toEqual(['seite auf', 'betrieb (laeuft.json: eigeneeigene)']);
    expect(laufLesen(ordner)).toEqual({ ...EIGEN, port: 50001 });
  });

  it('läuft schon eine (lebt, antwortet mit ihrer Kennung): Ende VOR der Seite, kein Betrieb, Eintrag bleibt', async () => {
    laufAnlegen(ordner, anderer());
    const a = aufbau({ fragen: async (port) => (port === 47817 ? 'andereandere' : null) });
    const r = await a.start();
    expect(r).toMatchObject({ art: 'laeuft-schon', anderer: { pid: 200 } });
    expect(a.ablauf).toEqual([]);
    expect(laufLesen(ordner)?.id).toBe('andereandere');
    expect(a.log.join('\n')).toContain('läuft in diesem Ordner schon');
  });

  it('Prozess lebt, aber unter dem Port antwortet eine andere Kennung (fremde Brücke, Nummer neu vergeben): übernehmen', async () => {
    laufAnlegen(ordner, anderer());
    const a = aufbau({ fragen: async () => 'ganzwasanderes' });
    expect((await a.start()).art).toBe('gestartet');
    expect(laufLesen(ordner)?.id).toBe('eigeneeigene');
    expect(a.log.join('\n')).toContain('übernimmt den Ordner');
  });

  it('Prozess tot: übernehmen, ohne erst zu fragen', async () => {
    laufAnlegen(ordner, anderer());
    const fragen = vi.fn(async () => 'andereandere');
    const a = aufbau({ lebt: () => false, fragen });
    expect((await a.start()).art).toBe('gestartet');
    expect(fragen).not.toHaveBeenCalled();
    expect(laufLesen(ordner)?.id).toBe('eigeneeigene');
  });

  it('ein Eintrag mit der eigenen Prozessnummer (vom letzten Start vor einem Neustart des Rechners) gilt nicht', async () => {
    laufAnlegen(ordner, anderer({ pid: EIGEN.pid }));
    const a = aufbau({ fragen: async () => 'andereandere' });
    expect((await a.start()).art).toBe('gestartet');
    expect(laufLesen(ordner)?.id).toBe('eigeneeigene');
  });

  it('ein unlesbarer Eintrag wird übernommen', async () => {
    writeFileSync(join(ordner, LAEUFT_DATEI), '{ kaputt');
    const a = aufbau();
    expect((await a.start()).art).toBe('gestartet');
    expect(laufLesen(ordner)?.id).toBe('eigeneeigene');
  });

  it('zwei gleichzeitig: kommt der andere zwischen Prüfen und Anlegen, gewinnt er – Seite wieder zu, kein Betrieb', async () => {
    const a = aufbau({
      beimOeffnen: () => laufAnlegen(ordner, anderer()),
      fragen: async () => 'andereandere',
    });
    const r = await a.start();
    expect(r.art).toBe('laeuft-schon');
    expect(a.ablauf).toEqual(['seite auf', 'seite zu']);
    expect(laufLesen(ordner)?.id).toBe('andereandere');
  });

  it('lässt sich der Ordner auch beim zweiten Versuch nicht nehmen: Fehler, Seite zu, kein Betrieb', async () => {
    // Jemand legt nach jedem Verwerfen sofort wieder einen Eintrag an – Anlegen gelingt nie.
    const a = aufbau({ lebt: () => false });
    const original = await import('./laeuft');
    const spion = vi.spyOn(original, 'laufAnlegen').mockReturnValue(false);
    await expect(a.start()).rejects.toThrow('laeuft.json lässt sich nicht übernehmen');
    spion.mockRestore();
    expect(a.ablauf).toEqual(['seite auf', 'seite zu']);
  });
});

describe('programmRoute', () => {
  it('nennt Lauf-Kennung und Version', async () => {
    const r = programmRoute(() => ({ id: 'abcabcabcabc', version: '1.0.0' }));
    expect(r).toMatchObject({ methode: 'GET', pfad: '/programm' });
    expect(await r.tu(undefined)).toEqual({ json: { id: 'abcabcabcabc', version: '1.0.0' } });
  });
});

describe('absturzHaken', () => {
  it('ein unerwarteter Fehler kommt mit Stack über log (geschwärzt) – dann Ende mit 1', () => {
    const ziel = new EventEmitter();
    const log: string[] = [];
    const ende: number[] = [];
    absturzHaken(
      ziel,
      (t) => log.push(t),
      (c) => ende.push(c),
    );
    ziel.emit('uncaughtException', new Error('kaputt'));
    ziel.emit('unhandledRejection', 'nur Text');
    expect(log[0]).toMatch(/^Absturz: Error: kaputt\n\s+at /);
    expect(log[1]).toBe('Absturz: nur Text');
    expect(ende).toEqual([1, 1]);
  });
});
