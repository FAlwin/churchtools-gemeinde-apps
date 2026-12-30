/**
 * **Der Speicher der Erweiterung** – Anschluss, eigenes Modul und das Lesen eines Dokuments aus einer Kategorie: EINE
 * Stelle für den Plan „neue Gliederung“ (O7-1) und „Was das Organigramm zeigt“ (O7b-7). Die Regeln für Version,
 * Konflikt und Nachlesen stehen in `@shared/ct/versionierterWert`.
 */
import { kategorieSuchen, modulSuchen, werteLesen } from '@shared/ct/modulDaten';
import { merkeVersprechen } from '@shared/ct/versprechenMerker';
import {
  dokumentLesen,
  type Dokumentart,
  type SpeicherErgebnis,
  type SpeicherGrund,
  type Versioniert,
} from '@shared/ct/versionierterWert';
import { kuerzelAusBasis } from '@ui/erweiterung/kuerzel';
import { versionPortFuer } from '@ui/ct/modulPort';

export const port = versionPortFuer(() => kuerzelAusBasis(import.meta.env.BASE_URL));

/** Die ID des eigenen Moduls – je Sitzung einmal gesucht; ein Fehlschlag wird nicht gemerkt. */
const modulSuche = merkeVersprechen<number>();
export const modulId = () => modulSuche.hole('modul', () => modulSuchen(port, 'Das Organigramm'));

/**
 * Was beim Lesen eines Dokuments herauskommt:
 * - `da`: gelesen und im erwarteten Format,
 * - `keine`: Es gibt keinen Wert (keine Kategorie – noch nie gespeichert oder ChurchTools zeigt sie einem nicht –
 *   oder eine Kategorie ohne Wert),
 * - `unlesbar`: Es GIBT einen Wert, aber `aus` erkennt ihn nicht (andere Fassung, beschädigt). Das ist **nicht**
 *   „keine“: Wer ihn für leer hält und neu anlegt, legt einen zweiten daneben. `version` steht dabei, wenn nur der Inhalt nicht zu
 *   lesen ist – damit lässt er sich bewusst ersetzen; ohne `version` (anderes Format) nicht,
 * - `fehler`: nicht lesbar (abgemeldet, kein Recht, vorübergehend).
 */
export type KategorieDokument<T> =
  | { art: 'da'; daten: Versioniert<T> }
  | { art: 'keine' }
  | { art: 'unlesbar'; version?: number }
  | { art: 'fehler'; grund: SpeicherGrund };

/** Ein Fehler beim Lesen oder Schreiben als Grund – abgemeldet, kein Recht oder vorübergehend. */
export const grundAus = (e: unknown): SpeicherGrund =>
  port.istAbgemeldet(e) ? 'abgemeldet' : port.istKeinRecht(e) ? 'kein-recht' : 'voruebergehend';

/** Ein Dokument frisch lesen und dabei „keine“ von „unlesbar“ unterscheiden. */
export async function dokumentGenau<T>(
  kuerzel: string,
  art: Dokumentart,
  aus: (roh: unknown) => T | null,
): Promise<KategorieDokument<T>> {
  let modul: number;
  let kategorie: number | null;
  try {
    modul = await modulId();
    kategorie = await kategorieSuchen(port, modul, kuerzel);
  } catch (e) {
    return { art: 'fehler', grund: grundAus(e) };
  }
  if (kategorie === null) return { art: 'keine' };
  const l = await dokumentLesen<unknown>(port, modul, kategorie, art);
  if (!l.ok) return { art: 'fehler', grund: l.grund };
  if (l.daten === null) {
    // Kein Wert „unserer“ Art – aber steht überhaupt etwas in der Kategorie (andere Fassung, kein JSON)? Dann ist sie
    // nicht leer, nur nicht lesbar: Wer sie für leer hielte und neu anlegte, legte einen zweiten Wert daneben.
    try {
      return (await werteLesen(port, modul, kategorie)).length > 0
        ? { art: 'unlesbar' }
        : { art: 'keine' };
    } catch (e) {
      return { art: 'fehler', grund: grundAus(e) };
    }
  }
  const inhalt = aus(l.daten.inhalt);
  return inhalt === null
    ? { art: 'unlesbar', version: l.daten.version }
    : { art: 'da', daten: { ...l.daten, inhalt } };
}

/** Wie `LeseErgebnis` – dazu `unlesbar`: Es steht etwas da, aber diese Fassung der Erweiterung erkennt es nicht. */
export type LeseGrund = SpeicherGrund | 'unlesbar';
export type DokumentErgebnis<T> =
  | { ok: true; daten: Versioniert<T> | null }
  | { ok: false; grund: LeseGrund; version?: number };

/**
 * Ein Dokument frisch lesen, für den Plan und „Was das Organigramm zeigt“. Keine Kategorie (noch nie gespeichert – oder
 * ChurchTools zeigt sie einem nicht, weil das Leserecht fehlt) = kein Dokument. **„Unlesbar“ ist nicht „keins“**
 * (30.12.2026): Die Seite sagt, was los ist, und bietet nichts Neues an, solange noch etwas dasteht.
 */
export async function dokumentAusKategorie<T>(
  kuerzel: string,
  art: Dokumentart,
  aus: (roh: unknown) => T | null,
): Promise<DokumentErgebnis<T>> {
  const r = await dokumentGenau(kuerzel, art, aus);
  if (r.art === 'da') return { ok: true, daten: r.daten };
  if (r.art === 'keine') return { ok: true, daten: null };
  if (r.art === 'fehler') return { ok: false, grund: r.grund };
  return { ok: false, grund: 'unlesbar', version: r.version };
}

/** Wie `SpeicherErgebnis` – dazu `unlesbar`: Es steht etwas da, das diese Fassung nicht erkennt; nichts geschrieben. */
export type SpeicherErgebnisGenau<T> =
  | { ok: true; daten: Versioniert<T> | null }
  | { ok: false; grund: LeseGrund; jetzt?: Versioniert<T> | null };

/**
 * **„Unlesbar ist nicht keins“ auch beim Schreiben** (30.12.2026): Der gemeinsame Speicher sieht einen Wert in anderem Format gar
 * nicht – er legte beim ersten Speichern einen zweiten daneben und meldete nach einem Konflikt „nichts mehr da“. Beides
 * heißt hier `unlesbar`. Wer den Wert bewusst ersetzt, gibt seine Version als `erwartet` mit.
 */
export async function genauSchreiben<T>(
  kuerzel: string,
  art: Dokumentart,
  aus: (roh: unknown) => T | null,
  erwartet: number | null,
  tun: () => Promise<SpeicherErgebnis<T>>,
): Promise<SpeicherErgebnisGenau<T>> {
  const istUnlesbar = async () => (await dokumentGenau(kuerzel, art, aus)).art === 'unlesbar';
  const unlesbar = { ok: false, grund: 'unlesbar' } as const;
  if (erwartet === null && (await istUnlesbar())) return unlesbar;
  const r = await tun();
  if (r.ok || r.jetzt === undefined) return r;
  if (r.jetzt === null) return (await istUnlesbar()) ? unlesbar : r;
  const inhalt = aus(r.jetzt.inhalt);
  return inhalt === null ? unlesbar : { ...r, jetzt: { ...r.jetzt, inhalt } };
}

/** Nur für Tests. */
export function _vergissModul(): void {
  modulSuche.vergiss();
}
