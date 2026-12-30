import {
  CSV_FEHLER_TEXT,
  CSV_MAX_ZEICHEN,
  csvLesen,
  type CsvZeile,
} from '@shared/dienstplan/csvLesen';

export interface CsvDatei {
  name: string;
  kopf: string[];
  zeilen: CsvZeile[];
}

const NEU_SPEICHERN = 'Öffne die Datei, speichere sie als „CSV UTF-8“ und wähle sie neu.';

/** Als UTF-8 – was keines ist, erkennt `csvLesen` an den Ersatzzeichen. */
const alsText = (f: Blob): Promise<string> =>
  new Promise((fertig, fehler) => {
    const r = new FileReader();
    r.onload = () => fertig(r.result as string);
    r.onerror = () => fehler(r.error ?? new Error('nicht lesbar'));
    r.readAsText(f, 'utf-8');
  });

/** Liest eine Datei vom Gerät – ganz oder gar nicht, mit einem Satz, was zu tun ist. Wirft nie. */
export async function dateiLesen(
  f: File,
): Promise<{ ok: true; datei: CsvDatei } | { ok: false; text: string }> {
  const nein = (text: string) => ({ ok: false as const, text });
  // Vor dem Lesen: Es sind nie mehr Zeichen als Bytes.
  if (f.size > CSV_MAX_ZEICHEN) return nein(CSV_FEHLER_TEXT['zu-gross']);
  let text: string;
  try {
    text = await alsText(f);
  } catch {
    return nein('Die Datei ließ sich nicht öffnen. Bitte wähle sie noch einmal.');
  }
  const r = csvLesen(text);
  if (!r.ok) return nein(r.fehler === 'anfuehrung' ? `${r.text} ${NEU_SPEICHERN}` : r.text);
  if (r.nichtUtf8) return nein(`Umlaute sind in der Datei nicht lesbar. ${NEU_SPEICHERN}`);
  if (r.zeilen.length === 0) return nein('In der Datei steht nur die Überschrift.');
  return { ok: true, datei: { name: f.name, kopf: r.kopf, zeilen: r.zeilen } };
}
