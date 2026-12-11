import {
  setzeGeburtsdatum,
  type Feld,
  type Formular,
  type OeffentlicheEinstellungen,
} from './formular';
import { amEnde, bedingungenAufraeumen } from './bedingungen';

/**
 * **Teilnehmende: Baustein, Haken und Stelle des Kastens** (A2-1, E85–E87). Die EINE Stelle für alles, was aus
 * „Weitere Personen“/„Kinder anmelden“ folgt – die Speicherform bleibt `wer` + die Listen `anmeldung`/`person`
 * (E86), dazu zwei optionale Angaben je Feld (`nurErste`, `unterKasten`). Nichts hier ändert, was das öffentliche
 * Formular heute zeigt: Fehlen die Angaben (alle ältere Einstellungen), ist das Ergebnis das heutige Layout.
 *
 * Der Lese-Übergang steht bewusst hier und nicht in zod (`transform`): So lesen und packen ältere Einstellungen
 * zeichengleich wie vorher, und ein älteres Formular-Paket liest neue Einstellungen weiter (es lässt die neuen Angaben
 * weg und zeigt das alte Layout).
 */

type Wer = OeffentlicheEinstellungen['wer'];

/** Der Baustein: „Weitere Personen“, „Kinder anmelden“ – oder keiner (eine Person meldet sich an). */
export type Kasten = 'weitere' | 'kinder' | null;

/** Welcher Baustein steht hinter `wer`? Die eine Ableitung (E86): einzeln = keiner, familie = weitere, kinder = Kinder. */
export function kastenVon(wer: Wer): Kasten {
  return wer === 'familie' ? 'weitere' : wer === 'kinder' ? 'kinder' : null;
}

/** Gegenstück zu `kastenVon`: das `wer`, das gespeichert wird. */
export function werVon(kasten: Kasten): Wer {
  return kasten === 'weitere' ? 'familie' : kasten === 'kinder' ? 'kinder' : 'einzeln';
}

/** Melden sich womöglich mehrere Personen an? (Vorher: `wer !== 'einzeln'`, an sieben Stellen.) */
export function mehrerePersonen(wer: Wer): boolean {
  return wer !== 'einzeln';
}

/** Füllt die erste Person die Anmeldung selbst aus? Bei `einzeln` und `familie` – bei `kinder` meldet der Elternteil an. */
export function ersteFuelltAus(wer: Wer): boolean {
  return wer === 'einzeln' || wer === 'familie';
}

/**
 * **Wird diese Personenfrage bei Person `i` (0 = erste) gestellt?** Immer bei Person 1; bei den weiteren nur, wenn sie
 * „auch für weitere Personen“ angehakt ist – und der Haken zählt nur bei „Weitere Personen“ (`familie`). Weil `wer`
 * mitgeprüft wird, braucht es beim Tausch der Bausteine keine Aufräumarbeit: Ein stehengebliebenes `nurErste` ist
 * bei `kinder` und `einzeln` ohne Wirkung.
 */
export function gefragt(e: Pick<OeffentlicheEinstellungen, 'wer'>, f: Feld, i: number): boolean {
  return i === 0 || e.wer !== 'familie' || !f.nurErste;
}

/**
 * **Lese-Übergang für die Stelle des Kastens.** Trägt kein Feld der Anmeldung `unterKasten`, stehen Preis und
 * Datenschutz unter dem Kasten – so war es immer („Kasten unter den Kontaktfragen“). Das Ergebnis trägt diese Angaben
 * dann ausdrücklich. Sonst (irgendein Feld trägt sie schon) unverändert, dieselbe Angabe zurück. Wer eine Markierung
 * setzt (`einordnen`, A2-2), ruft das zuerst auf – sonst schaltete die erste gesetzte Markierung den Übergang für
 * Preis und Datenschutz ab.
 */
export function mitKastenMarken(fo: Formular): Formular {
  if (fo.anmeldung.some((f) => f.unterKasten) || !fo.anmeldung.some(amEnde)) return fo;
  return {
    ...fo,
    anmeldung: fo.anmeldung.map((f) => (amEnde(f) ? { ...f, unterKasten: true as const } : f)),
  };
}

/**
 * **Wo steht der Kasten?** Die Kennung des ersten Felds der Anmeldung unter dem Kasten – „vor diesem Feld“, wie ein
 * Ziel beim Ziehen (`vorId`). `null` = nichts steht darunter, der Kasten schließt die Anmeldungsfragen ab.
 */
export function kastenStelle(fo: Formular): string | null {
  return mitKastenMarken(fo).anmeldung.find((f) => f.unterKasten)?.id ?? null;
}

/**
 * **Die Reihenfolge im öffentlichen Formular:** Anmeldungsfragen über dem Kasten, Personenfragen, Anmeldungsfragen
 * unter dem Kasten. Bei Einstellungen ohne Markierung: wie heute (Kontaktfragen, Personen, Preis, Datenschutz). Die
 * Felder sind die aus dem Formular selbst, nicht Kopien.
 */
export function reihe(fo: Formular): { oben: Feld[]; person: Feld[]; unten: Feld[] } {
  const unten = new Set(
    mitKastenMarken(fo)
      .anmeldung.filter((f) => f.unterKasten)
      .map((f) => f.id),
  );
  return {
    oben: fo.anmeldung.filter((f) => !unten.has(f.id)),
    person: fo.person,
    unten: fo.anmeldung.filter((f) => unten.has(f.id)),
  };
}

/**
 * **Den Baustein ändern** – und, wenn angegeben, ob das Geburtsdatum abgefragt wird (die Preise nach Alter brauchen
 * es). Die EINE Stelle für das Fenster im Reiter Veranstaltung und die Leiste im Baukasten (vorher `mitWer` und ein
 * eigenes Schreiben von `wer` im Baukasten). Schaut eine Bedingung auf das Geburtsdatum und wird es ausgeschaltet,
 * fällt sie mit weg (`bedingungenAufraeumen`, F1c). Ohne `geburtsdatum` bleibt das Formular, wie es ist.
 */
export function mitKasten(
  e: OeffentlicheEinstellungen,
  kasten: Kasten,
  geburtsdatum?: boolean,
): OeffentlicheEinstellungen {
  const wer = werVon(kasten);
  if (geburtsdatum === undefined) return { ...e, wer };
  const formular = bedingungenAufraeumen(setzeGeburtsdatum(e.formular, geburtsdatum)).formular;
  return { ...e, wer, formular };
}
