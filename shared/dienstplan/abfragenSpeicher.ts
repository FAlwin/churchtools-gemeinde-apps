/**
 * **Abfragen und Erinnerungsplan je Dienstgruppe – lesen und speichern** (Bauplan R-1, 25.11.2026). Ein Dokument je
 * Dienstgruppe (`art: 'dienstplaner-abfragen-<Dienstgruppen-ID>'`, Fassung 1) in der vorhandenen Kategorie „Einstellungen“
 * (`EINSTELLUNGEN_KATEGORIE` aus `liveEinstellungen.ts` – keine neue Ablage, keine neuen Rechte). Inhalt und Regeln:
 * `abfragen.ts`.
 *
 * **Nie ins Betriebsart-Dokument schreiben:** Dessen Schema (`einstellungenAus`) wirft fremde Felder beim Speichern weg.
 * Eigene `art` je Dienstgruppe. Lesen und Speichern samt Hausregeln (Standard, Lesefehler, kein Wiederholen) stehen seit
 * A17-3 in `einstellungDokument.ts` – derselbe Baustein trägt den Schalter „ProPresenter schaltet mit“.
 *
 * ChurchTools schützt nur die ganze Kategorie: **Wer eine Abfrage anlegen darf, prüft die Oberfläche** (Planer dieser
 * Dienstgruppe), hier steht nur die Regel für das ChurchTools-Recht an der Kategorie.
 */
import type { SpeicherErgebnis, VersionPort } from '../ct/versionierterWert';
import type { Dokumentart } from '../ct/versionierterWert';
import { abfragenAus, STANDARD_VERFUEGBARKEIT, type AbfragenInhalt } from './abfragen';
import {
  dokumentStandLesen,
  dokumentStandSpeichern,
  type DokumentStand,
  type EinstellungDokument,
} from './einstellungDokument';

export const ABFRAGEN_FASSUNG = 1;

/** Die Art des Dokuments einer Dienstgruppe. */
export const abfragenArt = (dienstgruppeId: number): Dokumentart => ({
  art: `dienstplaner-abfragen-${dienstgruppeId}`,
  fassung: ABFRAGEN_FASSUNG,
});

export const ABFRAGEN_VERWEIGERT =
  'Die Abfragen dürfen nur Planer ändern – und wer in ChurchTools die Kategorie „Einstellungen“ des Dienstplaners bearbeiten darf.';

/** Der Inhalt, wenn nichts Lesbares dasteht: kein eigener Plan (= Standard), keine Abfrage, nicht eingerichtet, Zusagen. */
export const standardInhalt = (): AbfragenInhalt => ({
  plan: null,
  abfragen: [],
  einrichtung: null,
  verfuegbarkeit: STANDARD_VERFUEGBARKEIT,
});

/** Was beim Lesen herauskommt. `inhalt` gilt **immer** (Standard, wenn nichts Lesbares dasteht). */
export type AbfragenStand = DokumentStand<AbfragenInhalt>;

const dokument = (dienstgruppeId: number): EinstellungDokument<AbfragenInhalt> => ({
  art: abfragenArt(dienstgruppeId),
  aus: abfragenAus,
  standard: standardInhalt,
  verweigert: ABFRAGEN_VERWEIGERT,
});

/** **Frisch lesen** (Regeln in `einstellungDokument.ts`). */
export const abfragenLesen = (
  p: VersionPort,
  modul: () => Promise<number>,
  dienstgruppeId: number,
): Promise<AbfragenStand> => dokumentStandLesen(dokument(dienstgruppeId), p, modul);

/**
 * **Speichern** (Regeln in `einstellungDokument.ts`): nichts überschreiben, was ein anderer inzwischen gespeichert hat
 * (`konflikt`); geschrieben wird nur, was `abfragenAus` wieder lesen würde.
 */
export const abfragenSpeichern = (
  p: VersionPort,
  modul: () => Promise<number>,
  dienstgruppeId: number,
  neu: AbfragenInhalt,
  von: { personId: number; name: string },
  erwartet: number | null,
): Promise<SpeicherErgebnis<AbfragenInhalt>> =>
  dokumentStandSpeichern(dokument(dienstgruppeId), p, modul, neu, von, erwartet);
