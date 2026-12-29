/**
 * **Die Abfrage als Beitrag in der ChurchTools-Gruppe** (Bauplan Z5, 29.12.2026) – die reinen Regeln: wer in welche Gruppe
 * schreiben darf, der Vorschlag für Titel und Text, was den Start sperrt und was nach dem Veröffentlichen gesagt wird.
 * Geschrieben wird in `dienstplaner/src/abfrageBeitragSenden.ts`.
 *
 * Gemessen (`messung-z0.md`, Z0a): Das Recht hängt an der **Gruppenrolle**, nicht am Admin – lesbar vorab über
 * `GET /permissions/internal/groups/{id}` → `churchdb['+create post group intern']`. `content` ist reiner Text mit
 * Zeilenumbrüchen.
 */
import { tagLang } from '../ct/datum';
import type { Abfrage, VerfuegbarkeitArt } from './abfragen';
import { abfrageFrage, monateText } from './abfrageStand';

/** `unklar`: ließ sich nicht lesen – das ist nicht „kein Recht“. */
export type BeitragRecht = 'ja' | 'nein' | 'unklar';

export interface BeitragGruppe {
  id: number;
  name: string;
  recht: BeitragRecht;
}

export interface BeitragInhalt {
  titel: string;
  text: string;
}

/** Das Recht aus der Antwort von `/permissions/internal/groups/{id}`. Ohne den Bereich `churchdb`: nicht zu sagen. */
export function beitragRechtAus(daten: unknown): BeitragRecht {
  const churchdb = (daten as { churchdb?: unknown } | null | undefined)?.churchdb;
  if (!churchdb || typeof churchdb !== 'object') return 'unklar';
  return (churchdb as Record<string, unknown>)['+create post group intern'] === true
    ? 'ja'
    : 'nein';
}

/**
 * **Der Vorschlag** für Titel und Text. Ohne Vornamen: Ein Beitrag steht für alle gleich da. Bei „Nur abwesend“ trägt man ein,
 * wann man **nicht** kann, und tippt auf „Fertig“ (wie in der Mail).
 */
export function beitragVorschlag(o: {
  abfrage: Pick<Abfrage, 'von' | 'bis' | 'frist'>;
  gruppe: string;
  link: string;
  art: VerfuegbarkeitArt;
}): BeitragInhalt {
  const zeitraum = monateText(o.abfrage.von, o.abfrage.bis);
  const frist = tagLang(o.abfrage.frist);
  const abwesend = o.art === 'abwesend';
  const bitte = abwesend
    ? `Bitte trag bis ${frist} im Dienstplaner ein, an welchen Terminen du nicht kannst, und tippe auf „Fertig“.`
    : `Bitte trag bis ${frist} im Dienstplaner ein, an welchen Terminen du kannst (Ja, Vielleicht oder Nein).`;
  return {
    titel: abwesend ? `Wann kannst du im ${zeitraum} nicht?` : abfrageFrage(o.abfrage),
    text: [
      `Die ${o.gruppe} plant ${zeitraum}. ${bitte}`,
      `${abwesend ? 'Hier eintragen' : 'Hier antworten'}:\n${o.link}`,
    ].join('\n\n'),
  };
}

/** Warum die Abfrage mit diesem Beitrag nicht starten kann – `null`: passt. */
export function beitragFehler(b: BeitragInhalt & { gruppen: readonly unknown[] }): string | null {
  if (b.gruppen.length === 0) return 'Wähle mindestens eine Gruppe für den Beitrag.';
  if (b.titel.trim() === '') return 'Gib dem Beitrag einen Titel – oder nimm den Haken heraus.';
  if (b.text.trim() === '')
    return 'Schreib einen Text für den Beitrag – oder nimm den Haken heraus.';
  return null;
}

/** „„A““ · „„A“ und „B““ · „„A“, „B“ und „C““. */
export function namenText(namen: readonly string[]): string {
  const n = namen.map((x) => `„${x}“`);
  return n.length < 2 ? (n[0] ?? '') : `${n.slice(0, -1).join(', ')} und ${n[n.length - 1]}`;
}

/** Warum es in diesen Gruppen kein Häkchen gibt bzw. welche nicht dabei sind – `null`: nichts zu sagen. */
export function beitragRechteSatz(gruppen: readonly BeitragGruppe[]): string | null {
  if (gruppen.length === 0)
    return 'Ein Beitrag geht hier nicht: Der Dienstgruppe ist keine ChurchTools-Gruppe zugeordnet.';
  const unklar = gruppen.filter((g) => g.recht === 'unklar').map((g) => g.name);
  if (unklar.length > 0)
    return `Ob du in ${namenText(unklar)} Beiträge schreiben darfst, lässt sich gerade nicht prüfen.`;
  if (gruppen.some((g) => g.recht === 'ja')) return null;
  return `Ein Beitrag geht hier nicht: In ${namenText(gruppen.map((g) => g.name))} darfst du keine Beiträge schreiben.`;
}

/** Steht im Fenster, solange der Beitrag unterwegs ist. */
export const BEITRAG_LAEUFT = 'Der Beitrag wird veröffentlicht …';

/** Der Haken sitzt, aber die Rechte werden gerade neu gelesen. */
export const BEITRAG_WIRD_GEPRUEFT = 'Ob du Beiträge schreiben darfst, wird gerade geprüft …';

export const BEITRAG_SPAETER_SATZ =
  'Ein Beitrag geht nur, wenn die Abfrage sofort startet – sonst stünde er schon vorher in der Gruppe.';

/**
 * Was beim Veröffentlichen in EINER Gruppe herauskam. `nicht`: sicher nicht veröffentlicht. `unklar`: ChurchTools kann ihn
 * angelegt haben – nie von selbst wiederholen. `offen`: gar nicht erst versucht.
 */
export type BeitragAusgang =
  | { art: 'da' }
  | { art: 'nicht'; warum: string; gebremst?: boolean }
  | { art: 'unklar'; warum: string }
  | { art: 'offen' };

export type BeitragErgebnis = { gruppe: string; ausgang: BeitragAusgang };

/**
 * **Nacheinander veröffentlichen**, je Gruppe genau ein Versuch. Eine Ablehnung hält die übrigen nicht auf; bremst
 * ChurchTools, wird für die restlichen Gruppen nichts mehr geschickt.
 */
export async function beitraegeVeroeffentlichen(
  gruppen: readonly { id: number; name: string }[],
  eine: (gruppeId: number) => Promise<BeitragAusgang>,
): Promise<BeitragErgebnis[]> {
  const ergebnisse: BeitragErgebnis[] = [];
  let gebremst = false;
  for (const g of gruppen) {
    const ausgang: BeitragAusgang = gebremst ? { art: 'offen' } : await eine(g.id);
    if (ausgang.art === 'nicht' && ausgang.gebremst) gebremst = true;
    ergebnisse.push({ gruppe: g.name, ausgang });
  }
  return ergebnisse;
}

/**
 * **Die Meldungen nach dem Start:** `gut` steht bei den Erfolgen, `problem` sagt genau, was fehlt. Die Abfrage läuft in
 * jedem Fall – das steht dabei, damit niemand sie noch einmal startet.
 */
export function beitragMeldungen(ergebnisse: readonly BeitragErgebnis[]): {
  gut: string | null;
  problem: string | null;
} {
  const da = ergebnisse.filter((e) => e.ausgang.art === 'da').map((e) => e.gruppe);
  const saetze: string[] = [];
  for (const { gruppe, ausgang } of ergebnisse) {
    if (ausgang.art === 'nicht')
      saetze.push(`Der Beitrag in „${gruppe}“ wurde nicht veröffentlicht: ${ausgang.warum}`);
    if (ausgang.art === 'unklar')
      saetze.push(
        `Ob der Beitrag in „${gruppe}“ veröffentlicht wurde, ist unklar: ${ausgang.warum} Bitte in ChurchTools nachsehen, bevor du ihn von Hand schreibst – sonst steht er doppelt da.`,
      );
  }
  const offen = ergebnisse.filter((e) => e.ausgang.art === 'offen').map((e) => e.gruppe);
  if (offen.length > 0) saetze.push(`In ${namenText(offen)} wurde es deshalb nicht mehr versucht.`);
  return {
    gut: da.length > 0 ? `Der Beitrag steht in ${namenText(da)}.` : null,
    problem: saetze.length > 0 ? `Die Abfrage läuft. ${saetze.join(' ')}` : null,
  };
}
