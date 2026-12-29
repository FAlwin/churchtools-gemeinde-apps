// Test-Hilfe: die Abwesenheiten von ChurchTools – für `abwesenheiten.test.ts` und den CSV-Import
// (`shared/dienstplan/csvImportSchreiben.test.ts`).
import type { CtAbsence } from '../ct/typen';
import { tagAusIso } from '../ct/zeit';
import type { AbwesenheitPort, CtRumpf } from './abwesenheiten';

export const TZ = 'Europe/Berlin';
export const ABWESEND = { id: 1, name: 'absent.reason.absence', nameTranslated: 'Abwesend' };
export const URLAUB = { id: 2, name: 'absent.reason.vacation', nameTranslated: 'Urlaub' };
export const GRUENDE = [
  { ...ABWESEND, sortKey: 2 },
  { ...URLAUB, sortKey: 1 },
  { id: 3, name: 'absent.reason.sick', nameTranslated: 'Krank', sortKey: 0 },
];

/**
 * **ChurchTools nachgebaut, wie am 04.11.2026 gemessen** (als Spike): Doppel werden angelegt; mit Uhrzeit dürfen keine
 * Tage mit (400); `PUT` ersetzt ganz (ohne Kommentar → leer); `DELETE` antwortet immer gleich, auch ohne Wirkung;
 * fremde IDs sind über den eigenen Pfad „nicht gefunden“.
 */
export function nachbau(
  opt: { loeschenOhneWirkung?: boolean; antwortOhneId?: boolean; einerWirft?: number } = {},
) {
  let naechste = 100;
  const daten = new Map<number, { personId: number; a: CtAbsence }>();
  const aufrufe: string[] = [];
  const grund = (id: number) => GRUENDE.find((g) => g.id === id)!;
  const ausRumpf = (id: number, r: CtRumpf): CtAbsence => {
    if ('startDate' in r && 'startTime' in r)
      throw Object.assign(new Error('400'), { status: 400 });
    const mitZeit = 'startTime' in r;
    return {
      id,
      startDate: mitZeit ? tagAusIso(r.startTime, TZ) : r.startDate,
      endDate: mitZeit ? tagAusIso(r.endTime, TZ) : r.endDate,
      startTime: mitZeit ? r.startTime : null,
      endTime: mitZeit ? r.endTime : null,
      comment: r.comment ?? '',
      absenceReason: grund(r.absenceReasonId),
    };
  };
  const port: AbwesenheitPort = {
    async liste(p, von, bis) {
      await Promise.resolve();
      aufrufe.push(`GET ${p} ${von}..${bis}`);
      // Gemessen: Bei Einträgen MIT Uhrzeit gilt `to` als Mitternacht am Anfang des Tages – ein Fenster am Tag `bis`
      // fehlt. Ganztägige kommen bis einschließlich `bis`.
      return [...daten.values()]
        .filter(
          (d) =>
            d.personId === p &&
            (d.a.startTime
              ? Date.parse(d.a.startTime) < Date.parse(`${bis}T00:00:00Z`) &&
                Date.parse(d.a.endTime!) > Date.parse(`${von}T00:00:00Z`)
              : d.a.endDate >= von && d.a.startDate <= bis),
        )
        .map((d) => ({ ...d.a }));
    },
    async einer(p, id) {
      await Promise.resolve();
      aufrufe.push(`GET ${p}/${id}`);
      if (opt.einerWirft && aufrufe.some((x) => x.startsWith('DELETE')))
        throw Object.assign(new Error('weg'), { status: opt.einerWirft });
      const d = daten.get(id);
      return d && d.personId === p ? { ...d.a } : null;
    },
    async anlegen(p, r) {
      await Promise.resolve();
      aufrufe.push(`POST ${p}`);
      const a = ausRumpf(naechste++, r);
      daten.set(a.id, { personId: p, a });
      return opt.antwortOhneId ? { data: { ok: true } } : { data: a };
    },
    async ersetzen(p, id, r) {
      await Promise.resolve();
      aufrufe.push(`PUT ${p}/${id}`);
      const d = daten.get(id);
      if (!d || d.personId !== p) throw Object.assign(new Error('404'), { status: 404 });
      const a = ausRumpf(id, r);
      daten.set(id, { personId: p, a });
      return { data: a };
    },
    async loeschen(p, id) {
      await Promise.resolve();
      aufrufe.push(`DELETE ${p}/${id}`);
      const d = daten.get(id);
      if (!opt.loeschenOhneWirkung && d && d.personId === p) daten.delete(id);
    },
    async stammdaten() {
      await Promise.resolve();
      return { absenceReasons: GRUENDE };
    },
  };
  const lege = (personId: number, a: Omit<CtAbsence, 'id'>) => {
    const id = naechste++;
    daten.set(id, { personId, a: { id, ...a } });
    return id;
  };
  return { port, daten, aufrufe, lege };
}
