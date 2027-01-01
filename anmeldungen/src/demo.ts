/**
 * **Nur zum Entwickeln** (`npm run dev -w anmeldungen`, dann `…/ccm/anmeldungen/?demo`): spielt ChurchTools
 * nach (`?demo=begrenzung`: „höchstens … Anmeldungen“, siehe `demoBegrenzung.ts`; `?demo=mitarbeiter`: dieselben als Mitarbeiter, der Anmeldungen bearbeitet, aber nichts einrichtet; `?demo=anfragen` und `?demo=anfragen-nein`: die Leitung bestätigt jede Anmeldung, H3) – in der Form, die an der Test-Instanz gemessen wurde (12.10.2026) –, damit die Seite ohne Instanz
 * zu sehen und zu bedienen ist. Seit A3 merkt sich die Demo auch, was geschrieben wird (Anlegen,
 * Einrichten, Termine), bis die Seite neu geladen wird. `?demo=leer` zeigt „keine Gruppen",
 * `?demo=fehler` den Fehlerfall, `?demo=einrichten` die Erweiterung vor dem Einrichten (keine Formular-Adresse), `?demo=admin` einen Gruppen-Admin (verschieben, endgültig löschen), `?demo=vorlagen` eine Gemeinde mit drei gespeicherten Vorlagen für „Neue Veranstaltung“ (zwei von der Demo-Person – „Entfernen“ im ⋯ daneben, eine von jemand anderem ohne ⋯; ohne den Zusatz stehen dort die „Vorschläge zum Start“; „Als Vorlage speichern“ im ⋯-Menü einer Veranstaltung legt eine an, bis zum Neuladen; nur mit „Berechtigungen verwalten“, wie in ChurchTools; mit `?demo=vorlagen` ist im Design, Reiter „Farben“, auch schon eine Lieblingsfarbe des Teams gemerkt (B3, #e4003a) – der Stern merkt und entmerkt bis zum Neuladen), `?demo=vertrauen` eine Vertrauensperson der Nachweise ohne „Berechtigungen verwalten“ (sieht die Seite „Nachweise“, kann nichts anlegen). Seit N1b gibt es zwei Nachweis-Arten (Führungszeugnis, JuLeiCa), `#/nachweise/arten` zeigt sie (der Reiter „Nachweise“, `#/nachweise`, seit Paket A3 die Karte). Seit N3b zeigt die Lobpreisfreizeit (`#/v/46`, Vorbereiten) die Karte „Nachweise“ mit einer „Nur wenn“-Bedingung, der Worship-Workshop (`#/v/43`) eine kaputte. Seit N3c trägt die Demo beim Öffnen als Admin die Technik-Leute der Lobpreisfreizeit ins Führungszeugnis ein (stille Meldung), und die Art 99 heißt dank Ablage „Erste Hilfe“. Seit N3d zeigt die Lobpreisfreizeit (`#/v/46`, Reiter „Anmeldungen“, je Person) die Spalte „Führungszeugnis“ mit allen Zuständen (Stand aus der Ablage), und die Startseite den Hinweis „3 Personen ohne gültigen Nachweis“ mit `?demo=vertrauen` (alle fünf Zustände: gültig, läuft vor Ende ab, fehlt, noch nicht angefordert, nicht nötig); wer als Admin öffnet (auch die Vorgabe der Demo), trägt die Technik-Leute beim Öffnen ein und schreibt den Stand neu – dann sieht die Ampel anders aus. Seit F6c fragt die Lobpreisfreizeit „Was bringst du mit?“ (Liste mit Summe, Kurzname „Technik“) – mit kaputten „(Daten)“ (Petra Albers), nur lesbarem Text (Jonas Brenner) und Daten von vor einer neuen Spalte (Ruth Dietrich). Seit N5b erscheinen mit `?demo=vertrauen` (und als Admin) im Führungszeugnis zwei Vorschläge „Angaben löschen“ (Ben Alt: zuletzt dabei vor gut 13 Monaten, Mia Muster: seit 13 Monaten eingetragen, keine Veranstaltung) – samt Startseiten-Zeile; Austragen und Behalten wirken bis zum Neuladen. Seit L3 zeigt „Vorbereiten“, Schritt 1, die Karte „Für wen?“ (Lobpreisabend: Frauen, 13–17; Bearbeiten ändert bis zum Neuladen); mit `?demo=vertrauen` ist die Liste der Zielgruppen nicht lesbar („nicht lesbar“, kein Bearbeiten). Seit R1 läuft „Von Hand“ in der Lobpreisfreizeit (`#/v/46`, Reiter „Anmeldungen“) bis zum Ende durch – mit einer vorhandenen Person wie mit „Nicht dabei – neue Person anlegen“ (`POST /persons`, Eintragen, Nachlesen, Rückgängig); die Person steht bis zum Neuladen in der Liste. Seit L5 zeigt die Lobpreisfreizeit (`#/v/46`, Reiter „Anmeldungen“) die Spalte und das Etikett „Zugang zu ChurchTools“ in allen vier Zuständen (Maria Beispiel hat Zugang, Tom Muster ist eingeladen, Jonas Brenner möchte Zugang – er steht in der Einladungsgruppe 899 –, Ruth Dietrich hat keinen); im Fenster einer Anmeldung gibt es im ⋯ der Person „Zu ChurchTools einladen“ (Tom: „Noch einmal …“; bei Mila und Ben Engel: „Daniel Engel (Kontakt) einladen“; bei Emma und Finn Hartmann – der Kontakt ist selbst ein Kind – nur der Hinweis). Die Leitung hat dafür `+invite person`, mit `?demo=vertrauen` fehlt es (kein Menüpunkt). Einladen wirkt bis zum Neuladen. Seit ER-6d fehlen mit `?demo=nachweise` die Ablage „Nachweis-Stand“, das Recht zum Austragen und alles für „JuLeiCa“ (Hinweis auf `#/nachweise/arten`, Prüfliste, „Beheben …“). Mit `?demo=mails` lassen sich in der Lobpreisfreizeit (`#/v/46/vorbereiten`, Schritt 4) die Mails einrichten und unter „Mails“ eine E-Mail-Vorlage der Gemeinde wählen. Wird nie mitgebaut (siehe `main.tsx`).
 *
 * Die Beschreibungen entstehen mit `einstellungenAlsText` – wie im Betrieb.
 */
import { ALLE_ROUTINEN } from '@shared/anmeldung/ablaeufe';
import { demoMails } from './demoMails';
import { begrenzungDemo } from './demoBegrenzung';
import { einteilungDemo } from './demoEinteilung';
import { DEMO_FEHLENDE_ABLAGEN, demoNachweisRechte } from './demoNachweise';
import { DEMO_GRUPPENRECHTE, DEMO_KALENDERRECHTE, DEMO_RUHEND, demoEbenen } from './demoTeams';
import {
  einstellungenAlsText,
  einstellungenLesen,
  type OeffentlicheEinstellungen,
} from '@shared/anmeldung/formular';
import { euroText } from '@shared/anmeldung/preis';
import { aufschluesselungText } from '@shared/anmeldung/senden';
import { sollBetrag } from '@shared/anmeldung/sollbetrag';
import { anmeldetagZeile } from '@shared/anmeldung/zahlung';
import { neueEinstellungen } from '@shared/anmeldung/vorlagen';
import { ANSICHTEN_KATEGORIE } from '@shared/anmeldung/ansichtenAblage';
import { VORLAGEN_KATEGORIE, vorlageWert } from '@shared/anmeldung/vorlagenAblage';
import { farbenWert } from '@shared/anmeldung/farbFavoriten';
import {
  NACHWEIS_ABLAUF_NAME,
  NACHWEIS_STAND_KATEGORIE,
  nachweisEinstellungenLesen,
  nachweisNotiz,
  nachweisSchritte,
} from '@shared/anmeldung/nachweise';
import {
  angabenWert,
  leereAngaben,
  nachweisAngabenKuerzel,
  type NachweisAngaben,
} from '@shared/anmeldung/nachweisAngaben';
import { artAngabenWert, standWert } from '@shared/anmeldung/nachweisStandAblage';
import {
  listeDaten,
  listeLesbar,
  listenSumme,
  summeFuerCt,
  type ListeEinstellung,
} from '@shared/anmeldung/zeilenListe';

function beschreibung(
  beginn: string,
  ende: string | null,
  ort: string,
  grundpreis: OeffentlicheEinstellungen['preis']['grundpreis'],
  bezahlt?: number,
  mehr: Partial<OeffentlicheEinstellungen> = {},
): string {
  return einstellungenAlsText({
    ...neueEinstellungen('einfach'),
    termin: { beginn, ende, ort, terminId: null },
    preis: { grundpreis, alter: [], anpassungen: [], extras: [] },
    ctFelder: bezahlt ? { bezahlt } : {},
    ...mehr,
  });
}

const fest = (betragCent: number) => ({
  art: 'fest' as const,
  betragCent,
  gilt: 'person' as const,
  auswahlName: '',
  optionen: [],
});

/** Ein Tag relativ zu heute, damit die Demo nie veraltet. */
function tag(abHeute: number, uhr = '19:00'): string {
  const d = new Date(Date.now() + abHeute * 86_400_000);
  return `${d.toISOString().slice(0, 10)}T${uhr}`;
}
const utc = (lokal: string) => new Date(lokal).toISOString().replace('.000Z', 'Z');

interface G {
  name: string;
  parent: number;
  /** Beim Verschieben: die neue Obergruppe, bis die alte entfernt ist (`PUT`, dann `DELETE` parents). */
  neuParent?: number;
  status: number;
  note: string;
  settings: Record<string, unknown>;
  felder: { id: number; name: string; [k: string]: unknown }[];
  /** Personenfelder im Anmeldeformular (F4: `street`, `zip`, `city`). */
  personenfelder?: string[];
  /** Titelbild (A5). */
  bild?: string;
  /** Gruppenart; ohne Angabe „Anmeldung“ (5). Die Nachweis-Arten (N1b) sind Art 11. */
  typ?: number;
  /** Für wen (L3): Zielgruppe und Altersgruppen – flach, wie ChurchTools sie liest und schreibt. */
  fuerWen?: { targetGroupId?: number | null; ageGroupIds?: number[] };
}

let naechste = 500;

function g(
  name: string,
  parent: number,
  note: string,
  settings: Record<string, unknown>,
  status = 1,
): G {
  return { name, parent, status, note, settings, felder: [{ id: 73, name: 'Bezahlt' }] };
}

/**
 * **Bedingungen in der Demo** (F1e, 16.11.2026): Die Lobpreisfreizeit fragt im Kontakt „Bist du im Team?“, je Person
 * „Bereich“ („Technik“ nur fürs Team) und „Team-Erfahrung“ (nur fürs Team). Die Familie Beispiel (Anmelde-Nr. DEMO01)
 * verstößt dagegen – so, als hätte jemand in ChurchTools von Hand etwas eingetragen. Damit zeigt die Nachprüfung zwei
 * Befunde. Tom Muster (DEMO02) ist im Team – bei ihm zeigt „Person dazu“ die Fragen fürs Team.
 */
const DEMO_SPALTEN = {
  nr: 74,
  kontakt: 75,
  auswahl: 76,
  team: 78,
  bereich: 79,
  erfahrung: 80,
  // F3: der Text der freien Antwort „Anderer Bereich“ in seiner zweiten Spalte.
  'bereich.frei': 81,
  // F6c: „Was bringst du mit?“ – lesbar, „(Daten)“, Summe.
  technik: 82,
  'technik.daten': 83,
  'technik.summe': 84,
  // R1 (09.12.2026): Telefon, Bemerkungen und Allergien aus dem Grundformular – ohne ihre Spalten scheiterte „Von Hand“
  // mit „das Feld ‚Telefon‘ fehlt im Anmeldeformular“.
  tel: 85,
  note: 86,
  allergy: 87,
  // Systemfelder für Preis und Extras – ohne sie scheiterte „Von Hand“ danach am „Betrag“.
  betrag: 88,
  aufschluesselung: 89,
  extras: 90,
};

/**
 * **F6c: eine Liste mit Zeilen in der Lobpreisfreizeit** – „Was bringst du mit?“ (Kurzname „Technik“) mit Summe. Die
 * Antworten entstehen mit denselben Regeln wie beim Absenden (`listeLesbar`, `listeDaten`, `listenSumme`); dazu Fälle,
 * die es nur in ChurchTools gibt: kaputte „(Daten)“, nur der lesbare Text, Daten aus der Zeit vor einer neuen Spalte.
 */
const TECHNIK_LISTE: ListeEinstellung = {
  spalten: [
    { id: 'a', name: 'Gerät', art: 'text' },
    { id: 'b', name: 'Anzahl', art: 'zahl' },
    { id: 'c', name: 'Wert gesamt', art: 'zahl', einheit: '€', summe: true },
    { id: 'd', name: 'Zustand', art: 'auswahl', antworten: ['neu', 'gut', 'gebraucht'] },
  ],
  max: 15,
};
function technikWerte(zeilen: Record<string, string>[]): Record<number, string> {
  const a = { zeilen };
  return {
    82: listeLesbar(TECHNIK_LISTE, a),
    83: listeDaten(TECHNIK_LISTE, a),
    84: summeFuerCt(listenSumme(TECHNIK_LISTE, a) ?? 0),
  };
}
const TECHNIK: Record<string, Record<number, string>> = {
  DEMO01: technikWerte([
    { a: 'Mischpult Yamaha', b: '1', c: '1.250', d: 'gut' },
    { a: 'Mikrofon SM58', b: '4', c: '396', d: 'gebraucht' },
  ]),
  DEMO02: technikWerte([{ a: 'Keyboard', b: '1', c: '899,90', d: 'neu' }]),
  // Jemand hat „(Daten)“ in ChurchTools angefasst – das Tool zeigt den lesbaren Text, die Summe aus dem Zahl-Feld.
  DEMO03: {
    ...technikWerte([{ a: 'Gitarrenverstärker', b: '1', c: '320', d: 'gut' }]),
    83: '{"v":1,"s":["a"',
  },
  // Von Hand in ChurchTools eingetragen: nur der lesbare Text.
  DEMO04: { 82: 'Kabeltrommel 25 m, 2 Stück (von Hand eingetragen)' },
  // Angemeldet, als es die Spalte „Zustand“ noch nicht gab – die Einträge bleiben, „Zustand“ leer.
  DEMO05: {
    82: 'Gerät · Anzahl · Wert gesamt (€)\nNotenständer · 6 · 90',
    83: JSON.stringify({ v: 1, s: ['a', 'b', 'c'], z: [['Notenständer', 6, 90]] }),
    84: '90',
  },
};
function mitBedingungen(
  f: OeffentlicheEinstellungen['formular'],
): OeffentlicheEinstellungen['formular'] {
  const frage = (
    id: string,
    typ: 'janein' | 'radio' | 'text' | 'schritt',
    text: string,
    antworten: string[] = [],
  ) => ({
    id,
    art: 'eigen' as const,
    typ,
    frage: text,
    hilfe: '',
    zustand: 'freiwillig' as const,
    antworten,
  });
  const imTeam = {
    modus: 'eine' as const,
    regeln: [{ feld: 'team', op: 'ist' as const, wert: 'Ja' }],
  };
  return {
    anmeldung: [
      ...f.anmeldung.slice(0, -1),
      // F2: Das Formular blättert – „Mitarbeit“ (Team-Frage + Personen), dann „Team“ nur für Mitarbeitende.
      frage('s-mit', 'schritt', 'Mitarbeit'),
      frage('team', 'janein', 'Bist du im Team?'),
      {
        ...frage('technik', 'text', 'Was bringst du mit?'),
        typ: 'liste' as const,
        kurz: 'Technik',
        hilfe: 'Eigene Technik, die über die Gemeinde versichert sein soll.',
        liste: TECHNIK_LISTE,
      },
      ...f.anmeldung.slice(-1),
    ],
    person: [
      ...f.person,
      {
        ...frage('bereich', 'radio', 'Bereich', ['Küche', 'Technik']),
        antwortBed: { Technik: { ...imTeam, art: 'grau' as const, grund: 'nur fürs Team' } },
        frei: { name: 'Anderer Bereich', textfeld: 'auf' as const },
      },
      { ...frage('s-team', 'schritt', 'Team'), bed: imTeam },
      { ...frage('erfahrung', 'text', 'Team-Erfahrung'), bed: imTeam },
    ],
  };
}
/**
 * F6a: „Liste mit Zeilen“ im Worship-Workshop (Entwurf `f6-liste-v1`, Leitung: Lobpreisteam) – zum Ansehen im Baukasten und in der Vorschau.
 * Abschicken geht seit F6b (Formular und „Von Hand“).
 */
function mitListe(f: OeffentlicheEinstellungen['formular']): OeffentlicheEinstellungen['formular'] {
  return {
    anmeldung: [
      ...f.anmeldung.slice(0, -2),
      {
        id: 'geraete',
        art: 'eigen' as const,
        typ: 'liste' as const,
        frage: 'Was bringst du privat mit?',
        hilfe: 'Alles, was du mitbringst und was über die Gemeinde versichert sein soll.',
        zustand: 'pflicht' as const,
        antworten: [],
        kurz: 'Inventar',
        liste: {
          spalten: [
            { id: 'a', name: 'Gegenstand', art: 'text' as const },
            { id: 'b', name: 'Anzahl', art: 'zahl' as const },
            { id: 'c', name: 'Wert gesamt', art: 'zahl' as const, einheit: '€', summe: true },
            {
              id: 'd',
              name: 'Zustand',
              art: 'auswahl' as const,
              antworten: ['neu', 'gut', 'gebraucht'],
            },
          ],
          max: 15,
        },
      },
      ...f.anmeldung.slice(-2),
    ],
    person: f.person,
  };
}
const DEMO_FELDER = [
  { id: 73, name: 'Bezahlt' },
  { id: 74, name: 'Anmelde-Nr.' },
  { id: 75, name: 'Angemeldet von' },
  { id: 76, name: 'Zimmer' },
  {
    id: 78,
    name: 'Bist du im Team?',
    fieldTypeCode: 'radioselect',
    options: [
      { id: 781, name: 'Ja' },
      { id: 782, name: 'Nein' },
    ],
  },
  {
    id: 79,
    name: 'Bereich',
    fieldTypeCode: 'radioselect',
    options: [
      { id: 791, name: 'Küche' },
      { id: 792, name: 'Technik' },
      { id: 793, name: 'Anderer Bereich' },
    ],
  },
  { id: 80, name: 'Team-Erfahrung' },
  { id: 81, name: 'Bereich (Anderer Bereich)' },
  { id: 82, name: 'Was bringst du mit?' },
  { id: 83, name: 'Was bringst du mit? (Daten)' },
  { id: 84, name: 'Technik – Summe Wert gesamt', fieldTypeCode: 'number' },
  { id: 85, name: 'Telefon' },
  { id: 86, name: 'Bemerkungen' },
  { id: 87, name: 'Allergien oder Unverträglichkeiten' },
  { id: 88, name: 'Betrag' },
  { id: 89, name: 'Aufschlüsselung' },
  { id: 90, name: 'Extras' },
  // H2: von der Gemeinde selbst in ChurchTools angelegt – gehört nicht zum Formular, steht aber zur Wahl.
  {
    id: 95,
    name: 'Stamm',
    fieldTypeCode: 'select',
    options: [
      { id: 951, name: 'Adler' },
      { id: 952, name: 'Bären' },
      { id: 953, name: 'Füchse' },
    ],
  },
];
/** H2: Wer in welchem Stamm ist (je Person) – die Übrigen sind noch nicht eingeteilt. */
const DEMO_STAMM: Record<number, Record<string, string>> = {
  901: { 95: '951' },
  902: { 95: '952' },
  903: { 95: '953' },
  921: { 95: '951' },
  922: { 95: '952' },
  923: { 95: '953' },
  924: { 95: '951' },
  926: { 95: '952' },
  931: { 95: '953' },
};
/** Ein Tag (`YYYY-MM-DD`) relativ zu heute, optional Jahre davor/danach – für die Nachweise (N2a). */
function isoTag(abHeute: number, jahre = 0): string {
  const d = new Date(Date.now() + abHeute * 86_400_000);
  d.setUTCFullYear(d.getUTCFullYear() + jahre);
  return d.toISOString().slice(0, 10);
}

/**
 * Teilnehmer der Nachweis-Arten (N2a, Entwurf `n2-stand-v1`): je ein Stand – fehlt, Rücksprache, abgelaufen, läuft ab,
 * angefordert (ohne Geburtsdatum und Adresse), gültig. Nicht in der Personensuche.
 */
const NACHWEIS_PERSONEN = [
  {
    id: 911,
    firstName: 'Lena',
    lastName: 'Probst',
    email: 'lena@beispiel.test',
    birthday: '2001-03-14',
    street: 'Bachweg 7',
    zip: '53797',
    city: 'Lohmar',
  },
  {
    id: 912,
    firstName: 'Jonas',
    lastName: 'Weber',
    email: 'jonas@beispiel.test',
    birthday: '1999-07-02',
    street: 'Ringstr. 1',
    zip: '53797',
    city: 'Lohmar',
  },
  {
    id: 913,
    firstName: 'Ben',
    lastName: 'Alt',
    email: 'ben@beispiel.test',
    birthday: '1990-01-20',
    street: '',
    zip: '',
    city: '',
  },
  {
    id: 914,
    firstName: 'Mia',
    lastName: 'Muster',
    email: 'mia@beispiel.test',
    birthday: '2003-11-05',
    street: 'Am Bach 2',
    zip: '51766',
    city: 'Engelskirchen',
  },
  {
    id: 915,
    firstName: 'Paula',
    lastName: 'Neu',
    email: 'paula@beispiel.test',
    birthday: null,
    street: '',
    zip: '',
    city: '',
  },
  {
    id: 916,
    firstName: 'Sara',
    lastName: 'Weber',
    email: 'sara@beispiel.test',
    birthday: '1997-05-30',
    street: 'Ringstr. 1',
    zip: '53797',
    city: 'Lohmar',
  },
  // N2c: läuft bald ab, aber ChurchTools kennt keine Mailadresse – steht in „Fällige anschreiben“ grau da.
  {
    id: 917,
    firstName: 'Tom',
    lastName: 'Leise',
    email: '',
    birthday: '1995-09-09',
    street: 'Dorfstr. 3',
    zip: '53797',
    city: 'Lohmar',
  },
];

const DEMO_PERSONEN = [
  {
    id: 901,
    firstName: 'Maria',
    lastName: 'Beispiel',
    email: 'maria@beispiel.test',
    birthday: '1988-04-12',
    // F4b: Adressen aus dem Profil – zu sehen, sobald der Baustein „Adresse“ im Formular ist.
    street: 'Hauptstr. 4',
    zip: '53797',
    city: 'Lohmar',
    // E77: Anrede aus dem Profil (`sexId` 2 Frau, 1 Herr) – zu sehen, sobald der Baustein „Anrede“ im Formular ist.
    sexId: 2,
  },
  {
    id: 902,
    firstName: 'Jonas',
    lastName: 'Beispiel',
    email: null,
    birthday: '2014-06-01',
    street: 'Hauptstr. 4',
    zip: '53797',
    city: 'Lohmar',
    sexId: 1,
  },
  {
    id: 903,
    firstName: 'Tom',
    lastName: 'Muster',
    email: 'tom@muster.test',
    birthday: '1979-09-30',
    street: 'Am Bach 2',
    zip: '51766',
    city: 'Engelskirchen',
    sexId: 1,
  },
  // Zum Finden bei „Person dazu“ (noch in keiner Veranstaltung). F4c: mit Adresse – „Von Hand“ zeigt sie vorbelegt.
  {
    id: 904,
    firstName: 'Anna',
    lastName: 'Muster',
    email: null,
    birthday: '2012-03-08',
    street: 'Am Bach 2',
    zip: '51766',
    city: 'Engelskirchen',
    // E77: ohne Anrede im Profil – „Von Hand“ trägt sie nach.
    sexId: 0,
  },
];
/**
 * Weitere Anmeldungen der Lobpreisfreizeit (R2, 23.11.2026) – erfundene Namen, unterschiedliche Antworten, damit Filter,
 * Summen und eigene Ansichten in der Demo etwas zu tun haben. Nicht in der Personensuche.
 */
const FREIZEIT_PERSONEN = [
  [921, 'Petra', 'Albers', '1984-02-11'],
  [922, 'Lukas', 'Albers', '2015-08-20'],
  [923, 'Jonas', 'Brenner', '2001-05-03'],
  [924, 'Ruth', 'Dietrich', '1957-10-30'],
  [925, 'Daniel', 'Engel', '1990-01-15'],
  [926, 'Mila', 'Engel', '2018-04-09'],
  [927, 'Ben', 'Engel', '2021-12-01'],
  [928, 'Lea', 'Fuchs', '1999-07-21'],
  // N3d: Technik, ohne Eintrag in der Nachweis-Ablage – „noch nicht angefordert“.
  [929, 'Felix', 'Gruber', '1996-03-12'],
  // L5: Emma (14) meldet ihren kleinen Bruder an – der Kontakt ist selbst ein Kind, also kein Einladen, nur der Hinweis.
  [930, 'Emma', 'Hartmann', '2012-03-02'],
  [931, 'Finn', 'Hartmann', '2016-09-14'],
].map(([id, firstName, lastName, birthday]) => ({
  id: id as number,
  firstName: firstName as string,
  lastName: lastName as string,
  email: `${String(firstName).toLowerCase()}@beispiel.test`,
  birthday: birthday as string,
  street: '',
  zip: '',
  city: '',
}));

/**
 * **Einladung zu ChurchTools** (L5) je Person – `invitationStatus`, wie `GET /persons?ids[]=…` ihn liefert. Wer hier nicht
 * steht, ist `not_invited`. „Einladen“ setzt `pending`, bis zum Neuladen.
 */
const EINLADUNG_STATUS = new Map<number, string>([
  [901, 'accepted'],
  [903, 'pending'],
]);

const familie = (seit: string) => ({
  data: [
    // Maria: nicht im Team, aber „Technik“ (nur fürs Team).
    [
      901,
      { 73: '0', 74: 'DEMO01', 75: 'Maria Beispiel', 76: '4-Bett-Zimmer', 78: '782', 79: '792' },
    ],
    // Jonas: „Team-Erfahrung“ beantwortet – die Frage käme nur fürs Team. Bereich: freie Antwort „Fotos“ (F3).
    [902, { 73: '0', 74: 'DEMO01', 79: '793', 80: 'drei Jahre', 81: 'Fotos' }],
    // Tom (DEMO02): im Team, alles erlaubt – für „Person dazu“ mit der Kontakt-Antwort „Ja“.
    [
      903,
      {
        73: '0',
        74: 'DEMO02',
        75: 'Tom Muster',
        76: '2-Bett-Zimmer',
        78: '781',
        79: '792',
        80: 'Leitung Technik',
      },
    ],
    // R2: weitere Anmeldungen zum Filtern (Küche/Technik/anderer Bereich, bezahlt/offen, im Team oder nicht).
    [921, { 73: '1', 74: 'DEMO03', 75: 'Petra Albers', 76: '4-Bett-Zimmer', 78: '782', 79: '791' }],
    [922, { 73: '0', 74: 'DEMO03', 79: '791' }],
    [
      923,
      {
        73: '0',
        74: 'DEMO04',
        75: 'Jonas Brenner',
        76: '2-Bett-Zimmer',
        78: '781',
        79: '792',
        80: 'Mischpult',
      },
    ],
    [
      924,
      { 73: '0', 74: 'DEMO05', 75: 'Ruth Dietrich', 76: '4-Bett-Zimmer', 78: '782', 79: '791' },
    ],
    [
      925,
      {
        73: '1',
        74: 'DEMO06',
        75: 'Daniel Engel',
        76: '4-Bett-Zimmer',
        78: '781',
        79: '793',
        80: 'Bühne',
        81: 'Aufbau',
      },
    ],
    [926, { 73: '0', 74: 'DEMO06', 79: '791' }],
    [927, { 73: '0', 74: 'DEMO06' }],
    [930, { 73: '0', 74: 'DEMO09', 75: 'Emma Hartmann', 76: '2-Bett-Zimmer', 78: '781' }],
    [931, { 73: '0', 74: 'DEMO09' }],
    [928, { 73: '0', 74: 'DEMO07', 75: 'Lea Fuchs', 76: '4-Bett-Zimmer', 78: '782' }],
    [
      929,
      {
        73: '0',
        74: 'DEMO08',
        75: 'Felix Gruber',
        76: '2-Bett-Zimmer',
        78: '781',
        79: '792',
        80: 'Tontechnik',
      },
    ],
  ].map(([id, werte]) => {
    const p = [...DEMO_PERSONEN, ...FREIZEIT_PERSONEN].find((x) => x.id === id)!;
    // Lea Fuchs wartet (R2: Filter „Status: Warteliste“ je Person).
    const wartet = id === 928;
    return {
      personId: p.id,
      person: { domainAttributes: { firstName: p.firstName, lastName: p.lastName } },
      groupTypeRoleId: 15,
      groupMemberStatus: wartet ? 'waiting' : 'active',
      waitinglistPosition: wartet ? 1 : null,
      memberStartDate: seit,
      // F6c: Die Liste steht bei der ersten Person der Anmeldung (mit „Angemeldet von“).
      fields: Object.entries({
        ...(werte as Record<string, string>),
        ...(DEMO_STAMM[p.id] ?? {}),
        ...((werte as Record<string, string>)[75]
          ? TECHNIK[(werte as Record<string, string>)[74]]
          : {}),
      }).map(([f, value]) => ({
        id: Number(f),
        value,
      })),
    };
  }),
  meta: { pagination: { lastPage: 1 } },
});

function demoGruppen(): Map<number, G> {
  return new Map([
    [
      61,
      {
        ...g(
          'Nachweis: Führungszeugnis',
          0,
          nachweisNotiz({
            gueltigJahre: 3,
            ab: 'ausstellung',
            betreff: 'Bitte erweitertes Führungszeugnis beantragen',
            text: 'Hallo [Vorname],\n\nfür deine Mitarbeit brauchen wir ein erweitertes Führungszeugnis. Den Antrag findest du in ChurchTools unter „Meine Gruppen“.',
          }),
          { visibility: 'restricted' },
        ),
        typ: 11,
        // N5a: Die Angaben je Person stehen im Datenspeicher (unten, `NACHWEIS_ANGABEN_DEMO`), nicht in Gruppenfeldern (M16/E72).
        felder: [],
      },
    ],
    [
      62,
      {
        ...g(
          'Nachweis: JuLeiCa',
          0,
          nachweisNotiz({
            gueltigJahre: 5,
            ab: 'einsicht',
            betreff: 'Bitte JuLeiCa vorlegen',
            text: 'Hallo [Vorname],\n\nbitte zeig einer Vertrauensperson deine JuLeiCa.',
          }),
          { visibility: 'restricted' },
        ),
        typ: 11,
        // N5a: Die Angaben je Person stehen im Datenspeicher (unten, `NACHWEIS_ANGABEN_DEMO`), nicht in Gruppenfeldern (M16/E72).
        felder: [],
      },
    ],
    [
      40,
      {
        ...g('Lobpreisabend', 9, beschreibung(tag(20), null, 'Gemeindesaal', fest(0)), {
          maxMembers: 6,
          allowWaitinglist: true,
          signUpOpeningDate: utc(tag(-11)),
          signUpClosingDate: utc(tag(18)),
        }),
        // L3: Karte „Für wen?“ mit Inhalt – Frauen, 13–17 Jahre.
        fuerWen: { targetGroupId: 3, ageGroupIds: [5] },
      },
    ],
    [
      43,
      g(
        'Worship-Workshop',
        9,
        // N3b: eine kaputte Bedingung (die Frage gibt es nicht mehr) und eine Art, die diese Person nicht sieht – beides zeigt
        // die Karte „Nachweise“ mit Hinweis statt still zu brechen.
        beschreibung(tag(54, '10:00'), null, 'Gemeindesaal', fest(1500), 73, {
          nachweise: [
            { artGruppeId: 61, fuer: 'nurWenn', feld: 'frage:gibtsnicht', antworten: ['Ja'] },
            { artGruppeId: 99, fuer: 'alle' },
          ],
          formular: mitListe(neueEinstellungen('einfach').formular),
          // L4: kennt eine Einladungsgruppe – die Vorschau zeigt den Haken „Zugang zu ChurchTools“ (der Lobpreisabend nicht).
          einladungGruppe: 899,
        }),
        { maxMembers: 20 },
        2,
      ),
    ],
    [
      46,
      g(
        'Lobpreisfreizeit',
        9,
        beschreibung(
          tag(39, '18:00'),
          tag(41, '13:00'),
          'Haus Lutzenberg',
          {
            art: 'auswahl',
            betragCent: 0,
            gilt: 'person',
            auswahlName: 'Zimmer',
            optionen: [
              { name: '4-Bett-Zimmer', preisCent: 6552, kontingent: 8, belegt: 0, personenJe: 0 },
              { name: '2-Bett-Zimmer', preisCent: 8900, kontingent: 4, belegt: 0, personenJe: 0 },
            ],
          },
          73,
          // A4: alle Preis-Bausteine und eine Bankverbindung, damit „Probe rechnen“ etwas zu tun hat.
          {
            preis: {
              grundpreis: {
                art: 'auswahl',
                betragCent: 0,
                gilt: 'person',
                auswahlName: 'Zimmer',
                optionen: [
                  {
                    name: '4-Bett-Zimmer',
                    preisCent: 6552,
                    kontingent: 8,
                    belegt: 0,
                    personenJe: 0,
                  },
                  {
                    name: '2-Bett-Zimmer',
                    preisCent: 8900,
                    kontingent: 4,
                    belegt: 0,
                    personenJe: 0,
                  },
                ],
              },
              alter: [
                { von: 0, bis: 2, art: 'frei', wert: 0 },
                { von: 3, bis: 11, art: 'prozent', wert: 50 },
              ],
              anpassungen: [
                {
                  art: 'rabatt',
                  bezeichnung: 'Frühbucher',
                  bedingung: 'fruehbucher',
                  bis: tag(10).slice(0, 10),
                  abKind: 2,
                  einheit: 'euro',
                  wert: 500,
                  gilt: 'person',
                },
              ],
              extras: [{ bezeichnung: 'Bettwäsche leihen', preisCent: 800, gilt: 'person' }],
            },
            formular: mitBedingungen(neueEinstellungen('freizeit').formular),
            ctFelder: { bezahlt: 73, ...DEMO_SPALTEN },
            bezahlung: {
              kontoinhaber: 'Gemeinde e.V. (Beispiel)',
              iban: 'DE89370400440532013000',
              bic: '',
              fristTage: 14,
              zweck: 'Lobpreisfreizeit [Nachname]',
            },
            // N3b: Führungszeugnis nur fürs Team „Technik“ (Frage je Person), JuLeiCa aus – die Karte „Nachweise“ zeigt es.
            nachweise: [
              { artGruppeId: 61, fuer: 'nurWenn', feld: 'frage:bereich', antworten: ['Technik'] },
            ],
            // L5: kennt die Einladungsgruppe – Spalte und Etikett „Zugang zu ChurchTools“.
            einladungGruppe: 899,
          },
        ),
        {
          maxMembers: 20,
          allowWaitinglist: true,
          signUpOpeningDate: utc(tag(-27)),
          signUpClosingDate: utc(tag(29)),
          // R1: Vorgaben fürs Anlegen neuer Personen (wie beim Freigeben gesetzt) – sonst bricht „Von Hand“ mit „neue
          // Person“ ab.
          newMember: { statusId: 2, campusId: 0, departmentId: 1 },
        },
      ),
    ],
    [
      49,
      g('Technik-Schulung', 7, beschreibung(tag(-23, '10:00'), null, 'Technikraum', fest(0)), {
        maxMembers: 10,
      }),
    ],
    [
      52,
      g(
        'Tontechnik-Grundkurs',
        7,
        beschreibung(tag(33, '09:30'), null, 'Gemeindesaal', fest(1200), 73),
        { maxMembers: 12, signUpOpeningDate: utc(tag(8)) },
      ),
    ],
  ]);
}

const mitglieder = (aktiv: (string | null)[], wartend = 0) => ({
  data: [
    ...aktiv.map((b) => ({
      groupMemberStatus: 'active',
      fields: b === null ? [] : [{ id: 73, name: 'Bezahlt', value: b }],
    })),
    ...Array.from({ length: wartend }, () => ({ groupMemberStatus: 'waiting', fields: [] })),
  ],
  meta: { pagination: { lastPage: 1 } },
});

// R1: Die Anmeldungen der Lobpreisfreizeit ändert die Demo („Von Hand“), bis neu geladen wird.
const freizeitMitglieder = familie(tag(-5).slice(0, 10));
const MITGLIEDER: Record<number, unknown> = {
  40: mitglieder([null, null, null, null, null], 2),
  46: freizeitMitglieder,
  52: mitglieder(['0', '0']),
  // L5: Die Einladungsgruppe „Zugang zu ChurchTools“ – Alwin leitet sie, Jonas Brenner möchte Zugang, Felix Gruber wartet
  // (zählt nicht).
  899: {
    data: [
      { personId: 1, groupTypeRoleId: 16, groupMemberStatus: 'active' },
      { personId: 923, groupTypeRoleId: 15, groupMemberStatus: 'active' },
      { personId: 929, groupTypeRoleId: 15, groupMemberStatus: 'waiting' },
    ],
    meta: { pagination: { lastPage: 1 } },
  },
};

const TERMINE: Record<string, unknown>[] = [
  {
    id: 801,
    title: 'Gemeindeessen',
    startDate: utc(tag(34, '12:00')),
    endDate: utc(tag(34, '14:00')),
    address: { name: 'Gemeindesaal', city: 'Lohmar' },
  },
  {
    id: 802,
    title: 'Gemeindefreizeit',
    startDate: utc(tag(60, '17:00')),
    endDate: utc(tag(62, '13:00')),
    address: { name: 'Haus Lutzenberg' },
  },
];

/** Ein `PUT` auf Rechte ergänzt je Nummer in `dataId` eine Zeile (gemessen 23.12.2026). */
const rechtZeilen = (body: Record<string, unknown>) =>
  (Array.isArray(body.dataId) ? body.dataId.map(Number) : [null]).map((dataId) => ({
    authId: Number(body.authId),
    dataId,
    ...(body.isInherited === true && { isInherited: true }),
  }));

/** Was ein Mitarbeiter des Teams in dessen Veranstaltungen darf (`docs/betrieb/ANMELDUNGEN.md`, „Rechte je Team“). */
const MITARBEITER_RECHTE = {
  '+see group': 3,
  '+see persons': 3,
  '+see group member fields': 3,
  '+edit group member fields': 3,
  '+edit basic group memberships': true,
  '+edit groupmemberstatus': true,
  '+add person': true,
  '+remove from group': true,
};

export function demoStarten(fall: string): void {
  // ChurchTools gibt der Erweiterung einen Behälter mit fester Höhe (gemessen 07.10.2026); auf der nackten
  // Entwicklerseite übernimmt das `body`, sonst hätte die App die Höhe 0.
  document.body.style.cssText = 'margin: 0; height: 100vh;';
  // ER-6a, die Grundeinrichtung: `einrichten` = ganz neu (keine Ablage, kein Gruppentyp), `rechtfehlt` = ebenso, aber ohne
  // „Kategorien erstellen“, `fehlt` = ebenso ohne beide Rechte, `stoerung` = das erste Recht scheitert einmal,
  // `ohneanmelden` = ganz neu, und die Erweiterung „Anmelden“ ist nicht installiert (ER-6c),
  // `nachweise` = eingerichtet, aber bei den Nachweisen fehlt etwas (ER-6d, `demoNachweise.ts`),
  // `adresse` = eingerichtet, nur die Adresse des Formulars fehlt, `unlesbar` = wer Zugriff hat, ist nicht lesbar.
  const neu = [
    'einrichten',
    'rechtfehlt',
    'fehlt',
    'stoerung',
    'ebenenlesen',
    'ohneanmelden',
  ].includes(fall);
  if (neu) {
    DATEN.werte = [];
    // Ganz neu heißt auch: ohne Gruppentyp „Nachweis“ und seine Ablagen (ER-6d).
    DATEN.kategorien = [];
  }
  if (fall === 'nachweise')
    DATEN.kategorien = DATEN.kategorien.filter((k) => !DEMO_FEHLENDE_ABLAGEN.includes(k.id));
  if (fall === 'adresse') DATEN.werte = DATEN.werte.filter((w) => w.dataCategoryId !== 50);
  // A5: `?demo=vorlagen` – das Team hat schon drei Vorlagen gespeichert („Eure Vorlagen“). Ohne den Zusatz gibt es keine
  // („Vorschläge zum Start“); „Als Vorlage speichern“ (⋯ an einer Veranstaltung) legt eine an, bis zum Neuladen.
  if (fall === 'vorlagen') {
    const heute = tag(0).slice(0, 10);
    // A5b: Die Demo-Person (`/whoami`: Nummer 1) hat die ersten beiden gespeichert und darf sie entfernen (⋯ „Entfernen“);
    // die dritte stammt von Person 2 – ohne „Daten löschen“ (die Demo gibt es nicht) hat sie kein ⋯.
    // A5c: Die erste bringt 40 Plätze mit Warteliste mit, die zweite 25 ohne, die dritte (wie Vorlagen von vor A5c) nichts.
    for (const [name, gruppe, art, von, plaetze] of [
      ['Lobpreisfreizeit', 'Lobpreisteam', 'freizeit', 1, { max: 40, warteliste: true }],
      ['Gemeindeessen', 'Technikteam', 'einfach', 1, { max: 25, warteliste: false }],
      ['Kinderfest', 'Kinderteam', 'einfach', 2, undefined],
    ] as const)
      DATEN.werte.push({
        id: 300 + DATEN.werte.length,
        dataCategoryId: 54,
        value: vorlageWert({
          name,
          gruppe,
          heute,
          einstellungen: neueEinstellungen(art),
          von,
          plaetze,
        }),
      });
    // B3: Lieblingsfarben des Teams – derselbe Speicher wie die Vorlagen (ein Wert mit anderer `art`).
    DATEN.werte.push({
      id: 300 + DATEN.werte.length,
      dataCategoryId: 54,
      value: farbenWert(['#e4003a']),
    });
  }
  const gruppen = demoGruppen();
  // H4: `?demo=einteilung`, `-neu`, `-stoss`, `-blockstoss`, `-nur`, `-viele`, `-zwei`, `-mitarbeiter`.
  const einteilung = einteilungDemo(fall, tag, utc);
  if (einteilung) {
    gruppen.set(einteilung.id, einteilung.gruppe);
    MITGLIEDER[einteilung.id] = {
      data: einteilung.mitglieder,
      meta: { pagination: { lastPage: 1 } },
    };
    // Dasselbe Objekt, kein Abbild: `einteilung-blockstoss` tauscht darin den Wert.
    if (einteilung.eintrag)
      DATEN.werte.push(
        Object.assign(einteilung.eintrag, {
          id: 300 + DATEN.werte.length,
          dataCategoryId: 55,
        }),
      );
  }
  // Die Mails brauchen eine Leitung als Absender.
  if (fall === 'mails' || fall === 'anfragen')
    freizeitMitglieder.data.push({
      ...freizeitMitglieder.data[0],
      personId: 1,
      person: { domainAttributes: { firstName: 'Alex', lastName: 'Leitung' } },
      groupTypeRoleId: 16,
      fields: [],
    });
  // H3: Die Leitung bestätigt jede Anmeldung – `?demo=anfragen` (Anfragen halten ihren Platz), `?demo=anfragen-nein`.
  if (fall === 'anfragen' || fall === 'anfragen-nein') {
    Object.assign(gruppen.get(46)!.settings, {
      autoAccept: false,
      statusesCountedTowardsSeats: fall === 'anfragen' ? ['active', 'requested'] : ['active'],
    });
    const angefragt = new Set([923, 924, 925, 926, 927, 931]);
    for (const m of freizeitMitglieder.data as { personId: number; groupMemberStatus: string }[]) {
      if (angefragt.has(m.personId)) m.groupMemberStatus = 'requested';
      // Über den Link abgesagt, in ChurchTools erst zum Löschen vorgemerkt.
      if (m.personId === 928) m.groupMemberStatus = 'to_delete';
    }
    // Der Betrag jeder angefragten Anmeldung für alle zusammen, wie das Formular ihn schreibt (DEMO09: Emma ist schon
    // bestätigt, Finn nicht – „Richtigstellen“).
    const e = einstellungenLesen(gruppen.get(46)!.note)!;
    const wert = (m: (typeof freizeitMitglieder.data)[number], f: number) =>
      m.fields.find((y) => y.id === f)?.value as string | undefined;
    const seit = tag(-5).slice(0, 10);
    for (const nr of ['DEMO04', 'DEMO05', 'DEMO06', 'DEMO09']) {
      const familie = freizeitMitglieder.data.filter((m) => wert(m, DEMO_SPALTEN.nr) === nr);
      const { cent, preis } = sollBetrag(e, {
        personen: familie.map((m) => ({
          geburtstag: FREIZEIT_PERSONEN.find((p) => p.id === m.personId)?.birthday ?? null,
          mitPlatz: true,
        })),
        auswahl: wert(familie[0], DEMO_SPALTEN.auswahl),
        extras: null,
        angemeldetAm: seit,
      });
      familie[0].fields.push(
        { id: DEMO_SPALTEN.betrag, value: euroText(cent) },
        {
          id: DEMO_SPALTEN.aufschluesselung,
          value: `${aufschluesselungText(preis)}\n${anmeldetagZeile(seit)}`,
        },
      );
    }
  }
  // `?demo=mitarbeiter`: dieselben zwei Veranstaltungen, gesehen als Mitarbeiter im Team.
  if (fall === 'begrenzung' || fall === 'mitarbeiter')
    for (const x of begrenzungDemo(tag, utc)) {
      gruppen.set(x.id, x.gruppe);
      MITGLIEDER[x.id] = x.mitglieder;
      // Die Leitung hat die App schon geöffnet: In ChurchTools steht die Sperrzahl.
      if (fall === 'mitarbeiter') x.gruppe.settings.maxMembers = 5;
    }
  gruppen.get(46)!.felder = DEMO_FELDER.map((f) => ({ ...f }));
  const antwort = (daten: unknown, status = 200) =>
    Promise.resolve(
      // 204 hat keinen Inhalt – sonst wirft `Response`.
      new Response(status === 204 ? null : JSON.stringify(daten), {
        status,
        headers: { 'Content-Type': 'application/json' },
      }),
    );
  const gruppeRoh = (id: number, x: G) => ({
    id,
    name: x.name,
    information: {
      note: x.note,
      groupStatusId: x.status,
      groupTypeId: x.typ ?? 5,
      imageUrl: x.bild ?? null,
      targetGroupId: x.fuerWen?.targetGroupId ?? null,
      ageGroupIds: x.fuerWen?.ageGroupIds ?? [],
    },
    settings: x.settings,
  });
  // Archivierte Gruppen stehen weder in `children` noch in `hierarchies` (gemessen 13.10.2026).
  const kinderVon = (p: number) => [...gruppen].filter(([, x]) => x.parent === p && x.status !== 3);
  const TEAMS: Record<number, string> = { 7: 'Technik', 9: 'Lobpreisteam' };

  // ── Nachweise (N1b): Mitglieder, Rechte der Leiter-Rolle und Abläufe merkt sich die Demo, bis neu geladen wird ──
  const NACHWEIS_TYP = 11;
  const LEITER_ROLLE = 56;
  const TEILNEHMER_ROLLE = 53;
  // Rechte je Rolle der Gruppenart (Leiter und – seit M6 – Teilnehmer).
  const nachweise = demoNachweisRechte(LEITER_ROLLE, TEILNEHMER_ROLLE, fall === 'nachweise');
  const nachweisRechte = new Map(neu ? [] : nachweise.amTyp);
  let nachweisTypDa = !neu;
  /** Rechte an Status und Personen (ER-6a), Schlüssel `status:3`. */
  const weitereRechte = new Map<string, { authId: number; dataId: number | null }[]>();
  let gruppentypDa = !neu;
  let gestoert = false;
  const gruppenRollenRechte = new Map<
    number,
    { authId: number; dataId: number | null; isInherited?: boolean }[]
  >([DEMO_RUHEND, ...(neu ? [] : nachweise.inGruppen)]);
  // `?demo=ohneebenen`: Die alte Schnittstelle der Rechteverwaltung gibt es nicht mehr. `?demo=ebenenlesen`: ganz neu, und sie
  // lässt sich nur noch lesen.
  const ebenen = demoEbenen(
    Object.keys(TEAMS),
    fall === 'ohneebenen' ? 'weg' : fall === 'ebenenlesen' ? 'nurLesen' : null,
  );
  // Bescheinigungen (N1c): Vorlagen, Dateien und Rollen IN den Gruppen (andere Nummern als die der Art).
  const vorlagen = new Map<
    number,
    { id: number; name: string; domainType: string; htmlFileId: number | null }
  >();
  const dateien = new Map<number, string>();
  const gruppenRollen = new Map<
    number,
    { id: number; groupTypeRoleId: number; htmlTemplateIds: number[] }[]
  >();
  const rollenVon = (gid: number) => {
    let l = gruppenRollen.get(gid);
    if (!l) {
      l = [
        { id: 3000 + gid, groupTypeRoleId: TEILNEHMER_ROLLE, htmlTemplateIds: [] },
        { id: 4000 + gid, groupTypeRoleId: LEITER_ROLLE, htmlTemplateIds: [] },
      ];
      gruppenRollen.set(gid, l);
    }
    return l;
  };
  let naechsteVorlage = 800;
  let naechsteRoutine = 700;
  interface Schritt {
    id?: number;
    specId?: number;
    actionKey: string;
    children?: Schritt[];
    [k: string]: unknown;
  }
  const routinen = new Map<
    number,
    {
      id: number;
      name: string;
      isEnabled: boolean;
      steps: Schritt[];
      /** Die Anmeldungen merken sich hier den eigenen Mailtext. */
      description?: string;
      groupId: number;
      groupTypeRoleId: number;
      groupMemberStatus: string;
    }
  >();
  // N2a: Teilnehmer; ihre Angaben (Eingesehen am, Ausgestellt am, Ergebnis) stehen seit N5a im Datenspeicher
  // (`NACHWEIS_ANGABEN_DEMO`, unten).
  // N5b: „eingetragen am“ (Beginn der Mitgliedschaft) – Ben Alt (913) und Mia Muster (914) sind schon lange dabei
  // und erscheinen als Vorschlag „Angaben löschen“ (Ben mit „zuletzt dabei“, Mia seit dem Eintragen ohne Veranstaltung).
  const NACHWEIS_SEIT: Record<number, number> = { 913: -800, 914: -395 };
  const teilnehmer = (personId: number) => ({
    personId,
    groupTypeRoleId: TEILNEHMER_ROLLE,
    groupMemberStatus: 'active',
    memberStartDate: `${isoTag(NACHWEIS_SEIT[personId] ?? -60)}T00:00:00Z`,
  });
  const nachweisMitglieder = new Map<
    number,
    {
      personId: number;
      groupTypeRoleId: number;
      groupMemberStatus: string;
      memberStartDate?: string;
    }[]
  >([
    [
      61,
      [
        { personId: 903, groupTypeRoleId: LEITER_ROLLE, groupMemberStatus: 'active' },
        // Die angemeldete Demo-Person leitet „Führungszeugnis“ (`?demo=vertrauen`, `/persons/1/groups`).
        { personId: 1, groupTypeRoleId: LEITER_ROLLE, groupMemberStatus: 'active' },
        ...[911, 912, 913, 914, 915, 916, 917].map(teilnehmer),
      ],
    ],
    [
      62,
      [
        { personId: 903, groupTypeRoleId: LEITER_ROLLE, groupMemberStatus: 'active' },
        { personId: 901, groupTypeRoleId: LEITER_ROLLE, groupMemberStatus: 'active' },
        teilnehmer(916),
      ],
    ],
  ]);
  // Folgeaufgaben wie aus dem Ablauf (N2a): offen = `doneDate` null; „angefordert am“ = Tag der Anlage.
  let naechsteAufgabe = 700;
  interface DemoAufgabe {
    id: number;
    personId: number;
    title: string;
    doneDate: string | null;
    dueDate?: string | null;
    effectiveDueDate?: string | null;
    meta: { createdDate: string };
  }
  const aufgabe = (
    personId: number,
    title: string,
    angelegt: number,
    erledigt: number | null,
  ): DemoAufgabe => ({
    id: naechsteAufgabe++,
    personId,
    title,
    doneDate: erledigt === null ? null : `${isoTag(erledigt)}T10:00:00Z`,
    meta: { createdDate: `${isoTag(angelegt)}T10:00:00Z` },
  });
  const nachweisAufgaben = new Map<number, DemoAufgabe[]>([
    [
      61,
      [
        aufgabe(911, 'Einsicht nehmen', -35, null),
        aufgabe(912, 'Einsicht nehmen', -60, -17),
        aufgabe(912, 'Erneut einsehen', -17, null),
        aufgabe(915, 'Einsicht nehmen', -1, null),
        aufgabe(916, 'Einsicht nehmen', -40, -9),
        aufgabe(916, 'Erneut einsehen', -9, null),
        // N2c: die fälligen Personen haben ihre offene „Erneut einsehen“ – daran landet der Vermerk.
        aufgabe(913, 'Erneut einsehen', -20, null),
        aufgabe(914, 'Erneut einsehen', -5, null),
        aufgabe(917, 'Erneut einsehen', -2, null),
      ],
    ],
    [62, [aufgabe(916, 'Einsicht nehmen', -30, -9), aufgabe(916, 'Erneut einsehen', -9, null)]],
  ]);
  // N2c: Notizen an Folgeaufgaben und der Protokoll-Stand der „verschickten“ Mails – nichts wird wirklich gesendet.
  const aufgabenNotizen = new Map<number, { id: number; text: string }[]>();
  const mailProtokoll: { date: string; message: string }[] = [];
  let naechsteNotiz = 5000;
  /** Den Ablauf der beiden vorhandenen Arten gibt es schon – mit den Nummern, die ChurchTools vergibt. */
  const schritteNummern = (liste: Schritt[]): Schritt[] =>
    liste.map((x) => ({
      ...x,
      id: x.id ?? naechsteRoutine++,
      ...(x.actionKey === 'create-follow-up' ? { specId: x.specId ?? naechsteRoutine++ } : {}),
      ...(x.children ? { children: schritteNummern(x.children) } : {}),
    }));
  for (const [gid, e] of [
    [61, { name: 'Führungszeugnis', jahre: 3 }],
    [62, { name: 'JuLeiCa', jahre: 5 }],
  ] as const) {
    const einst = nachweisEinstellungenLesen(gruppen.get(gid)?.note)!;
    routinen.set(naechsteRoutine, {
      id: naechsteRoutine,
      name: NACHWEIS_ABLAUF_NAME,
      isEnabled: true,
      steps: schritteNummern(
        nachweisSchritte({ name: e.name, ...einst }, 903) as unknown as Schritt[],
      ),
      groupId: gid,
      groupTypeRoleId: TEILNEHMER_ROLLE,
      groupMemberStatus: 'active',
    });
    naechsteRoutine++;
  }
  // H3: Mit `?demo=anfragen` sind die Mails eingerichtet, samt „Anfrage eingegangen“ – den Text schreibt der Abgleich beim Öffnen.
  if (fall === 'anfragen') {
    gruppen.get(46)!.settings.sendDefaultSignUpMail = false;
    for (const r of ALLE_ROUTINEN) {
      routinen.set(naechsteRoutine, {
        id: naechsteRoutine,
        name: r.name,
        isEnabled: true,
        steps: schritteNummern([
          r.art === 'absage'
            ? { actionKey: 'remove-member', isEnabled: true, actionData: {} }
            : { actionKey: 'send-member-email', isEnabled: true, actionData: { senderId: 1 } },
        ]),
        groupId: 46,
        groupTypeRoleId: 15,
        groupMemberStatus: r.status,
      });
      naechsteRoutine++;
    }
  }
  // Die angemeldete Demo-Person (`/whoami`: Nummer 1) steht nicht in der Personensuche, soll aber als Leitung einen Namen haben.
  const personName = (id: number) =>
    id === 1
      ? { firstName: 'Alwin', lastName: '' }
      : [...DEMO_PERSONEN, ...NACHWEIS_PERSONEN, ...FREIZEIT_PERSONEN].find((p) => p.id === id);

  window.fetch = (input, init) => {
    const url = new URL(
      typeof input === 'string' ? input : input instanceof URL ? input.href : input.url,
    );
    const pfad = url.pathname.replace(/^\/api/, '');
    const m = (init?.method ?? 'GET').toUpperCase();
    // Die Verbindung schickt JSON immer als Text (`ui/ct/verbindung.ts`).
    const body =
      typeof init?.body === 'string' ? (JSON.parse(init.body) as Record<string, unknown>) : {};
    const teil = einteilung?.antworten(pfad, m, body, url);
    if (teil) return antwort(teil.daten, teil.status);
    if (fall === 'fehler' && pfad.endsWith('/children')) return antwort({}, 502);
    if (pfad === '/csrftoken') return antwort({ data: 'demo' });
    if (pfad === '/whoami') return antwort({ data: { id: 1, firstName: 'Alwin' } });
    // F4/E77: die eingebauten Personenfelder für Adresse und Anrede – Nummern wie auf der Test-Instanz (gemessen
    // 17.11.2026 und M18).
    if (pfad === '/fields')
      return antwort({
        data: [
          { id: 4, key: 'street' },
          { id: 6, key: 'zip' },
          { id: 7, key: 'city' },
          { id: 9, key: 'sexId' },
        ],
      });
    if (pfad === '/info') return antwort({ siteName: 'Evangeliumschristen- Gemeinde e.V.' });
    if (pfad === '/persons/1/groups') {
      const team = (title: string, id: number, rolle: number) => ({
        group: { title, domainIdentifier: String(id) },
        groupTypeRoleId: rolle,
        groupMemberStatus: 'active',
      });
      return antwort({
        data:
          fall === 'leer'
            ? []
            : [
                team('Technik', 7, 15),
                team('Lobpreisteam', 9, 16),
                // Die Vertrauensperson leitet eine Nachweis-Gruppe (N1b).
                ...(fall === 'vertrauen'
                  ? [team('Nachweis: Führungszeugnis', 61, LEITER_ROLLE)]
                  : []),
              ],
      });
    }
    if (pfad === '/group/roles') {
      return antwort({
        data: [
          // R1: Rollen der Gruppenart 5 (Veranstaltungen) – ohne `groupTypeId` fand „Von Hand“ keine Teilnehmer-Rolle.
          { id: 16, name: 'Leiter', groupTypeId: 5, isLeader: true },
          { id: 15, name: 'Mitarbeiter', groupTypeId: 5, isLeader: false, isDefault: true },
          // Gruppenart „Nachweis“ (N1b): Teilnehmer und Leiter, wie ChurchTools sie beim Anlegen der Art erzeugt.
          {
            id: TEILNEHMER_ROLLE,
            name: 'Teilnehmer',
            groupTypeId: NACHWEIS_TYP,
            isLeader: false,
            isDefault: true,
          },
          { id: LEITER_ROLLE, name: 'Leiter', groupTypeId: NACHWEIS_TYP, isLeader: true },
        ],
      });
    }
    // L3: Stammdaten für „Für wen?“ (gemessen 14.12.2026: zwei Listen). `?demo=vertrauen`: nicht lesbar.
    if (pfad === '/group/targetgroups' || pfad === '/group/agegroups') {
      if (fall === 'vertrauen') return antwort({ message: 'Forbidden' }, 403);
      return antwort({
        data:
          pfad === '/group/targetgroups'
            ? [
                { id: 1, name: 'everyone', nameTranslated: 'Jeder' },
                { id: 2, name: 'men', nameTranslated: 'Männer' },
                { id: 3, name: 'women', nameTranslated: 'Frauen' },
                { id: 4, name: 'kids', nameTranslated: 'Kinder' },
              ]
            : [
                // Ab Werk bringt ChurchTools für Kinder nur „11-13“ mit (gemessen 29.12.2026).
                neu
                  ? { id: 1, name: '11-13', start: 11, end: 13 }
                  : { id: 1, name: '0-12', start: 0, end: 12 },
                { id: 5, name: '13-17', start: 13, end: 17 },
                { id: 6, name: '18+', start: 18, end: null },
              ],
      });
    }
    if (pfad === '/group/grouptypes') {
      if (m === 'POST') {
        const id = body.name === 'Nachweis' ? NACHWEIS_TYP : 5;
        if (id === 5) gruppentypDa = true;
        else nachweisTypDa = true;
        return antwort({ data: { id } }, 201);
      }
      return antwort({
        data: [
          { id: 2, name: 'Dienst', permissionDepth: 1 },
          ...(gruppentypDa ? [{ id: 5, name: 'Anmeldung' }] : []),
          ...(nachweisTypDa ? [{ id: NACHWEIS_TYP, name: 'Nachweis', sortKey: 100 }] : []),
        ],
      });
    }
    if (pfad === '/groups/hierarchies') {
      return antwort({
        data: [9, 7].map((p) => ({ groupId: p, children: kinderVon(p).map(([id]) => id) })),
      });
    }
    if (pfad === '/permissions/global') {
      // `?demo=admin`: Gruppen-Admin (darf verschieben und endgültig löschen).
      // N3c: Die Demo-Person leitet „Führungszeugnis“ – mit „Gruppen eines Gruppentyps sehen“ für „Anmeldung“ (5).
      const churchdb =
        fall === 'admin' || neu || fall === 'adresse'
          ? { 'administer groups': true }
          : { 'view groups of grouptype': [5] };
      // „Berechtigungen verwalten“ (Nachweise einrichten) – nur nicht für `?demo=vertrauen`.
      const churchcore =
        fall === 'vertrauen' || fall === 'fehlt' || fall === 'mitarbeiter'
          ? { 'view birthdays': true }
          : { 'administer persons': true, 'administer church html templates': true };
      return antwort({
        data: {
          churchcore,
          churchdb: fall === 'fehlt' ? {} : churchdb,
          churchcal: { 'edit category': [1] },
          anmeldungen: {
            view: true,
            'create custom category': !['rechtfehlt', 'fehlt', 'vertrauen'].includes(fall),
          },
        },
      });
    }
    // ── Nachweise (N1b) ──
    // Rechte-Definitionen: das Modulrecht „Anmeldungen sehen“ und die Rechte des Datenspeichers (Nummern je Instanz anders –
    // hier die der Test-Instanz).
    if (pfad === '/permissions/definitions' && url.searchParams.get('scope') === 'internal')
      return antwort({ data: { modules: [DEMO_GRUPPENRECHTE] } });
    if (pfad === '/permissions/definitions')
      return antwort({
        data: {
          modules: [
            {
              key: 'anmeldungen',
              name: 'Anmeldungen',
              permissions: [
                { authId: 2020, key: 'view', name: 'Anmeldungen sehen', valueType: 'boolean' },
                { authId: 2021, key: 'view custom category' },
                { authId: 2025, key: 'view custom data' },
                { authId: 2026, key: 'create custom data' },
                { authId: 2027, key: 'edit custom data' },
                { authId: 2028, key: 'delete custom data' },
              ],
            },
            // Die zweite Erweiterung (ER-6c); die Nummer ist die der Test-Instanz.
            ...(fall === 'ohneanmelden'
              ? []
              : [
                  {
                    key: 'anmelden',
                    name: 'Anmelden',
                    permissions: [{ authId: 2100, key: 'view', name: '"Anmelden" sehen' }],
                  },
                ]),
            DEMO_KALENDERRECHTE,
            // N3c: das Kernrecht „Gruppen eines Gruppentyps sehen“ (Test-Instanz 1108).
            {
              key: 'churchgroup',
              name: 'Gruppen',
              permissions: [
                { authId: 1108, key: 'view groups of grouptype', valueType: 'multiple' },
              ],
            },
          ],
        },
      });
    // Wer „Anmeldungen sehen“ hat (N3a): die Leiter-Rolle der Nachweise, dazu wer es in der Demo bekommt (ER-6a).
    if (pfad === '/permissions/global/auths/2020/assignment-summary') {
      if (fall === 'unlesbar') return antwort({ message: 'Bad Gateway' }, 502);
      const sieht = (l: { authId: number }[]) => l.some((x) => x.authId === 2020);
      const an = (art: string) =>
        [...weitereRechte]
          .filter(([k, l]) => k.startsWith(`${art}:`) && sieht(l))
          .map(([k]) => Number(k.split(':')[1]));
      return antwort({
        data: {
          authId: 2020,
          dataId: null,
          effectivePersonCount: 1,
          assignments: {
            statuses: an('status').map((statusId) => ({ statusId, personCount: 1 })),
            groupTypes: nachweisTypDa
              ? [{ groupTypeId: NACHWEIS_TYP, groupTypeRoleIds: [LEITER_ROLLE], personCount: 1 }]
              : [],
            groups: [...gruppenRollenRechte]
              .filter(([, l]) => sieht(l))
              .map(([id]) => ({
                groupId: Math.floor(id / 10),
                groupRoleIds: [id],
                personCount: 1,
              })),
            persons: an('person').map((personId) => ({ personId })),
          },
        },
      });
    }
    if (pfad === '/permissions/global/auths/2100/assignment-summary')
      return antwort({
        data: {
          assignments: {
            statuses: [...weitereRechte]
              .filter(([k, l]) => k.startsWith('status:') && l.some((x) => x.authId === 2100))
              .map(([k]) => ({ statusId: Number(k.split(':')[1]), personCount: 1 })),
            groupTypes: [],
            groups: [],
            persons: [{ personId: 1 }],
          },
        },
      });
    const ziel = /^\/permissions\/(status|person)\/(\d+)$/.exec(pfad);
    if (ziel) {
      const k = `${ziel[1]}:${ziel[2]}`;
      const liste = weitereRechte.get(k) ?? [];
      if (m === 'PUT') {
        if (fall === 'stoerung' && !gestoert) {
          gestoert = true;
          return antwort({ message: 'Service Unavailable' }, 503);
        }
        weitereRechte.set(k, [...liste, ...rechtZeilen(body)]);
        return antwort({ data: {} });
      }
      return antwort({ data: liste.map((x) => ({ isInherited: false, ...x })) });
    }
    let r = /^\/permissions\/group_type_role\/(\d+)$/.exec(pfad);
    if (r && [LEITER_ROLLE, TEILNEHMER_ROLLE].includes(Number(r[1]))) {
      const liste = nachweisRechte.get(Number(r[1])) ?? [];
      if (m === 'PUT') {
        nachweisRechte.set(Number(r[1]), [...liste, ...rechtZeilen(body)]);
        return antwort({ data: {} });
      }
      return antwort({ data: liste.map((x) => ({ isInherited: false, ...x })) });
    }
    // Die übrigen Gruppentyp-Rollen (ER-6c: das Recht der Leitung, Angemeldete einzuladen).
    if (r) {
      const k = `typ:${r[1]}`;
      if (m === 'PUT') {
        weitereRechte.set(k, [...(weitereRechte.get(k) ?? []), ...rechtZeilen(body)]);
        return antwort({ data: {} });
      }
      return antwort({
        data: (weitereRechte.get(k) ?? []).map((x) => ({ isInherited: false, ...x })),
      });
    }
    // Rechte an Gruppenrollen (N5a: Daten-Rechte der Leitung an der Kategorie der Angaben) – merkt sich die Demo.
    r = /^\/permissions\/group_role\/(\d+)$/.exec(pfad);
    if (r) {
      const liste = gruppenRollenRechte.get(Number(r[1])) ?? [];
      if (m === 'PUT') {
        gruppenRollenRechte.set(Number(r[1]), [...liste, ...rechtZeilen(body)]);
        return antwort({ data: {} });
      }
      return antwort({ data: liste.map((x) => ({ isInherited: false, ...x })) });
    }
    const mail = demoMails(pfad, url, body, fall !== 'vertrauen');
    if (mail) return antwort(mail.daten, mail.status);
    // ── Bescheinigungen (N1c) ──
    if (pfad === '/htmltemplates') {
      if (m === 'POST') {
        if (body.isGlobal !== true) return antwort({ message: 'global html template' }, 403);
        const id = naechsteVorlage++;
        vorlagen.set(id, {
          id,
          name: String(body.name),
          domainType: String(body.domainType),
          htmlFileId: null,
        });
        return antwort({ data: { id } }, 201);
      }
      return antwort({ data: [...vorlagen.values()] });
    }
    r = /^\/htmltemplates\/(\d+)(\/html)?$/.exec(pfad);
    if (r) {
      const v = vorlagen.get(Number(r[1]));
      if (!v) return antwort({}, 404);
      if (r[2]) {
        const html = v.htmlFileId === null ? undefined : dateien.get(v.htmlFileId);
        return html === undefined ? antwort({}, 404) : antwort({ data: html });
      }
      if (m === 'PATCH') {
        if (typeof body.htmlFileId === 'number') v.htmlFileId = body.htmlFileId;
        return antwort({ data: {} });
      }
      return antwort({ data: v });
    }
    r = /^\/files\/html_template\/(\d+)$/.exec(pfad);
    if (r && m === 'POST') {
      const datei = (init?.body as FormData | undefined)?.get('files[]');
      if (!(datei instanceof Blob)) return antwort({}, 400);
      return datei.text().then((html) => {
        const id = naechsteVorlage++;
        dateien.set(id, html);
        return antwort({ data: [{ id }] });
      });
    }
    r = /^\/groups\/(\d+)\/roles(?:\/(\d+))?$/.exec(pfad);
    if (r && gruppen.get(Number(r[1]))?.typ === NACHWEIS_TYP) {
      const rollen = rollenVon(Number(r[1]));
      if (r[2] && m === 'PATCH') {
        const x = rollen.find((y) => y.id === Number(r![2]));
        if (!x) return antwort({}, 404);
        if (Array.isArray(body.htmlTemplateIds))
          x.htmlTemplateIds = (body.htmlTemplateIds as unknown[]).map(Number);
        return antwort({ data: {} });
      }
      return antwort({ data: rollen });
    }
    if (r && m === 'GET' && TEAMS[Number(r[1])])
      return antwort({
        data: [
          {
            id: Number(r[1]) * 10 + 1,
            groupTypeRoleId: 16,
            name: 'Leiter',
            isLeader: true,
            isActive: true,
          },
          {
            id: Number(r[1]) * 10 + 2,
            groupTypeRoleId: 15,
            name: 'Mitarbeiter',
            isLeader: false,
            isActive: true,
          },
        ],
      });
    r = /^\/groups\/(\d+)\/members\/routines$/.exec(pfad);
    if (r && fall === 'mitarbeiter') return antwort({}, 403);
    if (r)
      return antwort({
        data: [...routinen.values()]
          .filter((x) => x.groupId === Number(r![1]))
          .map((x) => ({
            id: x.id,
            groupTypeRoleId: x.groupTypeRoleId,
            groupMemberStatus: x.groupMemberStatus,
            routine: x,
          })),
      });
    if (pfad === '/routines' && m === 'POST') {
      const ctx = body.domainContext as {
        groupId: number;
        groupTypeRoleId: number;
        groupMemberStatus: string;
      };
      const id = naechsteRoutine++;
      routinen.set(id, {
        id,
        name: String(body.name),
        isEnabled: body.isEnabled === true,
        steps: [],
        groupId: ctx.groupId,
        groupTypeRoleId: ctx.groupTypeRoleId,
        groupMemberStatus: ctx.groupMemberStatus,
      });
      return antwort({ data: { id } }, 201);
    }
    r = /^\/routines\/(\d+)$/.exec(pfad);
    if (r) {
      const x = routinen.get(Number(r[1]));
      if (!x) return antwort({}, 404);
      if (m === 'PATCH') {
        if (typeof body.isEnabled === 'boolean') x.isEnabled = body.isEnabled;
        if (Array.isArray(body.steps)) x.steps = schritteNummern(body.steps as Schritt[]);
        if (typeof body.description === 'string') x.description = body.description;
        return antwort({ data: {} });
      }
      return antwort({ data: x });
    }
    r = /^\/groups\/(\d+)\/members\/(\d+)$/.exec(pfad);
    if (r && gruppen.get(Number(r[1]))?.typ === NACHWEIS_TYP) {
      const liste = nachweisMitglieder.get(Number(r[1])) ?? [];
      const da = liste.find((x) => x.personId === Number(r![2]));
      if (m === 'PUT') {
        // Wie ChurchTools (M11): 403 mit `messageKey`, Text „Die Person ist bereits in der Gruppe“.
        if (da)
          return antwort(
            {
              message: 'Die Person ist bereits in der Gruppe',
              messageKey: 'member.add.already-in-group',
            },
            403,
          );
        liste.push({
          personId: Number(r[2]),
          groupTypeRoleId: Number(body.groupTypeRoleId),
          groupMemberStatus:
            typeof body.groupMemberStatus === 'string' ? body.groupMemberStatus : 'active',
        });
        nachweisMitglieder.set(Number(r[1]), liste);
        // Der Ablauf der Art (N4, gemessen M13): aktiv eingetragen → „Einsicht nehmen“ steht schon beim Antworten.
        if (liste.at(-1)!.groupMemberStatus === 'active') {
          const a = nachweisAufgaben.get(Number(r[1])) ?? [];
          a.push(aufgabe(Number(r[2]), 'Einsicht nehmen', 0, null));
          nachweisAufgaben.set(Number(r[1]), a);
        }
        return antwort({ data: {} });
      }
      if (!da) return antwort({}, 404);
      if (m === 'GET')
        return antwort({
          data: {
            personId: da.personId,
            groupTypeRoleId: da.groupTypeRoleId,
            groupMemberStatus: da.groupMemberStatus,
            fields: [],
          },
        });
      if (m === 'PATCH') {
        if (typeof body.groupTypeRoleId === 'number') da.groupTypeRoleId = body.groupTypeRoleId;
        if (typeof body.groupMemberStatus === 'string')
          da.groupMemberStatus = body.groupMemberStatus;
        return antwort({ data: {} });
      }
      if (m === 'DELETE') {
        nachweisMitglieder.set(
          Number(r[1]),
          liste.filter((x) => x !== da),
        );
        return antwort({}, 204);
      }
    }
    // R1: „Von Hand“ in der Lobpreisfreizeit – Eintragen, Nachlesen und Zurücknehmen wie bei ChurchTools (`PUT` mit
    // `only_add`, `GET`, `DELETE` je Person). Die Liste (`/groups/46/members`) ist dieselbe wie die Anmeldeliste.
    // Ebenso in `?demo=begrenzung` (64, 67); dort auch nachrücken (`PATCH`).
    r = /^\/groups\/(46|64|67)\/members\/(\d+)$/.exec(pfad);
    if (r && MITGLIEDER[Number(r[1])]) {
      const personId = Number(r[2]);
      const liste = (MITGLIEDER[Number(r[1])] as typeof freizeitMitglieder).data;
      const da = liste.find((x) => x.personId === personId);
      if (m === 'PUT') {
        // Wie ChurchTools (M11): 403 mit `messageKey`, nichts wird überschrieben.
        if (da)
          return antwort(
            {
              message: 'Die Person ist bereits in der Gruppe',
              messageKey: 'member.add.already-in-group',
            },
            403,
          );
        const p = personName(personId);
        if (!p) return antwort({}, 404);
        const felder = (body.fields ?? {}) as Record<string, unknown>;
        liste.push({
          personId,
          person: { domainAttributes: { firstName: p.firstName, lastName: p.lastName } },
          groupTypeRoleId: Number(body.groupTypeRoleId),
          groupMemberStatus:
            typeof body.groupMemberStatus === 'string' ? body.groupMemberStatus : 'active',
          waitinglistPosition:
            typeof body.waitinglistPosition === 'number' ? body.waitinglistPosition : null,
          memberStartDate: new Date().toISOString().slice(0, 10),
          fields: Object.entries(felder).map(([f, value]) => ({ id: Number(f), value })),
        });
        return antwort({ data: {} });
      }
      if (!da) return antwort({}, 404);
      if (m === 'GET') return antwort({ data: da });
      if (m === 'PATCH') {
        if (typeof body.groupMemberStatus === 'string') {
          da.groupMemberStatus = body.groupMemberStatus;
          if (body.groupMemberStatus === 'active') da.waitinglistPosition = null;
        }
        // Felder: Betrag, bezahlt, die Übergabe an eine andere Person (H3) – wie ChurchTools als Text, Haken als 1/0.
        for (const [f, value] of Object.entries((body.fields ?? {}) as Record<string, unknown>)) {
          const w = (typeof value === 'boolean' ? (value ? '1' : '0') : value) as string;
          const feld = da.fields.find((y) => y.id === Number(f));
          if (feld) feld.value = w;
          else da.fields.push({ id: Number(f), value: w });
        }
        return antwort({ data: {} });
      }
      if (m === 'DELETE') {
        liste.splice(liste.indexOf(da), 1);
        return antwort({}, 204);
      }
    }
    r = /^\/groups\/(\d+)\/members$/.exec(pfad);
    if (r && gruppen.get(Number(r[1]))?.typ === NACHWEIS_TYP)
      return antwort({
        data: (nachweisMitglieder.get(Number(r[1])) ?? []).map((x) => ({
          ...x,
          person: {
            domainAttributes: {
              firstName: personName(x.personId)?.firstName,
              lastName: personName(x.personId)?.lastName,
            },
          },
          fields: [],
        })),
        meta: { pagination: { lastPage: 1 } },
      });
    r = /^\/groups\/(\d+)\/followups$/.exec(pfad);
    if (r && gruppen.get(Number(r[1]))?.typ === NACHWEIS_TYP)
      return antwort({
        data: (nachweisAufgaben.get(Number(r[1])) ?? []).map((a) => ({
          groupId: Number(r![1]),
          ...a,
          effectiveDueDate: a.effectiveDueDate ?? a.dueDate ?? null,
        })),
        meta: { pagination: { lastPage: 1 } },
      });
    // N2c: Notiz an einer Folgeaufgabe (204 ohne Inhalt, wie ChurchTools) und Nachlesen.
    r = /^\/followups\/(\d+)\/notes$/.exec(pfad);
    if (r && m === 'POST') {
      const liste = aufgabenNotizen.get(Number(r[1])) ?? [];
      liste.push({ id: naechsteNotiz++, text: String(body.comment) });
      aufgabenNotizen.set(Number(r[1]), liste);
      return antwort(null, 204);
    }
    r = /^\/notes\/follow_up\/(\d+)$/.exec(pfad);
    if (r && m === 'GET')
      return antwort({
        data: (aufgabenNotizen.get(Number(r[1])) ?? []).map((x) => ({
          id: x.id,
          domainType: 'follow_up',
          domainId: Number(r![1]),
          text: x.text,
          meta: { createdDate: new Date().toISOString() },
        })),
      });
    if (url.searchParams.get('q') === 'churchauth/ajax')
      return antwort(ebenen(init?.body as URLSearchParams));
    // N2c: Rundmail über die alte Schnittstelle – hier geht NICHTS raus; das Protokoll merkt sich nur die Adressen.
    if (
      m === 'POST' &&
      url.pathname.endsWith('index.php') &&
      url.searchParams.get('q') === 'churchhome/ajax'
    ) {
      const ids = (typeof body.ids === 'string' ? body.ids : '').split(',').map(Number);
      for (const p of [...DEMO_PERSONEN, ...NACHWEIS_PERSONEN, ...FREIZEIT_PERSONEN])
        if (ids.includes(p.id) && p.email)
          mailProtokoll.push({
            date: new Date().toISOString(),
            message: `Speichere Mail an ${p.email} von Demo - ${String(body.betreff)}`,
          });
      return antwort({ status: 'success', data: {} });
    }
    // Wie bei einer Vertrauensperson ohne Admin: das Protokoll von ChurchTools ist nicht lesbar (→ „Bestätigung nicht lesbar“).
    if (pfad === '/logs')
      return fall === 'vertrauen' ? antwort({}, 403) : antwort({ data: mailProtokoll });
    // N2b: Folgeaufgabe erledigen (der Ablauf legt nach „Einsicht nehmen“ gleich „Erneut einsehen“ an) und verschieben.
    r = /^\/followups\/(\d+)\/(complete|postpone)$/.exec(pfad);
    if (r && m === 'POST') {
      for (const [gid, liste] of nachweisAufgaben) {
        const a = liste.find((x) => x.id === Number(r![1]));
        if (!a) continue;
        if (r[2] === 'postpone') {
          // Wie ChurchTools: nur auf ein Datum nach heute.
          if (String(body.dueDate) <= isoTag(0))
            return antwort({ message: 'Ungültiges Datum' }, 400);
          a.effectiveDueDate = String(body.dueDate);
        } else {
          a.doneDate = new Date().toISOString();
          if (a.title === 'Einsicht nehmen') {
            const jahre = nachweisEinstellungenLesen(gruppen.get(gid)?.note)?.gueltigJahre ?? 3;
            const neu = aufgabe(a.personId, 'Erneut einsehen', 0, null);
            neu.dueDate = isoTag(0, jahre);
            liste.push(neu);
          }
        }
        return antwort({ data: {} });
      }
      return antwort({}, 404);
    }
    r = /^\/permissions\/internal\/groups\/(\d+)$/.exec(pfad);
    if (r) {
      const id = Number(r[1]);
      // Wie bei Alwin: Leitung im Lobpreisteam (darf anlegen und einrichten), Mitglied in Technik.
      const leitung = id === 9 || gruppen.get(id)?.parent === 9;
      // Die sieben Rechte eines Mitarbeiters in den Veranstaltungen (gemessen A2, H3) – mehr nicht.
      if (fall === 'mitarbeiter')
        return antwort({
          data: {
            churchdb: leitung && id !== 9 ? MITARBEITER_RECHTE : {},
          },
        });
      return antwort({
        data: {
          churchdb: {
            '+create group': id === 9 ? [5] : 0,
            '+edit group infos': leitung,
            '+see persons': leitung ? 3 : 0,
            '+edit group basic settings': leitung,
            '+admin routines': fall === 'mails' || fall === 'anfragen',
            // L5 (E117): Die Leitung darf einladen – `?demo=vertrauen` ohne das Recht (kein Menüpunkt).
            '+invite person': leitung && fall !== 'vertrauen',
          },
        },
      });
    }
    r = /^\/groups\/(\d+)\/children$/.exec(pfad);
    if (r) {
      return antwort({
        data: kinderVon(Number(r[1])).map(([id, x]) => ({
          title: x.name,
          domainIdentifier: String(id),
          domainAttributes: { note: x.note, groupStatusId: x.status, groupTypeId: 5 },
        })),
      });
    }
    if (pfad === '/groups' && m === 'GET' && url.searchParams.has('group_status_ids[]')) {
      const status = url.searchParams.getAll('group_status_ids[]').map(Number);
      // Mit `group_type_ids[]` nur diese Gruppenart (N1b: die Nachweis-Arten); ohne alle, wie bisher.
      const art = url.searchParams.has('group_type_ids[]')
        ? Number(url.searchParams.get('group_type_ids[]'))
        : null;
      return antwort({
        data: [
          ...[...gruppen]
            .filter(([, x]) => status.includes(x.status) && (art === null || (x.typ ?? 5) === art))
            // Ohne den Gruppentyp gibt es auch noch keine Veranstaltungen.
            .filter(([, x]) => gruppentypDa || (x.typ ?? 5) !== 5)
            .filter(([, x]) => nachweisTypDa || x.typ !== NACHWEIS_TYP)
            .map(([id, x]) => gruppeRoh(id, x)),
          // ER-6a: die Teams selbst – der Assistent bietet sie unter „Nach Gruppe“ an.
          ...(status.includes(1) && art === null
            ? Object.entries(TEAMS).map(([id, name]) => ({
                id: Number(id),
                name,
                information: { groupTypeId: 2 },
              }))
            : []),
        ],
        meta: { pagination: { lastPage: 1 } },
      });
    }
    r = /^\/groups\/(\d+)\/parents(?:\/(\d+))?$/.exec(pfad);
    if (r) {
      const x = gruppen.get(Number(r[1]));
      if (!x) return antwort({}, 404);
      if (fall !== 'admin' && m !== 'GET') return antwort({ message: 'Forbidden' }, 403);
      const p = Number(r[2]);
      if (m === 'PUT') x.neuParent = p;
      if (m === 'DELETE' && x.parent === p && x.neuParent) {
        x.parent = x.neuParent;
        x.neuParent = undefined;
      }
      return antwort(
        m === 'GET'
          ? { data: [{ title: TEAMS[x.parent] ?? 'Team', domainIdentifier: String(x.parent) }] }
          : {},
        m === 'PUT' ? 201 : m === 'DELETE' ? 204 : 200,
      );
    }
    // Personensuche (Anmeldung von Hand, Person eintragen N4): findet die Demo-Personen am Vor- oder Nachnamen.
    if (pfad === '/search') {
      const q = (url.searchParams.get('query') ?? '').toLowerCase();
      return antwort({
        data: [...DEMO_PERSONEN, ...NACHWEIS_PERSONEN]
          .filter((p) =>
            q.split(/\s+/).every((w) => `${p.firstName} ${p.lastName}`.toLowerCase().includes(w)),
          )
          .map((p) => ({ domainType: 'person', domainIdentifier: String(p.id) })),
      });
    }
    // R1: Neue Person anlegen (Von Hand, „Nicht dabei“) – gleicher Name → 400 mit `args.duplicatePersonId`, `force=true`
    // legt trotzdem an (gemessen 19.10.2026, siehe `vonHand.ts`). Die Person bleibt bis zum Neuladen in Suche und Listen.
    if (pfad === '/persons' && m === 'POST') {
      const vor = (typeof body.firstName === 'string' ? body.firstName : '').trim();
      const nach = (typeof body.lastName === 'string' ? body.lastName : '').trim();
      const doppelt = [...DEMO_PERSONEN, ...NACHWEIS_PERSONEN, ...FREIZEIT_PERSONEN].find(
        (p) =>
          p.firstName.toLowerCase() === vor.toLowerCase() &&
          p.lastName.toLowerCase() === nach.toLowerCase(),
      );
      if (doppelt && url.searchParams.get('force') !== 'true')
        return antwort(
          {
            message: 'Es gibt schon eine Person mit diesem Namen.',
            args: { duplicatePersonId: doppelt.id },
          },
          400,
        );
      const id = Math.max(...DEMO_PERSONEN.map((p) => p.id), 950) + 1;
      DEMO_PERSONEN.push({
        id,
        firstName: vor,
        lastName: nach,
        email: typeof body.email === 'string' ? body.email : null,
        birthday: typeof body.birthday === 'string' ? body.birthday : '',
        street: '',
        zip: '',
        city: '',
        sexId: 0,
      });
      return antwort({ data: { id } }, 201);
    }
    // E77: Profil ändern (Von Hand trägt Anrede und Adresse nach) – bis zum Neuladen.
    r = /^\/persons\/(\d+)$/.exec(pfad);
    if (r && m === 'PATCH') {
      const p = [...DEMO_PERSONEN, ...NACHWEIS_PERSONEN, ...FREIZEIT_PERSONEN].find(
        (x) => x.id === Number(r![1]),
      );
      if (!p) return antwort({}, 404);
      Object.assign(p, body);
      return antwort({ data: p });
    }
    // L5: Einladen – wie ChurchTools: schickt die Mail und setzt den Status auf `pending` (bis zum Neuladen).
    r = /^\/persons\/(\d+)\/invite$/.exec(pfad);
    if (r && m === 'POST') {
      const p = [...DEMO_PERSONEN, ...NACHWEIS_PERSONEN, ...FREIZEIT_PERSONEN].find(
        (x) => x.id === Number(r![1]),
      );
      if (!p) return antwort({}, 404);
      if (fall === 'vertrauen')
        return antwort({ message: 'Forbidden', messageKey: 'error.forbidden' }, 403);
      EINLADUNG_STATUS.set(p.id, 'pending');
      return antwort({ data: {} });
    }
    if (pfad === '/persons' && m === 'GET' && url.searchParams.has('ids[]')) {
      const ids = url.searchParams.getAll('ids[]').map(Number);
      return antwort({
        data: [...DEMO_PERSONEN, ...NACHWEIS_PERSONEN, ...FREIZEIT_PERSONEN]
          .filter((p) => ids.includes(p.id))
          .map((p) => ({ ...p, invitationStatus: EINLADUNG_STATUS.get(p.id) ?? 'not_invited' })),
      });
    }
    if (pfad === '/groups' && m === 'GET') {
      const ids = url.searchParams.getAll('ids[]').map(Number);
      return antwort({
        data: ids.filter((id) => gruppen.has(id)).map((id) => gruppeRoh(id, gruppen.get(id)!)),
        meta: { pagination: { lastPage: 1 } },
      });
    }
    if (pfad === '/groups' && m === 'POST') {
      const id = naechste++;
      gruppen.set(id, {
        name: String(body.name),
        parent: Number(body.parentGroupId),
        status: Number(body.groupStatusId ?? 2),
        note: '',
        settings: typeof body.visibility === 'string' ? { visibility: body.visibility } : {},
        felder: [],
        ...(Number(body.groupTypeId) === NACHWEIS_TYP ? { typ: NACHWEIS_TYP } : {}),
      });
      return antwort({ data: { id } }, 201);
    }
    r = /^\/groups\/(\d+)\/duplicate$/.exec(pfad);
    if (r) {
      const q = gruppen.get(Number(r[1]))!;
      const id = naechste++;
      gruppen.set(id, {
        ...q,
        name: String(body.newName),
        status: 2,
        settings: { ...q.settings },
        felder: q.felder.map((f) => ({ ...f, id: f.id + 1000 })),
      });
      return antwort({ data: { id } }, 201);
    }
    // Antwortmöglichkeiten bekommen IDs wie in ChurchTools (A5).
    const mitIds = (o: unknown) =>
      Array.isArray(o)
        ? (o as { id?: string; name: string }[]).map((x) => ({
            id: x.id ?? String(naechste++),
            name: x.name,
          }))
        : o;
    r = /^\/groups\/(\d+)\/memberfields\/group\/(\d+)$/.exec(pfad);
    if (r) {
      const x = gruppen.get(Number(r[1]))!;
      const feld = x.felder.find((f) => f.id === Number(r![2]));
      if (!feld) return antwort({}, 404);
      if (m === 'DELETE') {
        x.felder = x.felder.filter((f) => f !== feld);
        return antwort({}, 204);
      }
      Object.assign(feld, body, 'options' in body ? { options: mitIds(body.options) } : {});
      return antwort({ data: feld });
    }
    r = /^\/groups\/(\d+)\/memberfields\/person\/(\d+)$/.exec(pfad);
    if (r) {
      const x = gruppen.get(Number(r[1]))!;
      const key = { 4: 'street', 6: 'zip', 7: 'city', 9: 'sexId' }[Number(r[2])];
      if (!key) return antwort({}, 404);
      const ohne = (x.personenfelder ?? []).filter((k) => k !== key);
      x.personenfelder = m === 'DELETE' ? ohne : [...ohne, key];
      return antwort(m === 'DELETE' ? {} : { data: {} }, m === 'DELETE' ? 204 : 200);
    }
    r = /^\/files\/groupimage\/(\d+)$/.exec(pfad);
    if (r) {
      const x = gruppen.get(Number(r[1]))!;
      if (m === 'DELETE') {
        x.bild = undefined;
        return antwort({}, 204);
      }
      const datei = (init?.body as FormData | undefined)?.get('files[]');
      x.bild = datei instanceof Blob ? URL.createObjectURL(datei) : undefined;
      return antwort({ data: [{ imageUrl: x.bild }] });
    }
    r = /^\/groups\/(\d+)\/memberfields(\/group)?$/.exec(pfad);
    if (r) {
      const x = gruppen.get(Number(r[1]))!;
      if (m === 'POST') {
        const id = naechste++;
        x.felder.push({
          ...body,
          id,
          name: String(body.name),
          note: null,
          options: mitIds(body.options),
        });
        return antwort({ data: { id } }, 201);
      }
      return antwort({
        data: [
          ...x.felder.map((f) => ({ type: 'group', field: f })),
          ...(x.personenfelder ?? []).map((key) => ({
            type: 'person',
            field: { dbField: { key } },
          })),
        ],
      });
    }
    // Verlauf (Anmeldetag, Absagen, A7): in der Demo leer – ohne ihn brach der Bereich „Anmeldungen“ mit 404 ab.
    if (/^\/groups\/\d+\/members\/history$/.test(pfad))
      return fall === 'mitarbeiter' ? antwort({}, 403) : antwort({ data: [] });
    // L4: Mitglied eintragen (die Leitung der Einladungsgruppe) – bis zum Neuladen.
    r = /^\/groups\/(\d+)\/members\/(\d+)$/.exec(pfad);
    if (r && (m === 'PUT' || m === 'PATCH') && gruppen.has(Number(r[1]))) {
      const liste = ((MITGLIEDER[Number(r[1])] as { data?: unknown[] } | undefined)?.data ??
        []) as { personId: number }[];
      const rest = liste.filter((x) => x.personId !== Number(r![2]));
      MITGLIEDER[Number(r[1])] = {
        data: [
          ...rest,
          {
            personId: Number(r[2]),
            groupTypeRoleId: Number(body.groupTypeRoleId),
            groupMemberStatus: String(body.groupMemberStatus),
          },
        ],
        meta: { pagination: { lastPage: 1 } },
      };
      return antwort({ data: {} });
    }
    // L4: So sehen Gäste die Gruppe (`anmeldeBedingungen`) – aktiv, öffentlich, mit Leitung.
    r = /^\/publicgroups\/(\d+)$/.exec(pfad);
    if (r && gruppen.has(Number(r[1]))) {
      const x = gruppen.get(Number(r[1]))!;
      const liste = ((MITGLIEDER[Number(r[1])] as { data?: unknown[] } | undefined)?.data ??
        []) as { groupTypeRoleId?: number }[];
      return antwort({
        data: {
          signUpConditions: {
            groupIsActive: x.status === 1,
            groupIsPublic: x.settings.visibility === 'public',
            groupHasLeader: liste.length > 0,
          },
        },
      });
    }
    r = /^\/groups\/(\d+)\/members$/.exec(pfad);
    if (r) {
      return antwort(
        MITGLIEDER[Number(r[1])] ?? { data: [], meta: { pagination: { lastPage: 0 } } },
      );
    }
    r = /^\/groups\/(\d+)$/.exec(pfad);
    if (r) {
      const id = Number(r[1]);
      const x = gruppen.get(id);
      if (!x) return antwort({}, 404);
      if (m === 'DELETE') {
        if (fall !== 'admin') return antwort({ message: 'Forbidden' }, 403);
        gruppen.delete(id);
        return antwort({}, 204);
      }
      if (m === 'PATCH' && fall === 'mitarbeiter') return antwort({ message: 'Forbidden' }, 403);
      if (m === 'PATCH') {
        for (const [k, v] of Object.entries(body)) {
          if (k === 'note') x.note = String(v);
          else if (k === 'name') x.name = String(v);
          else if (k === 'groupStatusId') x.status = Number(v);
          // Wie ChurchTools: flach geschrieben, gelesen unter `settings.newMember` (L4).
          else if (k.startsWith('newPerson')) {
            const nm = (x.settings.newMember ?? {}) as Record<string, unknown>;
            nm[k.replace('newPerson', '').replace(/^./, (c) => c.toLowerCase())] = v;
            x.settings.newMember = nm;
          }
          // L3: Zielgruppe und Altersgruppen – flach geschrieben (gemessen), ohne Recht 403.
          else if (k === 'targetGroupId' || k === 'ageGroupIds') {
            if (fall === 'vertrauen')
              return antwort({ message: `Forbidden to edit the field '${k}'` }, 403);
            x.fuerWen = { ...x.fuerWen, [k]: v as never };
          } else x.settings[k] = v;
        }
      }
      return antwort({ data: gruppeRoh(id, x) });
    }
    if (pfad === '/calendars') {
      return antwort({
        data: [
          { id: 2, name: 'Gottesdienst' },
          { id: 1, name: 'Sonstige Veranstaltung' },
        ],
      });
    }
    if (pfad === '/calendars/appointments')
      return antwort({ data: TERMINE.map((t) => ({ base: t })) });
    r = /^\/calendars\/(\d+)\/appointments$/.exec(pfad);
    if (r && m === 'POST') {
      // Wie ChurchTools: `name`, der veraltete Alias `meetingAt` wird noch angenommen.
      const a = body.address as { name?: string; meetingAt?: string } | null;
      const ort = a?.name ?? a?.meetingAt ?? null;
      const t = { ...body, id: naechste++, address: { name: ort } };
      TERMINE.push(t);
      return antwort({ data: { id: t.id } }, 201);
    }
    r = /^\/calendars\/(\d+)\/appointments\/(\d+)$/.exec(pfad);
    if (r) {
      const id = Number(r[2]);
      return antwort({ data: { appointment: { base: TERMINE.find((t) => t.id === id) } } });
    }
    // Datenbereich der Erweiterung (A6-2): die Einstellungen der Gemeinde. Vorbelegt mit einer Formular-
    // Adresse, damit die Startseite zu sehen ist; `?demo=einrichten` zeigt den Zustand davor.
    // Stammdaten für die Vorgaben neuer Personen (gemessen 14.10.2026 in der Test-Instanz).
    if (pfad === '/statuses')
      return antwort({
        data: [
          { id: 2, name: 'status.potential', nameTranslated: 'Interessent', isMember: false },
          { id: 3, name: 'status.member', nameTranslated: 'Mitglied', isMember: true },
        ],
      });
    if (pfad === '/campuses') return antwort({ data: [{ id: 0, name: 'Zentrale' }] });
    if (pfad === '/departments') return antwort({ data: [{ id: 1, name: 'Gemeindeliste' }] });
    if (pfad === '/config')
      return antwort({
        data: { access_control_allow_origins: '["https://anmeldung.beispiel.de"]' },
      });
    if (pfad === '/custommodules') return antwort({ data: [{ id: 7, shorty: 'anmeldungen' }] });
    if (pfad === '/custommodules/7/customdatacategories') {
      if (m === 'POST') {
        const id = 60 + DATEN.kategorien.length;
        DATEN.kategorien.push({ id, shorty: String(body.shorty) });
        return antwort({ data: { id } }, 201);
      }
      return antwort({ data: DATEN.kategorien });
    }
    r = /^\/custommodules\/7\/customdatacategories\/(\d+)\/customdatavalues(?:\/(\d+))?$/.exec(
      pfad,
    );
    if (r) {
      const kategorie = Number(r[1]);
      if (m === 'POST')
        DATEN.werte.push({ id: naechste++, dataCategoryId: kategorie, value: String(body.value) });
      if (m === 'PUT') {
        const w = DATEN.werte.find((x) => x.id === Number(r[2]));
        if (w) w.value = String(body.value);
      }
      if (m === 'DELETE') {
        const i = DATEN.werte.findIndex((x) => x.id === Number(r[2]));
        if (i < 0) return antwort({}, 404);
        DATEN.werte.splice(i, 1);
        return antwort({}, 204);
      }
      return antwort(
        { data: m === 'GET' ? DATEN.werte.filter((w) => w.dataCategoryId === kategorie) : {} },
        m === 'POST' ? 201 : 200,
      );
    }
    return antwort({}, 404);
  };
}

/** Die Angaben der Demo-Teilnehmer (Gruppe 61 Führungszeugnis, 62 JuLeiCa) – Soll-Werte wie vor N5a. */
const NACHWEIS_ANGABEN_DEMO: {
  gruppe: number;
  angaben: Omit<NachweisAngaben, 'zuletzt' | 'behalten'> &
    Partial<Pick<NachweisAngaben, 'zuletzt' | 'behalten'>>;
}[] = [
  {
    gruppe: 61,
    angaben: {
      person: 912,
      eingesehen: isoTag(-17),
      ausgestellt: isoTag(-31),
      ergebnis: 'eintrag',
    },
  },
  {
    gruppe: 61,
    angaben: {
      person: 913,
      eingesehen: isoTag(-42, -3),
      ausgestellt: isoTag(-49, -3),
      ergebnis: 'ohne',
      // N5b: zuletzt dabei vor gut 13 Monaten – Vorschlag „Angaben löschen“.
      zuletzt: { tag: isoTag(-400), veranstaltung: 'Kinderfreizeit' },
    },
  },
  {
    gruppe: 61,
    angaben: {
      person: 914,
      eingesehen: isoTag(45, -3),
      ausgestellt: isoTag(38, -3),
      ergebnis: 'ohne',
    },
  },
  {
    gruppe: 61,
    angaben: { person: 916, eingesehen: isoTag(-9), ausgestellt: isoTag(-17), ergebnis: 'ohne' },
  },
  {
    gruppe: 61,
    angaben: { person: 917, eingesehen: isoTag(-3), ausgestellt: isoTag(20, -3), ergebnis: 'ohne' },
  },
  {
    gruppe: 62,
    angaben: { person: 916, eingesehen: isoTag(-9), ausgestellt: null, ergebnis: 'ohne' },
  },
];

/** Was die Demo im Datenbereich der Erweiterung hält (`?demo=einrichten`: noch nichts). */
const DATEN: {
  kategorien: { id: number; shorty: string }[];
  werte: { id: number; dataCategoryId: number; value: string }[];
} = {
  // 51: die Ablage „Nachweis-Stand“ (N3a) – die Demo schreibt dort beim Öffnen der Seite „Nachweise“.
  kategorien: [
    { id: 50, shorty: 'anmeldungen-einstellungen' },
    { id: 51, shorty: NACHWEIS_STAND_KATEGORIE.kuerzel },
    // N5a: die Angaben je Person der beiden Nachweis-Arten (wie die Erweiterung sie einrichtet).
    { id: 52, shorty: nachweisAngabenKuerzel(61) },
    { id: 53, shorty: nachweisAngabenKuerzel(62) },
    { id: 54, shorty: VORLAGEN_KATEGORIE.kuerzel },
    { id: 55, shorty: ANSICHTEN_KATEGORIE.kuerzel },
  ],
  werte: [
    {
      id: 1,
      dataCategoryId: 50,
      value: JSON.stringify({
        art: 'anmeldungen-einstellungen',
        fassung: 1,
        neuePersonen: { statusId: 2, campusId: 0, departmentId: 1 },
        formularAdresse: 'https://anmeldung.beispiel.de/',
        links: {
          impressum: 'https://www.beispiel.de/impressum',
          datenschutz: 'https://www.beispiel.de/datenschutz',
        },
      }),
    },
    // N3c/E35: Die Art 99 (im Worship-Workshop eingeschaltet) sieht in der Demo niemand – ihr Name steht in der Ablage.
    {
      id: 2,
      dataCategoryId: 51,
      value: artAngabenWert({ gruppe: 99, name: 'Erste Hilfe', eingetragen: new Map() }),
    },
    // N3d: Der Stand des Führungszeugnisses (Art 61) für die Leitung der Lobpreisfreizeit – Technik: Maria gültig, Tom läuft vor
    // dem Ende ab, Jonas Brenner fehlt, Felix steht nicht darin (noch nicht angefordert); wer nicht Technik ist, braucht es nicht.
    {
      id: 3,
      dataCategoryId: 51,
      value: standWert(
        61,
        new Map([
          [901, isoTag(41, 3)],
          [903, isoTag(40)],
          [923, 'rot'],
        ]),
      ),
    },
    {
      id: 4,
      dataCategoryId: 51,
      value: artAngabenWert({ gruppe: 61, name: 'Führungszeugnis', eingetragen: new Map() }),
    },
    // N5a: Eingesehen am / Ausgestellt am / Ergebnis je Person (früher Gruppenfelder 91–93 – gleiche Werte wie vorher).
    ...NACHWEIS_ANGABEN_DEMO.map((x, i) => ({
      id: 200 + i,
      dataCategoryId: x.gruppe === 61 ? 52 : 53,
      value: angabenWert({ ...leereAngaben(x.angaben.person), ...x.angaben }),
    })),
  ],
};
