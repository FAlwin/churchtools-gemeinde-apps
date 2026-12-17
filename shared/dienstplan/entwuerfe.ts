/**
 * **Entwürfe – noch nicht gesendete Einteilungen** (Bauplan E4-3, erste Scheibe: der Speicher-Kern ohne
 * Oberfläche). Nur Regeln, keine Netzwerk-Technik: Der Aufrufer reicht einen `EntwurfPort` herein.
 *
 * Wo sie liegen (Alwin, 14.10.2026): im Speicher der Erweiterung, **eine Kategorie („Schublade“) je
 * Dienstgruppe** – so schützt ChurchTools selbst die Gruppen voneinander. Darin **ein Wert je Platz**.
 *
 * Gemessen (E0 §6 und E4-3-1, Test-Instanz):
 * - Ein Wert hat nur `id`, `dataCategoryId`, `value` – kein Änderungsdatum, kein ETag, `If-Match` wird
 *   ignoriert. Zwei gleichzeitige `PUT` → beide 200, **einer geht still verloren**. Deshalb steht die
 *   **Version im Wert**, und vor dem Schreiben wird frisch gelesen und verglichen.
 * - Zwei gleichzeitige `POST` für denselben Platz → zwei Werte. Beim Lesen gewinnt fest einer (`gewinner`),
 *   die anderen sind „doppelt“ und werden beim Entfernen mit entfernt.
 * - Ein Platz wird über Termin + Dienst + `index` gemerkt, nie über seine ID – jedes Schreiben in ChurchTools
 *   vergibt dem Platz eine neue (E4-0).
 *
 * Hausregeln wie im Schreibkern (`einteilen.ts`): **Kein Schreibvorgang wird automatisch wiederholt.**
 * Erfolg ist erst, was nach dem Schreiben **nachgelesen** dasteht – nicht der Statuscode (Lehre vom
 * 11.08.2026). Bei einem vorübergehenden Fehler wird nachgelesen; ist es nicht da, heißt das Ergebnis
 * „vorübergehend“, und der Aufrufer behält die Eingabe.
 */
import {
  inhaltAus,
  MAX_ZEICHEN,
  nachleseUrteil,
  wertAendern,
  wertAnlegen,
  werteLesen,
  wertLoeschen,
  type KategorieAngabe,
  type ModulPort,
  type Wert,
} from '../ct/modulDaten';
import { gleicherStand, type Belegung, type PlatzOrt } from './einteilen';
import { kategorieName } from './kategorieNamen';
import type { ModulRechte } from '../ct/modulRechte';
import { personenlisteAus, type Personenliste } from './personenliste';
import { sperrenAus, type Sperren } from './sperren';

const ART = 'dienstplaner-entwurf';
const FASSUNG = 1;

/**
 * Was am Platz stehen soll: eine Person mit Konto, ein Gast (nur ein Name, bekommt nie eine Anfrage) – oder
 * **frei** (E4-5: die Einteilung zurückziehen). Steht beim Eintragen schon jemand da (`gesehen`), wird er
 * ersetzt bzw. ausgetragen.
 */
export type EntwurfZiel =
  | { art: 'person'; personId: number; name: string }
  | { art: 'gast'; name: string }
  | { art: 'frei' };

/** Wer eingetragen wird – eine Person oder ein Gast (das „Wer kann?“-Fach kennt nur diese beiden). */
export type Besetzung = Exclude<EntwurfZiel, { art: 'frei' }>;

/** Das Ziel in Worten, für jede Anzeige: der Name, bei „frei“ „Zurückziehen“. Eine Stelle statt vieler. */
export function zielText(z: EntwurfZiel): string {
  return z.art === 'frei' ? 'Zurückziehen' : z.name;
}

export interface Entwurf {
  ort: PlatzOrt;
  ziel: EntwurfZiel;
  /** Beim Senden (E4-4): Anfrage, oder ohne Rückfrage als zugesagt eintragen. Bei Gästen ohne Bedeutung. */
  modus: 'anfrage' | 'direkt';
  /** Was in ChurchTools am Platz stand, als der Entwurf entstand – daran erkennt man, ob er veraltet ist. */
  gesehen: Belegung;
  von: { personId: number; name: string };
  /** ISO-Zeitpunkt des letzten Speicherns. */
  zeit: string;
  /** Zählt bei jedem Speichern hoch – damit erkennt ein Planer, dass ein anderer inzwischen geändert hat. */
  version: number;
}

/** Was man speichert – Version und Zeit setzt der Speicher. */
export type EntwurfEingabe = Omit<Entwurf, 'version' | 'zeit'>;

interface Ablage extends Entwurf {
  art: typeof ART;
  fassung: typeof FASSUNG;
}

/** Der Anschluss an den Speicher der Erweiterung. */
export interface EntwurfPort extends ModulPort {
  /** Ist niemand mehr angemeldet? (Ein 401 allein heißt das nicht – ChurchTools sagt es auch bei fehlendem Recht.) */
  istAbgemeldet(e: unknown): boolean;
  /** Jetzt, als ISO-Zeitpunkt (für Tests austauschbar). */
  jetzt(): string;
}

export type EntwurfGrund =
  /** Niemand mehr angemeldet. Nichts ist passiert. */
  | 'abgemeldet'
  /** ChurchTools verweigert den Speicher dieser Gruppe. */
  | 'kein-recht'
  /** Ein anderer Planer hat den Platz inzwischen geändert – nichts überschrieben, `jetzt` sagt, was dasteht. */
  | 'konflikt'
  /** Netz, Zeitüberschreitung, Drosselung, 5xx – nicht bestätigt; die Eingabe bleibt beim Aufrufer. */
  | 'voruebergehend'
  /** ChurchTools hat das Schreiben angenommen, nachgelesen steht es aber nicht da. */
  | 'nicht-angekommen'
  /** Der Entwurf wäre zu lang für einen Wert (praktisch nur bei sehr langen Gast-Namen). */
  | 'zu-gross';

export type EntwurfErgebnis =
  | { ok: true; entwurf: Entwurf | null }
  | { ok: false; grund: EntwurfGrund; jetzt?: Entwurf | null };

const VERWEIGERT =
  'ChurchTools erlaubt dir nicht, die Entwürfe dieser Dienstgruppe zu ändern. Bitte die Verantwortlichen ' +
  'nach den Rechten für die Entwürfe der Gruppe fragen.';

// ── Schublade je Dienstgruppe ────────────────────────────────────────────────

/** Die Kategorie für die Entwürfe einer Dienstgruppe. Das Kürzel hängt an der ID, nicht am (änderbaren) Namen. */
export function schublade(gruppe: { id: number; name: string }): KategorieAngabe {
  return {
    kuerzel: `dienstplaner-entwuerfe-${gruppe.id}`,
    name: kategorieName('Entwürfe', gruppe.name),
    beschreibung:
      `Noch nicht gesendete Einteilungen der Dienstgruppe „${gruppe.name}“ – vom Dienstplaner ` +
      'angelegt, bitte nicht löschen.',
  };
}

/** Was jemand mit der Schublade einer Gruppe tun kann. */
export type SchubladenStand =
  /** Nicht zu sehen – fehlt, oder man darf sie nicht sehen (ChurchTools unterscheidet das nicht). */
  | 'fehlt'
  /** Nicht zu sehen, aber man darf Kategorien anlegen → „Einrichten“ anbieten (mit Warnung, s. Messung). */
  | 'einrichtbar'
  /** Zu sehen, aber nicht zu ändern. */
  | 'nur-lesen'
  | 'bereit';

// Die Rechte eines Moduls lesen – seit S4-1 der Protokolle gemeinsam in `shared/ct/modulRechte.ts`.
export { modulRechteAus, type ModulRechte } from '../ct/modulRechte';

export function schubladenStand(rechte: ModulRechte, kategorie: number | null): SchubladenStand {
  if (kategorie === null) return rechte.anlegen ? 'einrichtbar' : 'fehlt';
  if (!rechte.sehen.includes(kategorie)) return 'fehlt';
  return rechte.aendern.includes(kategorie) ? 'bereit' : 'nur-lesen';
}

// ── Lesen ────────────────────────────────────────────────────────────────────

export function ortSchluessel(ort: PlatzOrt): string {
  return `${ort.eventId}|${ort.serviceId}|${ort.index ?? '-'}`;
}

const istZahl = (x: unknown): x is number => typeof x === 'number' && Number.isFinite(x);
const istText = (x: unknown): x is string => typeof x === 'string' && x.trim() !== '';

function zielGueltig(z: unknown): z is EntwurfZiel {
  const v = z as Partial<Record<string, unknown>> | null;
  if (v?.art === 'frei') return true;
  if (!v || !istText(v.name)) return false;
  return v.art === 'gast' || (v.art === 'person' && istZahl(v.personId));
}

function belegungGueltig(b: unknown): b is Belegung {
  const v = b as Partial<Record<string, unknown>> | null;
  if (!v) return false;
  if (v.art === 'frei') return true;
  if (v.art === 'gast') return istText(v.name);
  return (v.art === 'anfrage' || v.art === 'zusage') && istZahl(v.personId);
}

/** Ein Wert → Entwurf, wenn er von uns ist und vollständig; sonst `null` (fremd, kaputt, andere Fassung). */
export function entwurfAus(w: Wert): Entwurf | null {
  const a = inhaltAus<Ablage>(w, ART, FASSUNG);
  if (!a) return null;
  const o = a.ort as Partial<PlatzOrt> | undefined;
  const ok =
    !!o &&
    istZahl(o.eventId) &&
    istZahl(o.serviceId) &&
    (o.index === null || istZahl(o.index)) &&
    zielGueltig(a.ziel) &&
    (a.modus === 'anfrage' || a.modus === 'direkt') &&
    belegungGueltig(a.gesehen) &&
    !!a.von &&
    istZahl(a.von.personId) &&
    typeof a.von.name === 'string' &&
    istText(a.zeit) &&
    istZahl(a.version);
  if (!ok) return null;
  const { art: _a, fassung: _f, ...entwurf } = a;
  return entwurf;
}

/** Was bei zwei Werten für dieselbe Sache entscheidet – Entwürfe (je Platz) und die Personenliste (je Schublade). */
interface Stand {
  wert: Wert;
  version: number;
  zeit: string;
}

/** Gewinnt bei zwei Werten für dasselbe: höhere Version, dann spätere Zeit, dann höhere ID. **Die eine Regel** für beide. */
function gewinnt(a: Stand, b: Stand): boolean {
  if (a.version !== b.version) return a.version > b.version;
  if (a.zeit !== b.zeit) return a.zeit > b.zeit;
  return a.wert.id > b.wert.id;
}

const standVon = (x: { wert: Wert; entwurf: Entwurf }): Stand => ({
  wert: x.wert,
  version: x.entwurf.version,
  zeit: x.entwurf.zeit,
});

export interface Schubladeninhalt {
  /** Je Platz (`ortSchluessel`) der gültige Entwurf und sein Wert. */
  je: Map<string, { wert: Wert; entwurf: Entwurf }>;
  /** Weitere Werte für einen schon belegten Platz (zwei gleichzeitige `POST`) – nicht gültig. */
  doppelt: Map<string, Wert[]>;
  /**
   * Die Personenliste der Dienstgruppe (PL-1) – der gültige Wert mit `art: 'dienstplaner-personenliste'`, `null` ohne.
   * Liegt nur zum **Lesen** hier: Entfernen, Doppelte und Umzug der Entwürfe fassen sie nie an (`je`/`doppelt` kennen sie
   * nicht). Bei zwei gleichzeitigen `POST` gewinnt dieselbe Regel wie bei Entwürfen (`gewinnt`).
   */
  personenliste: Personenliste | null;
  /** Der Wert, in dem die gültige Personenliste liegt (PL-2: den ändert das Schreiben) – `null` ohne Liste. */
  listeWert: Wert | null;
  /**
   * Weitere Werte mit einer Personenliste (zwei gleichzeitige `POST`) – nicht gültig. PL-2 löscht sie beim Schreiben der
   * Liste mit, damit sie nicht für immer dort liegen (wie `doppelt` bei Entwürfen).
   */
  listeDoppelt: Wert[];
  /**
   * Die gesperrten Plätze der Dienstgruppe (Z2, `sperren.ts`) – der gültige Wert mit `art: 'dienstplaner-sperren'`, `null`
   * ohne. **`'unlesbar'`**, sobald irgendein Wert dieser Art nicht zu lesen ist (andere Fassung, kaputte Form): Das heißt
   * nie „keine Sperren“ – wer schreibt, schreibt dann nichts. Entwürfe und Personenliste bleiben davon unberührt; und
   * umgekehrt fassen Entfernen, Umzug und Personenliste die Sperren nie an (`je`/`doppelt`/`listeWert` kennen sie nicht).
   */
  sperren: Sperren | 'unlesbar' | null;
  /** Der Wert, in dem die gültige Sperren-Liste liegt (das Schreiben ändert ihn) – `null` ohne. */
  sperrenWert: Wert | null;
  /** Weitere lesbare Werte mit Sperren (zwei gleichzeitige `POST`) – das Schreiben löscht sie mit. Nie unlesbare. */
  sperrenDoppelt: Wert[];
}

export function inhaltAusWerten(werte: Wert[]): Schubladeninhalt {
  const je = new Map<string, { wert: Wert; entwurf: Entwurf }>();
  const doppelt = new Map<string, Wert[]>();
  let liste: { wert: Wert; liste: Personenliste } | null = null;
  const listeDoppelt: Wert[] = [];
  let sperre: { wert: Wert; sperren: Sperren } | null = null;
  let sperrenUnlesbar = false;
  const sperrenDoppelt: Wert[] = [];
  for (const wert of werte) {
    const pl = personenlisteAus(wert);
    if (pl) {
      const neu = { wert, liste: pl };
      if (!liste) liste = neu;
      else if (gewinnt({ wert, ...pl }, { wert: liste.wert, ...liste.liste })) {
        listeDoppelt.push(liste.wert);
        liste = neu;
      } else listeDoppelt.push(wert);
      continue;
    }
    const sp = sperrenAus(wert);
    if (sp === 'unlesbar') sperrenUnlesbar = true;
    if (sp !== null) {
      if (sp !== 'unlesbar') {
        if (!sperre) sperre = { wert, sperren: sp };
        else if (gewinnt({ wert, ...sp }, { wert: sperre.wert, ...sperre.sperren })) {
          sperrenDoppelt.push(sperre.wert);
          sperre = { wert, sperren: sp };
        } else sperrenDoppelt.push(wert);
      }
      continue;
    }
    const entwurf = entwurfAus(wert);
    if (!entwurf) continue;
    const k = ortSchluessel(entwurf.ort);
    const da = je.get(k);
    const neu = { wert, entwurf };
    let verlierer: Wert | null = null;
    if (!da) je.set(k, neu);
    else if (gewinnt(standVon(neu), standVon(da))) {
      je.set(k, neu);
      verlierer = da.wert;
    } else verlierer = wert;
    if (verlierer) doppelt.set(k, [...(doppelt.get(k) ?? []), verlierer]);
  }
  return {
    je,
    doppelt,
    personenliste: liste?.liste ?? null,
    listeWert: liste?.wert ?? null,
    listeDoppelt,
    sperren: sperrenUnlesbar ? 'unlesbar' : (sperre?.sperren ?? null),
    sperrenWert: sperre?.wert ?? null,
    sperrenDoppelt,
  };
}

type Lesen = { ok: true; inhalt: Schubladeninhalt } | { ok: false; grund: EntwurfGrund };

/** Was ein Lese-/Schreibfehler heißen kann – Teilmenge von `EntwurfGrund`, auch für `verfuegbarkeit.ts`. */
export type FehlerGrund = Extract<EntwurfGrund, 'abgemeldet' | 'kein-recht' | 'voruebergehend'>;

/** Fehler → Grund: abgemeldet, kein Recht, sonst vorübergehend. Auch `verfuegbarkeit.ts` nutzt sie (eine Regel). */
export function grundAus(p: EntwurfPort, e: unknown): FehlerGrund {
  if (p.istAbgemeldet(e)) return 'abgemeldet';
  if (p.istKeinRecht(e)) return 'kein-recht';
  return 'voruebergehend';
}

/** Alle Entwürfe einer Schublade – **frisch**, nie aus einem Cache. */
export async function schubladeLesen(
  p: EntwurfPort,
  modul: number,
  kategorie: number,
): Promise<Lesen> {
  try {
    return { ok: true, inhalt: inhaltAusWerten(await werteLesen(p, modul, kategorie)) };
  } catch (e) {
    return { ok: false, grund: grundAus(p, e) };
  }
}

// ── Veraltet? ────────────────────────────────────────────────────────────────

/**
 * Steht in ChurchTools am Platz inzwischen etwas anderes als beim Eintragen? Dann gilt ChurchTools, und der
 * Entwurf wird nie gesendet (Alwin, 14.10.2026). Dieselbe Regel wie beim Senden (`gleicherStand`): Hat eine
 * angefragte Person inzwischen zugesagt, ist auch das eine Änderung (Alwin, 15.10.2026).
 */
export function entwurfVeraltet(entwurf: Entwurf, inChurchTools: Belegung): boolean {
  return !gleicherStand(entwurf.gesehen, inChurchTools);
}

// ── Speichern und Entfernen ──────────────────────────────────────────────────

/** Gleicher Inhalt (wer, wie gesendet, auf welchem Stand) – egal wer und wann. */
function gleicherInhalt(a: EntwurfEingabe, b: EntwurfEingabe): boolean {
  const ziel =
    a.ziel.art === 'frei'
      ? b.ziel.art === 'frei'
      : a.ziel.art === 'gast'
        ? b.ziel.art === 'gast' && a.ziel.name.trim() === b.ziel.name.trim()
        : b.ziel.art === 'person' && a.ziel.personId === b.ziel.personId;
  return ziel && a.modus === b.modus && gleicherStand(a.gesehen, b.gesehen);
}

/**
 * **Einen Entwurf speichern.** `erwartet` ist die Version, die der Planer gesehen hat (`null` = kein Entwurf):
 * Steht inzwischen eine andere da, wird **nicht** überschrieben (`konflikt`, mit `jetzt`). „Trotzdem
 * eintragen“ ruft das noch einmal mit der Version aus `jetzt` auf – eine bewusste zweite Entscheidung.
 */
export async function entwurfSpeichern(
  p: EntwurfPort,
  modul: number,
  kategorie: number,
  eingabe: EntwurfEingabe,
  erwartet: number | null,
): Promise<EntwurfErgebnis> {
  const k = ortSchluessel(eingabe.ort);
  // 1. Frisch lesen.
  const erst = await schubladeLesen(p, modul, kategorie);
  if (!erst.ok) return { ok: false, grund: erst.grund };
  const da = erst.inhalt.je.get(k) ?? null;
  // Schon so gespeichert (etwa ein früherer Versuch, der doch angekommen ist) → Erfolg ohne Schreiben.
  if (
    da &&
    gleicherInhalt(da.entwurf, eingabe) &&
    da.entwurf.von.personId === eingabe.von.personId
  ) {
    return { ok: true, entwurf: da.entwurf };
  }
  if ((da?.entwurf.version ?? null) !== erwartet) {
    return { ok: false, grund: 'konflikt', jetzt: da?.entwurf ?? null };
  }

  // 2. Schreiben – nie wiederholt.
  const neu: Entwurf = { ...eingabe, zeit: p.jetzt(), version: (da?.entwurf.version ?? 0) + 1 };
  const text = JSON.stringify({ art: ART, fassung: FASSUNG, ...neu } satisfies Ablage);
  if (text.length > MAX_ZEICHEN) return { ok: false, grund: 'zu-gross' };
  try {
    if (da) await wertAendern(p, modul, kategorie, da.wert.id, text, VERWEIGERT);
    else await wertAnlegen(p, modul, kategorie, text, VERWEIGERT);
  } catch (e) {
    const g = grundAus(p, e);
    if (g !== 'voruebergehend') return { ok: false, grund: g };
    // Gelöscht, während wir ändern wollten (gemessen: 404) – ein anderer war schneller.
    return nachlesen(
      p,
      modul,
      kategorie,
      neu,
      p.istNichtGefunden(e) ? 'konflikt' : 'voruebergehend',
    );
  }

  // 3. Nachlesen – erst was dasteht, ist der Erfolg.
  return nachlesen(p, modul, kategorie, neu, 'nicht-angekommen');
}

async function nachlesen(
  p: EntwurfPort,
  modul: number,
  kategorie: number,
  neu: Entwurf,
  sonst: EntwurfGrund,
): Promise<EntwurfErgebnis> {
  const l = await schubladeLesen(p, modul, kategorie);
  // Nicht lesbar: Ob es angekommen ist, weiß niemand – der Aufrufer behält die Eingabe.
  if (!l.ok) return { ok: false, grund: l.grund };
  const jetzt = l.inhalt.je.get(ortSchluessel(neu.ort))?.entwurf ?? null;
  const urteil = nachleseUrteil(jetzt, neu, jetzt?.von.personId === neu.von.personId, sonst);
  if (urteil === 'ok' && jetzt) return { ok: true, entwurf: jetzt };
  return { ok: false, grund: urteil === 'ok' ? sonst : urteil, jetzt };
}

/**
 * **Einen Entwurf entfernen** – nur, wenn noch die gesehene Version dasteht. Entfernt auch doppelte Werte
 * desselben Platzes. „Schon weg“ ist ein Erfolg.
 */
export async function entwurfEntfernen(
  p: EntwurfPort,
  modul: number,
  kategorie: number,
  ort: PlatzOrt,
  erwartet: number,
): Promise<EntwurfErgebnis> {
  const k = ortSchluessel(ort);
  const erst = await schubladeLesen(p, modul, kategorie);
  if (!erst.ok) return { ok: false, grund: erst.grund };
  const da = erst.inhalt.je.get(k);
  if (!da) return { ok: true, entwurf: null };
  if (da.entwurf.version !== erwartet) return { ok: false, grund: 'konflikt', jetzt: da.entwurf };

  // Erst den gültigen, dann die doppelten.
  const zuLoeschen = [da.wert, ...(erst.inhalt.doppelt.get(k) ?? [])];
  let abgebrochen: EntwurfGrund | null = null;
  try {
    for (const w of zuLoeschen) await wertLoeschen(p, modul, kategorie, w.id, VERWEIGERT);
  } catch (e) {
    const g = grundAus(p, e);
    if (g !== 'voruebergehend') return { ok: false, grund: g };
    abgebrochen = g;
  }

  const l = await schubladeLesen(p, modul, kategorie);
  if (!l.ok) return { ok: false, grund: l.grund };
  const rest = l.inhalt.je.get(k);
  if (!rest) return { ok: true, entwurf: null };
  // Ein Wert, den wir löschen wollten, steht noch da → nicht angekommen (bzw. unterbrochen). Ein anderer
  // Wert → jemand hat gleichzeitig eingetragen.
  const unserer = zuLoeschen.some((w) => w.id === rest.wert.id);
  return {
    ok: false,
    grund: unserer ? (abgebrochen ?? 'nicht-angekommen') : 'konflikt',
    jetzt: rest.entwurf,
  };
}

// ── Umtragen ─────────────────────────────────────────────────────────────────

/**
 * **Einen Entwurf auf einen anderen Platz umtragen** (Platzzahl geändert: ChurchTools nummeriert die Plätze eines
 * Dienstes dabei neu, der Entwurf muss auf die neue Nummer – `umnummerieren.ts` rechnet, wohin). Derselbe Wert
 * (gleiche Wert-ID) bekommt den neuen Ort und `version + 1`.
 *
 * Wie beim Speichern und Entfernen: frisch lesen → am alten Ort muss die `erwartet`e Version stehen, am neuen Ort
 * **nichts** (sonst `konflikt`, nichts geschrieben) → schreiben, nie wiederholt → nachlesen. Doppelte Werte am alten
 * Ort werden **zuerst** gelöscht – bliebe einer nach dem Umtragen zurück, stünde er dort als „gültiger“ Entwurf wieder
 * auf (wie bei `entwurfEntfernen`); scheitert das Löschen, ist noch nichts umgetragen. Ein vorübergehender Fehler
 * löscht und verwirft nichts: Der Entwurf liegt dann am alten oder am neuen Ort, nachgelesen entscheidet.
 */
export async function entwurfUmziehen(
  p: EntwurfPort,
  modul: number,
  kategorie: number,
  von: PlatzOrt,
  nach: PlatzOrt,
  erwartet: number,
): Promise<EntwurfErgebnis> {
  const kVon = ortSchluessel(von);
  const kNach = ortSchluessel(nach);
  // 1. Frisch lesen.
  const erst = await schubladeLesen(p, modul, kategorie);
  if (!erst.ok) return { ok: false, grund: erst.grund };
  const da = erst.inhalt.je.get(kVon);
  if (!da) return { ok: false, grund: 'konflikt', jetzt: null };
  if (da.entwurf.version !== erwartet) return { ok: false, grund: 'konflikt', jetzt: da.entwurf };
  const besetzt = erst.inhalt.je.get(kNach);
  if (besetzt) return { ok: false, grund: 'konflikt', jetzt: besetzt.entwurf };

  const neu: Entwurf = {
    ...da.entwurf,
    ort: nach,
    zeit: p.jetzt(),
    version: da.entwurf.version + 1,
  };
  const text = JSON.stringify({ art: ART, fassung: FASSUNG, ...neu } satisfies Ablage);
  if (text.length > MAX_ZEICHEN) return { ok: false, grund: 'zu-gross' };

  // 2. Schreiben – nie wiederholt. Erst die doppelten Werte des alten Ortes, dann der Umzug selbst.
  let sonst: EntwurfGrund = 'nicht-angekommen';
  try {
    for (const w of erst.inhalt.doppelt.get(kVon) ?? [])
      await wertLoeschen(p, modul, kategorie, w.id, VERWEIGERT);
    await wertAendern(p, modul, kategorie, da.wert.id, text, VERWEIGERT);
  } catch (e) {
    const g = grundAus(p, e);
    if (g !== 'voruebergehend') return { ok: false, grund: g };
    // Gelöscht, während wir ändern wollten (gemessen: 404) – ein anderer war schneller.
    sonst = p.istNichtGefunden(e) ? 'konflikt' : 'voruebergehend';
  }

  // 3. Nachlesen – erst was dasteht, ist der Erfolg: am neuen Ort unser Stand, am alten nichts mehr.
  const l = await schubladeLesen(p, modul, kategorie);
  if (!l.ok) return { ok: false, grund: l.grund };
  const jetzt = l.inhalt.je.get(kNach)?.entwurf ?? null;
  const rest = l.inhalt.je.get(kVon)?.entwurf ?? null;
  if (
    jetzt &&
    jetzt.version === neu.version &&
    jetzt.zeit === neu.zeit &&
    jetzt.von.personId === neu.von.personId &&
    !rest
  ) {
    return { ok: true, entwurf: jetzt };
  }
  // Am neuen Ort steht etwas anderes als unser Stand: ein anderer Planer war gleichzeitig dran.
  if (jetzt && jetzt.version >= neu.version && jetzt.zeit !== neu.zeit) {
    return { ok: false, grund: 'konflikt', jetzt };
  }
  return { ok: false, grund: sonst, jetzt: rest ?? jetzt };
}
