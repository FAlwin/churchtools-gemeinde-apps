// Test-Hilfe: ein nachgebautes ChurchTools für die Einteilung, wie gemessen (messung-h4-2026-12-30): weggelassene Antwort
// löscht Zuordnungen still, doppelter Name fällt still weg, neue Antworten bekommen neue Nummern, unbekannte Nummer 400.
// Der eigene Wert liegt im nachgebauten Speicher der Erweiterung und läuft durch die echte Ablage.
import { KAT, MODUL, speicher } from '../dienstplan/entwuerfe.testutil';
import { Fehler } from '../dienstplan/einteilen.testutil';
import { Angehalten, type Lauf } from '../ct/lauf';
import type { VersionPort } from '../ct/versionierterWert';
import { ANSICHTEN_KATEGORIE } from './ansichtenAblage';
import { arbeitBeginnen, type EinteilungsStand } from './einteilung';
import {
  einteilungArt,
  einteilungenLesen,
  einteilungenSpeichern,
  standAus,
  wertAus,
  type EinteilungWert,
} from './einteilungAblage';
import type { EinteilungPort, FrischerStand, PersonSchritt } from './einteilungSpeichern';

export const FELD = 50;
export const VERANSTALTUNG = 165;

export function ablage() {
  const { s, port } = speicher();
  const p: VersionPort = {
    ...port,
    daten: <T>(pfad: string) =>
      pfad === `/custommodules/${MODUL}/customdatacategories`
        ? Promise.resolve([{ id: KAT, shorty: ANSICHTEN_KATEGORIE.kuerzel }] as T)
        : port.daten<T>(pfad),
  };
  return { s, p };
}

export interface Mitglied {
  id: number;
  status: 'active' | 'waiting';
  antwort: string | null;
}

export function nachbau(namen: string[], zu: Record<number, number | null>) {
  const { s: lager, p } = ablage();
  // „Einteilen …“ legt den Wert mit dem Feld an, bevor zum ersten Mal gespeichert wird.
  lager.werte.push({
    id: 1,
    dataCategoryId: KAT,
    value: JSON.stringify({
      ...einteilungArt(VERANSTALTUNG),
      version: 1,
      zeit: 'x',
      von: { personId: 1, name: '' },
      inhalt: { einteilungen: [{ feld: FELD, gruppen: {} }] },
    }),
  });
  let naechste = 800 + namen.length;
  const ct = {
    optionen: namen.map((name, i) => ({ id: String(800 + i), name })),
    mitglieder: Object.entries(zu).map(
      ([id, i]): Mitglied => ({
        id: Number(id),
        status: 'active',
        antwort: i === null ? null : String(800 + i),
      }),
    ),
    vollstaendig: true,
    /** Jeder Aufruf, in Reihenfolge: `lesen`, `gruppen`, `person:<id>`, `personLesen:<id>`, `wert`, `wertSchreiben`. */
    aufrufe: [] as string[],
    /** Vor jedem Aufruf: Fehler werfen oder Fremdes einspielen. */
    vor: null as null | ((aufruf: string) => void | Promise<void>),
    /** ChurchTools sagt OK, ändert aber nichts. */
    verschluckt: null as null | ((aufruf: string) => boolean),
    lager,
    speicherPort: p,
    person: (id: number) => ct.mitglieder.find((m) => m.id === id),
    schreibaufrufe: () =>
      ct.aufrufe.filter((a) => a === 'gruppen' || a === 'wert' || a.startsWith('person:')),
    async wert(): Promise<EinteilungWert | null> {
      const l = await einteilungenLesen(p, MODUL, VERANSTALTUNG);
      return l.art === 'gespeichert'
        ? (l.inhalt.einteilungen.find((e) => e.feld === FELD) ?? null)
        : null;
    },
    /** Ein anderer ändert den eigenen Wert (Version zählt hoch). */
    async wertSetzen(aendern: (w: EinteilungWert) => EinteilungWert): Promise<void> {
      const l = await einteilungenLesen(p, MODUL, VERANSTALTUNG);
      const inhalt = l.art === 'gespeichert' ? l.inhalt : { einteilungen: [] };
      const alt =
        inhalt.einteilungen.find((e) => e.feld === FELD) ??
        wertAus(standAus(ct.optionen, null, {}), null, FELD);
      await einteilungenSpeichern(
        p,
        MODUL,
        VERANSTALTUNG,
        {
          ...inhalt,
          einteilungen: [...inhalt.einteilungen.filter((e) => e.feld !== FELD), aendern(alt)],
        },
        9,
        l.art === 'gespeichert' ? l.version : null,
      );
    },
  };

  const ruf = async (aufruf: string) => {
    ct.aufrufe.push(aufruf);
    await ct.vor?.(aufruf);
    return !ct.verschluckt?.(aufruf);
  };
  const frisch = async (): Promise<FrischerStand> => {
    const dabei = ct.mitglieder.filter((m) => m.status === 'active');
    return {
      optionen: structuredClone(ct.optionen),
      personen: dabei.map((m) => ({ id: m.id, veranstaltung: VERANSTALTUNG })),
      zu: Object.fromEntries(dabei.flatMap((m) => (m.antwort ? [[m.id, m.antwort]] : []))),
      belegt: ct.mitglieder.flatMap((m) => m.antwort ?? []),
      vollstaendig: ct.vollstaendig,
      wert: await ct.wert(),
      version: null,
    };
  };

  const port: EinteilungPort = {
    async lesen() {
      await ruf('lesen');
      return frisch();
    },
    async gruppenSchreiben(optionen) {
      if (!(await ruf('gruppen'))) return;
      const namen = new Set<string>();
      const neu = optionen.flatMap((o) => {
        if (o.id && !ct.optionen.some((x) => x.id === o.id)) throw new Fehler(400);
        if (namen.has(o.name.toLowerCase())) return [];
        namen.add(o.name.toLowerCase());
        return [{ id: o.id ?? String(naechste++), name: o.name }];
      });
      ct.optionen = neu;
      for (const m of ct.mitglieder) if (!neu.some((o) => o.id === m.antwort)) m.antwort = null;
    },
    async personLesen(s: PersonSchritt) {
      await ruf(`personLesen:${s.personId}`);
      const m = ct.person(s.personId);
      return m ? m.antwort : undefined;
    },
    async personSchreiben(s: PersonSchritt) {
      if (!(await ruf(`person:${s.personId}`))) return;
      const m = ct.person(s.personId);
      if (!m) throw new Fehler(404);
      if (s.nach !== null && !ct.optionen.some((o) => o.id === s.nach)) throw new Fehler(400);
      m.antwort = s.nach;
    },
    async wertAendern(aendern) {
      if (!(await ruf('wert'))) return;
      for (let versuch = 0; ; versuch++) {
        const l = await einteilungenLesen(p, MODUL, VERANSTALTUNG);
        if (l.art === 'unlesbar') throw new Fehler(422);
        const inhalt = l.art === 'gespeichert' ? l.inhalt : { einteilungen: [] };
        const alt = inhalt.einteilungen.find((e) => e.feld === FELD) ?? null;
        const neu = aendern(alt);
        await ct.vor?.('wertSchreiben');
        ct.aufrufe.push('wertSchreiben');
        try {
          await einteilungenSpeichern(
            p,
            MODUL,
            VERANSTALTUNG,
            {
              ...inhalt,
              einteilungen: alt
                ? inhalt.einteilungen.map((e) => (e === alt ? neu : e))
                : [...inhalt.einteilungen, neu],
            },
            1,
            l.art === 'gespeichert' ? l.version : null,
          );
          return;
        } catch (e) {
          if (versuch > 0 || (e as Fehler).status !== 409) throw e;
        }
      }
    },
    fehlerArt(e) {
      const status = e instanceof Fehler ? e.status : null;
      if (status === 404) return 'weg';
      return status === 400 || status === 422 ? 'einzeln' : 'abbruch';
    },
  };

  /** Was man gesehen hat, als man anfing. */
  const gesehen = async (): Promise<EinteilungsStand> => {
    const f = await frisch();
    return standAus(f.optionen, f.wert, f.zu);
  };
  const arbeit = async (aenderung: (s: EinteilungsStand) => Partial<EinteilungsStand>) => {
    const basis = await gesehen();
    return { ...arbeitBeginnen(basis), jetzt: { ...basis, ...aenderung(basis) } };
  };
  return { ct, port, gesehen, arbeit };
}

/** Ein Lauf, der wie `laufMitWarten` Schritte wiederholt (429, keine Antwort) – ohne zu warten – und anhalten kann. */
export function testLauf() {
  const stand = { halt: false, fortschritt: [] as string[] };
  const pruefeHalt = () => {
    if (stand.halt) throw new Angehalten();
  };
  const schritt = async <T>(tun: () => Promise<T>): Promise<T> => {
    for (let versuch = 0; ; versuch++) {
      pruefeHalt();
      try {
        return await tun();
      } catch (e) {
        const wartenHilft = e instanceof Fehler && (e.status === 429 || e.status === null);
        if (!wartenHilft || versuch >= 2) throw e;
      }
    }
  };
  const lauf: Lauf = {
    schritt,
    lesen: schritt,
    fortschritt: (fertig, von) => stand.fortschritt.push(`${fertig}/${von}`),
    pruefeHalt,
  };
  return { stand, lauf };
}
