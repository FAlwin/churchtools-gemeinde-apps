/**
 * **Der Baustein „Anrede“** (Entscheidung E77, Alwin 09.12.2026: „Können wir das nicht als Baustein machen?“) – Frau
 * oder Herr, je Person. Die EINE Stelle für die Antworten, ihr Personenfeld in ChurchTools und die Anzeige.
 *
 * Gemessen (M18 09.12.2026, `messung-m18-2026-12-09.md`): Die Anrede ist das **Personenfeld `sexId`** (`/fields`: Nummer
 * 9, `key: sexId`, Optionen 0 unbekannt · 1 männlich · 2 weiblich · 3 divers) – ins Anmeldeformular genommen über
 * `PUT /groups/{id}/memberfields/person/9`, derselbe Weg wie die Adresse (F4). Eine Anmeldung mit
 * `{id: "9", type: "person", value: "2"}` setzt bei einer neuen Person `sexId: 2`. Bei einer bekannten gilt dieselbe
 * Regel wie für die Adresse (M1, für `sexId` nicht eigens gemessen): geschrieben wird mit der Bestätigung, Vorhandenes
 * wird überschrieben – deshalb derselbe feste Hinweis (`PROFIL_HINWEIS`). Eine leere Antwort wird nie geschickt.
 */
import type { Antwort, Antworten, Feld, Formular } from './formular';

/** Die Antworten in ihrer Reihenfolge – mit dem Wert, den ChurchTools in `sexId` dafür führt. */
export const ANREDEN = [
  { name: 'Frau', sexId: 2 },
  { name: 'Herr', sexId: 1 },
] as const;

export type Anrede = (typeof ANREDEN)[number]['name'];

/** Das Personenfeld in ChurchTools (`key` in `/fields`, `name` im Anmeldeformular). */
export const ANREDE_CT = 'sexId';

/** Die Antwort als Anrede – alles andere (leer, kaputt, unbekannt) ist keine. */
export function anredeAus(w: Antwort): Anrede | null {
  return ANREDEN.find((a) => a.name === w)?.name ?? null;
}

/** **Was nach ChurchTools geht** – `'2'` (Frau) oder `'1'` (Herr); ohne Antwort `null` (nie leer schicken). */
export function anredeWert(w: Antwort): string | null {
  const a = ANREDEN.find((x) => x.name === w);
  return a ? String(a.sexId) : null;
}

/** `sexId` einer Person als Zahl – ChurchTools liefert eine Zahl, im Formular ist es Text. */
const sexIdVon = (p: { sexId?: unknown }): number | null => {
  const n = typeof p.sexId === 'string' ? Number(p.sexId) : p.sexId;
  return typeof n === 'number' && Number.isInteger(n) ? n : null;
};

/**
 * **Die Anrede einer Person aus ChurchTools** – `sexId` 2 → „Frau“, 1 → „Herr“; alles andere (0 unbekannt, 3 divers,
 * fehlt, nicht zu sehen) ist keine Antwort. Nie „unbekannt“ zeigen.
 */
export function anredeVonPerson(p: { sexId?: unknown } | null | undefined): Anrede | null {
  const n = p ? sexIdVon(p) : null;
  return ANREDEN.find((a) => a.sexId === n)?.name ?? null;
}

/**
 * **Steht im Profil noch nichts?** (`sexId` fehlt oder 0) – nur dann trägt „Von Hand“ die Anrede nach. „Divers“ (3) ist
 * eine Angabe und wird nie überschrieben, auch wenn die Anzeige dafür nichts zeigt.
 */
export function anredeOffen(p: { sexId?: unknown }): boolean {
  const n = sexIdVon(p);
  return n === null || n === 0;
}

/** **Der eingeschaltete Baustein „Anrede“** – es gibt ihn nur je Person (`BEREICH_FEST`); `null`, wenn keiner. */
export function anredeFeld(f: Formular): Feld | null {
  return f.person.find((x) => x.typ === 'anrede' && x.zustand !== 'aus') ?? null;
}

/** Die Anrede der `i`-ten Person in den Antworten – ausgeschaltet keine. Ausgeblendetes hat `leeren` entfernt. */
export function anredeAntwort(f: Formular, a: Antworten, i: number): Antwort {
  const x = anredeFeld(f);
  return x ? a.personen[i]?.[x.id] : undefined;
}
