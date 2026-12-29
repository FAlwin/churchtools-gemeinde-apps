/**
 * **Einen großen Wert in Teilen speichern** – der EINE Ablauf für Kopf + Teile (`teile.ts`), genutzt von Protokollen
 * (Speichern, Freigeben, Zurücknehmen, Beginnen) und Website (`einheitSpeichern`):
 *
 * 1. neue Teile anlegen (außer, sie liegen schon vollständig da),
 * 2. nachlesen: Sind sie vollständig?
 * 3. Kopf umstellen – auf dem frisch gelesenen Stand,
 * 4. nachlesen: Zeigt der Kopf auf den neuen Stand?
 * 5. erst jetzt die alten Teile löschen.
 *
 * **Warum so:** Ein `201` ist kein Beleg (Lehre vom 11.08.2026), darum wird nach jedem Schreiben nachgelesen. Bricht es
 * unterwegs ab, zeigt der Kopf weiter auf einen vollständigen Stand. **Jeder Fehler wird geworfen** (vorübergehend ist
 * nicht ungültig) – **nur das Aufräumen darf scheitern**, das nächste Speichern räumt mit auf.
 *
 * Was ein Kopf ist, wann nicht geschrieben werden darf und was bei Misslingen gesagt wird, bestimmt der Aufrufer.
 */
import { wertAnlegen, wertLoeschen, type ModulPort } from './modulDaten';

export interface TeileAuftrag<F, A> {
  port: ModulPort;
  modul: number;
  kategorie: number;
  /** Meldung bei fehlendem Recht. */
  verweigert: string;
  /** Der neue Stand (aus `teileBauen`) und die fertigen Teil-Werte. */
  stand: string;
  werte: readonly string[];
  /** Vor dem Schreiben gelesen: Liegen die Teile darin schon, werden sie nicht noch einmal angelegt. `null` = immer anlegen. */
  zuerst: F | null;
  frisch: () => Promise<F>;
  /** Liegt in diesem Stand der neue Inhalt vollständig da? */
  vollstaendig: (f: F) => boolean;
  teileFehlen: () => Error;
  /** Kopf auf den neuen Stand schreiben. Liefert es eine Abweisung, wurde nicht geschrieben – dann endet der Ablauf. */
  kopfUmstellen: (f: F) => Promise<A | null>;
  /** Den nachgelesenen Kopf prüfen: werfen oder abweisen, solange er nicht auf den neuen Stand zeigt. */
  kopfPruefen: (f: F) => A | null;
  /** Alle Teile dieses Werts (Wert-ID und Stand) – was nicht den neuen Stand trägt, wird zum Schluss gelöscht. */
  teile: (f: F) => readonly { id: number; stand: string }[];
  /** `console.warn`, wenn ein alter Teil nicht zu löschen ist. */
  warnung: string;
}

/** `danach` = der zuletzt gelesene Stand (nach dem Umstellen des Kopfs). */
export type TeileErgebnis<F, A> =
  | { art: 'gespeichert'; danach: F }
  | { art: 'abgewiesen'; abweisung: A };

export async function teileSpeichern<F, A extends object = never>(
  q: TeileAuftrag<F, A>,
): Promise<TeileErgebnis<F, A>> {
  if (q.zuerst === null || !q.vollstaendig(q.zuerst))
    for (const w of q.werte) await wertAnlegen(q.port, q.modul, q.kategorie, w, q.verweigert);

  const mitTeilen = await q.frisch();
  if (!q.vollstaendig(mitTeilen)) throw q.teileFehlen();

  const nichtGeschrieben = await q.kopfUmstellen(mitTeilen);
  if (nichtGeschrieben) return { art: 'abgewiesen', abweisung: nichtGeschrieben };

  const danach = await q.frisch();
  const nichtDa = q.kopfPruefen(danach);
  if (nichtDa) return { art: 'abgewiesen', abweisung: nichtDa };

  for (const t of q.teile(danach)) {
    if (t.stand === q.stand) continue;
    try {
      await wertLoeschen(q.port, q.modul, q.kategorie, t.id, q.verweigert);
    } catch (e) {
      console.warn(q.warnung, t.id, e);
    }
  }
  return { art: 'gespeichert', danach };
}
