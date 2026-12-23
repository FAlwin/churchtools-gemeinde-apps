/**
 * **Anmerkungen übernehmen** – die eigenen Anmerkungen einer anderen Version, Darstellung oder Datei desselben Lieds
 * in das gezeigte Blatt kopieren (Alwin, 21.12.2026; Entwurf `musik-planung/entwurf/anmerkungen-uebernehmen-v1`).
 *
 * Anlass: Am Original „Ablauf ändern“ legt eine neue Version an – die Anmerkungen blieben am Original, das Blatt war
 * leer. Ebenso nach dem Umstieg von einem Bild auf ChordPro. **Entschieden: nichts geht von selbst mit**, es gibt nur
 * diesen Weg, ausdrücklich und mit Rückfrage. Die Quelle bleibt unverändert.
 *
 * Hier stehen die reinen Regeln (welche Quellen, welche Seite wohin, wie groß); das Kopieren selbst steht in
 * `services/annotations.ts` (`anmerkungenKopieren`), das Einpassen der Striche-Bilder in `strokes.ts`.
 *
 * **Die Größe:** Texte stehen als Anteile auf der Seite (`fx`/`fy`, Größe in % der Seitenhöhe), Striche als Bild in
 * der Pixelgröße der Seite, auf der gemalt wurde. Das Blatt zeichnet dieses Bild unverändert an die Ecke oben links –
 * ein Foto in anderer Größe säße dort beschnitten oder winzig. Darum wird die Quelle ins Blatt **eingepasst** (ganz
 * sichtbar, oben links, Seitenverhältnis bleibt) und die Texte rücken mit, damit Striche und Texte zueinander passen.
 */
import type { AnnotationText, SetlistSong } from '@shared/types/index';
import type { Satzplan } from '@ui/lied/rollenAbbildung';
import { docPageKey, songPageKey } from '@shared/keys/index';
import { PAGE_H, PAGE_W } from '@ui/lied/blattMasse';
import {
  OWN_DRAW_PREFIX,
  dokumentSeitenMitNotizen,
  levelKeyOf,
  levelsUnderNamespace,
  seiteHatNotizen,
} from './annotationKeys';

/** Breite und Höhe in Bildpunkten. */
export interface Blattmass {
  b: number;
  h: number;
}

/** Das gezeigte Blatt, in das übernommen wird – immer die A4-Seiten, auch im Scroll-Modus (die Rolle hat keine). */
export interface AnmerkungsZiel {
  versionKey: string;
  lyr: boolean;
  arrangementId: number;
  /** Schlüssel der eigenen Anmerkungen je A4-Seite (Index = Seite), mit Namensraum. */
  seiten: string[];
  /** Der A4-Satz, in dem das Blatt jetzt steht, und sein Lage-Stempel (OSN N7d) – fehlt ohne Satzplan. */
  satz?: Satzplan;
  lage?: string;
  /** Präfix der eigenen Ebene (`<präfix><seite>`) – für das Umsetzen der Striche. */
  praefix?: string;
}

/** Eine Stelle desselben Lieds mit eigenen Anmerkungen. */
export type AnmerkungsQuelle =
  | {
      id: string;
      art: 'version';
      versionKey: string;
      lyr: boolean;
      arrangementId: number;
      /** Seiten mit Anmerkungen (0-basiert) und ihre Schlüssel mit Namensraum. */
      seiten: { seite: number; schluessel: string }[];
    }
  | {
      id: string;
      art: 'datei';
      fileId: number;
      name: string;
      type: 'pdf' | 'image';
      seiten: { seite: number; schluessel: string }[];
    };

/**
 * Alle Stellen des Lieds mit EIGENEN Anmerkungen außer dem Ziel selbst: andere Versionen und Darstellungen (auch
 * anderer Arrangements) und die hochgeladenen Dateien des Lieds.
 *
 * Ebenen ohne Arrangement-Segment (Bestand vor #320) fehlen bewusst: Sie wurden beim Öffnen auf das geltende
 * Arrangement kopiert (`arrangementMigration`) und stünden sonst doppelt in der Liste.
 */
export function anmerkungsQuellen(
  song: SetlistSong,
  ziel: Pick<AnmerkungsZiel, 'versionKey' | 'lyr' | 'arrangementId'>,
): AnmerkungsQuelle[] {
  const zielId = levelKeyOf(ziel);
  const versionen: AnmerkungsQuelle[] = levelsUnderNamespace(OWN_DRAW_PREFIX).flatMap((ebene) => {
    if (ebene.arrangementId === null || levelKeyOf(ebene) === zielId) return [];
    const arrangementId = ebene.arrangementId;
    // Die Ebenen gelten für alle Lieder (eine Ebene trägt kein Lied). Nur DIESES Lied zählt, weil jede Seite unter
    // seinem Schlüssel nachgesehen wird – eine Ebene, die nur ein anderes Lied hat, bleibt so ohne Seiten.
    const seiten = ebene.pages
      .map((seite) => ({
        seite,
        schluessel:
          OWN_DRAW_PREFIX + songPageKey(song.id, ebene.versionKey, ebene.lyr, seite, arrangementId),
      }))
      .filter((s) => seiteHatNotizen(s.schluessel));
    if (seiten.length === 0) return [];
    return [
      {
        id: `v:${levelKeyOf(ebene)}`,
        art: 'version' as const,
        versionKey: ebene.versionKey,
        lyr: ebene.lyr,
        arrangementId,
        seiten,
      },
    ];
  });
  // Original zuerst, dann wie die Versionen im Lied stehen; je Version erst „Akkorde & Text“.
  const reihe = ['original', ...song.versions.map((v) => v.key)];
  const rang = (k: string) => (reihe.includes(k) ? reihe.indexOf(k) : reihe.length);
  versionen.sort((a, b) =>
    a.art === 'version' && b.art === 'version'
      ? (a.arrangementId === ziel.arrangementId ? 0 : 1) -
          (b.arrangementId === ziel.arrangementId ? 0 : 1) ||
        a.arrangementId - b.arrangementId ||
        rang(a.versionKey) - rang(b.versionKey) ||
        Number(a.lyr) - Number(b.lyr)
      : 0,
  );
  const dateien: AnmerkungsQuelle[] = song.documents.flatMap((d) => {
    const seiten = dokumentSeitenMitNotizen(d.fileId).map((seite) => ({
      seite,
      schluessel: OWN_DRAW_PREFIX + docPageKey(d.fileId, seite),
    }));
    return seiten.length
      ? [
          {
            id: `d:${d.fileId}`,
            art: 'datei' as const,
            fileId: d.fileId,
            name: d.name,
            type: d.type,
            seiten,
          },
        ]
      : [];
  });
  return [...versionen, ...dateien];
}

/**
 * Seite für Seite: Seite n der Quelle auf Seite n des Blatts. Was über das Blatt hinausgeht, wird NICHT übernommen
 * (`uebrig`, 0-basiert) – es bleibt in der Quelle und die Rückfrage sagt es. Still auf Schlüssel ohne Seite zu
 * schreiben hieße, Anmerkungen ins Unsichtbare zu legen.
 */
export function seitenPaare(
  quelle: Pick<AnmerkungsQuelle, 'seiten'>,
  ziel: Pick<AnmerkungsZiel, 'seiten'>,
): { paare: { von: string; nach: string; seite: number }[]; uebrig: number[] } {
  const paare: { von: string; nach: string; seite: number }[] = [];
  const uebrig: number[] = [];
  for (const { seite, schluessel } of quelle.seiten) {
    const nach = ziel.seiten[seite];
    if (nach) paare.push({ von: schluessel, nach, seite });
    else uebrig.push(seite);
  }
  return { paare, uebrig };
}

/**
 * **Striche über den Teil umsetzen statt einpassen?** (Alwin 23.12.2026, Entscheidung 3 zu N7): nur zwischen „Nur Text“
 * und „Akkorde & Text“ DERSELBEN Version und desselben Arrangements – dort sind Teile und Zeilen dieselben. Bei einer
 * anderen Version oder einer Datei zählen Teil und Zeile in einem anderen Text: Dort bleibt das Einpassen.
 */
export function umsetzbar(
  q: AnmerkungsQuelle,
  ziel: AnmerkungsZiel,
): q is AnmerkungsQuelle & {
  art: 'version';
} {
  return (
    q.art === 'version' &&
    q.versionKey === ziel.versionKey &&
    q.arrangementId === ziel.arrangementId &&
    q.lyr !== ziel.lyr &&
    !!ziel.satz &&
    ziel.lage !== undefined &&
    !!ziel.praefix
  );
}

/** Hat das Blatt auf einer der Seiten, die übernommen würden, schon eigene Anmerkungen? Dann wird gefragt. */
export function zielHatNotizen(paare: { nach: string }[]): boolean {
  return paare.some((p) => seiteHatNotizen(p.nach));
}

/**
 * Wie die Quelle ins Blatt passt: ganz sichtbar, oben links, Seitenverhältnis bleibt. `anteilB`/`anteilH` sind die
 * Anteile der Blattbreite/-höhe, die die eingepasste Quelle einnimmt – damit rücken die Texte mit.
 */
export function einpassMass(
  quelle: Blattmass,
  ziel: Blattmass,
): { faktor: number; breite: number; hoehe: number; anteilB: number; anteilH: number } {
  if (quelle.b <= 0 || quelle.h <= 0 || ziel.b <= 0 || ziel.h <= 0)
    return { faktor: 1, breite: ziel.b, hoehe: ziel.h, anteilB: 1, anteilH: 1 };
  const faktor = Math.min(ziel.b / quelle.b, ziel.h / quelle.h);
  const breite = quelle.b * faktor;
  const hoehe = quelle.h * faktor;
  return { faktor, breite, hoehe, anteilB: breite / ziel.b, anteilH: hoehe / ziel.h };
}

/**
 * Ein Text der Quelle an seiner Stelle im Blatt (ohne Teil-Anker): Ort in Anteilen und Größe (in % der Seitenhöhe) rücken mit der
 * eingepassten Quelle. Ohne Maß (die Quelle hat nur Texte, keine Striche) bleibt er, wo er war – als Anteil der Seite.
 */
export function textEinpassen(
  t: AnnotationText,
  mass: { anteilB: number; anteilH: number } | null,
): AnnotationText {
  // Der Teil-Anker (OSN) gilt für den Satz der Quelle, nicht für dieses Blatt: Er bleibt zurück. Die Notiz steht an
  // ihrer Stelle und bekommt beim ersten Anfassen einen neuen Anker.
  const { anker: _anker, ...ohneAnker } = t;
  if (!mass) return ohneAnker;
  return {
    ...ohneAnker,
    fx: t.fx * mass.anteilB,
    fy: t.fy * mass.anteilH,
    sizeCqh: t.sizeCqh * mass.anteilH,
  };
}

/** Das Maß einer A4-Seite des Blatts zu ihrer Breite in Bildpunkten (das Blatt rechnet in mm, `blattMasse`). */
export function a4Mass(breite: number): Blattmass {
  return { b: breite, h: Math.round((breite * PAGE_H) / PAGE_W) };
}
