/**
 * **Anmerkungen zwischen A4 und Rolle umrechnen** (#614, Alwin 17.10.2026: „einmal malen, in beiden
 * Ansichten sehen").
 *
 * Die Anmerkungen bleiben auf den A4-Seiten gespeichert (wie bisher, Konto-Abgleich und Team-Notizen
 * unverändert). Die Rolle des Scroll-Modus (#607) zeigt sie umgerechnet. Möglich ist das, weil die Rolle
 * mit DERSELBEN Funktion gesetzt wird wie A4 – bei einer Spalte stehen die Zeilen dort exakt gleich, nur
 * ohne Seitenwechsel. Beim Setzen schreibt `generateChordPdf` jedes **Stück** mit (ein Teil, eine Spalte,
 * eine Seite); hier wird daraus die Zuordnung.
 *
 * Entscheidungen (Alwin, 17.10.2026):
 * - **Lücken** (Rest einer Spalte nach dem letzten Teil, oberer Rand ab Seite 2, leere Spalte, Raum über
 *   der CCLI-Zeile): Was dort gemalt ist, zeigt die Rolle **am Ende des vorigen Stücks** – es darf dort
 *   über dem nächsten Teil liegen; zurechtrücken mit dem Lasso (#615).
 * - **2 Spalten:** Die Zeilen sind auf A4 anders umbrochen. Übertragen wird trotzdem – Stück für Stück,
 *   an den linken Rand gerückt. Das steht dann ungefähr, nicht genau.
 *
 * Alle Angaben in mm; die Rolle ist so breit wie A4.
 */
import {
  MARGIN,
  PAGE_H,
  PAGE_W,
  COL_GAP,
  TRENNBALKEN,
  spaltenBreite,
  spaltenX,
} from './blattMasse';
import type { SatzStueck, StrichZeile, TeilAnker } from '@shared/types/index';

/** Ein zusammenhängender Lauf eines Teils in einer Spalte einer Seite (die Form steht in `shared/types`). */
export type Stueck = SatzStueck;

/**
 * Ein Bereich der Rolle von Trennbalken zu Trennbalken („Teil für Teil“, OS2): der Titelkopf (`teil` −1), ein Teil
 * oder – bei `fort` – das, was ein `----` innerhalb eines Teils abtrennt. `y0` ist die Oberkante des Balkens darüber
 * (beim Titel 0), `y1` die des nächsten (beim letzten Bereich das Ende der Rolle). Daraus entstehen Halte-Stellen,
 * Trennbalken, die Markierung des aktuellen Teils und die Sprungleiste.
 */
export interface TeilBereich {
  teil: number;
  /** Überschrift des Teils, wie im Text (leer, wenn er keine hat). */
  name: string;
  fort: boolean;
  y0: number;
  y1: number;
}

/**
 * Höhe des Trennbalkens über einem Bereich der Rolle (mm, OS2) – 0 beim Titelkopf, über ihm steht keiner. EINE Regel für
 * die Scroll-Ansicht (`teilFuerTeil.bereicheInPx`) und die Editor-Vorschau im Scroll-Modus.
 */
export function balkenHoehe(t: TeilBereich): number {
  return t.teil < 0 ? 0 : TRENNBALKEN;
}

/** Eine gesetzte Zeile der Rolle (Überschrift oder Akkord- plus Textzeile), in mm. */
export interface SatzZeile {
  y0: number;
  y1: number;
}

/** Was ein Satz-Durchlauf über die Lage der Teile weiß. */
export interface Satzplan {
  stuecke: Stueck[];
  /**
   * Wo ein Weiterschalt-Punkt `----` steht (#606/#609): Seite und Höhe der Zeile danach, in mm. Auf der
   * Rolle hält das Pedal dort an (`pedalHalte`).
   */
  weiterschalten: { seite: number; y: number }[];
  /** Wo unter dem Titelkopf die Teile beginnen (Seite 1). */
  kopfEnde: number;
  spalten: number;
  seiten: number;
  /** Nur auf der Rolle (OS2): die Bereiche von Trennbalken zu Trennbalken, von oben nach unten. */
  teile?: TeilBereich[];
  /** Nur auf der Rolle (OS2): jede gesetzte Zeile – „passt ein Teil nicht, weiter an einer ganzen Zeile“. */
  zeilen?: SatzZeile[];
  /** Jede gesetzte Liedzeile mit ihrer Herkunft (OSN N7b) – daran finden Striche Zeile und Wort wieder. */
  strichZeilen?: StrichZeile[];
  /**
   * Die schmalen Zeilen der eigenen Einträge (24.12.2026) samt Abstand dahinter, auf A4 und Rolle in derselben
   * Reihenfolge; `x` = Mitte der Spalte, `amEnde` = hinter dem letzten Teil. Fehlt, wenn keine im Blatt stehen.
   */
  eigene?: { seite: number; x: number; y0: number; y1: number; amEnde: boolean }[];
}

/** A4-Satz und Rollen-Satz desselben Lieds. */
export interface Abbildung {
  a4: Satzplan;
  rolle: Satzplan & { hoehe: number };
}

export interface Rechteck {
  x: number;
  y: number;
  w: number;
  h: number;
}

/** Ein Streifen einer A4-Seite und wohin er auf der Rolle gehört. */
export interface Streifen {
  seite: number;
  quelle: Rechteck;
  ziel: { x: number; y: number };
  /**
   * `kern` = steht auf der Rolle genau so (ein Teil, der Titelkopf, der Abstand zum nächsten Teil in
   * derselben Spalte oder der Platz unter dem letzten Teil, #626); `luecke` = Leerraum am Spalten-/Seitenende,
   * am Ende des vorigen Stücks gezeigt – dort kann er über dem nächsten Teil liegen. Gemalt wird auf der
   * Rolle nur in Kernen (#608).
   */
  art: 'kern' | 'luecke';
}

/**
 * Wo eine Stelle eines Teils auf der Rolle steht: `imTeil` mm nach seinem Anfang, die Luft an einem `----` nicht
 * mitgezählt (OS2). Gesucht wird das Rollen-Stück, in dem diese Stelle liegt – an einem `----` sind A4 und Rolle
 * gleich geteilt, ein A4-Stück liegt also immer ganz in einem Rollen-Stück.
 */
function rollenStelle(abb: Abbildung, teil: number, imTeil: number): number {
  const eigene = abb.rolle.stuecke.filter((r) => r.teil === teil);
  if (eigene.length === 0) return abb.rolle.kopfEnde + imTeil;
  let r = eigene[0];
  for (const x of eigene) if (x.imTeil <= imTeil + 1e-6) r = x;
  return r.y0 + (imTeil - r.imTeil);
}

/** Waagerechter Bereich einer A4-Spalte – bis zur Mitte des Zwischenraums, außen bis zum Rand. */
function spaltenBereich(spalte: number, spalten: number): { x0: number; x1: number } {
  const x = spaltenX(spalte, spalten);
  return {
    x0: spalte === 0 ? 0 : x - COL_GAP / 2,
    x1: spalte === spalten - 1 ? PAGE_W : x + spaltenBreite(spalten) + COL_GAP / 2,
  };
}

/**
 * Ein Bereich einer A4-Seite und zu welchem Stück er gehört – die EINE Regel für Lücken, genutzt von `streifen()`
 * (Rolle) und vom Teil-Anker (`textZuAnker`/`ankerZuText`, OSN).
 */
interface A4Bereich {
  seite: number;
  spalte: number;
  quelle: Rechteck;
  art: Streifen['art'];
  /** Der Titelkopf (oben auf Seite 1). */
  kopf: boolean;
  /**
   * Das Stück, zu dem der Bereich gehört: bei `dahinter: false` das Stück selbst, sonst das zuletzt gesetzte davor –
   * eine Lücke gehört ans Ende des vorigen Stücks. `null` nur beim Kopf und vor dem allerersten Stück.
   */
  stueck: Stueck | null;
  dahinter: boolean;
}

/**
 * Alle Bereiche der A4-Seiten in Satz-Reihenfolge – lückenlos: Jede Stelle einer A4-Seite liegt in genau einem (der
 * Titelkopf, ein Stück oder eine Lücke).
 */
function a4Bereiche(a4: Satzplan): A4Bereich[] {
  const out: A4Bereich[] = [];
  // Das letzte Stück des Lieds (Satz-Reihenfolge): Der Platz darunter ist auf der Rolle frei – dort steht er
  // genauso wie auf A4, also als Kern (#626). Die Rolle wächst, wenn dort etwas steht (`rollenUnterkante`).
  const letztes = a4.stuecke[a4.stuecke.length - 1];
  // Titelkopf: auf beiden gleich – er steht oben auf der ersten Seite bzw. der Rolle.
  out.push({
    seite: 0,
    spalte: 0,
    quelle: { x: 0, y: 0, w: PAGE_W, h: a4.kopfEnde },
    art: 'kern',
    kopf: true,
    stueck: null,
    dahinter: true,
  });
  /** Das zuletzt gesetzte Stück – ihm gehören die Lücken dahinter. */
  let zuletzt: Stueck | null = null;
  for (let seite = 0; seite < a4.seiten; seite++) {
    for (let spalte = 0; spalte < a4.spalten; spalte++) {
      const { x0, x1 } = spaltenBereich(spalte, a4.spalten);
      const oben = seite === 0 ? a4.kopfEnde : 0;
      const hier = a4.stuecke
        .filter((s) => s.seite === seite && s.spalte === spalte)
        .sort((a, b) => a.y0 - b.y0);
      const luecke = (y0: number, y1: number, art: Streifen['art'] = 'luecke') => {
        if (y1 > y0)
          out.push({
            seite,
            spalte,
            quelle: { x: x0, y: y0, w: x1 - x0, h: y1 - y0 },
            art,
            kopf: false,
            stueck: zuletzt,
            dahinter: true,
          });
      };
      if (hier.length === 0) {
        luecke(oben, PAGE_H);
        continue;
      }
      // Über dem ersten Stück (oberer Rand ab Seite 2): gehört zur Lücke davor. Über dem allerersten Teil steht nur
      // etwas, wenn der Ablauf mit eigenen Einträgen beginnt – auf der Rolle genauso, also ein Kern.
      luecke(oben, hier[0].y0, zuletzt ? 'luecke' : 'kern');
      hier.forEach((s, i) => {
        out.push({
          seite,
          spalte,
          quelle: { x: x0, y: s.y0, w: x1 - x0, h: s.y1 - s.y0 },
          art: 'kern',
          kopf: false,
          stueck: s,
          dahinter: false,
        });
        zuletzt = s;
        // Dahinter bis zum nächsten Stück – der Abstand zwischen zwei Teilen steht auf der Rolle genauso
        // (also ein Kern) – bzw. bis zum Spalten-Ende (die echte Lücke).
        if (i < hier.length - 1) luecke(s.y1, hier[i + 1].y0, 'kern');
        else luecke(s.y1, PAGE_H, s === letztes ? 'kern' : 'luecke');
      });
    }
  }
  return out;
}

/** Der Bereich, in dem eine Stelle einer A4-Seite liegt (mm). */
function bereichBei(liste: readonly A4Bereich[], seite: number, x: number, y: number) {
  return liste.find(
    (b) =>
      b.seite === seite &&
      x >= b.quelle.x &&
      x <= b.quelle.x + b.quelle.w &&
      y >= b.quelle.y &&
      y < b.quelle.y + b.quelle.h,
  );
}

/**
 * Alle Streifen der A4-Seiten mit ihrem Ziel auf der Rolle – lückenlos: Jede Stelle einer A4-Seite liegt
 * in genau einem Streifen (der Titelkopf, ein Kern oder eine Lücke).
 */
export function streifen(abb: Abbildung): Streifen[] {
  const { a4 } = abb;
  const liste = a4Bereiche(a4).map((b): Streifen => {
    const verschiebung = b.kopf ? 0 : spaltenX(b.spalte, a4.spalten) - MARGIN;
    let y: number;
    if (b.kopf) y = 0;
    else if (!b.stueck) y = abb.rolle.kopfEnde;
    else {
      const s = b.stueck;
      y = rollenStelle(abb, s.teil, s.imTeil) + (b.dahinter ? s.y1 - s.y0 : 0);
    }
    return {
      seite: b.seite,
      quelle: b.quelle,
      ziel: { x: b.quelle.x - verschiebung, y },
      art: b.art,
    };
  });
  return eigeneAlsKerne(liste, abb);
}

/** Einen Streifen bei `ab` mm (von seiner Oberkante) teilen; leere Hälften fallen weg. */
function teilen(s: Streifen, ab: number): [Streifen | null, Streifen | null] {
  const h = Math.min(s.quelle.h, Math.max(0, ab));
  const unten = s.quelle.h - h;
  return [
    h > 0 ? { ...s, quelle: { ...s.quelle, h } } : null,
    unten > 0
      ? {
          ...s,
          quelle: { ...s.quelle, y: s.quelle.y + h, h: unten },
          ziel: { x: s.ziel.x, y: s.ziel.y + h },
        }
      : null,
  ];
}

/**
 * **Jede schmale Zeile eines eigenen Eintrags ist ein Kern** (24.12.2026): Sie steht auf der Rolle genauso wie auf A4,
 * also wird, was man auf ihr malt, auch dort gespeichert. Zwischen zwei Teilen derselben Spalte gilt das ohnehin;
 * steht sie vor oder nach einem Spaltenwechsel, läge sie in einer Lücke. Hinter dem letzten Teil gehört ihr auch der
 * freie Platz darunter (#626) – der des letzten Teils endet dann über ihr, sonst hätte eine Stelle der Rolle zwei Ziele.
 */
function eigeneAlsKerne(alle: Streifen[], { a4, rolle }: Abbildung): Streifen[] {
  let liste = alle;
  (a4.eigene ?? []).forEach((e, n) => {
    const r = rolle.eigene?.[n];
    const mitte = (e.y0 + e.y1) / 2;
    const st = liste.find(
      ({ seite, quelle: q }) =>
        seite === e.seite && e.x >= q.x && e.x < q.x + q.w && mitte >= q.y && mitte < q.y + q.h,
    );
    if (!r || !st) return;
    if (st.art === 'kern') return;
    const [davor, rest] = teilen(st, e.y0 - st.quelle.y);
    const [zeile, danach] = teilen(rest!, e.y1 - e.y0);
    const neu: (Streifen | null)[] = [
      davor,
      { ...zeile!, ziel: { x: st.ziel.x, y: r.y0 }, art: 'kern' },
      danach &&
        (e.amEnde ? { ...danach, ziel: { x: st.ziel.x, y: r.y1 }, art: 'kern' as const } : danach),
    ];
    liste = liste
      .flatMap((s): (Streifen | null)[] => {
        if (s === st) return neu;
        if (s.art !== 'kern' || s.ziel.y >= r.y0 || s.ziel.y + s.quelle.h <= r.y0) return [s];
        const [oben, unten] = teilen(s, r.y0 - s.ziel.y);
        return [oben, unten && { ...unten, art: 'luecke' }];
      })
      .filter((s): s is Streifen => s !== null);
  });
  return liste;
}

/** Ein Punkt einer A4-Seite (mm) auf der Rolle (mm) – über den Streifen, in dem er liegt. */
export function a4NachRolle(
  liste: Streifen[],
  seite: number,
  x: number,
  y: number,
): { x: number; y: number; art: Streifen['art'] } | null {
  const st = liste.find(
    (s) =>
      s.seite === seite &&
      x >= s.quelle.x &&
      x <= s.quelle.x + s.quelle.w &&
      y >= s.quelle.y &&
      y < s.quelle.y + s.quelle.h,
  );
  if (!st) return null;
  return { x: st.ziel.x + (x - st.quelle.x), y: st.ziel.y + (y - st.quelle.y), art: st.art };
}

/**
 * **Zurück: ein Punkt der Rolle auf seine A4-Seite** (#608 – was auf der Rolle gemalt wird, wird auf den
 * A4-Seiten gespeichert). Nur über Kerne: Die sind auf der Rolle überschneidungsfrei, eine Lücke dagegen
 * liegt dort über dem nächsten Teil und wäre mehrdeutig. Liegt der Punkt in keinem Kern (rechts neben
 * einem schmalen 2-Spalten-Streifen, tiefer als der Platz unter dem letzten Teil), zählt der nächstgelegene.
 */
export function rolleNachA4(
  liste: Streifen[],
  x: number,
  y: number,
): { seite: number; x: number; y: number } | null {
  const kerne = liste.filter((s) => s.art === 'kern' && s.quelle.h > 0);
  if (kerne.length === 0) return null;
  const innen = (s: Streifen) =>
    x >= s.ziel.x && x < s.ziel.x + s.quelle.w && y >= s.ziel.y && y < s.ziel.y + s.quelle.h;
  const abstand = (s: Streifen) => {
    const dy =
      y < s.ziel.y ? s.ziel.y - y : y >= s.ziel.y + s.quelle.h ? y - (s.ziel.y + s.quelle.h) : 0;
    const dx =
      x < s.ziel.x ? s.ziel.x - x : x >= s.ziel.x + s.quelle.w ? x - (s.ziel.x + s.quelle.w) : 0;
    return dy * 1000 + dx; // erst die Höhe, dann die Seite
  };
  const st = kerne.find(innen) ?? [...kerne].sort((a, b) => abstand(a) - abstand(b))[0];
  const klemme = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));
  return {
    seite: st.seite,
    x: klemme(st.quelle.x + (x - st.ziel.x), st.quelle.x, st.quelle.x + st.quelle.w),
    y: klemme(st.quelle.y + (y - st.ziel.y), st.quelle.y, st.quelle.y + st.quelle.h - 0.01),
  };
}

/** Was eine Seite des Scroll-Modus an Anmerkungen zeigt: eine Seite selbst oder – bei der Rolle – alle
 * A4-Seiten des Lieds, umgerechnet. Je Seite die eigene Ebene und die gerade angesehene fremde. */
export interface Anmerkungsquelle {
  seiten: { own: string | null; over: string | null }[];
  /** Nur bei der Rolle: wo A4 und Rolle was stehen haben. */
  abbildung?: Abbildung;
}

/**
 * Ein Textfeld einer A4-Seite auf der Rolle. Die Größe ist in `cqh` gespeichert – Prozent der
 * SEITENhöhe; auf der viel höheren Rolle muss sie umgerechnet werden, sonst würde der Text riesig.
 * `null`, wenn der Punkt in keinem Streifen liegt (kommt nicht vor – die Streifen decken alles ab).
 */
export function textAufRolle<T extends { fx: number; fy: number; sizeCqh: number }>(
  text: T,
  liste: Streifen[],
  seite: number,
  rollenHoehe: number,
): (T & { art: Streifen['art'] }) | null {
  const ziel = a4NachRolle(liste, seite, text.fx * PAGE_W, text.fy * PAGE_H);
  if (!ziel) return null;
  return {
    ...text,
    fx: ziel.x / PAGE_W,
    fy: ziel.y / rollenHoehe,
    sizeCqh: (text.sizeCqh * PAGE_H) / rollenHoehe,
    art: ziel.art,
  };
}

/** So viel Platz bleibt unter der untersten Anmerkung, wenn die Rolle für sie wächst (mm, #626). */
export const ROLLEN_RAND_UNTEN = 6;

/**
 * **Wie weit die Anmerkungen einer A4-Seite auf der Rolle nach unten reichen** (mm, #626). Unter dem letzten
 * Teil hat A4 oft noch Platz, die Rolle aber endet mit dem Lied – was dort gemalt oder geschrieben ist,
 * stünde sonst hinter dem Liedende (unsichtbar bzw. über dem nächsten Lied). Die Rolle wächst bis hierher.
 *
 * `belegtBis(q)` sagt, bis wohin (mm, A4) in diesem Bereich der Seite Striche stehen (`null` = keine); gefragt
 * wird nur für Bereiche, die auf der Rolle unter `ab` reichen – darüber ist die Rolle ohnehin lang genug.
 * Texte stehen mit ihrer Mitte bei `fy` (`.textObj`), ihre Höhe folgt aus Größe und Zeilenzahl. 0 = nichts.
 */
export function rollenUnterkante(
  liste: Streifen[],
  seite: number,
  ab: number,
  belegtBis: (q: Rechteck) => number | null,
  texte: readonly { fx: number; fy: number; sizeCqh: number; text: string }[],
): number {
  let unten = 0;
  for (const s of liste) {
    // (Rundung: Das Ende eines Stücks liegt auf der Rolle nicht aufs letzte Bit genau auf `ab`.)
    if (s.seite !== seite || s.quelle.h <= 0 || s.ziel.y + s.quelle.h <= ab + 1e-6) continue;
    const bis = belegtBis(s.quelle);
    if (bis !== null) unten = Math.max(unten, s.ziel.y + (bis - s.quelle.y));
  }
  for (const t of texte) {
    const mitte = a4NachRolle(liste, seite, t.fx * PAGE_W, t.fy * PAGE_H);
    if (!mitte) continue;
    // Zeilenhöhe 1.15 und etwas Innenabstand wie `.textObj`.
    const hoch = (t.sizeCqh / 100) * PAGE_H * (t.text.split('\n').length * 1.15 + 0.4);
    unten = Math.max(unten, mitte.y + hoch / 2);
  }
  return unten;
}

/** Umgekehrt: ein Textfeld der Rolle auf seine A4-Seite – Lage und Größe (#608). */
export function textAufSeite<T extends { fx: number; fy: number; sizeCqh: number }>(
  text: T,
  liste: Streifen[],
  rollenHoehe: number,
): { seite: number; text: T } | null {
  const ziel = rolleNachA4(liste, text.fx * PAGE_W, text.fy * rollenHoehe);
  if (!ziel) return null;
  return {
    seite: ziel.seite,
    text: {
      ...text,
      fx: ziel.x / PAGE_W,
      fy: ziel.y / PAGE_H,
      sizeCqh: (text.sizeCqh * rollenHoehe) / PAGE_H,
    },
  };
}

/**
 * Die Striche einer A4-Seite (gespeichertes Bild) Streifen für Streifen auf die Rolle zeichnen. Bild und
 * Rolle können verschieden scharf gezeichnet sein (Leinwand-Deckel) – deshalb je eigener Maßstab.
 */
export function stricheAufRolle(
  ctx: CanvasRenderingContext2D,
  bild: CanvasImageSource & { width: number },
  liste: Streifen[],
  seite: number,
  rolleBreitePx: number,
  nur?: Streifen['art'],
): void {
  const q = bild.width / PAGE_W; // Bildpunkte je mm im Bild
  const z = rolleBreitePx / PAGE_W; // Bildpunkte je mm auf der Rolle
  for (const s of liste) {
    if (s.seite !== seite || s.quelle.h <= 0 || (nur && s.art !== nur)) continue;
    ctx.drawImage(
      bild,
      s.quelle.x * q,
      s.quelle.y * q,
      s.quelle.w * q,
      s.quelle.h * q,
      s.ziel.x * z,
      s.ziel.y * z,
      s.quelle.w * z,
      s.quelle.h * z,
    );
  }
}

/**
 * **Zurück: die Kerne der Rolle in eine A4-Seite schreiben** (#608). Jeder Kern dieser Seite wird auf der
 * Seite geleert und aus der Rolle neu gefüllt – Lücken bleiben unberührt (die werden auf der Rolle nicht
 * bearbeitet). `ctx` gehört zur Leinwand der A4-Seite, mit den bisherigen Strichen darauf.
 */
export function kerneAufSeite(
  ctx: CanvasRenderingContext2D,
  rolle: CanvasImageSource & { width: number; height: number },
  liste: Streifen[],
  seite: number,
  seiteBreitePx: number,
): void {
  const q = seiteBreitePx / PAGE_W; // Bildpunkte je mm auf der A4-Seite
  const z = rolle.width / PAGE_W; // Bildpunkte je mm auf der Rolle
  const rollenEnde = rolle.height / z; // mm
  for (const s of liste) {
    if (s.seite !== seite || s.art !== 'kern' || s.quelle.h <= 0) continue;
    // Nur, was die Rolle auch zeigt: Der Platz unter dem letzten Teil (#626) kann länger sein als die Rolle –
    // was darunter auf A4 steht, darf beim Zurückschreiben nicht geleert werden.
    const h = Math.min(s.quelle.h, rollenEnde - s.ziel.y);
    if (h <= 0) continue;
    ctx.clearRect(s.quelle.x * q, s.quelle.y * q, s.quelle.w * q, h * q);
    ctx.drawImage(
      rolle,
      s.ziel.x * z,
      s.ziel.y * z,
      s.quelle.w * z,
      h * z,
      s.quelle.x * q,
      s.quelle.y * q,
      s.quelle.w * q,
      h * q,
    );
  }
}

/**
 * **Wird auf der Rolle hier gespeichert?** (#615) Nur was über einem Kern steht, kommt zurück auf eine
 * A4-Seite (`kerneAufSeite`). Bei 2-Spalten-Liedern rechts neben dem schmalen Streifen – und tiefer, als die
 * A4-Seite unter dem letzten Teil Platz hat – gäbe es kein Ziel; ein Strich dort wäre beim Speichern weg. Das Lasso legt deshalb nur ab, wo
 * der ganze Rahmen auf Kernen liegt (geprüft an einem Raster von Punkten, Angaben in mm).
 */
export function rahmenAufKernen(liste: Streifen[], r: Rechteck, raster = 6): boolean {
  const kerne = liste.filter((s) => s.art === 'kern' && s.quelle.h > 0);
  const aufKern = (x: number, y: number) =>
    kerne.some(
      (s) =>
        x >= s.ziel.x && x <= s.ziel.x + s.quelle.w && y >= s.ziel.y && y <= s.ziel.y + s.quelle.h,
    );
  for (let i = 0; i <= raster; i++)
    for (let j = 0; j <= raster; j++)
      if (!aufKern(r.x + (r.w * i) / raster, r.y + (r.h * j) / raster)) return false;
  return true;
}

/**
 * **Wo das Pedal auf der Rolle anhält** („Teil für Teil“, OS2; vorher #609): an der Oberkante jedes Bereichs – der
 * Titel (Anfang der Rolle), jeder Teil und jedes `----`, jeweils mit dem Trennbalken oben am Bildschirm und der Luft
 * darunter. Ein Teil, der im Ablauf wiederkehrt, hält bei jedem Vorkommen. Sortiert, in mm von oben.
 */
export function pedalHalte(abb: Abbildung): number[] {
  const teile = abb.rolle.teile;
  if (!teile || teile.length === 0) return [0];
  return [...new Set([0, ...teile.map((t) => t.y0)])].sort((a, b) => a - b);
}

// ── Teil-Anker einer Text-Notiz (OSN – „Notizen am Teil“, 21.12.2026) ──────────────────────────────────────
// Eine Text-Notiz steht auf einer A4-Seite an `fx`/`fy`. Der Anker sagt zusätzlich, an welchem Liedteil sie hängt
// und wie weit in ihm – damit bleibt sie am Teil, wenn ein anderer Satz (Schriftgröße, Spalten, Tonart, Ablauf) den
// Teil woandershin rückt. NUR diese beiden Funktionen rechnen zwischen Seite und Anker; niemand baut das nach.
// Regeln (Vorschlag `vorschlag-notizen-am-teil.md`, Abschnitt 3):
//  - Titelkopf (Seite 1 über den Teilen) = `teil` −1, Anteile von Kopfhöhe und Seitenbreite.
//  - Lücken (unter einem Teil, oberer Rand ab Seite 2, leere Spalte) gehören zum Ende des zuletzt gesetzten Stücks –
//    dieselbe Regel wie `streifen()`. Dort wird `dy` > 1.
//  - Höhe und Breite als ANTEILE von Teilhöhe und Spaltenbreite: Wird die Schrift größer, wandert die Notiz mit.

/** Die Stücke eines Vorkommens (gleiches `teil` im Flow) und seine ganze Höhe in mm. */
function vorkommenHoehe(stuecke: readonly Stueck[], teil: number): number {
  let h = 0;
  for (const s of stuecke) if (s.teil === teil) h = Math.max(h, s.imTeil + (s.y1 - s.y0));
  return h;
}

/**
 * **Seite + `fx`/`fy` → Teil-Anker** (OSN). `a4` ist der Satzplan, mit dem die Seite gerade gezeigt wird, `lage` der
 * Stempel dieses Satzes (`lageStempel`). `null` nur, wenn der Satz gar keine Teile hat (leeres Lied).
 */
export function textZuAnker(
  a4: Satzplan,
  seite: number,
  fx: number,
  fy: number,
  lage: string,
): TeilAnker | null {
  const x = fx * PAGE_W;
  const y = fy * PAGE_H;
  const bereiche = a4Bereiche(a4);
  const b = bereichBei(bereiche, seite, x, y);
  if (b?.kopf)
    return { teil: -1, vorkommen: 0, dy: a4.kopfEnde > 0 ? y / a4.kopfEnde : 0, dx: fx, lage };
  if (a4.stuecke.length === 0) return null;
  // Ohne Bereich (außerhalb der Seite) oder vor dem allerersten Stück: an dessen Anfang.
  const st = b?.stueck ?? a4.stuecke[0];
  // In einer Lücke: hinter dem Stück, gezählt durch alle Lücken, die ihm vorher gehören (in Satz-Reihenfolge) –
  // `ankerZuText` geht denselben Weg zurück.
  const davor = (l: A4Bereich) =>
    bereiche
      .slice(0, bereiche.indexOf(l))
      .filter((v) => v.dahinter && v.stueck === l.stueck)
      .reduce((summe, v) => summe + v.quelle.h, 0);
  // Über dem allerersten Teil (eigener Eintrag am Anfang): der Abstand zu ihm, negativ.
  const imTeil = !b?.stueck
    ? b && b.seite === st.seite && b.spalte === st.spalte
      ? Math.min(0, y - st.y0)
      : 0
    : b.dahinter
      ? st.imTeil + (st.y1 - st.y0) + davor(b) + (y - b.quelle.y)
      : st.imTeil + (y - st.y0);
  const hoehe = vorkommenHoehe(a4.stuecke, st.teil);
  // Waagerecht an der Spalte, in der die Notiz steht (in einer Lücke ist das nicht die des Stücks).
  const spalte = b?.spalte ?? st.spalte;
  return {
    teil: st.original,
    vorkommen: st.vorkommen,
    dy: hoehe > 0 ? imTeil / hoehe : 0,
    dx: (x - spaltenX(spalte, a4.spalten)) / spaltenBreite(a4.spalten),
    lage,
  };
}

/** Wo eine verankerte Notiz in einem Satz steht: Seite und `fx`/`fy` (Anteile der A4-Seite). */
export interface AnkerStelle {
  seite: number;
  fx: number;
  fy: number;
}

/**
 * **Teil-Anker → Stellen im Satz `a4`** (OSN). Eine Liste, weil eine Notiz mit `jedeWiederholung` an jedem Vorkommen
 * ihres Teils steht. Sonst genau eine Stelle: am gespeicherten Vorkommen, fehlt es (Ablauf „wie im Text“ zeigt den
 * Teil nur einmal), am ersten. **Leer**, wenn es den Teil im Satz nicht mehr gibt – dann gilt `fx`/`fy` der
 * Herkunftsseite, es geht nichts verloren.
 */
export function ankerZuText(a4: Satzplan, anker: TeilAnker): AnkerStelle[] {
  const klemme = (v: number, hi: number) => Math.min(hi - 0.01, Math.max(0, v));
  if (anker.teil < 0)
    return [
      {
        seite: 0,
        fx: klemme(anker.dx * PAGE_W, PAGE_W) / PAGE_W,
        fy: klemme(anker.dy * a4.kopfEnde, PAGE_H) / PAGE_H,
      },
    ];
  // Die Vorkommen des Teils, in Satz-Reihenfolge – je Vorkommen sein Flow-Index.
  const vorkommen = new Map<number, number>();
  for (const s of a4.stuecke)
    if (s.original === anker.teil && !vorkommen.has(s.vorkommen))
      vorkommen.set(s.vorkommen, s.teil);
  if (vorkommen.size === 0) return [];
  const ziele = anker.jedeWiederholung
    ? [...vorkommen.values()]
    : [vorkommen.get(anker.vorkommen) ?? vorkommen.values().next().value!];
  const breite = spaltenBreite(a4.spalten);
  const bereiche = a4Bereiche(a4);
  const stelle = (seite: number, spalte: number, y: number): AnkerStelle => ({
    seite,
    fx: klemme(spaltenX(spalte, a4.spalten) + anker.dx * breite, PAGE_W) / PAGE_W,
    fy: klemme(y, PAGE_H) / PAGE_H,
  });
  return ziele.map((teil) => {
    const eigene = a4.stuecke.filter((s) => s.teil === teil);
    const hoehe = vorkommenHoehe(a4.stuecke, teil);
    const pos = anker.dy * hoehe;
    const letztes = eigene[eigene.length - 1];
    if (pos > hoehe) {
      // Hinter dem Teil: durch die Lücken, die seinem letzten Stück gehören (rechts daneben, nächste Seite …).
      let rest = pos - hoehe;
      const luecken = bereiche.filter((b) => b.dahinter && b.stueck === letztes);
      for (const l of luecken) {
        if (rest < l.quelle.h) return stelle(l.seite, l.spalte, l.quelle.y + rest);
        rest -= l.quelle.h;
      }
      const l = luecken[luecken.length - 1];
      if (l) return stelle(l.seite, l.spalte, l.quelle.y + l.quelle.h);
    }
    // Im Teil: das Stück, in dem diese Stelle liegt; davor der Anfang des ersten.
    let st = eigene[0];
    for (const s of eigene) if (s.imTeil <= pos + 1e-6) st = s;
    return stelle(st.seite, st.spalte, st.y0 + (pos - st.imTeil));
  });
}
