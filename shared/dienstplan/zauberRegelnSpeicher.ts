/**
 * **Regeln des Zauberstabs je Dienstgruppe – lesen und speichern** (Z1-1, 15.12.2026). Ein Dokument je Dienstgruppe
 * (`art: 'dienstplaner-zauberstab-<Dienstgruppen-ID>'`, Fassung 1) in der Kategorie „Einstellungen“ – genau nach dem Muster
 * von `abfragenSpeicher.ts`, die Hausregeln (Standard, Lesefehler ≠ kein Wert, kein Wiederholen, Nachlesen) stehen in
 * `einstellungDokument.ts`. Inhalt und Regeln: `zauberRegeln.ts`.
 *
 * **Kein Aufteilen in Teile** (`shared/ct/teile.ts`): `versionierterWert` kennt keine Teile, und ihr Schreibablauf (Version
 * prüfen → schreiben → nachlesen) passt nicht zu mehreren Werten. Stattdessen wird **klein gehalten**: Gespeichert werden
 * nur die Abweichungen je Person, kompakt als `[min, max]`. Wird es trotzdem zu groß, meldet `dokumentSpeichern` `zu-gross`
 * (`MAX_ZEICHEN`) – nichts geht verloren, es wird nur nicht geschrieben (Größen-Test in `zauberRegelnSpeicher.test.ts`).
 */
import type { Dokumentart, SpeicherErgebnis, VersionPort } from '../ct/versionierterWert';
import {
  dokumentStandLesen,
  dokumentStandSpeichern,
  type DokumentStand,
  type EinstellungDokument,
} from './einstellungDokument';
import { standardRegeln, zauberRegelnAus, type ZauberRegeln } from './zauberRegeln';

export const ZAUBER_REGELN_FASSUNG = 1;

/** Die Art des Dokuments einer Dienstgruppe. */
export const zauberRegelnArt = (dienstgruppeId: number): Dokumentart => ({
  art: `dienstplaner-zauberstab-${dienstgruppeId}`,
  fassung: ZAUBER_REGELN_FASSUNG,
});

export const ZAUBER_REGELN_VERWEIGERT =
  'Die Zauberstab-Regeln dürfen nur Planer ändern – und wer in ChurchTools die Kategorie „Dienstplaner: Einstellungen“ bearbeiten darf.';

/** Was beim Lesen herauskommt. `inhalt` gilt **immer** (Standard, wenn nichts Lesbares dasteht). */
export type ZauberRegelnStand = DokumentStand<ZauberRegeln>;

const dokument = (dienstgruppeId: number): EinstellungDokument<ZauberRegeln> => ({
  art: zauberRegelnArt(dienstgruppeId),
  aus: zauberRegelnAus,
  standard: standardRegeln,
  verweigert: ZAUBER_REGELN_VERWEIGERT,
});

/** **Frisch lesen** (Regeln in `einstellungDokument.ts`). */
export const zauberRegelnLesen = (
  p: VersionPort,
  modul: () => Promise<number>,
  dienstgruppeId: number,
): Promise<ZauberRegelnStand> => dokumentStandLesen(dokument(dienstgruppeId), p, modul);

/** **Speichern** (Regeln in `einstellungDokument.ts`): nichts überschreiben, was ein anderer inzwischen gespeichert hat. */
export const zauberRegelnSpeichern = (
  p: VersionPort,
  modul: () => Promise<number>,
  dienstgruppeId: number,
  neu: ZauberRegeln,
  von: { personId: number; name: string },
  erwartet: number | null,
): Promise<SpeicherErgebnis<ZauberRegeln>> =>
  dokumentStandSpeichern(dokument(dienstgruppeId), p, modul, neu, von, erwartet);
