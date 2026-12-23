import { ANNO_DRAW_NS, ANNO_ZOOM_NS, levelPrefix } from '@shared/keys/index';
import type { NotizLage } from './teilQuellen';
import { DEFAULT_SETTINGS, type SongSettings } from './chartSettings';
import type { StreamOwner } from './streamCompose';
import { drawKeyForOwner, viewKeyForOwner, zoomKeyBaseForOwner } from './streamKeys';
import { eigenerSchluessel } from './pageKeys';
import type { Anmerkungsquelle } from '@ui/lied/rollenAbbildung';
import type { AnmerkungsZiel } from './anmerkungenUebernehmen';

/**
 * Welche Anmerkungs-/Zoom-Ebene gehört zu welcher Seite des durchgehenden Stroms? (#314)
 *
 * Die Schlüssel-GRAMMATIK liegt seit #250 in `streamKeys` und ist gegen `annotationKeys` geprüft.
 * Was hier steht, ist die ENTSCHEIDUNG davor – und die war bis #314 ungetestet, obwohl an ihr hängt,
 * auf welcher Ebene ein gezeichneter Strich landet. Geht sie schief, erscheinen Notizen am falschen
 * Lied, an der falschen Version oder in der falschen Darstellungsart, und es fällt erst im
 * Gottesdienst auf. Genau diese Klasse Fehler waren #199 und #250.
 *
 * Sie lag als Klammer inline in `ChordChart.tsx`; als reine Funktionen ist sie in Sekunden prüfbar.
 */

/** Die angesehene fremde Ebene (Team-Notizen) – so viel davon, wie für die Schlüssel zählt. */
export interface ViewedLevel {
  songId: number;
  lyr: boolean;
  /**
   * Arrangement der angesehenen Ebene (#320, 3c) – `null` bei Bestandsnotizen ohne Segment.
   *
   * SEIN Arrangement, nicht das eigene: Gesucht wird unter dem Schlüssel des Kollegen.
   */
  arrangementId: number | null;
}

/**
 * Gilt für dieses Lied gerade „Nur Text"? – **entschieden am VERÖFFENTLICHTEN Schnappschuss.**
 *
 * `published` sind die Einstellungen, mit denen die aktuell SICHTBAREN Seiten gebaut wurden;
 * `live` sind die, die der Nutzer soeben gewählt hat. Zwischen beiden liegt der asynchrone
 * Neuaufbau des Seitenstroms (er dauert auf einem älteren iPad spürbar lange).
 *
 * Würde hier `live` gewinnen, wechselte die Notiz-Ebene schon beim Umschalten – während auf dem
 * Bildschirm noch die alten Seiten stehen. Ergebnis: Notizen sitzen „vor dem Text", und ein aktiver
 * Stift schreibt in die Ebene, die man gar nicht sieht. Die Ebene muss exakt mit den sichtbaren
 * Seiten wechseln, nicht früher.
 *
 * `live` ist nur der Rückfall, solange noch nichts veröffentlicht ist (erster Aufbau).
 */
export function isLyricsOnlyFor(
  songId: number,
  published: Record<number, SongSettings>,
  live: Record<number, SongSettings>,
): boolean {
  return (published[songId] ?? live[songId] ?? DEFAULT_SETTINGS).lyricsOnly;
}

/** Schlüssel der EIGENEN Anmerkungen dieser Strom-Seite; `null`, solange die Seite keinen Besitzer hat. */
export function drawKeyForPage(
  page: number,
  owners: StreamOwner[],
  published: Record<number, SongSettings>,
  live: Record<number, SongSettings>,
): string | null {
  const o = owners[page];
  // Die Rolle hat keine eigenen Anmerkungen (#614) – ein Schlüssel hier schriebe auf A4-Seite 1.
  if (!o || o.abbildung) return null;
  return drawKeyForOwner(o, isLyricsOnlyFor(o.songId, published, live));
}

/**
 * Basis des Zoom-Schlüssels dieser Strom-Seite.
 *
 * Ohne Besitzer (z. B. während des Neuaufbaus) ein eigener, harmloser Schlüssel je Seitenzahl –
 * anders als bei den Anmerkungen gibt es hier kein `null`, weil der Zoom immer irgendwo hin muss.
 * Ein Schlüssel je Seitenzahl kann dabei keine echte Ebene überschreiben.
 */
export function zoomKeyBaseForPage(
  page: number,
  owners: StreamOwner[],
  published: Record<number, SongSettings>,
  live: Record<number, SongSettings>,
): string {
  const o = owners[page];
  if (!o) return `${ANNO_ZOOM_NS}p${page}`;
  return zoomKeyBaseForOwner(o, isLyricsOnlyFor(o.songId, published, live));
}

/**
 * Schlüssel der ANGESEHENEN fremden Ebene („Notizen von …") je Seite – `null`, wenn niemand
 * angesehen wird oder die Seite nicht zum angesehenen Lied gehört.
 *
 * Hier gilt bewusst NICHT der veröffentlichte Schnappschuss, sondern `viewed.lyr`: Es ist die Ebene
 * der anderen Person, die man ansieht. Ihre Versions-Schlüssel kommen aus dem Besitzer der Seite –
 * beim Ansehen gilt für dieses Lied ihre Version (`effSettings`, auch im eigenen Layout – OSN N7d-2), die Seiten tragen
 * also ihre Version und Darstellung.
 */
export function viewKeyForPage(
  page: number,
  owners: StreamOwner[],
  viewed: ViewedLevel | null,
  viewNamespace: string,
): string | null {
  if (!viewed) return null;
  const o = owners[page];
  if (!o || o.abbildung) return null;
  return viewKeyForOwner(
    o,
    {
      songId: viewed.songId,
      versionKey: o.versionKey,
      lyr: viewed.lyr,
      arrangementId: viewed.arrangementId,
    },
    viewNamespace,
  );
}

/**
 * Seiten-Hinweis „Seite x / y" – nur bei mehrseitigen Einheiten (Lied oder Dokument).
 *
 * Gezählt wird über `songIdx`, nicht über `songId`: Steht dasselbe Lied zweimal im Ablauf, sind das
 * zwei Einheiten mit eigener Seitenzählung.
 *
 * `pageIndex` ist der Rückfall, wenn die aktive Seite (die angetippte Hälfte im Querformat) noch
 * keinen Besitzer hat.
 */
export function pageLabelFor(
  activePage: number,
  pageIndex: number,
  owners: StreamOwner[],
): string | null {
  const cur = owners[activePage] ?? owners[pageIndex];
  if (!cur) return null;
  const unitPages = owners.filter((o) => o.songIdx === cur.songIdx).length;
  if (unitPages <= 1) return null;
  return `Seite ${cur.localPage + 1} / ${unitPages}`;
}

/**
 * **Welche Anmerkungen eine Seite des Scroll-Modus zeigt** (#614). Eine A4-Seite (oder ein Dokument): ihre
 * eigenen und die gerade angesehenen fremden. Die Rolle: die aller A4-Seiten ihres Lieds, mit Abbildung
 * zum Umrechnen – die Rolle selbst hat keine.
 *
 * Für beide gilt dieselbe Regel wie beim Blättern (`eigenerSchluessel`: beim Ansehen fremder Notizen ist
 * die eigene Ebene ausgeblendet, außer in der Vorschau „Zusammenführen").
 */
export function anmerkungsquelleFuer(
  page: number,
  owners: StreamOwner[],
  published: Record<number, SongSettings>,
  live: Record<number, SongSettings>,
  viewed: ViewedLevel | null,
  viewNamespace: string,
  previewOwn: boolean,
): Anmerkungsquelle {
  const o = owners[page];
  if (!o) return { seiten: [{ own: null, over: null }] };
  if (!o.abbildung) {
    const over = viewKeyForPage(page, owners, viewed, viewNamespace);
    const own = eigenerSchluessel(
      page,
      (p) => drawKeyForPage(p, owners, published, live),
      () => over,
      previewOwn,
    );
    return { seiten: [{ own, over }] };
  }
  const lyr = isLyricsOnlyFor(o.songId, published, live);
  const seiten = Array.from({ length: o.abbildung.a4.seiten }, (_, i) => {
    const a4: StreamOwner = { ...o, localPage: i, abbildung: undefined };
    const over = viewed
      ? viewKeyForOwner(
          a4,
          {
            songId: viewed.songId,
            versionKey: a4.versionKey,
            lyr: viewed.lyr,
            arrangementId: viewed.arrangementId,
          },
          viewNamespace,
        )
      : null;
    const own = eigenerSchluessel(
      i,
      () => drawKeyForOwner(a4, lyr),
      () => over,
      previewOwn,
    );
    return { own, over };
  });
  return { seiten, abbildung: o.abbildung };
}

/**
 * **In welches Blatt „Anmerkungen übernehmen“ schreibt** (21.12.2026): die A4-Seiten des Lieds `songIdx`, wie sie
 * gerade gezeigt werden – Version, Arrangement und Darstellung aus dem Besitzer der Seiten, „Nur Text“ am
 * veröffentlichten Schnappschuss (dieselbe Regel wie beim Malen, `isLyricsOnlyFor`).
 *
 * Im Scroll-Modus steht dort die Rolle; sie hat keine eigenen Anmerkungen (#614), maßgeblich sind ihre A4-Seiten –
 * die Schlüssel werden gebildet wie in `anmerkungsquelleFuer`. `null`, wenn das Lied gerade eine Datei zeigt oder noch
 * keine Seiten hat.
 */
export function anmerkungsZielFuer(
  songIdx: number,
  owners: StreamOwner[],
  published: Record<number, SongSettings>,
  live: Record<number, SongSettings>,
): AnmerkungsZiel | null {
  const eigene = owners.filter((o) => o.songIdx === songIdx);
  const erste = eigene[0];
  if (!erste || erste.kind !== 'chord') return null;
  const lyr = isLyricsOnlyFor(erste.songId, published, live);
  const a4: StreamOwner[] = erste.abbildung
    ? Array.from({ length: erste.abbildung.a4.seiten }, (_, i) => ({
        ...erste,
        localPage: i,
        abbildung: undefined,
      }))
    : [...eigene].sort((a, b) => a.localPage - b.localPage);
  // Satz und Stempel wie für die Notizen: beim Blättern die Seite selbst, auf der Rolle ihr A4-Satz (OSN N7d).
  const satz = erste.abbildung ? erste.abbildung.a4 : erste.satz;
  return {
    versionKey: erste.versionKey,
    lyr,
    arrangementId: erste.arrangementId,
    seiten: a4.map((o) => drawKeyForOwner(o, lyr)),
    ...(satz && erste.lage !== undefined
      ? {
          satz,
          lage: erste.lage,
          praefix:
            ANNO_DRAW_NS + levelPrefix(erste.songId, erste.versionKey, lyr, erste.arrangementId),
        }
      : {}),
  };
}

/** Die Präfixe beider Darstellungen eines Lieds – die eigene (veröffentlichter Schnappschuss) zuerst. */
function notizPraefixe(
  o: StreamOwner,
  published: Record<number, SongSettings>,
  live: Record<number, SongSettings>,
): NotizLage['praefixe'] {
  return notizPraefixeFuer(o, isLyricsOnlyFor(o.songId, published, live));
}

/**
 * **Lage einer gesetzten Akkord-Seite außerhalb des Liedblatts** (OSN N6, „Als PDF teilen“): dieselbe Regel wie
 * `notizLageFuer`, nur mit der Darstellung (`lyr`) direkt – das geteilte PDF hat keinen Schnappschuss. `null` für
 * Dokumente, die Rolle und Seiten ohne Satzplan oder Stempel.
 */
export function notizLageSeite(o: StreamOwner, lyr: boolean): NotizLage | null {
  if (o.kind !== 'chord' || o.abbildung || !o.satz || o.lage === undefined) return null;
  return {
    songId: o.songId,
    ziel: { satz: o.satz, lage: o.lage, seite: o.localPage },
    praefixe: notizPraefixeFuer(o, lyr),
  };
}

/** Die Präfixe beider Darstellungen eines Lieds bei bekannter Darstellung `lyr` – die eigene zuerst. */
function notizPraefixeFuer(o: StreamOwner, lyr: boolean): NotizLage['praefixe'] {
  const praefix = (l: boolean) =>
    ANNO_DRAW_NS + levelPrefix(o.songId, o.versionKey, l, o.arrangementId);
  return [
    { praefix: praefix(lyr), eigeneEbene: true },
    { praefix: praefix(!lyr), eigeneEbene: false },
  ];
}

/**
 * **Lage einer Seite für „Notizen am Teil“** (OSN N3): Satzplan, Stempel und Seite, dazu die Präfixe beider
 * Darstellungen des Lieds (Entscheidung 3: verankerte Notizen gelten in „Nur Text“ und „Akkorde & Text“). `null` für
 * Dokumente, die Rolle (dafür `notizLageRolle`) und Seiten ohne Satzplan oder Stempel – dort bleibt alles wie bisher.
 *
 * Die eigene Darstellung entscheidet derselbe veröffentlichte Schnappschuss wie bei `drawKeyForPage`.
 */
export function notizLageFuer(
  page: number,
  owners: StreamOwner[],
  published: Record<number, SongSettings>,
  live: Record<number, SongSettings>,
): NotizLage | null {
  const o = owners[page];
  if (!o || o.kind !== 'chord' || o.abbildung || !o.satz || o.lage === undefined) return null;
  return {
    songId: o.songId,
    ziel: { satz: o.satz, lage: o.lage, seite: o.localPage },
    praefixe: notizPraefixe(o, published, live),
  };
}

/**
 * **Dasselbe für die Rolle** (OSN N4): Die Rolle zeigt die Notizen ALLER A4-Seiten ihres Lieds – Satzplan und Stempel
 * sind die des A4-Satzes (`abbildung.a4`, derselbe Stempel wie beim Blättern). `ziel.seite` ist 0; der Aufrufer setzt
 * je A4-Seite die eigene ein. `null`, wenn die Seite keine Rolle ist oder keinen Stempel trägt.
 */
export function notizLageRolle(
  page: number,
  owners: StreamOwner[],
  published: Record<number, SongSettings>,
  live: Record<number, SongSettings>,
): NotizLage | null {
  const o = owners[page];
  if (!o || o.kind !== 'chord' || !o.abbildung || o.lage === undefined) return null;
  return {
    songId: o.songId,
    ziel: { satz: o.abbildung.a4, lage: o.lage, seite: 0 },
    praefixe: notizPraefixe(o, published, live),
  };
}
