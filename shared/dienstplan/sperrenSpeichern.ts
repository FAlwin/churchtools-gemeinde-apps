/**
 * **Gesperrte Plätze speichern** (Zauberstab Z2) – nach dem Muster von `personenlisteSpeichern.ts`: Nur Regeln, der
 * Aufrufer reicht denselben Port herein wie bei den Entwürfen (`EntwurfPort`). Gelesen wird in `entwuerfe.ts`
 * (`Schubladeninhalt.sperren`), die reinen Änderungen stehen in `sperren.ts` – hier nur das Schreiben.
 *
 * Hausregeln wie überall im Speicher (Messungen: `entwuerfe.ts`): ein Wert hat keine Änderungszeit und keinen ETag, zwei
 * gleichzeitige `PUT` gehen beide durch und einer geht still verloren. Darum wird **frisch gelesen**, die Änderung auf den
 * frischen Stand gelegt, geschrieben und **nachgelesen** – Erfolg ist erst, was nachgelesen dasteht.
 *
 * **Kein `erwartet`:** Die Änderung ist ein **Delta auf den frischen Stand** (diese Plätze sperren, jene öffnen), kein
 * ganzer Stand – so geht eine fremde Änderung an anderen Plätzen nicht verloren, und wer gleichzeitig andere Plätze sperrt,
 * stört nicht. Kommt zwischen Lesen und Schreiben doch einer dazwischen, zeigt es das Nachlesen (`konflikt`, mit `jetzt`);
 * der Aufrufer wendet seine Änderung dann auf `jetzt` an und versucht es bewusst noch einmal.
 *
 * **Nie automatisch wiederholt.** Ein vorübergehender Fehler wirft nichts weg: Es wird nachgelesen; steht die eigene Fassung
 * dann doch da, ist es ein Erfolg. **Ein Dokument, das wir nicht lesen, wird nie überschrieben** (`unlesbar`). Ein leeres
 * Dokument (alles geöffnet) wird als leeres Dokument geschrieben, nie gelöscht – so bleiben Version und Zeit erhalten.
 */
import {
  MAX_ZEICHEN,
  nachleseUrteil,
  wertAendern,
  wertAnlegen,
  wertLoeschen,
} from '../ct/modulDaten';
import { grundAus, schubladeLesen, type EntwurfGrund, type EntwurfPort } from './entwuerfe';
import {
  aendereSperren,
  bewirkt,
  SPERREN_ART,
  SPERREN_FASSUNG,
  type SperrAenderung,
  type Sperren,
} from './sperren';
import type { PlatzOrt } from './einteilen';

export type SperrenErgebnis =
  | { ok: true; sperren: Sperren | null; bewirkt: { sperren: PlatzOrt[]; oeffnen: PlatzOrt[] } }
  /** `jetzt`: was nachgelesen dasteht (bei `konflikt` der Stand der anderen) – `null`: keine Sperren. */
  | { ok: false; grund: EntwurfGrund | 'unlesbar'; jetzt?: Sperren | null };

const VERWEIGERT =
  'ChurchTools erlaubt dir nicht, die gesperrten Plätze dieser Dienstgruppe zu ändern. Bitte die Verantwortlichen ' +
  'nach den Rechten für die Entwürfe der Gruppe fragen.';

/** Gleicher Inhalt (Termine samt Nummern) – die Schlüssel sind Zahlen und damit immer gleich geordnet. */
const gleich = (a: Sperren, b: Sperren): boolean =>
  JSON.stringify(a.termine) === JSON.stringify(b.termine);

/**
 * **Plätze sperren und öffnen.** Siehe oben. `heute` (`JJJJ-MM-TT`) bestimmt, welche Einträge zu alt sind
 * (`aendereSperren`).
 */
export async function sperrenAendern(
  p: EntwurfPort,
  modul: number,
  kategorie: number,
  aenderung: SperrAenderung,
  heute: string,
): Promise<SperrenErgebnis> {
  // 1. Frisch lesen. Ein Dokument, das wir nicht lesen, wird nicht angefasst.
  const erst = await schubladeLesen(p, modul, kategorie);
  if (!erst.ok) return { ok: false, grund: erst.grund };
  const da = erst.inhalt.sperren;
  if (da === 'unlesbar') return { ok: false, grund: 'unlesbar' };
  const wirkt = bewirkt(da, aenderung);
  // Es ändert sich nichts (etwa ein früherer Versuch, der doch angekommen ist) → Erfolg ohne Schreiben.
  if (wirkt.sperren.length === 0 && wirkt.oeffnen.length === 0)
    return { ok: true, sperren: da, bewirkt: wirkt };

  // 2. Schreiben – nie wiederholt. Erst die Doppelten (zwei gleichzeitige POST), dann das Dokument selbst.
  const neu: Sperren = {
    version: (da?.version ?? 0) + 1,
    zeit: p.jetzt(),
    termine: aendereSperren(da, aenderung, heute),
  };
  const text = JSON.stringify({ art: SPERREN_ART, fassung: SPERREN_FASSUNG, ...neu });
  if (text.length > MAX_ZEICHEN) return { ok: false, grund: 'zu-gross' };
  try {
    for (const w of erst.inhalt.sperrenDoppelt)
      await wertLoeschen(p, modul, kategorie, w.id, VERWEIGERT);
    if (erst.inhalt.sperrenWert)
      await wertAendern(p, modul, kategorie, erst.inhalt.sperrenWert.id, text, VERWEIGERT);
    else await wertAnlegen(p, modul, kategorie, text, VERWEIGERT);
  } catch (e) {
    const g = grundAus(p, e);
    if (g !== 'voruebergehend') return { ok: false, grund: g };
    // Gelöscht, während wir ändern wollten (gemessen: 404) – ein anderer war schneller.
    return nachlesen(
      p,
      modul,
      kategorie,
      neu,
      wirkt,
      p.istNichtGefunden(e) ? 'konflikt' : 'voruebergehend',
    );
  }

  // 3. Nachlesen – erst was dasteht, ist der Erfolg.
  return nachlesen(p, modul, kategorie, neu, wirkt, 'nicht-angekommen');
}

async function nachlesen(
  p: EntwurfPort,
  modul: number,
  kategorie: number,
  neu: Sperren,
  wirkt: { sperren: PlatzOrt[]; oeffnen: PlatzOrt[] },
  sonst: EntwurfGrund,
): Promise<SperrenErgebnis> {
  const l = await schubladeLesen(p, modul, kategorie);
  // Nicht lesbar: Ob es angekommen ist, weiß niemand – der Aufrufer behält die Eingabe.
  if (!l.ok) return { ok: false, grund: l.grund };
  const jetzt = l.inhalt.sperren;
  if (jetzt === 'unlesbar') return { ok: false, grund: 'unlesbar' };
  // Version, Zeit UND Inhalt müssen stimmen – derselbe Stand mit anderem Inhalt ist ein fremder Schreiber.
  const urteil = nachleseUrteil(jetzt, neu, !!jetzt && gleich(jetzt, neu), sonst);
  if (urteil === 'ok' && jetzt) return { ok: true, sperren: jetzt, bewirkt: wirkt };
  return { ok: false, grund: urteil === 'ok' ? sonst : urteil, jetzt };
}
