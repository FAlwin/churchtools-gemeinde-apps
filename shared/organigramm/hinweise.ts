/**
 * **Hinweise** (Bauplan O3, Alwin 22.10.2026): nur allgemeingültige – keine, die eine bestimmte Gemeinde kennen
 * (wie „hängt nicht unter Gottesdienst“ aus dem Entwurf). Immer nur im Sichtbereich der Person (`sichtbereich.ts`).
 *
 * 1. **Teams ohne Leitung** – Gruppe mit Mitgliedern, aber niemand mit Leitungs-Rolle (`isLeader`).
 * 2. **Fast jede Woche** – Personen mit mindestens `FAST_JEDE_WOCHE` Einsätzen in den letzten 6 Monaten.
 * 3. **Dienst-Team, aber kein Einsatz** – Personen in einer Gruppe, die zu einem Dienst gehört, ohne Einsatz in den
 *    letzten 6 und den nächsten 3 Monaten.
 * 4. **Offene Anfragen** – Mitgliedsanfragen, die in ChurchTools noch nicht angenommen oder abgelehnt sind.
 * 5. **Gruppen unter mehreren Obergruppen** (O10-3, #1255) – dieselbe Zählregel wie das Zeichen „2×“ (`stellen.ts`); eine
 *    Leitung kann jede Gruppe als „gewollt“ abhaken, für alle (`gewollt.ts`). Abgehakte stehen nicht in der Karte.
 *
 * 2 und 3 brauchen die Einsätze; fehlen sie (Termine gerade nicht ladbar), entfallen beide statt falsch zu zählen
 * („vorübergehend ist nicht ungültig“: ohne Daten wäre JEDE Person „ohne Einsatz“).
 */
import type { Dienst } from '../ct/dienste';
import type { Einsaetze } from './einsaetze';
import { FAST_JEDE_WOCHE } from './einsaetze';
import { wegText, type Stelle } from './stellen';
import { istLeitung, type Mitglied, type Rolle } from './mitglieder';
import {
  imBereich,
  personenImBereich,
  type PersonImBereich,
  type Sichtbereich,
} from './sichtbereich';

/** Dient die Person fast jede Woche? EINE Regel für Hinweis und Personen-Filter. */
export function fastJedeWoche(einsaetze: Einsaetze, personId: number): boolean {
  return (einsaetze.jePerson.get(personId)?.vergangen ?? 0) >= FAST_JEDE_WOCHE;
}

/** Die Gruppen, die zu einem Dienst gehören („Dienst-Teams“). */
export function dienstGruppen(dienste: ReadonlyMap<number, Dienst> | null): Set<number> {
  return new Set([...(dienste?.values() ?? [])].flatMap((d) => d.gruppenIds));
}

/** In einem Dienst-Team, aber weder vergangen noch kommend eingeteilt? EINE Regel für Hinweis und Filter. */
export function dienstTeamOhneEinsatz(
  p: PersonImBereich,
  teams: ReadonlySet<number>,
  einsaetze: Einsaetze,
): boolean {
  const e = einsaetze.jePerson.get(p.personId);
  return p.gruppen.some((g) => teams.has(g.gruppeId)) && !e?.vergangen && !e?.kommend;
}

/** Eine Gruppe mit ihren Wegen („Gottesdienst › Technik“, „Gemeinsam werden“) – eine Zeile in der Karte „mehrere Obergruppen“. */
export interface MehrfachZeile {
  gruppeId: number;
  wege: string[];
}

export interface Hinweis {
  /** Fester Schlüssel – der Titel enthält die Zahl und ändert sich mit jedem Haken (die Karte würde neu montiert). */
  id: 'ohne-leitung' | 'fast-jede-woche' | 'ohne-einsatz' | 'anfragen' | 'mehrfach';
  art: 'warnung' | 'info';
  titel: string;
  text: string;
  gruppen: number[];
  personen: number[];
  /** Nur bei „mehrere Obergruppen“: je Gruppe eine Zeile mit allen Wegen. */
  zeilen?: MehrfachZeile[];
}

export interface HinweisDaten {
  /** Mitglieder je LESBARER Gruppe (ohne verborgene / nicht ladbare). */
  mitglieder: ReadonlyMap<number, readonly Mitglied[]>;
  /** Offene Anfragen je lesbarer Gruppe. */
  angefragt: ReadonlyMap<number, readonly Mitglied[]>;
  rollen: ReadonlyMap<number, Rolle>;
  einsaetze: Einsaetze | null;
  dienste: ReadonlyMap<number, Dienst> | null;
  bereich: Sichtbereich;
  /** Gruppen unter mehreren Obergruppen mit ihren Stellen (`mehrfachWege`, die Regel des Zeichens „2×“). */
  mehrfach: ReadonlyMap<number, readonly Stelle[]>;
  /** Welche davon abgehakt sind (`istGewollt` – nur wenn die Obergruppen noch dieselben sind). */
  abgehakt: ReadonlySet<number>;
}

const anzahl = (n: number, eins: string, mehr: string) => `${n} ${n === 1 ? eins : mehr}`;

/** Die Gruppen unter mehreren Obergruppen im eigenen Bereich – getrennt nach noch offen und als gewollt abgehakt. */
export function mehrfachZeilen(d: Pick<HinweisDaten, 'mehrfach' | 'abgehakt' | 'bereich'>): {
  offen: MehrfachZeile[];
  gewollt: MehrfachZeile[];
} {
  const offen: MehrfachZeile[] = [];
  const gewollt: MehrfachZeile[] = [];
  for (const [gruppeId, stellen] of d.mehrfach) {
    if (!imBereich(d.bereich, gruppeId)) continue;
    (d.abgehakt.has(gruppeId) ? gewollt : offen).push({
      gruppeId,
      wege: stellen.map((s) => wegText(s.weg)),
    });
  }
  return { offen, gewollt };
}

export function hinweiseAus(d: HinweisDaten): Hinweis[] {
  const h: Hinweis[] = [];

  const ohneLeitung = [...d.mitglieder]
    .filter(([id, l]) => imBereich(d.bereich, id) && l.length > 0)
    .filter(([, l]) => !l.some((m) => istLeitung(d.rollen, m.rolleId)))
    .map(([id]) => id);
  if (ohneLeitung.length) {
    h.push({
      id: 'ohne-leitung',
      art: 'warnung',
      titel: `${anzahl(ohneLeitung.length, 'Team', 'Teams')} ohne Leitung`,
      text: 'Niemand hat dort eine Leitungs-Rolle. Wer ist Ansprechpartner?',
      gruppen: ohneLeitung,
      personen: [],
    });
  }

  const personen = personenImBereich(d.mitglieder, d.bereich);
  if (d.einsaetze) {
    const einsaetze = d.einsaetze;
    const e = einsaetze.jePerson;
    const viel = [...personen.keys()]
      .filter((p) => fastJedeWoche(einsaetze, p))
      .sort((a, b) => (e.get(b)?.vergangen ?? 0) - (e.get(a)?.vergangen ?? 0));
    if (viel.length) {
      h.push({
        id: 'fast-jede-woche',
        art: 'warnung',
        titel: `${anzahl(viel.length, 'Person dient', 'Personen dienen')} fast jede Woche`,
        text: `Mindestens ${FAST_JEDE_WOCHE} Einsätze in den letzten 6 Monaten.`,
        gruppen: [],
        personen: viel,
      });
    }
    if (d.dienste) {
      const teams = dienstGruppen(d.dienste);
      const still = [...personen.values()]
        .filter((p) => dienstTeamOhneEinsatz(p, teams, einsaetze))
        .map((p) => p.personId);
      if (still.length) {
        h.push({
          id: 'ohne-einsatz',
          art: 'warnung',
          titel: `${anzahl(still.length, 'Person', 'Personen')} in einem Dienst-Team ohne Einsatz`,
          text: 'Weder in den letzten 6 noch in den nächsten 3 Monaten eingeteilt. Noch dabei? Neu? Pause?',
          gruppen: [],
          personen: still,
        });
      }
    }
  }

  const anfragen = [...d.angefragt].filter(([id, l]) => imBereich(d.bereich, id) && l.length > 0);
  if (anfragen.length) {
    const zahl = anfragen.reduce((n, [, l]) => n + l.length, 0);
    h.push({
      id: 'anfragen',
      art: 'info',
      titel: `${anzahl(zahl, 'offene Mitgliedsanfrage', 'offene Mitgliedsanfragen')}`,
      text: 'In ChurchTools annehmen oder ablehnen.',
      gruppen: anfragen.map(([id]) => id),
      personen: [...new Set(anfragen.flatMap(([, l]) => l.map((m) => m.personId)))],
    });
  }

  const { offen } = mehrfachZeilen(d);
  if (offen.length) {
    h.push({
      id: 'mehrfach',
      art: 'info',
      titel: `${anzahl(offen.length, 'Gruppe', 'Gruppen')} unter mehreren Obergruppen`,
      text: 'Gewollt? Dann abhaken. Sonst in ChurchTools eine Obergruppe entfernen.',
      gruppen: offen.map((z) => z.gruppeId),
      personen: [],
      zeilen: offen,
    });
  }
  return h;
}
