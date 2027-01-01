/**
 * **Eigene Felder der Gemeinde** (H2, Rückmeldung 30.12.2026) – Felder, die jemand von Hand an der Gruppe in ChurchTools
 * angelegt hat (z. B. „Stamm“ für die Einteilung im Zeltlager). Sie gehören nicht zum Formular, sind aber in Tabelle,
 * Ansichten, Filtern und Druckliste als Spalte wählbar – **nur zum Ansehen**, geändert werden sie in ChurchTools.
 *
 * Jedes wird als Frage je Person beschrieben (`Feld`) und hängt zur Laufzeit an den Einstellungen
 * (`OeffentlicheEinstellungen.eigeneFelder`, wie `nachweisLage` nie gespeichert). So gehen Zelle, Summe, Sortierung und
 * Filter denselben Weg wie bei jeder Frage. Gespeichert wird höchstens der Spaltenschlüssel – mit der **Nummer** des
 * Felds, nie mit seinem Namen: Umbenennen in ChurchTools ändert nichts, ein gelöschtes Feld fällt still weg
 * (`nurVorhandene`), und in der öffentlich lesbaren Beschreibung steht kein interner Name.
 */
import { STUFE_ANTWORTEN } from './felder';
import {
  SYSTEMFELDER,
  type Feld,
  type OeffentlicheEinstellungen,
  type TabellenWahl,
} from './formular';
import {
  antwortZeilen,
  type AntwortZeile,
  type CtGruppenfeld,
  type Mitgliederstand,
  type Werte,
} from './liste';

/** So beginnt die Kennung eines eigenen Felds – dahinter seine Nummer in ChurchTools. */
const PRAEFIX = 'ct-';
const SPALTE = new RegExp(`^frage:${PRAEFIX}\\d+$`);

/** Die Art der Spalte in ChurchTools als Fragetyp; was es nicht gibt, steht als Text da. */
const TYP: Record<string, Feld['typ']> = {
  checkbox: 'check',
  radioselect: 'radio',
  select: 'select',
  multiselect: 'multi',
  date: 'date',
  number: 'number',
  textarea: 'textarea',
};

const NAMEN_DER_ERWEITERUNG = new Set<string>(SYSTEMFELDER.map((f) => f.name.toLowerCase()));

/** Die Nummer eines eigenen Felds – `null` bei einer Frage des Formulars. */
export function eigeneNummer(f: Pick<Feld, 'id'>): number | null {
  return f.id.startsWith(PRAEFIX) ? Number(f.id.slice(PRAEFIX.length)) : null;
}

/** Ist diese Spalte ein eigenes Feld der Gemeinde? */
export const istEigeneSpalte = (schluessel: string): boolean => SPALTE.test(schluessel);

function alsFrage(f: CtGruppenfeld): Feld {
  return {
    id: `${PRAEFIX}${f.id}`,
    art: 'eigen',
    typ: TYP[f.fieldTypeCode ?? ''] ?? 'text',
    frage: f.name,
    hilfe: '',
    zustand: 'freiwillig',
    antworten: (f.options ?? []).map((o) => o.name),
  };
}

/**
 * **Welche Felder der Gruppe der Gemeinde gehören.** Ein Kennzeichen dafür hat ChurchTools nicht; ausgeschlossen wird,
 * was der Erweiterung gehört:
 *
 * - jede Nummer in `ctFelder` – Systemfelder, Fragen (auch ausgeblendete) und ihre weiteren Spalten („(Daten)“ …);
 * - die Namen der Systemfelder: „Betrag“, „Anmelde-Schlüssel“ … gibt es nie doppelt, auch wenn die Zuordnung fehlt;
 * - die leere Spalte einer zurückgenommenen Frage: „Rückgängig“ nach dem Hinzufügen lässt sie in ChurchTools stehen. Sie
 *   sieht aus wie angelegt (Stufe `STUFE_ANTWORTEN`, im Anmeldeformular) und niemand hat darin einen Wert. Steht einer
 *   darin, ist sie zu sehen – dann ist es eine Angabe, die sonst niemand findet.
 */
export function eigeneFelderAus(
  e: OeffentlicheEinstellungen,
  felder: ReadonlyMap<number, CtGruppenfeld>,
  /** Felder, in denen bei jemandem etwas steht. */
  benutzt: ReadonlySet<number>,
): Feld[] {
  const unsere = new Set(Object.values(e.ctFelder));
  return [...felder.values()]
    .filter(
      (f) =>
        !unsere.has(f.id) &&
        !NAMEN_DER_ERWEITERUNG.has(f.name.trim().toLowerCase()) &&
        (benutzt.has(f.id) ||
          !(f.useInRegistrationForm === true && f.securityLevel === STUFE_ANTWORTEN)),
    )
    .map(alsFrage);
}

/**
 * **Die Einstellungen mit den eigenen Feldern** – für alles, was die Liste zeigt. Ohne lesbare Felder (403) oder ohne eigene
 * bleiben die Einstellungen, wie sie sind: Die Spalten fehlen dann, die Liste funktioniert weiter.
 */
export function mitEigenenFeldern(
  e: OeffentlicheEinstellungen,
  stand: (Mitgliederstand & { felder?: ReadonlyMap<number, CtGruppenfeld> }) | null,
): OeffentlicheEinstellungen {
  if (!stand?.felder) return e;
  const benutzt = new Set(
    [...stand.mitglieder, ...stand.absagen].flatMap((m) => Object.keys(m.werte).map(Number)),
  );
  const eigeneFelder = eigeneFelderAus(e, stand.felder, benutzt);
  return eigeneFelder.length > 0 ? { ...e, eigeneFelder } : e;
}

/**
 * **Eine Änderung für frisch gelesene Einstellungen** (`aendereEinstellungen`): Sie kennen die eigenen Felder nicht. Für den
 * Vergleich „weicht die Ansicht von den Spalten des Teams ab?“ braucht `aendern` sie – danach fallen sie wieder weg.
 */
export function aufGelesenen(
  eigeneFelder: Feld[] | undefined,
  aendern: (x: OeffentlicheEinstellungen) => OeffentlicheEinstellungen,
): (x: OeffentlicheEinstellungen) => OeffentlicheEinstellungen {
  return (x) => {
    const { eigeneFelder: _nurLaufzeit, ...neu } = aendern({ ...x, eigeneFelder });
    return neu;
  };
}

/**
 * **Eine Spaltenwahl zum Speichern** – ohne die ausgeblendeten eigenen Felder: Ausgeblendet ist ihre Vorgabe
 * (`vorgabeWahl`), sie müssen also nicht in die Beschreibung (deren Platz ist begrenzt). Das Team merkt sich nur, was es
 * davon zeigt.
 */
export function ohneAusgeblendeteEigene(w: TabellenWahl): TabellenWahl {
  const weg = new Set(w.aus.filter(istEigeneSpalte));
  if (weg.size === 0) return w;
  return { ...w, reihe: w.reihe.filter((k) => !weg.has(k)), aus: w.aus.filter((k) => !weg.has(k)) };
}

/** **Die ausgefüllten eigenen Felder einer Person** – für das Fenster einer Anmeldung. */
export function eigeneZeilen(e: OeffentlicheEinstellungen, werte: Werte): AntwortZeile[] {
  const felder = e.eigeneFelder ?? [];
  return antwortZeilen(felder, werte, nummernVon(felder));
}

/** Feldnummern eigener Felder, wie `ctFelder` sie für die Fragen hält. */
export const nummernVon = (felder: Feld[]): Record<string, number> =>
  Object.fromEntries(felder.map((f) => [f.id, eigeneNummer(f)!]));
