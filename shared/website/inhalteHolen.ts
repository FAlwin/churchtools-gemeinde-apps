/**
 * **Beiträge und Termine für die Website holen** (Bauplan Website W5-5-3). Browserfrei, ohne Uhr, ohne Netz: Der Abruf kommt als
 * Anschluss herein (`holen`), `heute` als Tag – der Bau-Dienst reicht `ctVerbindung.oeffentlich` und den Tag der Gemeinde herein,
 * die Vorschau in der Erweiterung (W5-5-4) bekommt denselben Ablauf mit ihrem eigenen Anschluss. Die Abbildung der Antwort ist
 * `beitraegeTermine.ts`; hier steht nur, WAS geholt wird und was bei Fehlern geschieht.
 *
 * **Geholt wird nur, was eine Seite zeigt** (`bausteineDerSeite`): Kein Baustein „Beiträge“ → kein Abruf von `/posts`; Termine
 * nur der Kalender, die ein Baustein „Termine“ gewählt hat (ohne Doppelte, aufsteigend). Ein Aussetzer bei den Beiträgen darf
 * eine Website ohne Beiträge nicht aufhalten.
 *
 * **Beiträge:** `/posts?limit=50` ZWEIMAL nacheinander – ChurchTools liefert die Bilder eines Beitrags ohne feste Reihenfolge,
 * `bildreihenfolgeFestigen` vergleicht die beiden Abrufe. Scheitert der zweite, scheitert alles (kein Rückfall auf den ersten:
 * Ohne Vergleich wäre die Reihenfolge Zufall, und jeder Takt baute neu).
 *
 * **Termine:** je Kalender EIN Abruf von `heute` bis sechs Monate später (`terminPfad`, die einzige Stelle, die den Pfad baut);
 * alle Antworten zusammen durch EINEN Aufruf von `termineAusCt`, damit die feste Sortierung über alle Kalender gilt. Termine
 * werden **nie nach der Uhrzeit aussortiert** – sonst änderte sich die Website bei jedem Terminende; der Tag genügt (der
 * Abruf beginnt am Tag von `heute`).
 *
 * **Ein nicht öffentlicher Kalender hält den Dienst an** (Entscheidung Alwin, 16.12.2026): Der Abruf wirft `KalenderNichtOeffentlich`
 * mit einer Meldung, die die Seite nennt – der Dienst baut NICHT ohne den Kalender weiter. Ein 403 kann auch nach einem
 * Aussetzer oder einer geänderten Freigabe kommen; baute der Dienst dann weiter, verschwänden die Termine von der Website,
 * und die Lücke sähe niemand. So steht die Meldung in „Freigaben“, und die bisherige Website bleibt. Jeder andere Fehler wird
 * unverändert weitergeworfen.
 */
import { tagPlusMonate } from '../ct/datum';
import { terminPfad } from '../ct/kalenderTermine';
import { BAUSTEIN_NAMEN } from './bausteinNamen';
import { bausteineDerSeite, type Seite } from './modell';
import { beitraegeAusCt, bildreihenfolgeFestigen, termineAusCt } from './beitraegeTermine';
import type { Beitrag, Termin } from './render';

/** So viele Beiträge liegen höchstens in einem Abruf (`limit`); die Bausteine zeigen weniger (`anzahl`, höchstens 20). */
export const BEITRAEGE_HOECHSTENS = 50;
/** So weit voraus werden Termine geholt. */
export const TERMINE_MONATE = 6;

/** Ein Kalender ist nicht öffentlich (oder gelöscht): ChurchTools antwortet ohne Anmeldung mit 403. Die Meldung ist für Menschen. */
export class KalenderNichtOeffentlich extends Error {
  constructor(meldung: string) {
    super(meldung);
    this.name = 'KalenderNichtOeffentlich';
  }
}

export interface HolenUmgebung {
  /** Ein Abruf ohne Anmeldung (`GET /api<pfad>`, `data` ausgepackt). Wirft bei Fehlern; ein 403 trägt `status === 403`. */
  holen: (pfad: string) => Promise<unknown>;
  /** Heute im Kalender der Gemeinde, `JJJJ-MM-TT`. */
  heute: string;
}

/** „auf der Seite „A““, „auf den Seiten „A“ und „B““, „auf den Seiten „A“, „B“ und 2 weiteren“. */
function seitenText(titel: string[]): string {
  const q = titel.map((t) => `„${t}“`);
  if (q.length === 1) return `auf der Seite ${q[0]}`;
  if (q.length === 2) return `auf den Seiten ${q[0]} und ${q[1]}`;
  return `auf den Seiten ${q[0]}, ${q[1]} und ${q.length - 2} weiteren`;
}

function nichtOeffentlich(kalender: number, seiten: Seite[]): KalenderNichtOeffentlich {
  const titel = seiten
    .filter((s) =>
      bausteineDerSeite(s).some((b) => b.typ === 'termine' && b.kalender.includes(kalender)),
    )
    .map((s) => s.titel);
  return new KalenderNichtOeffentlich(
    `Der Kalender Nr. ${kalender} ${seitenText(titel)} ist nicht öffentlich oder gibt es nicht mehr. Bitte in ChurchTools öffentlich machen oder im Baustein „${BAUSTEIN_NAMEN.termine}“ abwählen.`,
  );
}

const ist403 = (e: unknown): boolean =>
  typeof e === 'object' && e !== null && (e as { status?: unknown }).status === 403;

export async function inhalteHolen(
  seiten: Seite[],
  u: HolenUmgebung,
): Promise<{ beitraege: Beitrag[]; termine: Termin[] }> {
  const bausteine = seiten.flatMap(bausteineDerSeite);

  let beitraege: Beitrag[] = [];
  if (bausteine.some((b) => b.typ === 'beitraege')) {
    const pfad = `/posts?limit=${BEITRAEGE_HOECHSTENS}`;
    const erste = beitraegeAusCt(await u.holen(pfad));
    const zweite = beitraegeAusCt(await u.holen(pfad));
    beitraege = bildreihenfolgeFestigen(erste, zweite);
  }

  const kalender = [
    ...new Set(bausteine.flatMap((b) => (b.typ === 'termine' ? b.kalender : []))),
  ].sort((a, b) => a - b);
  const termine: Termin[] = [];
  if (kalender.length > 0) {
    const bis = tagPlusMonate(u.heute, TERMINE_MONATE);
    const alle: unknown[] = [];
    for (const k of kalender) {
      let roh: unknown;
      try {
        roh = await u.holen(terminPfad(k, u.heute, bis));
      } catch (e) {
        throw ist403(e) ? nichtOeffentlich(k, seiten) : e;
      }
      // Keine Liste → `termineAusCt` wirft `InhalteUnlesbar` (die eine Meldung dafür); sonst würde `flat` eine Zahl, `null`
      // oder einen Text still als „ein Eintrag“ oder gar nicht mitnehmen.
      if (!Array.isArray(roh)) termineAusCt(roh);
      alle.push(...(roh as unknown[]));
    }
    termine.push(...termineAusCt(alle));
  }
  return { beitraege, termine };
}
