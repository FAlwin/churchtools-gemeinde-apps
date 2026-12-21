/**
 * **Akkord ohne Kapo – die Konto-Einstellung** (OS5): wo und wie der klingende Akkord neben dem gegriffenen steht. Gilt
 * für alle Lieder und – wie „Eigener Ablauf“ (`eigenerAblauf.ts`) – auf jedem Gerät des Kontos (`KONTO_ID`). Der Kapo
 * selbst bleibt je Lied (`SongSettings.capo`).
 *
 * Gespeichert wird je Teil nur, was von der Vorgabe (`OHNE_KAPO_VORGABE` in `ui/lied/ohneKapo.ts`) abweicht. Gelesen
 * fürs Blatt NUR in `pdfOptionsForSong` – darüber laufen Bildschirm, „Als PDF teilen“ und das Ablauf-PDF.
 */
import { KONTO_ID } from '@shared/keys/index';
import { OHNE_KAPO_VORGABE, type KapoStelle, type OhneKapo } from '@ui/lied/ohneKapo';
import { farbeAus, farbKennung, gleicheFarbe } from '@ui/lied/blattFarben';
import { lsSong, setLsSong } from './songVersions';
import { eigeneFarben, eigeneFarbenAbonnieren } from './eigeneFarben';

export type { OhneKapo };

const STELLEN: KapoStelle[] = ['aus', 'dahinter', 'davor'];

const hoerer = new Set<() => void>();
let zuletzt: OhneKapo | null = null;

/** Die Einstellung – bei gleichem Inhalt dasselbe Objekt (für `useSyncExternalStore`). */
export function ohneKapo(): OhneKapo {
  const stelle = lsSong('kapostelle', KONTO_ID);
  const klammer = lsSong('kapoklammer', KONTO_ID);
  const klein = lsSong('kapoklein', KONTO_ID);
  const farbe = lsSong('kapofarbe', KONTO_ID);
  const neu: OhneKapo = {
    stelle: STELLEN.includes(stelle as KapoStelle)
      ? (stelle as KapoStelle)
      : OHNE_KAPO_VORGABE.stelle,
    klammer: klammer === null ? OHNE_KAPO_VORGABE.klammer : klammer === '1',
    klein: klein === null ? OHNE_KAPO_VORGABE.klein : klein === '1',
    // Name einer festen oder `id` einer eigenen Farbe; entfernt oder unbekannt → Vorgabe (`farbeAus`).
    farbe: farbeAus(farbe, eigeneFarben()) ?? OHNE_KAPO_VORGABE.farbe,
  };
  if (
    zuletzt &&
    zuletzt.stelle === neu.stelle &&
    zuletzt.klammer === neu.klammer &&
    zuletzt.klein === neu.klein &&
    gleicheFarbe(zuletzt.farbe, neu.farbe) // auch der Ton einer eigenen – „Farbe ändern“ baut neu
  )
    return zuletzt;
  zuletzt = neu;
  return neu;
}

/**
 * Einen oder mehrere Teile ändern; was der Vorgabe gleicht, wird aus dem Speicher genommen. Die Farbe kommt als
 * Kennung (Name oder `id`, `farbKennung`).
 */
export function setOhneKapo(aenderung: Partial<Omit<OhneKapo, 'farbe'> & { farbe: string }>): void {
  const v = OHNE_KAPO_VORGABE;
  const bool = (b: boolean) => (b ? '1' : '0');
  if (aenderung.stelle !== undefined)
    setLsSong('kapostelle', KONTO_ID, aenderung.stelle === v.stelle ? null : aenderung.stelle);
  if (aenderung.klammer !== undefined)
    setLsSong(
      'kapoklammer',
      KONTO_ID,
      aenderung.klammer === v.klammer ? null : bool(aenderung.klammer),
    );
  if (aenderung.klein !== undefined)
    setLsSong('kapoklein', KONTO_ID, aenderung.klein === v.klein ? null : bool(aenderung.klein));
  if (aenderung.farbe !== undefined)
    setLsSong(
      'kapofarbe',
      KONTO_ID,
      aenderung.farbe === farbKennung(v.farbe) ? null : aenderung.farbe,
    );
  for (const h of hoerer) h();
}

/** Für `useSyncExternalStore`: Wer das Blatt baut, baut nach dem Umschalten neu (`useOhneKapo`). */
export function ohneKapoAbonnieren(h: () => void): () => void {
  hoerer.add(h);
  // Die Farbe kann eine eigene sein: ändert oder entfernt jemand sie, sieht das Blatt das auch.
  const weg = eigeneFarbenAbonnieren(h);
  return () => {
    hoerer.delete(h);
    weg();
  };
}
