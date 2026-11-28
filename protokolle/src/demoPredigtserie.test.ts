// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { _bremseLoesen, _vergissCsrf, ctDaten } from '@ui/ct/verbindung';
import { ablaufBearbeitenKalender, eventInfosKalender } from '@shared/ct/eventRechte';
import type { CtAgenda } from '@shared/ct/typen';
import {
  neueThemenreihe,
  neueZeile,
  serieVorschau,
  type SerieArt,
} from '@shared/protokolle/themenreihe';
import { browserSerieSetzen } from '@ui/ablauf/browserAblaufZugriff';
import { demoStarten } from './demo';
import { ladeEventLagen, uebertragen } from './reiheUebertragen';
import { BROWSER_PORT } from './reiheUebertragenPort';

/** Reihe, Scheibe 4, in `?demo`: Jeder Zustand der Predigtserie ist durchklickbar – gegen die echten Bausteine, nicht gegen Attrappen. */
const echtesFetch = window.fetch;
const starten = (fall: string) => {
  _vergissCsrf();
  _bremseLoesen();
  (window as { settings?: { base_url?: string } }).settings = { base_url: 'https://ct.test/' };
  demoStarten(fall);
};
beforeEach(() => starten('x'));
afterEach(() => {
  window.fetch = echtesFetch;
  delete (window as { settings?: unknown }).settings;
  vi.restoreAllMocks();
});

const IDS = [7001, 7002, 7004, 7005, 7101, 7102];
const reihe = neueThemenreihe({
  id: 'demo',
  gruppe: 11,
  name: 'Tontechnik-Schulung',
  von: 1,
  am: 'x',
  zeilen: IDS.map((id, i) => ({
    ...neueZeile(`z${id}`, `2027-03-${String(i + 1).padStart(2, '0')}`),
    eventId: id,
  })),
});
const rechte = async () => {
  const g = await ctDaten('/permissions/global');
  return { kalender: eventInfosKalender(g), ablaufKalender: ablaufBearbeitenKalender(g), ich: 1 };
};
const serie = (id: number) =>
  ctDaten<CtAgenda>(`/events/${id}/agenda`).then(
    (a) => a.series ?? null,
    () => 'KEIN ABLAUF',
  );

describe('Demo: Predigtserie', () => {
  it('die Leitung darf Abläufe im Kalender 4 ändern, ein Mitglied in keinem', async () => {
    expect(ablaufBearbeitenKalender(await ctDaten('/permissions/global'))).toEqual([4]);
    starten('mitglied');
    expect(ablaufBearbeitenKalender(await ctDaten('/permissions/global'))).toEqual([]);
  });

  it('jeder Zustand kommt vor: neu, ersetzt, darfst du nicht, kein Ablauf, abgeschlossen, aktuell', async () => {
    const lagen = await ladeEventLagen(BROWSER_PORT, reihe, await rechte());
    const art = (i: number): SerieArt | undefined =>
      serieVorschau(reihe, i, lagen.get(reihe.zeilen[i].eventId as number)?.serie ?? null)?.art;
    // Der Reihenname weicht von „Jona“ ab; 7102 trägt schon „Tontechnik-Schulung“.
    expect(IDS.map((_, i) => art(i))).toEqual([
      'neu',
      'ersetzt',
      'keinRecht',
      'ohneAblauf',
      'abgeschlossen',
      'aktuell',
    ]);
  });

  it('es gibt zwei Ablauf-Vorlagen', async () => {
    expect((await BROWSER_PORT.vorlagen()).map((v) => v.name)).toEqual(['Jugendabend', 'Standard']);
  });

  it('übertragen: Serie setzen, Ablauf aus der Vorlage anlegen – und nachgelesen steht die Serie wirklich da', async () => {
    expect(await serie(7005)).toBe('KEIN ABLAUF');
    const r = await uebertragen(BROWSER_PORT, [
      { eventId: 7001, serie: { name: reihe.name, kalenderId: 4, vorlageId: null } },
      { eventId: 7002, serie: { name: reihe.name, kalenderId: 4, vorlageId: null } },
      { eventId: 7005, serie: { name: reihe.name, kalenderId: 4, vorlageId: 5001 } },
    ]);
    expect([...r.values()].map((e) => e.serie?.art)).toEqual(['ok', 'ok', 'ok']);
    expect(r.get(7005)?.ablaufAngelegt).toBe(true);
    expect(await serie(7001)).toBe('Tontechnik-Schulung');
    expect(await serie(7002)).toBe('Tontechnik-Schulung');
    expect(await serie(7005)).toBe('Tontechnik-Schulung');
  });

  it('ein abgeschlossener Ablauf lehnt ab (423), ein Kalender ohne Recht auch (403) – nichts ändert sich', async () => {
    await expect(browserSerieSetzen(7101, 'X')).rejects.toMatchObject({ status: 423 });
    await expect(browserSerieSetzen(7004, 'X')).rejects.toMatchObject({ status: 403 });
    expect(await serie(7101)).toBeNull();
    expect(await serie(7004)).toBeNull();
  });

  it('ohne Ablauf gibt es für die Serie allein nichts zu setzen – die Demo legt keinen still an', async () => {
    await expect(browserSerieSetzen(7103, 'X')).rejects.toBeInstanceOf(Error);
    expect(await serie(7103)).toBe('KEIN ABLAUF');
  });
});
