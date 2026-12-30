/**
 * **Der Plan „neue Gliederung“ im Speicher der Erweiterung** (Bauplan O7-1): EIN Wert in der Kategorie „Plan“, mit
 * Versionsnummer, Konflikt und Nachlesen (`@shared/ct/versionierterWert`). Die Regeln des Plans stehen in
 * `@shared/organigramm/plan`.
 *
 * Sehen und ändern dürfen ihn nur Gruppen-Admins (Alwin, 24.10.2026). Die Oberfläche fragt dafür „Gruppen verwalten“
 * ab; ChurchTools selbst schützt die Kategorie über ihre Rechte (setzt Alwin). Ohne Leserecht auf die Kategorie ist sie
 * für ChurchTools „nicht da“ – dann gibt es eben keinen Plan.
 */
import { kategorieSicherstellen, kategorieSuchen } from '@shared/ct/modulDaten';
import {
  dokumentEntfernen,
  dokumentSpeichern,
  type SpeicherErgebnis,
} from '@shared/ct/versionierterWert';
import { PLAN_KATEGORIE } from '@shared/organigramm/ablagen';
import {
  KEINE_AENDERUNGEN,
  PLAN_ART,
  planAus,
  type PlanAenderungen,
} from '@shared/organigramm/plan';
import {
  dokumentAusKategorie,
  jetztGeprueft,
  modulId,
  port,
  type DokumentErgebnis,
} from './speicher';

export { _vergissModul } from './speicher';

const NUR_ADMIN =
  'Den Plan dürfen nur Gruppen-Admins ändern – und wer in ChurchTools die Kategorie „Plan“ bearbeiten darf.';
export type PlanStand = DokumentErgebnis<PlanAenderungen>;

/** Den Plan frisch lesen. Keine Kategorie (noch nie gespeichert) = kein Plan. */
export function ladePlan(): Promise<PlanStand> {
  return dokumentAusKategorie(PLAN_KATEGORIE.kuerzel, PLAN_ART, planAus);
}

/** Speichern – `erwartet` ist die gesehene Version (`null` = Plan neu anlegen). */
export async function speicherePlan(
  aenderungen: PlanAenderungen,
  von: { personId: number; name: string },
  erwartet: number | null,
): Promise<SpeicherErgebnis<PlanAenderungen>> {
  const modul = await modulId();
  const kategorie = await kategorieSicherstellen(port, modul, PLAN_KATEGORIE, NUR_ADMIN);
  return jetztGeprueft(
    await dokumentSpeichern(
      port,
      modul,
      kategorie,
      PLAN_ART,
      aenderungen,
      von,
      erwartet,
      NUR_ADMIN,
    ),
    planAus,
    KEINE_AENDERUNGEN,
  );
}

/** Den Plan verwerfen – nur, wenn noch die gesehene Version dasteht. ChurchTools selbst bleibt, wie es ist. */
export async function verwerfePlan(erwartet: number): Promise<SpeicherErgebnis<PlanAenderungen>> {
  const modul = await modulId();
  const kategorie = await kategorieSuchen(port, modul, PLAN_KATEGORIE.kuerzel);
  if (kategorie === null) return { ok: true, daten: null };
  return jetztGeprueft(
    await dokumentEntfernen(port, modul, kategorie, PLAN_ART, erwartet, NUR_ADMIN),
    planAus,
    KEINE_AENDERUNGEN,
  );
}
