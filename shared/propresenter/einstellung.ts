/**
 * **Der Planer-Schalter „ProPresenter schaltet die Live-Ansicht mit“** (A17-3, Bauplan „A17 – Bau“): ein eigenes Dokument
 * (`art: 'dienstplaner-propresenter'`) in der vorhandenen Kategorie „Einstellungen“ des Dienstplaners – Planer schreiben, die
 * Brücke liest. Ein eigenes Dokument und kein neues Feld im Betriebsart-Dokument: Ein Dienstplaner bis v2.5.0 schreibt dort
 * nur `{ betriebsart }` und würfe ein neues Feld beim Speichern weg.
 *
 * **Ohne Wert gilt „an“** (Entscheidung Alwin 11.12.2026): Wer die Brücke einrichtet, will meist mitschalten; ausschalten geht im
 * Dienstplaner. Aus heißt: Die Brücke schreibt nie den Live-Stand (die bewusste Ausnahme „Steuer-Recht der Brücke“ gilt nur,
 * solange der Schalter an ist). In der Brücke gilt zusätzlich `mitschalten` aus ihrer Einstellungsdatei – beide müssen an sein.
 */
import { z } from 'zod';
import type { Dokumentart } from '../ct/versionierterWert';
import {
  dokumentStandLesen,
  dokumentStandSpeichern,
  type DokumentStand,
  type EinstellungDokument,
} from '../dienstplan/einstellungDokument';
import type { SpeicherErgebnis, VersionPort } from '../ct/versionierterWert';

export const PP_EINSTELLUNG_ART: Dokumentart = { art: 'dienstplaner-propresenter', fassung: 1 };

export interface PpEinstellung {
  /** ProPresenter schaltet die Live-Ansicht mit. */
  mitschalten: boolean;
}

export const STANDARD_PP_EINSTELLUNG: PpEinstellung = { mitschalten: true };

export const PP_EINSTELLUNG_VERWEIGERT =
  'Ob ProPresenter die Live-Ansicht mitschaltet, dürfen nur Planer ändern – und wer in ChurchTools die Kategorie „Einstellungen“ des Dienstplaners bearbeiten darf.';

const schema = z.object({ mitschalten: z.boolean() });

/** Ein gespeicherter Inhalt – `null`, wenn er nicht diese Form hat. */
export function ppEinstellungAus(roh: unknown): PpEinstellung | null {
  const r = schema.safeParse(roh);
  return r.success ? { mitschalten: r.data.mitschalten } : null;
}

const DOKUMENT: EinstellungDokument<PpEinstellung> = {
  art: PP_EINSTELLUNG_ART,
  aus: ppEinstellungAus,
  standard: () => ({ ...STANDARD_PP_EINSTELLUNG }),
  verweigert: PP_EINSTELLUNG_VERWEIGERT,
};

export type PpEinstellungStand = DokumentStand<PpEinstellung>;

export const ppEinstellungLesen = (
  p: VersionPort,
  modul: () => Promise<number>,
): Promise<PpEinstellungStand> => dokumentStandLesen(DOKUMENT, p, modul);

export const ppEinstellungSpeichern = (
  p: VersionPort,
  modul: () => Promise<number>,
  neu: PpEinstellung,
  von: { personId: number; name: string },
  erwartet: number | null,
): Promise<SpeicherErgebnis<PpEinstellung>> =>
  dokumentStandSpeichern(DOKUMENT, p, modul, neu, von, erwartet);
