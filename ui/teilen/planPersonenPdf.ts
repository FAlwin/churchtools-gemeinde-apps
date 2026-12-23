import type { jsPDF } from 'jspdf';
import type { PlanBlatt } from '@shared/dienstplan/planBlatt';
import type {
  PersonenBelegung,
  PersonenBlock,
  PersonenSeite,
  PersonenZeile,
} from '@shared/dienstplan/planPersonen';
import type { Zelle } from '@shared/ct/terminBlatt';
import {
  GRAU,
  KOPF,
  LINIE,
  NAVY,
  PdfSatz,
  POLSTER_X,
  POLSTER_Y,
  PT,
  RAND,
  TINTE,
  WEISS,
  zeilenHoehe,
  type Farbe,
} from './pdfSatz';

/**
 * **„Personen“ auf A4 quer** (Bauplan E8-5, Variante B „wie am Bildschirm“) – gezeichnet, was
 * `shared/dienstplan/planPersonen.ts` festgelegt hat: je Monat eine neue Seite, oben die Termine (Wochentag und Datum fett,
 * darunter Uhrzeit und Titel), je Dienst ein Block mit farbigem Schild, je Person eine Zeile. Eine Zeile wird nie geteilt;
 * ein Block bleibt zusammen, solange er auf eine Seite passt; die Terminköpfe wiederholen sich.
 */

/** Die Dienstfarben als RGB – dieselben wie `--dienst-0 … 7` in `ui/design/_farben.scss` (Wächter im Test). */
export const DIENST_FARBEN: Farbe[] = [
  [254, 154, 0],
  [142, 81, 255],
  [0, 187, 167],
  [246, 51, 154],
  [124, 207, 0],
  [255, 32, 86],
  [43, 127, 255],
  [0, 184, 219],
];

const ZEBRA: Farbe = [248, 250, 252];
const SCHRAFFUR_GRUND: Farbe = [241, 243, 247];
const SCHRAFFUR_STRICH: Farbe = [200, 208, 219];
/** Abstand der Schraffur-Striche (mm, entlang der Kante). */
const SCHRAFFUR_ABSTAND = 1.7;

const NAME = 50;
const SUMME = 13;
const TERMIN_MAX = 32;
const ZEILE = 6.4;
const BLOCK_ZEILE = 7;
const CHIP_PT = 7.5;
const CHIP_PT_MIN = 6;
const CHIP_HOEHE = 4.2;
/** Platz für Haken oder „?“ im Schild. */
const SYMBOL = 3;

const mischen = (a: Farbe, b: Farbe, anteil: number): Farbe => [
  Math.round(a[0] * anteil + b[0] * (1 - anteil)),
  Math.round(a[1] * anteil + b[1] * (1 - anteil)),
  Math.round(a[2] * anteil + b[2] * (1 - anteil)),
];

export class PersonenZeichner extends PdfSatz {
  /** Welcher Untertitel auf welcher Seite steht. */
  private readonly untertitel = new Map<number, string>();
  private breiten: number[] = [];
  private xs: number[] = [];

  constructor(
    d: jsPDF,
    font: string,
    private readonly b: PlanBlatt,
  ) {
    super(d, font);
  }

  alles() {
    const seiten = this.b.personen ?? [];
    if (this.b.leer) {
      this.schrift('normal', 9.5, GRAU);
      this.d.text(this.b.leer, RAND, this.y + 4);
    }
    seiten.forEach((s, i) => {
      if (i > 0) this.neueSeite();
      this.seite(s);
    });
    this.kopfUndFuss(this.b, (n) => this.untertitel.get(n) ?? this.b.untertitel);
    if (seiten.length > 0) this.legende();
  }

  private schrift(stil: 'normal' | 'bold', pt: number, farbe: Farbe) {
    this.d.setFont(this.font, stil);
    this.d.setFontSize(pt);
    this.d.setTextColor(...farbe);
  }

  /** Text auf `breite` kürzen – die Schrift muss schon gesetzt sein. */
  private gekuerzt(text: string, breite: number): string {
    if (this.d.getTextWidth(text) <= breite) return text;
    let t = text;
    while (t.length > 1 && this.d.getTextWidth(`${t}…`) > breite) t = t.slice(0, -1);
    return `${t.trimEnd()}…`;
  }

  private seite(s: PersonenSeite) {
    const merke = () =>
      this.untertitel.set(
        this.d.getNumberOfPages(),
        s.teil ? `${s.monat} · Teil ${s.teil}` : s.monat,
      );
    merke();
    const n = s.termine.length;
    const termin = Math.min(TERMIN_MAX, (this.innen - NAME - SUMME) / Math.max(1, n));
    this.breiten = [NAME, ...s.termine.map(() => termin), SUMME];
    this.xs = this.positionen(this.breiten);
    this.terminKopf(s);
    const platz = this.unten - this.y;
    const weiter = () => {
      this.neueSeite();
      merke();
      this.terminKopf(s);
    };
    for (const block of s.bloecke) {
      const hoehen = block.zeilen.map((z) => this.zeilenHoehePerson(z));
      const gesamt = BLOCK_ZEILE + hoehen.reduce((a, h) => a + h, 0);
      const bisUnten = this.unten - this.y;
      // Zusammenhalten, was auf eine Seite passt; sonst nie die Block-Zeile allein unten stehen lassen.
      if (gesamt <= platz ? gesamt > bisUnten : BLOCK_ZEILE + (hoehen[0] ?? 0) > bisUnten) weiter();
      this.blockZeile(block, false);
      block.zeilen.forEach((z, i) => {
        if (this.y + hoehen[i] > this.unten) {
          weiter();
          this.blockZeile(block, true);
        }
        this.personenZeile(z, block, hoehen[i], i % 2 === 1);
      });
    }
  }

  private rechte(): number {
    return this.xs[this.xs.length - 1] + this.breiten[this.breiten.length - 1];
  }

  private senkrechte(oben: number, unten: number) {
    this.d.setDrawColor(...LINIE);
    this.d.setLineWidth(0.15);
    for (const x of [...this.xs.slice(1), this.rechte()]) this.d.line(x, oben, x, unten);
  }

  private terminKopf(s: PersonenSeite) {
    const oben = this.y;
    const titel = s.termine.map((t, i) => {
      this.schrift('normal', KOPF, GRAU);
      const breite = this.breiten[i + 1] - 2 * POLSTER_X;
      const zeilen = this.d.splitTextToSize(t.titel, breite) as string[];
      if (zeilen.length <= 2) return zeilen;
      return [zeilen[0], this.gekuerzt(`${zeilen[1]} ${zeilen.slice(2).join(' ')}`, breite)];
    });
    const hoehe = 8.2 + Math.max(1, ...titel.map((t) => t.length)) * zeilenHoehe(KOPF) + 0.6;
    this.d.setFillColor(...ZEBRA);
    this.d.rect(RAND, oben, this.rechte() - RAND, hoehe, 'F');
    this.schrift('bold', 8, TINTE);
    this.d.text('Name', RAND + POLSTER_X, oben + 3.8);
    s.termine.forEach((t, i) => {
      const x = this.xs[i + 1] + POLSTER_X;
      this.schrift('bold', 8, TINTE);
      this.d.text(t.datum, x, oben + 3.8);
      this.schrift('normal', KOPF, GRAU);
      this.d.text(t.uhrzeit, x, oben + 6.8);
      titel[i].forEach((z, k) => this.d.text(z, x, oben + 9.8 + k * zeilenHoehe(KOPF)));
    });
    const sx = this.rechte() - POLSTER_X;
    this.schrift('normal', KOPF, GRAU);
    this.d.text('Einsätze', sx, oben + 3.8, { align: 'right' });
    if (s.teil) this.d.text('im Monat', sx, oben + 6.8, { align: 'right' });
    this.senkrechte(oben, oben + hoehe);
    this.y = oben + hoehe;
    this.linie(this.y, NAVY, 0.35, RAND, this.rechte());
  }

  private blockZeile(b: PersonenBlock, fortsetzung: boolean) {
    const farbe = DIENST_FARBEN[b.farbe % DIENST_FARBEN.length];
    const mitte = this.y + BLOCK_ZEILE / 2;
    this.schrift('bold', 8.5, mischen(farbe, TINTE, 0.45));
    const name = this.gekuerzt(b.dienst, 70);
    const w = this.d.getTextWidth(name) + 3.2;
    this.d.setFillColor(...mischen(farbe, WEISS, 0.18));
    this.d.roundedRect(RAND + POLSTER_X, mitte - 2.5, w, 5, 0.9, 0.9, 'F');
    this.d.text(name, RAND + POLSTER_X + 1.6, mitte + 1.1);
    const zusatz = [
      `${b.personen} ${b.personen === 1 ? 'Person' : 'Personen'}`,
      fortsetzung ? 'Fortsetzung' : '',
      b.hinweis ?? '',
    ]
      .filter(Boolean)
      .join(' · ');
    this.schrift('normal', 8, GRAU);
    this.d.text(zusatz, RAND + POLSTER_X + w + 2.5, mitte + 1.1);
    this.y += BLOCK_ZEILE;
    this.linie(this.y, LINIE, 0.15, RAND, this.rechte());
  }

  private nameZelle(z: PersonenZeile): Zelle {
    return {
      absaetze: [
        {
          klein: true,
          laeufe: [
            { text: z.name, stil: 'fett' },
            ...(z.tags ? [{ text: ` · ${z.tags}`, stil: 'grau' as const }] : []),
          ],
        },
      ],
    };
  }

  private zeilenHoehePerson(z: PersonenZeile): number {
    return Math.max(ZEILE, this.zelleHoehe(this.nameZelle(z), NAME - 2 * POLSTER_X) + 2 * 1);
  }

  private personenZeile(z: PersonenZeile, b: PersonenBlock, h: number, zebra: boolean) {
    const oben = this.y;
    if (zebra) {
      this.d.setFillColor(...ZEBRA);
      this.d.rect(RAND, oben, this.rechte() - RAND, h, 'F');
    }
    const text = this.zelleHoehe(this.nameZelle(z), NAME - 2 * POLSTER_X);
    this.zelle(
      this.nameZelle(z),
      RAND + POLSTER_X,
      oben + Math.max(POLSTER_Y / 2, (h - text) / 2),
      NAME - 2 * POLSTER_X,
    );
    z.zellen.forEach((c, i) => this.belegung(c, this.xs[i + 1], oben, this.breiten[i + 1], h, b));
    this.schrift('normal', 8, GRAU);
    this.d.text(String(z.einsaetze), this.rechte() - POLSTER_X, oben + h / 2 + 1, {
      align: 'right',
    });
    this.senkrechte(oben, oben + h);
    this.y = oben + h;
    this.linie(this.y, LINIE, 0.15, RAND, this.rechte());
  }

  private belegung(
    c: PersonenBelegung,
    x: number,
    oben: number,
    breite: number,
    h: number,
    b: PersonenBlock,
  ) {
    if (c.abwesend) this.schraffur(x, oben, breite, h);
    if (c.zustand) this.schild(c.zustand, b, x, oben + (h - CHIP_HOEHE) / 2, breite);
  }

  /** Diagonal schraffiert – die Striche werden auf die Zelle zugeschnitten (ohne Zuschneide-Zustand im PDF). */
  private schraffur(x: number, y: number, w: number, h: number) {
    this.d.setFillColor(...SCHRAFFUR_GRUND);
    this.d.rect(x, y, w, h, 'F');
    this.d.setDrawColor(...SCHRAFFUR_STRICH);
    this.d.setLineWidth(0.35);
    for (let c = SCHRAFFUR_ABSTAND; c < w + h; c += SCHRAFFUR_ABSTAND) {
      const von = Math.max(0, c - h);
      const bis = Math.min(w, c);
      this.d.line(x + von, y + c - von, x + bis, y + c - bis);
    }
  }

  /** Der Dienst als farbiges Schild: Haken = zugesagt, „?“ = angefragt. */
  private schild(
    zustand: 'zugesagt' | 'angefragt',
    b: PersonenBlock,
    x: number,
    oben: number,
    breite: number,
  ) {
    const farbe = DIENST_FARBEN[b.farbe % DIENST_FARBEN.length];
    const tinte = mischen(farbe, TINTE, 0.45);
    const platz = breite - 1.6 - SYMBOL - 2;
    let pt = CHIP_PT;
    this.schrift('bold', pt, tinte);
    while (pt > CHIP_PT_MIN && this.d.getTextWidth(b.dienst) > platz) {
      pt -= 0.25;
      this.d.setFontSize(pt);
    }
    const name = this.gekuerzt(b.dienst, platz);
    const w = this.d.getTextWidth(name) + SYMBOL + 2;
    const links = x + 0.8;
    this.d.setFillColor(...mischen(farbe, WEISS, 0.18));
    this.d.roundedRect(links, oben, w, CHIP_HOEHE, 0.8, 0.8, 'F');
    const grund = oben + CHIP_HOEHE / 2 + pt * PT * 0.35;
    if (zustand === 'zugesagt') this.haken(links + 0.9, oben + CHIP_HOEHE / 2, farbe);
    else {
      this.schrift('bold', pt, farbe);
      this.d.text('?', links + 1.2, grund);
      this.schrift('bold', pt, tinte);
    }
    this.d.text(name, links + SYMBOL + 0.8, grund);
  }

  /** Gezeichnet statt geschrieben – ein Zeichen, das in der Schrift fehlt, bliebe unbemerkt weg. */
  private haken(x: number, mitte: number, farbe: Farbe) {
    this.d.setDrawColor(...farbe);
    this.d.setLineWidth(0.4);
    this.d.line(x, mitte, x + 0.7, mitte + 0.8);
    this.d.line(x + 0.7, mitte + 0.8, x + 2, mitte - 0.9);
  }

  /** Unten mittig auf jeder Seite, zwischen „Gemeinde · App“ und der Seitenzahl. */
  private legende() {
    const grau: Farbe = [100, 116, 139];
    const teile: { text: string; muster: (x: number, mitte: number) => void }[] = [
      { text: 'zugesagt', muster: (x, m) => this.haken(x, m, grau) },
      {
        text: 'angefragt',
        muster: (x, m) => {
          this.schrift('bold', 8, grau);
          this.d.text('?', x + 0.4, m + 1);
        },
      },
      ...(this.b.mitAbwesenheiten
        ? [
            {
              text: 'abwesend',
              muster: (x: number, m: number) => this.schraffur(x, m - 1.6, 4, 3.2),
            },
          ]
        : []),
    ];
    for (let s = 1; s <= this.d.getNumberOfPages(); s++) {
      this.d.setPage(s);
      let x = this.breite / 2 - 30;
      for (const t of teile) {
        t.muster(x, this.hoehe - RAND - 1);
        this.schrift('normal', 7.5, GRAU);
        this.d.text(t.text, x + 5, this.hoehe - RAND);
        x += 9 + this.d.getTextWidth(t.text);
      }
    }
    this.d.setTextColor(0);
  }
}
