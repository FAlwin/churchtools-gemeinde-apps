/**
 * **Die Angaben je Person einer Nachweis-Art im Datenspeicher** (N5a, Entscheidungen E72/E73, Messung M16 vom 09.12.2026) –
 * „Eingesehen am“, „Ausgestellt am“ und „Ergebnis“. Bis N4 standen sie in drei Gruppenfeldern der Nachweis-Gruppe
 * (`NACHWEIS_FELDER`). ChurchTools behält aber **jeden Wert, der je in einem Gruppenfeld stand, dauerhaft im Verlauf** von
 * Gruppe und Person (Klartext, nicht löschbar) – das widerspricht der Löschpflicht nach § 72a Abs. 5 SGB VIII. Im Datenspeicher
 * der Erweiterung gibt es keinen Verlauf; ein gelöschter Wert ist weg.
 *
 * - **Kategorie** je Nachweis-Art: `nachweis-angaben-<Gruppe>` (`nachweisAngabenKategorie`).
 * - **Ein Wert je Person:** `{"v":1,"person":<Nr>,"eingesehen":"JJJJ-MM-TT"|null,"ausgestellt":…|null,"ergebnis":"ohne"|"eintrag"|null}`.
 *   Lesen ist nachsichtig (`angabenAusWert`: ein Wert, der nicht passt, zählt nicht – nie eine Ausnahme), bei doppelten Werten
 *   derselben Person gilt der mit der **höchsten Nummer** (ChurchTools nennt am Wert kein Änderungsdatum; geschrieben wird
 *   immer in diesen, `angabenJePerson`), beim nächsten Schreiben fallen die übrigen weg.
 * - **Rechte** (`nachweisAngabenRechte`): Kategorie sehen, Daten sehen/anlegen/ändern/löschen **nur an dieser Kategorie** und
 *   **nur an die Gruppenrolle der Leitung dieser Nachweis-Gruppe** (`group_role`) – nicht an die Gruppenart-Rolle „Leiter“.
 *   So sieht eine Vertrauensperson nur die Angaben ihrer Art; wechseln die Vertrauenspersonen, ziehen die Rechte mit (gemessen
 *   M16: Leiter legt an, liest, ändert, löscht; wer nicht leitet, bekommt 403).
 *
 * **Vorübergehend ist nicht leer:** Netz, Drosselung und 5xx werfen. „Nicht lesbar“ (Kategorie fehlt oder nicht sichtbar, kein
 * Recht) ist ein eigener Ausgang – der Aufrufer zeigt dann die Personen nicht, statt jedem „keine Angaben“ zu bescheinigen.
 * **Geschrieben wird immer mit Nachlesen:** ein 200/201 ist kein Beleg (Lehre vom 11.08.2026).
 */
import {
  GruppenartFehler,
  listeHolen,
  rechteErgaenzenAn,
  type CtPort,
  type SollRecht,
} from '../ct/gruppenart';
import { ctId } from '../ct/ctId';
import {
  kategorieAusListe,
  kategorieSicherstellen,
  kategorienLesen,
  kategorieSuchen,
  modulSuchen,
  wertAendern,
  wertAnlegen,
  wertLoeschen,
  werteLesen,
  type KategorieAngabe,
  type ModulPort,
  type Wert,
} from '../ct/modulDaten';
import type { DatenRechteNummern } from '../ct/rollenRechte';
import { datenRechteLesen } from './nachweisStandAblage';
import type { NachweisErgebnisWert } from './nachweisStand';

const FASSUNG = 1;
const ISO_TAG = /^\d{4}-\d{2}-\d{2}$/;

/** Die drei Angaben, wie sie auf der Seite heißen (Nachfolger der Namen der Gruppenfelder `NACHWEIS_FELDER`). */
export const NACHWEIS_ANGABEN_NAMEN = ['Eingesehen am', 'Ausgestellt am', 'Ergebnis'] as const;

/** Die Angaben EINER Person zu EINER Nachweis-Art. */
export interface NachweisAngaben {
  person: number;
  /** `YYYY-MM-DD` oder `null`. */
  eingesehen: string | null;
  ausgestellt: string | null;
  ergebnis: NachweisErgebnisWert;
}

/** Das Kürzel der Kategorie einer Art beginnt so; dahinter die Nummer der Nachweis-Gruppe. */
export const NACHWEIS_ANGABEN_KUERZEL_PRAEFIX = 'nachweis-angaben-';

/** Das Kürzel der Kategorie einer Art (`gruppe` = Nummer der Nachweis-Gruppe). */
export const nachweisAngabenKuerzel = (gruppe: number): string =>
  `${NACHWEIS_ANGABEN_KUERZEL_PRAEFIX}${gruppe}`;

/** Die Kategorie einer Art, wie die Erweiterung sie anlegt. */
export const nachweisAngabenKategorie = (gruppe: number, artName: string): KategorieAngabe => ({
  kuerzel: nachweisAngabenKuerzel(gruppe),
  name: `Nachweis-Angaben: ${artName.trim()}`,
  beschreibung: `Von der Erweiterung „Anmeldungen“ angelegt: Eingesehen am, Ausgestellt am und Ergebnis je Person dieser Nachweis-Art (Gruppe ${gruppe}) – bitte nicht löschen.`,
});

// ── Der Wert je Person ──────────────────────────────────────────────────────────────────────────────────────────

/** **Der Wert für eine Person** – feste Reihenfolge der Schlüssel, damit gleiche Angaben gleicher Text sind. */
export function angabenWert(a: NachweisAngaben): string {
  return JSON.stringify({
    v: FASSUNG,
    person: a.person,
    eingesehen: a.eingesehen,
    ausgestellt: a.ausgestellt,
    ergebnis: a.ergebnis,
  });
}

const tagOderNull = (x: unknown): string | null =>
  typeof x === 'string' && ISO_TAG.test(x) ? x : null;

/**
 * Ein Wert als Angaben – `null`, wenn er nicht von uns ist (kein JSON, keine Fassung 1, keine Person). Einzelne Angaben, die
 * nicht passen (kein Datum, unbekanntes Ergebnis), zählen als „nicht angegeben“: Der Wert bleibt der Person zugeordnet, damit
 * ihn das nächste Schreiben überschreibt, statt einen zweiten daneben zu legen.
 */
export function angabenAusWert(w: Wert): NachweisAngaben | null {
  try {
    const roh = JSON.parse(w.value) as Record<string, unknown> | null;
    if (!roh || typeof roh !== 'object' || roh.v !== FASSUNG) return null;
    const person = ctId(roh.person);
    if (person === null) return null;
    return {
      person,
      eingesehen: tagOderNull(roh.eingesehen),
      ausgestellt: tagOderNull(roh.ausgestellt),
      ergebnis: roh.ergebnis === 'ohne' || roh.ergebnis === 'eintrag' ? roh.ergebnis : null,
    };
  } catch {
    return null;
  }
}

/** Gleiche Angaben? (Zum Vergleichen nach dem Nachlesen.) */
export const gleicheAngaben = (a: NachweisAngaben, b: NachweisAngaben): boolean =>
  a.person === b.person &&
  a.eingesehen === b.eingesehen &&
  a.ausgestellt === b.ausgestellt &&
  a.ergebnis === b.ergebnis;

/**
 * **Die Angaben je Person aus den Werten einer Kategorie** – die eine Regel für Lesen und Schreiben: Werte, die nicht von uns
 * sind, fallen weg; hat eine Person mehrere, gilt der mit der höchsten Nummer, die anderen stehen in `ueberzaehlig`.
 */
export function angabenJePerson(werte: readonly Wert[]): {
  angaben: Map<number, { angaben: NachweisAngaben; wert: Wert }>;
  ueberzaehlig: { person: number; wert: Wert }[];
} {
  const angaben = new Map<number, { angaben: NachweisAngaben; wert: Wert }>();
  const ueberzaehlig: { person: number; wert: Wert }[] = [];
  for (const wert of [...werte].sort((a, b) => b.id - a.id)) {
    const a = angabenAusWert(wert);
    if (!a) continue;
    if (angaben.has(a.person)) ueberzaehlig.push({ person: a.person, wert });
    else angaben.set(a.person, { angaben: a, wert });
  }
  return { angaben, ueberzaehlig };
}

// ── Lesen ───────────────────────────────────────────────────────────────────────────────────────────────────────

/**
 * - `gelesen`: die Angaben je Person (leer, wenn noch niemand etwas festgehalten hat),
 * - `nichtLesbar`: die Kategorie ist nicht zu sehen (fehlt noch, oder kein Recht – ohne „Kategorie sehen“ ist beides nicht zu
 *   unterscheiden, gemessen M8) oder die Werte sind nicht freigegeben.
 *
 * Alles andere (Netz, Drosselung, 5xx) wirft.
 */
export type AngabenGelesen =
  | { art: 'gelesen'; angaben: Map<number, NachweisAngaben> }
  | { art: 'nichtLesbar' };

/** **Die Angaben aller Personen einer Art** (`gruppe` = Nummer der Nachweis-Gruppe). Schreibt nie. */
export async function nachweisAngabenLesen(
  p: ModulPort,
  modul: number,
  gruppe: number,
): Promise<AngabenGelesen> {
  try {
    const kategorie = await kategorieSuchen(p, modul, nachweisAngabenKuerzel(gruppe));
    if (kategorie === null) return { art: 'nichtLesbar' };
    const { angaben } = angabenJePerson(await werteLesen(p, modul, kategorie));
    return { art: 'gelesen', angaben: new Map([...angaben].map(([id, x]) => [id, x.angaben])) };
  } catch (e) {
    if (p.istKeinRecht(e)) return { art: 'nichtLesbar' };
    throw e;
  }
}

// ── Schreiben ───────────────────────────────────────────────────────────────────────────────────────────────────

/**
 * **Die Angaben einer Person festhalten** – lesen, anlegen oder ändern, **danach nachlesen**: Steht dort nicht genau das, was
 * geschrieben wurde, wirft sie `fehler(502)` und der Aufrufer macht nicht weiter. Erst danach fallen doppelte Werte derselben
 * Person weg (`wertLoeschen`; „schon weg“ ist kein Fehler). Fehlt die Kategorie, ist die Ablage nicht eingerichtet (das macht
 * ein Admin beim Speichern der Art bzw. beim Öffnen der Seite) – `fehler(409)`.
 */
export async function nachweisAngabenSchreiben(
  p: ModulPort,
  modul: number,
  gruppe: number,
  neu: NachweisAngaben,
  verweigert: string,
): Promise<void> {
  const kategorie = await kategorieSuchen(p, modul, nachweisAngabenKuerzel(gruppe));
  if (kategorie === null)
    throw p.fehler(
      409,
      'Die Ablage für die Angaben dieser Nachweis-Art ist noch nicht eingerichtet (oder für dich nicht sichtbar). Bitte eine Person mit „Berechtigungen verwalten“ die Seite „Nachweise“ öffnen lassen.',
    );
  const da = angabenJePerson(await werteLesen(p, modul, kategorie)).angaben.get(neu.person);
  const text = angabenWert(neu);
  if (!da || da.wert.value !== text) {
    if (da) await wertAendern(p, modul, kategorie, da.wert.id, text, verweigert);
    else await wertAnlegen(p, modul, kategorie, text, verweigert);
  }
  const nachher = angabenJePerson(await werteLesen(p, modul, kategorie));
  const steht = nachher.angaben.get(neu.person);
  if (!steht || !gleicheAngaben(steht.angaben, neu))
    throw p.fehler(
      502,
      'ChurchTools hat die Angaben nicht übernommen. Bitte noch einmal versuchen.',
    );
  for (const d of nachher.ueberzaehlig)
    if (d.person === neu.person) await wertLoeschen(p, modul, kategorie, d.wert.id, verweigert);
}

// ── Einrichten (Admin) ──────────────────────────────────────────────────────────────────────────────────────────

/** Die Rechte an der Kategorie einer Art: sehen (Kategorie + Daten) und anlegen, ändern, löschen – nur an dieser Kategorie. */
export function nachweisAngabenRechte(
  n: DatenRechteNummern,
  kategorie: number,
  artName: string,
): SollRecht[] {
  const was = `Angaben „${artName.trim()}“`;
  return [
    { authId: n.kategorieSehen, name: `Kategorie ${was} sehen`, dataId: kategorie },
    { authId: n.datenSehen, name: `Daten ${was} sehen`, dataId: kategorie },
    { authId: n.datenAnlegen, name: `Daten ${was} anlegen`, dataId: kategorie },
    { authId: n.datenAendern, name: `Daten ${was} ändern`, dataId: kategorie },
    { authId: n.datenLoeschen, name: `Daten ${was} löschen`, dataId: kategorie },
  ];
}

/**
 * **Die Gruppenrolle der Leitung einer Nachweis-Gruppe** (`group_role`, Nummer IN der Gruppe – nicht die der Gruppenart):
 * die Rolle aus `GET /groups/{id}/roles`, die zur Leiter-Rolle der Gruppenart gehört (`groupTypeRoleId`). Es muss genau eine
 * geben – sonst wirft sie `anders`, statt Rechte an eine geratene Rolle zu hängen.
 */
export async function leiterGruppenRolle(
  ct: CtPort,
  gruppe: number,
  leiterRolle: number,
): Promise<number> {
  const rollen = await listeHolen<{ id?: unknown; groupTypeRoleId?: unknown }>(
    ct,
    `/groups/${gruppe}/roles`,
    `Die Rollen der Nachweis-Gruppe ${gruppe}`,
  );
  const leiter = rollen.filter((r) => ctId(r.groupTypeRoleId) === leiterRolle);
  const id = leiter.length === 1 ? ctId(leiter[0].id) : null;
  if (id === null)
    throw new GruppenartFehler(
      'anders',
      `In der Nachweis-Gruppe ${gruppe} ließ sich die Rolle der Vertrauenspersonen nicht eindeutig finden (${leiter.length} Treffer). Bitte die Rollen der Gruppe in ChurchTools ansehen.`,
      '',
    );
  return id;
}

/**
 * **Kategorie anlegen und Rechte ergänzen – je Nachweis-Art** (nur mit „Berechtigungen verwalten“). Wiederholbar: legt nur an,
 * was fehlt, entzieht nie etwas, liest jedes Ziel nach (`rechteErgaenzenAn`). Modul, Rechte-Nummern und Kategorienliste werden
 * einmal gelesen, nicht je Art (429-Lehre). Wirft beim ersten Fehler; ein zweiter Lauf macht weiter, wo es fehlt.
 */
export async function nachweisAngabenSichern(
  ct: CtPort,
  modul: ModulPort,
  arten: readonly { gruppe: number; name: string }[],
  leiterRolle: number,
  verweigert: string,
): Promise<{ gruppe: number; kategorie: number; rolle: number }[]> {
  if (arten.length === 0) return [];
  const modulId = await modulSuchen(modul, 'Die Erweiterung „Anmeldungen“');
  const n = await datenRechteLesen(ct);
  const bekannt = await kategorienLesen(modul, modulId);
  const ergebnis: { gruppe: number; kategorie: number; rolle: number }[] = [];
  for (const a of arten) {
    const k = nachweisAngabenKategorie(a.gruppe, a.name);
    const kategorie =
      kategorieAusListe(bekannt, k.kuerzel) ??
      (await kategorieSicherstellen(modul, modulId, k, verweigert));
    const rolle = await leiterGruppenRolle(ct, a.gruppe, leiterRolle);
    await rechteErgaenzenAn(
      ct,
      { art: 'group_role', id: rolle },
      nachweisAngabenRechte(n, kategorie, a.name),
      `der Vertrauenspersonen von „Nachweis: ${a.name.trim()}“`,
    );
    ergebnis.push({ gruppe: a.gruppe, kategorie, rolle });
  }
  return ergebnis;
}
