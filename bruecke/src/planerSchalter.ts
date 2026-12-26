/**
 * **Der Planer-Schalter „ProPresenter schaltet die Live-Ansicht mit“ aus Sicht der Brücke** (A17-3). Die Planer stellen ihn
 * im Dienstplaner ein (Dokument `dienstplaner-propresenter` in der Kategorie „Einstellungen“, Regeln in
 * `shared/propresenter/einstellung.ts`); die Brücke liest ihn beim Start und danach alle 10 Minuten.
 *
 * - **Vor dem ersten Lesen gilt der Standard „an“** – wie ohne gespeicherten Wert.
 * - **Ein Lesefehler ändert nichts** (vorübergehend ist nicht ungültig): Es bleibt der zuletzt gelesene Wert.
 * - Mitgeschaltet wird nur, wenn dieser Schalter **und** `mitschalten` in `einstellungen.json` an sind (`start.ts`).
 */
import { modulSuchen } from '@shared/ct/modulDaten';
import type { VersionPort } from '@shared/ct/versionierterWert';
import { ppEinstellungLesen, STANDARD_PP_EINSTELLUNG } from '@shared/propresenter/einstellung';
import { stoerungen } from './stoerungen';

/** Alle 10 Minuten neu lesen – wie die Terminliste der Runde. */
export const PLANER_SCHALTER_MS = 10 * 60_000;

export function planerSchalter(o: {
  speicher: VersionPort;
  wer: string;
  log: (text: string) => void;
}) {
  let an = STANDARD_PP_EINSTELLUNG.mitschalten;
  let modul: number | null = null;
  const stoerung = stoerungen(o.log);
  const modulId = async () => (modul ??= await modulSuchen(o.speicher, o.wer));

  return {
    /** Der zuletzt gelesene Stand (vor dem ersten Lesen: an). */
    an: () => an,
    /** Neu lesen. Wirft nie – ein Fehler kommt ins Protokoll, der Wert bleibt. */
    async lesen(): Promise<void> {
      const s = await ppEinstellungLesen(o.speicher, modulId);
      if (s.fehler) {
        stoerung.melden(
          'planer',
          `Planer-Schalter „Mitschalten“ nicht lesbar (${s.fehler}) – es bleibt „${an ? 'an' : 'aus'}“`,
        );
        return;
      }
      stoerung.behoben('planer', 'Planer-Schalter „Mitschalten“ wieder lesbar');
      if (s.inhalt.mitschalten !== an) {
        an = s.inhalt.mitschalten;
        o.log(`Planer-Schalter „Mitschalten“ ist jetzt ${an ? 'an' : 'aus'} (Dienstplaner)`);
      }
    },
  };
}
