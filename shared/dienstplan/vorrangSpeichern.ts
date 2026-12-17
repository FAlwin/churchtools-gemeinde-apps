/**
 * **Eine Wahl „zuerst / normal / später“ aus dem Zauberstab-Fenster merken** (Z1-3) – der Ablauf als reine Funktion mit
 * Anschluss (Muster `aendereGewollt` in `shared/organigramm/gewollt.ts`), ohne Oberfläche:
 *
 *  1. **Frisch lesen.** Nicht lesbar (Fehler) oder ein Wert in unbekannter Form: **nie schreiben** – der Stand der Einstellungen
 *     (Ziel, Folge, Wörter) ginge sonst womöglich verloren.
 *  2. **Nur diesen einen Termin ändern** (`vorrangSetzen`) und den Rest des frischen Standes unverändert lassen – Ziel, Folge,
 *     Wörter und die Wahlen für die anderen Termine bleiben, wie sie jetzt dastehen.
 *  3. **Mit der frischen Version als `erwartet` speichern.** Hat inzwischen ein anderer gespeichert (`konflikt`), wird dessen
 *     Stand streng geprüft (unlesbar = nichts schreiben), die eigene kleine Änderung darauf gelegt und **genau einmal** erneut
 *     gespeichert. Ein zweiter Konflikt wird gemeldet, nicht weiter versucht.
 *
 * Gilt der Vorrang inzwischen als ausgeschaltet, wird trotzdem gespeichert: Die Wahl bleibt stehen und wirkt wieder, wenn
 * jemand ihn einschaltet – ausgeschaltet hat sie ohnehin keine Wirkung (`vorrangStufe`).
 */
import type { SpeicherErgebnis, SpeicherGrund } from '../ct/versionierterWert';
import { vorrangSetzen, type VorrangTermin } from './vorrang';
import {
  standardRegeln,
  zauberRegelnAus,
  type VorrangStufe,
  type ZauberRegeln,
} from './zauberRegeln';
import type { ZauberRegelnStand } from './zauberRegelnSpeicher';
import { regelnGleich } from './zauberRegelnFormular';

export interface VorrangAnschluss {
  /** **Frisch** lesen (nicht aus einem gemeinsamen Zwischenspeicher). */
  lesen: () => Promise<ZauberRegelnStand>;
  /** Speichern mit der gesehenen Version (`null` = es gab keinen Wert). */
  speichern: (
    neu: ZauberRegeln,
    erwartet: number | null,
  ) => Promise<SpeicherErgebnis<ZauberRegeln>>;
}

export type VorrangErgebnis =
  /** `regeln` = der Stand, der jetzt gespeichert (nachgelesen) dasteht. */
  | { ok: true; regeln: ZauberRegeln }
  /** `unlesbar`: Es steht etwas da, das wir nicht lesen – NICHT überschrieben. */
  | { ok: false; grund: SpeicherGrund | 'unlesbar' };

/** Eine Wahl für einen Termin merken – siehe oben. */
export async function vorrangAendern(
  a: VorrangAnschluss,
  termin: VorrangTermin & { tag: string },
  stufe: VorrangStufe,
  heute: string,
): Promise<VorrangErgebnis> {
  const stand = await a.lesen();
  if (stand.fehler) return { ok: false, grund: stand.fehler };
  if (stand.unlesbar) return { ok: false, grund: 'unlesbar' };
  let basis: { inhalt: ZauberRegeln; version: number | null } = {
    inhalt: stand.inhalt,
    version: stand.gespeichert?.version ?? null,
  };
  for (let versuch = 0; versuch < 2; versuch++) {
    const neu: ZauberRegeln = {
      ...basis.inhalt,
      vorrang: vorrangSetzen(basis.inhalt.vorrang, termin, stufe, heute),
    };
    // Nichts zu ändern (die Wahl gilt schon): nichts schreiben.
    if (regelnGleich(neu, basis.inhalt)) return { ok: true, regeln: basis.inhalt };
    const r = await a.speichern(neu, basis.version);
    if (r.ok) {
      // Ein Erfolgssignal ist kein Beleg – nur was nachgelesen dasteht, zählt.
      return r.daten
        ? { ok: true, regeln: r.daten.inhalt }
        : { ok: false, grund: 'nicht-angekommen' };
    }
    if (r.grund !== 'konflikt' || r.jetzt === undefined) return { ok: false, grund: r.grund };
    if (versuch === 1) return { ok: false, grund: 'konflikt' };
    if (r.jetzt === null) {
      // Der Wert wurde inzwischen gelöscht: auf den Standard legen.
      basis = { inhalt: standardRegeln(), version: null };
      continue;
    }
    const inhalt = zauberRegelnAus(r.jetzt.inhalt);
    if (!inhalt) return { ok: false, grund: 'unlesbar' };
    basis = { inhalt, version: r.jetzt.version };
  }
  return { ok: false, grund: 'konflikt' };
}
