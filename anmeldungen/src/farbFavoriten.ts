/**
 * **Lieblingsfarben fürs Team** (B3) – die Erweiterungs-Seite der Ablage (Regeln und Format in
 * `@shared/anmeldung/farbFavoriten`): mit dem echten Anschluss an den Speicher (`modulPort`). Die Kategorie ist die der
 * Vorlagen (A5); eingerichtet wird sie dort, nicht hier.
 */
import { useCallback } from 'react';
import { ApiError } from '@ui/ct/fehler';
import { useLaden } from '@ui/ct/useLaden';
import { modulId, modulPort } from '@ui/ct/modulPort';
import { farbeUmschalten, farbenLesen } from '@shared/anmeldung/farbFavoriten';
import { VORLAGEN_NICHT_EINGERICHTET } from '@shared/anmeldung/vorlagenAblage';
import { darfBerechtigungenVerwalten } from './nachweise';
import { vorlagenEinrichten } from './vorlagenAblage';

const WER = 'Die Erweiterung „Anmeldungen“';

/** Was die Oberfläche zeigt, wenn das Merken aus irgendeinem anderen Grund nicht geklappt hat. */
export const MERKEN_GESCHEITERT = 'Merken hat nicht geklappt – bitte später noch einmal.';

/**
 * Die Lieblingsfarben. Kein Recht, Kategorie nicht zu sehen oder Modul nicht zu finden heißt „keine“ (ohne Meldung);
 * Netz, Drosselung und 5xx **werfen** – dann zeigt die Tafel einen Hinweis und lässt das Merken aus, statt später
 * eine leere Liste zu überschreiben.
 */
export async function eigeneFarbFavoriten(): Promise<string[]> {
  let modul: number;
  try {
    modul = await modulId(WER);
  } catch (e) {
    if (modulPort.istNichtGefunden(e) || modulPort.istKeinRecht(e)) return [];
    throw e;
  }
  const r = await farbenLesen(modulPort, modul);
  return r.art === 'gelesen' ? r.farben : [];
}

/**
 * **Eine Farbe merken oder entmerken** – liefert die Liste, wie sie danach in ChurchTools steht. Ein Admin richtet
 * vorher die Ablage ein (wie bei „Als Vorlage speichern“), alle anderen brauchen sie schon eingerichtet. Wirft mit
 * einer Meldung zum Anzeigen: die Einrichten-Meldung (kein Recht / Kategorie fehlt), „voll“ oder `MERKEN_GESCHEITERT`.
 */
export async function farbeMerken(hex: string, merken: boolean): Promise<string[]> {
  try {
    if (await darfBerechtigungenVerwalten()) await vorlagenEinrichten();
    return await farbeUmschalten(
      modulPort,
      await modulId(WER),
      hex,
      merken,
      VORLAGEN_NICHT_EINGERICHTET,
    );
  } catch (e) {
    // Kein Recht (401/403) und „voll“ (422) tragen eine Meldung, die sagt, was zu tun ist; alles andere ist technisch.
    if (
      modulPort.istKeinRecht(e) ||
      (e instanceof ApiError && (e.status === 403 || e.status === 422))
    )
      throw e;
    console.warn('Lieblingsfarbe: Merken hat nicht geklappt.', e);
    throw new Error(MERKEN_GESCHEITERT);
  }
}

/** Was die Tafel „Farben“ von den Lieblingsfarben weiß: lädt noch, nicht lesbar (Fehler) oder bereit. */
export type Favoriten = { art: 'laedt' } | { art: 'fehler' } | { art: 'bereit'; farben: string[] };

/**
 * **Die Lieblingsfarben für die Tafel** – geladen wird einmal, sobald das Design offen ist (`aktiv`), und beim nächsten
 * Öffnen frisch (die anderen haben inzwischen vielleicht etwas gemerkt). `merken` wirft mit einer Meldung zum Anzeigen
 * und lässt den gezeigten Stand dann, wie er ist.
 */
export function useFarbFavoriten(aktiv: boolean): {
  favoriten: Favoriten;
  merken: (hex: string, merken: boolean) => Promise<void>;
} {
  const { stand, setze } = useLaden(() => (aktiv ? eigeneFarbFavoriten() : null), [aktiv]);
  const merken = useCallback(
    async (hex: string, an: boolean) => {
      setze(await farbeMerken(hex, an));
    },
    [setze],
  );
  const favoriten: Favoriten =
    stand.art === 'fertig'
      ? { art: 'bereit', farben: stand.daten }
      : stand.art === 'fehler'
        ? { art: 'fehler' }
        : { art: 'laedt' };
  return { favoriten, merken };
}
