import { describe, expect, it } from 'vitest';
import type { VersionPort } from '@shared/ct/versionierterWert';
import { Fehler } from '@shared/dienstplan/einteilen.testutil';
import { KAT, MODUL, speicher } from '@shared/dienstplan/entwuerfe.testutil';
import { EINSTELLUNGEN_KATEGORIE } from '@shared/dienstplan/liveEinstellungen';
import { ppEinstellungSpeichern } from '@shared/propresenter/einstellung';
import { planerSchalter } from './planerSchalter';

const ALEX = { personId: 1, name: 'Alex' };

/** Der Speicher der Erweiterung samt Modul und Kategorie „Einstellungen“, wie die Brücke ihn sieht. */
function aufbau() {
  const { s, port } = speicher();
  let modulGelesen = 0;
  const p: VersionPort = {
    ...port,
    daten: <T>(pfad: string) => {
      if (pfad === '/custommodules') {
        modulGelesen++;
        return Promise.resolve([{ id: MODUL, shorty: 'dienstplaner' }] as T);
      }
      if (pfad === `/custommodules/${MODUL}/customdatacategories`)
        return Promise.resolve([
          { id: KAT, shorty: EINSTELLUNGEN_KATEGORIE.kuerzel, name: EINSTELLUNGEN_KATEGORIE.name },
        ] as T);
      return port.daten<T>(pfad);
    },
  };
  const log: string[] = [];
  const planer = planerSchalter({
    speicher: p,
    wer: 'Die Erweiterung „dienstplaner“',
    log: (t) => log.push(t),
  });
  const setzen = (an: boolean, erwartet: number | null) =>
    ppEinstellungSpeichern(p, () => Promise.resolve(MODUL), { mitschalten: an }, ALEX, erwartet);
  return { s, planer, log, setzen, modulGelesen: () => modulGelesen };
}

describe('planerSchalter – der Schalter aus dem Dienstplaner (A17-3)', () => {
  it('vor dem ersten Lesen und ohne gespeicherten Wert: an', async () => {
    const { planer, log } = aufbau();
    expect(planer.an()).toBe(true);
    await planer.lesen();
    expect(planer.an()).toBe(true);
    expect(log).toEqual([]);
  });

  it('ein Planer schaltet aus – die Brücke übernimmt es beim nächsten Lesen und protokolliert es', async () => {
    const { planer, log, setzen } = aufbau();
    expect((await setzen(false, null)).ok).toBe(true);
    await planer.lesen();
    expect(planer.an()).toBe(false);
    expect(log).toEqual(['Planer-Schalter „Mitschalten“ ist jetzt aus (Dienstplaner)']);
    await planer.lesen();
    expect(log).toHaveLength(1);
  });

  it('ein Lesefehler lässt den letzten Wert stehen (vorübergehend ist nicht ungültig)', async () => {
    const { s, planer, log, setzen } = aufbau();
    await setzen(false, null);
    await planer.lesen();
    s.lesenWirft = new Fehler(503);
    await planer.lesen();
    expect(planer.an()).toBe(false);
    expect(log.at(-1)).toContain('nicht lesbar');
  });

  it('ein bleibender Lesefehler steht einmal da, die Entwarnung auch', async () => {
    const { s, planer, log } = aufbau();
    s.lesenWirft = new Fehler(503);
    await planer.lesen();
    await planer.lesen();
    expect(log).toHaveLength(1);
    s.lesenWirft = null;
    await planer.lesen();
    await planer.lesen();
    expect(log.at(-1)).toBe('Planer-Schalter „Mitschalten“ wieder lesbar');
    expect(log).toHaveLength(2);
  });

  it('das Modul wird nur einmal gesucht', async () => {
    const { planer, modulGelesen } = aufbau();
    await planer.lesen();
    await planer.lesen();
    expect(modulGelesen()).toBe(1);
  });
});
