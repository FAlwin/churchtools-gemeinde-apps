/**
 * **Womit eine neue Veranstaltung beginnt** (A3, #486) – die drei Vorlagen aus dem Bauplan (Kinder-Event,
 * Freizeit, einfaches Gemeinde-Event). Eine Vorlage füllt nur die Startwerte; alles lässt sich danach
 * ändern. Hier steht auch der eine Satz Startwerte, auf dem Tests und Demo aufbauen – damit ein neues
 * Feld der Einstellungen an EINER Stelle einen Wert bekommt.
 */
import { STANDARD_BEZAHLUNG } from './bezahlung';
import { mitVorgaben, vorlageVon } from './gestaltung';
import {
  standardFormular,
  type Formular,
  type Gestaltung,
  type OeffentlicheEinstellungen,
} from './formular';
import { EMPFOHLEN, einordnen, standardStelle } from './baukasten';
import { mitKasten, type Kasten } from './teilnehmende';

/** Womit eine neue Veranstaltung beginnt: leer oder mit einer der mitgelieferten Vorlagen (`VORLAGEN`). */
export type Vorlage = 'leer' | 'einfach' | 'kinder' | 'freizeit';

/** Die mitgelieferten Vorschläge (ohne „Leer“) – sie stehen unter „Vorschläge zum Start“, solange es keine eigenen gibt. */
export type MitgelieferteVorlage = Exclude<Vorlage, 'leer'>;

/** „Leer beginnen“ (A5, Entwurf v4 ④): vorn im Fenster „Neue Veranstaltung“, vorgewählt. */
export const LEER: { id: 'leer'; name: string; beschreibung: string } = {
  id: 'leer',
  name: 'Leer beginnen',
  beschreibung:
    'Nur das Nötigste: Vorname, Nachname, E-Mail, Datenschutz, Absenden – den Rest ziehst du selbst hinein',
};

export const VORLAGEN: { id: MitgelieferteVorlage; name: string; beschreibung: string }[] = [
  {
    id: 'einfach',
    name: 'Einfaches Event',
    beschreibung: 'Gemeindeessen, Ausflug, Seminar – Familien melden sich gemeinsam an',
  },
  {
    id: 'kinder',
    name: 'Kinder-Event',
    beschreibung:
      'Eltern melden ihre Kinder an; Geburtsdatum, Telefon, Foto-Erlaubnis, Erziehungsberechtigte und Unterschrift sind Pflicht',
  },
  {
    id: 'freizeit',
    name: 'Freizeit',
    beschreibung: 'Mehrere Tage, Preise nach Alter oder Zimmer, mit Geburtsdatum',
  },
];

const GESTALTUNG: Record<Vorlage, Gestaltung['vorlage']> = {
  leer: 'klassisch',
  einfach: 'klassisch',
  kinder: 'bunt',
  freizeit: 'foto',
};

/**
 * **Kinder-Event:** dazu „Erziehungsberechtigte“ und „Unterschrift“ (Alwin, 14.10.2026: „bei Vorlage Kinder drin“) –
 * über dieselben Bausteine und dieselbe Einordnung wie im Baukasten, damit Vorlage und Kachel nicht auseinanderlaufen.
 */
function kinderFormular(): Formular {
  let f = standardFormular({ geburtsdatum: true, telefon: 'pflicht', foto: 'pflicht' });
  for (const id of ['eltern', 'sign']) {
    const b = EMPFOHLEN.find((x) => x.id === id)!;
    f = einordnen(f, b.feld.id, b.bereich, standardStelle(f, b.bereich, b.feld.id), b.feld);
  }
  return f;
}

/**
 * **Leer beginnen:** das Grundformular, aber ohne Telefon, Bemerkungen und Allergien – sie sind „aus“ (nicht gelöscht):
 * Die Leiste des Baukastens bietet sie dann zum Hinzufügen an, und das Geburtsdatum lässt sich wie bei jeder Vorlage
 * einschalten. Der Preisbereich bleibt stehen: Er ist kein Baustein der Leiste und erscheint im Formular erst, wenn es
 * Auswahl oder Extras gibt (`AnmeldeFormular`).
 */
function leeresFormular(): Formular {
  const f = standardFormular();
  const aus = (x: Formular['anmeldung'][number]) =>
    ['tel', 'note', 'allergy'].includes(x.id) ? { ...x, zustand: 'aus' as const } : x;
  return { anmeldung: f.anmeldung.map(aus), person: f.person.map(aus) };
}

/** Der Baustein „Teilnehmende“ der Vorlage – `null`: eine Person meldet sich an (`mitKasten`, nie `wer` direkt). */
const KASTEN: Record<Vorlage, Kasten> = {
  leer: null,
  einfach: 'weitere',
  kinder: 'kinder',
  freizeit: 'weitere',
};

/** Die Gestaltung einer neuen Veranstaltung: die Werte des passenden Startpunkts (`mitVorgaben`). */
function startGestaltung(vorlage: Vorlage): Gestaltung {
  const v = vorlageVon(GESTALTUNG[vorlage]);
  return mitVorgaben({
    vorlage: v.id,
    farbe: v.werte.farbe,
    feldstil: v.werte.feldstil,
    knoepfe: v.werte.knoepfe,
    text: '',
  });
}

/** Die Startwerte einer neuen Veranstaltung: noch ohne Termin, kostenlos, ohne Konto, Löschfrist 3 Monate. */
export function neueEinstellungen(vorlage: Vorlage): OeffentlicheEinstellungen {
  // `wer` kommt allein aus dem Baustein (A2: `mitKasten`) – hier nur ein Platzhalter, den `mitKasten` überschreibt.
  const start: OeffentlicheEinstellungen = {
    termin: null,
    preis: {
      grundpreis: { art: 'fest', betragCent: 0, gilt: 'person', auswahlName: '', optionen: [] },
      alter: [],
      anpassungen: [],
      extras: [],
    },
    formular:
      vorlage === 'leer'
        ? leeresFormular()
        : vorlage === 'kinder'
          ? kinderFormular()
          : vorlage === 'freizeit'
            ? standardFormular({ geburtsdatum: true })
            : standardFormular(),
    gestaltung: startGestaltung(vorlage),
    ctFelder: {},
    wer: 'einzeln',
    plaetze: { zeigen: 'knapp', knappUnter: 5 },
    loeschfristMonate: 3,
    bezahlung: { ...STANDARD_BEZAHLUNG },
    kontakt: '',
    preiseGeaendert: null,
  };
  return mitKasten(start, KASTEN[vorlage]);
}
