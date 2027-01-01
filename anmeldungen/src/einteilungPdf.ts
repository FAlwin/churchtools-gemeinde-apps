/**
 * **Die Blätter der Einteilung als PDF** (H4, PR 4b): alle Gruppen auf einem Blatt (quer) oder je Gruppe ein Blatt zum
 * Aushängen (hoch). Kopf, Fuß, Schrift und Umbruch kommen aus dem gemeinsamen Satz der geteilten Blätter (`pdfSatz`);
 * was darauf steht, sagt `shared/anmeldung/einteilungDruck.ts`.
 *
 * Die Schrift ist so groß, wie es auf eine Seite passt; reicht auch die kleinste nicht, geht es auf der nächsten Seite
 * weiter, mit dem Namen der Gruppe darüber. Ein Name wird nie abgeschnitten.
 */
import type { jsPDF } from 'jspdf';
import type { DruckGruppe } from '@shared/anmeldung/einteilungDruck';
import type { Lauf } from '@shared/ct/terminBlatt';
import {
  INHALT_OBEN,
  PdfSatz,
  RAND,
  neuesDokument,
  zeilenHoehe,
  type BlattKopf,
  type Farbe,
  type Wort,
} from '@ui/teilen/pdfSatz';
import { gruppenFarbeAus } from './einteilungFarben';

export interface EinteilungsBlatt extends BlattKopf {
  art: 'uebersicht' | 'je';
  gruppen: DruckGruppe[];
}

/** Wie die Namen auf die Seite kommen: in wie vielen Spalten und wie groß (pt). */
interface Raster {
  spalten: number;
  pt: number;
}

const LUECKE = 6;
/** Zwischen zwei Reihen von Gruppen. */
const REIHE = 7;
const UNTER_TITEL = 1.8;
/** So viele Namen stehen mindestens noch unter einem Gruppennamen, sonst beginnt er auf der nächsten Seite. */
const MINDESTENS = 3;
/** Drei bis vier Gruppen nebeneinander, so groß es geht … */
const UEBERSICHT_PT = [16, 14, 12, 11, 10];
/** … und erst wenn das nicht passt, mehr nebeneinander und kleiner. */
const UEBERSICHT_ENG_PT = [11, 10, 9, 8];
const UEBERSICHT_MAX_SPALTEN = 8;
/** Zum Aushängen: lieber groß in einer Spalte als klein in mehreren. */
const AUSHANG: Raster[] = [
  ...[24, 21, 18, 16, 14].map((pt) => ({ spalten: 1, pt })),
  ...[14, 12].map((pt) => ({ spalten: 2, pt })),
  ...[12, 11].map((pt) => ({ spalten: 3, pt })),
];
const AUSHANG_TITEL = 30;

const farbeVon = (nr: number) =>
  [1, 3, 5].map((i) => parseInt(gruppenFarbeAus(nr).wert.slice(i, i + 2), 16)) as Farbe;

/** Die Namen einer Gruppe – die Mitarbeiter danach, in Grau und beim Wort genannt. */
const eintraege = (g: DruckGruppe): Lauf[] => {
  const alle: Lauf[] = [
    ...g.teilnehmer.map((text) => ({ text })),
    ...g.mitarbeiter.map((name) => ({ text: `Mitarbeiter: ${name}`, stil: 'grau' as const })),
  ];
  return alle.length ? alle : [{ text: 'Noch niemand', stil: 'grau' }];
};

class EinteilungsZeichner extends PdfSatz {
  constructor(
    d: jsPDF,
    font: string,
    private readonly b: EinteilungsBlatt,
  ) {
    super(d, font);
  }

  alles() {
    if (this.b.art === 'uebersicht') this.uebersicht();
    else
      this.b.gruppen.forEach((g, i) => {
        if (i) this.neueSeite();
        this.aushang(g);
      });
    this.kopfUndFuss(this.b);
  }

  private spaltenBreite = (n: number) => (this.innen - LUECKE * (n - 1)) / n;

  /** Name der Gruppe, darunter die Linie in ihrer Farbe. */
  private titel(zeilen: readonly Wort[][], g: DruckGruppe, x: number, breite: number, pt: number) {
    let y = this.y;
    for (const z of zeilen) {
      this.zeileZeichnen(z, x, y, pt);
      y += zeilenHoehe(pt);
    }
    this.linie(y + 0.6, farbeVon(g.farbe), pt * 0.045, x, x + breite);
  }
  private titelHoehe = (zeilen: number, pt: number) => zeilen * zeilenHoehe(pt) + UNTER_TITEL;

  // ── Übersicht ──

  private uebersicht() {
    const n = this.b.gruppen.length;
    const start = Math.min(4, Math.max(3, n));
    const bis = Math.max(start, Math.min(UEBERSICHT_MAX_SPALTEN, n));
    const raster = [
      ...UEBERSICHT_PT.map((pt) => ({ spalten: start, pt })),
      ...UEBERSICHT_ENG_PT.flatMap((pt) =>
        Array.from({ length: bis - start + 1 }, (_, i) => ({ spalten: start + i, pt })),
      ),
    ];
    const passt = raster.find((r) => this.uebersichtHoehe(r) <= this.unten - INHALT_OBEN);
    const r = passt ?? { spalten: start, pt: 9 };
    this.reihen(r).forEach((reihe, i) => {
      if (i) this.y += REIHE;
      this.reihe(reihe, r);
    });
  }

  /** Die Gruppen, in Reihen zu `spalten`, mit umbrochenen Zeilen. */
  private reihen({ spalten, pt }: Raster) {
    const breite = this.spaltenBreite(spalten);
    const alle = this.b.gruppen.map((g) => ({
      g,
      zeilen: eintraege(g).flatMap((l) => this.umbrechen([l], breite, pt)),
    }));
    return Array.from({ length: Math.ceil(alle.length / spalten) }, (_, i) =>
      alle.slice(i * spalten, (i + 1) * spalten),
    );
  }

  private titelZeilen(g: DruckGruppe, breite: number, pt: number, weiter = false) {
    return this.umbrechen(
      [{ text: weiter ? `${g.name} (weiter)` : g.name, stil: 'fett' }],
      breite,
      pt,
    );
  }

  private uebersichtHoehe(r: Raster) {
    const breite = this.spaltenBreite(r.spalten);
    const hoehen = this.reihen(r).map((reihe) => {
      const titel = Math.max(...reihe.map((x) => this.titelZeilen(x.g, breite, r.pt + 2).length));
      const namen = Math.max(...reihe.map((x) => x.zeilen.length));
      return this.titelHoehe(titel, r.pt + 2) + namen * zeilenHoehe(r.pt);
    });
    return hoehen.reduce((s, h) => s + h, 0) + REIHE * Math.max(0, hoehen.length - 1);
  }

  /** Gruppen nebeneinander; was nicht mehr auf die Seite passt, geht auf der nächsten weiter. */
  private reihe(gruppen: { g: DruckGruppe; zeilen: Wort[][] }[], { spalten, pt }: Raster) {
    const breite = this.spaltenBreite(spalten);
    const h = zeilenHoehe(pt);
    const laengste = Math.max(...gruppen.map((x) => x.zeilen.length));
    for (let ab = 0; ab < laengste; ) {
      const titel = gruppen.map((x) => this.titelZeilen(x.g, breite, pt + 2, ab > 0));
      const oben = this.titelHoehe(Math.max(...titel.map((t) => t.length)), pt + 2);
      // Mit etwas Spiel: Was `uebersichtHoehe` für passend hält, darf hier nicht an der Rundung scheitern.
      const frei = Math.floor((this.unten - this.y - oben) / h + 1e-6);
      if (frei < Math.min(MINDESTENS, laengste - ab) && this.y > INHALT_OBEN) {
        this.neueSeite();
        continue;
      }
      // Füllt ein endloser Gruppenname das Blatt, geht es trotzdem voran.
      const platz = Math.max(1, frei);
      gruppen.forEach((x, i) => {
        const teil = x.zeilen.slice(ab, ab + platz);
        if (!teil.length) return;
        const links = RAND + i * (breite + LUECKE);
        this.titel(titel[i], x.g, links, breite, pt + 2);
        teil.forEach((z, k) => this.zeileZeichnen(z, links, this.y + oben + k * h, pt));
      });
      this.y += oben + Math.min(platz, laengste - ab) * h;
      ab += platz;
    }
  }

  // ── Je Gruppe ein Blatt ──

  private aushang(g: DruckGruppe) {
    const namen = eintraege(g);
    const umbrochen = ({ spalten, pt }: Raster) =>
      namen.map((l) => this.umbrechen([l], this.spaltenBreite(spalten), pt));
    const titel = (weiter: boolean) => this.titelZeilen(g, this.innen, AUSHANG_TITEL, weiter);
    const oben = (weiter: boolean) => this.titelHoehe(titel(weiter).length, AUSHANG_TITEL) + 3;
    /** Auf welcher Seite, in welcher Spalte und wie tief jeder Name steht – ein Name bleibt zusammen. */
    const plaetze = (r: Raster) => {
      const h = zeilenHoehe(r.pt);
      let [seite, spalte, y] = [0, 0, 0];
      return umbrochen(r).map((zeilen) => {
        const hoehe = zeilen.length * h;
        if (y > 0 && INHALT_OBEN + oben(seite > 0) + y + hoehe > this.unten) {
          y = 0;
          if (++spalte === r.spalten) [seite, spalte] = [seite + 1, 0];
        }
        const platz = { zeilen, seite, spalte, y };
        y += hoehe;
        return platz;
      });
    };
    const r = AUSHANG.find((x) => plaetze(x).at(-1)!.seite === 0) ?? AUSHANG[AUSHANG.length - 1];
    const breite = this.spaltenBreite(r.spalten);
    let seite = -1;
    for (const p of plaetze(r)) {
      if (p.seite !== seite) {
        if (seite >= 0) this.neueSeite();
        seite = p.seite;
        this.titel(titel(seite > 0), g, RAND, this.innen, AUSHANG_TITEL);
      }
      p.zeilen.forEach((z, i) =>
        this.zeileZeichnen(
          z,
          RAND + p.spalte * (breite + LUECKE),
          this.y + oben(seite > 0) + p.y + i * zeilenHoehe(r.pt),
          r.pt,
        ),
      );
    }
  }
}

/** `schrift` nur für Tests (siehe `neuesDokument`). */
export async function einteilungPdf(b: EinteilungsBlatt, schrift?: string): Promise<jsPDF> {
  const { d, font } = await neuesDokument(b.art === 'uebersicht', schrift);
  new EinteilungsZeichner(d, font, b).alles();
  return d;
}
