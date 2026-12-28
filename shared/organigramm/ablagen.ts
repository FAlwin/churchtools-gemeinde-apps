/**
 * **Die Ablagen des Organigramms im Speicher der Erweiterung** (Kategorien in ChurchTools) – Kürzel, Name und Beschreibung nur
 * hier. Zur geführten Einrichtung gehört allein `SICHTBAR_KATEGORIE` (`zugangSoll.ts`); die übrigen legt ihr eigener Weg an.
 */
import type { KategorieAngabe } from '../ct/modulDaten';

/** „Was das Organigramm zeigt“ – lesen müssen sie alle, die das Organigramm öffnen. */
export const SICHTBAR_KATEGORIE: KategorieAngabe = {
  kuerzel: 'sichtbar',
  name: 'Was das Organigramm zeigt',
  beschreibung:
    'Angelegt von der Erweiterung „Organigramm“ – lesen: alle, die das Organigramm öffnen; ändern: Gruppen-Admins.',
};

/** Der Plan „neue Gliederung“ (O7). */
export const PLAN_KATEGORIE: KategorieAngabe = {
  kuerzel: 'plan',
  name: 'Plan „neue Gliederung“',
  beschreibung: 'Angelegt von der Erweiterung „Organigramm“ – nur für Gruppen-Admins.',
};

/** Die Haken „gewollt“ des Reiters Hinweise (O10-3). */
export const GEWOLLT_KATEGORIE: KategorieAngabe = {
  kuerzel: 'gewollt',
  name: 'Geprüfte Hinweise',
  beschreibung:
    'Angelegt von der Erweiterung „Organigramm“ – lesen: alle mit dem Reiter Hinweise; ändern: Leitungen.',
};

/** Die Einrichtung von „Kinder & Jugend“ (O9). */
export const GW_KATEGORIE: KategorieAngabe = {
  kuerzel: 'gruppenwechsel',
  name: 'Gruppenwechsel',
  beschreibung:
    'Angelegt von der Erweiterung „Organigramm“ – lesen: alle mit dem Reiter „Kinder & Jugend“; ändern: Admins.',
};
