import { useMemo, useState, type Dispatch, type SetStateAction } from 'react';
import type { SetlistSong } from '@shared/types/index';
import type { ToastAktion } from '@ui/fenster/Toast';
import { anmerkungenKopieren, type KopierArt, type Umgesetzt } from '../services/annotations';
import { ANNO_DRAW_NS, levelPrefix } from '@shared/keys/index';
import { stricheAusEbene, stricheImSatz } from '../utils/stricheImSatz';
import {
  a4Mass,
  anmerkungsQuellen,
  seitenPaare,
  umsetzbar,
  zielHatNotizen,
  type AnmerkungsQuelle,
  type AnmerkungsZiel,
} from '../utils/anmerkungenUebernehmen';
import { anzeigeName } from '../utils/annotationLevelLabel';
import { hasStoredNotesForLevel, levelKeyOf } from '../utils/annotationKeys';
import type { QuelleZeile } from '../components/AnmerkungenUebernehmenFenster';

interface Args {
  song: SetlistSong;
  /** Das gezeigte Blatt (`anmerkungsZielFuer`) – `null` bei einer Datei oder solange es keine Seiten gibt. */
  ziel: AnmerkungsZiel | null;
  /** Die gewählte Version des Lieds – ist das Blatt noch nicht auf ihr, wird gewartet (nach „Ablauf ändern“). */
  gewaehlteVersion: string;
  /** Breite einer Seite des Lieds in Bildpunkten – die Striche werden auf dieses Maß eingepasst. */
  blattBreite: number | null;
  versionName: (versionKey: string) => string;
  /** Name eines Arrangements – `null`, wenn das Lied nur eins hat (dann nennt ihn niemand). */
  arrangementName: (arrangementId: number) => string | null;
  /** Ändert sich, wenn die Quellen neu gelesen werden sollen (Abgleich, Fenster auf). */
  neuLesen: string | number;
  setSyncTick: Dispatch<SetStateAction<number>>;
  showToast: (msg: string, aktion?: ToastAktion) => void;
}

const seitenText = (n: number) => (n === 1 ? '1 Seite' : `${n} Seiten`);

/**
 * „Nur Text“ ↔ „Akkorde & Text“ derselben Version (OSN N7d, Entscheidung 3): die Striche der Quelle über Teil, Zeile und
 * Wort in den Satz des Blatts setzen – und die eigenen so lesen, wie das Blatt sie zeigt (zum Dazulegen). `null`, wenn
 * die Quelle sich nicht umsetzen lässt (eine Seite ohne Lage, ein kaputtes Bild): dann wie bisher einpassen.
 */
async function amTeilUmsetzen(
  songId: number,
  q: AnmerkungsQuelle & { art: 'version' },
  ziel: AnmerkungsZiel,
): Promise<{ umgesetzt: Umgesetzt; uebrig: number[] } | null> {
  const zielSatz = { praefix: ziel.praefix!, satz: ziel.satz!, lage: ziel.lage! };
  const quelle = ANNO_DRAW_NS + levelPrefix(songId, q.versionKey, q.lyr, q.arrangementId);
  const [aus, eigen] = await Promise.all([
    stricheAusEbene(quelle, zielSatz),
    stricheImSatz(zielSatz).catch(() => undefined),
  ]);
  // Lassen sich die eigenen nicht lesen, lieber einpassen als in ein Bild mit zwei Sätzen dazulegen.
  if (!aus || eigen === undefined) return null;
  return {
    uebrig: aus.uebrig,
    umgesetzt: {
      striche: new Map(aus.seiten.map((s) => [s.key, s.bild])),
      inSatz: { satz: zielSatz.satz, lage: zielSatz.lage },
      eigene: (key) => {
        const neu = eigen?.find((e) => e.key === key);
        return neu ? neu.bild : localStorage.getItem(key);
      },
      praefix: zielSatz.praefix,
      umzug: eigen,
    },
  };
}

/**
 * **„Anmerkungen übernehmen“ am Liedblatt** (Alwin, 21.12.2026): welche Quellen es gibt, wie das Fenster sie zeigt,
 * und das Übernehmen samt „Rückgängig“. Regeln in `utils/anmerkungenUebernehmen.ts`, Kopieren in
 * `anmerkungenKopieren` (`services/annotations.ts`).
 */
export function useAnmerkungenUebernehmen({
  song,
  ziel,
  gewaehlteVersion,
  blattBreite,
  versionName,
  arrangementName,
  neuLesen,
  setSyncTick,
  showToast,
}: Args) {
  const [start, setStart] = useState<string | null>(null);
  // Das Blatt steht erst auf der gewählten Version, wenn der Seitenstrom neu gebaut ist – vorher würde ins alte Blatt
  // geschrieben (nach „Ablauf ändern“ am Original: ins Original selbst).
  const bereit = !!ziel && ziel.versionKey === gewaehlteVersion && !!blattBreite;

  // Liest den Gerätespeicher – nur neu, wenn sich Lied, Blatt oder `neuLesen` ändern (`ziel` hält der Aufrufer stabil).
  const quellen: AnmerkungsQuelle[] = useMemo(() => {
    void neuLesen; // nur Auslöser: der Gerätespeicher hat sich womöglich geändert
    return ziel ? anmerkungsQuellen(song, ziel) : [];
  }, [song, ziel, neuLesen]);

  const zeilen: QuelleZeile[] = useMemo(
    () =>
      ziel
        ? quellen.map((q) => {
            const { paare, uebrig } = seitenPaare(q, ziel);
            const gemeinsam = {
              id: q.id,
              zuordnung: paare.map((p) => ({ von: p.seite + 1, nach: p.seite + 1 })),
              uebrig: uebrig.map((s) => s + 1),
              // Am Teil können die Striche auf jede Seite des Blatts wandern – gefragt wird, wenn es irgendwo welche hat.
              zielBelegt: umsetzbar(q, ziel)
                ? zielHatNotizen(ziel.seiten.map((nach) => ({ nach })))
                : zielHatNotizen(paare),
              ...(umsetzbar(q, ziel) ? { amTeil: true } : {}),
            };
            if (q.art === 'datei')
              return {
                ...gemeinsam,
                titel: q.name,
                datei: true,
                dateiArt: q.type === 'pdf' ? 'PDF' : 'Bild',
                unter: `${q.type === 'pdf' ? 'PDF' : 'Bild'} · ${seitenText(q.seiten.length)}`,
              };
            const arr =
              q.arrangementId !== ziel.arrangementId ? arrangementName(q.arrangementId) : null;
            return {
              ...gemeinsam,
              titel: versionName(q.versionKey),
              datei: false,
              unter: [anzeigeName(q.lyr), arr && `Arrangement ${arr}`, seitenText(q.seiten.length)]
                .filter(Boolean)
                .join(' · '),
            };
          })
        : [],
    [quellen, ziel, versionName, arrangementName],
  );

  async function uebernehmen(quelleId: string, art: KopierArt): Promise<void> {
    const q = quellen.find((x) => x.id === quelleId);
    if (!q || !ziel || !bereit || !blattBreite) return;
    const { paare } = seitenPaare(q, ziel);
    const amTeil = umsetzbar(q, ziel) ? await amTeilUmsetzen(song.id, q, ziel) : null;
    const ergebnis = amTeil
      ? await anmerkungenKopieren(paare, art, undefined, undefined, amTeil.umgesetzt)
      : await anmerkungenKopieren(paare, art, a4Mass(blattBreite));
    setSyncTick((t) => t + 1);
    if (ergebnis.seiten === 0) {
      showToast('Nichts zu übernehmen.');
      return;
    }
    const meldung = amTeil
      ? amTeil.uebrig.length
        ? 'Anmerkungen übernommen. Was über das Blatt hinausging, blieb in der Quelle.'
        : 'Anmerkungen übernommen – an ihren Stellen im Text.'
      : 'Anmerkungen übernommen. Mit dem Lasso zurechtschieben.';
    showToast(meldung, {
      label: 'Rückgängig',
      onClick: () => {
        ergebnis.zuruecknehmen();
        setSyncTick((t) => t + 1);
        showToast('Übernehmen zurückgenommen.');
      },
    });
  }

  /**
   * Nach „Ablauf ändern“ am Original (Fund 1): die neue Version ist leer, die Anmerkungen liegen am Original. Gibt es
   * dort welche (in der gezeigten Darstellung und im gezeigten Arrangement), die Quelle für das Angebot – sonst `null`.
   */
  function originalAlsQuelle(): string | null {
    if (!ziel) return null;
    const ebene = { versionKey: 'original', lyr: ziel.lyr, arrangementId: ziel.arrangementId };
    if (!hasStoredNotesForLevel(song.id, 'original', ziel.lyr, ziel.arrangementId)) return null;
    return `v:${levelKeyOf(ebene)}`;
  }

  return { quellen: zeilen, bereit, start, setStart, uebernehmen, originalAlsQuelle };
}
