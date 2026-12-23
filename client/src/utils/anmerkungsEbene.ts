import type { PageTextObj } from '../hooks/usePageDraw';
import type { AnmerkungsEbene } from './ablaufPdf';
import { readPageTexts } from './annotationKeys';
import { drawKeyForOwner } from './streamKeys';
import { ANNO_DRAW_NS, levelPrefix } from '@shared/keys/index';
import { stricheImSatz } from './stricheImSatz';
import type { UmzugSeite } from '../services/annotations';
import { notizLageSeite } from './chartPageKeys';
import { textQuellen } from './teilQuellen';
import { verteilen } from './teilNotizen';
import type { StreamOwner } from './streamCompose';
import { textStyleOf } from './textObjStyle';

/**
 * **Die eigenen Anmerkungen einer Seite als durchsichtiges Bild** – für das Teilen als PDF (Alwin,
 * 07.10.2026: „zum Üben digital, beim Auftritt Blätter").
 *
 * Gelesen wird, was das Liedblatt zeigt: die Striche (PNG unter dem Seitenschlüssel) und die Texte
 * (`<Schlüssel>_text`) – bei Akkord-Seiten mit Satzplan die Texte, die das Liedblatt dort zeigt (OSN N6: verankerte
 * Notizen am Teil, auch aus anderen Seiten und der anderen Darstellung, „bei jedem Chorus“ an jedem). Gezeichnet wird so wie auf dem Bildschirm (`PageTextLayer`, `.textObj`):
 * linke obere Ecke bei `fx`/`fy`, Größe in Prozent der Seitenhöhe (`cqh`), Zeilenhöhe 1, die Format-
 * Vorgaben aus `textStyleOf` – nicht ein zweites Mal hingeschrieben. Nur EIGENE Anmerkungen: fremde
 * (Team-Notizen) gehören nicht in ein PDF, das man weitergibt.
 */

/** Schrift der Anmerkungstexte – wie `--ui` in `_variables.scss`. */
const SCHRIFT =
  "'Lato', ui-sans-serif, system-ui, -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Arial, sans-serif";

function bildLaden(src: string): Promise<HTMLImageElement | null> {
  return new Promise((resolve) => {
    const img = new Image();
    img.onload = () => resolve(img);
    // Ein kaputtes Bild darf das Teilen nicht verhindern – die Seite kommt dann ohne Striche.
    img.onerror = () => resolve(null);
    img.src = src;
  });
}

/** Einen Anmerkungstext auf die Leinwand zeichnen (Seite `breite` × `hoehe`). */
function textZeichnen(
  ctx: CanvasRenderingContext2D,
  o: PageTextObj,
  breite: number,
  hoehe: number,
) {
  const st = textStyleOf(o);
  const px = (o.sizeCqh / 100) * hoehe;
  ctx.font = `${st.italic ? 'italic ' : ''}${st.bold ? 700 : 400} ${px}px ${SCHRIFT}`;
  ctx.fillStyle = o.color;
  ctx.textBaseline = 'top';
  const zeilen = o.text.split('\n');
  const kasten = Math.max(...zeilen.map((z) => ctx.measureText(z).width));
  const links = o.fx * breite;
  zeilen.forEach((zeile, i) => {
    const w = ctx.measureText(zeile).width;
    const x =
      links + (st.align === 'center' ? (kasten - w) / 2 : st.align === 'right' ? kasten - w : 0);
    const y = o.fy * hoehe + i * px;
    ctx.fillText(zeile, x, y);
    if (st.underline) ctx.fillRect(x, y + px * 0.92, w, Math.max(1, px * 0.06));
  });
}

/**
 * Die Anmerkungen unter `schluessel` als PNG (durchsichtig) in `breite` × `hoehe` – oder `null`, wenn
 * die Seite keine hat. Die Striche werden auf die Seite gestreckt: Sie wurden auf einer Leinwand in
 * Seitengröße gezeichnet, nur in der Auflösung des Geräts.
 */
export async function anmerkungAlsBild(
  schluessel: string,
  breite: number,
  hoehe: number,
  alleTexte: readonly PageTextObj[] = readPageTexts<PageTextObj>(schluessel),
  striche: string | null = localStorage.getItem(schluessel),
): Promise<string | null> {
  const texte = alleTexte.filter((t) => t.text.trim() !== '');
  if (!striche && texte.length === 0) return null;
  const c = document.createElement('canvas');
  c.width = breite;
  c.height = hoehe;
  const ctx = c.getContext('2d');
  if (!ctx) return null;
  if (striche) {
    const img = await bildLaden(striche);
    if (img) ctx.drawImage(img, 0, 0, breite, hoehe);
  }
  for (const t of texte) textZeichnen(ctx, t, breite, hoehe);
  return c.toDataURL('image/png');
}

/**
 * Die EIGENEN Anmerkungen einer Seite für `ablaufPdfBauen` – Schlüssel über `drawKeyForOwner`, dieselbe
 * Funktion wie im Liedblatt. Eine zweite Zusammensetzung wäre die sechste Stelle der Schlüssel-
 * Grammatik (siehe `annotationKeys.ts`, „FÜNF Stellen").
 *
 * **Striche im Satz des PDFs** (OSN N7d): Steht das Lied im PDF anders als beim Malen, kommen die Striche über
 * denselben Leser wie im Liedblatt (`stricheImSatz`) – an Zeile und Wort, auch auf eine andere Seite, und genau einmal.
 * Je Aufruf eine neue Ebene (ein Teilen-Lauf): Der Leser rechnet je Lied einmal, nicht je Seite, und nichts bleibt
 * über das Teilen hinaus stehen, was nach dem nächsten Strich veraltet wäre. Gelesen wird nur, nie umgezogen.
 */
export function eigeneEbeneFuer(): AnmerkungsEbene {
  const plaene = new Map<string, Promise<UmzugSeite[] | null>>();
  return async (seite, lyricsOnly, breite, hoehe) => {
    const schluessel = drawKeyForOwner(seite, lyricsOnly);
    return anmerkungAlsBild(
      schluessel,
      breite,
      hoehe,
      texteDerSeite(seite, lyricsOnly),
      await stricheDerSeite(seite, lyricsOnly, schluessel, plaene),
    );
  };
}

/**
 * Das Strich-Bild einer Seite im Satz, den sie trägt. Steht sie im Ergebnis des Lesers, gilt das – auch `null`
 * (die Striche sind auf eine andere Seite gewandert; nie auf das Gespeicherte zurückfallen, sonst stünden sie doppelt).
 * Fehlt sie dort, bleibt ihr Bild, wie es ist. Dokumente und Seiten ohne Satz: das Gespeicherte.
 */
export async function stricheDerSeite(
  seite: StreamOwner,
  lyricsOnly: boolean,
  schluessel: string,
  plaene: Map<string, Promise<UmzugSeite[] | null>>,
): Promise<string | null> {
  const gespeichert = localStorage.getItem(schluessel);
  if (seite.kind !== 'chord' || seite.abbildung || !seite.satz || seite.lage === undefined)
    return gespeichert;
  const praefix =
    ANNO_DRAW_NS + levelPrefix(seite.songId, seite.versionKey, lyricsOnly, seite.arrangementId);
  const merk = `${praefix}|${seite.lage}`;
  let plan = plaene.get(merk);
  if (!plan) {
    plan = stricheImSatz({ praefix, satz: seite.satz, lage: seite.lage }).catch(() => null);
    plaene.set(merk, plan);
  }
  const neu = (await plan)?.find((p) => p.key === schluessel);
  return neu ? neu.bild : gespeichert;
}

/**
 * Die eigenen Texte, die auf dieser Seite stehen – über dieselbe Verteilung wie im Liedblatt (`verteilen`), wenn die
 * Seite ihren Satz kennt; sonst (Dokument) die unter ihrem Schlüssel. Liest nur.
 */
export function texteDerSeite(seite: StreamOwner, lyricsOnly: boolean): PageTextObj[] {
  const nl = notizLageSeite(seite, lyricsOnly);
  if (!nl) return readPageTexts<PageTextObj>(drawKeyForOwner(seite, lyricsOnly));
  return verteilen(textQuellen(nl, new Map()), nl.ziel, null);
}
