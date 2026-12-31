/**
 * **Was die Ansicht „Einteilung“ rechnet** (H4): Zahlen, Listen und die Handgriffe. Reine Funktionen, sie verändern nie
 * die Eingabe. Gespeichert wird in `einteilungSpeichern.ts`.
 */
import { blockVon, mitGruppeJe, type EinteilungsGruppe, type EinteilungsStand } from './einteilung';

export interface SichtPerson {
  id: number;
  vor: string;
  nach: string;
  leitung: boolean;
}

export interface GruppenListe<P> {
  teilnehmer: P[];
  leitung: P[];
}

const gruppeDa = (stand: EinteilungsStand) => new Set(stand.gruppen.map((g) => g.key));

/**
 * Die Planzahl je Gruppe: Teilnehmer durch die Gruppen, aufgerundet. Die Leitung zählt nicht mit, reine
 * Mitarbeiter-Gruppen nehmen keine Teilnehmer auf. Ohne Gruppe gibt es keine Zahl.
 */
export function platzJeGruppe(
  stand: EinteilungsStand,
  personen: readonly SichtPerson[],
): number | null {
  const gruppen = stand.gruppen.filter((g) => g.fuer !== 'ma').length;
  return gruppen ? Math.ceil(personen.filter((p) => !p.leitung).length / gruppen) : null;
}

/** Je Gruppe und „ohne Gruppe“, Teilnehmer und Leitung getrennt. Eine verschwundene Gruppe zählt als keine. */
export function listen<P extends SichtPerson>(stand: EinteilungsStand, personen: readonly P[]) {
  const leer = (): GruppenListe<P> => ({ teilnehmer: [], leitung: [] });
  const ohne = leer();
  const je = new Map(stand.gruppen.map((g) => [g.key, leer()]));
  for (const p of personen) {
    const liste = je.get(stand.zu[p.id]) ?? ohne;
    (p.leitung ? liste.leitung : liste.teilnehmer).push(p);
  }
  return { ohne, je };
}

/** „7 von 20 eingeteilt“ – nur Teilnehmer. */
export function eingeteilt(stand: EinteilungsStand, personen: readonly SichtPerson[]) {
  const da = gruppeDa(stand);
  const teilnehmer = personen.filter((p) => !p.leitung);
  return { drin: teilnehmer.filter((p) => da.has(stand.zu[p.id])).length, von: teilnehmer.length };
}

/** Wer „zusammengehört“, wird zusammen gewählt und bewegt. */
export function mitBlock(stand: EinteilungsStand, ids: Iterable<number>): number[] {
  return [...new Set([...ids].flatMap((id) => blockVon(stand, id) ?? [id]))];
}

export function auswahlUmschalten(
  stand: EinteilungsStand,
  auswahl: ReadonlySet<number>,
  id: number,
): Set<number> {
  const neu = new Set(auswahl);
  const dazu = !auswahl.has(id);
  for (const p of mitBlock(stand, [id])) {
    if (dazu) neu.add(p);
    else neu.delete(p);
  }
  return neu;
}

/** Mehrere Personen in eine Gruppe oder heraus (`null`) – ein Schritt. */
export function zuordnen(
  stand: EinteilungsStand,
  ids: Iterable<number>,
  key: string | null,
): EinteilungsStand {
  return mitGruppeJe(
    stand,
    mitBlock(stand, ids).map((id) => [id, key]),
  );
}

/**
 * Die Nummer einer neuen Gruppe: höher als jede je benutzte, auch die aus dem Verlauf – sonst bekäme eine neue Gruppe
 * nach „Rückgängig“ die Zuordnungen einer alten.
 */
export function neuerSchluessel(listen: readonly (readonly { key: string }[])[]): string {
  const nummern = listen.flat().map((g) => Number(/^neu-(\d+)$/.exec(g.key)?.[1] ?? 0));
  return `neu-${Math.max(0, ...nummern) + 1}`;
}

/** Die erste der acht Farben, die noch keine Gruppe hat; sind alle vergeben, geht es reihum. */
export function freieFarbe(gruppen: readonly { farbe: number }[]): number {
  const benutzt = new Set(gruppen.map((g) => g.farbe));
  return [0, 1, 2, 3, 4, 5, 6, 7].find((f) => !benutzt.has(f)) ?? gruppen.length % 8;
}

/** Die Gruppen ersetzen; wer in einer gelöschten war, hat danach keine. */
export function gruppenUebernehmen(
  stand: EinteilungsStand,
  gruppen: EinteilungsGruppe[],
): EinteilungsStand {
  const da = new Set(gruppen.map((g) => g.key));
  return {
    ...stand,
    gruppen,
    zu: Object.fromEntries(Object.entries(stand.zu).filter(([, key]) => da.has(key))),
  };
}

export function verschoben<T>(liste: readonly T[], i: number, um: -1 | 1): T[] {
  const neu = [...liste];
  const ziel = i + um;
  if (ziel < 0 || ziel >= neu.length) return neu;
  [neu[i], neu[ziel]] = [neu[ziel], neu[i]];
  return neu;
}

/** Wie `GruppenName` im Speichern: ohne Leerzeichen außen und ohne Groß/Klein. */
export function namenFehler(gruppen: readonly { name: string }[]): ('leer' | 'doppelt' | null)[] {
  const namen = gruppen.map((g) => g.name.trim().toLowerCase());
  return namen.map((n) =>
    !n ? 'leer' : namen.indexOf(n) !== namen.lastIndexOf(n) ? 'doppelt' : null,
  );
}

const voll = (p: SichtPerson) => `${p.vor} ${p.nach}`.trim();

/**
 * Der Name in einer Gruppenkachel: der Vorname; gibt es ihn in der Veranstaltung mehrfach, mit Anfang des Nachnamens;
 * ist auch das gleich, ausgeschrieben.
 */
export function kurznamen(personen: readonly SichtPerson[]): Map<number, string> {
  const kurz = (p: SichtPerson) => (p.nach ? `${p.vor} ${p.nach.charAt(0)}.` : p.vor).trim();
  const zaehlen = (schluessel: (p: SichtPerson) => string) => {
    const n = new Map<string, number>();
    for (const p of personen) {
      const s = schluessel(p).trim().toLowerCase();
      n.set(s, (n.get(s) ?? 0) + 1);
    }
    return (p: SichtPerson) => n.get(schluessel(p).trim().toLowerCase())! > 1;
  };
  const gleicherVorname = zaehlen((p) => p.vor);
  const gleichesKurz = zaehlen(kurz);
  return new Map(
    personen.map((p) => [
      p.id,
      !p.vor ? p.nach : !gleicherVorname(p) ? p.vor : gleichesKurz(p) ? voll(p) : kurz(p),
    ]),
  );
}
