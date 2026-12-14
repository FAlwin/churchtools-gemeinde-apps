/**
 * **Eigene Vorlagen für neue Veranstaltungen** (A5, Entscheidung Alwin: ein FESTER ABZUG im Speicher der Erweiterung,
 * für alle Gruppen sichtbar). Eine Veranstaltung wird mit „Als Vorlage speichern“ (⋯-Menü) zur Vorlage; „Neue
 * Veranstaltung“ bietet sie unter „Eure Vorlagen“ an. Danach sind Vorlage und Veranstaltung unabhängig – ändert sich
 * die eine, bleibt die andere, wie sie ist.
 *
 * - **Abzug = Startwerte** (`alsVorlage`): EINE Funktion entscheidet je Feld von `OeffentlicheEinstellungen`, was bleibt
 *   und was zurückgesetzt wird (Termin, Feldnummern aus ChurchTools, Kontakt, Zähler der Belegung …). Ein Test verlangt,
 *   dass über jedes neue Feld hier ausdrücklich entschieden wird.
 * - **Ablage** (gemessen M8, `nachweisStandAblage.ts`): Kategorie `VORLAGEN_KATEGORIE`, je Vorlage EIN Wert mit JSON
 *   `{art, fassung, name, beschreibung, gruppe, gespeichert, von?, plaetze?, einstellungen}` (`einstellungen` = der
 *   gepackte Code wie in der Gruppen-Beschreibung). Passt es nicht in einen Wert (`MAX_ZEICHEN`), wirft `VorlageZuGross` – nie still gekürzt.
 * - **Plätze (A5c):** Die Zahl der Plätze und die Warteliste stehen nicht in den Einstellungen, sondern an der
 *   ChurchTools-Gruppe – darum ein eigenes, freiwilliges Feld `plaetze` (`VorlagenPlaetze`) NEBEN den Einstellungen. Nicht
 *   dabei: der Anmeldezeitraum (hängt am Datum). Werte ohne das Feld und ungültige Angaben gelten als „keine Angabe“ (die
 *   neue Veranstaltung beginnt dann wie bisher unbegrenzt, ohne Warteliste). Gesetzt wird beim Anlegen (`plaetzeUebernehmen`
 *   in der Erweiterung).
 * - **Lesen:** Kaputtes oder Fremdes in der Kategorie wird übersprungen. „Nicht lesbar“ (kein Recht, Kategorie unsichtbar)
 *   ist ein eigener Ausgang – und heißt nur „keine eigenen Vorlagen“. Netz, Drosselung und 5xx WERFEN (vorübergehend ist
 *   nicht „keine Vorlagen“).
 * - **Speichern:** nur eine vorhandene Kategorie (die richtet ein Admin ein, `vorlagenAblageSichern`); gleicher Name
 *   ersetzt; danach nachgelesen – ein 201 ist kein Beleg.
 * - **Einrichten (Admin, „Berechtigungen verwalten“):** Kategorie anlegen, den Trägern von „Anmeldungen sehen“ die vier
 *   Rechte ergänzen (Kategorie sehen, Daten sehen, anlegen, ändern). Nur ergänzen, nie entziehen, nachgelesen.
 *   Löschen bekommt niemand eingeräumt.
 * - **Entfernen (A5b):** `vorlageEntfernen` löscht den Wert („schon weg“ = 404 ist kein Fehler, alles andere wirft); wer
 *   es darf, entscheidet `darfVorlageEntfernen`: die Person, die sie gespeichert hat (`von`), und wer in ChurchTools
 *   „Daten löschen“ an der Kategorie hat (Admins). Der Aufrufer liest danach NEU – ein Erfolgssignal ist kein Beleg.
 *   **Nur eine Regel der Oberfläche:** ChurchTools prüft beim Löschen eines Werts KEIN Löschrecht – wer „Daten ändern“
 *   an der Kategorie hat, kann per Schnittstelle jede Vorlage löschen (gemessen 11.12.2026: eine Person ohne Löschrecht
 *   löschte die Vorlage eines Admins, 204). Überschreiben konnte sie sie ohnehin schon; für Vorlagen hingenommen.
 */
import type { CtPort, SollRecht } from '../ct/gruppenart';
import {
  MAX_ZEICHEN,
  inhaltAus,
  kategorieSicherstellen,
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
import { datenRechteLesen, traegerRechteErgaenzen } from './nachweisStandAblage';
import { NACHWEIS_MODULRECHT } from './nachweise';
import { STANDARD_BEZAHLUNG } from './bezahlung';
import {
  einstellungenEntpacken,
  einstellungenPacken,
  type OeffentlicheEinstellungen,
} from './formular';
import type { PreisRegeln } from './preis';
import { kastenVon } from './teilnehmende';

/** Die Kategorie im Speicher der Erweiterung. */
export const VORLAGEN_KATEGORIE: KategorieAngabe = {
  kuerzel: 'anmeldungen-vorlagen',
  name: 'Vorlagen für Veranstaltungen',
  beschreibung: 'Von der Erweiterung „Anmeldungen“ angelegt – bitte nicht löschen.',
};

const ART = 'anmeldungen-vorlage';
const FASSUNG = 1;
const ISO_TAG = /^\d{4}-\d{2}-\d{2}$/;

/** Die Meldung, wenn Speichern nicht geht, weil die Ablage fehlt oder das Recht daran. */
export const VORLAGEN_NICHT_EINGERICHTET =
  'Vorlagen speichern ist in ChurchTools noch nicht eingerichtet. Ein Admin öffnet dazu einmal „Neue Veranstaltung“.';

// ── Der Abzug ────────────────────────────────────────────────────────────────────────────────────────────────────

/** Was `alsVorlage` mit einem Feld der Einstellungen macht – nur zum Nachlesen und für den Vollständigkeitstest. */
type Abzug =
  /** Bleibt, wie es ist. */
  | 'bleibt'
  /** Wird auf den Startwert zurückgesetzt (leer, `null`, `{}`). */
  | 'zurueck'
  /** Fällt weg (gehört zur Veranstaltung, nicht zur Vorlage). */
  | 'weg'
  /** Bleibt, aber ohne den gezählten Stand (Belegung). */
  | 'ohneZaehler';

/**
 * **Über jedes Feld der Einstellungen ist hier entschieden.** `Record<keyof …>`: Kommt ein Feld dazu, übersetzt `tsc`
 * nicht mehr, bis es hier steht; der Test `vorlagenAblage.test.ts` prüft dasselbe gegen das Schema (vitest typprüft nicht).
 */
export const ABZUG: Record<keyof OeffentlicheEinstellungen, Abzug> = {
  termin: 'zurueck',
  preis: 'ohneZaehler',
  formular: 'bleibt',
  gestaltung: 'bleibt',
  // Nummern der Gruppenfelder DIESER Veranstaltung in ChurchTools – die neue legt ihre eigenen an.
  ctFelder: 'zurueck',
  wer: 'bleibt',
  plaetze: 'bleibt',
  loeschfristMonate: 'bleibt',
  erinnerungTage: 'bleibt',
  // Nur Kennungen von Fragen und ein Text – keine Personen (`TeamMailEinstellung`).
  teamMail: 'bleibt',
  ersterSchritt: 'bleibt',
  terminVerschoben: 'weg',
  // Konto, Frist, Zahlarten bleiben; der Verwendungszweck trägt den Namen der Veranstaltung und wird zurückgesetzt.
  bezahlung: 'zurueck',
  // Die E-Mail-Adresse einer Person.
  kontakt: 'zurueck',
  preiseGeaendert: 'zurueck',
  druck: 'bleibt',
  tabelle: 'bleibt',
  ansichten: 'bleibt',
  nachweise: 'bleibt',
  // Nur zur Laufzeit, nie gespeichert.
  nachweisLage: 'weg',
  kopieVon: 'weg',
  // Gehört zur Gemeinde, nicht zur Vorlage – jede Veranstaltung bekommt sie beim Speichern neu (E113).
  formularAdresse: 'weg',
  // Ebenso die Einladungsgruppe der Gemeinde (E115) – jede Veranstaltung bekommt sie beim Speichern neu.
  einladungGruppe: 'weg',
  // Die Leitung gehört zur einzelnen Veranstaltung (R2-1) – jede schreibt sie beim Speichern aus ihren eigenen Mitgliedern.
  leitung: 'weg',
};

/** Der Preis mit dem Stand der Belegung auf 0 (`belegt` je Auswahl-Option zählt die Anmeldungen dieser Veranstaltung). */
function ohneBelegung(preis: PreisRegeln): PreisRegeln {
  return {
    ...preis,
    grundpreis: {
      ...preis.grundpreis,
      optionen: preis.grundpreis.optionen.map((o) => ({ ...o, belegt: 0 })),
    },
  };
}

/**
 * **Der Abzug einer Veranstaltung: ihre Startwerte als Vorlage** – die EINE Entscheidung, was mitkommt (`ABZUG`). Der
 * Verwendungszweck der Bezahlung wird beim Anlegen aus dem neuen Namen gesetzt.
 */
export function alsVorlage(e: OeffentlicheEinstellungen): OeffentlicheEinstellungen {
  const {
    terminVerschoben: _verschoben,
    nachweisLage: _lage,
    kopieVon: _kopie,
    formularAdresse: _adresse,
    einladungGruppe: _einladung,
    leitung: _leitung,
    ...rest
  } = e;
  return {
    ...rest,
    termin: null,
    preis: ohneBelegung(e.preis),
    ctFelder: {},
    bezahlung: { ...e.bezahlung, zweck: STANDARD_BEZAHLUNG.zweck },
    kontakt: '',
    preiseGeaendert: null,
  };
}

/**
 * **Die kurze Beschreibung** unter dem Namen: „Von <Gruppe> gespeichert · mehrere Personen, Preise nach Alter“. Die
 * Teilnehmenden kommen aus dem Baustein (`kastenVon`), „Preise nach Alter“ nur mit Altersstaffel.
 */
export function vorlagenBeschreibung(e: OeffentlicheEinstellungen, gruppe: string): string {
  const kasten = kastenVon(e.wer);
  const teilnehmende =
    kasten === 'weitere' ? 'mehrere Personen' : kasten === 'kinder' ? 'Kinder' : 'eine Person';
  const teile = [teilnehmende, ...(e.preis.alter.length > 0 ? ['Preise nach Alter'] : [])];
  const von = gruppe.trim() ? `Von ${gruppe.trim()} gespeichert` : 'Gespeichert';
  return `${von} · ${teile.join(', ')}`;
}

// ── Format ───────────────────────────────────────────────────────────────────────────────────────────────────────

/**
 * **Plätze und Warteliste einer Veranstaltung** (A5c) – so, wie sie an der ChurchTools-Gruppe stehen: `max` = Zahl der
 * Plätze, `null` = unbegrenzt.
 */
export interface VorlagenPlaetze {
  max: number | null;
  warteliste: boolean;
}

/** Eine gespeicherte Vorlage, gelesen. */
export interface GespeicherteVorlage {
  /** Nummer des Werts im Speicher. */
  wertId: number;
  name: string;
  beschreibung: string;
  /** Der Name der Gruppe, von der sie stammt (nur zur Anzeige). */
  gruppe: string;
  /** `YYYY-MM-DD`. */
  gespeichert: string;
  /** Personen-Nr. dessen, der sie gespeichert hat – `null` bei Werten von vor A5b (bleiben lesbar). */
  von: number | null;
  /** Plätze und Warteliste der Veranstaltung, aus der sie gespeichert wurde – `null` bei Werten von vor A5c (keine Angabe). */
  plaetze: VorlagenPlaetze | null;
  /** Die Startwerte (schon durch `alsVorlage`). */
  einstellungen: OeffentlicheEinstellungen;
}

/** Was zum Speichern gehört. */
export interface NeueVorlage {
  name: string;
  /** Der Name der Gruppe, zu der die Veranstaltung gehört. */
  gruppe: string;
  /** Heute (`YYYY-MM-DD`). */
  heute: string;
  /** Die Einstellungen der Veranstaltung – `alsVorlage` wird hier angewandt. */
  einstellungen: OeffentlicheEinstellungen;
  /** Die speichernde Person (Personen-Nr.); unbekannt (`null`/fehlt) → nicht gespeichert, dann darf nur ein Admin entfernen. */
  von?: number | null;
  /** Plätze und Warteliste der Veranstaltung (A5c); fehlt/`null` → keine Angabe in der Vorlage. */
  plaetze?: VorlagenPlaetze | null;
}

interface Ablage {
  art: typeof ART;
  fassung: typeof FASSUNG;
  name: string;
  beschreibung: string;
  gruppe: string;
  gespeichert: string;
  /** Fehlt bei Werten von vor A5b und wenn die Person unbekannt war. */
  von?: number;
  /** Fehlt bei Werten von vor A5c und wenn die Quelle nichts angab. */
  plaetze?: VorlagenPlaetze;
  einstellungen: string;
}

/** Die Vorlage passt nicht in einen Wert (`MAX_ZEICHEN`). */
export class VorlageZuGross extends Error {
  constructor(readonly zeichen: number) {
    super(
      `Diese Veranstaltung ist als Vorlage zu groß (${zeichen} Zeichen, ChurchTools nimmt höchstens ${MAX_ZEICHEN}). Nimm ein paar Fragen oder Texte heraus.`,
    );
    this.name = 'VorlageZuGross';
  }
}

/**
 * **Plätze und Warteliste, wenn sie gültig sind** – sonst `null` („keine Angabe“): Plätze `null` (unbegrenzt) oder eine
 * ganze Zahl ≥ 1, Warteliste ein echtes Ja/Nein. Die EINE Regel für Speichern und Lesen.
 */
export function plaetzeAus(x: unknown): VorlagenPlaetze | null {
  if (typeof x !== 'object' || x === null) return null;
  const { max, warteliste } = x as Record<string, unknown>;
  if (typeof warteliste !== 'boolean') return null;
  if (max === null) return { max: null, warteliste };
  if (typeof max === 'number' && Number.isInteger(max) && max >= 1) return { max, warteliste };
  return null;
}

/** **Der Wert für eine Vorlage** (JSON-Text). Wirft `VorlageZuGross`. */
export function vorlageWert(v: NeueVorlage): string {
  const abzug = alsVorlage(v.einstellungen);
  const plaetze = plaetzeAus(v.plaetze);
  const text = JSON.stringify({
    art: ART,
    fassung: FASSUNG,
    name: v.name,
    beschreibung: vorlagenBeschreibung(abzug, v.gruppe),
    gruppe: v.gruppe,
    gespeichert: v.heute,
    ...(typeof v.von === 'number' ? { von: v.von } : {}),
    ...(plaetze ? { plaetze } : {}),
    einstellungen: einstellungenPacken(abzug),
  } satisfies Ablage);
  if (text.length > MAX_ZEICHEN) throw new VorlageZuGross(text.length);
  return text;
}

/** Ein Wert als Vorlage – `null`, wenn er nicht von uns ist oder etwas darin nicht passt (dann zählt er nicht). */
export function vorlageAusWert(w: Wert): GespeicherteVorlage | null {
  const a = inhaltAus<Partial<Record<keyof Ablage, unknown>>>(w, ART, FASSUNG);
  if (!a) return null;
  const { name, beschreibung, gruppe, gespeichert, einstellungen, von, plaetze } = a;
  if (
    typeof name !== 'string' ||
    !name.trim() ||
    typeof beschreibung !== 'string' ||
    typeof gruppe !== 'string' ||
    typeof gespeichert !== 'string' ||
    !ISO_TAG.test(gespeichert) ||
    typeof einstellungen !== 'string'
  )
    return null;
  const e = einstellungenEntpacken(einstellungen);
  if (!e) return null;
  // `von` ist Beiwerk: fehlt es oder ist es kaputt, bleibt die Vorlage lesbar (nur ohne Ersteller).
  return {
    wertId: w.id,
    name,
    beschreibung,
    gruppe,
    gespeichert,
    von: typeof von === 'number' && Number.isInteger(von) && von > 0 ? von : null,
    // Wie `von`: Beiwerk – fehlt es oder ist es kaputt, bleibt die Vorlage lesbar (dann ohne Plätze).
    plaetze: plaetzeAus(plaetze),
    einstellungen: e,
  };
}

/** Alle lesbaren Vorlagen: neueste zuerst, bei gleichem Tag nach Name. */
export function vorlagenAus(werte: readonly Wert[]): GespeicherteVorlage[] {
  return werte
    .map(vorlageAusWert)
    .filter((v): v is GespeicherteVorlage => v !== null)
    .sort(
      (a, b) => b.gespeichert.localeCompare(a.gespeichert) || a.name.localeCompare(b.name, 'de'),
    );
}

/** Die Vorlage mit diesem Namen – bei mehreren (zwei gleichzeitige erste Schreibvorgänge) die älteste. */
function mitName(werte: readonly Wert[], name: string): Wert | null {
  return (
    [...werte]
      .sort((a, b) => a.id - b.id)
      .find((w) => vorlageAusWert(w)?.name.trim() === name.trim()) ?? null
  );
}

// ── Lesen ────────────────────────────────────────────────────────────────────────────────────────────────────────

/**
 * - `gelesen`: die Vorlagen (leer, wenn es noch keine gibt oder die Kategorie fehlt),
 * - `nichtLesbar`: kein Recht oder die Kategorie ist nicht zu sehen (ohne „Kategorie sehen“ ist eine fehlende von einer
 *   unsichtbaren nicht zu unterscheiden, M8). Für die Anzeige dasselbe wie „keine eigenen“.
 *
 * Alles andere (Netz, Drosselung, 5xx) wirft.
 */
export type VorlagenGelesen =
  | { art: 'gelesen'; vorlagen: GespeicherteVorlage[] }
  | { art: 'nichtLesbar' };

export async function vorlagenLesen(p: ModulPort, modul: number): Promise<VorlagenGelesen> {
  try {
    const kategorie = await kategorieSuchen(p, modul, VORLAGEN_KATEGORIE.kuerzel);
    if (kategorie === null) return { art: 'gelesen', vorlagen: [] };
    return { art: 'gelesen', vorlagen: vorlagenAus(await werteLesen(p, modul, kategorie)) };
  } catch (e) {
    if (p.istKeinRecht(e)) return { art: 'nichtLesbar' };
    throw e;
  }
}

// ── Speichern ────────────────────────────────────────────────────────────────────────────────────────────────────

/**
 * **Eine Vorlage speichern** – unter dem Namen der Veranstaltung; gibt es schon eine mit genau diesem Namen, wird sie
 * ersetzt. Danach nachgelesen. Liefert, was geschah (`neu` oder `ersetzt`).
 *
 * Die Kategorie legt hier niemand an (das darf nur ein Admin, `vorlagenAblageSichern`): Fehlt sie oder ist sie nicht zu
 * sehen, wirft sie 403 mit `verweigert` – ein POST darauf lieferte dieselbe Absage mit der falschen Begründung.
 * Wirft `VorlageZuGross`.
 */
export async function vorlageSpeichern(
  p: ModulPort,
  modul: number,
  v: NeueVorlage,
  verweigert: string,
): Promise<'neu' | 'ersetzt'> {
  const text = vorlageWert(v);
  const kategorie = await kategorieSuchen(p, modul, VORLAGEN_KATEGORIE.kuerzel);
  if (kategorie === null) throw p.fehler(403, verweigert);
  const da = mitName(await werteLesen(p, modul, kategorie), v.name);
  if (da) await wertAendern(p, modul, kategorie, da.id, text, verweigert);
  else await wertAnlegen(p, modul, kategorie, text, verweigert);
  const nachher = mitName(await werteLesen(p, modul, kategorie), v.name);
  if (nachher?.value !== text)
    throw p.fehler(
      502,
      'ChurchTools hat die Vorlage nicht übernommen. Bitte noch einmal versuchen.',
    );
  return da ? 'ersetzt' : 'neu';
}

// ── Entfernen ────────────────────────────────────────────────────────────────────────────────────────────────────

/** Die Meldung, wenn ChurchTools das Entfernen ablehnt (403). */
export const VORLAGE_ENTFERNEN_VERWEIGERT =
  'Du darfst diese Vorlage nicht entfernen. Das dürfen nur die Person, die sie gespeichert hat, und Admins.';

/**
 * **Darf diese Person die Vorlage entfernen?** – wer sie gespeichert hat (`von === ich`; ist `ich` unbekannt, zählt das
 * nicht) ODER wer in ChurchTools „Daten löschen“ an der Kategorie der Vorlagen hat (`darfLoeschen`, aus
 * `loeschKategorienAus`; so sieht es bei Admins aus). Das steuert nur, wem die Oberfläche „Entfernen“ anbietet –
 * ChurchTools selbst prüft beim Löschen kein Löschrecht (s. Kopf der Datei).
 */
export function darfVorlageEntfernen(
  v: Pick<GespeicherteVorlage, 'von'>,
  ich: number | null,
  darfLoeschen: boolean,
): boolean {
  return darfLoeschen || (ich !== null && v.von !== null && v.von === ich);
}

/** Die Kategorien, an denen die Person Daten löschen darf – aus dem Rohwert von `/permissions/global`. */
export function loeschKategorienAus(globaleRechte: unknown): number[] {
  const modul = (globaleRechte as Record<string, unknown> | null)?.[NACHWEIS_MODULRECHT.modul];
  const roh = (modul as Record<string, unknown> | null | undefined)?.['delete custom data'];
  return Array.isArray(roh) ? roh.filter((x): x is number => typeof x === 'number') : [];
}

/**
 * **Eine Vorlage entfernen.** „Schon weg“ (404) ist Erfolg, ebenso eine Kategorie, die es nicht mehr gibt. Alles andere
 * (Netz, 5xx, 403) wirft – die Vorlage steht dann noch. Der Aufrufer liest danach neu (`vorlagenLesen`).
 */
export async function vorlageEntfernen(
  p: ModulPort,
  modul: number,
  wertId: number,
  verweigert: string = VORLAGE_ENTFERNEN_VERWEIGERT,
): Promise<void> {
  const kategorie = await kategorieSuchen(p, modul, VORLAGEN_KATEGORIE.kuerzel);
  if (kategorie === null) return;
  await wertLoeschen(p, modul, kategorie, wertId, verweigert);
}

// ── Einrichten (Admin) ───────────────────────────────────────────────────────────────────────────────────────────

/**
 * **Kategorie anlegen und Rechte ergänzen** – nur mit „Berechtigungen verwalten“ (Admin). Wiederholbar: legt nur an, was
 * fehlt, entzieht nie etwas, liest jedes Ziel nach. Die Träger von „Anmeldungen sehen“ bekommen Kategorie sehen, Daten
 * sehen, anlegen und ändern – so sehen und speichern alle Veranstalter Vorlagen. Löschen bekommt niemand (ChurchTools
 * prüft es beim Löschen zwar nicht, aber es wird auch nicht vergeben).
 */
export async function vorlagenAblageSichern(
  ct: CtPort,
  modul: ModulPort,
  verweigert: string,
): Promise<{ kategorie: number }> {
  const modulId = await modulSuchen(modul, 'Die Erweiterung „Anmeldungen“');
  const kategorie = await kategorieSicherstellen(modul, modulId, VORLAGEN_KATEGORIE, verweigert);
  const n = await datenRechteLesen(ct);
  const soll: SollRecht[] = [
    { authId: n.kategorieSehen, name: 'Kategorie „Vorlagen“ sehen', dataId: kategorie },
    { authId: n.datenSehen, name: 'Daten „Vorlagen“ sehen', dataId: kategorie },
    { authId: n.datenAnlegen, name: 'Daten „Vorlagen“ anlegen', dataId: kategorie },
    { authId: n.datenAendern, name: 'Daten „Vorlagen“ ändern', dataId: kategorie },
  ];
  await traegerRechteErgaenzen(ct, n, soll);
  return { kategorie };
}
