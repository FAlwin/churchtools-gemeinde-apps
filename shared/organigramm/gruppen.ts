/**
 * **Gruppen und Hierarchie für das Organigramm** (Bauplan Organigramm O1). Hier steht nur das Auswerten der
 * Rohdaten; geholt wird beim Aufrufer.
 *
 * Gemessen (Live 19.10.2026, Test-Instanz 22.10.2026):
 * - `GET /groups` liefert je Gruppe `information.groupTypeId`, `information.groupStatusId` und
 *   `information.color` (Tailwind-Name wie `lime`, `gray`).
 * - `GET /groups/hierarchies` liefert `{ groupId, parents: [], children: [] }` – auch für Personen ohne
 *   Sonderrecht vollständig. Eine Gruppe kann **mehrere** Obergruppen haben. Hat sie keine mehr, fehlt ihr
 *   Eintrag ganz (nicht `parents: []`).
 * - Eine Obergruppe, die man nicht sehen darf, steht trotzdem in `parents` – sie fehlt dann in `/groups`.
 */
import { ctId } from '../ct/ctId';

export interface OrgGruppe {
  id: number;
  name: string;
  typId: number | null;
  statusId: number | null;
  /** Eigene Farbe der Gruppe (Tailwind-Name) – `null`, wenn ChurchTools keine nennt. */
  farbe: string | null;
}

export interface RohGruppe {
  id?: unknown;
  name?: unknown;
  information?: { groupTypeId?: unknown; groupStatusId?: unknown; color?: unknown } | null;
}

/** Gruppen aus `GET /groups`; Einträge ohne ID oder Namen fallen weg (eine Zeile ohne Namen wäre nichts wert). */
export function orgGruppenAus(rows: readonly RohGruppe[] | null | undefined): OrgGruppe[] {
  const out: OrgGruppe[] = [];
  for (const r of rows ?? []) {
    const id = ctId(r.id);
    const name = typeof r.name === 'string' ? r.name.trim() : '';
    if (id === null || name === '') continue;
    const farbe = r.information?.color;
    out.push({
      id,
      name,
      typId: ctId(r.information?.groupTypeId),
      statusId: ctId(r.information?.groupStatusId),
      farbe: typeof farbe === 'string' && farbe !== '' ? farbe : null,
    });
  }
  return out;
}

export interface RohHierarchie {
  groupId?: unknown;
  parents?: unknown;
  children?: unknown;
}

/** Obergruppen je Gruppe – aus `parents` UND aus `children` der anderen Einträge (eine Seite reicht nicht immer). */
export function elternAus(
  rows: readonly RohHierarchie[] | null | undefined,
): Map<number, number[]> {
  const eltern = new Map<number, Set<number>>();
  const merke = (kind: number, vater: number) => {
    if (kind === vater) return;
    let s = eltern.get(kind);
    if (!s) eltern.set(kind, (s = new Set()));
    s.add(vater);
  };
  for (const r of rows ?? []) {
    const id = ctId(r.groupId);
    if (id === null) continue;
    for (const p of Array.isArray(r.parents) ? r.parents : []) {
      const v = ctId(p);
      if (v !== null) merke(id, v);
    }
    for (const c of Array.isArray(r.children) ? r.children : []) {
      const k = ctId(c);
      if (k !== null) merke(k, id);
    }
  }
  return new Map([...eltern].map(([k, s]) => [k, [...s].sort((a, b) => a - b)]));
}

/**
 * **Die direkten Untergruppen einer Gruppe** – aus `elternAus` (also aus `parents` UND `children`), Enkel nicht. Aufsteigend
 * nach ID. Auch die Website nutzt das (W3b-4a: Untergruppen der Gruppe „Website“) – die Auswertung der Hierarchie steht
 * damit an EINER Stelle.
 */
export function kinderVon(
  eltern: ReadonlyMap<number, readonly number[]>,
  gruppe: number,
): number[] {
  const kinder: number[] = [];
  for (const [kind, vaeter] of eltern) if (vaeter.includes(gruppe)) kinder.push(kind);
  return kinder.sort((a, b) => a - b);
}

/** Der EINE Name für eine Gruppe, die man in ChurchTools nicht sehen darf (ihren echten Namen liefert ChurchTools nicht). */
export const VERBORGENE_GRUPPE = 'Gruppe, die du nicht sehen kannst';

export interface Knoten {
  gruppe: OrgGruppe;
  kinder: Knoten[];
  /**
   * Platzhalter (O10-4, #1263): eine Obergruppe, die man nicht sehen darf. `gruppe.id` ist ihre echte ID (nur als Schlüssel
   * im Pfad), `gruppe.name` immer `VERBORGENE_GRUPPE`. Sie steht NIE in `start.gruppen`, ist nicht anklickbar, hat keine
   * Mitglieder und zählt nirgends als Gruppe.
   */
  verborgen?: true;
}

/**
 * **Der Baum, wie man ihn sehen darf.** Wurzeln sind Gruppen ohne SICHTBARE Obergruppe. Hat eine Gruppe zwei Obergruppen,
 * steht sie unter beiden, wie in ChurchTools. Kreise (bei ChurchTools abgelehnt, gemessen O0) brechen trotzdem nicht:
 * Eine Gruppe erscheint auf einem Pfad höchstens einmal. Reihenfolge: nach Name.
 *
 * **Obergruppen, die man nicht sehen darf** (O10-4, #1263; `/groups/hierarchies` nennt sie, `/groups` nicht): Eine Gruppe
 * OHNE jede sichtbare, aber MIT mindestens einer unsichtbaren Obergruppe steht unter einem Platzhalter-Knoten
 * (`verborgen`, Name `VERBORGENE_GRUPPE`) – je unsichtbarer Obergruppe einer, die Untergruppen derselben Obergruppe
 * zusammen. Hat die unsichtbare Obergruppe selbst sichtbare Obergruppen, hängt der Platzhalter dort darunter, sonst ist er
 * eine Wurzel; eine Ebene Platzhalter, mehr nicht. Hat eine Gruppe auch nur EINE sichtbare Obergruppe, bleibt sie dort
 * allein (kein Platzhalter). Die Platzhalter stehen hinter den echten Gruppen derselben Ebene, untereinander nach ID.
 */
export function baumAus(gruppen: readonly OrgGruppe[], eltern: Map<number, number[]>): Knoten[] {
  const byId = new Map(gruppen.map((g) => [g.id, g]));
  const sichtbareEltern = (id: number) => (eltern.get(id) ?? []).filter((v) => byId.has(v));
  const kinderVon = new Map<number, OrgGruppe[]>();
  // Unsichtbare Obergruppe → ihre Untergruppen ohne jede sichtbare Obergruppe.
  const unterVerborgen = new Map<number, OrgGruppe[]>();
  for (const g of gruppen) {
    const vaeter = eltern.get(g.id) ?? [];
    for (const v of vaeter) {
      if (!byId.has(v)) continue;
      const liste = kinderVon.get(v) ?? [];
      liste.push(g);
      kinderVon.set(v, liste);
    }
    if (sichtbareEltern(g.id).length === 0) {
      for (const v of vaeter) {
        const liste = unterVerborgen.get(v) ?? [];
        liste.push(g);
        unterVerborgen.set(v, liste);
      }
    }
  }
  // Sichtbare Obergruppe → die unsichtbaren Obergruppen, die unter ihr hängen (Platzhalter unter Großeltern).
  const verborgenUnter = new Map<number, number[]>();
  const verborgeneWurzeln: number[] = [];
  for (const u of unterVerborgen.keys()) {
    const oben = sichtbareEltern(u);
    if (oben.length === 0) verborgeneWurzeln.push(u);
    for (const v of oben) verborgenUnter.set(v, [...(verborgenUnter.get(v) ?? []), u]);
  }
  const nachName = (a: OrgGruppe, b: OrgGruppe) =>
    a.name.localeCompare(b.name, 'de') || a.id - b.id;
  const bauen = (g: OrgGruppe, pfad: Set<number>): Knoten => {
    const weiter = new Set(pfad).add(g.id);
    const kinder = (kinderVon.get(g.id) ?? [])
      .filter((k) => !weiter.has(k.id))
      .sort(nachName)
      .map((k) => bauen(k, weiter));
    const platzhalter = (verborgenUnter.get(g.id) ?? [])
      .sort((a, b) => a - b)
      .flatMap((u) => verborgener(u, weiter));
    return { gruppe: g, kinder: [...kinder, ...platzhalter] };
  };
  // Der Platzhalter einer unsichtbaren Obergruppe – leer (z. B. wegen eines Kreises), gibt es ihn nicht.
  const verborgener = (id: number, pfad: Set<number>): Knoten[] => {
    const kinder = (unterVerborgen.get(id) ?? [])
      .filter((k) => !pfad.has(k.id))
      .sort(nachName)
      .map((k) => bauen(k, pfad));
    if (kinder.length === 0) return [];
    return [
      {
        gruppe: { id, name: VERBORGENE_GRUPPE, typId: null, statusId: null, farbe: null },
        kinder,
        verborgen: true,
      },
    ];
  };
  // Gruppen, deren Obergruppen ALLE unsichtbar sind, hängen unter ihrem Platzhalter – nicht zusätzlich als Wurzel.
  const echteWurzeln = gruppen
    .filter((g) => (eltern.get(g.id) ?? []).length === 0)
    .sort(nachName)
    .map((g) => bauen(g, new Set()));
  const platzhalter = verborgeneWurzeln
    .sort((a, b) => a - b)
    .flatMap((u) => verborgener(u, new Set()));
  return [...echteWurzeln, ...platzhalter];
}

/**
 * Die Gruppen direkt darunter, **wie sie gezählt werden**: Ein Platzhalter (`verborgen`) ist selbst keine Gruppe – an seiner
 * Stelle zählen die Gruppen, die unter ihm stehen.
 */
export const direkteGruppen = (k: Knoten): Knoten[] =>
  k.kinder.flatMap((c) => (c.verborgen ? c.kinder : [c]));

/**
 * Alle Gruppen-IDs eines Teilbaums ohne die Wurzel selbst, jede einmal (bei zwei Obergruppen doppelt im Baum). Ein
 * Platzhalter (`verborgen`) ist keine Gruppe und fehlt – seine Untergruppen zählen mit.
 */
export function nachfahren(knoten: Knoten): number[] {
  const ids = new Set<number>();
  const lauf = (k: Knoten) => {
    for (const c of k.kinder) {
      if (!c.verborgen) ids.add(c.gruppe.id);
      lauf(c);
    }
  };
  lauf(knoten);
  return [...ids];
}

/**
 * Der Baum ohne ausgeblendete Gruppentypen (z. B. Verteiler) und ohne ausgeblendete Gruppen – jeweils mitsamt allem,
 * was darunter hängt. Welche Typen das sind, wählt jede Person selbst (je Gerät) und für alle die Gruppen-Admins
 * (O7b-7); der Code kennt keinen Typ beim Namen (andere Gemeinden nennen ihre Typen anders). Ein Platzhalter (`verborgen`)
 * wird nie selbst ausgeblendet – bleiben ihm aber keine Untergruppen, verschwindet auch er (O10-4: kein leerer Kasten).
 */
export function baumOhneTypen(
  baum: readonly Knoten[],
  ausgeblendet: ReadonlySet<number>,
  gruppen: ReadonlySet<number> = new Set(),
): Knoten[] {
  if (ausgeblendet.size === 0 && gruppen.size === 0) return [...baum];
  const lauf = (k: Knoten): Knoten[] => {
    if (k.verborgen) {
      const kinder = k.kinder.flatMap(lauf);
      return kinder.length ? [{ ...k, kinder }] : [];
    }
    return (k.gruppe.typId !== null && ausgeblendet.has(k.gruppe.typId)) || gruppen.has(k.gruppe.id)
      ? []
      : [{ ...k, kinder: k.kinder.flatMap(lauf) }];
  };
  return baum.flatMap(lauf);
}

/** Jede Gruppe des Baums nach ID (bei zwei Obergruppen der erste Fund) – fürs Gruppenfenster. Platzhalter fehlen: Sie sind keine Gruppe, die sich öffnen ließe. */
export function knotenNachId(baum: readonly Knoten[]): Map<number, Knoten> {
  const m = new Map<number, Knoten>();
  const lauf = (k: Knoten) => {
    if (!k.verborgen && !m.has(k.gruppe.id)) m.set(k.gruppe.id, k);
    k.kinder.forEach(lauf);
  };
  baum.forEach(lauf);
  return m;
}

/**
 * **„Gehört zu“ im Gruppenfenster** (O10-4): die sichtbaren Obergruppen UND die Zahl der unsichtbaren. Alle Bedingungen
 * des Abschnitts hängen an `alleEltern` (aus `/groups/hierarchies`, auch unsichtbare) – eine Gruppe mit nur einer
 * unsichtbaren Obergruppe ist KEIN „eigener Bereich“.
 */
export function gehoertZu(
  alleEltern: readonly number[],
  gruppen: readonly OrgGruppe[],
  darf: boolean,
) {
  const byId = new Map(gruppen.map((g) => [g.id, g]));
  const sichtbar = alleEltern.flatMap((id) => byId.get(id) ?? []);
  return {
    sichtbar,
    /** Zahl der Obergruppen, die man nicht sehen darf – je eine graue Zeile mit Schloss. */
    verborgen: alleEltern.length - sichtbar.length,
    /** Überschrift „Gehört zu“: es gibt Obergruppen, oder man darf welche setzen. */
    ueberschrift: alleEltern.length > 0 || darf,
    /** „Keiner Gruppe – … ist ein eigener Bereich“. */
    keine: alleEltern.length === 0 && darf,
    /** „＋ Weitere Obergruppe“ statt „＋ Unter eine Gruppe hängen“. */
    weitere: alleEltern.length > 0,
  };
}
