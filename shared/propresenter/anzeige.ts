/**
 * **Was der Dienstplaner über ProPresenter zeigt** (A17-3, Entwurf `a17-propresenter.html` Teil 2 und 3): aus den Werten der
 * Ablage „ProPresenter“ der Stand des Abschnitts in den Einstellungen (je Rechner: verbunden, pausiert, meldet sich nicht)
 * und der Stand des Bandes „In ProPresenter aktualisieren“ an einem Termin (offen, unterwegs, erledigt, fehlgeschlagen,
 * meldet sich nicht, keine Brücke an diesem Termin).
 *
 * Hier wird **nichts gerechnet, was die Brücke schon weiß**: Die offenen Änderungen stehen so da, wie die Brücke sie in ihr
 * Lebenszeichen geschrieben hat – der Browser baut keinen zweiten Vergleich. „Verbunden“ und der Stand eines Auftrags kommen
 * aus `ablage.ts` (`verbunden`, `auftragStand`). `jetzt` ist immer in der Uhr von ChurchTools (die Brücke schreibt in ihr).
 */
import type { Wert } from '../ct/modulDaten';
import type { PauseGrund } from './abgleich';
import {
  auftragStand,
  auftragVon,
  rechnerListe,
  verbunden,
  type Auftrag,
  type Rechner,
} from './ablage';

/** So lange steht „In ProPresenter aktualisiert“ bzw. „Nicht ausgeführt“ nach der Quittung im Band (ms). */
export const QUITTUNG_ZEIGEN_MS = 10 * 60_000;

/**
 * Ein Auftrag, der älter ist, zählt in der Anzeige nicht mehr (ms) – sonst stünde an einem vergangenen Termin für immer
 * „unterwegs“ oder „meldet sich nicht“. Ein Gottesdienst dauert keine sechs Stunden.
 */
export const AUFTRAG_GILT_MS = 6 * 60 * 60_000;

// ── Abschnitt „ProPresenter“ in den Einstellungen ─────────────────────────────────────────────────────────────────────────

export type RechnerZustand = 'verbunden' | 'pausiert' | 'meldet-sich-nicht';

export interface RechnerAnzeige {
  rechner: Rechner;
  zustand: RechnerZustand;
}

/**
 * **Die Rechner im Abschnitt** – nach Name sortiert. Leere Liste = noch keine Brücke hat sich je gemeldet: Dann ist
 * ProPresenter „nicht eingerichtet“ und der Abschnitt bleibt weg (Entscheidung Alwin 11.12.2026).
 */
export function rechnerAnzeige(werte: readonly Wert[], jetzt: number): RechnerAnzeige[] {
  return rechnerListe(werte)
    .map(({ rechner }) => ({ rechner, zustand: rechnerZustand(rechner, jetzt) }))
    .sort((a, b) => a.rechner.name.localeCompare(b.rechner.name, 'de'));
}

export function rechnerZustand(r: Rechner, jetzt: number): RechnerZustand {
  if (!verbunden(r, jetzt)) return 'meldet-sich-nicht';
  return r.pause.length > 0 ? 'pausiert' : 'verbunden';
}

// ── Band „In ProPresenter aktualisieren“ an einem Termin ──────────────────────────────────────────────────────────────────

export type BandStand =
  /** Nichts zu zeigen. */
  | { art: 'keins' }
  /** Der Abgleich ist pausiert und es wartet etwas – Knopf „In ProPresenter aktualisieren …“. */
  | { art: 'offen'; rechner: Rechner[]; offen: string[]; gruende: PauseGrund[] }
  /** Ein Auftrag liegt, mindestens eine Brücke dieses Termins hat ihn noch nicht quittiert. */
  | { art: 'unterwegs'; auftrag: Auftrag; rechner: Rechner[] }
  /** Alle Brücken dieses Termins haben quittiert, alle erledigt. `zeit` = die späteste Quittung. */
  | { art: 'erledigt'; auftrag: Auftrag; rechner: Rechner[]; zeit: number }
  /** Mindestens eine Brücke hat „fehlgeschlagen“ quittiert. */
  | { art: 'fehlgeschlagen'; auftrag: Auftrag; rechner: Rechner; zeit: number; text: string }
  /** Mindestens eine Brücke dieses Termins meldet sich nicht – der Auftrag bleibt liegen. `seit` = ihr letztes Lebenszeichen. */
  | { art: 'meldet-sich-nicht'; auftrag: Auftrag; rechner: Rechner; seit: number }
  /** Ein Auftrag liegt, aber keine Brücke ist auf diesem Termin – niemand holt ihn ab. */
  | { art: 'keine-bruecke'; auftrag: Auftrag };

/** Die Rechner, die gerade auf diesem Termin sind. */
const aufTermin = (werte: readonly Wert[], terminId: number): Rechner[] =>
  rechnerListe(werte)
    .map((x) => x.rechner)
    .filter((r) => r.termin?.id === terminId);

/** Was eine verbundene, pausierte Brücke dieses Termins als offen meldet – vereinigt, jede Zeile einmal. */
function offenAus(rechner: readonly Rechner[], jetzt: number): BandStand {
  const warten = rechner.filter(
    (r) => verbunden(r, jetzt) && r.pause.length > 0 && r.offen.length > 0,
  );
  if (warten.length === 0) return { art: 'keins' };
  const offen = [...new Set(warten.flatMap((r) => r.offen))];
  const gruende = [...new Set(warten.flatMap((r) => r.pause))];
  return { art: 'offen', rechner: warten, offen, gruende };
}

/**
 * **Der Stand des Bandes an einem Termin.** Liegt ein gültiger Auftrag (jünger als `AUFTRAG_GILT_MS`), gilt sein Stand – über
 * alle Brücken dieses Termins zusammengefasst: fehlgeschlagen vor „meldet sich nicht“ vor unterwegs vor erledigt. Eine Quittung
 * steht `QUITTUNG_ZEIGEN_MS` lang da; meldet eine Brücke inzwischen wieder etwas Offenes, geht „offen“ vor „erledigt“ (die
 * Änderungen sind neu). Ohne Auftrag: „offen“, wenn eine verbundene Brücke pausiert ist und Änderungen meldet.
 */
export function bandStand(werte: readonly Wert[], terminId: number, jetzt: number): BandStand {
  const rechner = aufTermin(werte, terminId);
  const ohneAuftrag = offenAus(rechner, jetzt);
  const a = auftragVon(werte, terminId)?.auftrag;
  if (!a || jetzt - a.zeit > AUFTRAG_GILT_MS) return ohneAuftrag;

  const staende = rechner.flatMap((r) => {
    const s = auftragStand(a, r, jetzt);
    return s ? [{ r, s }] : [];
  });
  if (staende.length === 0) return { art: 'keine-bruecke', auftrag: a };

  const fehl = staende.find((x) => x.s.stand === 'fehlgeschlagen');
  if (fehl?.s.stand === 'fehlgeschlagen') {
    return jetzt - fehl.s.zeit > QUITTUNG_ZEIGEN_MS
      ? ohneAuftrag
      : {
          art: 'fehlgeschlagen',
          auftrag: a,
          rechner: fehl.r,
          zeit: fehl.s.zeit,
          text: fehl.s.text,
        };
  }
  const weg = staende.find((x) => x.s.stand === 'meldet-sich-nicht');
  if (weg?.s.stand === 'meldet-sich-nicht')
    return { art: 'meldet-sich-nicht', auftrag: a, rechner: weg.r, seit: weg.s.seit };
  if (staende.some((x) => x.s.stand === 'unterwegs'))
    return { art: 'unterwegs', auftrag: a, rechner: staende.map((x) => x.r) };

  const zeit = Math.max(...staende.map((x) => (x.s.stand === 'erledigt' ? x.s.zeit : 0)));
  if (ohneAuftrag.art === 'offen' || jetzt - zeit > QUITTUNG_ZEIGEN_MS) return ohneAuftrag;
  return { art: 'erledigt', auftrag: a, rechner: staende.map((x) => x.r), zeit };
}

/** Darf man an diesem Stand einen (neuen) Auftrag geben? Bei „offen“ und nach einem Fehlschlag. */
export const bandKnopf = (s: BandStand): boolean => s.art === 'offen' || s.art === 'fehlgeschlagen';

/** Darf man den liegenden Auftrag zurücknehmen? Solange ihn niemand quittiert hat. */
export const bandZuruecknehmen = (s: BandStand): boolean =>
  s.art === 'unterwegs' || s.art === 'meldet-sich-nicht' || s.art === 'keine-bruecke';
