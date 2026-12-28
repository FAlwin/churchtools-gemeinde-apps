/**
 * Reine GERÄTE-Vorlieben: Wie ist die Oberfläche auf DIESEM Gerät eingerichtet (#198).
 *
 * Abgegrenzt gegen die Lied-Einstellungen aus `chartSettings`/`songVersions`: Die gehören zum
 * Konto und werden synchronisiert – ein Kapo gilt auf jedem Gerät. Wo die Werkzeugleiste sitzt und
 * ob sie eingeklappt ist, hängt dagegen am Bildschirm und an der Hand, die ihn hält; das gehört
 * ausdrücklich **nicht** aufs Konto. Deshalb ein eigener Namensraum (`worship:…` statt
 * `worship_…`) – der Konto-Sync greift ihn dadurch gar nicht erst auf.
 *
 * Alle Zugriffe fangen Fehler ab: Ist der Speicher voll oder gesperrt (privater Modus), gilt die
 * Einstellung eben nur für diese Sitzung. Eine Vorliebe darf nie die Bedienung blockieren.
 */

import type { StandardAnsicht } from '@shared/types/index';
import { lokalSchreiben } from './lokalSpeicher';
import { kalenderFilterAus, type KalenderFilter } from './kalenderFilter';
import { klickLaufAus, type KlickLauf } from './klickLauf';

const KEYS = {
  /** Ist die Anmerkungs-Werkzeugleiste zum Rand-Knopf eingeklappt? */
  drawbarCollapsed: 'worship:drawbar-collapsed',
  /** Senkrechte Verschiebung der Werkzeugleiste in Pixeln. */
  drawbarOffsetY: 'worship:drawbar-y',
  /** Liedblatt hell, dunkel oder wie die App (OS3) – je Gerät: Das Bühnen-iPad ist dunkel, das eigene vielleicht nicht. */
  blatt: 'worship:blatt',
  /** Gewählte Termin-Art im Tab „Abwesenheiten" (#400) – JSON-Liste mit höchstens einer ID, leer = alle. */
  abwesenheitenFilter: 'worship:abwesenheiten-filter',
  /** Ausgeblendete Termin-Arten im Tab „Abwesenheiten" (seit 28.10.2026) – JSON-Liste, leer = alle zu sehen. */
  abwesenheitenAusgeblendet: 'worship:abwesenheiten-ausgeblendet',
  /** Filter der Terminliste (05.11.2026): ausgeblendete Kalender und „auch ohne Ablauf“ – JSON, `utils/kalenderFilter`. */
  termineFilter: 'worship:termine-filter',
  /** Ein Abmelden konnte den Server nicht erreichen und muss beim nächsten Start nachgeholt werden (#403). */
  abmeldenAusstehend: 'worship:abmelden-ausstehend',
  /**
   * Die Standard-Ansicht der Lieder, wie das Gerät sie zuletzt aus der Gemeinde-Einstellung geladen
   * hat (07.10.2026, `standardAnsicht.ts`). Keine Konto-Angabe – deshalb hier, und sie übersteht das
   * Abmelden.
   */
  gemeindeAnsicht: 'worship:gemeinde-ansicht',
  /** Beim Teilen als PDF die eigenen Anmerkungen mitnehmen? (07.10.2026, Vorgabe: nein) */
  teilenMitAnmerkungen: 'worship:teilen-anmerkungen',
  /** Liedansicht: blättern oder scrollen (#551) – je Gerät, am Handy will man es vielleicht anders als am iPad. */
  liedansicht: 'worship:liedansicht',
  /** „Teil für Teil“ (OS2): nach dem Sprung leuchtet der Teil kurz auf – `0` = aus, sonst an. */
  aufleuchten: 'worship:teil-aufleuchten',
  /** „Teil für Teil“ (OS2): Sprungleiste am rechten Rand – `0` = aus, sonst an. */
  sprungleiste: 'worship:sprungleiste',
  /** „Teil für Teil“ (OS2): weiterschalten `gleiten` (Vorgabe) oder `sofort`. */
  weiterschalten: 'worship:weiterschalten',
  /** Für wen dieses Gerät zuletzt lief – erkennt den Personenwechsel ohne Abmelden (30.10.2026, `personenWechsel.ts`). */
  letztePerson: 'worship:letzte-person',
  /** Doppeltipp in die Mitte schließt das Liedblatt (21.12.2026) – `1` = an, sonst aus (Vorgabe). */
  doppeltippSchliesst: 'worship:doppeltipp-schliesst',
  /** Zeitpunkte der letzten Tipps auf „← Ablauf“ im Liedblatt – JSON-Liste, für den Vorschlag (`zurueckVorschlag.ts`). */
  zurueckZeiten: 'worship:zurueck-zeiten',
  /** Der Vorschlag „Schneller zurück“ wurde beantwortet (`1`) – er kommt auf diesem Gerät nie wieder. */
  zurueckVorschlagErledigt: 'worship:zurueck-vorschlag-erledigt',
  /** „Live mitschalten“ (LK2): der Knopf „Live“ am Liedblatt – `1` = zu sehen, sonst nicht (Vorgabe). */
  liveMitschalten: 'worship:live-mitschalten',
  ablaufImLiedblatt: 'worship:ablauf-im-liedblatt',
  /** Lautstärke des Klicks in Prozent (K4) – je Gerät, weil jeder Lautsprecher anders laut ist. */
  klickLaut: 'worship:klick-laut',
  /** „So läuft es“ beim Klick: einmal für alle Lieder, dazu Abweichungen je Lied – JSON, Regeln in `klickLauf.ts`. */
  klickLauf: 'worship:klick-lauf',
} as const;

type PrefKey = keyof typeof KEYS;

function read(key: PrefKey): string | null {
  try {
    return localStorage.getItem(KEYS[key]);
  } catch {
    return null;
  }
}

function write(key: PrefKey, value: string): void {
  lokalSchreiben(KEYS[key], value); // voll → Vorliebe gilt nur für diese Sitzung
}

export function getDrawbarCollapsed(): boolean {
  return read('drawbarCollapsed') === '1';
}

export function setDrawbarCollapsed(collapsed: boolean): void {
  write('drawbarCollapsed', collapsed ? '1' : '0');
}

/** Verschiebung der Werkzeugleiste; 0, wenn nichts oder Unsinn gespeichert ist. */
export function getDrawbarOffsetY(): number {
  const v = Number(read('drawbarOffsetY'));
  return Number.isFinite(v) ? v : 0;
}

export function setDrawbarOffsetY(y: number): void {
  write('drawbarOffsetY', String(y));
}

/**
 * Die im Tab „Abwesenheiten" gewählte Termin-Art (#400) – als Liste, weil eine Zwischenfassung
 * mehrere zuließ; gelesen wird höchstens die erste. Leer heißt „alle". **Seit 28.10.2026 nur noch gelesen**, um sie
 * einmal in ausgeblendete Arten umzurechnen (`getAbwesenheitenAusgeblendet`).
 *
 * Auf dem Gerät gemerkt, nicht im Konto (Entscheidung Alwin, 20.09.2026): Wer nur Gottesdienste
 * einträgt, stellt es einmal ein. Ein kaputter Wert ergibt „alle" – lieber zu viel zeigen als still
 * zu wenig.
 */
export function getAbwesenheitenFilter(): string[] {
  try {
    const roh: unknown = JSON.parse(read('abwesenheitenFilter') ?? '[]');
    return Array.isArray(roh) ? roh.filter((x): x is string => typeof x === 'string') : [];
  } catch {
    return [];
  }
}

/**
 * **Ausgeblendete Termin-Arten** im Tab „Abwesenheiten" (seit 28.10.2026, Häkchen wie im Dienstplaner). `null`, solange
 * nichts gemerkt ist – dann rechnet die Seite einmal die alte Wahl um (`getAbwesenheitenFilter`,
 * `ausgeblendetAusAlterWahl`). Ein kaputter Wert ergibt „nichts ausgeblendet" – lieber zu viel zeigen.
 */
export function getAbwesenheitenAusgeblendet(): string[] | null {
  const roh = read('abwesenheitenAusgeblendet');
  if (roh === null) return null;
  try {
    const liste: unknown = JSON.parse(roh);
    return Array.isArray(liste) ? liste.filter((x): x is string => typeof x === 'string') : [];
  } catch {
    return [];
  }
}

export function setAbwesenheitenAusgeblendet(ids: string[]): void {
  write('abwesenheitenAusgeblendet', JSON.stringify(ids));
}

/**
 * **Filter der Terminliste** (05.11.2026) – auf dem Gerät gemerkt wie der der Abwesenheiten (Entscheidung Alwin). `null`,
 * solange nichts gemerkt ist: Dann gilt der Startwert aus `startFilter`. Ein kaputter Wert ergibt ebenfalls `null` –
 * lieber den Startwert als still zu wenig.
 */
export function getTermineFilter(): KalenderFilter | null {
  const roh = read('termineFilter');
  if (roh === null) return null;
  try {
    return kalenderFilterAus(JSON.parse(roh));
  } catch {
    return null;
  }
}

export function setTermineFilter(filter: KalenderFilter): void {
  write('termineFilter', JSON.stringify(filter));
}

/**
 * **Abmelden steht noch aus** (#403). Kein Oberflächen-Wunsch, sondern Gerätezustand – deshalb aber
 * genau hier richtig: Der Doppelpunkt-Namensraum `worship:…` überlebt das Aufräumen beim Abmelden
 * (`clearDeviceData` löscht nur `worship_…`), und genau das muss dieser Merker.
 *
 * Warum es ihn gibt: Das Anmelde-Cookie ist `httpOnly`, nur der Server kann es löschen. Ist er beim
 * Abmelden nicht erreichbar (Flugmodus, WLAN weg), bliebe das Cookie liegen – und die nächste Person,
 * die das geteilte Gemeindegerät öffnet, wäre als die vorige angemeldet. Mit dem Merker holt die App
 * das Abmelden beim nächsten Start nach, bevor sie irgendwem ein Konto zeigt.
 */
export function getAbmeldenAusstehend(): boolean {
  return read('abmeldenAusstehend') === '1';
}

/**
 * **Für wen lief dieses Gerät zuletzt?** Wie `abmeldenAusstehend` ein Gerätezustand im `worship:`-Bereich, damit er
 * das Aufräumen übersteht – er muss ja gerade dann noch wissen, wer vorher dran war. Kein Personenbezug außer der
 * Nummer.
 */
export function getLetztePerson(): number | null {
  const n = Number(read('letztePerson'));
  return Number.isInteger(n) && n > 0 ? n : null;
}

export function setLetztePerson(id: number): void {
  write('letztePerson', String(id));
}

export function setAbmeldenAusstehend(ausstehend: boolean): void {
  if (ausstehend) {
    write('abmeldenAusstehend', '1');
    return;
  }
  try {
    localStorage.removeItem(KEYS.abmeldenAusstehend);
  } catch {
    /* Speicher gesperrt – dann war auch nichts gemerkt */
  }
}

/** Die zuletzt geladene Standard-Ansicht der Gemeinde; ohne Angabe „Akkorde". */
export function getGemeindeAnsicht(): StandardAnsicht {
  return read('gemeindeAnsicht') === 'dokument' ? 'dokument' : 'akkorde';
}

export function setGemeindeAnsicht(ansicht: StandardAnsicht): void {
  write('gemeindeAnsicht', ansicht);
}

/** Beim Teilen als PDF die eigenen Anmerkungen mitnehmen? Ohne Angabe: nein (Alwin, 07.10.2026). */
export function getTeilenMitAnmerkungen(): boolean {
  return read('teilenMitAnmerkungen') === '1';
}

export function setTeilenMitAnmerkungen(an: boolean): void {
  write('teilenMitAnmerkungen', an ? '1' : '0');
}

/** Das Liedblatt (OS3): hell wie Papier, dunkel (weiß auf Schwarz) oder wie die App gerade aussieht. */
export type BlattFarbe = 'hell' | 'dunkel' | 'app';

const blattHoerer = new Set<() => void>();

/** Ohne Angabe (oder mit Unsinn): hell – wie bisher („Vorgabe bleibt wie heute“). */
export function getBlatt(): BlattFarbe {
  const v = read('blatt');
  return v === 'dunkel' || v === 'app' ? v : 'hell';
}

/** Speichert und sagt es allen Anzeigen (Einstellungen und Menü „Aussehen“ stellen denselben Wert um). */
export function setBlatt(blatt: BlattFarbe): void {
  write('blatt', blatt);
  blattHoerer.forEach((f) => f());
}

export function blattAbonnieren(f: () => void): () => void {
  blattHoerer.add(f);
  return () => blattHoerer.delete(f);
}

/** Wie die Lieder eines Ablaufs angezeigt werden (#551): Seite für Seite oder untereinander. */
export type Liedansicht = 'blaettern' | 'scrollen';

/** Ohne Angabe (oder mit Unsinn): blättern – wie bisher. */
export function getLiedansicht(): Liedansicht {
  return read('liedansicht') === 'scrollen' ? 'scrollen' : 'blaettern';
}

export function setLiedansicht(ansicht: Liedansicht): void {
  write('liedansicht', ansicht);
}

/**
 * **„Teil für Teil“ – drei Einstellungen fürs Scrollen, je Gerät** (OS2, Bauplan Kasten Punkt 12): nach dem Sprung
 * aufleuchten (Vorgabe an), Sprungleiste am Rand (Vorgabe an), weiterschalten Gleiten oder Sofort (Vorgabe Gleiten –
 * „Sofort“ wirkt über Apple TV oft ruhiger). Sie stehen in den Einstellungen UND im Menü „Aussehen“ des Liedblatts;
 * beide stellen denselben Wert um – EIN Schlüssel je Einstellung. Wer sie anzeigt, hört über `teilFuerTeilAbonnieren` mit.
 */
export interface TeilFuerTeil {
  aufleuchten: boolean;
  sprungleiste: boolean;
  weiterschalten: 'gleiten' | 'sofort';
}

const teilHoerer = new Set<() => void>();
let teilStand: TeilFuerTeil | null = null;

/** Der Stand – derselbe Gegenstand, bis sich etwas ändert (für `useSyncExternalStore`). */
export function getTeilFuerTeil(): TeilFuerTeil {
  teilStand ??= {
    aufleuchten: read('aufleuchten') !== '0',
    sprungleiste: read('sprungleiste') !== '0',
    weiterschalten: read('weiterschalten') === 'sofort' ? 'sofort' : 'gleiten',
  };
  return teilStand;
}

export function setTeilFuerTeil(neu: Partial<TeilFuerTeil>): void {
  const stand = { ...getTeilFuerTeil(), ...neu };
  if (neu.aufleuchten !== undefined) write('aufleuchten', neu.aufleuchten ? '1' : '0');
  if (neu.sprungleiste !== undefined) write('sprungleiste', neu.sprungleiste ? '1' : '0');
  if (neu.weiterschalten !== undefined) write('weiterschalten', neu.weiterschalten);
  teilStand = stand;
  for (const h of teilHoerer) h();
}

export function teilFuerTeilAbonnieren(h: () => void): () => void {
  teilHoerer.add(h);
  return () => {
    teilHoerer.delete(h);
  };
}

/** Nur für Tests: den gemerkten Stand vergessen (der Speicher ist neu befüllt). */
export function teilFuerTeilVergessen(): void {
  teilStand = null;
}

/** Gibt es am Liedblatt den Knopf „Live“? (LK2) Je Gerät, Vorgabe aus – dann ist das Blatt genau wie ohne diese Funktion. */
export function getLiveMitschalten(): boolean {
  return read('liveMitschalten') === '1';
}

export function setLiveMitschalten(an: boolean): void {
  write('liveMitschalten', an ? '1' : '0');
}

const doppeltippHoerer = new Set<() => void>();

/** Schließt ein Doppeltipp in die Mitte das Liedblatt? (21.12.2026) Je Gerät, Vorgabe aus. */
export function getDoppeltippSchliesst(): boolean {
  return read('doppeltippSchliesst') === '1';
}

/** Speichert und sagt es allen Anzeigen – der Schalter in den Einstellungen zieht mit, wenn der Vorschlag einschaltet. */
export function setDoppeltippSchliesst(an: boolean): void {
  write('doppeltippSchliesst', an ? '1' : '0');
  doppeltippHoerer.forEach((h) => h());
}

export function doppeltippAbonnieren(h: () => void): () => void {
  doppeltippHoerer.add(h);
  return () => {
    doppeltippHoerer.delete(h);
  };
}

/** Wann zuletzt „← Ablauf“ im Liedblatt getippt wurde (ms seit 1970) – Unlesbares zählt als nichts. */
export function getZurueckZeiten(): number[] {
  try {
    const v: unknown = JSON.parse(read('zurueckZeiten') ?? '[]');
    return Array.isArray(v) ? v.filter((t): t is number => typeof t === 'number') : [];
  } catch {
    return [];
  }
}

export function setZurueckZeiten(zeiten: number[]): void {
  write('zurueckZeiten', JSON.stringify(zeiten));
}

export function getZurueckVorschlagErledigt(): boolean {
  return read('zurueckVorschlagErledigt') === '1';
}

export function setZurueckVorschlagErledigt(): void {
  write('zurueckVorschlagErledigt', '1');
}

/** Vorgabe der Klick-Lautstärke. 70 % klingt wie der Klick vor K4; nach oben bleibt Luft. */
export const KLICK_LAUT_VORGABE = 70;

export function getKlickLaut(): number {
  const n = Number(read('klickLaut') ?? NaN);
  return Number.isInteger(n) && n >= 0 && n <= 100 ? n : KLICK_LAUT_VORGABE;
}

export function setKlickLaut(prozent: number): void {
  write('klickLaut', String(prozent));
}

/**
 * **„So läuft es“ beim Klick – je Gerät** (Entwurf 4, 24.12.2026): Das iPad auf der Bühne soll beim Weiterblättern
 * einzählen, das Handy zu Hause nicht. `lied` hält nur die Lieder mit „Nur für dieses Lied“ (Schlüssel: Lied-Nummer).
 */
export interface KlickLaufStand {
  alle: KlickLauf;
  lied: Readonly<Record<string, KlickLauf>>;
}

const laufHoerer = new Set<() => void>();
let laufStand: KlickLaufStand | null = null;

/** Der Stand – derselbe Gegenstand, bis sich etwas ändert (für `useSyncExternalStore`). */
export function getKlickLauf(): KlickLaufStand {
  if (laufStand) return laufStand;
  let roh: { alle?: unknown; lied?: unknown } = {};
  try {
    roh = (JSON.parse(read('klickLauf') ?? '{}') ?? {}) as typeof roh;
  } catch {
    /* Unlesbar – dann gilt die Vorgabe. */
  }
  const lied: Record<string, KlickLauf> = {};
  if (typeof roh.lied === 'object' && roh.lied !== null)
    for (const [id, l] of Object.entries(roh.lied))
      if (/^\d+$/.test(id)) lied[id] = klickLaufAus(l);
  laufStand = { alle: klickLaufAus(roh.alle), lied };
  return laufStand;
}

/** Was für dieses Lied gilt: seine Abweichung, sonst die Werte für alle. */
export function klickLaufFuer(stand: KlickLaufStand, songId: number): KlickLauf {
  return stand.lied[songId] ?? stand.alle;
}

function laufSpeichern(neu: KlickLaufStand): void {
  laufStand = neu;
  write('klickLauf', JSON.stringify(neu));
  for (const h of laufHoerer) h();
}

/** Ändert, was für dieses Lied gilt – ohne Abweichung also die Werte für alle. */
export function setKlickLauf(songId: number, neu: KlickLauf): void {
  const stand = getKlickLauf();
  laufSpeichern(
    stand.lied[songId]
      ? { ...stand, lied: { ...stand.lied, [songId]: neu } }
      : { ...stand, alle: neu },
  );
}

/** „Nur für dieses Lied“: an = Kopie der Werte für alle, aus = Abweichung löschen. */
export function setKlickLaufEigen(songId: number, eigen: boolean): void {
  const stand = getKlickLauf();
  const { [songId]: bisher, ...lied } = stand.lied;
  laufSpeichern({ ...stand, lied: eigen ? { ...lied, [songId]: bisher ?? stand.alle } : lied });
}

export function klickLaufAbonnieren(h: () => void): () => void {
  laufHoerer.add(h);
  return () => {
    laufHoerer.delete(h);
  };
}

/** Nur für Tests: den gemerkten Stand vergessen (der Speicher ist neu befüllt). */
export function klickLaufVergessen(): void {
  laufStand = null;
}

/** Steht der Ablauf am Liedblatt (ohne „Live“)? Je Gerät, Vorgabe aus – dann ist das Blatt wie ohne diese Funktion. */
export function getAblaufImLiedblatt(): boolean {
  return read('ablaufImLiedblatt') === '1';
}

export function setAblaufImLiedblatt(an: boolean): void {
  write('ablaufImLiedblatt', an ? '1' : '0');
}
