/**
 * **Die Papierrolle der Bühne „Ablauf“** (Alwin, 14.12.2026: „der Punkt immer mittig … wie eine Papierrolle sollen die vergangenen
 * und neuen Punkte kleiner und transparenter werden. Der aktuelle Punkt soll sehr präsent sein“). Reine Rechnung: aus den gemessenen
 * Zeilen (Lage und Höhe im Layout, ohne Transform) wird je Zeile ein Versatz, eine Größe und eine Deckkraft. Der Anker steht genau in
 * der Mitte der Liste; jeder Punkt weiter weg (`rollenAbstaende`) wird um `SCHRITT_GROESSE` kleiner und um `SCHRITT_DECKKRAFT` blasser, und die Zeilen
 * rücken dabei dicht zusammen (sonst wüchsen die Lücken mit dem Schrumpfen). Weil nur gelesen wird, was das Layout ohne Transform
 * liefert, schaukelt sich nichts auf – dieselbe Messung ergibt immer dieselbe Rolle.
 *
 * Gewählt hat Alwin am 14.12.2026 den Entwurf **„C · Lesefenster“** (`a17-4b-rolle-varianten.html`): verkleinert wird von der Mitte
 * oben aus, die Zeilen werden also zum Rand hin schmaler (wie Papier über einer Walze), und in der Mitte steht fest ein blaues
 * Fenster, durch das der laufende Punkt läuft. „Beginn“ und Überschriften schrumpfen kaum (`markenStufe`) – sie waren sonst gequetscht.
 */

/**
 * Welche Zeile in die Mitte der Rolle kommt: der laufende Punkt, sonst der nächste, sonst der erste noch offene, sonst die letzte
 * Zeile (nach dem Ende). Bei einer leeren Liste -1.
 */
export function ankerZeile(zeilen: readonly { dataset: DOMStringMap }[]): number {
  const finde = (p: (z: { dataset: DOMStringMap }) => boolean) => zeilen.findIndex(p);
  const laufend = finde((z) => z.dataset.aktuell === 'true');
  if (laufend >= 0) return laufend;
  const naechst = finde((z) => z.dataset.naechst === 'true');
  if (naechst >= 0) return naechst;
  const offen = finde((z) => z.dataset.punkt !== undefined && z.dataset.erledigt !== 'true');
  return offen >= 0 ? offen : zeilen.length - 1;
}

/** Je Zeile Abstand zum Anker: so viel kleiner … */
export const SCHRITT_GROESSE = 0.1;
/** … und so viel blasser. */
export const SCHRITT_DECKKRAFT = 0.18;
/** Kleiner und blasser als das wird keine Zeile – sie bleibt lesbar, solange sie im Bild ist. */
export const MIN_GROESSE = 0.55;
export const MIN_DECKKRAFT = 0.15;

/** „Beginn“ und Überschriften: nur so wenig kleiner je Schritt, nie unter diese Größe – sonst sind sie zwischen den Punkten gequetscht. */
export const MARKE_SCHRITT_GROESSE = 0.04;
export const MARKE_MIN_GROESSE = 0.85;
export const MARKE_MIN_DECKKRAFT = 0.5;

export interface RollenStufe {
  groesse: number;
  deckkraft: number;
}

export interface RollenZeile {
  /** Oberkante im Layout (ohne Transform), relativ zur Liste. */
  oben: number;
  hoehe: number;
}

export interface RollenLage {
  /** Versatz nach unten in px (vor dem Verkleinern, `transform-origin` oben). */
  versatz: number;
  groesse: number;
  deckkraft: number;
}

/** Größe und Deckkraft für den Abstand `k` (in Zeilen) zum Anker. */
export function rollenStufe(k: number): RollenStufe {
  return {
    groesse: Math.max(MIN_GROESSE, 1 - SCHRITT_GROESSE * k),
    deckkraft: Math.max(MIN_DECKKRAFT, 1 - SCHRITT_DECKKRAFT * k),
  };
}

/** Dasselbe für „Beginn“ und Überschriften: bleiben fast so groß, werden nur blasser. */
export function markenStufe(k: number): RollenStufe {
  return {
    groesse: Math.max(MARKE_MIN_GROESSE, 1 - MARKE_SCHRITT_GROESSE * k),
    deckkraft: Math.max(MARKE_MIN_DECKKRAFT, 1 - SCHRITT_DECKKRAFT * k),
  };
}

/**
 * **Abstand zum Anker in Punkten:** Überschriften und die Linie „Beginn“ zählen nicht mit – sie bekommen dieselbe Stufe wie der Punkt
 * hinter ihnen (vom Anker aus gesehen). Sonst stünde „als Nächstes“ hinter einer Überschrift schon zwei Stufen klein.
 */
export function rollenAbstaende(istPunkt: readonly boolean[], anker: number): number[] {
  return istPunkt.map((_, i) => {
    if (anker < 0 || i === anker) return 0;
    const [von, bis] = i < anker ? [i + 1, anker] : [anker + 1, i];
    let zwischen = 0;
    for (let j = von; j < bis; j++) if (istPunkt[j]) zwischen++;
    return zwischen + 1;
  });
}

/** Die Stufe jeder Zeile: Punkte nach `rollenStufe`, „Beginn“ und Überschriften nach `markenStufe`, beide über `rollenAbstaende`. */
export function rollenStufen(istPunkt: readonly boolean[], anker: number): RollenStufe[] {
  return rollenAbstaende(istPunkt, anker).map((k, i) =>
    istPunkt[i] ? rollenStufe(k) : markenStufe(k),
  );
}

/**
 * Die Lage jeder Zeile. `anker` = Stelle der Zeile, die in die Mitte kommt (laufender Punkt, sonst der nächste); `luecke` = Abstand
 * zwischen zwei Zeilen in px, der mit den Zeilen mitschrumpft. Ohne Zeilen oder ohne gültigen Anker: alles bleibt, wie es liegt.
 */
export function rollenLage(
  zeilen: readonly RollenZeile[],
  anker: number,
  hoehe: number,
  luecke = 0,
  stufen: readonly RollenStufe[] = zeilen.map((_, i) => rollenStufe(Math.abs(i - anker))),
): RollenLage[] {
  if (anker < 0 || anker >= zeilen.length)
    return zeilen.map(() => ({ versatz: 0, groesse: 1, deckkraft: 1 }));
  const lage: RollenLage[] = zeilen.map((_, i) => ({
    versatz: 0,
    ...(stufen[i] ?? rollenStufe(Math.abs(i - anker))),
  }));
  const a = zeilen[anker];
  const ankerOben = hoehe / 2 - a.hoehe / 2;
  lage[anker].versatz = ankerOben - a.oben;
  // Nach oben: jede Zeile sitzt mit ihrer verkleinerten Höhe direkt über der vorigen.
  let kante = ankerOben;
  for (let i = anker - 1; i >= 0; i--) {
    const g = lage[i].groesse;
    const oben = kante - luecke * g - zeilen[i].hoehe * g;
    lage[i].versatz = oben - zeilen[i].oben;
    kante = oben;
  }
  // Nach unten ebenso.
  kante = ankerOben + a.hoehe;
  for (let i = anker + 1; i < zeilen.length; i++) {
    const g = lage[i].groesse;
    const oben = kante + luecke * g;
    lage[i].versatz = oben - zeilen[i].oben;
    kante = oben + zeilen[i].hoehe * g;
  }
  return lage;
}
