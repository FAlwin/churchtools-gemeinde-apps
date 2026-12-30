/**
 * **Die Dateien der Bühnenseite** (A17-6g): Name → Inhalt, base64. Im gebündelten Programm ersetzt `buendeln.mjs` dieses Modul
 * durch die fertigen Dateien; nur aus dem Repo (`npm start -w bruecke`) baut es sie hier beim ersten Aufruf.
 */
export type SeitenDateien = Readonly<Record<string, string>>;

let gebaut: Promise<SeitenDateien> | null = null;

export function buehneDateien(): Promise<SeitenDateien> {
  gebaut ??= import(new URL('../buehneBauen.mjs', import.meta.url).href)
    .then((m: unknown) => (m as { buehneBauen(): Promise<SeitenDateien> }).buehneBauen())
    .catch((f: unknown) => {
      gebaut = null; // beim nächsten Aufruf noch einmal
      throw f;
    });
  return gebaut;
}
