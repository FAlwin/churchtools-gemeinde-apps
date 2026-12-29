/**
 * **Was die Gemeinde für „Anmeldungen“ eingestellt hat – nur lesen** (A6-2, #548; seit Paket L, L2 aus
 * `anmeldungen/src/gemeinde.ts` hierher gezogen): Die Seite „Anmelden“ liest die Adresse des öffentlichen Formulars aus
 * demselben Wert (für „Jemand fehlt? Über den Anmelde-Link …“ und den Abmelde-Link in der Mail). Die EINE Stelle für
 * Kürzel, Form und Lesen – das Schreiben bleibt in `anmeldungen/src/gemeinde.ts`.
 */
import {
  inhaltAus,
  istDauerhaftLeer,
  kategorieSuchen,
  werteLesen,
  type ModulPort,
  type Wert,
} from '@shared/ct/modulDaten';
import { EINSTELLUNGEN_KATEGORIE } from '@shared/anmeldung/einstellungenKategorie';
import { formularAdresseAus } from '@shared/anmeldung/oeffentlich';
import { linksSauber, type RechtsLinks } from '@shared/anmeldung/rechtsLinks';
import { STANDARD_ZAHLARTEN, zahlartenSauber } from '@shared/anmeldung/zahlung';
import { vorgabenVollstaendig, type NeuePersonVorgaben } from '@shared/anmeldung/vorbereiten';

export const KATEGORIE_KUERZEL = EINSTELLUNGEN_KATEGORIE.kuerzel;
export const ART = 'anmeldungen-einstellungen';
export const FASSUNG = 1;

export interface Ablage {
  art: typeof ART;
  fassung: typeof FASSUNG;
  neuePersonen?: NeuePersonVorgaben | null;
  formularAdresse?: string | null;
  zahlarten?: unknown[];
  /** Paket L, L4 (E115): Nummer der Einladungsgruppe „Zugang zu ChurchTools“ – fehlt, solange nicht eingerichtet. */
  einladungGruppe?: number | null;
  /** Impressum und Datenschutzerklärung – fehlt, solange niemand die Einstellungen damit gespeichert hat. */
  links?: RechtsLinks;
}

/** Was eine Gemeinde eingestellt hat – jeder Teil einzeln geprüft, Ungültiges zählt als „nicht eingestellt“. */
export interface GemeindeEinstellungen {
  neuePersonen: NeuePersonVorgaben | null;
  formularAdresse: string | null;
  /** Nie leer – ohne gespeicherte Liste die Standardliste. */
  zahlarten: string[];
  /** Die Einladungsgruppe „Zugang zu ChurchTools“ (L4) – `null`/fehlt: nicht eingerichtet. */
  einladungGruppe?: number | null;
  /** Links für die Fußzeile. Fehlt = nicht bekannt (nie gespeichert, kein Recht); leer = bewusst keine. */
  links?: RechtsLinks;
}

const standardZahlarten = () => [...STANDARD_ZAHLARTEN];

/** Gespeicherte Zahlarten – fehlen sie oder ist die Liste leer, gilt die Standardliste. */
function zahlartenAus(roh: unknown): string[] {
  const z = Array.isArray(roh) ? zahlartenSauber(roh) : [];
  return z.length ? z : standardZahlarten();
}

export function ablageAus(w: Wert): GemeindeEinstellungen | null {
  const a = inhaltAus<Ablage>(w, ART, FASSUNG);
  if (!a) return null;
  return {
    neuePersonen: vorgabenVollstaendig(a.neuePersonen) ? a.neuePersonen : null,
    formularAdresse:
      typeof a.formularAdresse === 'string' ? formularAdresseAus(a.formularAdresse) : null,
    zahlarten: zahlartenAus(a.zahlarten),
    einladungGruppe:
      typeof a.einladungGruppe === 'number' &&
      Number.isInteger(a.einladungGruppe) &&
      a.einladungGruppe > 0
        ? a.einladungGruppe
        : null,
    ...(a.links ? { links: linksSauber(a.links) } : {}),
  };
}

/** Unser Wert – bei mehreren (zwei gleichzeitige erste Speichervorgänge) der älteste. */
export function unserWert(werte: Wert[]): Wert | null {
  return [...werte].sort((a, b) => a.id - b.id).find((w) => ablageAus(w) !== null) ?? null;
}

export const NICHTS = (): GemeindeEinstellungen => ({
  neuePersonen: null,
  formularAdresse: null,
  zahlarten: standardZahlarten(),
  einladungGruppe: null,
});

/**
 * Was gespeichert ist – „nichts“, wenn es keine Einstellungen gibt oder man sie nicht sehen darf. `modul`: die Nummer
 * des Moduls „Anmeldungen“ (die Erweiterung selbst über ihr Kürzel, die Seite „Anmelden“ über `anmeldungen`).
 */
export async function gemeindeEinstellungenLesen(
  port: ModulPort,
  modul: () => Promise<number>,
): Promise<GemeindeEinstellungen> {
  try {
    const nr = await modul();
    const kategorie = await kategorieSuchen(port, nr, KATEGORIE_KUERZEL);
    if (kategorie === null) return NICHTS();
    const w = unserWert(await werteLesen(port, nr, kategorie));
    return w ? ablageAus(w)! : NICHTS();
  } catch (e) {
    if (istDauerhaftLeer(port, e)) return NICHTS();
    throw e;
  }
}
