import { useCallback, useRef, useState } from 'react';
import { fehlerMeldung } from './zustand';

/**
 * **Speichern im Baukasten, eins nach dem anderen** (A5). Im Baukasten wird von selbst gespeichert – nach dem
 * Ziehen, beim Verlassen eines Felds, nach einer Pause beim Tippen. Jedes Speichern liest die Einstellungen frisch
 * und schreibt sie zurück (`aendereEinstellungen`); liefen zwei gleichzeitig, gewänne der letzte und die andere
 * Änderung wäre still weg. Darum eine Schlange: Jede Aufgabe beginnt erst, wenn die vorige fertig ist.
 *
 * Ein Fehler hält die Schlange nicht an – die folgenden Aufgaben laufen weiter, die Meldung bleibt stehen, bis
 * etwas wieder klappt („Nochmal“ wiederholt die gescheiterte Aufgabe).
 */
export type SchlangenStand =
  | { art: 'ruhe' }
  | { art: 'arbeitet' }
  | { art: 'fehler'; text: string; nochmal: () => void; feldId?: string };

/** Zu welcher Frage eine Aufgabe gehört – dann nennt die Fehlermeldung sie und zeigt sich an der Frage selbst. */
export interface Betrifft {
  feldId: string;
  /** Die Frage, wie der Gast sie liest (leer = Trennlinie). */
  name: string;
}

/** Ein Fehler an einer Frage bleibt stehen, bis diese Frage wieder gespeichert ist (E82: sonst wirkt sie gespeichert). */
type FeldFehler = { text: string; nochmal: () => void };

const NAME_MAX = 60;
/** „„Frage …“ wurde nicht gespeichert: <Grund>“ – lange Fragen gekürzt. */
export function fehlerText(grund: string, name?: string): string {
  if (name === undefined) return grund;
  const kurz = name.length > NAME_MAX ? `${name.slice(0, NAME_MAX).trimEnd()} …` : name;
  return `${kurz ? `„${kurz}“` : 'Die Trennlinie'} wurde nicht gespeichert: ${grund}`;
}

/**
 * `onFertig(text, umkehrbar)` nach jeder gelungenen Aufgabe – für die Leiste „Rückgängig“ der App. Hängt der Text
 * vom Ergebnis ab (z. B. „ausgeblendet – die Antworten bleiben“), wird statt des Texts eine Funktion übergeben.
 * (Bewusst nicht „liefert die Aufgabe einen Text, gilt der“: Das Hochladen eines Bilds liefert die Bildadresse –
 * die stand dann in der Leiste, gefunden vom Test.)
 */
export function useSchlange(onFertig: (text: string, umkehrbar: boolean) => void) {
  const [stand, setStand] = useState<SchlangenStand>({ art: 'ruhe' });
  /**
   * Wie viele Aufgaben bisher in die Schlange kamen – woran sich „danach wurde etwas gespeichert“ erkennen lässt. Am
   * `stand` geht das nicht: Ist eine Aufgabe schnell fertig, wird „arbeitet“ nie gezeichnet, nur das „ruhe“ danach.
   */
  const [auftraege, setAuftraege] = useState(0);
  /** Je Frage der letzte Fehler beim Speichern – bleibt auch stehen, wenn danach etwas anderes gelingt. */
  const [feldFehler, setFeldFehler] = useState<Record<string, FeldFehler>>({});
  const kette = useRef<Promise<void>>(Promise.resolve());
  const offen = useRef(0);
  const fertig = useRef(onFertig);
  fertig.current = onFertig;

  /** Den Fehler zu einer Frage wegräumen – sie ist gespeichert oder gibt es nicht mehr (sonst brächte „Nochmal“ sie zurück). */
  const vergiss = useCallback((feldId: string) => {
    setFeldFehler((f) => {
      if (!(feldId in f)) return f;
      const rest = { ...f };
      delete rest[feldId];
      return rest;
    });
  }, []);

  const tun = useCallback(
    (
      text: string | ((ergebnis: unknown) => string),
      aufgabe: () => Promise<unknown>,
      umkehrbar = true,
      betrifft?: Betrifft,
    ): Promise<boolean> => {
      offen.current++;
      setAuftraege((n) => n + 1);
      setStand({ art: 'arbeitet' });
      let ok = false;
      const lauf = kette.current.then(async () => {
        try {
          const r = await aufgabe();
          ok = true;
          offen.current--;
          if (offen.current === 0) setStand({ art: 'ruhe' });
          if (betrifft) vergiss(betrifft.feldId);
          fertig.current(typeof text === 'function' ? text(r) : text, umkehrbar);
        } catch (e) {
          offen.current--;
          const meldung = fehlerText(fehlerMeldung(e).text, betrifft?.name);
          const nochmal = () => void tun(text, aufgabe, umkehrbar, betrifft);
          if (betrifft)
            setFeldFehler((f) => ({ ...f, [betrifft.feldId]: { text: meldung, nochmal } }));
          setStand({ art: 'fehler', text: meldung, nochmal, feldId: betrifft?.feldId });
        }
      });
      kette.current = lauf;
      return lauf.then(() => ok);
    },
    [vergiss],
  );

  /** Läuft gerade etwas oder wartet etwas? (Dann darf der Baukasten seinen Zwischenstand nicht verwerfen.) */
  const laeuft = useCallback(() => offen.current > 0, []);

  // Ist es ruhig, aber eine Frage noch ungespeichert, zeigt die Leiste weiter deren Fehler.
  const ersterFeldFehler = Object.entries(feldFehler)[0];
  const angezeigt: SchlangenStand =
    stand.art === 'ruhe' && ersterFeldFehler
      ? { art: 'fehler', ...ersterFeldFehler[1], feldId: ersterFeldFehler[0] }
      : stand;

  return { stand: angezeigt, feldFehler, vergiss, tun, laeuft, auftraege };
}
