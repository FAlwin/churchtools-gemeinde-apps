/**
 * **E-Mail-Vorlage der Gemeinde für unsere Mails** (G3) – die Regeln, ohne Netz. ChurchTools legt den Rahmen der Vorlage um
 * unseren Text (`actionData.templateId` am Mail-Schritt); der Text landet an der Stelle `{{body}}`.
 *
 * Gemessen 30.12.2026 (`messung-g3`): Ohne `{{body}}` fehlt unser **ganzer** Text. Ein Schritt, der ohne `templateId`
 * geschrieben wird, verliert die Vorlage. Eine unbekannte Vorlage ergibt 404, und nichts ist geändert. Ohne das Recht
 * `use church html templates` ist die Liste leer (200) und der Quelltext 403 – das heißt nicht „gibt es nicht“.
 */

/** Steht in der Vorlage die Stelle, an die unser Text kommt? */
export const hatTextstelle = (html: string): boolean => /\{\{\{?\s*body\s*\}?\}\}/.test(html);

/** Was sich über eine Vorlage sagen lässt: benutzbar, gelöscht, ohne Stelle für den Text oder für uns nicht zu sehen. */
export type VorlagenLage = 'da' | 'weg' | 'ohneText' | 'unsichtbar';

/** Warum die gewollte Vorlage gerade nicht an den Mails hängt. */
export type VorlagenHinweis = Exclude<VorlagenLage, 'da'>;

/** Ein Schritt, soweit die Vorlage daran abzulesen ist. */
interface SchrittMitVorlage {
  actionKey: string;
  actionData?: { templateId?: unknown } | null;
}

/** Die Vorlage je Mail-Schritt, `null` = keine. */
export const vorlagenAus = (schritte: readonly SchrittMitVorlage[]): (number | null)[] =>
  schritte
    .filter((s) => s.actionKey === 'send-member-email')
    .map((s) => Number(s.actionData?.templateId) || null);

/**
 * **Welche Vorlage soll es sein?** `gewaehlt` ist die Wahl aus den Einstellungen, `null` heißt ausdrücklich „ohne“. Hat bei
 * uns noch niemand gewählt (`undefined`), gilt, was jemand in ChurchTools von Hand angehängt hat – übernehmen statt
 * entfernen. Sie gilt für alle unsere Mails.
 */
export function gewollteVorlage(
  gewaehlt: number | null | undefined,
  haengen: readonly (number | null)[],
): number | null {
  return gewaehlt !== undefined ? gewaehlt : (haengen.find((x) => x !== null) ?? null);
}

/**
 * **Was in die Mail-Schritte kommt.** Lieber eine Mail ohne Rahmen als keine Mail oder eine ohne Text: Eine gelöschte Vorlage
 * und eine ohne Textstelle bleiben weg, mit Hinweis. Wer die Vorlage nicht sehen darf, ändert nichts daran, was hängt – so
 * geht sie nie still verloren; angehängt wird sie, sobald jemand mit dem Recht die Veranstaltung öffnet.
 */
export function vorlageEntscheiden(
  gewollt: number | null,
  lage: VorlagenLage,
  haengen: readonly (number | null)[],
): { vorlage: number | null; hinweis: VorlagenHinweis | null } {
  if (gewollt === null || lage === 'da') return { vorlage: gewollt, hinweis: null };
  if (lage !== 'unsichtbar') return { vorlage: null, hinweis: lage };
  return {
    vorlage: haengen.includes(gewollt) ? gewollt : (haengen.find((x) => x !== null) ?? null),
    hinweis: haengen.length && haengen.every((x) => x === gewollt) ? null : lage,
  };
}

/** Der Hinweis in Worten – auf der Karte „Mails“ und nach dem Speichern. */
export const VORLAGEN_HINWEIS: Record<VorlagenHinweis, string> = {
  weg: 'Die gewählte E-Mail-Vorlage gibt es in ChurchTools nicht mehr. Die Mails gehen ohne sie raus. Bitte unter „Mails“ eine andere wählen.',
  ohneText:
    'In der gewählten E-Mail-Vorlage fehlt die Stelle für euren Text ({{body}}). Die Mails gehen ohne sie raus.',
  unsichtbar:
    'Die gewählte E-Mail-Vorlage ist noch nicht an allen Mails. Sie kommt dazu, sobald jemand diese Seite öffnet, der in ChurchTools E-Mail-Vorlagen der Gemeinde benutzen darf.',
};
