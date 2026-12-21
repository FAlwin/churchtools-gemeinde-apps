import type { Breite } from '@shared/dienstplan/fenster';
import type { TerminAus } from '@shared/dienstplan/termine';
import { AB_HEUTE, NAECHSTE_3, zeitraumAus, type Zeitraum } from '@shared/ct/zeitraum';
import { kalenderIdsAus } from '@shared/ct/kalenderFilter';
import type { PlanAus } from '@shared/dienstplan/planFilter';
import { leseImGeraet, merkeImGeraet, texte, zahlen } from '@ui/bedienung/geraet';

/**
 * Die drei Ansichten in Planen: `matrix`, das Raster der Personen (`raster`, Wunsch 5) und „Auswertung“ (`werWieOft` – sie hieß
 * bis Z6, 16.12.2026, „Wer wie oft?“; der gemerkte Wert bleibt).
 * **Bis zum 16.11.2026 hieß „Wer wie oft?“ `'personen'`** – der Name gehört jetzt nicht mehr dazu (er wäre mit dem neuen
 * Knopf „Personen“ verwechselbar); ein so gemerkter Wert wird beim Lesen zu `werWieOft` (`unteransichtAus`).
 */
export type Unteransicht = 'matrix' | 'raster' | 'werWieOft';

/** Die gemerkte Ansicht lesen – auch den alten Wert `'personen'` (= „Wer wie oft?“), sonst wechselte ein Gerät still die Ansicht. */
export function unteransichtAus(roh: unknown): Unteransicht {
  if (roh === 'raster') return 'raster';
  if (roh === 'werWieOft' || roh === 'personen') return 'werWieOft';
  return 'matrix';
}

/**
 * **Wie die Matrix aussieht** (Bauplan E3-5): Spaltenbreite, Unteransicht und Filter – im Gerät gemerkt
 * (Bauplan §3.3, wie im Entwurf `dienstplaner:breite`).
 */
export interface PlanenAnsicht {
  breite: Breite;
  unteransicht: Unteransicht;
  /** Zugeklappte bzw. ausgeblendete Gruppen (Schlüssel wie in `Planen.tsx`). */
  ausgeblendeteGruppen: string[];
  /**
   * Einzeln ausgeblendete Dienste (IDs, Wunsch 10) – gilt wie die Gruppen für Matrix und „Personen“. Gemerkte Werte aus
   * der Zeit davor haben das Feld nicht: dann ist nichts einzeln ausgeblendet.
   */
  ausgeblendeteDienste: number[];
  /**
   * Die Dienste, deren **neue** Entwürfe gleich „direkt“ beginnen (P2m, Vorgabe „Anfrage | direkt“ je Dienst; IDs). Alle
   * anderen beginnen als Anfrage. Gemerkt je Gerät wie der Rest hier – gemerkte Werte aus der Zeit davor haben das Feld
   * nicht: dann ist nichts direkt. Gelesen wird sie über `modusFuerDienst`.
   */
  direktDienste: number[];
  /** Ausgeblendete Veranstaltungsarten (wie in der Termine-Liste). */
  ausgeblendeteArten: string[];
  /** Ausgeblendete Kalender (IDs, Wunsch 6) – wie in der Termine-Liste. */
  ausgeblendeteKalender: number[];
  /** Ab heute, ein Monat oder ein eigener Zeitraum (Zeitraum-Knopf, 14.10.2026) – der Matrix. */
  zeitraum: Zeitraum;
  /**
   * Der Zeitraum der „Auswertung“ – eigener, getrennt von der Matrix (E9-3). Ohne Wahl die **nächsten** 3 Monate (Z6, Alwin
   * 16.12.2026: Verfügbarkeit gibt es nur für kommende Termine). Das alte Feld `zeitraumWer` („letzte 3 Monate“) liest niemand
   * mehr: Es stand auf jedem Gerät, auch ohne dass jemand gewählt hatte – die neue Vorgabe käme sonst nirgends an.
   */
  zeitraumAuswertung: Zeitraum;
  auswertung: AuswertungAnsicht;
  /** Die Gruppe „Ablauf“ zugeklappt (E6-6a, Alwin 28.10.2026: auf dem Gerät merken – lange Abläufe schieben die Dienste weit nach unten). */
  ablaufZu: boolean;
  /** Die Gruppe „Infos & Dateien“ zugeklappt (T1b) – gemerkt wie „Ablauf“. */
  infosZu: boolean;
}

/** „Alle Gruppen zusammen“ – kein Gruppenschlüssel (Zahl oder `ohne`) heißt so. */
export const ALLE_GRUPPEN = 'alle';

/**
 * Was die Auswertung auswertet – Unterreiter „Dienste · Dauer der Ablaufpunkte“ oben (Alwin 21.12.2026: in der Überschrift zwischen den Gruppen war
 * „Dauer der Ablaufpunkte“ schwer zu finden).
 */
export type AuswertungArt = 'dienste' | 'ablauf';

/** Was die „Auswertung“ zeigt (Z6) – die Haken stehen im Filter unter „Anzeige“. */
export interface AuswertungAnsicht {
  /** „Dienste“ (Einsätze je Gruppe) oder „Dauer der Ablaufpunkte“. */
  art: AuswertungArt;
  /** Gruppenschlüssel oder `ALLE_GRUPPEN`; `null`: die erste gezeigte, die man plant. */
  gruppe: string | null;
  /** Nur zählen, was in ChurchTools steht. */
  ohneEntwuerfe: boolean;
  pausierte: boolean;
  /** Mehrere Dienste am selben Tag als einen zählen. */
  alsTage: boolean;
}

const VORGABE_AUSWERTUNG: AuswertungAnsicht = {
  art: 'dienste',
  gruppe: null,
  ohneEntwuerfe: false,
  pausierte: false,
  alsTage: false,
};

function auswertungAus(roh: unknown): AuswertungAnsicht {
  if (!roh || typeof roh !== 'object') return VORGABE_AUSWERTUNG;
  const a = roh as Record<string, unknown>;
  // Bis zum Umschalter (21.12.2026, nur in einer Test-ZIP) stand „Dauer der Ablaufpunkte“ als Gruppe `dauer` in der Überschrift.
  const alteDauer = a.gruppe === 'dauer';
  return {
    art: a.art === 'ablauf' || alteDauer ? 'ablauf' : 'dienste',
    gruppe: typeof a.gruppe === 'string' && !alteDauer ? a.gruppe : null,
    ohneEntwuerfe: a.ohneEntwuerfe === true,
    pausierte: a.pausierte === true,
    alsTage: a.alsTage === true,
  };
}

const SCHLUESSEL = 'dienstplaner.planen.ansicht';

export const VORGABE_ANSICHT: PlanenAnsicht = {
  breite: 'schmal',
  unteransicht: 'matrix',
  ausgeblendeteGruppen: [],
  ausgeblendeteDienste: [],
  direktDienste: [],
  ausgeblendeteArten: [],
  ausgeblendeteKalender: [],
  zeitraum: AB_HEUTE,
  zeitraumAuswertung: NAECHSTE_3,
  auswertung: VORGABE_AUSWERTUNG,
  ablaufZu: false,
  infosZu: false,
};

export function leseAnsicht(): PlanenAnsicht {
  return leseImGeraet(SCHLUESSEL, VORGABE_ANSICHT, (roh) => {
    if (!roh || typeof roh !== 'object') return VORGABE_ANSICHT;
    const a = roh as Record<string, unknown>;
    return {
      // Bis 29.10.2026 S/M/L: S und M werden „schmal“, L wird „breit“.
      breite: a.breite === 'breit' || a.breite === 'l' ? 'breit' : 'schmal',
      unteransicht: unteransichtAus(a.unteransicht),
      ausgeblendeteGruppen: texte(a.ausgeblendeteGruppen),
      ausgeblendeteDienste: [...new Set(zahlen(a.ausgeblendeteDienste))],
      direktDienste: [...new Set(zahlen(a.direktDienste))],
      ausgeblendeteArten: texte(a.ausgeblendeteArten),
      ausgeblendeteKalender: kalenderIdsAus(a.ausgeblendeteKalender),
      zeitraum: zeitraumAus(a.zeitraum),
      zeitraumAuswertung: zeitraumAus(a.zeitraumAuswertung, NAECHSTE_3),
      auswertung: auswertungAus(a.auswertung),
      ablaufZu: a.ablaufZu === true,
      infosZu: a.infosZu === true,
    };
  });
}

/** Was der Filter der Matrix ausblendet – für `terminFilter` (Wunsch 6). */
export function ansichtAus(a: PlanenAnsicht): TerminAus {
  return { kalender: a.ausgeblendeteKalender, arten: a.ausgeblendeteArten };
}

/** Was der Filter von Gruppen und Diensten ausblendet – für `gezeigteGruppen` und das Filter-Menü. */
export const gruppenAus = (a: PlanenAnsicht): PlanAus => ({
  gruppen: a.ausgeblendeteGruppen,
  dienste: a.ausgeblendeteDienste,
});

export function merkeAnsicht(a: PlanenAnsicht): void {
  merkeImGeraet(SCHLUESSEL, a);
}
