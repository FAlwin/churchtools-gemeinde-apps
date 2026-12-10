/**
 * **Stammdaten einmal je Seitenaufruf** (Fund 22, 10.12.2026): Beim Öffnen fragte die Erweiterung `/permissions/global`
 * rund 15-mal, `/group/roles` rund 25-mal und `/group/grouptypes` 6-mal – je Veranstaltung neu, obwohl sich nichts davon
 * ändert, während die Seite lädt. Gemerkt wird das **Versprechen** (`merkeVersprechen`): Fragen drei Stellen gleichzeitig,
 * läuft ein Abruf; ein Fehlschlag wird nicht gemerkt (vorübergehend ist nicht ungültig).
 *
 * Nur, was die Erweiterung selbst nie schreibt. **Nie** Gruppen, Mitglieder oder Abläufe – die ändert sie selbst.
 * Vergessen wird beim Neuladen der Seite (`App` → `laden`), nach dem Einrichten der Nachweis-Grundlage (legt Gruppenart und
 * Rollen an) und spätestens nach einer Minute (Rechte, die ein Admin in ChurchTools ändert).
 */
import { merkeVersprechen } from '@shared/ct/versprechenMerker';
import { ctDaten } from '@ui/ct/verbindung';

export type GemerktPfad = '/permissions/global' | '/group/roles' | '/group/grouptypes';

const merker = merkeVersprechen<unknown>({ ttlMs: 60_000 });

/** Wie `ctDaten`, aber je Pfad nur ein Abruf, solange er gilt. */
export function gemerkt<T>(pfad: GemerktPfad): Promise<T> {
  return merker.hole(pfad, () => ctDaten<unknown>(pfad)) as Promise<T>;
}

/** Alles Gemerkte verwerfen – beim Neuladen, nach eigenen Änderungen an Gruppenarten/Rollen, in Tests nach jedem Fall. */
export function gemerktVergessen(): void {
  merker.vergiss();
}

// Für `client/src/test-setup.ts`: nach jedem Test vergessen, ohne das Modul dort zu laden (Zeitablauf, PR #1304).
if (import.meta.env?.MODE === 'test')
  (globalThis as { __gemerktVergessen?: () => void }).__gemerktVergessen = gemerktVergessen;
