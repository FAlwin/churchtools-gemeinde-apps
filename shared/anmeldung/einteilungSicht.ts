/**
 * **Was die Ansicht „Einteilung“ rechnet** (H4): Zahlen, Listen und die Handgriffe. Reine Funktionen, sie verändern nie
 * die Eingabe. Gespeichert wird in `einteilungSpeichern.ts`.
 */
import { enthaelt, suchText } from '../organigramm/ansichten';
import {
  bloeckeOrdnen,
  blockVon,
  mitGruppeJe,
  type EinteilungsGruppe,
  type EinteilungsStand,
} from './einteilung';

export interface SichtPerson {
  id: number;
  vor: string;
  nach: string;
  /** Leitung oder passende Antwort (`istMitarbeiter`). */
  mitarbeiter: boolean;
}

/** Wen man ansieht. Ändert nur die Anzeige, nie die Einteilung. */
export type Anzeige = 'alle' | 'tn' | 'ma';

export const zeigt = (anzeige: Anzeige, p: Pick<SichtPerson, 'mitarbeiter'>): boolean =>
  anzeige === 'alle' || (anzeige === 'ma') === p.mitarbeiter;

export interface GruppenListe<P> {
  teilnehmer: P[];
  mitarbeiter: P[];
}

const gruppeDa = (stand: EinteilungsStand) => new Set(stand.gruppen.map((g) => g.key));

/**
 * Die Planzahl je Gruppe, für Teilnehmer und Mitarbeiter getrennt: alle dieser Art durch die Gruppen, aufgerundet. Reine
 * Mitarbeiter-Gruppen (Küche) zählen nicht mit, auch nicht die Personen darin. Ohne Gruppe oder Personen: keine Zahl.
 */
export function platzJeGruppe(
  stand: EinteilungsStand,
  personen: readonly SichtPerson[],
  mitarbeiter = false,
): number | null {
  const nurMa = new Set(stand.gruppen.filter((g) => g.fuer === 'ma').map((g) => g.key));
  const gruppen = stand.gruppen.length - nurMa.size;
  const n = personen.filter((p) => p.mitarbeiter === mitarbeiter && !nurMa.has(stand.zu[p.id]));
  return gruppen && n.length ? Math.ceil(n.length / gruppen) : null;
}

/** Steht jemand in einer Gruppe, die nicht für ihn gedacht ist? Nur ein Hinweis, von Hand geht jede Gruppe. */
export function passtNicht(g: EinteilungsGruppe | undefined, p: SichtPerson): boolean {
  return g?.fuer === 'ma' && !p.mitarbeiter;
}

/** Je Gruppe und „ohne Gruppe“, Teilnehmer und Mitarbeiter getrennt. Eine verschwundene Gruppe zählt als keine. */
export function listen<P extends SichtPerson>(stand: EinteilungsStand, personen: readonly P[]) {
  const leer = (): GruppenListe<P> => ({ teilnehmer: [], mitarbeiter: [] });
  const ohne = leer();
  const je = new Map(stand.gruppen.map((g) => [g.key, leer()]));
  for (const p of personen) {
    const liste = je.get(stand.zu[p.id]) ?? ohne;
    (p.mitarbeiter ? liste.mitarbeiter : liste.teilnehmer).push(p);
  }
  return { ohne, je };
}

/** „7 von 20 Teilnehmern eingeteilt“ – eine Art für sich. */
export function eingeteilt(
  stand: EinteilungsStand,
  personen: readonly SichtPerson[],
  mitarbeiter = false,
) {
  const da = gruppeDa(stand);
  const art = personen.filter((p) => p.mitarbeiter === mitarbeiter);
  return { drin: art.filter((p) => da.has(stand.zu[p.id])).length, von: art.length };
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

/** Die Auswahl ist genau ein Block. */
export function istBlock(stand: EinteilungsStand, auswahl: ReadonlySet<number>): boolean {
  const [erste] = auswahl;
  const block = erste === undefined ? null : blockVon(stand, erste);
  return !!block && block.length === auswahl.size && block.every((p) => auswahl.has(p));
}

/** Die verschiedenen Gruppen der Personen samt ihren Blöcken – eine verschwundene zählt als keine. */
export function bindeGruppen(stand: EinteilungsStand, ids: Iterable<number>): string[] {
  const da = gruppeDa(stand);
  return [...new Set(mitBlock(stand, ids).map((id) => stand.zu[id]))].filter((key) => da.has(key));
}

/**
 * Alle (samt ihren bisherigen Blöcken) werden EIN Block und kommen in dieselbe Gruppe: in die einzige, die einer von
 * ihnen hat. Stehen sie in mehreren, sagt `key`, wohin – ohne `key` ändert sich nichts.
 */
export function binden(
  stand: EinteilungsStand,
  ids: Iterable<number>,
  key?: string,
): EinteilungsStand {
  const alle = mitBlock(stand, ids);
  const gruppen = bindeGruppen(stand, alle);
  if (gruppen.length > 1 && key === undefined) return stand;
  const ziel = key ?? gruppen[0];
  const neu = { ...stand, zusammen: bloeckeOrdnen([...stand.zusammen, alle]) };
  return ziel === undefined
    ? neu
    : mitGruppeJe(
        neu,
        alle.map((id) => [id, ziel]),
      );
}

/** Den Block der Person auflösen; die Gruppen bleiben. */
export function loesen(stand: EinteilungsStand, id: number): EinteilungsStand {
  return { ...stand, zusammen: stand.zusammen.filter((b) => !b.includes(id)) };
}

/** Nur diese Person aus ihrem Block; bleibt eine einzige übrig, gibt es ihn nicht mehr. */
export function herausnehmen(stand: EinteilungsStand, id: number): EinteilungsStand {
  return {
    ...stand,
    zusammen: bloeckeOrdnen(stand.zusammen.map((b) => b.filter((p) => p !== id))),
  };
}

/** Wer zur Person gehört, aber woanders steht („ohne Gruppe“ zählt als eigener Ort). */
export function nichtBei(stand: EinteilungsStand, id: number): number[] {
  const da = gruppeDa(stand);
  const wo = (p: number) => (da.has(stand.zu[p]) ? stand.zu[p] : null);
  return (blockVon(stand, id) ?? []).filter((p) => wo(p) !== wo(id));
}

/**
 * Teilt eine gezeigte Liste in die Rahmen „gehören zusammen“ (mindestens zwei aus demselben Block, auch Mitarbeiter) und
 * die übrigen.
 */
export function mitRahmen<P extends SichtPerson>(
  stand: EinteilungsStand,
  liste: GruppenListe<P>,
): GruppenListe<P> & { rahmen: P[][] } {
  const alle = [...liste.teilnehmer, ...liste.mitarbeiter];
  const rahmen: P[][] = [];
  const drin = new Set<number>();
  for (const p of alle) {
    if (drin.has(p.id)) continue;
    const block = blockVon(stand, p.id);
    const da = block ? alle.filter((x) => block.includes(x.id)) : [];
    if (da.length < 2) continue;
    rahmen.push(da);
    for (const x of da) drin.add(x.id);
  }
  const rest = (l: P[]) => l.filter((p) => !drin.has(p.id));
  return { rahmen, teilnehmer: rest(liste.teilnehmer), mitarbeiter: rest(liste.mitarbeiter) };
}

/** „Mia, Ben und Leon“. */
export function aufzaehlung(namen: readonly string[]): string {
  return namen.length < 2
    ? (namen[0] ?? '')
    : `${namen.slice(0, -1).join(', ')} und ${namen.at(-1)}`;
}

/** Suche nach Namen: Der Begriff steht am Anfang eines Worts (auch nach Bindestrich) oder des ganzen Namens. */
export function sucheIn<P extends SichtPerson>(personen: readonly P[], begriff: string): P[] {
  const such = suchText(begriff);
  if (!such) return [];
  return personen.filter((p) => {
    const name = `${p.vor} ${p.nach}`.trim();
    return (
      suchText(name).startsWith(such) ||
      name.split(/[\s-]+/).some((wort) => enthaelt(wort.slice(0, such.length), such))
    );
  });
}

/** Wer noch keine Gruppe hat und passt – hinter den Knöpfen „Mädchen 12“, „Küche 2“. */
export function eingrenzen<P extends SichtPerson>(
  stand: EinteilungsStand,
  personen: readonly P[],
  passt: (p: P) => boolean,
): P[] {
  const { teilnehmer, mitarbeiter } = listen(stand, personen).ohne;
  return [...teilnehmer, ...mitarbeiter].filter(passt);
}

/**
 * Loslassen beim Ziehen (`ziel`: Gruppe, `null` = „Ohne Gruppe“, `undefined` = nichts darunter). `null` heißt: nichts
 * tun – auch, wenn alle schon dort sind.
 */
export function ablegen(
  stand: EinteilungsStand,
  ids: Iterable<number>,
  ziel: string | null | undefined,
): EinteilungsStand | null {
  if (ziel === undefined) return null;
  const da = gruppeDa(stand);
  const alle = mitBlock(stand, ids);
  return alle.every((id) => (da.has(stand.zu[id]) ? stand.zu[id] : null) === ziel)
    ? null
    : zuordnen(stand, alle, ziel);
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
