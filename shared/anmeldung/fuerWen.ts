/**
 * **„Für wen ist die Veranstaltung?“** (Paket L, L3, E104/E105) – die EINE Regel für „Anmelden“ (Sortieren, Etikett
 * „passt für …“, Vorwahl im Fenster) und die Karte in „Vorbereiten“. Ohne Oberfläche und ohne Netz.
 *
 * Grundlage sind die **ChurchTools-Zielgruppe und -Altersgruppen** der Gruppe (`/publicgroups/{id}` →
 * `information.targetGroup`, `information.ageGroups`; gemessen 11.12., für Angemeldete ohne Rechte lesbar):
 *
 * - **Zielgruppe „Männer“/„Frauen“ (intern `men`/`women`)** prüft das Geschlecht (`sexId` 1/2). Jede andere Zielgruppe („Jeder“, „Kinder“,
 *   „Jugendliche“ …) und keine Zielgruppe gelten für alle. CT-Zielgruppen-IDs sind je Gemeinde verschieden – darum
 *   entscheidet der **Name** (`geschlechtDerZielgruppe`).
 * - **Altersgruppen** prüfen das Alter **am ersten Tag der Veranstaltung** (`alterAm`, dieselbe Rechnung wie die Preise
 *   nach Alter); eine Person passt, wenn sie in **einer** der Gruppen liegt (`start ≤ Alter ≤ end`, fehlende Grenze =
 *   offen). Ohne Termin gibt es kein Alter am Stichtag – dann passt die Altersprüfung.
 * - **Unbekannt = passt** (E105): Fehlt das Geschlecht oder das Geburtsdatum, sperrt die Regel niemanden aus.
 *
 * Die Regel sortiert, sie sperrt nie (E105).
 */
import { alterAm } from '../ct/datum';

export interface Zielgruppe {
  id: number;
  /** Der feste interne Name aus ChurchTools (`everyone`, `men`, `women`, `kids` …) – danach entscheidet die Regel. */
  name: string;
  /** Der Name zum Anzeigen („Frauen“, gemessen 14.12.2026); fehlt er, der interne. */
  nameTranslated: string;
}

/** Eine Altersgruppe aus den CT-Stammdaten; `null` = ohne Grenze (offen). */
export interface Altersgruppe {
  id: number;
  name: string;
  start: number | null;
  end: number | null;
}

/** Was an einer Veranstaltung eingestellt ist. Keine Zielgruppe und keine Altersgruppen = für alle. */
export interface FuerWenRegel {
  zielgruppe: Zielgruppe | null;
  altersgruppen: Altersgruppe[];
}

/** Die Regel ohne Einschränkung. */
export const FUER_ALLE: FuerWenRegel = { zielgruppe: null, altersgruppen: [] };

/** Was die Regel von einer Person wissen will – beides darf fehlen (dann passt sie, E105). */
export interface PersonDaten {
  /** CT-Geschlecht: 1 = männlich, 2 = weiblich; alles andere (0, fehlt) = unbekannt. */
  sexId?: number | null;
  /** Geburtsdatum `JJJJ-MM-TT`. */
  geburt?: string | null;
}

const zahlOderNull = (x: unknown): number | null =>
  typeof x === 'number' && Number.isFinite(x) ? x : null;

/** Eine Zielgruppe aus CT (`{id, name}`) – `null`, wenn Nummer oder Name fehlen. */
export function zielgruppeAus(roh: unknown): Zielgruppe | null {
  const z = roh as { id?: unknown; name?: unknown } | null | undefined;
  const id = Number(z?.id);
  const z2 = roh as { nameTranslated?: unknown } | null | undefined;
  const name = typeof z?.name === 'string' ? z.name.trim() : '';
  const anzeige = typeof z2?.nameTranslated === 'string' ? z2.nameTranslated.trim() : '';
  return Number.isInteger(id) && id > 0 && name
    ? { id, name, nameTranslated: anzeige || name }
    : null;
}

/** Eine Liste von Altersgruppen aus CT; Zeilen ohne Nummer oder Namen fallen weg, fehlende Grenzen bleiben offen. */
export function altersgruppenAus(roh: unknown): Altersgruppe[] {
  if (!Array.isArray(roh)) return [];
  const aus: Altersgruppe[] = [];
  for (const z of roh as unknown[]) {
    const a = z as { id?: unknown; name?: unknown; start?: unknown; end?: unknown } | null;
    const id = Number(a?.id);
    const name = typeof a?.name === 'string' ? a.name.trim() : '';
    if (!Number.isInteger(id) || id <= 0 || !name) continue;
    aus.push({ id, name, start: zahlOderNull(a?.start), end: zahlOderNull(a?.end) });
  }
  return aus;
}

/** **Die Regel aus `information`** der `/publicgroups/{id}`-Antwort – fehlt etwas, gilt die Veranstaltung für alle. */
export function fuerWenAus(information: unknown): FuerWenRegel {
  const i = information as { targetGroup?: unknown; ageGroups?: unknown } | null | undefined;
  return {
    zielgruppe: zielgruppeAus(i?.targetGroup),
    altersgruppen: altersgruppenAus(i?.ageGroups),
  };
}

/** Ist gar nichts eingestellt? Dann gilt die Veranstaltung für alle. */
export function fuerAlle(regel: FuerWenRegel): boolean {
  return geschlechtDerZielgruppe(regel.zielgruppe) === null && regel.altersgruppen.length === 0;
}

/**
 * **Welches Geschlecht verlangt die Zielgruppe?** `1` = `men`, `2` = `women`, sonst `null` (für alle). Nach dem internen
 * Namen, nicht nach der Nummer (je Gemeinde verschieden) und nicht nach dem deutschen Namen.
 */
export function geschlechtDerZielgruppe(z: Zielgruppe | null): 1 | 2 | null {
  // Gemessen 14.12.2026: ChurchTools gibt den Zielgruppen feste interne Namen (everyone, men, women, singles, students,
  // juveniles, kids); die deutschen Namen sind nur Übersetzung und können je Gemeinde abweichen.
  if (z?.name === 'men') return 1;
  if (z?.name === 'women') return 2;
  return null;
}

/** Liegt das Alter in der Gruppe? Eine fehlende Grenze ist offen. */
function imAlter(g: Altersgruppe, alter: number): boolean {
  return (g.start === null || alter >= g.start) && (g.end === null || alter <= g.end);
}

/**
 * **Passt die Person?** Geschlecht UND Alter müssen passen; was unbekannt ist, passt. `beginn` = erster Tag der
 * Veranstaltung (`JJJJ-MM-TT`), `null` ohne Termin.
 */
export function passtPerson(
  regel: FuerWenRegel,
  beginn: string | null,
  person: PersonDaten,
): boolean {
  const verlangt = geschlechtDerZielgruppe(regel.zielgruppe);
  if (verlangt !== null && (person.sexId === 1 || person.sexId === 2) && person.sexId !== verlangt)
    return false;
  if (regel.altersgruppen.length > 0 && beginn && person.geburt) {
    const alter = alterAm(person.geburt, beginn);
    if (alter !== null && !regel.altersgruppen.some((g) => imAlter(g, alter))) return false;
  }
  return true;
}

/** „Ada“, „Ada und Ben“, „Ada, Ben und Cleo“. */
export function aufzaehlung(namen: readonly string[]): string {
  if (namen.length <= 1) return namen[0] ?? '';
  return `${namen.slice(0, -1).join(', ')} und ${namen[namen.length - 1]}`;
}

/** Eine Person, wie die Veranstaltungs-Regel sie braucht (die `AnmeldePerson` der Seite „Anmelden“ erfüllt das). */
export interface PersonFuerRegel {
  vorname: string;
  sexId?: number | null;
  geburtstag?: string | null;
  /** Nur Personen, die noch nicht dabei sind (`NOT_CLICKED`), zählen; ohne Angabe zählt jede. */
  stand?: string;
}

export interface VeranstaltungPasst {
  /** Passt mindestens eine anmeldbare Person? Ohne anmeldbare Person: ja (nichts zu beurteilen, wie bisher). */
  passt: boolean;
  /**
   * Das Etikett „passt für Ada“ / „passt für Ada und Ben“ – nur bei einer Veranstaltung mit Einschränkung und mindestens
   * einer passenden Person; sonst `null` (für alle gibt es nichts zu sagen, passt niemand, steht sie unter „Weitere“).
   */
  etikett: string | null;
}

/** **Die Veranstaltung als Ganzes**: passt, wenn mindestens eine anmeldbare Person passt (E104). */
export function veranstaltungPasst(
  regel: FuerWenRegel,
  beginn: string | null,
  personen: readonly PersonFuerRegel[],
): VeranstaltungPasst {
  const frei = personen.filter((p) => p.stand === undefined || p.stand === 'NOT_CLICKED');
  if (frei.length === 0) return { passt: true, etikett: null };
  const passende = frei.filter((p) =>
    passtPerson(regel, beginn, { sexId: p.sexId, geburt: p.geburtstag }),
  );
  return {
    passt: passende.length > 0,
    etikett:
      passende.length > 0 && !fuerAlle(regel)
        ? `passt für ${aufzaehlung(passende.map((p) => p.vorname))}`
        : null,
  };
}

/** Eine Altersgruppe als Text: „0–12 Jahre“, „ab 18 Jahren“, „bis 12 Jahre“. Der Name aus CT („0-12“) bleibt maßgeblich, wenn Grenzen fehlen. */
export function altersgruppeText(g: Altersgruppe): string {
  if (g.start !== null && g.end !== null) return `${g.start}–${g.end} Jahre`;
  if (g.start !== null) return `ab ${g.start} Jahren`;
  if (g.end !== null) return `bis ${g.end} Jahre`;
  return g.name;
}

/**
 * **Die Regel in einem Satz** für Karte und Liste: „Frauen“, „11–13 Jahre“, „Frauen · 11–13 Jahre“. `null`, wenn weder
 * Zielgruppe noch Altersgruppe eingestellt ist (die Karte sagt dann „Für alle“, die Liste nichts). Eine Zielgruppe wie
 * „Kinder“ steht mit, auch wenn sie niemanden ausschließt.
 */
export function fuerWenText(regel: FuerWenRegel): string | null {
  const teile: string[] = [];
  if (regel.zielgruppe) teile.push(regel.zielgruppe.nameTranslated);
  if (regel.altersgruppen.length > 0)
    teile.push(regel.altersgruppen.map(altersgruppeText).join(' oder '));
  return teile.length > 0 ? teile.join(' · ') : null;
}

// ── Einstellen (Karte „Für wen?“ in „Vorbereiten“) ───────────────────────────────────────────────────────────────────

/** Was an der ChurchTools-Gruppe eingestellt ist: die Nummer der Zielgruppe und die der Altersgruppen (`information`). */
export interface FuerWenWahl {
  zielgruppeId: number | null;
  altersgruppeIds: number[];
}

/** Nichts gewählt = für alle. */
export const NICHTS_GEWAEHLT: FuerWenWahl = { zielgruppeId: null, altersgruppeIds: [] };

/** **Die Wahl aus `information`** von `GET /groups/{id}` (`targetGroupId`, `ageGroupIds` – gemessen: flach lesbar). */
export function wahlAus(information: unknown): FuerWenWahl {
  const i = information as { targetGroupId?: unknown; ageGroupIds?: unknown } | null | undefined;
  const z = Number(i?.targetGroupId);
  const ids = Array.isArray(i?.ageGroupIds)
    ? (i.ageGroupIds as unknown[]).map(Number).filter((n) => Number.isInteger(n) && n > 0)
    : [];
  return {
    zielgruppeId: i?.targetGroupId !== null && Number.isInteger(z) && z > 0 ? z : null,
    altersgruppeIds: ids,
  };
}

/** Zwei Wahlen gleich? Die Reihenfolge der Altersgruppen zählt nicht (ChurchTools sortiert sie anders). */
export function gleicheWahl(a: FuerWenWahl, b: FuerWenWahl): boolean {
  const sortiert = (x: number[]) => [...x].sort((p, q) => p - q).join(',');
  return (
    a.zielgruppeId === b.zielgruppeId && sortiert(a.altersgruppeIds) === sortiert(b.altersgruppeIds)
  );
}

/** Was ChurchTools in den Stammdaten zur Auswahl anbietet. */
export interface FuerWenStammdaten {
  zielgruppen: Zielgruppe[];
  altersgruppen: Altersgruppe[];
}

/**
 * **Die Stammdaten lesen** – defensiv: Eine fehlende oder kaputte Liste ist leer, kaputte Zeilen fallen weg. Zwei Listen,
 * gemessen 14.12.2026: `GET /group/targetgroups` (`{id, name, nameTranslated, sortKey}`) und `GET /group/agegroups`
 * (zusätzlich `start`, `end`).
 */
export function stammdatenAus(zielgruppen: unknown, altersgruppen: unknown): FuerWenStammdaten {
  const z: Zielgruppe[] = [];
  if (Array.isArray(zielgruppen))
    for (const x of zielgruppen as unknown[]) {
      const g = zielgruppeAus(x);
      if (g) z.push(g);
    }
  return { zielgruppen: z, altersgruppen: altersgruppenAus(altersgruppen) };
}
