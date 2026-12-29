/**
 * **Impressum und Datenschutzerklärung in der Fußzeile** (Rückmeldung einer Freizeit, 29.12.2026) – die EINE Stelle für
 * Form, Prüfung und Vorrang der beiden Links.
 *
 * Eingetragen werden sie einmal in den Einstellungen der Gemeinde. Das Formular ist anonym und kann diese nicht lesen;
 * darum schreibt die Erweiterung sie bei jedem Speichern in die Veranstaltung (`gemeindeLinks`, wie die Formular-Adresse,
 * E113). Eine Veranstaltung kann eigene Links haben (`eigeneLinks`, z. B. ein Camp mit eigenem Träger). Beide stehen
 * getrennt: So zieht eine Änderung der Gemeinde nach, ohne einen eigenen Link zu überschreiben. Vorrang je Link einzeln
 * (`linksFuer`). Ältere Formular-Pakete lassen beide Felder weg (zod) und zeigen die Fußzeile ohne Links.
 */
import { z } from 'zod';
import { sichererLink } from '../ct/sichereAdresse';

export interface RechtsLinks {
  impressum?: string;
  datenschutz?: string;
}

/** Die zwei Links in der Reihenfolge der Fußzeile, mit ihrer Beschriftung. */
export const RECHTS_LINKS = [
  ['impressum', 'Impressum'],
  ['datenschutz', 'Datenschutzerklärung'],
] as const satisfies readonly (readonly [keyof RechtsLinks, string])[];

/** Was davon in den Einstellungen einer Veranstaltung steht. */
export interface RechtsLinkAngaben {
  /** Die Links der Gemeinde, beim letzten Speichern übernommen. Fehlt = keine (oder noch nie übernommen). */
  gemeindeLinks?: RechtsLinks;
  /** Eigene Links nur dieser Veranstaltung – gehen vor. Fehlt = keine. */
  eigeneLinks?: RechtsLinks;
}

export const RECHTS_LINK_MAX = 300;

/**
 * **Die Adresse aus einer Eingabe** – `http(s)` mit Rechnername, ohne Zugangsdaten und Leerzeichen; „beispiel.de/impressum“
 * bekommt `https://` davor. `null`, wenn es keine solche Adresse ist.
 */
export function linkAdresseAus(eingabe: unknown): string | null {
  if (typeof eingabe !== 'string') return null;
  const t = eingabe.trim();
  if (!t || /\s/.test(t)) return null;
  const link = sichererLink(/^[a-z][a-z0-9+.-]*:\/\//i.test(t) ? t : `https://${t}`);
  if (!link || link.length > RECHTS_LINK_MAX) return null;
  const u = new URL(link);
  return !u.username && !u.password && u.hostname.includes('.') ? link : null;
}

/** Nur die gültigen Links – leere und kaputte Angaben fallen weg, jede für sich. */
export function linksSauber(roh: unknown): RechtsLinks {
  const x = (typeof roh === 'object' && roh !== null ? roh : {}) as Record<string, unknown>;
  const links: RechtsLinks = {};
  for (const [art] of RECHTS_LINKS) {
    const adresse = linkAdresseAus(x[art]);
    if (adresse) links[art] = adresse;
  }
  return links;
}

const leer = (l: RechtsLinks) => RECHTS_LINKS.every(([art]) => !l[art]);

/** **Welche Links gelten** – je Link: der eigene der Veranstaltung, sonst der der Gemeinde. */
export function linksFuer(e: RechtsLinkAngaben): RechtsLinks {
  return { ...linksSauber(e.gemeindeLinks), ...linksSauber(e.eigeneLinks) };
}

/** Lassen sich diese Eingaben speichern? Leer ist erlaubt, etwas anderes als eine Adresse nicht. */
export function linksGueltig(eingaben: RechtsLinks): boolean {
  return RECHTS_LINKS.every(([art]) => !eingaben[art]?.trim() || linkAdresseAus(eingaben[art]));
}

export function gleicheLinks(a: RechtsLinks, b: RechtsLinks): boolean {
  return RECHTS_LINKS.every(([art]) => a[art] === b[art]);
}

/** Die eigenen Links setzen – ohne Eintrag verschwindet das Feld (hält die Einstellungen kurz). */
export function mitEigenenLinks<T extends RechtsLinkAngaben>(e: T, links: RechtsLinks): T {
  const { eigeneLinks: _alt, ...ohne } = e;
  const neu = linksSauber(links);
  return { ...ohne, ...(leer(neu) ? {} : { eigeneLinks: neu }) } as T;
}

/**
 * **Die Links der Gemeinde in die Veranstaltung übernehmen.** `undefined` heißt „nicht bekannt“ (ChurchTools antwortet nicht,
 * kein Recht, noch nie gespeichert) – dann bleibt, was dort steht. Bekannt und leer heißt: Die Gemeinde hat ihre Links
 * entfernt, also verschwinden sie auch hier.
 */
export function mitGemeindeLinks<T extends RechtsLinkAngaben>(
  e: T,
  gemeinde: RechtsLinks | undefined,
): T {
  if (gemeinde === undefined) return e;
  const { gemeindeLinks: _alt, ...ohne } = e;
  return { ...ohne, ...(leer(gemeinde) ? {} : { gemeindeLinks: gemeinde }) } as T;
}

/**
 * **Zeigt das Formular dieser Veranstaltung noch einen alten Stand?** – die Gemeinde hat ihre Links geändert, und das macht
 * hier einen Unterschied (ein eigener Link überdeckt die Änderung). Nicht bekannt: nein.
 */
export function linksVeraltet(e: RechtsLinkAngaben, gemeinde: RechtsLinks | undefined): boolean {
  return (
    gemeinde !== undefined &&
    !gleicheLinks(linksFuer(e), linksFuer({ ...e, gemeindeLinks: gemeinde }))
  );
}

// Eine kaputte Angabe zählt als „nicht angegeben“, die übrigen Einstellungen bleiben gültig (wie die Formular-Adresse).
const adresse = z
  .string()
  .refine((a) => linkAdresseAus(a) === a)
  .optional()
  .catch(undefined);
const links = z.object({ impressum: adresse, datenschutz: adresse }).optional().catch(undefined);

/** Die Felder für das Schema der Einstellungen (`formular.ts`). */
export const rechtsLinkFelder = { gemeindeLinks: links, eigeneLinks: links };
