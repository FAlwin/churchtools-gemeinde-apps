import { zuordnungVorschlagen, type CsvZuordnung } from '@shared/dienstplan/csvImport';

/** Die Auswahl unter „Spalten ändern“ – beide Formen zugleich, damit beim Umschalten nichts verloren geht. */
export interface SpaltenEntwurf {
  form: CsvZuordnung['form'];
  name: number | null;
  termine: number[];
  datum: number | null;
  uhrzeit: number | null;
  termin: number | null;
  antwort: number | null;
}

/** Aus der Überschrift vorgeschlagen; was nicht zu erkennen ist, bleibt offen. */
export function spaltenAus(kopf: readonly string[]): SpaltenEntwurf {
  const leer = { termine: [], datum: null, uhrzeit: null, termin: null, antwort: null };
  return { ...leer, name: null, form: 'jeTermin', ...zuordnungVorschlagen(kopf) };
}

/** `null`, solange etwas fehlt oder eine Spalte zwei Bedeutungen hätte. */
export function zuordnungAus(s: SpaltenEntwurf): CsvZuordnung | null {
  const { name, datum, antwort, uhrzeit, termin } = s;
  if (name === null) return null;
  if (s.form === 'jeTermin') {
    const termine = s.termine.filter((i) => i !== name);
    return termine.length ? { form: 'jeTermin', name, termine } : null;
  }
  if (datum === null || antwort === null) return null;
  const alle = [name, datum, antwort, uhrzeit, termin].filter((i) => i !== null);
  if (new Set(alle).size < alle.length) return null;
  return { form: 'jeZeile', name, datum, uhrzeit, termin, antwort };
}
