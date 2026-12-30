/**
 * **Eine Anmeldung für ChurchTools aufbauen** (A6-2, #548) – ohne Oberfläche, damit Formular, Tests und später die
 * Nachprüfung (A6-5) dieselbe Regel benutzen. Gemessen 14.10.2026 (`messung-a6-2026-10-14.md`):
 *
 * - `POST /publicgroups/{id}/signup` `{token, forms: [{form: [{id, type, value}]}], hasAcceptedPrivacyForSelf}`.
 * - Feldnummern aus `GET /publicgroups/{id}/form?token=`: Personenfelder über ihren Namen (`firstName`, `lastName`,
 *   `email`, `birthday` – Geburtstag steht nur im Kinder-Formular, wird im normalen aber angenommen; seit F4 auch
 *   `street`, `zip`, `city`, wenn die Adresse im Formular ist, seit E77 `sexId` für die Anrede), Gruppenfelder
 *   mit ihrer Nummer (`type: custom`), Datenschutz `type: privacy`.
 * - ChurchTools kennt kein „einmal je Anmeldung“: Jede Person ist ein eigenes Mitglied mit eigenen Feldern.
 *
 * **Variante A (Alwin, 14.10.2026):** Mitglied werden genau die Teilnehmenden (Person 1 … N). Was es einmal je
 * Anmeldung gibt – Kontaktname („Angemeldet von“), Telefon, Bemerkungen, eigene Fragen des Kontakt-Bereichs,
 * Betrag, Aufschlüsselung, Auswahl, Extras – steht bei der **ersten** Person. Alle bekommen die Kontakt-Adresse.
 * Bei „Nur Kinder“ belegen die Eltern so keinen Platz.
 */
import {
  alterAm,
  ctAblage,
  ctZusatzSpalten,
  erziehungAus,
  geburtsdatumAn,
  unterschriftAus,
  type Antwort,
  type Antworten,
  type Feld,
  type OeffentlicheEinstellungen,
} from './formular';
import { tagPunkt } from '../ct/datum';
import { leeren } from './bedingungen';
import { gefragt } from './reihe';
import { freiMitText, freiSchluessel, freiText } from './freieAntwort';
import { adresseAntwort, adresseWerte } from './adresse';
import { ANREDE_CT, anredeAntwort, anredeWert } from './anrede';
import { GRUPPENFELD_MAX } from './feldwert';
import { anmeldetagZeile } from './zahlung';
import { listeAus, listeDaten, listeLesbar, listenSumme, summeFuerCt } from './zeilenListe';
import {
  berechnePreis,
  euroText,
  kannEtwasKosten,
  type Buchung,
  type Preisergebnis,
} from './preis';

/** Ein Feld, wie `/publicgroups/{id}/form` es beschreibt. */
export interface CtFormFeld {
  id: number | string;
  type: string;
  name: string;
  fieldTypeCode?: string;
  options?: { id: string | number; name: string }[] | null;
}

/** Was `/publicgroups/{id}/form` liefert (soweit wir es brauchen). */
export interface CtFormular {
  form: CtFormFeld[];
  addChildForm?: CtFormFeld[];
}

export interface FormWert {
  id: string;
  type: string;
  /** Mehrfachauswahl (`multiselect`, F5c): die Liste der Options-Nummern. */
  value: string | string[];
}

/**
 * Die Einwilligung der angemeldeten Person im Login – genau so gemessen (`messung-l2-0` (h)): Nummer `0` und `true` als
 * Zahl und Wahrheitswert, nicht als Text wie das Häkchen des öffentlichen Formulars. Darum der Cast: `FormWert` bleibt
 * für alles andere, was Text ist.
 */
const EINWILLIGUNG_LOGIN = { id: 0, type: 'privacyForSelf', value: true } as unknown as FormWert;

/** Eine Person in der Anmeldung. `personId` steht nur im Login (L2): dann ist es eine Person, die ChurchTools kennt. */
export interface FormPerson {
  form: FormWert[];
  personId?: number;
}

export interface Anmeldung {
  forms: FormPerson[];
  hasAcceptedPrivacyForSelf: true;
  /** Nur im Login (L2): auch die weiteren Personen (Familie) angemeldet zu haben, zählt als eingewilligt (gemessen L2-0 (h)). */
  hasAcceptedPrivacyForOther?: true;
  /**
   * Das Feld „Anmelde-Schlüssel“ im Anmeldeformular von ChurchTools (Sicherheit 15.12.2026, vorher „Link zur Anmeldung“),
   * `null` bei älteren Veranstaltungen ohne das Feld. Den Wert setzt erst, wer den Schlüssel der Person kennt (`mitLink`)
   * – er entsteht je Person beim Senden.
   */
  linkFeld: string | null;
}

/**
 * **Den Schlüssel für den Link zu „Deine Anmeldung“ zu einer Person dazu** (A9-1) – ohne das Feld bleibt die Person, wie
 * sie ist. Seit 15.12.2026 nur der Schlüssel, ins eigene Feld „Anmelde-Schlüssel“: Das Ziel des Links baut die Mail
 * (`abmeldePraefix`).
 */
export function mitLink(a: Anmeldung, form: FormPerson, token: string): FormPerson {
  if (!a.linkFeld) return form;
  // `...form`: im Login steht hier auch die `personId` (L2) – sie darf nicht verloren gehen.
  return { ...form, form: [...form.form, { id: a.linkFeld, type: 'custom', value: token }] };
}

/**
 * **Wer im Login angemeldet wird** (Paket L, L2) – statt neuer Personen aus dem Formular Personen, die ChurchTools
 * kennt (`signUpPersons` der Gruppe). In derselben Reihenfolge wie `Antworten.personen`.
 */
export interface LoginPersonen {
  /** Wer angemeldet ist und anmeldet – ihre Form trägt die Einwilligung `privacyForSelf`. */
  ich: number;
  personen: {
    personId: number;
    /**
     * Die E-Mail-Adresse, die ChurchTools von dieser Person schon hat (`formData` im Formular-Aufbau). Fehlt sie, gilt
     * die Adresse des Kontakts. Nie die Kontakt-Adresse über eine vorhandene legen: Im Login gibt es keine Bestätigung,
     * Bens Adresse bliebe sonst still überschrieben.
     */
    mail: string | null;
  }[];
}

/** Was die Teilnehmenden außer den Feldern gewählt haben (Preisbereich). */
export interface PreisWahl {
  option: number;
  extras: boolean[];
}

/**
 * Die Anmeldung passt nicht zu ChurchTools (ein Feld fehlt dort, eine Antwort gibt es dort nicht). Eine Gemeinde
 * muss das beheben – abgeschickt wird dann nichts, statt still eine Antwort zu verlieren.
 */
export class PasstNicht extends Error {
  constructor(readonly was: string) {
    super(`Die Anmeldung passt nicht zu ChurchTools: ${was}`);
    this.name = 'PasstNicht';
  }
}

/**
 * **Die Preis-Buchung aus den Antworten** – Alter je Person am ersten Tag (nur wenn das Geburtsdatum abgefragt
 * wird), Auswahl, Extras, Tag der Anmeldung. Die EINE Stelle für den angezeigten und den gespeicherten Betrag.
 */
export function buchungAus(
  e: OeffentlicheEinstellungen,
  a: Antworten,
  wahl: PreisWahl,
  heute: string,
  /**
   * Wer einen Platz bekommt (A6-5a, #612; Index wie `a.personen`). Wer auf die Warteliste kommt, zählt nicht im
   * Betrag – er folgt beim Nachrücken (Alwin, 17.10.2026). Ohne Angabe zählen alle.
   */
  mitPlatz?: boolean[],
): Buchung {
  const stichtag = (e.termin?.beginn ?? heute).slice(0, 10);
  const mitGeburt = geburtsdatumAn(e.formular);
  // F1b: Auch das Geburtsdatum kann eine Bedingung haben – ein ausgeblendetes zählt nicht, im angezeigten wie im
  // gespeicherten Betrag (`anmeldungAufbauen` leert dieselben Antworten).
  const sichtbar = leeren(e.formular, a);
  return {
    alter: sichtbar.personen
      .filter((_, i) => mitPlatz?.[i] !== false)
      .map((p) => (mitGeburt && typeof p.birth === 'string' ? alterAm(p.birth, stichtag) : null)),
    option: wahl.option,
    angemeldetAm: heute,
    extras: wahl.extras,
  };
}

/** Die Aufschlüsselung als Text für das Gruppenfeld – eine Zeile je Posten, darunter die Summe. */
export function aufschluesselungText(p: Preisergebnis): string {
  const zeilen = p.posten
    .filter((x) => x.betragCent !== null)
    .map(
      (x) =>
        `${x.text}${x.hinweis ? ` (${x.hinweis})` : ''}: ${
          x.betragCent! < 0 ? `−${euroText(-x.betragCent!)}` : euroText(x.betragCent!)
        }`,
    );
  return [...zeilen, `Gesamt: ${euroText(p.gesamtCent)}`].join('\n');
}

const sichtbar = (f: Feld) => f.zustand !== 'aus';

function nameVon(w: Antwort): { vor: string; nach: string } {
  const n = (w ?? {}) as { vor?: string; nach?: string };
  return { vor: (n.vor ?? '').trim(), nach: (n.nach ?? '').trim() };
}

/** Die Namen der Teilnehmenden, wie sie auf der Ergebnis-Seite stehen – ohne Namen „Kind 2“ bzw. „Person 2“. */
export function personenNamen(e: OeffentlicheEinstellungen, a: Antworten): string[] {
  const feld = e.formular.person.find((f) => f.typ === 'name');
  return a.personen.map((p, i) => {
    const n = nameVon(feld ? p[feld.id] : undefined);
    return `${n.vor} ${n.nach}`.trim() || `${e.wer === 'kinder' ? 'Kind' : 'Person'} ${i + 1}`;
  });
}

/**
 * **Wer anmeldet** – Name und Mail-Adresse aus den Kontakt-Fragen (`name`, `email`). Die EINE Stelle für die Anmeldung
 * selbst und die Team-Mail (F7c: Absender von „Leiter kontaktieren“, Antworten gehen an diese Adresse).
 */
export function kontaktVon(
  e: OeffentlicheEinstellungen,
  a: Antworten,
): { vor: string; nach: string; mail: string } {
  const kontaktFeld = e.formular.anmeldung.find((f) => f.typ === 'name');
  const mailFeld = e.formular.anmeldung.find((f) => f.typ === 'email');
  const w = mailFeld ? a.anmeldung[mailFeld.id] : undefined;
  return {
    ...nameVon(kontaktFeld ? a.anmeldung[kontaktFeld.id] : undefined),
    mail: typeof w === 'string' ? w.trim() : '',
  };
}

/**
 * **Was je Person herauskam** (#602 – jede Person wird einzeln angemeldet): angemeldet, erst angefragt (H3, die Leitung
 * bestätigt jede Anmeldung), auf der Warteliste, schon
 * bekannt (per Mail bestätigen), ausgebucht (voll, keine Warteliste – nichts geschickt) oder offen (Fehler, „Noch
 * einmal“ schickt sie erneut).
 */
export type PersonErgebnis =
  | 'angemeldet'
  | 'angefragt'
  | 'warteliste'
  | 'bestaetigen'
  | 'ausgebucht'
  | 'offen';

/**
 * **Was aus der Einladung zu ChurchTools wurde** (L4, nur mit Haken im öffentlichen Formular): `link` (Gruppe mit
 * Bestätigung für alle, E121: ChurchTools schickt eine Mail mit Link, erst dort Namen eintragen – danach folgt die
 * Einladung), eingeladen / bestätigen (Altbestand mit `existing`: neue Person sofort eingeladen, schon bekannte erst per
 * Bestätigungsmail, gemessen L2-0 (a2)) oder gescheitert. Gescheitert ändert nichts an der Anmeldung selbst.
 */
export type EinladungErgebnis = 'link' | 'eingeladen' | 'bestaetigen' | 'gescheitert';

export interface Abgeschickt {
  personen: { index: number; name: string; ergebnis: PersonErgebnis }[];
  /** Adresse, an die ChurchTools die Bestätigungen schickt. */
  mail: string;
  /** Warum Personen offen geblieben sind. */
  meldung?: string;
  /** Nur mit Haken „Zugang zu ChurchTools“ (L4) – fehlt sonst. */
  einladung?: EinladungErgebnis;
  /** Die Leitung bestätigt jede Anmeldung (H3) – auch wer erst den Link in der Mail öffnet, ist danach nur angefragt. */
  anfrage?: true;
}

/** Die letzte Zeile der Erziehungsberechtigten, wenn eingewilligt – die Abholliste (A8-2) lässt sie weg. */
export const EINVERSTANDEN_ZEILE = '✓ erziehungsberechtigt und einverstanden';

/**
 * **Erziehungsberechtigte lesbar** (A6-2b) – eine Zeile je Person („Erna Muster, 0151 2345678“), darunter das
 * Häkchen. `null`, wenn nichts eingetragen ist.
 */
export function erziehungText(w: Antwort): string | null {
  const e = erziehungAus(w);
  const zeilen = e.personen
    .map((p) =>
      [`${p.vor ?? ''} ${p.nach ?? ''}`.trim(), (p.tel ?? '').trim()].filter(Boolean).join(', '),
    )
    .filter(Boolean);
  if (zeilen.length === 0 && !e.einverstanden) return null;
  if (e.einverstanden) zeilen.push(EINVERSTANDEN_ZEILE);
  return zeilen.join('\n');
}

/**
 * **Die lesbare Spalte der Unterschrift** (Alwin, 15.10.2026: „zwei Spalten“) – wer und wann: „✓ Erna Muster,
 * 15.10.2026“. Die Striche stehen in der zweiten Spalte (`ctZusatzSpalten`).
 */
export function unterschriftLesbar(name: string, heute: string): string {
  return `✓ ${name ? `${name}, ` : 'unterschrieben am '}${tagPunkt(heute)}`;
}

/**
 * **Die Unterschrift liegt auf Papier vor** (A7-4, Alwin 22.10.2026) – bei einer Anmeldung von Hand; vermerkt wird, wer
 * es eingetragen hat und wann: „✓ auf Papier – vermerkt von Alwin Friesen, 22.10.2026“.
 */
export function unterschriftAufPapier(vermerktVon: string, heute: string): string {
  return `✓ auf Papier – vermerkt von ${vermerktVon}, ${tagPunkt(heute)}`;
}

/**
 * Eine Antwort im Format, das ChurchTools für das Gruppenfeld annimmt (gemessen A0/A6/F0): Ankreuzen `1`, Ja/Nein und
 * Auswahl als Options-ID, Mehrfachauswahl als Liste der Options-IDs (`multiselect`, F5c) – in einer älteren
 * Text-Spalte als Text („Wandern, Spiele“) –, sonst der Text. `null` = leer, nichts schicken.
 */
export function ctWert(f: Feld, w: Antwort, ct: CtFormFeld): string | string[] | null {
  if (f.typ === 'check') return w === true ? '1' : null;
  if (f.typ === 'janein' || f.typ === 'radio' || f.typ === 'select') {
    if (typeof w !== 'string' || !w.trim()) return null;
    const o = (ct.options ?? []).find((x) => x.name.trim() === w.trim());
    if (!o) throw new PasstNicht(`„${f.frage}“ kennt die Antwort „${w}“ nicht`);
    return String(o.id);
  }
  if (f.typ === 'multi') {
    if (!Array.isArray(w) || !w.length) return null;
    // Woran die Spalte zu erkennen ist: Ein `multiselect` hat Optionen, die alte Text-Spalte nicht.
    if (!ct.options?.length) return w.join(', ');
    return w.map((a) => {
      const o = ct.options!.find((x) => x.name.trim() === a.trim());
      if (!o) throw new PasstNicht(`„${f.frage}“ kennt die Antwort „${a}“ nicht`);
      return String(o.id);
    });
  }
  if (f.typ === 'erziehungsberechtigte') return erziehungText(w);
  // Die Unterschrift baut `anmeldungAufbauen` (sie braucht Name und Tag).
  if (f.typ === 'unterschrift') return null;
  return typeof w === 'string' && w.trim() ? w.trim() : null;
}

/**
 * **Nur die Antworten, nach denen gefragt wurde** (A2-3b): Bei den weiteren Personen fallen die Fragen „nur für die
 * erste Person“ weg, samt dem Text ihrer freien Antwort. Dieselbe Regel wie beim Zeichnen und Prüfen (`gefragt`).
 */
function nurGefragte(
  e: Pick<OeffentlicheEinstellungen, 'wer' | 'formular'>,
  a: Antworten,
): Antworten {
  return {
    ...a,
    personen: a.personen.map((p, i) => {
      const weg = new Set(
        e.formular.person
          .filter((f) => !gefragt(e, f, i))
          .flatMap((f) => [f.id, freiSchluessel(f.id)]),
      );
      return weg.size ? Object.fromEntries(Object.entries(p).filter(([k]) => !weg.has(k))) : p;
    }),
  };
}

/** Zeichen der Anmelde-Nr. – ohne 0/O, 1/I/L, damit man sie am Telefon nennen kann. */
const NR_ZEICHEN = '23456789ABCDEFGHJKMNPQRSTUVWXYZ';

/** **Eine neue Anmelde-Nr.** (A6-5a, #612), z. B. „7K2P9X“ – sechs Zeichen, zufällig. */
export function neueAnmeldeNr(): string {
  return Array.from(
    crypto.getRandomValues(new Uint8Array(6)),
    (b) => NR_ZEICHEN[b % NR_ZEICHEN.length],
  ).join('');
}

/**
 * **Der Betrag einer Anmeldung** (A6-5a, #612) – die EINE Regel für die Anzeige im Formular und das Feld „Betrag“:
 * Es zählt nur, wer einen Platz bekommt (`mitPlatz`); wer wartet, steht in `warten` und zahlt beim Nachrücken.
 * Bekommt niemand einen Platz, ist der Betrag 0 – auch keine Gebühr je Anmeldung.
 */
export function betragAus(
  e: OeffentlicheEinstellungen,
  a: Antworten,
  wahl: PreisWahl,
  heute: string,
  mitPlatz?: boolean[],
): { preis: Preisergebnis; gesamtCent: number; posten: Preisergebnis['posten']; warten: string[] } {
  const preis = berechnePreis(e.preis, buchungAus(e, a, wahl, heute, mitPlatz));
  const keiner =
    !!mitPlatz && a.personen.length > 0 && a.personen.every((_, i) => mitPlatz[i] === false);
  const namen = personenNamen(e, a);
  return {
    preis,
    gesamtCent: keiner ? 0 : preis.gesamtCent,
    posten: keiner ? [] : preis.posten,
    warten: a.personen.flatMap((_, i) => (mitPlatz?.[i] === false ? [namen[i]] : [])),
  };
}

/** Zeile der Aufschlüsselung für jemanden auf der Warteliste. */
export function wartelistenZeile(name: string): string {
  return `${name}: Warteliste – Betrag folgt beim Nachrücken`;
}

/**
 * **Die Anmeldung für `signup`** – eine `form` je teilnehmende Person (Variante A, siehe oben).
 * Wirft `PasstNicht`, wenn ein Feld oder eine Antwort in ChurchTools fehlt.
 *
 * A6-5a (#612): `nr` steht bei **jeder** Person (fehlt das Feld bei älteren Veranstaltungen, geht es ohne);
 * `mitPlatz` sagt, wer im Betrag zählt (`buchungAus`). A7-4: `papier` steht ohne gezeichnete Unterschrift in ihrer
 * lesbaren Spalte (`unterschriftAufPapier`).
 */
export function anmeldungAufbauen(
  e: OeffentlicheEinstellungen,
  roh: Antworten,
  wahl: PreisWahl,
  heute: string,
  ct: CtFormular,
  weiteres: {
    nr?: string;
    mitPlatz?: boolean[];
    papier?: string;
    /** Die Leitung bestätigt jede Anmeldung (H3): der Tag kommt in die Aufschlüsselung (`anmeldetagZeile`). */
    anfrage?: boolean;
    /**
     * „Person dazu“ von Hand (A7-4b): Die Kontakt-Antworten sind nur dabei, damit die Bedingungen stimmen (F1e) – ihre
     * Felder stehen schon bei der ersten Person und werden nicht noch einmal umgerechnet (eine inzwischen umbenannte
     * Auswahl ließe sonst die ganze Anmeldung scheitern).
     */
    nurPerson?: boolean;
    /**
     * **Im Login** (L2, gemessen 11.12.2026 `messung-l1` 6a und `messung-l2-0` (h)): Jede Person trägt ihre `personId`.
     * Anders als beim öffentlichen Formular fehlen
     * - **Vor- und Nachname**: ChurchTools kennt die Person über die `personId`; ein Name aus der Anmeldung würde den
     *   Namen im Profil überschreiben (und der Name steht ohnehin aus ChurchTools da),
     * - die Datenschutz-Einwilligung als Feld des Formulars: Im Login heißt sie `privacyForSelf` (nur in der Form der
     *   angemeldeten Person) und `hasAcceptedPrivacyForOther` oben für die übrigen.
     * Die E-Mail-Adresse bleibt (gemessen: 200 nur mit ihr), je Person die schon bekannte (`LoginPersonen.mail`).
     * Alles andere – Gruppenfelder, Betrag, Geburtstag, Adresse, Anrede – ist dieselbe Regel wie ohne Login.
     */
    login?: LoginPersonen;
  } = {},
): Anmeldung {
  // F1b: Was die Person zuletzt nicht mehr gesehen hat (ausgeblendete Frage, gesperrte Antwort), kommt nicht nach
  // ChurchTools. Hier, weil das Formular UND die Anmeldung von Hand (`handFelder`) durch diese Stelle gehen.
  // A2-3b: Ebenso eine Frage „nur für die erste Person“ bei den weiteren (`gefragt`) – auch eine stehengebliebene Antwort.
  const a = nurGefragte(e, leeren(e.formular, roh));
  const alle = [...ct.form, ...(ct.addChildForm ?? [])];
  const person = (name: string) => alle.find((x) => x.type === 'person' && x.name === name);
  const gruppenfeld = (ctId: number | undefined) =>
    ctId === undefined
      ? undefined
      : alle.find((x) => x.type === 'custom' && String(x.id) === String(ctId));
  const pflichtPerson = (name: string) => {
    const x = person(name);
    if (!x) throw new PasstNicht(`das Personenfeld „${name}“ fehlt`);
    return String(x.id);
  };
  const datenschutz = ct.form.find((x) => x.type === 'privacy');

  const { mail, ...kontakt } = kontaktVon(e, a);
  const namePerson = e.formular.person.find((f) => f.typ === 'name');

  // Wer unterschreibt: die erste erziehungsberechtigte Person, sonst der Kontakt.
  const elternFeld = e.formular.anmeldung.find(
    (f) => f.typ === 'erziehungsberechtigte' && f.zustand !== 'aus',
  );
  const ersteEltern = elternFeld ? erziehungAus(a.anmeldung[elternFeld.id]).personen[0] : undefined;
  const unterzeichner =
    `${ersteEltern?.vor ?? ''} ${ersteEltern?.nach ?? ''}`.trim() ||
    `${kontakt.vor} ${kontakt.nach}`.trim();

  /** Ein Gruppenfeld unseres Formulars (samt weiterer Spalten) → Werte für ChurchTools. `alle`: Antworten des Teils. */
  const feldWerte = (f: Feld, alle: Record<string, Antwort>): FormWert[] => {
    const w = alle[f.id];
    const ablage = ctAblage(f);
    if (ablage.ort !== 'gruppenfeld') return [];
    const spalte = (schluessel: string, name: string) => {
      const ctFeld = gruppenfeld(e.ctFelder[schluessel]);
      if (!ctFeld) throw new PasstNicht(`das Feld „${name}“ fehlt im Anmeldeformular`);
      return ctFeld;
    };
    const ctFeld = spalte(f.id, f.frage);
    // F6b (E1): die Liste lesbar, in „(Daten)“ die Zeilen in fester Form, mit „Summe zeigen“ die Summe mit Punkt (M9).
    if (f.typ === 'liste') {
      const l = f.liste;
      const liste = listeAus(w);
      const daten = l ? listeDaten(l, liste) : '';
      if (!l || !daten) return [];
      // Ohne Login kürzt ChurchTools still (M9) – gekürzte Daten ließen sich nie wieder öffnen. Das Formular hält vorher
      // auf (`listePruefen`); hier die zweite Sicherung für jeden Weg, der hier vorbeikommt.
      if (daten.length > GRUPPENFELD_MAX)
        throw new PasstNicht(`„${f.frage}“ ist zu lang zum Speichern`);
      const zusatz = (schluessel: string) => {
        const z = ctZusatzSpalten(f).find((x) => x.schluessel === schluessel)!;
        return String(spalte(z.schluessel, z.name).id);
      };
      const summe = listenSumme(l, liste);
      return [
        { id: String(ctFeld.id), type: 'custom', value: listeLesbar(l, liste) },
        { id: zusatz(`${f.id}.daten`), type: 'custom', value: daten },
        ...(summe === null
          ? []
          : [{ id: zusatz(`${f.id}.summe`), type: 'custom', value: summeFuerCt(summe) }]),
      ];
    }
    if (f.typ === 'unterschrift') {
      const striche = unterschriftAus(w);
      if (!striche)
        return weiteres.papier
          ? [{ id: String(ctFeld.id), type: 'custom', value: weiteres.papier }]
          : [];
      const daten = ctZusatzSpalten(f)[0];
      return [
        { id: String(ctFeld.id), type: 'custom', value: unterschriftLesbar(unterzeichner, heute) },
        { id: String(spalte(daten.schluessel, daten.name).id), type: 'custom', value: striche },
      ];
    }
    const wert = ctWert(f, w, ctFeld);
    const aus: FormWert[] =
      wert === null ? [] : [{ id: String(ctFeld.id), type: 'custom', value: wert }];
    // F3: Der Text der freien Antwort in ihrer zweiten Spalte. Ist sie abgewählt, hat `leeren` ihn oben schon
    // entfernt – die EINE Stelle dafür.
    const text = freiText(alle, f.id);
    if (freiMitText(f) && text) {
      const z = ctZusatzSpalten(f).find((x) => x.schluessel === freiSchluessel(f.id))!;
      aus.push({ id: String(spalte(z.schluessel, z.name).id), type: 'custom', value: text });
    }
    return aus;
  };
  /** Ein Systemfeld (Betrag, Auswahl …) → Wert für ChurchTools. */
  const systemWert = (id: string, wert: string): FormWert => {
    const ctFeld = gruppenfeld(e.ctFelder[id]);
    if (!ctFeld) throw new PasstNicht(`das Feld „${id}“ fehlt im Anmeldeformular`);
    return { id: String(ctFeld.id), type: 'custom', value: wert };
  };

  const { nr, mitPlatz } = weiteres;
  const betrag = betragAus(e, a, wahl, heute, mitPlatz);
  const einmal: FormWert[] = [];
  if (kontakt.vor || kontakt.nach)
    einmal.push(systemWert('kontakt', `${kontakt.vor} ${kontakt.nach}`.trim()));
  if (!weiteres.nurPerson)
    for (const f of e.formular.anmeldung.filter(sichtbar))
      einmal.push(...feldWerte(f, a.anmeldung));
  if (kannEtwasKosten(e.preis)) {
    einmal.push(systemWert('betrag', euroText(betrag.gesamtCent)));
    einmal.push(
      systemWert(
        'aufschluesselung',
        [
          ...(betrag.posten.length ? [aufschluesselungText(betrag.preis)] : []),
          ...betrag.warten.map(wartelistenZeile),
          ...(weiteres.anfrage ? [anmeldetagZeile(heute)] : []),
        ].join('\n'),
      ),
    );
  }
  const g = e.preis.grundpreis;
  if (g.art === 'auswahl' && g.optionen[wahl.option])
    einmal.push(systemWert('auswahl', g.optionen[wahl.option].name));
  const extras = e.preis.extras.filter((_, i) => wahl.extras[i]).map((x) => x.bezeichnung);
  if (extras.length) einmal.push(systemWert('extras', extras.join(', ')));

  const { login } = weiteres;
  const forms = a.personen.map((p, i) => {
    const n = nameVon(namePerson ? p[namePerson.id] : undefined);
    const lp = login?.personen[i];
    if (login && !lp) throw new PasstNicht(`für Person ${i + 1} fehlt die Nummer in ChurchTools`);
    // L6 (F5): Der Rückfall auf die Adresse des Kontakts gilt nur, wo die Liste da ist und bei dieser Person keine Adresse
    // steht. Fehlt die ganze Liste, wird gar nicht erst gebaut (`abschickenMit`: `LISTE_FEHLT`).
    const form: FormWert[] = login
      ? [{ id: pflichtPerson('email'), type: 'person', value: lp!.mail ?? mail }]
      : [
          { id: pflichtPerson('firstName'), type: 'person', value: n.vor },
          { id: pflichtPerson('lastName'), type: 'person', value: n.nach },
          { id: pflichtPerson('email'), type: 'person', value: mail },
        ];
    const geburt = e.formular.person.find((f) => f.id === 'birth' && sichtbar(f));
    if (geburt && typeof p.birth === 'string' && p.birth.trim())
      form.push({ id: pflichtPerson('birthday'), type: 'person', value: p.birth.trim() });
    // F4: in die Personenfelder – nur, was eingetragen ist: Ein leerer Teil würde bei einer bekannten Person die
    // vorhandene Adresse löschen (die Bestätigung überschreibt, gemessen M1).
    for (const { ct: name, wert } of adresseWerte(adresseAntwort(e.formular, a, i)))
      form.push({ id: pflichtPerson(name), type: 'person', value: wert });
    // E77: die Anrede ins Personenfeld `sexId` (gemessen M18) – ohne Antwort nichts, wie bei der Adresse.
    const anrede = anredeWert(anredeAntwort(e.formular, a, i));
    if (anrede) form.push({ id: pflichtPerson(ANREDE_CT), type: 'person', value: anrede });
    for (const f of e.formular.person.filter(sichtbar)) form.push(...feldWerte(f, p));
    if (nr && e.ctFelder.nr !== undefined) form.push(systemWert('nr', nr));
    if (i === 0) form.push(...einmal);
    if (login) {
      if (lp!.personId === login.ich) form.push(EINWILLIGUNG_LOGIN);
    } else if (datenschutz)
      form.push({ id: String(datenschutz.id), type: 'privacy', value: 'true' });
    return login ? { form, personId: lp!.personId } : { form };
  });
  const link = gruppenfeld(e.ctFelder.schluessel);
  return {
    forms,
    hasAcceptedPrivacyForSelf: true,
    ...(login ? { hasAcceptedPrivacyForOther: true as const } : {}),
    linkFeld: link ? String(link.id) : null,
  };
}
