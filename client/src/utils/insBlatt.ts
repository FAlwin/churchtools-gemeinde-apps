import type { Satzplan } from '@ui/lied/rollenAbbildung';
import type { Umgesetzt } from '../services/annotations';
import { ebeneMussUmrechnen, stricheAusEbene, stricheImSatz } from './stricheImSatz';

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
  ziel: {
    praefix?: string;
    satz?: Satzplan;
    lage?: string;
    seiten: readonly string[];
  },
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
  // `null` heißt dort auch „ließ sich nicht lesen“ – dann nicht in ein Bild mit zwei Sätzen dazulegen.
  if (!eigen && ebeneMussUmrechnen(zielSatz)) return null;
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
      blatt: ziel.seiten,
      ...(verankerteMit ? { verankerteMit } : {}),
    },
  };
}
