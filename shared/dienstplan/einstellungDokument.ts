/**
 * **Ein Dokument in der Kategorie „Einstellungen“ des Dienstplaners – lesen und speichern** (A17-3; herausgezogen aus
 * `abfragenSpeicher.ts`, damit der Schalter „ProPresenter schaltet mit“ nicht die dritte Kopie wird). Jedes Dokument hat seine
 * eigene `art` – `versionierterWert` filtert beim Lesen danach, die anderen Werte der Kategorie (Betriebsart, Abfragen je
 * Dienstgruppe, ProPresenter) bleiben unberührt. **Nie in ein fremdes Dokument schreiben:** Dessen Schema würfe die eigenen
 * Felder beim nächsten Speichern weg (`einstellungenAus` der Betriebsart z. B. kennt nur `betriebsart`).
 *
 * Hausregeln wie `einstellungenLesen`/`einstellungenSpeichern`:
 *  - **Ohne Wert, ohne Kategorie oder bei unbekannter Form gilt der Standard.**
 *  - **Ein Lesefehler ist ein eigenes Ergebnis** (`fehler`), kein „kein Wert“ – wer ihn sieht, speichert nicht.
 *  - **Geschrieben wird nie automatisch wiederholt**, erfolgreich ist erst, was nachgelesen dasteht.
 *  - Geschrieben wird nur, was `aus` wieder lesen würde – sonst wäre das Gespeicherte beim nächsten Lesen „unlesbar“.
 *
 * Die Betriebsart (`liveEinstellungen.ts`) liefert ihren Stand in eigener Form (`betriebsart` statt `inhalt`) und nutzt den
 * Baustein deshalb (noch) nicht.
 */
import { kategorieSicherstellen, kategorieSuchen } from '../ct/modulDaten';
import {
  dokumentLesen,
  dokumentSpeichern,
  type Dokumentart,
  type SpeicherErgebnis,
  type SpeicherGrund,
  type VersionPort,
  type Versioniert,
} from '../ct/versionierterWert';
import { EINSTELLUNGEN_KATEGORIE } from './liveEinstellungen';

/** Was beim Lesen herauskommt. `inhalt` gilt **immer** (Standard, wenn nichts Lesbares dasteht). */
export interface DokumentStand<T> {
  inhalt: T;
  /** Der gespeicherte Wert samt Version – `null`: es gibt keinen (oder er war nicht zu lesen, dann steht `fehler` da). */
  gespeichert: Versioniert<T> | null;
  /** Der Wert war da, hatte aber nicht das erwartete Format – es gilt der Standard; Speichern ersetzt ihn. */
  unlesbar: boolean;
  /** Nicht lesbar (abgemeldet, kein Recht, vorübergehend) – dann gilt der Standard und es darf nicht gespeichert werden. */
  fehler: SpeicherGrund | null;
}

export interface EinstellungDokument<T> {
  art: Dokumentart;
  /** Ein gespeicherter Inhalt – `null`, wenn er nicht diese Form hat. */
  aus: (roh: unknown) => T | null;
  standard: () => T;
  /** Meldung bei fehlendem Recht. */
  verweigert: string;
}

function grundAus(p: VersionPort, e: unknown): SpeicherGrund {
  if (p.istAbgemeldet(e)) return 'abgemeldet';
  if (p.istKeinRecht(e)) return 'kein-recht';
  return 'voruebergehend';
}

/**
 * **Frisch lesen.** Die ID des Moduls kommt als Funktion (`modul`), weil die Suche nach ihr selbst scheitern kann – auch das
 * ist dann ein Lesefehler und kein „kein Wert“. Keine Kategorie (noch nie gespeichert – oder ChurchTools zeigt sie einem
 * nicht) = Standard.
 */
export async function dokumentStandLesen<T>(
  d: EinstellungDokument<T>,
  p: VersionPort,
  modul: () => Promise<number>,
): Promise<DokumentStand<T>> {
  const standard = (teil: Partial<DokumentStand<T>> = {}): DokumentStand<T> => ({
    inhalt: d.standard(),
    gespeichert: null,
    unlesbar: false,
    fehler: null,
    ...teil,
  });
  let modulId: number;
  let kategorie: number | null;
  try {
    modulId = await modul();
    kategorie = await kategorieSuchen(p, modulId, EINSTELLUNGEN_KATEGORIE.kuerzel);
  } catch (e) {
    return standard({ fehler: grundAus(p, e) });
  }
  if (kategorie === null) return standard();
  const l = await dokumentLesen<unknown>(p, modulId, kategorie, d.art);
  if (!l.ok) return standard({ fehler: l.grund });
  if (l.daten === null) return standard();
  const inhalt = d.aus(l.daten.inhalt);
  return inhalt
    ? { inhalt, gespeichert: { ...l.daten, inhalt }, unlesbar: false, fehler: null }
    : standard({ gespeichert: { ...l.daten, inhalt: d.standard() }, unlesbar: true });
}

/**
 * **Speichern.** `erwartet` ist die gesehene Version (`null` = es gab keinen Wert). Steht inzwischen eine andere da, wird
 * nichts überschrieben (`konflikt`). Die Kategorie wird bei Bedarf angelegt (nur Admins) und danach nachgesehen.
 */
export async function dokumentStandSpeichern<T>(
  d: EinstellungDokument<T>,
  p: VersionPort,
  modul: () => Promise<number>,
  neu: T,
  von: { personId: number; name: string },
  erwartet: number | null,
): Promise<SpeicherErgebnis<T>> {
  if (d.aus(neu) === null) throw new Error(`Ungültiger Inhalt für „${d.art.art}“.`);
  let modulId: number;
  let kategorie: number;
  try {
    modulId = await modul();
    kategorie = await kategorieSicherstellen(p, modulId, EINSTELLUNGEN_KATEGORIE, d.verweigert);
  } catch (e) {
    return { ok: false, grund: grundAus(p, e) };
  }
  return dokumentSpeichern(p, modulId, kategorie, d.art, neu, von, erwartet, d.verweigert);
}
