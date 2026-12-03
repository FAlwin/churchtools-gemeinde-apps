/**
 * Der Ablauf „Neues Lied anlegen" (#322, Schritt 10b) – **zwei bis vier Schritte, die einzeln
 * scheitern können.**
 *
 * Anlegen (Lied + Arrangement, serverseitig ein Aufruf), auf Wunsch der Ablauf-Eintrag, danach das
 * Notenblatt aus SongSelect (mit Akkorden, oder – hat CCLI keine – nur der Liedtext, #1262). Warum das ein Hook mit Tests ist und nicht in der Komponente steht: Hier
 * liegen die Regeln, die sich nicht ansehen lassen, ohne sie auszulösen –
 *
 *  - **ein Fehlschlag beim Notenblatt macht das Lied nicht ungültig.** Es existiert; die Oberfläche
 *    muss es öffnen können und trotzdem sagen, was fehlt.
 *  - **nach einem `502` ist der Zustand ungewiss, nicht „nichts passiert".** `schreibe()` meldet 502
 *    sowohl, wenn ChurchTools den Aufruf abgelehnt hat (nichts entstanden), als auch wenn das Lied
 *    entstanden ist und danach etwas schiefging (kein Arrangement, keine ID in der Antwort). Ein
 *    einfaches „Erneut versuchen" wäre hier die Einladung zum Doppel – deshalb verlangt der zweite
 *    Versuch einen zweiten, ausdrücklichen Klick.
 *
 * **Nichts wird automatisch wiederholt** (siehe `songErstellen.ts` und `schreibe()`).
 */
import { useState } from 'react';
import type { SongSelectTreffer } from '@shared/types/index';
import { useLiedAnlegen } from './liedDaten';
import { useLiedZugriff } from './liedZugriff';
import { auftragAus, notenblattPlan, type NeuesLiedFormular } from './liedFormular';
import { useNotenblatt } from './useNotenblatt';

/** Was aus dem Anlegen wurde – **einschließlich der Teilerfolge.** */
export interface NeuesLiedErgebnis {
  songId: number;
  arrangementId: number;
  /** Der Name, wie er angelegt wurde – für die Erfolgsmeldung. */
  name: string;
  /** Hat das Lied jetzt ein Notenblatt aus SongSelect? */
  notenblatt: boolean;
  /**
   * Woher das Notenblatt kam – für den Satz in der Erfolgsansicht: `songselect` (mit Akkorden), `songselect-text`
   * (nur der Liedtext von SongSelect, #1262) oder `eigenes` (im Editor geschrieben).
   */
  notenblattQuelle: 'songselect' | 'songselect-text' | 'eigenes' | null;
  /**
   * Was außerdem gesagt werden muss: Notenblatt nicht geholt, Ablauf-Eintrag fehlgeschlagen.
   *
   * **Sätze, keine Codes** – sie stehen so in der Erfolgsansicht. Ein leeres Feld heißt: alles hat
   * geklappt.
   */
  hinweise: string[];
}

interface Args {
  /** Darf die Gemeinde CCLI SongSelect nutzen? Ohne das Recht wird kein Notenblatt geholt. */
  canUseCcli: boolean;
}

export function useNeuesLied({ canUseCcli }: Args) {
  const quelle = useLiedZugriff();
  const anlegenMutation = useLiedAnlegen();
  const [laeuft, setLaeuft] = useState(false);
  const [fehler, setFehler] = useState<string | null>(null);
  /**
   * Nach einem `502`: Der Zustand in ChurchTools ist ungewiss (siehe Kopf). Der Knopf heißt dann
   * „Trotzdem erneut anlegen" – so kann niemand versehentlich ein zweites Lied erzeugen, und wer
   * nachgesehen hat, kommt trotzdem weiter.
   */
  const [ungewiss, setUngewiss] = useState(false);
  const [ergebnis, setErgebnis] = useState<NeuesLiedErgebnis | null>(null);

  /** Setzt alles zurück – für „Noch ein Lied anlegen". */
  const zuruecksetzen = (): void => {
    setFehler(null);
    setUngewiss(false);
    setErgebnis(null);
    notenblatt.zuruecksetzen();
  };

  /* ---------------------------------------------- Notenblatt bearbeiten (Editor nach dem Anlegen) */

  /**
   * **Der Editor nach dem Anlegen** (Wunsch Alwin, 04.09.2026) – als Angebot, nicht als Schritt.
   *
   * Ein selbst eingetipptes Lied war bis dahin nach dem Anlegen leer: Man musste es öffnen, eine
   * Version anlegen, den Text tippen. Jetzt steht in der Erfolgsansicht „Notenblatt schreiben":
   * leerer Editor mit Titel/Tonart/Nummer als ChordPro-Gerüst – oder, wenn SongSelect ein Blatt
   * geliefert hat, genau dieses zum Anpassen. Die Mechanik liegt in `useNotenblatt` – dieselbe wie im
   * Stammdaten-Blatt.
   */
  const notenblatt = useNotenblatt(
    ergebnis ? { songId: ergebnis.songId, arrangementId: ergebnis.arrangementId } : null,
  );

  const notenblattText = (formular: NeuesLiedFormular): Promise<string> =>
    ergebnis
      ? notenblatt.text(
          { title: ergebnis.name, key: formular.key, ccli: formular.ccli },
          ergebnis.notenblatt,
        )
      : Promise.resolve('');

  const notenblattSpeichern = async (text: string): Promise<boolean> => {
    const ok = await notenblatt.speichern(text);
    if (ok && ergebnis) setErgebnis({ ...ergebnis, notenblatt: true, notenblattQuelle: 'eigenes' });
    return ok;
  };

  const anlegen = async (
    formular: NeuesLiedFormular,
    categoryId: number,
    treffer: SongSelectTreffer | null,
  ): Promise<void> => {
    if (laeuft) return;
    setLaeuft(true);
    setFehler(null);
    setUngewiss(false);

    try {
      const angelegt = await anlegenMutation.mutateAsync(auftragAus(formular, categoryId));

      const hinweise: string[] = [];

      let notenblatt = false;
      let nurText = false;
      let plan = notenblattPlan(formular, treffer, canUseCcli);
      if (plan && 'art' in plan && plan.art === 'pruefen') {
        // Von Hand eingetippte Nummer: erst fragen, was SongSelect für dieses Lied hat (#1262). **Nur die Auskunft
        // entscheidet** – scheitert die Abfrage (Netz, 502), bleibt es beim ChordPro-Versuch wie bisher; aus einem
        // Fehler wird nie ein Text-Blatt.
        const gefunden = await quelle.songSelectLied(plan.songNumber).catch(() => null);
        const genauer = gefunden ? notenblattPlan(formular, gefunden, canUseCcli) : null;
        plan =
          genauer && !('art' in genauer && genauer.art === 'pruefen')
            ? genauer
            : { ...plan, art: 'chordPro' };
      }
      if (plan && 'grund' in plan) {
        hinweise.push(plan.grund);
      } else if (plan) {
        const art = plan.art === 'liedtext' ? 'liedtext' : 'chordPro';
        try {
          await quelle.notenblattAusSongSelect(
            angelegt.songId,
            angelegt.arrangementId,
            plan.songNumber,
            art,
          );
          notenblatt = true;
          nurText = art === 'liedtext';
        } catch (e) {
          // Das Lied bleibt bestehen – nur das Blatt fehlt. Der Grund kommt vom Server (Lizenz, Netz),
          // damit klar ist, ob ein zweiter Versuch überhaupt Sinn hat (#270).
          hinweise.push(
            `Das Notenblatt${art === 'liedtext' ? ' mit dem Liedtext' : ''} konnte nicht aus SongSelect geholt werden: ${
              e instanceof Error ? e.message : 'unbekannter Fehler'
            } Im Lied-Menü unter „Bearbeiten" → „Dateien verwalten" lässt es sich nachholen.`,
          );
        }
      }

      setErgebnis({
        songId: angelegt.songId,
        arrangementId: angelegt.arrangementId,
        name: formular.name.trim(),
        notenblatt,
        notenblattQuelle: notenblatt ? (nurText ? 'songselect-text' : 'songselect') : null,
        hinweise,
      });
    } catch (e) {
      setFehler(e instanceof Error ? e.message : 'Das Anlegen ist fehlgeschlagen.');
      if (quelle.anlegenUngewiss(e)) setUngewiss(true);
    } finally {
      setLaeuft(false);
    }
  };

  return {
    anlegen,
    laeuft,
    fehler,
    ungewiss,
    ergebnis,
    zuruecksetzen,
    notenblattText,
    notenblattSpeichern,
    notenblattLaeuft: notenblatt.laeuft,
    notenblattFehler: notenblatt.fehler,
  };
}
