// Test-Hilfe: der Speicher der Erweiterung mit mehreren Ablagen „Antworten …“ – für `verfuegbarkeit.test.ts` und den
// CSV-Import (`csvImportSchreiben.test.ts`).
import type { Wert } from '../ct/modulDaten';
import type { EntwurfPort } from './entwuerfe';
import { Fehler } from './einteilen.testutil';
import { nachtraegeJePerson } from './nachtrag';
import { personenWertAus } from './verfuegbarkeit';

type Auftrag = { method: 'POST' | 'PUT' | 'DELETE'; kat: number; json?: unknown };

/** Nachgebauter Speicher mit mehreren Kategorien. Verhält sich wie gemessen (POST legt an, PUT/DELETE auf fehlende ID → 404). */
export function speicher() {
  let naechste = 100;
  let uhr = 0;
  const s = {
    werte: [] as Wert[],
    auftraege: [] as Auftrag[],
    /** Je Kategorie: Lesen wirft. */
    lesenWirft: new Map<number, Fehler>(),
    /** Je Kategorie: Schreiben wirft (mit `trotzdemSchreiben` landet es vorher doch). */
    schreibenWirft: new Map<number, Fehler>(),
    trotzdemSchreiben: false,
    /** ChurchTools sagt OK, schreibt aber nichts (Befund vom 11.08.2026). */
    verschlucken: new Set<number>(),
    /** Nach dem Schreiben, vor dem Nachlesen: ein anderer Schreiber dazwischen. */
    nachSchreiben: null as (() => void) | null,
  };
  const katAus = (pfad: string) => Number(/customdatacategories\/(\d+)/.exec(pfad)![1]);
  const ausfuehren = (pfad: string, kat: number, a: Omit<Auftrag, 'kat'>) => {
    const id = Number(pfad.split('/').pop());
    if (a.method === 'POST') {
      s.werte.push({
        id: naechste++,
        dataCategoryId: kat,
        value: (a.json as { value: string }).value,
      });
      return;
    }
    const i = s.werte.findIndex((w) => w.id === id && w.dataCategoryId === kat);
    if (i < 0) throw new Fehler(404);
    if (a.method === 'PUT')
      s.werte[i] = { ...s.werte[i], value: (a.json as { value: string }).value };
    else s.werte.splice(i, 1);
  };
  const port: EntwurfPort = {
    kuerzel: () => 'dienstplaner',
    daten: <T>(pfad: string) => {
      const kat = katAus(pfad);
      const f = s.lesenWirft.get(kat);
      if (f) return Promise.reject(f);
      return Promise.resolve(structuredClone(s.werte.filter((w) => w.dataCategoryId === kat)) as T);
    },
    schreibe: (pfad, a) => {
      const kat = katAus(pfad);
      s.auftraege.push({ method: a.method, kat, json: a.json });
      try {
        const f = s.schreibenWirft.get(kat);
        if (f) {
          if (s.trotzdemSchreiben) ausfuehren(pfad, kat, a);
          throw f;
        }
        if (!s.verschlucken.has(kat)) ausfuehren(pfad, kat, a);
        s.nachSchreiben?.();
        return Promise.resolve();
      } catch (e) {
        return Promise.reject(e instanceof Error ? e : new Error(String(e)));
      }
    },
    fehler: (status, meldung) => Object.assign(new Fehler(status), { message: meldung }),
    istKeinRecht: (e) => e instanceof Fehler && e.status === 403,
    istNichtGefunden: (e) => e instanceof Fehler && e.status === 404,
    istAbgemeldet: (e) => e instanceof Fehler && e.status === 401,
    jetzt: () => `2026-11-18T20:00:${String(uhr++).padStart(2, '0')}.000Z`,
  };
  const inKat = (kat: number) => s.werte.filter((w) => w.dataCategoryId === kat);
  const eigene = (kat: number, person: number) =>
    inKat(kat).filter((w) => personenWertAus(w)?.person === person);
  const nachtrag = (kat: number, person: number) => nachtraegeJePerson(inKat(kat)).get(person);
  return { s, port, inKat, eigene, nachtrag };
}
