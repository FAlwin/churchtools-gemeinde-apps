import type { Satzplan } from '@ui/lied/rollenAbbildung';
import type { Umgesetzt } from '../services/annotations';
import {
  ebeneMussUmrechnen,
  strichSeitenDer,
  stricheAusEbene,
  stricheImSatz,
} from './stricheImSatz';
import { bildLaden } from './rolleSpeichern';

type BlattZiel = { praefix?: string; satz?: Satzplan; lage?: string; seiten: readonly string[] };

/**
 * **Die Striche einer Quelle am Teil ins Blatt setzen** – für „Anmerkungen übernehmen“ (OSN N7d-1, die eigene andere
 * Ansicht) und das Übernehmen von Team-Notizen im eigenen Layout (N7d-2, der Spiegel der anderen Person): EINE Stelle.
 * Die Quelle über Teil, Zeile und Wort in den Satz des Blatts (`stricheAusEbene`), die eigenen Striche so, wie das Blatt
 * sie zeigt (zum Dazulegen, samt ihrem Umzug). `null` = nicht am Teil: eine Quellseite ohne Lage oder unlesbar, die
 * eigenen Striche sind umzurechnen, ließen sich aber nicht, oder die Bilder sind anders breit als das Blatt.
 * `verankerteMit`: auch verankerte Text-Notizen kopieren (aus einer fremden Ebene – die eigene andere Ansicht zeigt sie
 * schon). Liest nur.
 */
export async function insBlattUmsetzen(
  quellPraefix: string,
  ziel: BlattZiel,
  blattBreite: number,
  verankerteMit = false,
): Promise<{ umgesetzt: Umgesetzt; uebrig: number[] } | null> {
  if (!ziel.praefix || !ziel.satz || ziel.lage === undefined) return null;
  const zielSatz = { praefix: ziel.praefix, satz: ziel.satz, lage: ziel.lage };
  const [aus, eigen] = await Promise.all([
    stricheAusEbene(quellPraefix, zielSatz),
    stricheImSatz(zielSatz).catch(() => null),
  ]);
  if (!aus || (aus.breite && aus.breite !== blattBreite)) return null;
  return mitEigenen(zielSatz, ziel.seiten, aus.seiten, aus.uebrig, eigen, verankerteMit);
}

/**
 * **Die Striche einer Quelle UNVERÄNDERT ins Blatt** (OSN N7d-2): Team-Notizen im Layout der anderen Person – das Blatt
 * steht in ihrem Satz, ihre Striche stehen, wie sie gespeichert sind, Seite auf Seite. Nur die eigenen Striche kommen so,
 * wie das Blatt sie zeigt (sonst sprängen sie beim Zusammenführen an die gemalte Stelle und verlören ihre Lage), und alles
 * wird mit der Lage des Blatts gespeichert. `null` wie oben – auch, wenn ein Bild anders breit ist als das Blatt.
 */
export async function insBlattRoh(
  quellPraefix: string,
  ziel: BlattZiel,
  blattBreite: number,
): Promise<{ umgesetzt: Umgesetzt; uebrig: number[] } | null> {
  if (!ziel.praefix || !ziel.satz || ziel.lage === undefined) return null;
  const zielSatz = { praefix: ziel.praefix, satz: ziel.satz, lage: ziel.lage };
  const seiten: { seite: number; key: string; bild: string }[] = [];
  for (const s of strichSeitenDer(quellPraefix, Object.keys(localStorage))) {
    const bild = localStorage.getItem(s.key);
    if (!bild) continue;
    const img = await bildLaden(bild);
    if (!img || img.naturalWidth !== blattBreite) return null;
    seiten.push({ seite: s.seite, key: zielSatz.praefix + s.seite, bild });
  }
  const eigen = await stricheImSatz(zielSatz).catch(() => null);
  return mitEigenen(zielSatz, ziel.seiten, seiten, [], eigen, true);
}

function mitEigenen(
  zielSatz: { praefix: string; satz: Satzplan; lage: string },
  blatt: readonly string[],
  seiten: readonly { key: string; bild: string }[],
  uebrig: number[],
  eigen: Awaited<ReturnType<typeof stricheImSatz>>,
  verankerteMit: boolean,
): { umgesetzt: Umgesetzt; uebrig: number[] } | null {
  // `null` heißt dort auch „ließ sich nicht lesen“ – dann nicht in ein Bild mit zwei Sätzen dazulegen.
  if (!eigen && ebeneMussUmrechnen(zielSatz)) return null;
  return {
    uebrig,
    umgesetzt: {
      striche: new Map(seiten.map((s) => [s.key, s.bild])),
      inSatz: { satz: zielSatz.satz, lage: zielSatz.lage },
      eigene: (key) => {
        const neu = eigen?.find((e) => e.key === key);
        return neu ? neu.bild : localStorage.getItem(key);
      },
      praefix: zielSatz.praefix,
      umzug: eigen,
      blatt,
      ...(verankerteMit ? { verankerteMit } : {}),
    },
  };
}
