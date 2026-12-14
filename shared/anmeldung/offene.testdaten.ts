/**
 * **Testdaten zur Seite „Anmelden“** – gemeinsam für `offene.test.ts` und die Tests in `anmelden/src`. Die Beschreibung
 * entsteht mit `einstellungenAlsText` (wie im Betrieb), die Person mit der Form, die an der Test-Instanz gemessen wurde
 * (Messung L1: `signUpPersons[].person.{title, domainIdentifier}` + `status`).
 */
import { einstellungenAlsText, type OeffentlicheEinstellungen } from './formular';
import type { AnmeldeGruppeRoh } from './offene';
import { neueEinstellungen } from './vorlagen';

/** Die Beschreibung einer Gruppe der Erweiterung – mit Termin (`beginn` = `JJJJ-MM-TTThh:mm`) oder ohne. */
export function beschreibungMit(
  termin: { beginn: string; ende?: string | null; ort?: string } | null,
  mehr: Partial<OeffentlicheEinstellungen> = {},
): string {
  return einstellungenAlsText({
    ...neueEinstellungen('einfach'),
    ...mehr,
    termin: termin
      ? { beginn: termin.beginn, ende: termin.ende ?? null, ort: termin.ort ?? '', terminId: null }
      : null,
  });
}

/** Eine Person in `signUpPersons`. */
export const signUpPerson = (id: number, name: string, status: string, formData?: unknown) => ({
  person: { title: name, domainType: 'person', domainIdentifier: String(id) },
  status,
  ...(formData === undefined ? {} : { formData }),
});

/** Was `GET /publicgroups/{id}` im Login liefert (soweit die Seite es liest). */
export function publicGroup(
  name: string,
  note: string | null,
  signUpPersons: unknown[] = [],
  /** Zielgruppe und Altersgruppen, wie CT sie in `information` nennt (L3). */
  fuerWen: { targetGroup?: unknown; ageGroups?: unknown } = {},
): AnmeldeGruppeRoh {
  return { name, information: { note, ...fuerWen }, canSignUp: true, signUpPersons };
}
