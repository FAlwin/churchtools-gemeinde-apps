/**
 * **Die Einrichtung des Gemeinde-Streams in ChurchTools** (ER-2): laden, was der Assistent und die Prüfliste brauchen, die
 * Auswahl speichern und durchführen. Die Regeln stehen in `@shared/ct/einrichtung` und
 * `@shared/gebetsabend/einrichtungSoll`; hier ist nur der Anschluss.
 */
import { ApiError } from '@ui/ct/fehler';
import { ctPortMit } from '@ui/ct/ctPort';
import { modulPort } from '@ui/ct/modulPort';
import { ctAlleSeiten, ctDaten } from '@ui/ct/verbindung';
import { statusAus, type StatusEintrag } from '@shared/ct/status';
import {
  einrichtungAusfuehren,
  einrichtungPruefen,
  weitereTraeger,
  type Befund,
  type EigenerPunkt,
  type Punkt,
} from '@shared/ct/einrichtung';
import { GruppenartFehler, rechtTraegerLesen, type RechtZiel } from '@shared/ct/gruppenart';
import { OHNE_WARTEN, type Lauf } from '@shared/ct/lauf';
import { kategorieSuchen } from '@shared/ct/modulDaten';
import { datenRechteNummernAus, gruppenRollenAus, rollenLesen } from '@shared/ct/rollenRechte';
import { dokumentLesen, dokumentSpeichern, type SpeicherGrund } from '@shared/ct/versionierterWert';
import { einstellungenLesen, einstellungenSpeichern } from '@shared/gebetsabend/ablage';
import { KATEGORIE_EINSTELLUNGEN } from '@shared/gebetsabend/einrichten';
import { STANDARD_EINSTELLUNGEN, type Einstellungen } from '@shared/gebetsabend/einstellungen';
import {
  AUSWAHL_DOKUMENT,
  auswahlAus,
  punkteAus,
  vorschlag,
  type Auswahl,
  type Namen,
} from '@shared/gebetsabend/einrichtungSoll';
import { speicherFehlerText } from '@shared/gebetsabend/technik';
import { EINRICHTEN_VERWEIGERT } from './einrichten';
import { ladeKalender, type Kalender } from './kalender';
import { leseFehler, port } from './speicher';
import type { Start } from './start';

const ct = () =>
  ctPortMit('Dir fehlt in ChurchTools das Recht dafür („Berechtigungen verwalten“).');

export interface Gruppe {
  id: number;
  name: string;
}

export interface Rolle {
  id: number;
  name: string;
}

export const ladeStatus = async (): Promise<StatusEintrag[]> =>
  statusAus(await ctDaten<unknown>('/statuses'));

export async function ladeGruppen(): Promise<Gruppe[]> {
  const roh = await ctAlleSeiten<{ id?: unknown; name?: unknown }>('/groups?group_status_ids[]=1');
  return roh
    .flatMap((g) =>
      typeof g.id === 'number' && typeof g.name === 'string' ? [{ id: g.id, name: g.name }] : [],
    )
    .sort((a, b) => a.name.localeCompare(b.name, 'de'));
}

export const ladeRollen = async (gruppe: number): Promise<Rolle[]> =>
  gruppenRollenAus(await rollenLesen(modulPort, gruppe));

/**
 * Die Rollen der **gespeicherten** Gruppe. Gibt es sie nicht mehr (oder darf man sie nicht sehen), ist die Liste leer statt
 * eines Fehlers – sonst ließe sich der Assistent nie mehr öffnen, um eine andere zu wählen. Aussetzer werfen weiter.
 */
async function gespeicherteRollen(gruppe: number | null): Promise<Rolle[]> {
  if (gruppe === null) return [];
  try {
    return await ladeRollen(gruppe);
  } catch (e) {
    if (e instanceof ApiError && (e.status === 404 || e.status === 403)) return [];
    throw e;
  }
}

/** Die Nummer der Ablage „Einstellungen“ – frisch, sie kann im Lauf erst entstehen. */
const einstellungenKategorie = (start: Start) =>
  kategorieSuchen(modulPort, start.modul, KATEGORIE_EINSTELLUNGEN.kuerzel);

async function kategorieOderFehler(start: Start, was: string): Promise<number> {
  const id = await einstellungenKategorie(start);
  if (id === null)
    throw new GruppenartFehler(
      'anders',
      `Die Ablage „${KATEGORIE_EINSTELLUNGEN.name}“ ist in ChurchTools nicht zu finden. ${was}`,
      '',
    );
  return id;
}

/** Ein nicht erfolgreiches Speichern als Fehler – abgemeldet und vorübergehend bleiben, was sie sind. */
function speicherFehler(grund: SpeicherGrund): Error {
  // Vorübergehendes bleibt vorübergehend: Der Lauf wartet dann und versucht es noch einmal.
  if (grund === 'abgemeldet' || grund === 'voruebergehend') return leseFehler(grund);
  return new GruppenartFehler(
    'anders',
    grund === 'konflikt'
      ? 'Jemand anderes hat das gerade geändert. Es wurde nichts überschrieben. Bitte noch einmal versuchen.'
      : speicherFehlerText(grund, 'gespeichert', KATEGORIE_EINSTELLUNGEN.name),
    '',
  );
}

const von = (start: Start) => ({ personId: start.ichId, name: start.name || start.vorname });

/** Die gespeicherte Auswahl, frisch gelesen. Ohne Ablage gibt es keine; ein Lesefehler wird geworfen. */
export async function auswahlLesen(
  start: Start,
): Promise<{ kategorie: number | null; version: number | null; auswahl: Auswahl | null }> {
  const kategorie = await einstellungenKategorie(start);
  if (kategorie === null) return { kategorie, version: null, auswahl: null };
  const l = await dokumentLesen<unknown>(port, start.modul, kategorie, AUSWAHL_DOKUMENT);
  if (!l.ok) throw leseFehler(l.grund);
  return { kategorie, version: l.daten?.version ?? null, auswahl: auswahlAus(l.daten?.inhalt) };
}

const gleicheAuswahl = (gespeichert: Auswahl | null, neu: Auswahl) =>
  gespeichert !== null && JSON.stringify(gespeichert) === JSON.stringify(auswahlAus(neu));

export async function auswahlSpeichern(start: Start, auswahl: Auswahl): Promise<void> {
  const kategorie = await kategorieOderFehler(start, 'Die Auswahl wurde nicht gespeichert.');
  const stand = await auswahlLesen(start);
  // Unverändert: nichts schreiben – ein zweiter Durchlauf hinterlässt keine Spur.
  if (gleicheAuswahl(stand.auswahl, auswahl)) return;
  const r = await dokumentSpeichern(
    port,
    start.modul,
    kategorie,
    AUSWAHL_DOKUMENT,
    auswahl,
    von(start),
    stand.version,
    EINRICHTEN_VERWEIGERT,
  );
  if (!r.ok) throw speicherFehler(r.grund);
}

/** Die gespeicherten Einstellungen; ohne Ablage die Vorgabe. */
export async function einstellungenStand(
  start: Start,
): Promise<{ version: number | null; inhalt: Einstellungen }> {
  const kategorie = await einstellungenKategorie(start);
  if (kategorie === null) return { version: null, inhalt: STANDARD_EINSTELLUNGEN };
  const l = await einstellungenLesen(port, start.modul, kategorie);
  if (!l.ok) throw leseFehler(l.grund);
  return l.stand;
}

const KALENDER_PUNKT = 'kalender';

/**
 * **Der Kalender-Punkt**: Er liest und schreibt die Einstellungen, das Suchwort bleibt dabei erhalten. `kalender: null` = kein
 * Termin – nötig, wenn vorher einer gespeichert war und jemand ihn im Assistenten herausnimmt.
 */
export function kalenderPunkt(
  start: Start,
  kalender: number | null,
  suchwort: string,
  name: string,
): EigenerPunkt {
  const wort = suchwort.trim();
  return {
    art: 'eigen',
    id: KALENDER_PUNKT,
    titel: kalender === null ? 'Kein Termin auf der Seite' : `Kalender „${name}“`,
    zeilen:
      kalender === null
        ? ['Der bisherige Kalender wird aus den Einstellungen genommen']
        : [
            `Kalender der Übertragungen: ${name}`,
            wort ? `Nur Termine mit „${wort}“ im Titel` : 'Jeder Termin im Kalender zählt',
          ],
    async stimmt() {
      if ((await einstellungenKategorie(start)) === null) return false;
      const { inhalt } = await einstellungenStand(start);
      return inhalt.kalender === kalender && inhalt.suchwort === wort;
    },
    async tun() {
      const kategorie = await kategorieOderFehler(start, 'Der Kalender wurde nicht gespeichert.');
      const { version } = await einstellungenStand(start);
      const r = await einstellungenSpeichern(
        port,
        start.modul,
        kategorie,
        { kalender, suchwort: wort },
        von(start),
        version,
        EINRICHTEN_VERWEIGERT,
      );
      if (!r.ok) throw speicherFehler(r.grund);
    },
  };
}

/** Die Nummer von „Erweiterung sehen“; `null`, wenn sie sich nicht lesen lässt. */
async function modulSehen(): Promise<number | null> {
  const definitionen = await ct().holen<unknown>('/permissions/definitions');
  return datenRechteNummernAus(definitionen, modulPort.kuerzel() ?? '')?.modulSehen ?? null;
}

/** Womit der Vorschlag anfängt: wer die Erweiterung heute sieht. Lässt sich das nicht lesen, ohne. */
async function heutigeTraeger(): Promise<RechtZiel[]> {
  try {
    const id = await modulSehen();
    return id === null ? [] : await rechtTraegerLesen(ct(), id);
  } catch {
    return [];
  }
}

export interface AssistentStand {
  status: StatusEintrag[];
  gruppen: Gruppe[];
  kalender: Kalender[];
  einstellungen: Einstellungen;
  /** Gespeichert, sonst der Vorschlag. */
  auswahl: Auswahl;
  /** Die Rollen der gespeicherten Gruppe – die Vorschau braucht ihre Namen sofort. */
  rollen: Rolle[];
}

export async function ladeAssistent(start: Start): Promise<AssistentStand> {
  const [status, gruppen, kalender, einstellungen, gespeichert] = await Promise.all([
    ladeStatus(),
    ladeGruppen(),
    ladeKalender(),
    einstellungenStand(start),
    auswahlLesen(start),
  ]);
  const auswahl = gespeichert.auswahl ?? vorschlag(status, await heutigeTraeger());
  return {
    status,
    gruppen,
    kalender,
    einstellungen: einstellungen.inhalt,
    auswahl,
    rollen: await gespeicherteRollen(auswahl.gruppe),
  };
}

export const namenAus = (
  status: readonly StatusEintrag[],
  rollen: readonly Rolle[],
  gruppe: string | null,
): Namen => ({
  status: (id) => status.find((s) => s.id === id)?.name ?? null,
  rolle: (id) => rollen.find((r) => r.id === id)?.name ?? null,
  gruppe,
});

export const kalenderName = (kalender: readonly Kalender[], id: number) =>
  kalender.find((k) => k.id === id)?.name ?? `Kalender ${id}`;

export const pruefen = (
  start: Start,
  punkte: readonly Punkt[],
  weggelassen: readonly string[],
  lauf: Lauf = OHNE_WARTEN,
) => einrichtungPruefen(ct(), modulPort, start.modul, punkte, weggelassen, undefined, lauf);

/**
 * Durchführen. Die Auswahl wird zuerst mit `fertig: false` gemerkt (sobald die Ablagen da sind) – bricht es danach ab, gibt
 * es „Weiter einrichten“. Ebenso, wenn etwas nicht prüfbar war und liegen blieb (`vollstaendig: false`).
 *
 * **War mit genau dieser Auswahl schon alles fertig** („Beheben“), bleibt sie unberührt: Was offen ist, sagt die Prüfliste.
 * Sonst scheiterte das Ergänzen von Rechten bei allen, die Berechtigungen verwalten, aber die Ablage „Einstellungen“ nicht
 * bearbeiten dürfen (gemessen 23.12.2026).
 */
export async function einrichten(
  start: Start,
  auswahl: Auswahl,
  punkte: readonly Punkt[],
  abgewaehlt: string[],
  onFertig: (id: string) => void,
  vollstaendig = true,
  lauf: Lauf = OHNE_WARTEN,
): Promise<void> {
  // Früher Weggelassenes bleibt gemerkt, solange es noch zur Auswahl gehört und jetzt nicht eingerichtet wird – auch wenn es
  // gerade nicht prüfbar war.
  const jetzt = new Set(punkte.map((p) => p.id));
  const gehoertDazu = new Set([
    KALENDER_PUNKT,
    ...punkteAus(auswahl, namenAus([], [], null)).map((p) => p.id),
  ]);
  const frueher = auswahl.weggelassen.filter((id) => gehoertDazu.has(id) && !jetzt.has(id));
  const weggelassen = [...new Set([...frueher, ...abgewaehlt])];
  const mit = (fertig: boolean): Auswahl => ({ ...auswahl, weggelassen, fertig });
  const schonFertig = gleicheAuswahl(
    (await lauf.lesen(() => auswahlLesen(start))).auswahl,
    mit(true),
  );
  await einrichtungAusfuehren(ct(), modulPort, start.modul, punkte, {
    verweigert: EINRICHTEN_VERWEIGERT,
    // Ohne Punkte kann nichts mittendrin abbrechen – dann genügt das Speichern am Ende.
    nachAblagen:
      punkte.length && !schonFertig ? () => auswahlSpeichern(start, mit(false)) : undefined,
    onFertig,
    lauf,
  });
  if (!schonFertig) await lauf.schritt(() => auswahlSpeichern(start, mit(vollstaendig)));
}

export type PruefStand = { art: 'keine' } | { art: 'liste'; befunde: Befund[]; hinweise: string[] };

/** Für die Prüfliste: Punkte aus der gespeicherten Auswahl und den gespeicherten Einstellungen, frisch geprüft. */
export async function ladePruefung(start: Start, lauf: Lauf = OHNE_WARTEN): Promise<PruefStand> {
  const { auswahl } = await lauf.lesen(() => auswahlLesen(start));
  if (!auswahl) return { art: 'keine' };
  const [status, gruppen, kalender, einstellungen, rollen] = await lauf.lesen(() =>
    Promise.all([
      ladeStatus(),
      ladeGruppen(),
      ladeKalender(),
      einstellungenStand(start),
      gespeicherteRollen(auswahl.gruppe),
    ]),
  );
  const gruppe = gruppen.find((g) => g.id === auswahl.gruppe)?.name ?? null;
  const punkte: Punkt[] = punkteAus(auswahl, namenAus(status, rollen, gruppe));
  const { kalender: id, suchwort } = einstellungen.inhalt;
  if (id !== null) punkte.push(kalenderPunkt(start, id, suchwort, kalenderName(kalender, id)));
  const befunde = await pruefen(start, punkte, auswahl.weggelassen, lauf);
  return { art: 'liste', befunde, hinweise: await weitereHinweise(status, punkte) };
}

/** „Auch … darf den Gemeinde-Stream sehen“ – nur ein Hinweis; lässt er sich nicht ermitteln, fehlt er. */
async function weitereHinweise(
  status: readonly StatusEintrag[],
  punkte: readonly Punkt[],
): Promise<string[]> {
  try {
    const id = await modulSehen();
    if (id === null) return [];
    const namen = (await weitereTraeger(ct(), id, punkte)).map((z) =>
      z.art === 'status'
        ? `Status „${status.find((s) => s.id === z.id)?.name ?? z.id}“`
        : 'eine Rolle in einer Gruppe',
    );
    return [...new Set(namen)].map(
      (n) =>
        `Hinweis: Auch ${n} darf den Gemeinde-Stream sehen. Die App braucht das nicht. Wenn es nicht gewollt ist, nimm das Recht in ChurchTools weg.`,
    );
  } catch (e) {
    if (e instanceof ApiError && e.status === 401) throw e;
    return [];
  }
}
