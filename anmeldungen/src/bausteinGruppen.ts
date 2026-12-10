import { EMPFOHLEN, type Bereich, type Empfohlen } from '@shared/anmeldung/baukasten';
import { BAUSTEINE, type Feld, type Feldtyp, type Formular } from '@shared/anmeldung/formular';
import type { BausteinIcon } from './bausteinIcons';

/**
 * **Die Gruppen der Bausteine-Leiste** (A1, Entwurf „Aufgeräumt“, E85): Personen · Häufig · Eigene Frage · Gestaltung –
 * und was „Schon im Formular“ davon zeigt. Rein rechnerisch, damit die Zuordnung getestet werden kann; die Leiste
 * (`BaukastenLeiste.tsx`) zeigt nur an.
 */

/** Ein Baustein, der ins Formular kommt: das fertige Feld und wohin es beim Antippen gehört. */
export interface NeuerBaustein {
  name: string;
  feld: Feld;
  bereich: Bereich;
}

/**
 * **Ein empfohlener Baustein, wie er ins Formular kommt** – die EINE Stelle für die Leiste und den Knopf
 * „Geburtsdatum hinzufügen“. Ein ausgeschaltetes oder freiwilliges Feld wird wieder eingeschaltet (mit seiner Spalte
 * und seinen Antworten), mit dem Zustand, den der Baustein mitbringt.
 */
export function empfohlenBaustein(x: Empfohlen, vorhanden?: Feld): NeuerBaustein {
  return {
    name: x.name,
    feld: vorhanden ? { ...vorhanden, zustand: x.feld.zustand } : x.feld,
    bereich: x.bereich,
  };
}

export type LeistenGruppe = 'personen' | 'haeufig' | 'frage' | 'gestaltung';

export const GRUPPEN_NAME: Record<LeistenGruppe, string> = {
  personen: 'Personen',
  haeufig: 'Häufig',
  frage: 'Eigene Frage',
  gestaltung: 'Gestaltung',
};

/** Wohin die empfohlenen Bausteine (`EMPFOHLEN`) gehören: alles zur Person oben, der Rest unter „Häufig“. */
export const EMPFOHLEN_GRUPPE: Record<string, 'personen' | 'haeufig'> = {
  birth: 'personen',
  anrede: 'personen',
  tel: 'personen',
  adresse: 'personen',
  eltern: 'personen',
  notfall: 'haeufig',
  allergy: 'haeufig',
  health: 'haeufig',
  foto: 'haeufig',
  note: 'haeufig',
  sign: 'haeufig',
};

export const SYMBOL_EMPFOHLEN: Record<string, BausteinIcon> = {
  birth: 'geburt',
  anrede: 'anrede',
  tel: 'telefon',
  adresse: 'anschrift',
  notfall: 'notfall',
  allergy: 'essen',
  health: 'gesund',
  foto: 'foto',
  note: 'notiz',
  eltern: 'eltern',
  sign: 'unterschrift',
};

export const SYMBOL_TYP: Partial<Record<Feldtyp, BausteinIcon>> = {
  text: 'text',
  textarea: 'textarea',
  janein: 'janein',
  check: 'check',
  radio: 'radio',
  select: 'select',
  multi: 'multi',
  date: 'date',
  number: 'number',
  liste: 'liste',
  ueberschrift: 'ueberschrift',
  info: 'info',
  trenner: 'trenner',
  schritt: 'schritt',
};

/** Eine Zeile unter „Schon im Formular“: die Frage, die dort steht, mit dem Symbol ihres Bausteins. */
export interface ImFormular {
  feldId: string;
  name: string;
  symbol: BausteinIcon;
}

/**
 * **„Schon im Formular“** – die Bausteine, die das Formular gerade zeigt: die empfohlenen (Geburtsdatum, Telefon …)
 * und alle eigenen Fragen und Gestaltungs-Bausteine, in der Reihenfolge des Formulars (erst „einmal je Anmeldung“,
 * dann „je Person“). Nicht dabei: die festen Felder (Name, E-Mail, Datenschutz, Preis) – sie sind keine Bausteine –
 * und ausgeblendete.
 */
export function schonImFormular(formular: Formular): ImFormular[] {
  const empfohlen = new Map(EMPFOHLEN.map((x) => [x.id, x.name]));
  const typName = new Map(BAUSTEINE.map((x) => [x.typ, x.name]));
  const zeilen: ImFormular[] = [];
  for (const f of [...formular.anmeldung, ...formular.person]) {
    if (f.zustand === 'aus') continue;
    const name = empfohlen.get(f.id);
    if (name !== undefined) {
      zeilen.push({ feldId: f.id, name, symbol: SYMBOL_EMPFOHLEN[f.id] ?? 'text' });
    } else if (f.art === 'eigen') {
      zeilen.push({
        feldId: f.id,
        name: f.frage || typName.get(f.typ) || 'Baustein',
        symbol: SYMBOL_TYP[f.typ] ?? 'text',
      });
    }
  }
  return zeilen;
}
