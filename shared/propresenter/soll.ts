/**
 * **Ablauf aus ChurchTools → Soll-Liste der Playlist** (A17-1, übertragen aus dem Prototyp `pp-test3-erweiterung/soll.js`).
 * Ohne Netz: Was ProPresenter weiß (Lieder in den Bibliotheken, Arrangements je Lied), holt der Aufrufer und gibt es fertig
 * hinein – die Brücke füllt es in A17-2.
 *
 * Reihenfolge: die des Ablaufs, so wie ChurchTools ihn liefert – **dieselbe**, in der `liveListe` (`shared/ct/liveAgenda.ts`)
 * die Stellen der Live-Ansicht zählt. Sortierten Playlist und Live-Stelle verschieden, zeigte ein Klick in ProPresenter auf
 * den falschen Punkt.
 */
import type { CtAgendaItem } from '../ct/typen';
import {
  KOPF_BEGINN,
  KOPF_VOR,
  punktSchluessel,
  type PpArrangement,
  type PpBibliothek,
  type PpEintrag,
  type PpPresentationInfo,
  type Schluessel,
  type SollEintrag,
} from './typen';

/** Unicode-NFC – ProPresenter und ChurchTools schreiben Umlaute verschieden zusammengesetzt (gemessen §6). */
export const nfc = (s: string | null | undefined): string => (s ?? '').normalize('NFC');

/**
 * **Wann zwei Titel dasselbe Lied meinen:** NFC, ohne den Arrangement-Zusatz von ProPresenter („Lied - [ Normal ]“), ohne
 * Groß/klein und Satzzeichen.
 */
export const vergleich = (s: string | null | undefined): string =>
  nfc(s)
    .replace(/\s*-\s*\[.*\]\s*$/, '')
    .toLowerCase()
    .replace(/[^\p{L}\p{N}]+/gu, ' ')
    .trim();

/** Farbe der Kopfzeilen – das Blau der ChurchTools-Oberfläche (#155DFC). */
const KOPF_FARBE = { red: 0.08, green: 0.36, blue: 0.99, alpha: 1 };

const kopf = (key: Schluessel, name: string): SollEintrag => ({
  key,
  eintrag: {
    id: { uuid: '', name, index: 0 },
    type: 'header',
    is_hidden: false,
    is_pco: false,
    header_color: { ...KOPF_FARBE },
  },
});

const platzhalter = (name: string): PpEintrag => ({
  id: { uuid: '', name, index: 0 },
  type: 'placeholder',
  is_hidden: false,
  is_pco: false,
});

/** „ (12 Min)“ hinter dem Namen eines Platzhalters – ohne Dauer nichts. */
const minuten = (sek: number | undefined): string => (sek ? ` (${Math.round(sek / 60)} Min)` : '');

/**
 * **Welche Lieder es in ProPresenter gibt:** Vergleichs-Titel → UUID der Präsentation. Stehen zwei gleich, gilt die erste
 * (Reihenfolge der Bibliotheken, wie ProPresenter sie liefert).
 */
export function liedKatalog(bibliotheken: readonly PpBibliothek[]): Map<string, string> {
  const katalog = new Map<string, string>();
  for (const b of bibliotheken) {
    for (const p of b.items ?? []) {
      const k = vergleich(p.name);
      if (!katalog.has(k)) katalog.set(k, p.uuid);
    }
  }
  return katalog;
}

/**
 * **Welches Arrangement ein Lied in der Playlist bekommt:** das gleichnamige zum Arrangement in ChurchTools, sonst „Normal“,
 * sonst das einzige. Gibt es keins davon, `null` – dann zeigt ProPresenter „Master“. Immer alle drei Angaben oder keine:
 * halbe lehnt ProPresenter mit 400 ab (§8).
 */
export function arrangementWahl(
  presentationUuid: string,
  arrangements: readonly PpArrangement[],
  ctArrangement: string | null | undefined,
): PpPresentationInfo | null {
  const gesucht = vergleich(ctArrangement);
  const passend =
    (gesucht ? arrangements.find((a) => vergleich(a.id.name) === gesucht) : undefined) ??
    arrangements.find((a) => a.id.name === 'Normal') ??
    (arrangements.length === 1 ? arrangements[0] : undefined);
  if (!passend) return null;
  return {
    presentation_uuid: presentationUuid,
    arrangement_name: passend.id.name,
    arrangement_uuid: passend.id.uuid,
  };
}

/** Die Präsentationen, deren Arrangements der Aufrufer für `sollListe` holen muss. */
export function benoetigteLieder(
  items: readonly CtAgendaItem[],
  katalog: ReadonlyMap<string, string>,
): string[] {
  const uuids = new Set<string>();
  for (const i of items) {
    if (i.type !== 'song' || !i.song) continue;
    const uuid = katalog.get(vergleich(i.song.title));
    if (uuid) uuids.add(uuid);
  }
  return [...uuids];
}

/**
 * **Die Soll-Liste:** Kopfzeilen aus den Überschriften, „Vor Beginn“/„Beginn“ wo der Ablauf keine eigene Überschrift hat,
 * Lieder als Präsentation (wenn es sie in ProPresenter gibt), alles andere als Platzhalter mit Titel und Dauer.
 * `arrangementsVon(uuid)` = Arrangements der Präsentation; `undefined` (nicht lesbar) → ohne Arrangement, also „Master“.
 */
export function sollListe(
  items: readonly CtAgendaItem[],
  katalog: ReadonlyMap<string, string>,
  arrangementsVon: (presentationUuid: string) => readonly PpArrangement[] | undefined,
): SollEintrag[] {
  const soll: SollEintrag[] = [];
  const erster = items[0];
  if (erster && erster.isBeforeEvent && erster.type !== 'header')
    soll.push(kopf(KOPF_VOR, 'Vor Beginn'));
  let beginn = false;
  for (const i of items) {
    if (!beginn && !i.isBeforeEvent) {
      beginn = true;
      if (i.type !== 'header') soll.push(kopf(KOPF_BEGINN, 'Beginn'));
    }
    const key = punktSchluessel(i.id);
    if (i.type === 'header') {
      soll.push(kopf(key, nfc(i.title)));
      continue;
    }
    if (i.type === 'song' && i.song) {
      const titel = nfc(i.song.title);
      const uuid = katalog.get(vergleich(titel));
      if (uuid) {
        const eintrag: PpEintrag = {
          id: { uuid, name: titel, index: 0 },
          type: 'presentation',
          is_hidden: false,
          is_pco: false,
        };
        const info = arrangementWahl(uuid, arrangementsVon(uuid) ?? [], i.song.arrangement);
        if (info) eintrag.presentation_info = info;
        soll.push({ key, eintrag });
        continue;
      }
      soll.push({ key, eintrag: platzhalter(`Lied: ${titel}${minuten(i.duration)}`) });
      continue;
    }
    soll.push({ key, eintrag: platzhalter(nfc(i.title) + minuten(i.duration)) });
  }
  return soll;
}
