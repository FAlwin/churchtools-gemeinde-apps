/**
 * **Rechte an Gruppenrollen** (`/permissions/group_role/{rolle}`) – der gemeinsame Baustein für alle Erweiterungen, die beim
 * Einrichten Rechte an die Rollen einer Gruppe vergeben: Protokolle (S2) und Website (W3b-1). Bis 20.11.2026 stand er
 * mitten in `shared/protokolle/einrichten.ts`; die Website hätte ihn sonst ein zweites Mal nachgebaut (Regel-Dopplung).
 *
 * **Was hier steht (die Mechanik, nicht die Stufen):** das Recht als Wert (`Recht`), Lesen der Zeilen, der Rumpf für `PUT`/
 * `DELETE`, die Nummern der Daten-Rechte eines Moduls aus `/permissions/definitions`, „wer darf setzen“, **Soll gegen Ist**
 * (setzen, entziehen, nachschieben) und der Ablauf dazu mit Nachlesen. **Was nicht:** welche Rechte eine Stufe bedeutet
 * (`sollRechte` je Erweiterung) und **welche Kategorien der Erweiterung gehören** – das kommt als `verwaltet` herein.
 *
 * **Bewusst nicht hier:** die Rechte an **Gruppenart-Rollen** (`group_type_role`, `shared/ct/gruppenart.ts`) – dort wird
 * nur ergänzt, nie entzogen, und der Schlüssel kennt keine Rolle; die Nummern-Suche (`modulRechtAus`), der Schlüssel
 * (`rechtSchluessel`) und das Lesen der Zeilen (`rechteAus`) kommen von dort und werden hier benutzt, nicht ein zweites Mal
 * geschrieben.
 *
 * Gemessen (16.10. und S0 am 22.10.2026, Protokolle):
 * - Rechte hängen an „Rolle X in Gruppe Y“ (`group_role`, ID aus `GET /groups/{id}/roles` → `id`) und folgen Rollenwechseln
 *   sofort. **Setzen darf nur ein Admin** (`churchcore: administer persons`); ein Mitglied bekommt 403.
 * - Die Nummern der Rechte sind **je Modul verschieden** → aus `GET /permissions/definitions` nach Schlüssel.
 * - `PUT` **ergänzt nur**; entzogen wird per `DELETE {authId, dataId}`. Ein entzogenes Recht wirkt weiter, **bis irgendein
 *   `PUT` folgt** → nach dem Entziehen ein vorhandenes Recht erneut setzen (`nachschieben`). Der Zwischenspeicher gilt für
 *   alle Rollen: ein `PUT` an einer **anderen** Rolle leert ihn ebenso sofort (gemessen S2-1, 22.10.2026).
 * - Ein `204` ist kein Beleg (Lehre vom 11.08.2026) – darum liest `rechteAusrichten` nach.
 */
import { ctId } from './ctId';
import {
  ALLE_DATEN,
  entzogenText,
  modulRechtAus,
  rechteAus as zeilenLesen,
  rechtSchluessel as schluesselOhneRolle,
  type RechtRoh,
} from './gruppenart';
import type { ModulPort } from './modulDaten';

export interface Recht {
  /** `group_role`-ID (Rolle in genau dieser Gruppe). */
  rolle: number;
  authId: number;
  /** Kategorie- bzw. Kalender-ID; `null` bei Rechten ohne Daten (z. B. „versteckte Gruppe sehen“). */
  dataId: number | null;
}

/** Eindeutiger Schlüssel eines Rechts an einer Rolle – der Schlüssel ohne Rolle aus `gruppenart.ts`, mit der Rolle davor. */
export const rechtSchluessel = (r: Recht): string => `${r.rolle}:${schluesselOhneRolle(r)}`;

/** Die Nummern der Rechte, die jedes Modul mit Speicher hat (Kategorien und Daten, je Modul verschieden). */
export interface DatenRechteNummern {
  /** Das Modul überhaupt sehen (Menüpunkt) – ohne Daten. */
  modulSehen: number;
  kategorieSehen: number;
  datenSehen: number;
  datenAnlegen: number;
  datenAendern: number;
  datenLoeschen: number;
}

/** Wie die Daten-Rechte in den Rechte-Definitionen von ChurchTools heißen – so stehen sie auch in den Anleitungen. */
export const DATEN_RECHT_SCHLUESSEL: Record<keyof DatenRechteNummern, string> = {
  modulSehen: 'view',
  kategorieSehen: 'view custom category',
  datenSehen: 'view custom data',
  datenAnlegen: 'create custom data',
  datenAendern: 'edit custom data',
  datenLoeschen: 'delete custom data',
};

/**
 * Die Nummern aus `GET /permissions/definitions` (ausgepackt). `null`, wenn ein Recht fehlt – dann ist das Modul nicht
 * (richtig) installiert, und es wird nichts gesetzt.
 */
export function datenRechteNummernAus(
  definitionen: unknown,
  modulKuerzel: string,
): DatenRechteNummern | null {
  const n = Object.fromEntries(
    Object.entries(DATEN_RECHT_SCHLUESSEL).map(([name, schluessel]) => [
      name,
      modulRechtAus(definitionen, modulKuerzel, schluessel),
    ]),
  );
  return Object.values(n).every((v) => v !== null) ? (n as unknown as DatenRechteNummern) : null;
}

/** Ist das ein Daten-Recht (Kategorie sehen, Daten sehen/anlegen/ändern/löschen) an einer der `kategorien`? */
export function istDatenRechtAn(
  r: Recht,
  n: DatenRechteNummern,
  kategorien: ReadonlySet<number>,
): boolean {
  const datenRechte = [
    n.kategorieSehen,
    n.datenSehen,
    n.datenAnlegen,
    n.datenAendern,
    n.datenLoeschen,
  ];
  return datenRechte.includes(r.authId) && r.dataId !== null && kategorien.has(r.dataId);
}

const zeilenAus = (rolle: number, zeilen: unknown, entzogen: boolean): Recht[] =>
  (Array.isArray(zeilen) ? zeilenLesen(zeilen as RechtRoh[]) : [])
    .filter((z) => !z.untergruppen && z.entzogen === entzogen)
    .map(({ authId, dataId }) => ({ rolle, authId, dataId }));

/**
 * Rechte einer Rolle aus `GET /permissions/group_role/{rolle}` (ausgepackt). Mehrere `dataId` zu einem Recht kommen als
 * eigene Zeilen (gemessen 16.10.2026); fehlt `dataId`, gilt es ohne Daten. Nur, was in der Gruppe selbst gilt: Zeilen für die
 * Untergruppen sind ein anderes Recht – sie zählen nicht und werden auch nie entzogen.
 */
export const rechteAus = (rolle: number, zeilen: unknown): Recht[] =>
  zeilenAus(rolle, zeilen, false);

/** Was an der Rolle bewusst **entzogen** ist. Ein `PUT` würde das überschreiben (gemessen 29.12.2026) – also nie setzen. */
export const entzogeneAus = (rolle: number, zeilen: unknown): Recht[] =>
  zeilenAus(rolle, zeilen, true);

/** Die Meldung, wenn `rechteAusrichten` etwas Entzogenes stehen ließ – mit den Rollen, damit man die Stelle in ChurchTools findet. */
export function entzogenMeldung(
  entzogen: readonly Recht[],
  rollen: readonly { id: number; name: string }[],
): string {
  const namen = [...new Set(entzogen.map((r) => r.rolle))].map(
    (id) => `„${rollen.find((r) => r.id === id)?.name ?? `Rolle ${id}`}“`,
  );
  const zahl = entzogen.length;
  return entzogenText(
    `${zahl === 1 ? 'ein Recht' : `${zahl} Rechte`} von ${namen.join(' und ')}`,
    zahl,
  );
}

/** Aus `rechte`, was laut `entzogen` entzogen ist – genau diese Auswahl oder „-- Alle --“. */
function davonEntzogen(rechte: readonly Recht[], entzogen: readonly Recht[]): Recht[] {
  const weg = new Set(entzogen.map(rechtSchluessel));
  return rechte.filter(
    (r) =>
      weg.has(rechtSchluessel(r)) ||
      (r.dataId !== null && weg.has(rechtSchluessel({ ...r, dataId: ALLE_DATEN }))),
  );
}

/** Der Rumpf für `PUT`/`DELETE /permissions/group_role/{rolle}`. */
export function rechtRumpf(r: Recht): { authId: number; dataId?: number[] } {
  return r.dataId === null ? { authId: r.authId } : { authId: r.authId, dataId: [r.dataId] };
}

/**
 * **„Darf Rechte vergeben“** („Berechtigungen verwalten“, `churchcore: administer persons`) – die EINE Regel für alle
 * Erweiterungen (#1111): Nur ein echtes `true` zählt. Bis 22.12.2026 lasen Organigramm und Anmeldungen dasselbe Recht über
 * `rechteAus(…).isAdmin`; das ist aber das **einstellbare** Admin-Recht der Musik-App (`ADMIN_PERMISSION`), eine andere Frage.
 *
 * Eine leere oder unlesbare Antwort ist hier „nein“. Wer das von „hat das Recht nicht“ unterscheiden muss (ein Aussetzer
 * von ChurchTools ist keine Absage), ruft **vorher** `rechteAntwortPruefen` (`./rechte`) – so Organigramm und Anmeldungen.
 */
export function darfVerwalten(globaleRechte: unknown): boolean {
  const cc = (globaleRechte as { churchcore?: Record<string, unknown> } | null)?.churchcore;
  return cc?.['administer persons'] === true;
}

/**
 * **Soll gegen Ist.** `ist` = alle Rechte der betroffenen Rollen heute. Entzogen wird nur, was `verwaltet` als „gehört uns“
 * erkennt (die Erweiterung sagt, welche Kategorien ihre sind) – alles andere, was von Hand gesetzt wurde, bleibt.
 *
 * `nachschieben`: ein Recht, das nach dem Entziehen erneut gesetzt wird, damit ChurchTools seinen Zwischenspeicher leert
 * (S0; welche Rolle, ist gleich – S2-1). `null`, wenn nichts entzogen wird. Bleibt nach dem Entziehen gar kein Recht
 * übrig, wird „Modul sehen“ (`modulSehen`) an die erste betroffene Rolle gesetzt: Das schadet nicht – ohne Kategorie-Rechte
 * sieht sie nichts – und wird nie entzogen.
 *
 * `entzogen`: was an den Rollen als entzogen steht. Es wird nicht gesetzt, auch nicht zum Nachschieben.
 */
export function rechteVergleichen(
  soll: readonly Recht[],
  ist: readonly Recht[],
  verwaltet: (r: Recht) => boolean,
  modulSehen: number,
  entzogen: readonly Recht[] = [],
): { setzen: Recht[]; entziehen: Recht[]; nachschieben: Recht | null } {
  const sollSet = new Set(soll.map(rechtSchluessel));
  const istSet = new Set(ist.map(rechtSchluessel));
  const gesperrt = new Set(davonEntzogen(soll, entzogen));
  const setzbar = soll.filter((r) => istSet.has(rechtSchluessel(r)) || !gesperrt.has(r));
  const setzen = setzbar.filter((r) => !istSet.has(rechtSchluessel(r)));
  const entziehen = ist.filter((r) => verwaltet(r) && !sollSet.has(rechtSchluessel(r)));
  const bleibt = [
    ...setzbar,
    ...ist.filter((r) => !entziehen.some((x) => rechtSchluessel(x) === rechtSchluessel(r))),
  ];
  if (!entziehen.length) return { setzen, entziehen, nachschieben: null };
  const ersatz: Recht = { rolle: entziehen[0].rolle, authId: modulSehen, dataId: null };
  const ersatzGeht = davonEntzogen([ersatz], entzogen).length === 0;
  return { setzen, entziehen, nachschieben: bleibt[0] ?? (ersatzGeht ? ersatz : null) };
}

/**
 * **Hat ChurchTools übernommen, was ausgerichtet werden sollte?** `nachher` = frisch gelesene Rechte der Rollen.
 * Geprüft wird das ganze Soll (nicht nur das gerade Gesetzte) und jeder Entzug. Leer heißt: übernommen – ein 204 allein ist
 * kein Beleg (Lehre vom 11.08.2026).
 */
export function abweichungen(
  soll: readonly Recht[],
  entzogen: readonly Recht[],
  nachher: readonly Recht[],
): { fehlt: Recht[]; nochDa: Recht[] } {
  const da = new Set(nachher.map(rechtSchluessel));
  return {
    fehlt: soll.filter((r) => !da.has(rechtSchluessel(r))),
    nochDa: entzogen.filter((r) => da.has(rechtSchluessel(r))),
  };
}

// ── Lesen und Schreiben bei ChurchTools ────────────────────────────────────────────────────────────────────────────

/**
 * Die Rechte dieser Rollen, frisch aus ChurchTools. Ein Fehler beim Lesen wird geworfen – **nie** als „keine Rechte“
 * ausgelegt (vorübergehend ist nicht leer): Sonst würde das Ausrichten alles „fehlende“ neu setzen oder ein Nachlesen
 * einen Fehlschlag verschweigen.
 */
export async function rechteDerRollen(
  port: Pick<ModulPort, 'daten'>,
  rollen: readonly number[],
): Promise<Recht[]> {
  return (await standDerRollen(port, rollen)).ist;
}

/** Dasselbe samt dem, was an den Rollen entzogen ist. */
async function standDerRollen(
  port: Pick<ModulPort, 'daten'>,
  rollen: readonly number[],
): Promise<{ ist: Recht[]; entzogen: Recht[] }> {
  const listen = await Promise.all(
    rollen.map(async (r) => {
      const zeilen = await port.daten<unknown>(`/permissions/group_role/${r}`);
      return { ist: rechteAus(r, zeilen), entzogen: entzogeneAus(r, zeilen) };
    }),
  );
  return {
    ist: listen.flatMap((l) => l.ist),
    entzogen: listen.flatMap((l) => l.entzogen),
  };
}

/** Ein Recht an einer Rolle setzen (`PUT`) oder entziehen (`DELETE`). */
export async function rechtSchreiben(
  port: Pick<ModulPort, 'schreibe'>,
  methode: 'PUT' | 'DELETE',
  r: Recht,
  verweigert: string,
): Promise<void> {
  await port.schreibe(`/permissions/group_role/${r.rolle}`, {
    method: methode,
    json: rechtRumpf(r),
    verweigert,
  });
}

/** Was `rechteAusrichten` getan hat – und was beim Nachlesen noch abweicht (leer = ChurchTools hat alles übernommen). */
export interface Ausgerichtet {
  plan: { setzen: Recht[]; entziehen: Recht[]; nachschieben: Recht | null };
  fehlt: Recht[];
  nochDa: Recht[];
  /** Gehört zum Soll, ist in ChurchTools aber bewusst entzogen und blieb darum, wie es ist. Der Aufrufer **sagt** das. */
  entzogen: Recht[];
}

/**
 * **Die Rechte der Rollen auf das Soll bringen – jeder Schritt nachgelesen.** Reihenfolge: Ist lesen → setzen → entziehen →
 * nachschieben (sonst wirkt ein Entzug weiter) → nachlesen. Erneut aufrufen ist gefahrlos (Soll gegen Ist), auch nach einem
 * Abbruch mittendrin.
 *
 * Ein Fehler bei einem Schreibaufruf **bricht ab und wird geworfen** – nichts wird zurückgenommen (vorübergehend ist nicht
 * ungültig: Was gesetzt ist, bleibt; der nächste Versuch ergänzt den Rest). Ob ChurchTools das Gesetzte wirklich übernommen
 * hat, steht danach in `fehlt`/`nochDa`; **der Aufrufer wirft daraus seine `NichtUebernommen`-Meldung** (die Fehlerklassen
 * der Oberfläche gehören nicht in `shared/`).
 *
 * `rollen`: **alle** Rollen, deren Rechte gelesen werden – auch eine, die heute nicht mehr im Soll steht (ihr Entzug gehört
 * dazu).
 */
export async function rechteAusrichten(
  port: Pick<ModulPort, 'daten' | 'schreibe'>,
  a: {
    rollen: readonly number[];
    soll: readonly Recht[];
    /** Was der Erweiterung gehört und deshalb entzogen werden darf. */
    verwaltet: (r: Recht) => boolean;
    modulSehen: number;
    /** Meldung bei fehlendem Recht (ChurchTools 401/403 beim Schreiben). */
    verweigert: string;
  },
): Promise<Ausgerichtet> {
  const vorher = await standDerRollen(port, a.rollen);
  const plan = rechteVergleichen(a.soll, vorher.ist, a.verwaltet, a.modulSehen, vorher.entzogen);
  for (const r of plan.setzen) await rechtSchreiben(port, 'PUT', r, a.verweigert);
  for (const r of plan.entziehen) await rechtSchreiben(port, 'DELETE', r, a.verweigert);
  // Ohne dieses PUT wirkt ein Entzug unbestimmt lange weiter (S0, S2-1) – auch ein entzogenes Leserecht.
  if (plan.nachschieben) await rechtSchreiben(port, 'PUT', plan.nachschieben, a.verweigert);
  const nachher = await standDerRollen(port, a.rollen);
  const { fehlt, nochDa } = abweichungen(a.soll, plan.entziehen, nachher.ist);
  const entzogen = davonEntzogen(fehlt, nachher.entzogen);
  return { plan, fehlt: fehlt.filter((r) => !entzogen.includes(r)), nochDa, entzogen };
}

/** Eine Rolle der Gruppe, wie ChurchTools sie liefert (`GET /groups/{id}/roles`) – nur was hier zählt. */
export interface RolleRoh {
  id?: unknown;
  name?: unknown;
  nameTranslated?: unknown;
  isLeader?: unknown;
  isActive?: unknown;
  /** Die Rolle als Rolle der Gruppenart – so steht sie an den Mitgliedern (`GET /groups/{id}/members`). */
  groupTypeRoleId?: unknown;
}

/** Eine Rolle der Gruppe, wie die Oberfläche sie braucht. */
export interface GruppenRolle {
  /** `group_role`-ID – daran hängen die Rechte. */
  id: number;
  name: string;
  /** Leiter-Kennzeichen in ChurchTools (Leiter, Co-Leiter) – Grundlage der Vorbelegung „Leitung“. */
  leitung: boolean;
}

/** Alle Rollen der Gruppe, wie ChurchTools sie liefert (auch inaktive) – für die Oberfläche und fürs Einrichten. */
export function rollenLesen(
  port: Pick<ModulPort, 'daten'>,
  gruppe: number,
): Promise<RolleRoh[] | null> {
  return port.daten<RolleRoh[] | null>(`/groups/${gruppe}/roles`);
}

/** Die **aktiven** Rollen als Auswahl für die Oberfläche (inaktive Rollen gibt es dort nicht). Zeilen ohne ID fallen weg. */
export function gruppenRollenAus(roh: readonly RolleRoh[] | null): GruppenRolle[] {
  return (roh ?? []).flatMap((r) => {
    const id = ctId(r.id);
    if (id === null || r.isActive === false) return [];
    const name = [r.nameTranslated, r.name].find((t) => typeof t === 'string' && t !== '');
    return [
      { id, name: typeof name === 'string' ? name : `Rolle ${id}`, leitung: r.isLeader === true },
    ];
  });
}

/** Die `group_role`-IDs aus `GET /groups/{id}/roles` – Zeilen ohne lesbare ID fallen weg (auch inaktive Rollen: ihre Rechte gehören mit gelesen). */
export function rollenIdsAus(rollen: readonly { id?: unknown }[] | null): number[] {
  return (rollen ?? []).map((r) => ctId(r.id)).filter((x): x is number => x !== null);
}
