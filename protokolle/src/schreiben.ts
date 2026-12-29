/**
 * **Schreiben am Protokoll** (Bauplan Protokolle S4-1, 3.3) – Sperre nehmen, speichern, übernehmen, freigeben. Die
 * Regeln stehen in `@shared/protokolle/speicher` (`schreibLage`, `sperreLage`, `teileBauen`, `dokumentAusTeilen`); hier
 * wird nur bei ChurchTools gelesen und geschrieben.
 *
 * Der Erweiterungs-Speicher kennt **keine Versionen** (zwei gleichzeitige `PUT` – einer geht still verloren, gemessen
 * beim Dienstplaner). Deshalb gilt bei jedem Schritt:
 * - **vorher frisch lesen** und mit `schreibLage` prüfen – fremde Sperre, inzwischen anderer Stand oder freigegeben →
 *   nichts schreiben, sondern melden;
 * - **nachher nachlesen** – ein `201` ist kein Beleg (Lehre vom 11.08.2026); fehlt etwas, wird geworfen;
 * - Das Dokument liegt in Teilen; die Reihenfolge beim Schreiben steht in `@shared/ct/teileSpeichern`.
 *
 * **Vorübergehend ist nicht ungültig:** Jeder Fehler beim Lesen oder Schreiben wird geworfen; der Editor behält seinen
 * Text und versucht es erneut.
 */
import { werteLesen, wertAendern } from '@shared/ct/modulDaten';
import { teileSpeichern } from '@shared/ct/teileSpeichern';
import type { Block } from '@shared/protokolle/dokument';
import {
  dokumentAusTeilen,
  dokumentDerSitzung,
  schreibLage,
  sitzungAusWerten,
  sperreLage,
  sperreVon,
  teileBauen,
  type ProtokollKopf,
  type Schreiber,
  type Sperre,
} from '@shared/protokolle/speicher';
import { festePunkteLoesen } from '@shared/protokolle/festePunkte';
import { freigegebenerKopf, zurueckgenommenerKopf, type Wer } from '@shared/protokolle/freigabe';
import { ApiError, NichtUebernommen } from '@ui/ct/fehler';
import { modulPort } from '@ui/ct/modulPort';

/** Wo das Protokoll liegt. */
export interface ProtokollOrt {
  modul: number;
  /** Kategorie „Protokolle“ der Gruppe. */
  kategorie: number;
  sitzung: string;
}

/** Warum nicht geschrieben wurde – `schreibLage` ohne `ok`, bei `gesperrt` mit der fremden Sperre. */
export type Abgewiesen =
  | { art: 'weg' }
  | { art: 'fest' }
  | { art: 'veraendert' }
  | { art: 'gesperrt'; sperre: Sperre };

export type SchreibErgebnis = { art: 'ok'; kopf: ProtokollKopf } | Abgewiesen;

const VERWEIGERT = 'Du darfst dieses Protokoll nicht bearbeiten.';

async function frisch(ort: ProtokollOrt) {
  return sitzungAusWerten(await werteLesen(modulPort, ort.modul, ort.kategorie), ort.sitzung);
}

type Frisch = Awaited<ReturnType<typeof frisch>>;

/** Die Abweisung zu einem frisch gelesenen Stand – `null`, wenn geschrieben werden darf. */
function abweisung(f: Frisch, ich: Schreiber, basisStand: string, jetzt: Date): Abgewiesen | null {
  const lage = schreibLage(f.kopf?.inhalt ?? null, ich, basisStand, jetzt);
  if (lage === 'ok') return null;
  if (lage === 'gesperrt') return { art: 'gesperrt', sperre: f.kopf!.inhalt.sperre! };
  return { art: lage };
}

/** Kopf schreiben – immer auf dem frisch gelesenen, damit Felder, die wir nicht kennen, erhalten bleiben. */
async function kopfSchreiben(ort: ProtokollOrt, id: number, kopf: ProtokollKopf): Promise<void> {
  await wertAendern(modulPort, ort.modul, ort.kategorie, id, JSON.stringify(kopf), VERWEIGERT);
}

/** Nach dem Schreiben der Sperre: Steht sie da? Hat in der Zwischenzeit jemand anderes sie genommen → abgewiesen. */
function sperrePruefen(f: Frisch, ich: Schreiber, jetzt: Date): SchreibErgebnis {
  const kopf = f.kopf?.inhalt;
  if (!kopf) return { art: 'weg' };
  if (sperreLage(kopf.sperre, ich, jetzt) === 'meine') return { art: 'ok', kopf };
  if (kopf.sperre) return { art: 'gesperrt', sperre: kopf.sperre };
  throw new NichtUebernommen('die Schreibsperre');
}

/**
 * **Das Protokoll frisch lesen** – zum Öffnen im Editor und zum Mitlesen. `dokument` ist `null`, solange keins da ist
 * (geplant) oder gerade nicht vollständig lesbar.
 */
export async function protokollLesen(
  ort: ProtokollOrt,
): Promise<{ kopf: ProtokollKopf | null; dokument: Block[] | null }> {
  const f = await frisch(ort);
  const kopf = f.kopf?.inhalt ?? null;
  return {
    kopf,
    dokument: dokumentDerSitzung(
      kopf,
      f.teile.map((t) => t.teil),
    ),
  };
}

/**
 * **Sperre nehmen** (beim ersten Tippen) oder **erneuern**. Nur, wenn niemand sonst schreibt und der Stand noch der
 * ist, auf dem dieses Fenster aufsetzt.
 */
export async function sperreNehmen(
  ort: ProtokollOrt,
  ich: Schreiber,
  basisStand: string,
  jetzt = new Date(),
): Promise<SchreibErgebnis> {
  const f = await frisch(ort);
  const nein = abweisung(f, ich, basisStand, jetzt);
  if (nein) return nein;
  await kopfSchreiben(ort, f.kopf!.id, { ...f.kopf!.inhalt, sperre: sperreVon(ich, jetzt) });
  return sperrePruefen(await frisch(ort), ich, jetzt);
}

/**
 * **Schreiben übernehmen** – die Sperre eines anderen (oder eines anderen eigenen Fensters) bewusst wegnehmen
 * (Alwin 24.10.2026: sofort, mit Rückfrage in der Oberfläche). Weiter geht es mit dem **zuletzt gespeicherten** Stand;
 * was im anderen Fenster noch nicht gespeichert war, bleibt dort sichtbar.
 */
export async function schreibenUebernehmen(
  ort: ProtokollOrt,
  ich: Schreiber,
  jetzt = new Date(),
): Promise<
  { art: 'ok'; kopf: ProtokollKopf; dokument: Block[] } | Exclude<Abgewiesen, { art: 'veraendert' }>
> {
  const f = await frisch(ort);
  if (!f.kopf) return { art: 'weg' };
  if (f.kopf.inhalt.status !== 'entwurf') return { art: 'fest' };
  await kopfSchreiben(ort, f.kopf.id, { ...f.kopf.inhalt, sperre: sperreVon(ich, jetzt) });
  const danach = await frisch(ort);
  const ergebnis = sperrePruefen(danach, ich, jetzt);
  if (ergebnis.art !== 'ok') return ergebnis as Exclude<Abgewiesen, { art: 'veraendert' }>;
  const dokument = dokumentDerSitzung(
    ergebnis.kopf,
    danach.teile.map((t) => t.teil),
  );
  if (!dokument) throw new ApiError(409, 'Das Protokoll ist gerade nicht vollständig lesbar.');
  return { art: 'ok', kopf: ergebnis.kopf, dokument };
}

/**
 * **Speichern** (S4-1, automatisch kurz nach der letzten Eingabe). `basisStand` = der Stand, den dieses Fenster zuletzt
 * geladen oder gespeichert hat. Ist das Dokument unverändert, wird nur das Lebenszeichen der Sperre erneuert.
 *
 * `vorher` (S4-2: die To-Dos und Termin-Stände in „Mitarbeit“ abgleichen) läuft erst, **nachdem** feststeht, dass dieses Fenster schreiben
 * darf, und **bevor** am Protokoll etwas geschrieben wird: Ein Fenster ohne Sperre fasst die To-Dos nie an, und scheitert
 * der Abgleich, bleibt das Protokoll, wie es war (das nächste Speichern rechnet ihn neu).
 */
export async function speichern(
  ort: ProtokollOrt,
  ich: Schreiber,
  basisStand: string,
  dokument: readonly Block[],
  jetzt = new Date(),
  vorher?: () => Promise<void>,
): Promise<SchreibErgebnis> {
  const f = await frisch(ort);
  const nein = abweisung(f, ich, basisStand, jetzt);
  if (nein) return nein;
  if (vorher) await vorher();
  const teile = teileAuftrag(ort, f, dokument);
  const r = await teileSpeichern<Frisch, Abgewiesen>({
    ...teile,
    // Während der Teile kann jemand die Sperre übernommen haben – dann den Kopf nicht anfassen.
    kopfUmstellen: async (f2) => {
      const nein2 = abweisung(f2, ich, basisStand, jetzt);
      if (nein2) return nein2;
      await kopfSchreiben(ort, f2.kopf!.id, {
        ...f2.kopf!.inhalt,
        stand: teile.stand,
        sperre: sperreVon(ich, jetzt),
      });
      return null;
    },
    kopfPruefen: (f3) => {
      const ergebnis = sperrePruefen(f3, ich, jetzt);
      if (ergebnis.art !== 'ok') return ergebnis;
      if (ergebnis.kopf.stand !== teile.stand)
        throw new NichtUebernommen('den neuen Stand des Protokolls');
      return null;
    },
  });
  if (r.art === 'abgewiesen') return r.abweisung;
  return { art: 'ok', kopf: r.danach.kopf!.inhalt };
}

/**
 * Was beim Speichern, Freigeben und Zurücknehmen gleich ist – der Ablauf selbst steht in `teileSpeichern`. `f` ist der
 * vorher gelesene Stand; der Kopf (umstellen, prüfen) kommt vom Aufrufer.
 */
function teileAuftrag(ort: ProtokollOrt, f: Frisch, dokument: readonly Block[]) {
  const { stand, werte } = teileBauen(dokument, ort.sitzung);
  const ziel = { sitzung: ort.sitzung, stand };
  return {
    port: modulPort,
    modul: ort.modul,
    kategorie: ort.kategorie,
    verweigert: VERWEIGERT,
    stand,
    werte,
    zuerst: f,
    frisch: () => frisch(ort),
    vollstaendig: (g: Frisch) =>
      dokumentAusTeilen(
        ziel,
        g.teile.map((t) => t.teil),
      ) !== null,
    teileFehlen: () => new NichtUebernommen('alle Teile des Protokolls'),
    teile: (g: Frisch) => g.teile.map((t) => ({ id: t.id, stand: t.teil.stand })),
    warnung: 'Protokolle: alter Teil bleibt vorerst liegen',
  };
}

/**
 * **Freigeben** (S6-1) – wie Speichern, nur dass der Kopf danach „frei“ ist (ohne Sperre, mit Vermerk und Verlauf,
 * `freigegebenerKopf`). `dokument` ist schon festgehalten (`festhaltenFuerFreigabe`). Darf nur, wer gerade schreiben
 * darf (`schreibLage`); `vorher` gleicht To-Dos und Termin-Stände ab wie beim Speichern. Das Gruppentreffen schließt der Aufrufer
 * danach ab – scheitert das, ist das Protokoll trotzdem frei.
 */
export async function freigeben(
  ort: ProtokollOrt,
  ich: Schreiber,
  basisStand: string,
  dokument: readonly Block[],
  wer: Wer,
  jetzt = new Date(),
  vorher?: () => Promise<void>,
): Promise<SchreibErgebnis> {
  const f = await frisch(ort);
  const nein = abweisung(f, ich, basisStand, jetzt);
  if (nein) return nein;
  if (vorher) await vorher();
  const teile = teileAuftrag(ort, f, dokument);
  const r = await teileSpeichern<Frisch, Abgewiesen>({
    ...teile,
    kopfUmstellen: async (f2) => {
      const nein2 = abweisung(f2, ich, basisStand, jetzt);
      if (nein2) return nein2;
      await kopfSchreiben(ort, f2.kopf!.id, {
        ...freigegebenerKopf(f2.kopf!.inhalt, wer, jetzt.toISOString()),
        stand: teile.stand,
      });
      return null;
    },
    kopfPruefen: (f3) => {
      const k = f3.kopf?.inhalt;
      if (!k) return { art: 'weg' };
      if (k.status !== 'frei' || k.stand !== teile.stand)
        throw new NichtUebernommen('die Freigabe');
      return null;
    },
  });
  if (r.art === 'abgewiesen') return r.abweisung;
  return { art: 'ok', kopf: r.danach.kopf!.inhalt };
}

/**
 * **Freigabe zurücknehmen** (S6-1, nur die Leitung): wieder Entwurf, Verlauf ergänzt, feste Punkte wieder live
 * (`festePunkteLoesen`). Auf dem frisch gelesenen Stand; ist es inzwischen kein freigegebenes mehr, passiert nichts.
 */
export async function freigabeZuruecknehmen(
  ort: ProtokollOrt,
  wer: Wer,
  jetzt = new Date(),
): Promise<{ art: 'ok'; kopf: ProtokollKopf } | { art: 'weg' } | { art: 'nichtFrei' }> {
  const f = await frisch(ort);
  if (!f.kopf) return { art: 'weg' };
  if (f.kopf.inhalt.status !== 'frei') return { art: 'nichtFrei' };
  const dokument = dokumentDerSitzung(
    f.kopf.inhalt,
    f.teile.map((t) => t.teil),
  );
  if (!dokument) throw new ApiError(409, 'Das Protokoll ist gerade nicht vollständig lesbar.');
  const teile = teileAuftrag(ort, f, festePunkteLoesen(dokument));
  const r = await teileSpeichern<Frisch, { art: 'weg' }>({
    ...teile,
    kopfUmstellen: async (f2) => {
      if (!f2.kopf) return { art: 'weg' };
      await kopfSchreiben(ort, f2.kopf.id, {
        ...zurueckgenommenerKopf(f2.kopf.inhalt, wer, jetzt.toISOString()),
        stand: teile.stand,
      });
      return null;
    },
    kopfPruefen: (f3) => {
      const k = f3.kopf?.inhalt;
      if (!k) return { art: 'weg' };
      if (k.status !== 'entwurf' || k.stand !== teile.stand)
        throw new NichtUebernommen('das Zurücknehmen der Freigabe');
      return null;
    },
  });
  if (r.art === 'abgewiesen') return r.abweisung;
  return { art: 'ok', kopf: r.danach.kopf!.inhalt };
}

/** **Sperre freigeben** (Editor schließen) – nur die eigene. `true`, wenn danach niemand mehr gesperrt ist. */
export async function sperreFreigeben(
  ort: ProtokollOrt,
  ich: Schreiber,
  jetzt = new Date(),
): Promise<boolean> {
  const f = await frisch(ort);
  if (!f.kopf || sperreLage(f.kopf.inhalt.sperre, ich, jetzt) !== 'meine') return false;
  await kopfSchreiben(ort, f.kopf.id, { ...f.kopf.inhalt, sperre: null });
  const danach = await frisch(ort);
  return danach.kopf?.inhalt.sperre === null;
}

/**
 * **Gruppentreffen verknüpfen** (S5-3, „Gruppentreffen anlegen“ im festen Punkt „Anwesenheit“): die ID in den Kopf –
 * auf dem frisch gelesenen, Sperre, Stand und Dokument bleiben – und nachlesen. Speichert der Editor gleichzeitig, liest
 * er den Kopf ebenfalls frisch und behält das Treffen.
 */
export async function treffenVerknuepfen(ort: ProtokollOrt, treffen: number): Promise<void> {
  const f = await frisch(ort);
  if (!f.kopf) throw new ApiError(409, 'Das Protokoll ist gerade nicht lesbar.');
  if (f.kopf.inhalt.treffen === treffen) return;
  await kopfSchreiben(ort, f.kopf.id, { ...f.kopf.inhalt, treffen });
  const f2 = await frisch(ort);
  if (f2.kopf?.inhalt.treffen !== treffen)
    throw new NichtUebernommen('das Gruppentreffen am Protokoll');
}
