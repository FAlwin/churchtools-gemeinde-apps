/**
 * **Die Zeilen der Live-Liste – EINE Regel für die Live-Ansicht und die Bühne „Ablauf“** (A17-4b, Alwin 14.12.2026). Vorher standen
 * `dauerText`, `infosVon`, die Beginn-Grenze, die Überschriften-Bänder und „erledigt/aktuell“ je Zeile nur in
 * `dienstplaner/src/LiveAnsicht.tsx`; der Monitor am Bühnenrand hätte sie nachbauen müssen – und genau dort laufen zwei Kopien
 * auseinander. Diese Datei rechnet nur (kein React, keine Uhr): aus den Punkten von ChurchTools, der Lage und den Dauern die Zeilen,
 * die eine Fläche zeigt. Wie sie aussehen, bleibt Sache der Fläche.
 */
import type { InfoGruppe } from '../types/index';
import type { AblaufZeile } from './ablaufZeile';
import { planDauerText, restText, type LiveLage, type LivePunkt } from './liveAgenda';
import type { PunktDauer } from './liveVerlauf';
import type { CtAgendaItem } from './typen';

/** Eine Info einer Dienstgruppe unter einem Punkt. */
export interface ZeilenInfo {
  id: number;
  gruppe: string;
  text: string;
}

/** Die Dauer eines Punkts als Text; `plan` = die geplante Dauer (wird grau gezeigt). */
export interface DauerAnzeige {
  text: string;
  plan: boolean;
}

export type LiveZeile =
  | {
      /** Die Linie „Beginn“ an der Grenze `isBeforeEvent` (nur Anzeige – gezählt wird exakt wie in ChurchTools). */
      art: 'beginn';
      id: string;
      beginn: string;
    }
  | { art: 'band'; id: string; titel: string }
  | {
      art: 'punkt';
      id: number;
      /** Die Uhrzeit, wie ChurchTools sie rechnet („10:10“); `''` ohne. */
      zeit: string;
      titel: string;
      wer: string;
      erledigt: boolean;
      weggelassen: boolean;
      /** Der Punkt unter „Jetzt“. */
      aktuell: boolean;
      /** Infos der gezeigten Dienstgruppen – bei erledigten und weggelassenen Punkten keine (A16). */
      infos: ZeilenInfo[];
      dauer: PunktDauer | undefined;
    };

/**
 * **Dauer eines Punkts** (Alwin 07.12.2026): geplant „5 Min“ (grau), beim Laufen „3:10 / 5 Min“, erledigt die gelaufene Zeit
 * „6:12“. Weggelassen steht „weggelassen“; Lieder ohne Dauer bleiben leer.
 */
export function dauerTextAus(d: PunktDauer | undefined, weggelassen: boolean): DauerAnzeige {
  if (!d) return { text: weggelassen ? 'weggelassen' : '', plan: false };
  if (d.art === 'plan')
    return d.planSek > 0
      ? { text: planDauerText(d.planSek), plan: true }
      : { text: '', plan: false };
  if (d.art === 'laeuft')
    return {
      text:
        d.planSek > 0
          ? `${restText(d.gelaufenSek)} / ${planDauerText(d.planSek)}`
          : restText(d.gelaufenSek),
      plan: false,
    };
  return { text: restText(d.gelaufenSek), plan: false };
}

/** Die Infos einer Zeile in den gezeigten Dienstgruppen – mit Text, in der Reihenfolge der Gruppen. */
export function infosAus(
  zeile: AblaufZeile | null | undefined,
  gruppen: readonly InfoGruppe[],
): ZeilenInfo[] {
  return gruppen.flatMap((g) => {
    const text = zeile?.infos?.find((i) => i.gruppeId === g.id)?.text;
    return text ? [{ id: g.id, gruppe: g.name, text }] : [];
  });
}

export interface LiveZeilenEingabe {
  /** Die Punkte wie von ChurchTools (mit Überschriften). */
  items: readonly CtAgendaItem[];
  /** Die Live-Liste (`liveListe`). */
  liste: readonly LivePunkt[];
  /** Die Lage (aus `liveSicht`) – daraus „erledigt“. */
  lage: LiveLage;
  /** Der Punkt unter „Jetzt“ (`liveSicht.jetztPunkt`). */
  jetztPunkt: LivePunkt | null;
  /** Die Zeile des Ablaufs zu einem Punkt (Zeit, Infos) – `undefined`, wenn es keine gibt. */
  zeile: (id: number) => AblaufZeile | undefined;
  /** Der gezeigte Titel (mit Lied) und die Zuständigen eines Punkts. */
  titel: (p: LivePunkt) => string;
  wer: (p: LivePunkt) => string;
  /** Die Gruppen, deren Infos gezeigt werden – leer = keine Infos. */
  infoGruppen: readonly InfoGruppe[];
  dauern: ReadonlyMap<number, PunktDauer>;
  /** „10:00“ – steht an der Linie „Beginn“. */
  beginn: string;
}

/**
 * Die Zeilen der Liste in der Reihenfolge des Ablaufs: Überschriften als Bänder, die Linie „Beginn“ vor der ersten Zeile nach dem
 * Vorlauf (`isBeforeEvent` wechselt von ja auf nein) und je Punkt alles, was eine Zeile zeigt.
 */
export function liveZeilen(e: LiveZeilenEingabe): LiveZeile[] {
  const indexVon = new Map(e.liste.map((p, i) => [p.id, i]));
  const index = e.jetztPunkt ? e.liste.indexOf(e.jetztPunkt) : -1;
  const aus: LiveZeile[] = [];
  e.items.forEach((item, n) => {
    const grenze: LiveZeile | null =
      n > 0 && e.items[n - 1].isBeforeEvent === true && item.isBeforeEvent !== true
        ? { art: 'beginn', id: `beginn-${item.id}`, beginn: e.beginn }
        : null;
    // Überschriften nur anzeigen – dieselbe Prüfung wie in `liveListe`, damit beides zusammenpasst.
    if (item.type === 'header') {
      if (grenze) aus.push(grenze);
      aus.push({ art: 'band', id: `band-${item.id}`, titel: item.title });
      return;
    }
    const i = indexVon.get(item.id) ?? -1;
    const p = e.liste[i];
    if (!p) return;
    const erledigt = e.lage.art === 'ende' || (e.lage.art === 'laeuft' && i < e.lage.stelle - 1);
    const z = e.zeile(p.id);
    if (grenze) aus.push(grenze);
    aus.push({
      art: 'punkt',
      id: p.id,
      zeit: z?.time ?? '',
      titel: e.titel(p),
      wer: e.wer(p),
      erledigt,
      weggelassen: p.weggelassen,
      aktuell: i === index,
      infos: erledigt || p.weggelassen ? [] : infosAus(z, e.infoGruppen),
      dauer: e.dauern.get(p.id),
    });
  });
  return aus;
}
