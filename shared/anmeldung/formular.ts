/**
 * **Formular-Modell der Anmeldungen** (#474, Bauplan Anmeldungen A1 Teil 2).
 *
 * EIN Feldmodell für den Baukasten der Erweiterung, die Vorschau, das öffentliche Formular und die
 * Nachprüfung. Dazu die Regeln, die an ChurchTools hängen und an der Test-Instanz gemessen sind
 * (A0, 09.10.2026):
 *
 *  - Jedes Formularfeld wird ein **Gruppenfeld** (Spalte der Mitgliedertabelle). Felder, die beim
 *    Anmelden befüllt werden, müssen im Anmeldeformular von ChurchTools freigegeben sein
 *    (`useInRegistrationForm`) – ein ausgeblendetes Feld lehnt ChurchTools ab.
 *  - **Mehrfachauswahl** nimmt ChurchTools bei der anonymen Anmeldung nur mit EINEM Wert an → wir
 *    speichern „Mehrere Antworten“ als Text.
 *  - Die öffentlichen Einstellungen (Preise, Aufbau, Gestaltung) liegen in der **Beschreibung der
 *    Anmeldegruppe** – die ist ohne Login lesbar, fasst aber höchstens **5.000 Zeichen**. Der
 *    Erweiterungs-Speicher ist ohne Login nicht lesbar. Seit A5 **gepackt und unsichtbar** (siehe
 *    `einstellungenAlsText`).
 */
import { z } from 'zod';
import { ausBase64url, base64url } from '../ct/packen';

/** Lag bis O9-1 (11.11.2026) hier; jetzt in `shared/ct/datum.ts`, weil auch das Organigramm (Gruppenwechsel) es braucht. */
export { alterAm } from '../ct/datum';
import { deflateSync, inflateSync, strFromU8, strToU8 } from 'fflate';
import type { PreisRegeln } from './preis';
import type { NachweisLage } from './nachweisAmpel';
import type { Begrenzung } from './begrenzung';
import type { Bezahlung } from './bezahlung';
import { bezahlungSchema } from './bezahlungSchema';
import { MAX_ABSCHNITT_FARBEN, mitVorgaben, vorlageVon } from './gestaltung';
import {
  ANTWORT_MAX,
  KURZ_MAX,
  antwortBedingungSchema,
  bedingungFehler,
  bedingungSchema,
  feldSichtbar,
  festeAntworten,
  kurzname,
  wahlAntworten,
  type AntwortBedingung,
  type Bedingung,
} from './bedingungen';
import {
  freiGewaehlt,
  freiMitText,
  freiName,
  freiSchluessel,
  freiText,
  kannFrei,
} from './freieAntwort';
import { adresseAus, type AdresseAntwort } from './adresse';
// Aus `reihe.ts` (ohne Laufzeit-Importe), nicht aus `teilnehmende.ts` – sonst ein Ring über `bedingungen.ts`.
import { gefragt } from './reihe';
import { formularAdresseAus } from './oeffentlich';
import { GRUPPENFELD_MAX } from './feldwert';
import { rechtsLinkFelder, type RechtsLinkAngaben } from './rechtsLinks';
import {
  listePruefen,
  listeEinstellungFehler,
  summenSpalte,
  type ListeAntwort,
  type ListeEinstellung,
  listeSchema,
} from './zeilenListe';

export type Feldtyp =
  | 'name'
  | 'email'
  | 'tel'
  | 'text'
  | 'textarea'
  | 'janein'
  | 'check'
  | 'radio'
  | 'select'
  | 'multi'
  | 'date'
  | 'number'
  | 'info'
  | 'ueberschrift'
  | 'trenner'
  | 'privacy'
  | 'price'
  // A6-2b: zusammengesetzte Bausteine (Alwin, 14./15.10.2026, Entwurf `a6-2b-entwurf-v2`).
  | 'erziehungsberechtigte'
  | 'unterschrift'
  // F2a: Beginn eines neuen Schritts (Seitenumbruch, Klick-Runden 7/8) – ein Text-Baustein mit Namen.
  | 'schritt'
  // F4: Straße, PLZ, Ort – Personenfelder in ChurchTools (`adresse.ts`).
  | 'adresse'
  // E77: Frau / Herr – Personenfeld `sexId` in ChurchTools (`anrede.ts`).
  | 'anrede'
  // F6: Liste mit Zeilen (`zeilenListe.ts`).
  | 'liste';

/**
 * **Nur Text, keine Frage** – Hinweistext, Zwischenüberschrift, Trennlinie (A5). Keine Antwort, keine Spalte in
 * ChurchTools, kein „Pflicht“. Die EINE Stelle für diese Regel (Prüfung, Ablage, Darstellung, Baukasten).
 */
export function nurText(typ: Feldtyp): boolean {
  return typ === 'info' || typ === 'ueberschrift' || typ === 'trenner' || typ === 'schritt';
}

/** `fest` = immer dabei, `standard` = vorgegeben, an/aus; `eigen` = aus dem Baukasten; `preis` = aus den Preisen. */
export type Feldart = 'fest' | 'standard' | 'eigen' | 'preis';
export type Feldzustand = 'aus' | 'freiwillig' | 'pflicht';

export interface Feld {
  id: string;
  art: Feldart;
  typ: Feldtyp;
  /** Frage bzw. Beschriftung; bei `check` der Text neben dem Kästchen, bei `info` die Überschrift. */
  frage: string;
  hilfe: string;
  zustand: Feldzustand;
  /** Antworten bei `radio`, `select`, `multi`. */
  antworten: string[];
  /** Nur bei `typ: 'anrede'`: Antworten „weiblich“/„männlich“ statt „Frau“/„Herr“ (`anrede.ts`). */
  worte?: 'geschlecht';
  /**
   * Antworten, die aus dem Formular entfernt wurden, die aber schon jemand gewählt hat (A5, Alwin:
   * „ausblenden“). Sie bleiben in ChurchTools stehen – sonst wäre die Wahl der Person still weg (gemessen) –,
   * das Formular bietet sie nicht mehr an.
   */
  verborgen?: string[];
  /** **Nur zeigen, wenn …** (F1a) – fehlt sie, ist die Frage immer zu sehen (`bedingungen.ts`). */
  bed?: Bedingung;
  /** Einzelne Antworten nur wählbar, wenn … – Schlüssel ist die Antwort (F1a, „Gruppenleiter“ nur für Getaufte). */
  antwortBed?: Record<string, AntwortBedingung>;
  /** Freiwilliger Kurzname für Regel-Liste und Fenster (Klick-Runde 4); sonst wird die Frage gekürzt. */
  kurz?: string;
  /** **Freie Antwort** (F3) – die letzte Antwort einer Auswahl, mit Textfeld je nach Frage (`freieAntwort.ts`). */
  frei?: FreieAntwort;
  /** **Liste mit Zeilen** (F6): Spalten und Höchstzahl Zeilen (`zeilenListe.ts`) – nur bei `typ: 'liste'`. */
  liste?: ListeEinstellung;
  /**
   * **Nur für die erste Person** (A2-1, E87) – bei einer Personenfrage: Bei „Weitere Personen“ (`wer: 'familie'`)
   * wird sie nur Person 1 gestellt, nicht den weiteren. Fehlt die Angabe, ist die Frage „auch für weitere Personen“
   * angehakt (so lesen sich ältere Einstellungen unverändert). Gespeichert wird nur `true`, nie `false`.
   * Die Regel steht in `teilnehmende.ts` (`gefragt`).
   */
  nurErste?: true;
  /**
   * **Steht unter dem Kasten** (A2-1, E87) – bei einer Frage der Anmeldung: Sie steht im öffentlichen Formular
   * unter dem Kasten „Weitere Personen“/„Kinder“ statt darüber. Trägt kein Feld die Angabe, stehen Preis und
   * Datenschutz unten (Lese-Übergang, `teilnehmende.ts`: `mitKastenMarken`). Gespeichert wird nur `true`.
   */
  unterKasten?: true;
  /**
   * **Stelle in der gemischten Reihenfolge** (G2) – nur wenn sich jede Person selbst anmeldet (`wer: 'einzeln'`) und
   * Anmeldungs- und Personenfragen wirklich gemischt sind. Gelesen und geschrieben nur über `mischen.ts`.
   */
  rang?: number;
}

/** Die freie Antwort einer Auswahlfrage (F3, Klick-Runde 9). */
export interface FreieAntwort {
  /** Beschriftung, vorbelegt „Sonstiges“ – in ChurchTools eine normale Antwort der Auswahl. */
  name: string;
  /** Das Textfeld: klappt nach dem Wählen auf, steht immer da (Tippen wählt mit) oder fehlt. */
  textfeld: 'auf' | 'immer' | 'ohne';
}

export interface Formular {
  /** Einmal pro Anmeldung (bei Kinder-Events: Kontakt der Eltern). */
  anmeldung: Feld[];
  /** Wiederholt sich für jede angemeldete Person. */
  person: Feld[];
}

/**
 * Bausteine des Baukastens (ohne die festen und vorgegebenen Felder): eigene Fragen und Gestaltung. Die
 * empfohlenen Bausteine (Telefon, Geburtsdatum …) stehen in `baukasten.ts` (`EMPFOHLEN`).
 */
export const BAUSTEINE: { typ: Feldtyp; name: string; gruppe: 'frage' | 'gestaltung' }[] = [
  { typ: 'text', name: 'Kurzer Text', gruppe: 'frage' },
  { typ: 'textarea', name: 'Langer Text', gruppe: 'frage' },
  { typ: 'janein', name: 'Ja / Nein', gruppe: 'frage' },
  { typ: 'check', name: 'Ankreuzen', gruppe: 'frage' },
  { typ: 'radio', name: 'Eine Antwort', gruppe: 'frage' },
  { typ: 'select', name: 'Auswahlliste', gruppe: 'frage' },
  { typ: 'multi', name: 'Mehrere Antworten', gruppe: 'frage' },
  { typ: 'date', name: 'Datum', gruppe: 'frage' },
  { typ: 'number', name: 'Zahl', gruppe: 'frage' },
  { typ: 'liste', name: 'Liste mit Zeilen', gruppe: 'frage' },
  { typ: 'ueberschrift', name: 'Überschrift', gruppe: 'gestaltung' },
  { typ: 'info', name: 'Hinweistext', gruppe: 'gestaltung' },
  { typ: 'trenner', name: 'Trennlinie', gruppe: 'gestaltung' },
  // F2c: beginnt eine neue Seite des Formulars (`formularSchritte.ts`) – geht überall, auch mitten in den Personen.
  { typ: 'schritt', name: 'Neuer Schritt', gruppe: 'gestaltung' },
];

export interface Vorgaben {
  /** Geburtsdatum abfragen (Pflicht) – nötig für Preise nach Alter und den Check-in. */
  geburtsdatum?: boolean;
  telefon?: Feldzustand;
  foto?: Feldzustand;
}

function feld(
  id: string,
  art: Feldart,
  typ: Feldtyp,
  frage: string,
  zustand: Feldzustand,
  hilfe = '',
): Feld {
  return { id, art, typ, frage, hilfe, zustand, antworten: [] };
}

/** **Das Grundformular** einer neuen Veranstaltung. Name, E-Mail und Datenschutz sind immer dabei. */
export function standardFormular(v: Vorgaben = {}): Formular {
  return {
    anmeldung: [
      feld('name', 'fest', 'name', 'Name', 'pflicht'),
      feld('mail', 'fest', 'email', 'E-Mail', 'pflicht'),
      feld('tel', 'standard', 'tel', 'Telefon', v.telefon ?? 'freiwillig', 'für Rückfragen'),
      feld('note', 'standard', 'textarea', 'Bemerkungen', 'freiwillig'),
      feld('price', 'preis', 'price', 'Auswahl und Extras', 'pflicht'),
      feld('priv', 'fest', 'privacy', 'Datenschutz', 'pflicht'),
    ],
    person: [
      feld('pname', 'fest', 'name', 'Name', 'pflicht'),
      feld('birth', 'standard', 'date', 'Geburtsdatum', v.geburtsdatum ? 'pflicht' : 'aus'),
      feld(
        'allergy',
        'standard',
        'text',
        'Allergien oder Unverträglichkeiten',
        'freiwillig',
        'z. B. Laktose, Nüsse',
      ),
      feld('foto', 'standard', 'janein', 'Dürfen Fotos veröffentlicht werden?', v.foto ?? 'aus'),
    ],
  };
}

function alleFelder(f: Formular): Feld[] {
  return [...f.anmeldung, ...f.person];
}

/** Wird das Geburtsdatum abgefragt? Die EINE Stelle – die Karte „Formular“ und der Baukasten lesen hier. */
export function geburtsdatumAn(f: Formular): boolean {
  const b = alleFelder(f).find((x) => x.id === 'birth');
  return !!b && b.zustand !== 'aus';
}

/** Geburtsdatum an (Pflicht) oder aus – ohne „freiwillig“, weil die Preise nach Alter es brauchen. */
export function setzeGeburtsdatum(f: Formular, an: boolean): Formular {
  const neu = (liste: Feld[]) =>
    liste.map((x) =>
      x.id === 'birth' ? { ...x, zustand: an ? ('pflicht' as const) : ('aus' as const) } : x,
    );
  return { anmeldung: neu(f.anmeldung), person: neu(f.person) };
}

/** Eine erziehungsberechtigte Person (Baustein „Erziehungsberechtigte“). */
export interface Erziehungsberechtigter {
  vor: string;
  nach: string;
  tel: string;
}

/** Antwort des Bausteins „Erziehungsberechtigte“: eine Person Pflicht, eine zweite freiwillig, dazu das Häkchen. */
export interface ErziehungsAntwort {
  personen: Erziehungsberechtigter[];
  einverstanden: boolean;
}

/** Antwort des Bausteins „Unterschrift“: die Striche als Text (`unterschrift.ts`). */
export interface UnterschriftAntwort {
  striche: string;
}

/** Antwort eines Feldes: Text, Ja/Nein, angekreuzt, gewählte Antworten, Name, zusammengesetzte Bausteine. */
export type Antwort =
  | string
  | boolean
  | string[]
  | { vor: string; nach: string }
  | ErziehungsAntwort
  | UnterschriftAntwort
  | AdresseAntwort
  | ListeAntwort
  | undefined;

/** Die Antwort als „Erziehungsberechtigte“ – oder leer, wenn sie etwas anderes ist. */
export function erziehungAus(w: Antwort): ErziehungsAntwort {
  const x = w as Partial<ErziehungsAntwort> | undefined;
  return {
    personen: Array.isArray(x?.personen) ? x.personen : [],
    einverstanden: x?.einverstanden === true,
  };
}

/** Die Striche der Unterschrift – `''`, wenn (noch) nicht unterschrieben. */
export function unterschriftAus(w: Antwort): string {
  const x = w as Partial<UnterschriftAntwort> | undefined;
  return typeof x?.striche === 'string' ? x.striche : '';
}

export interface Antworten {
  anmeldung: Record<string, Antwort>;
  personen: Record<string, Antwort>[];
}

const MAIL = /^[^@\s]+@[^@\s]+\.[^@\s]+$/;

/** Sieht wie eine E-Mail-Adresse aus – dieselbe Prüfung für das Formular und den Kontakt der Veranstaltung. */
export function mailGueltig(s: string): boolean {
  return MAIL.test(s.trim());
}

/**
 * **Nur, was die Personen betrifft** – aus `pruefeAntworten`, für „Person dazu“ von Hand (F2d): Die Kontakt-Antworten
 * stehen schon bei der Anmeldung. Geprüft wird trotzdem mit dem GANZEN Formular – sonst fehlten die Schritte und
 * Bedingungen aus dem Kontakt-Teil, und eine Frage in einem übersprungenen Schritt wäre Pflicht.
 */
export function nurPersonenPfade(wege: string[]): string[] {
  return wege.filter((w) => w.startsWith('personen.'));
}

/**
 * **Passt dieser Text nicht in eine Spalte in ChurchTools?** (F6b, M9) – gezählt wie geschickt (ohne Leerraum an den
 * Enden). Die EINE Stelle für Formular und Zähler unter dem Feld (`FeldEingabe`).
 */
export function zuLang(text: string): boolean {
  return text.trim().length > GRUPPENFELD_MAX;
}

/**
 * **Welche Pflichtangaben fehlen** – Schlüssel wie `anmeldung.mail`, `personen.1.birth`,
 * `anmeldung.name.vor`. Leer = alles da. Dieselbe Prüfung im Formular und in der Nachprüfung. Mit `wer`: Eine
 * Personenfrage „nur für die erste Person“ wird nur bei ihr geprüft (`gefragt`, A2-3b) – bei den weiteren steht sie
 * gar nicht da.
 */
export function pruefeAntworten(
  e: Pick<OeffentlicheEinstellungen, 'wer' | 'formular'>,
  a: Antworten,
): string[] {
  const f = e.formular;
  const fehlt: string[] = [];
  const pruefe = (x: Feld, alle: Record<string, Antwort>, pfad: string) => {
    const wert = alle[x.id];
    if (nurText(x.typ) || x.typ === 'price' || x.zustand === 'aus') return;
    if (x.typ === 'email' && typeof wert === 'string' && wert.trim() && !mailGueltig(wert)) {
      fehlt.push(pfad);
      return;
    }
    // F6b: Eine Text-Spalte fasst 4.000 Zeichen, und ohne Login kürzt ChurchTools still (M9) – zu lange Antworten halten
    // auf, auch bei „freiwillig“ (`<pfad>.lang`; der Text der freien Antwort `<pfad>.freilang`). Nie kürzen.
    if (typeof wert === 'string' && zuLang(wert)) fehlt.push(`${pfad}.lang`);
    if (freiMitText(x) && zuLang(freiText(alle, x.id))) fehlt.push(`${pfad}.freilang`);
    // F6: Angefangene Zeilen und eine zu lange Liste halten auch bei „freiwillig“ auf (`zeilenListe.ts`).
    if (x.typ === 'liste') {
      for (const teil of listePruefen(x.liste, wert, x.zustand === 'pflicht'))
        fehlt.push(teil ? `${pfad}.${teil}` : pfad);
      return;
    }
    if (x.zustand !== 'pflicht') return;
    // F3: Gewählt mit Textfeld → der Text ist Pflicht, wenn es die Frage ist (Klick-Runde 9).
    if (freiMitText(x) && freiGewaehlt(x, wert) && !freiText(alle, x.id))
      fehlt.push(`${pfad}.frei`);
    if (x.typ === 'name') {
      const n = (wert ?? {}) as { vor?: string; nach?: string };
      if (!n.vor?.trim()) fehlt.push(`${pfad}.vor`);
      if (!n.nach?.trim()) fehlt.push(`${pfad}.nach`);
      return;
    }
    if (x.typ === 'check' || x.typ === 'privacy') {
      if (wert !== true) fehlt.push(pfad);
      return;
    }
    if (x.typ === 'multi') {
      if (!Array.isArray(wert) || wert.length === 0) fehlt.push(pfad);
      return;
    }
    // Erziehungsberechtigte: die erste Person ganz (Name, Telefon) und das Häkchen; die zweite ist freiwillig.
    if (x.typ === 'erziehungsberechtigte') {
      const e = erziehungAus(wert);
      const erste = e.personen[0];
      for (const teil of ['vor', 'nach', 'tel'] as const)
        if (!erste?.[teil]?.trim()) fehlt.push(`${pfad}.0.${teil}`);
      if (!e.einverstanden) fehlt.push(`${pfad}.ok`);
      return;
    }
    if (x.typ === 'unterschrift') {
      if (!unterschriftAus(wert)) fehlt.push(pfad);
      return;
    }
    // F4: Adresse als Pflicht – alle drei Teile.
    if (x.typ === 'adresse') {
      const ad = adresseAus(wert);
      for (const teil of ['strasse', 'plz', 'ort'] as const)
        if (!ad[teil].trim()) fehlt.push(`${pfad}.${teil}`);
      return;
    }
    if (typeof wert !== 'string' || !wert.trim()) fehlt.push(pfad);
  };
  // F1a: Pflicht gilt nur, solange die Frage zu sehen ist.
  for (const x of f.anmeldung)
    if (feldSichtbar(f, x, a)) pruefe(x, a.anmeldung, `anmeldung.${x.id}`);
  if (a.personen.length === 0) fehlt.push('personen');
  a.personen.forEach((p, i) => {
    for (const x of f.person)
      if (gefragt(e, x, i) && feldSichtbar(f, x, a, i)) pruefe(x, p, `personen.${i}.${x.id}`);
  });
  return fehlt;
}

/**
 * **Was an einem Feld nicht stimmt** – die EINE Regel für den Baukasten (Anzeige direkt am Feld, bevor
 * gespeichert wird) und `pruefeFormular` (beim Speichern). `null` = in Ordnung.
 */
export function feldFehler(x: Feld): string | null {
  // F2: Der Name eines Schritts ist Pflicht (Klick-Runde 7) – er steht oben im Formular.
  if (x.typ === 'schritt' && !x.frage.trim()) return 'Bitte einen Namen für den Schritt eintragen.';
  if (x.art === 'eigen' && x.typ !== 'trenner' && !x.frage.trim())
    return nurText(x.typ) ? 'Bitte einen Text eintragen.' : 'Bitte eine Frage eintragen.';
  if (
    (x.typ === 'radio' || x.typ === 'select' || x.typ === 'multi') &&
    x.antworten.filter((s) => s.trim()).length < 2
  )
    return 'Bitte mindestens zwei Antworten eintragen.';
  if (x.typ === 'liste') {
    const fehlt = listeEinstellungFehler(x.liste);
    if (fehlt) return fehlt;
  }
  if (x.frei) {
    if (!kannFrei(x)) return 'Eine freie Antwort gibt es nur bei Auswahlfragen.';
    const name = x.frei.name.trim();
    if (!name) return 'Bitte eine Beschriftung für die freie Antwort eintragen.';
    if (festeAntworten(x).some((a) => a.trim() === name))
      return `„${name}“ gibt es schon als Antwort – die freie Antwort braucht eine eigene Beschriftung.`;
  }
  return null;
}

/** Was an einem Formular nicht stimmt – beim Speichern im Baukasten. */
export function pruefeFormular(f: Formular): string[] {
  const fehler: string[] = [];
  const ids = alleFelder(f).map((x) => x.id);
  if (new Set(ids).size !== ids.length) fehler.push('Zwei Felder haben dieselbe Kennung.');
  for (const x of alleFelder(f)) {
    const fehlt = feldFehler(x);
    if (fehlt) fehler.push(x.frage.trim() ? `„${x.frage}“: ${fehlt}` : fehlt);
  }
  for (const id of ['name', 'mail', 'priv'])
    if (!f.anmeldung.some((x) => x.id === id && x.zustand === 'pflicht'))
      fehler.push('Name, E-Mail und Datenschutz müssen dabei sein.');
  fehler.push(...bedingungFehler(f));
  return [...new Set(fehler)];
}

// ── Ablage in ChurchTools ──────────────────────────────────────────────────────────────────────

/** Wo ein Feld in ChurchTools liegt. `fieldTypeCode` wie bei `POST /groups/{id}/memberfields/group`. */
export type CtAblage =
  | { ort: 'person'; feld: 'firstName/lastName' | 'email' | 'birthday' | 'adresse' | 'anrede' }
  | {
      ort: 'gruppenfeld';
      fieldTypeCode:
        | 'text'
        | 'textarea'
        | 'checkbox'
        | 'radioselect'
        | 'select'
        | 'multiselect'
        | 'date'
        | 'number';
      optionen: string[];
    }
  | { ort: 'keins' };

/**
 * **Wo ein Feld in ChurchTools gespeichert wird.** Name, E-Mail, Geburtsdatum, Adresse (F4) und Anrede (E77) sind
 * Personenfelder; Hinweistext, Preisbereich und Datenschutz haben kein eigenes Gruppenfeld (Preis: siehe `SYSTEMFELDER`).
 */
export function ctAblage(x: Feld): CtAblage {
  switch (x.typ) {
    case 'name':
      return { ort: 'person', feld: 'firstName/lastName' };
    case 'email':
      return { ort: 'person', feld: 'email' };
    case 'adresse':
      return { ort: 'person', feld: 'adresse' };
    case 'anrede':
      return { ort: 'person', feld: 'anrede' };
    case 'info':
    case 'ueberschrift':
    case 'trenner':
    case 'schritt':
    case 'price':
    case 'privacy':
      return { ort: 'keins' };
    case 'date':
      return x.id === 'birth'
        ? { ort: 'person', feld: 'birthday' }
        : { ort: 'gruppenfeld', fieldTypeCode: 'date', optionen: [] };
    // F3: Die Optionen in ChurchTools sind die Antworten samt freier Antwort – dieselbe Liste wie für die Bedingungen.
    case 'janein':
      return { ort: 'gruppenfeld', fieldTypeCode: 'radioselect', optionen: wahlAntworten(x) };
    case 'check':
      return { ort: 'gruppenfeld', fieldTypeCode: 'checkbox', optionen: [] };
    case 'radio':
      return { ort: 'gruppenfeld', fieldTypeCode: 'radioselect', optionen: wahlAntworten(x) };
    case 'select':
      return { ort: 'gruppenfeld', fieldTypeCode: 'select', optionen: wahlAntworten(x) };
    // F5c: Mehrfachauswahl als echtes `multiselect` – anonym mit mehreren Werten (gemessen F0, 08.11.2026; A0 maß noch
    // „nur ein Wert“, überholt), zurück als Liste der Options-Nummern (17.11.2026). Ältere Veranstaltungen haben eine
    // Text-Spalte („Wandern, Spiele“) – die bleibt (`feldSpeichern`, `ctWert`).
    case 'multi':
      return { ort: 'gruppenfeld', fieldTypeCode: 'multiselect', optionen: wahlAntworten(x) };
    case 'tel':
    case 'text':
      return { ort: 'gruppenfeld', fieldTypeCode: 'text', optionen: [] };
    // A6-2b: Erziehungsberechtigte lesbar als Text („Erna Muster, 0151 …“); bei der Unterschrift „✓ Erna Muster,
    // 15.10.2026“ – die Striche liegen in einer zweiten Spalte (`ctZusatzSpalten`).
    // F6: auch die Liste – lesbar („Gegenstand · Anzahl …“, eine Zeile je Eintrag); die Zeilen in „(Daten)“.
    case 'textarea':
    case 'erziehungsberechtigte':
    case 'liste':
      return { ort: 'gruppenfeld', fieldTypeCode: 'textarea', optionen: [] };
    case 'unterschrift':
      return { ort: 'gruppenfeld', fieldTypeCode: 'text', optionen: [] };
    case 'number':
      return { ort: 'gruppenfeld', fieldTypeCode: 'number', optionen: [] };
  }
}

/**
 * Wie lang der Name einer Spalte in ChurchTools sein darf – **2 bis 100 Zeichen** (gemessen 09.12.2026 in der
 * Test-Instanz: ein `PATCH` mit 117 Zeichen antwortet 400 „Die Länge der Eingabe muss zwischen 2 und 100 sein.“).
 */
export const CT_FELDNAME_MAX = 100;

/** Einen Text auf höchstens `max` Zeichen kürzen – gekürzt endet er auf „…“. */
export function kuerzeAuf(text: string, max: number): string {
  const t = text.trim();
  return t.length <= max ? t : `${t.slice(0, Math.max(1, max - 1)).trimEnd()}…`;
}

/**
 * **Der Name einer weiteren Spalte** („Frage (Sonstiges)“, „Frage (Daten)“): Gekürzt wird nur die Frage, der Zusatz
 * bleibt stehen – sonst hieße die Spalte bei einer langen Frage wie die Frage selbst und bekäme in `ctFeldName` bloß
 * „(2)“; in der Liste wäre nicht mehr zu erkennen, was darin steht (Abnahme AC 2027, 09.12.2026).
 */
export function zusatzName(frage: string, zusatz: string): string {
  const ende = ` (${zusatz})`;
  return kuerzeAuf(frage, CT_FELDNAME_MAX - ende.length) + ende;
}

/**
 * **Weitere Spalten eines Felds** – die Striche der Unterschrift (Alwin, 15.10.2026: „zwei Spalten“): In der ersten
 * steht lesbar, wer wann unterschrieben hat, in dieser die Striche (höchstens 4.000 Zeichen, gemessen). Und der Text
 * der freien Antwort (F3): „Frage (Beschriftung)“ – die Auswahl in ChurchTools kennt nur feste Antworten.
 * Ihre Nummer steht in `ctFelder` unter dem `schluessel` (`<Feld-ID>.daten`, `<Feld-ID>.frei`).
 */
export function ctZusatzSpalten(
  x: Feld,
): { schluessel: string; name: string; fieldTypeCode: 'textarea' | 'text' | 'number' }[] {
  if (x.typ === 'unterschrift')
    return [
      {
        schluessel: `${x.id}.daten`,
        name: zusatzName(x.frage, 'Daten'),
        fieldTypeCode: 'textarea',
      },
    ];
  // F6 (E1): die Zeilen in fester Form – und mit „Summe zeigen“ ein Zahl-Feld, in ChurchTools sortier- und filterbar.
  if (x.typ === 'liste') {
    const summe = listeSummenName(x);
    return [
      {
        schluessel: `${x.id}.daten`,
        name: zusatzName(x.frage, 'Daten'),
        fieldTypeCode: 'textarea',
      },
      ...(summe
        ? [{ schluessel: `${x.id}.summe`, name: summe, fieldTypeCode: 'number' as const }]
        : []),
    ];
  }
  if (freiMitText(x))
    return [
      {
        schluessel: freiSchluessel(x.id),
        name: zusatzName(x.frage, freiName(x)!),
        fieldTypeCode: 'text',
      },
    ];
  return [];
}

/**
 * **Wie die Summe einer Liste heißt** (E49): „Kurzname – Summe Spaltenname“ – die Spalte in ChurchTools und die
 * Summen-Spalte der Tabelle (F6c), eine Stelle. `null` ohne „Summe zeigen“.
 */
export function listeSummenName(x: Feld): string | null {
  const summe = x.typ === 'liste' && x.liste ? summenSpalte(x.liste) : null;
  return summe ? `${kurzname(x)} – Summe ${summe.name.trim()}` : null;
}

/**
 * **Die Schlüssel aller weiteren Spalten eines Felds**, die in `ctFelder` stehen (`<Feld-ID>.daten`, `.frei`, `.summe`) –
 * auch solche, die das Feld heute nicht mehr hat (Summe ausgeschaltet, freie Antwort entfernt, anderer Fragetyp). Die
 * EINE Stelle für „was gehört noch zu diesem Feld?“ beim Speichern, Löschen und Ändern des Fragetyps.
 */
export function zusatzSchluessel(ctFelder: Record<string, number>, feldId: string): string[] {
  return Object.keys(ctFelder).filter((k) => k.startsWith(`${feldId}.`));
}

/**
 * Gruppenfelder, die jede Anmeldegruppe zusätzlich bekommt. Betrag und Aufschlüsselung als **Text**
 * (A0: Zahlen erscheinen in Mails als „180.8“). Alle beim Anmelden befüllten Felder müssen im
 * ChurchTools-Anmeldeformular freigegeben sein – auch wenn unsere Seite sie nicht als Eingabe zeigt.
 */
export const SYSTEMFELDER = [
  // Variante A (A6-2, #548): Mitglied werden nur die Teilnehmenden – der Name der Kontaktperson steht hier.
  { id: 'kontakt', name: 'Angemeldet von', fieldTypeCode: 'text', beimAnmelden: true },
  // A6-5a (#612): jede Person wird einzeln angemeldet (#602) – die Nummer hält eine Anmeldung zusammen.
  { id: 'nr', name: 'Anmelde-Nr.', fieldTypeCode: 'text', beimAnmelden: true },
  { id: 'betrag', name: 'Betrag', fieldTypeCode: 'text', beimAnmelden: true },
  {
    id: 'aufschluesselung',
    name: 'Aufschlüsselung',
    fieldTypeCode: 'textarea',
    beimAnmelden: true,
  },
  { id: 'auswahl', name: 'Auswahl', fieldTypeCode: 'text', beimAnmelden: true },
  { id: 'extras', name: 'Extras', fieldTypeCode: 'text', beimAnmelden: true },
  { id: 'bezahlt', name: 'Bezahlt', fieldTypeCode: 'checkbox', beimAnmelden: false },
  { id: 'bezahltAm', name: 'Bezahlt am', fieldTypeCode: 'date', beimAnmelden: false },
  // A7-2: Ältere Veranstaltungen bekommen das Feld beim ersten „bezahlt“ (`zahlungSpeichern`). Ans Ende: Die Reihenfolge
  // bestimmt die Plätze der Sicherung (`sicherungSchreiben`).
  { id: 'zahlart', name: 'Zahlart', fieldTypeCode: 'text', beimAnmelden: false },
  // A9-1: Altbestand – bis 15.12.2026 schrieb das Formular hier den ganzen Link zu „Deine Anmeldung“. Wird nicht mehr
  // geschrieben und nicht mehr in Mails benutzt (Sicherheit: das Ziel kam vom Gast); bleibt für die Plätze der Sicherung.
  { id: 'link', name: 'Link zur Anmeldung', fieldTypeCode: 'text', beimAnmelden: true },
  // Sicherheit (15.12.2026, E130): nur der Schlüssel für „Deine Anmeldung“ – das Formular
  // schreibt ihn beim Anmelden, den festen Teil des Links davor baut die Mail (`abmeldePraefix`). Die Routine-Mail kennt
  // keinen Platzhalter für den Abmelde-Schlüssel (gemessen 24.10.2026). Ans Ende: Sicherung.
  { id: 'schluessel', name: 'Anmelde-Schlüssel', fieldTypeCode: 'text', beimAnmelden: true },
] as const;

// ── Öffentliche Einstellungen in der Gruppen-Beschreibung ──────────────────────────────────────

/**
 * Höchstzahl der Felder je Teil (Kontakt / je Person). Bis F1a 30 (aus #474, nie gemessen) – die AC-Mitarbeiter-
 * Anmeldung braucht mit Hinweisen, Trennlinien und Schritten rund 37. Die eigentliche Grenze sind die 5.000 Zeichen
 * der Beschreibung (`einstellungenAlsText` meldet sie mit Zahl).
 */
export const FELDER_MAX = 60;
/** Höchstlänge der Gruppen-Beschreibung (gemessen A0: 5.000 geht, 20.000 → 400). */
export const BESCHREIBUNG_MAX = 5000;
/**
 * Erkennungszeichen des **alten** Formats (bis A4): JSON sichtbar am Anfang der Beschreibung. Wird weiter
 * gelesen; geschrieben wird seit A5 das unsichtbare, gepackte Format (`VERWEIS`).
 *
 * **Neue Angaben im Format brauchen einen Standardwert (`.default(…)`)** – sonst werden alle Einstellungen,
 * die vorher geschrieben wurden, unlesbar und die Veranstaltungen fallen aus der Liste (an der Test-Instanz
 * am 12.10.2026 mit `loeschfristMonate` passiert). Das gilt für beide Formate: Sie teilen das Schema.
 */
export const EINSTELLUNGEN_KENNUNG = 'anmeldung:v1:';

export type Schrift = 'standard' | 'rund' | 'serif' | 'klassisch' | 'lesbar';
export type VorlageId = 'klassisch' | 'foto' | 'karte' | 'bunt' | 'geteilt' | 'gross';

/**
 * **Die Gestaltung des Formulars** (A5, Entwurf v3 vom 13.10.2026 – Alwin: „Diese Vorlagen sollten nicht so
 * starr sein … entweder rauslassen oder änderbar machen“). Eine Vorlage ist nur der **Startpunkt**: Sie füllt
 * alle Werte (`VORLAGEN_GESTALTUNG` in `gestaltung.ts`), danach ist jeder einzeln änderbar.
 */
export interface Gestaltung {
  /** Der Startpunkt, aus dem die Werte stammen. */
  vorlage: VorlageId;
  /** Kopfband oben, Bild über die ganze Seite, zweigeteilt (Kopf links) oder Karte in der Mitte. */
  aufbau: 'kopfband' | 'seite' | 'geteilt' | 'karte';
  kopfHoehe: 'klein' | 'mittel' | 'gross';
  kopfAusrichtung: 'links' | 'mitte';
  /** Gemeindelogo aus ChurchTools, eigenes oder keins. */
  logo: 'ct' | 'eigen' | 'keins';
  /** Die Bildadresse des Logos (ChurchTools-Bilddienst, ohne Login abrufbar) – `null`, solange keins gefunden ist. */
  logoUrl: string | null;
  /** Logo oben in der Mitte über dem Titel (Alwin) oder links daneben. */
  logoOrt: 'oben' | 'links';
  /** Seite: einfarbig, mit Muster oder mit dem Titelbild. */
  hintergrund: 'farbe' | 'muster' | 'bild';
  muster: 'punkte' | 'konfetti' | 'sterne' | 'wellen' | 'raster';
  musterfarbe: string;
  /** Hauptfarbe (Kopf, Knöpfe, Häkchen). */
  farbe: string;
  seitenfarbe: string;
  kartenfarbe: string;
  schriftfarbe: string;
  /** Schriften – nur Systemschriften, nichts wird von Google geladen (Datenschutz). */
  kopfSchrift: Schrift;
  textSchrift: Schrift;
  /** Größere Schrift (z. B. für Senioren). */
  gross: boolean;
  ecken: 'eckig' | 'rund' | 'sehrrund';
  schatten: boolean;
  rahmen: boolean;
  /** Jeder Abschnitt in einer eigenen hellen Farbe (wie die alte Vorlage „Bunt“). */
  bunt: boolean;
  /**
   * Die Farben von „Abschnitte bunt“ (B4d, E92 c), der Reihe nach, 1 bis 6; die Reihe wiederholt sich. Fehlt die
   * Angabe, gilt `STANDARD_ABSCHNITT_FARBEN` (`gestaltung.ts`). Keine Vorlage setzt sie – deshalb nicht in `GestaltungWerte`.
   */
  abschnittFarben?: string[];
  feldstil: 'kasten' | 'linie' | 'gefuellt';
  knoepfe: 'eckig' | 'leicht' | 'rund';
  knopfVoll: boolean;
  breite: 'schmal' | 'normal' | 'breit';
  /** Begrüßungstext unter dem Kopf. */
  text: string;
}

/** Alles, was eine Vorlage als Startwert setzt (nicht: Logo, Begrüßung, Breite – die bleiben beim Wechsel). */
export type GestaltungWerte = Omit<
  Gestaltung,
  'vorlage' | 'logo' | 'logoUrl' | 'logoOrt' | 'text' | 'breite' | 'abschnittFarben'
>;

/**
 * **Wann und wo** (A2, #480). Der ChurchTools-Termin wird bewusst NICHT mit der Gruppe verknüpft (A0 #4:
 * Termin löschen löscht sonst die Gruppe samt Anmeldungen), und der Kalender ist ohne Login nicht lesbar.
 * Das öffentliche Formular braucht Datum und Ort aber – deshalb stehen sie hier, als Kopie; `terminId`
 * merkt sich den Termin, damit die Erweiterung Abweichungen erkennen kann.
 *
 * Zeiten in **Ortszeit der Gemeinde**, ohne Zone (`2026-11-15T12:00`) – so, wie sie auf der Einladung
 * stehen. Verglichen wird nur mit dem heutigen Tag, nie auf die Minute.
 */
export interface TerminAngabe {
  beginn: string;
  ende: string | null;
  ort: string;
  terminId: number | null;
  /** Der Kalender des Termins (A5) – damit das Termin-Fenster dort beginnt. Fehlt bei älteren Einstellungen. */
  kalenderId?: number | null;
}

/**
 * **Die Spaltenwahl einer Tabellen-Ansicht** (U2-3): `reihe` = Reihenfolge aller Spalten beim Speichern, `aus` =
 * ausgeblendet, `fest` = angeheftet in der Reihenfolge des Anheftens. Spalten, die später dazukommen (neue Frage),
 * stehen hinten und folgen der Vorgabe.
 */
export interface TabellenWahl {
  reihe: string[];
  aus: string[];
  fest: string[];
}

/**
 * **Ein Filter auf eine Spalte der Tabelle** (R2, Entwurf `r2-u3-filter-ansichten-v1`, abgenommen 23.11.2026) – je nach
 * Art der Spalte (`filterArt` in `tabellenFilter.ts`): gewählte Antworten („eine davon“), eine Zahl ab/bis oder ein Text
 * ausgefüllt/leer/enthält. `spalte` ist der Spaltenschlüssel der Tabelle (`frage:<id>`, `betrag` …) – keine Personendaten.
 */
export type SpaltenFilter =
  | { spalte: string; werte: string[] }
  | { spalte: string; ab: number | null; bis: number | null }
  | { spalte: string; text: 'ausgefuellt' | 'leer' | 'enthaelt'; suche?: string };

/**
 * **Eine eigene Ansicht des Teams** (U3, Entwurf `r2-u3-filter-ansichten-v1`, Entscheidungsliste E2/E3): ein Reiter mit
 * Namen neben „Alle“ – Filter, Sortierung, „je Person“ und (wenn abweichend) eigene Spalten. Gespeichert im Speicher
 * der Erweiterung (`ansichtenAblage.ts`, E129) – NICHT in der öffentlich lesbaren Beschreibung: ein Suchwort oder eine
 * Antwort kann Personenbezug haben. Im Schema bleibt das Feld, damit ältere Beschreibungen lesbar bleiben (Umzug).
 */
export interface EigeneAnsicht {
  /** Fest, auch nach Umbenennen – der Reiter merkt sich die Ansicht daran. */
  id: string;
  name: string;
  filter: SpaltenFilter[];
  jePerson?: boolean;
  sortierung?: { schluessel: string; absteigend: boolean };
  /** Eigene Spalten je Modus; fehlt einer, gilt die Spaltenwahl des Teams (`tabelle`). */
  tabelle?: { anmeldung?: TabellenWahl; person?: TabellenWahl };
}

/**
 * **Wer braucht einen Nachweis?** (N3b, Entscheidungsliste E20) – je Nachweis-Art einer Veranstaltung: alle Angemeldeten
 * oder nur, wer bei einer Frage des Formulars eine der gewählten Antworten gibt. `artGruppeId` ist die Gruppe „Nachweis:
 * …“ in ChurchTools, `feld` die Kennung der Frage (`frageSchluessel`, bleibt bei „wie frühere Veranstaltung“ gleich, anders
 * als die Nummer des Gruppenfelds). Die Einstellungen sind öffentlich lesbar: keine Personendaten, nur Fragen und Antworten
 * des Formulars. Rechnen: `nachweisBedarf.ts`.
 */
export type NachweisBedarf =
  | { artGruppeId: number; fuer: 'alle' }
  | { artGruppeId: number; fuer: 'nurWenn'; feld: string; antworten: string[] };

/** Name von Schritt 1, solange keiner eingetragen ist (Klick-Runde 8). */
export const ERSTER_SCHRITT = 'Deine Angaben';

/** Höchstlänge des eigenen Texts der Team-Mail (F7c) – er steht in den Einstellungen (Beschreibung der Gruppe). */
export const TEAM_TEXT_MAX = 500;

/**
 * **Die Team-Mail** (F7c, Entwurf `f7-mails-v1`, Klick-Runden 11/12): Nach dem Absenden schickt das Formular über
 * „Leiter kontaktieren“ (`mailToLeaders`, gemessen M2) eine Mail an alle Leiter der Gruppe. `text`: eigener Text mit
 * `[Frage]`, das Formular füllt ihn selbst. `ohne`: Fragen (IDs), deren Antworten nicht mitkommen – neue Fragen sind so
 * von selbst dabei. Fehlt die Einstellung: an, ohne eigenen Text, alle Antworten (Alwin: Standard an).
 */
export interface TeamMailEinstellung {
  an: boolean;
  text: string;
  ohne: string[];
}

export interface OeffentlicheEinstellungen extends RechtsLinkAngaben {
  /** `null`, solange ein Entwurf noch kein Datum hat. */
  termin: TerminAngabe | null;
  preis: PreisRegeln;
  formular: Formular;
  gestaltung: Gestaltung;
  /** Gruppenfeld-ID in ChurchTools je Formularfeld bzw. Systemfeld. */
  ctFelder: Record<string, number>;
  /** Wer sich anmeldet: Familien, Einzelpersonen, nur Kinder (Eltern = Kontakt). */
  wer: 'familie' | 'einzeln' | 'kinder';
  /** Freie Plätze im Formular zeigen. */
  plaetze: { zeigen: 'immer' | 'knapp' | 'nie'; knappUnter: number };
  /** G3: nach Anmeldungen begrenzen statt nach Personen – fehlt = nach Personen (`begrenzung.ts`). */
  begrenzung?: Begrenzung;
  /** Monate nach dem Ende, nach denen die Anmeldungen gelöscht werden (A3; die Routine dazu baut A9). */
  loeschfristMonate: number;
  /**
   * **Erinnerungen vor dem Termin** (A9-3b, R1–R3): Tage vor dem Beginn, je 1–30, höchstens drei – nur, wenn welche
   * eingeschaltet sind (hält die Einstellungen kurz). Die Routine dazu baut `erinnerungen` in `ablaeufe.ts`.
   */
  erinnerungTage?: number[];
  /**
   * **E-Mail-Vorlage der Gemeinde** um die Mails an Gäste (G3) – Nummer der Vorlage in ChurchTools, `null` = ausdrücklich ohne.
   * Fehlt = noch nie gewählt; dann gilt eine von Hand angehängte (`gewollteVorlage` in `mailVorlage.ts`).
   */
  mailVorlage?: number | null;
  /** F7c: die Team-Mail – fehlt = an, ohne eigenen Text, alle Antworten (`TeamMailEinstellung`). */
  teamMail?: TeamMailEinstellung;
  /**
   * **Name von Schritt 1** (F2, Klick-Runde 8): Sobald das Formular Schritte hat, steht oben der feste Balken
   * „Schritt 1“ – sein Name steht hier (die übrigen Schritte tragen ihren Namen am Baustein). Fehlt = `ERSTER_SCHRITT`.
   */
  ersterSchritt?: string;
  /**
   * **Im Kalender verschoben** (K1): Datum oder Ort, wie sie VOR der Übernahme aus dem Kalender waren, und wann
   * übernommen wurde. Der Hinweis oben auf der Seite zeigt es jeder Person einmal; die nächste Übernahme ersetzt es.
   */
  terminVerschoben?: { vorher: Pick<TerminAngabe, 'beginn' | 'ende' | 'ort'>; am: string };
  /** Konto, Zahlungsfrist, Verwendungszweck (A4) – öffentlich lesbar, siehe `bezahlung.ts`. */
  bezahlung: Bezahlung;
  /**
   * **Kontakt für Rückfragen** (A6-4, Alwin 16.10.2026: „je Veranstaltung“) – E-Mail-Adresse, steht auf „Deine
   * Anmeldung“. Die Mail von ChurchTools kommt von noreply; Antworten darauf landen nirgends. Leer = keine Angabe.
   */
  kontakt: string;
  /**
   * **Wann die Preise zuletzt geändert wurden** (`YYYY-MM-DD`, A6-5c #623) – damit die Nachprüfung erkennt, dass ein
   * abweichender Betrag nur an einer späteren Preisänderung liegt. `null` = nicht bekannt (vor dem 17.10.2026).
   */
  preiseGeaendert: string | null;
  /** Die gemerkte Wahl der Teilnehmerliste (A8-1) – Spalten und Sortierung; fehlt = Standard (`druckliste.ts`). */
  druck?: { spalten: string[]; sortierung: 'nachname' | 'alter' | 'anmeldung' };
  /**
   * **Die Spalten der Tabelle** (U2-3) – je Ansicht Reihenfolge, ausgeblendete und angeheftete Spalten; gilt fürs ganze
   * Team. Fehlt eine Ansicht = Vorgabe (`tabelle.ts`). Nur Spaltenschlüssel, keine Personendaten.
   */
  tabelle?: { anmeldung?: TabellenWahl; person?: TabellenWahl };
  /**
   * **Eigene Ansichten** des Teams (U3) – höchstens `ANSICHTEN_MAX`; fehlt = keine. Bei „wie frühere“ mitkopiert. Liegen
   * seit E129 im Speicher der Erweiterung; `einstellungenVon` mischt sie ein, `einstellungenSchreiben` nimmt sie heraus.
   */
  ansichten?: EigeneAnsicht[];
  /**
   * **Nachweise** (N3b) – je eingeschalteter Nachweis-Art, wer ihn braucht (`NachweisBedarf`); fehlt = keine Art eingeschaltet.
   * Bei „wie frühere Veranstaltung“ mitkopiert.
   */
  nachweise?: NachweisBedarf[];
  /**
   * **Nur zur Laufzeit, nie gespeichert** (N3d, nicht im Schema): die Ampel der Leitung je Art und Person. Die Tabelle der
   * Anmeldungen hängt sie an, damit Spalten, Filter und Sortierung denselben Weg gehen wie bei jeder Spalte.
   */
  nachweisLage?: NachweisLage;
  /**
   * **Nur zur Laufzeit, nie gespeichert** (H2, nicht im Schema): die eigenen Felder der Gemeinde an der Gruppe als Fragen je
   * Person – angehängt wie `nachweisLage` (`eigeneFelder.ts`).
   */
  eigeneFelder?: Feld[];
  /**
   * **Kopiert von** (A9-2a): die Veranstaltung, aus der diese mit „Wie eine frühere Veranstaltung“ entstand. Beim
   * Freigeben übernimmt die Erweiterung von dort den eigenen Mailtext (er steht in deren Routinen, die nicht mitkopiert
   * werden). Fehlt = neu angelegt.
   */
  kopieVon?: number;
  /**
   * **Adresse des öffentlichen Formulars** (Paket L, L2b, E113): Die Erweiterung „Anmeldungen“ schreibt sie bei jedem
   * Speichern aus den Einstellungen der Gemeinde hierher (`einstellungenSchreiben`). Ein Mitglied ohne Rechte kann die
   * Gemeinde-Einstellungen nicht lesen – die Beschreibung der Veranstaltung ist öffentlich. „Anmelden“ liest sie hier
   * für „Deine Anmeldung“ und „Jemand fehlt?“. Das Formular selbst braucht sie nicht. Fehlt = nicht bekannt.
   */
  formularAdresse?: string;
  /**
   * **Die Einladungsgruppe „Zugang zu ChurchTools“** (Paket L, L4, E107/E115): Nummer der Gruppe, in die das öffentliche
   * Formular den Kontakt zusätzlich anmeldet, wenn der freiwillige Haken (E102) gesetzt ist. Wie die Formular-Adresse
   * (E113) schreibt die Erweiterung sie bei jedem Speichern aus den Einstellungen der Gemeinde hierher
   * (`einstellungenSchreiben`) – das Formular ist anonym und kann die Gemeinde-Einstellungen nicht lesen. Fehlt = keine
   * Einladungsgruppe, kein Haken. Ältere Formular-Pakete lassen das Feld weg (zod).
   */
  einladungGruppe?: number;
  /**
   * **Die Leitung dieser Veranstaltung** (Nutzertest 14.12.2026, R2-1; nur Personennummern): ChurchTools zählt die Leiter
   * einer Gruppe als „in der Gruppe“ – sie stehen in „Deine Anmeldung“ mit „Absagen“ (gemessen: das Absagen nimmt den Leiter
   * aus der Gruppe) und in „Anmelden“ als „angemeldet“. Anonym liefert ChurchTools keine Rolle, also schreibt die Erweiterung
   * „Anmeldungen“ die Nummern bei jedem Speichern hierher (`einstellungenSchreiben`, wie die Formular-Adresse). Gehört zur
   * EINZELNEN Veranstaltung: nie in Vorlagen, nie in eine Kopie. Fehlt = nicht bekannt (alte Veranstaltung) – dann gilt wie
   * bisher jeder als Teilnehmer. Die Regel „steht die Person in der Leitung?“ ist `istLeitung`.
   */
  leitung?: number[];
}

/** Wie viele Leitungs-Nummern die Einstellungen höchstens tragen (hält die Beschreibung kurz). */
export const LEITUNG_MAX = 100;

/**
 * **Steht diese Person in der Leitung der Veranstaltung?** – die EINE Regel für „Deine Anmeldung“ (kein „Absagen“), die
 * Absage selbst (zweite Sicherung) und „Anmelden“ („Leitung“ statt „angemeldet“). Ohne Angabe: nein.
 */
export function istLeitung(
  e: Pick<OeffentlicheEinstellungen, 'leitung'>,
  personId: number,
): boolean {
  return e.leitung?.includes(personId) === true;
}

const geltung = z.enum(['person', 'anmeldung']);
const cent = z.number().int().min(0).max(10_000_000);
const preisSchema = z.object({
  grundpreis: z.object({
    art: z.enum(['fest', 'auswahl']),
    betragCent: cent,
    gilt: geltung,
    auswahlName: z.string().max(60),
    optionen: z
      .array(
        z.object({
          name: z.string().max(80),
          preisCent: cent,
          kontingent: z.number().int().min(0),
          belegt: z.number().int().min(0),
          personenJe: z.number().int().min(0).default(0),
        }),
      )
      .max(30),
  }),
  alter: z
    .array(
      z.object({
        von: z.number().int().min(0),
        bis: z.number().int().min(0).nullable(),
        art: z.enum(['frei', 'prozent', 'fest']),
        wert: z.number().min(0),
      }),
    )
    .max(10),
  anpassungen: z
    .array(
      z.object({
        art: z.enum(['rabatt', 'zuschlag']),
        bezeichnung: z.string().max(80),
        bedingung: z.enum(['immer', 'fruehbucher', 'abKind']),
        bis: z.string().max(10),
        abKind: z.number().int().min(0),
        einheit: z.enum(['euro', 'prozent']),
        wert: z.number().min(0),
        gilt: geltung,
      }),
    )
    .max(10),
  extras: z
    .array(z.object({ bezeichnung: z.string().max(80), preisCent: cent, gilt: geltung }))
    .max(10),
});
const feldSchema = z.object({
  id: z.string().min(1).max(20),
  art: z.enum(['fest', 'standard', 'eigen', 'preis']),
  typ: z.enum([
    'name',
    'email',
    'tel',
    'text',
    'textarea',
    'janein',
    'check',
    'radio',
    'select',
    'multi',
    'date',
    'number',
    'info',
    // Seit A5 (Baukasten). Neue Werte im enum lassen ältere Einstellungen lesbar.
    'ueberschrift',
    'trenner',
    'privacy',
    'price',
    // Seit A6-2b. Ein älteres Formular-Paket kennt sie nicht und kann solche Formulare nicht lesen – das Paket
    // deshalb immer zusammen mit der Erweiterung aktualisieren (docs/betrieb/ANMELDUNGEN.md).
    'erziehungsberechtigte',
    'unterschrift',
    // Seit F2a. Ein älteres Formular-Paket kennt ihn nicht – Paket und Erweiterung zusammen hochladen.
    'schritt',
    // Seit F4. Dasselbe: Paket und Erweiterung zusammen hochladen.
    'adresse',
    // Seit E77 (Anrede). Dasselbe.
    'anrede',
    // Seit F6a. Dasselbe.
    'liste',
  ]),
  frage: z.string().max(200),
  hilfe: z.string().max(400),
  zustand: z.enum(['aus', 'freiwillig', 'pflicht']),
  antworten: z.array(z.string().max(ANTWORT_MAX)).max(20),
  // Anrede / Geschlecht. Ein älteres Formular-Paket lässt die Angabe weg (zeigt „Frau“/„Herr“, speichert dasselbe) –
  // Paket und Erweiterung zusammen hochladen.
  worte: z.literal('geschlecht').optional(),
  verborgen: z.array(z.string().max(ANTWORT_MAX)).max(20).optional(),
  // Seit F1a. Ein älteres Formular-Paket liest sie nicht (zeigt dann alles) – Paket und Erweiterung zusammen hochladen.
  bed: bedingungSchema.optional(),
  antwortBed: z.record(z.string().max(ANTWORT_MAX), antwortBedingungSchema).optional(),
  kurz: z.string().max(KURZ_MAX).optional(),
  // Seit F3. Ein älteres Formular-Paket kennt sie nicht (zeigt sie nicht an) – Paket und Erweiterung zusammen hochladen.
  frei: z
    .object({ name: z.string().max(ANTWORT_MAX), textfeld: z.enum(['auf', 'immer', 'ohne']) })
    .optional(),
  // Seit F6a. Dasselbe.
  liste: listeSchema.optional(),
  // Seit A2-1 (E87). Bewusst OHNE `.default`: Ältere Einstellungen lesen sich unverändert und der gepackte Code wächst
  // nur um die gesetzten Angaben (Platz in der Beschreibung). Ein älteres Formular-Paket lässt sie beim Lesen weg (zod
  // strippt Unbekanntes) und zeigt das alte Layout – Paket und Erweiterung deshalb zusammen hochladen.
  nurErste: z.literal(true).optional(),
  unterKasten: z.literal(true).optional(),
  // Seit G2. Dasselbe: Ein älteres Formular-Paket zeigt die Fragen in Blöcken (`mischen.ts`).
  rang: z.number().int().min(0).max(999).optional(),
});
// Farben nur in Hex-Schreibweise – sie landen in einem style-Attribut.
const hex = z.string().regex(/^#[0-9a-fA-F]{6}$/);
const hexOderNull = hex.nullable();
const schrift = z.enum(['standard', 'rund', 'serif', 'klassisch', 'lesbar']);
const zeitpunkt = z.string().regex(/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/);
const spaltenSchluessel = z.array(z.string().max(60)).max(80);
const tabellenWahlSchema = z.object({
  reihe: spaltenSchluessel,
  aus: spaltenSchluessel,
  fest: spaltenSchluessel,
});

const spaltenFilterSchema = z.union([
  z.object({
    spalte: z.string().max(60),
    werte: z.array(z.string().max(120)).max(40),
  }),
  z.object({
    spalte: z.string().max(60),
    ab: z.number().finite().nullable(),
    bis: z.number().finite().nullable(),
  }),
  z.object({
    spalte: z.string().max(60),
    text: z.enum(['ausgefuellt', 'leer', 'enthaelt']),
    suche: z.string().max(40).optional(),
  }),
]);
/** Höchstens so viele eigene Ansichten je Veranstaltung (Entscheidungsliste E3: Platz der Einstellungen). */
export const ANSICHTEN_MAX = 12;
/** Höchstlänge des Namens einer Ansicht (Reiter). */
export const ANSICHT_NAME_MAX = 30;
const eigeneAnsichtSchema = z.object({
  id: z.string().regex(/^[a-z0-9]{1,12}$/),
  name: z.string().min(1).max(ANSICHT_NAME_MAX),
  filter: z.array(spaltenFilterSchema).max(20),
  jePerson: z.boolean().optional(),
  sortierung: z.object({ schluessel: z.string().max(60), absteigend: z.boolean() }).optional(),
  tabelle: z
    .object({ anmeldung: tabellenWahlSchema.optional(), person: tabellenWahlSchema.optional() })
    .optional(),
});
const ansichtenSchema = z.array(eigeneAnsichtSchema).max(ANSICHTEN_MAX);

/**
 * **Eigene Ansichten prüfen** – dieselben Regeln wie in den Einstellungen, für die Ablage im Speicher der Erweiterung
 * (`ansichtenAblage.ts`, E129). `null`, wenn etwas nicht passt – nie eine Ausnahme.
 */
export function ansichtenPruefen(x: unknown): EigeneAnsicht[] | null {
  const r = ansichtenSchema.safeParse(x);
  return r.success ? r.data : null;
}

/** Höchstens so viele Nachweis-Arten je Veranstaltung eingeschaltet (Entscheidungsliste E27: Platz der Einstellungen). */
export const NACHWEISE_MAX = 10;
const nachweisBedarfSchema = z.union([
  z.object({ artGruppeId: z.number().int().positive(), fuer: z.literal('alle') }),
  z.object({
    artGruppeId: z.number().int().positive(),
    fuer: z.literal('nurWenn'),
    feld: z.string().min(1).max(60),
    antworten: z.array(z.string().max(120)).min(1).max(40),
  }),
]);

const einstellungenSchema = z.object({
  termin: z
    .object({
      beginn: zeitpunkt,
      ende: zeitpunkt.nullable(),
      ort: z.string().max(200),
      terminId: z.number().int().positive().nullable(),
      kalenderId: z.number().int().positive().nullable().optional(),
    })
    .nullable()
    // Seit A2 (#480); fehlt es in älteren Einstellungen, gibt es eben noch kein Datum.
    .default(null),
  preis: preisSchema,
  formular: z.object({
    anmeldung: z.array(feldSchema).max(FELDER_MAX),
    person: z.array(feldSchema).max(FELDER_MAX),
  }),
  // Seit dem Entwurf v3 (A5) ist jede Angabe einzeln einstellbar. Ältere Einstellungen (nur Vorlage, Farbe,
  // Feldstil, Knöpfe, Text) bleiben lesbar: Was fehlt, kommt aus ihrer Vorlage (`mitVorgaben`). Unbekannte
  // Angaben (gemeindename, schrift … aus Zwischenständen) lässt zod weg.
  gestaltung: z
    .object({
      vorlage: z.enum(['klassisch', 'foto', 'karte', 'bunt', 'geteilt', 'gross']),
      farbe: hex,
      feldstil: z.enum(['kasten', 'linie', 'gefuellt']),
      knoepfe: z.enum(['eckig', 'leicht', 'rund']),
      text: z.string().max(1200),
      aufbau: z.enum(['kopfband', 'seite', 'geteilt', 'karte']).optional(),
      kopfHoehe: z.enum(['klein', 'mittel', 'gross']).optional(),
      kopfAusrichtung: z.enum(['links', 'mitte']).optional(),
      logo: z.enum(['ct', 'eigen', 'keins']).optional(),
      // Nur die Form wird hier geprüft (https, keine Sonderzeichen); ob die Adresse in der Instanz liegt, entscheidet
      // `logoAnzeige` (gestaltung.ts) beim Anzeigen – das Schema kennt die Instanz nicht.
      logoUrl: z
        .string()
        .max(300)
        .regex(/^https:\/\/[^\s"'()<>]+$/)
        .nullable()
        .optional(),
      logoOrt: z.enum(['oben', 'links']).optional(),
      hintergrund: z.enum(['farbe', 'muster', 'bild']).optional(),
      muster: z.enum(['punkte', 'konfetti', 'sterne', 'wellen', 'raster']).optional(),
      musterfarbe: hexOderNull.optional(),
      seitenfarbe: hexOderNull.optional(),
      kartenfarbe: hexOderNull.optional(),
      schriftfarbe: hexOderNull.optional(),
      kopfSchrift: schrift.optional(),
      textSchrift: schrift.optional(),
      gross: z.boolean().optional(),
      ecken: z.enum(['eckig', 'rund', 'sehrrund']).optional(),
      schatten: z.boolean().optional(),
      rahmen: z.boolean().optional(),
      bunt: z.boolean().optional(),
      // Eine kaputte Reihe (7 Farben, kein Hex) fällt weg, statt die ganzen Einstellungen zu kippen – es ist nur Zierde.
      abschnittFarben: z.array(hex).min(1).max(MAX_ABSCHNITT_FARBEN).optional().catch(undefined),
      knopfVoll: z.boolean().optional(),
      breite: z.enum(['schmal', 'normal', 'breit']).optional(),
    })
    .transform((g): Gestaltung => mitVorgaben(g)),
  ctFelder: z.record(z.string(), z.number().int().positive()),
  wer: z.enum(['familie', 'einzeln', 'kinder']),
  plaetze: z.object({
    zeigen: z.enum(['immer', 'knapp', 'nie']),
    knappUnter: z.number().int().min(1),
  }),
  // Seit G3: nur, wenn nach Anmeldungen begrenzt wird. Ein älteres Formular braucht sie nicht – ChurchTools sperrt.
  begrenzung: z
    .object({ anmeldungen: z.number().int().min(1), personen: z.number().int().min(1).nullable() })
    .optional(),
  // Seit A3 (#486). Mit Standardwert: Einstellungen, die vor dem Feld geschrieben wurden, bleiben lesbar.
  loeschfristMonate: z.number().int().min(1).max(36).default(3),
  // Seit A9-3b: nur, wenn Erinnerungen eingeschaltet sind.
  erinnerungTage: z.array(z.number().int().min(1).max(30)).max(3).optional(),
  // Seit G3: eine kaputte Nummer zählt als „nicht gewählt“, die Einstellungen bleiben gültig.
  mailVorlage: z.number().int().positive().nullable().optional().catch(undefined),
  // Seit F7c: nur, wenn die Leitung die Team-Mail angepasst hat.
  teamMail: z
    .object({
      an: z.boolean(),
      text: z.string().max(TEAM_TEXT_MAX),
      ohne: z.array(z.string()).max(FELDER_MAX * 2),
    })
    .optional(),
  // Seit F2a: der Name von Schritt 1 (nur bei Formularen mit Schritten).
  ersterSchritt: z.string().max(60).optional(),
  // Seit K1: nur, nachdem der Termin aus dem Kalender nachgezogen wurde.
  terminVerschoben: z
    .object({
      vorher: z.object({ beginn: zeitpunkt, ende: zeitpunkt.nullable(), ort: z.string().max(200) }),
      am: z.string().max(40),
    })
    .optional(),
  bezahlung: bezahlungSchema,
  // Seit A6-4. Mit Standardwert, damit ältere Einstellungen lesbar bleiben.
  kontakt: z.string().max(120).default(''),
  preiseGeaendert: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/)
    .nullable()
    .default(null),
  // Seit A8-1: nur, wenn jemand eine Liste mit eigener Wahl gedruckt hat (hält die Einstellungen kurz).
  druck: z
    .object({
      spalten: z.array(z.string().max(60)).max(40),
      sortierung: z.enum(['nachname', 'alter', 'anmeldung']),
    })
    .optional(),
  // Seit U2-3: nur Ansichten, deren Spalten von der Vorgabe abweichen (hält die Einstellungen kurz).
  tabelle: z
    .object({ anmeldung: tabellenWahlSchema.optional(), person: tabellenWahlSchema.optional() })
    .optional(),
  // Seit U3: nur, wenn das Team eigene Ansichten angelegt hat (hält die Einstellungen kurz).
  ansichten: ansichtenSchema.optional(),
  // Seit N3b: nur, wenn mindestens eine Nachweis-Art eingeschaltet ist (hält die Einstellungen kurz).
  nachweise: z.array(nachweisBedarfSchema).max(NACHWEISE_MAX).optional(),
  kopieVon: z.number().int().positive().optional(),
  // E113: nur eine gültige Adresse (`formularAdresseAus`), sonst „nicht angegeben“; die Einstellungen bleiben gültig.
  formularAdresse: z
    .string()
    .max(300)
    .refine((a) => formularAdresseAus(a) === a)
    .optional()
    .catch(undefined),
  ...rechtsLinkFelder,
  // E115: wie die Adresse – nur eine gültige Gruppennummer, sonst „keine Einladungsgruppe“; die Einstellungen bleiben gültig.
  einladungGruppe: z.number().int().positive().optional().catch(undefined),
  // R2-1: nur Personennummern; eine kaputte Angabe zählt als „nicht angegeben“, die Einstellungen bleiben gültig.
  leitung: z.array(z.number().int().positive()).max(LEITUNG_MAX).optional().catch(undefined),
});

/**
 * Die Schlüssel, die das Schema der Einstellungen kennt (gespeichert werden) – für den Test, der verlangt, dass über
 * jedes Feld, das später dazukommt, ausdrücklich entschieden wird (`alsVorlage`, A5). `nachweisLage` und
 * `eigeneFelder` stehen nicht darin: Sie entstehen nur zur Laufzeit.
 */
export const EINSTELLUNGEN_SCHLUESSEL: readonly string[] = Object.keys(einstellungenSchema.shape);

// ── Speicherformat v2 (A5): unsichtbar, gepackt, mit Sicherung ──────────────────────────────────

/**
 * Der Satz, der in ChurchTools in „Infos“ der Gruppe steht (Alwin, 13.10.2026: der sichtbare Datenblock
 * „sieht nicht gut aus“). Darunter stehen die Einstellungen als **Markdown-Link-Definition** – ChurchTools
 * zeigt die Beschreibung als Markdown und eine Link-Definition gar nicht an (gemessen, Übersicht, Infos-Seite
 * und Editor). Die Schnittstelle liefert sie unverändert, auch `/publicgroups` ohne Login.
 */
export const HINWEIS_SATZ =
  'Diese Anmeldung wird mit der Erweiterung **Anmeldungen** verwaltet. Einstellungen bitte dort ändern.';

/** Beginn der unsichtbaren Zeile; dahinter der gepackte Code (deflate, Base64url). */
export const VERWEIS = '[anmeldung]: #v2:';
const VERWEIS_ZEILE = /^\[anmeldung\]: #v2:([A-Za-z0-9_-]+)[ \t]*$/m;

/**
 * **Die Einstellungen als gepackter Code** – geprüft (zod), als JSON, gepackt (deflate), Base64url. Packen
 * schrumpft den Block auf rund ein Drittel; damit passen auch große Freizeiten in die 5.000 Zeichen (A5-Messung:
 * eine volle Freizeit mit 10 Fragen braucht ungepackt 5.532).
 */
export function einstellungenPacken(e: OeffentlicheEinstellungen): string {
  const geprueft = einstellungenSchema.parse(e);
  const kurz = { ...geprueft, gestaltung: nurAbweichungen(geprueft.gestaltung) };
  return base64url(deflateSync(strToU8(JSON.stringify(kurz)), { level: 9 }));
}

/**
 * Von der Gestaltung nur, was vom Startpunkt abweicht (Entwurf v3: über zwanzig Angaben). Beim Lesen ergänzt
 * `mitVorgaben` den Rest aus der Vorlage – derselbe Weg wie für ältere Einstellungen. Ohne das wuchs der Code
 * auf über 1.000 Zeichen (gemessen) und brauchte für die Sicherung zwei Felder statt einem.
 */
function nurAbweichungen(g: Gestaltung): Partial<Gestaltung> {
  const start = vorlageVon(g.vorlage).werte as Partial<Gestaltung>;
  const pflicht = new Set<keyof Gestaltung>(['vorlage', 'farbe', 'feldstil', 'knoepfe', 'text']);
  return Object.fromEntries(
    Object.entries(g).filter(
      ([k, v]) => pflicht.has(k as keyof Gestaltung) || start[k as keyof Gestaltung] !== v,
    ),
  );
}

/** Gegenstück zu `einstellungenPacken`; `null` bei kaputtem oder ungültigem Code – nie eine Ausnahme. */
export function einstellungenEntpacken(code: string): OeffentlicheEinstellungen | null {
  try {
    const r = einstellungenSchema.safeParse(JSON.parse(strFromU8(inflateSync(ausBase64url(code)))));
    return r.success ? r.data : null;
  } catch {
    return null;
  }
}

/**
 * **Was in ChurchTools sichtbar bleibt** – die Beschreibung ohne unsere Zeile. Hat jemand dort eigenen Text
 * geschrieben, bleibt er stehen; ist sie leer (oder noch im alten Format), steht der Hinweissatz da.
 */
export function sichtbarerText(beschreibung: string | null | undefined): string {
  if (!beschreibung || beschreibung.startsWith(EINSTELLUNGEN_KENNUNG)) return HINWEIS_SATZ;
  const ohne = beschreibung.replace(VERWEIS_ZEILE, '').trim();
  return ohne || HINWEIS_SATZ;
}

/**
 * **Einstellungen als Text für die Gruppen-Beschreibung** – der sichtbare Text (Standard: `HINWEIS_SATZ`),
 * darunter unsichtbar der gepackte Code. Wirft, wenn es die Höchstlänge sprengt – dann darf nichts
 * gespeichert werden, sonst lehnt ChurchTools ab (400) oder es geht ein Teil verloren.
 */
export function einstellungenAlsText(
  e: OeffentlicheEinstellungen,
  sichtbar: string = HINWEIS_SATZ,
): string {
  const text = `${sichtbar.trim()}\n\n${VERWEIS}${einstellungenPacken(e)}`;
  if (text.length > BESCHREIBUNG_MAX)
    throw new Error(
      `Die Einstellungen sind ${text.length} Zeichen lang, erlaubt sind ${BESCHREIBUNG_MAX}. Bitte Begrüßungstext oder Hinweise kürzen.`,
    );
  return text;
}

/** Wie voll die Beschreibung ist (0–1) – für die Platzanzeige im Baukasten. */
export function platzBelegt(e: OeffentlicheEinstellungen, sichtbar: string = HINWEIS_SATZ): number {
  const laenge = `${sichtbar.trim()}\n\n${VERWEIS}${einstellungenPacken(e)}`.length;
  return laenge / BESCHREIBUNG_MAX;
}

/**
 * **Trägt die Beschreibung Einstellungen der Anmeldungen?** – altes oder neues Format, ob lesbar oder nicht.
 * Die EINE Stelle, an der eine Veranstaltung an ihrer Beschreibung erkannt wird (Übersicht, „Deine Gruppen“).
 */
export function traegtEinstellungen(beschreibung: string | null | undefined): boolean {
  return (
    !!beschreibung &&
    (beschreibung.startsWith(EINSTELLUNGEN_KENNUNG) || VERWEIS_ZEILE.test(beschreibung))
  );
}

/** Steht die Beschreibung noch im alten, sichtbaren Format (v1)? Dann schreibt die Erweiterung sie neu. */
export function istAltesFormat(beschreibung: string | null | undefined): boolean {
  return !!beschreibung && beschreibung.startsWith(EINSTELLUNGEN_KENNUNG);
}

/**
 * **Einstellungen aus der Gruppen-Beschreibung lesen** – das neue Format (unsichtbare Zeile, irgendwo im Text)
 * und das alte (`anmeldung:v1:` + JSON am Anfang). `null`, wenn keine oder keine gültigen Einstellungen
 * darin stehen – nie eine Ausnahme: Die öffentliche Seite zeigt dann „Diese Anmeldung ist gerade nicht
 * verfügbar“ statt eines halben Formulars.
 */
export function einstellungenLesen(
  beschreibung: string | null | undefined,
): OeffentlicheEinstellungen | null {
  if (!beschreibung) return null;
  const v2 = VERWEIS_ZEILE.exec(beschreibung);
  if (v2) return einstellungenEntpacken(v2[1]);
  if (!beschreibung.startsWith(EINSTELLUNGEN_KENNUNG)) return null;
  try {
    const roh: unknown = JSON.parse(beschreibung.slice(EINSTELLUNGEN_KENNUNG.length));
    const r = einstellungenSchema.safeParse(roh);
    return r.success ? r.data : null;
  } catch {
    return null;
  }
}

// ── Sicherung in den Beschreibungen der Systemfelder ────────────────────────────────────────────

/**
 * **Die Sicherung** (Alwin, 13.10.2026: „versteckt + Sicherung“). Wer die Beschreibung in ChurchTools
 * bearbeitet und speichert, verliert die unsichtbare Zeile – der Editor speichert nur, was er zeigt
 * (gemessen). Deshalb steht derselbe Code zusätzlich in den Beschreibungen der Systemfelder (Betrag,
 * Bezahlt …): je höchstens 1.024 Zeichen (gemessen), Organisatoren dürfen dort schreiben, öffentlich ist es
 * nicht. Jeder Teil trägt Nummer und Anzahl, damit ein unvollständiger Satz erkannt wird.
 */
export const SICHERUNG_MAX = 1024;
const SICHERUNG_KOPF = 'anmeldung-sicherung:';
const SICHERUNG_TEIL = /^anmeldung-sicherung:(\d+)\/(\d+):([A-Za-z0-9_-]*)$/;

/** Den Code einer Beschreibung in Teile für die Systemfelder zerlegen; `null`, wenn kein Code darin steht. */
export function sicherungTeile(beschreibung: string): string[] | null {
  const v2 = VERWEIS_ZEILE.exec(beschreibung);
  if (!v2) return null;
  const code = v2[1];
  // Platz je Teil: 1.024 minus Kopf mit zwei bis zu zweistelligen Zahlen.
  const groesse = SICHERUNG_MAX - SICHERUNG_KOPF.length - 6;
  const anzahl = Math.max(1, Math.ceil(code.length / groesse));
  return Array.from(
    { length: anzahl },
    (_, i) => `${SICHERUNG_KOPF}${i + 1}/${anzahl}:${code.slice(i * groesse, (i + 1) * groesse)}`,
  );
}

/**
 * Die Sicherung wieder zusammensetzen; `null`, wenn Teile fehlen oder der Code nicht lesbar ist. (Fehlt ein Teil,
 * scheitert auch schon das Entpacken – die Zählung ist die zweite Sicherung dahinter; die Gegenprobe zeigte, dass
 * sie allein keinen Test fallen lässt.)
 */
export function sicherungLesen(
  notizen: (string | null | undefined)[],
): OeffentlicheEinstellungen | null {
  const teile = new Map<number, string>();
  let anzahl = 0;
  for (const n of notizen) {
    const m = n ? SICHERUNG_TEIL.exec(n.trim()) : null;
    if (!m) continue;
    anzahl = Number(m[2]);
    teile.set(Number(m[1]), m[3]);
  }
  if (anzahl === 0 || teile.size !== anzahl) return null;
  const code = Array.from({ length: anzahl }, (_, i) => teile.get(i + 1) ?? '').join('');
  return einstellungenEntpacken(code);
}
