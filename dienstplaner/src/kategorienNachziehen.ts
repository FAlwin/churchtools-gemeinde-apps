/**
 * **Die Namen der Kategorien beim Start nachziehen** (Bauplan Z-K, 14.12.2026): Vorhandene Kategorien heißen noch „Einstellungen“,
 * „Entwürfe Technik“ …; die App nennt sie jetzt „Dienstplaner: …“ (`kategorieNamen.ts`). Wer in ChurchTools das Recht hat, sie
 * umzubenennen (`edit custom category`), zieht den Namen beim Öffnen einmal nach – alle anderen merken nichts davon.
 *
 * Die Regeln stehen in `kategorieNamenNachziehen` (`shared/ct/modulDaten.ts`): leise, nie ein Schreiben nach einem Lesefehler,
 * nie ein Wiederholen, nie ein Fehler für den Start. Hier nur: **welche** Kategorien gemeint sind – die drei festen und je
 * Dienstgruppe „Entwürfe“ und „Antworten“ – und **einmal je Seite**.
 */
import { kategorieNamenNachziehen, type KategorieAngabe } from '@shared/ct/modulDaten';
import { EINSTELLUNGEN_KATEGORIE } from '@shared/dienstplan/liveEinstellungen';
import { VERLAUF_KATEGORIE } from '@shared/dienstplan/liveVerlaufSpeicher';
import { PP_KATEGORIE } from '@shared/propresenter/ablage';
import { schublade } from '@shared/dienstplan/entwuerfe';
import { antwortenSchublade } from '@shared/dienstplan/verfuegbarkeit';
import { modulId, port } from './ladeEntwuerfe';
import type { Start } from './start';

/** Alle Kategorien des Dienstplaners mit dem Namen, den sie heute haben sollen. */
export function sollKategorien(start: Pick<Start, 'dienstgruppen'>): KategorieAngabe[] {
  return [
    EINSTELLUNGEN_KATEGORIE,
    VERLAUF_KATEGORIE,
    PP_KATEGORIE,
    ...start.dienstgruppen.flatMap((g) => [schublade(g), antwortenSchublade(g)]),
  ];
}

let versucht = false;

/** Nur für Tests. */
export function _vergissNachziehen(): void {
  versucht = false;
}

/**
 * Einmal je Seite (ein erneutes Laden des Starts versucht es nicht noch einmal – ein Fehlschlag wird nie wiederholt).
 * Ohne das Recht an irgendeiner Kategorie geschieht gar nichts, nicht einmal eine Anfrage. Wirft nie.
 */
export async function kategorienNachziehen(start: Start): Promise<void> {
  const darf = start.kategorienUmbenennen ?? [];
  if (versucht || !darf.length) return;
  versucht = true;
  try {
    await kategorieNamenNachziehen(port, await modulId(), sollKategorien(start), darf);
  } catch {
    // Modul nicht gefunden o. Ä.: bleibt beim alten Namen – nichts, was den Start etwas angeht.
  }
}
