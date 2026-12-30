/**
 * **Was auf der Rolle gemalt wird, auf den A4-Seiten speichern** (#608).
 *
 * Die Anmerkungen leben auf den A4-Seiten (#614). Gemalt wird auf der Rolle in einem **Entwurf**: einer
 * Leinwand in Rollen-Koordinaten, die beim Start aus den KERNEN der A4-Seiten zusammengesetzt wird. Jede Änderung geht von hier zurück auf die A4-Seiten – Kern für Kern (die
 * Lücken bleiben unberührt; sie liegen auf der Rolle über dem nächsten Teil). Nur das Lasso holt
 * Lücken-Striche ausdrücklich in den Entwurf (`lueckenStricheHolen`, #615). Was in der Luft zwischen zwei Teilen steht,
 * die es auf A4 nicht gibt, rückt beim Speichern an den Nachbarteil (`ausDerLuft`, Regeln in `ui/lied/strichLuft.ts`). Gespeichert wird wie beim Blättern: im Gerät
 * (`lokalSchreiben`) und zum Konto (`pushField`), beides über `stricheSchreiben` samt Lage (OSN N7). **Texte** gehen seit OSN N4b nicht mehr über den Entwurf, sondern
 * über die Umleitung von `usePageDraw` (`rollenNotizen.ts`).
 */
import { stricheSchreiben, type SatzMitLage } from '../services/annotations';
import { PAGE_H, PAGE_W } from '@ui/lied/blattMasse';
import { hatInhalt, lassoPfad, pixelRahmen, type Punkt } from './lasso';
import { kerneAufSeite, stricheAufRolle, type Streifen } from '@ui/lied/rollenAbbildung';
import { bloecke, nebenBloecken, stricheAusDerLuft } from '@ui/lied/strichLuft';

/** Ein gespeichertes Strich-Bild laden – `null`, wenn es keins gibt oder es kaputt ist. */
export function bildLaden(daten: string | null): Promise<HTMLImageElement | null> {
  if (!daten) return Promise.resolve(null);
  return new Promise((fertig) => {
    const img = new Image();
    img.onload = () => fertig(img);
    img.onerror = () => fertig(null);
    img.src = daten;
  });
}

/** Liest die Striche einer A4-Seite (OSN N7c: im jetzigen Satz, `useStricheImSatz`). */
export type Leser = (key: string) => string | null;

function lesen(key: string): string | null {
  try {
    return localStorage.getItem(key);
  } catch {
    return null;
  }
}

/**
 * Die eigenen Striche aller A4-Seiten – nur die Kerne – auf die Entwurfs-Leinwand der Rolle zeichnen.
 * `eigene[i]` ist der Schlüssel der A4-Seite i.
 */
export async function entwurfStriche(
  leinwand: HTMLCanvasElement,
  eigene: (string | null)[],
  liste: Streifen[],
  /** Die Striche einer Seite im jetzigen Satz (OSN N7c); ohne das Gespeicherte. */
  lies: Leser = lesen,
): Promise<void> {
  const bilder = await Promise.all(eigene.map((k) => bildLaden(k ? lies(k) : null)));
  const ctx = leinwand.getContext('2d');
  if (!ctx) return;
  ctx.clearRect(0, 0, leinwand.width, leinwand.height);
  bilder.forEach((bild, seite) => {
    if (bild) stricheAufRolle(ctx, bild, liste, seite, leinwand.width, 'kern');
  });
}

/** Größe einer A4-Leinwand in Bildpunkten zu einer Breite. */
function a4Leinwand(breite: number): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = Math.round(breite);
  c.height = Math.round((breite * PAGE_H) / PAGE_W);
  return c;
}

type RollenBild = CanvasImageSource & { width: number; height: number };

/** iOS gibt den Speicher von Leinwänden spät frei und deckelt ihn – darum gleich leeren. */
function freigeben(c: HTMLCanvasElement) {
  c.width = 0;
  c.height = 0;
}

function leinwandAus(bild: RollenBild, x: number, y: number, w: number, h: number) {
  const c = document.createElement('canvas');
  try {
    c.width = w;
    c.height = h;
    c.getContext('2d')?.drawImage(bild, x, y, w, h, 0, 0, w, h);
    return c;
  } catch (e) {
    freigeben(c);
    throw e;
  }
}

/**
 * Die Rolle, wie sie gespeichert wird, wenn etwas in der Luft steht: an seinen Teil gerückt, auf einer eigenen Leinwand
 * (danach `freigeben`). `null` = dort steht nichts, der Normalfall – dafür wird nur die Luft angesehen, nicht das große Bild.
 * Wirft, wenn der Speicher nicht reicht – darum nur über `ausDerLuftOderNicht`.
 */
function ausDerLuft(rolle: RollenBild, liste: Streifen[]): HTMLCanvasElement | null {
  const { width, height } = rolle;
  const mm = width / PAGE_W;
  const b = bloecke(liste, height, mm);
  const steht = nebenBloecken(b, width, height).some((r) => {
    const probe = leinwandAus(rolle, r.x, r.y, r.w, r.h);
    try {
      return hatInhalt(probe);
    } finally {
      freigeben(probe);
    }
  });
  if (!steht) return null;
  const c = leinwandAus(rolle, 0, 0, width, height);
  try {
    const ctx = c.getContext('2d');
    if (!ctx) throw new Error('keine Zeichenfläche');
    const umzuege = stricheAusDerLuft(ctx.getImageData(0, 0, width, height), b, mm);
    // Erst alles wegnehmen, dann aus dem Original an die neue Stelle – ein Umzug darf keinen anderen überschreiben.
    for (const u of umzuege) for (const r of u.rechtecke) ctx.clearRect(r.x, r.y, r.w, r.h);
    for (const u of umzuege)
      for (const r of u.rechtecke)
        ctx.drawImage(rolle, r.x, r.y, r.w, r.h, r.x + u.dx, r.y + u.dy, r.w, r.h);
    return c;
  } catch (e) {
    freigeben(c);
    throw e;
  }
}

/**
 * Das Rücken ist eine Zugabe: Scheitert es (am iPad etwa am Speicher), werden die Striche ungerückt gespeichert –
 * sonst ginge die ganze Änderung verloren, nicht nur der Strich in der Luft.
 */
function ausDerLuftOderNicht(rolle: RollenBild, liste: Streifen[]): HTMLCanvasElement | null {
  try {
    return ausDerLuft(rolle, liste);
  } catch (e) {
    console.warn(
      '[rolle] Striche zwischen den Teilen nicht gerückt:',
      e instanceof Error ? e.name : 'Fehler',
    );
    return null;
  }
}

/**
 * Die Entwurfs-Leinwand (als Bild) zurück in die A4-Seiten schreiben. `rolle === null` heißt: alles
 * gelöscht – dann werden die Kerne geleert. Jede Seite, die einen Schlüssel hat, wird geschrieben.
 */
export async function stricheZurueck(
  rolle: string | null,
  rollenBreite: number,
  rollenHoehe: number,
  eigene: (string | null)[],
  liste: Streifen[],
  /** Der A4-Satz, aus dem die Rolle umgerechnet ist (OSN N7) – die A4-Seiten stehen danach in ihm. */
  inSatz: SatzMitLage | null,
  /**
   * Die Striche einer Seite im jetzigen Satz (OSN N7c). Die Lücken der A4-Seiten bleiben stehen – stünden sie noch im
   * alten Satz, mischte das Bild zwei Sätze unter der neuen Lage.
   */
  lies: Leser = lesen,
): Promise<void> {
  let quelle: RollenBild;
  const bild = await bildLaden(rolle);
  const gerueckt = bild && ausDerLuftOderNicht(bild, liste);
  try {
    if (bild) quelle = gerueckt ?? bild;
    else {
      // Leere Rolle in derselben Größe – die Kerne werden dann einfach geleert.
      const leer = document.createElement('canvas');
      leer.width = rollenBreite;
      leer.height = rollenHoehe;
      quelle = leer;
    }
    const alt = await Promise.all(eigene.map((k) => bildLaden(k ? lies(k) : null)));
    eigene.forEach((key, seite) => {
      if (!key) return;
      const vorher = alt[seite];
      const c = a4Leinwand(vorher?.width ?? rollenBreite);
      const ctx = c.getContext('2d');
      if (!ctx) return;
      if (vorher) ctx.drawImage(vorher, 0, 0, c.width, c.height);
      kerneAufSeite(ctx, quelle, liste, seite, c.width);
      stricheSchreiben(key, c.toDataURL('image/png', 0.7), inSatz);
    });
  } finally {
    if (gerueckt) freigeben(gerueckt);
  }
}

/**
 * **Lasso auf der Rolle: die Striche aus den Lücken holen** (#615). Was in der Form liegt und auf der Rolle
 * über einem Kern steht, wird auf die Entwurfs-Leinwand gezeichnet und auf seiner A4-Seite gelöscht – danach
 * gehört es zum Entwurf und wandert beim Speichern in den Kern. Was über keinem Kern stünde (unter dem
 * letzten Teil), bleibt in seiner Lücke: Im Entwurf ginge es beim Speichern verloren.
 *
 * Gibt zurück, ob etwas geholt wurde.
 */
export async function lueckenStricheHolen(
  leinwand: HTMLCanvasElement,
  form: Punkt[],
  eigene: (string | null)[],
  liste: Streifen[],
  /** Der A4-Satz der Rolle (OSN N7), wie bei `stricheZurueck`. */
  inSatz: SatzMitLage | null,
  /** Die Striche einer Seite im jetzigen Satz (OSN N7c), wie bei `stricheZurueck`. */
  lies: Leser = lesen,
): Promise<boolean> {
  const W = leinwand.width;
  const H = leinwand.height;
  const ziel = leinwand.getContext('2d');
  if (!ziel || !W || !H) return false;
  const z = W / PAGE_W; // Bildpunkte je mm auf der Rolle
  const { x: bx, y: by, w: bw, h: bh } = pixelRahmen(form, W, H);

  // Die Maske: Lasso-Form, beschnitten auf die Kerne.
  const maske = document.createElement('canvas');
  maske.width = bw;
  maske.height = bh;
  const m = maske.getContext('2d');
  if (!m) return false;
  m.fill(lassoPfad(form, W, H, bx, by));
  const kerne = new Path2D();
  for (const s of liste)
    if (s.art === 'kern' && s.quelle.h > 0)
      kerne.rect(s.ziel.x * z - bx, s.ziel.y * z - by, s.quelle.w * z, s.quelle.h * z);
  m.globalCompositeOperation = 'destination-in';
  m.fill(kerne);

  const bilder = await Promise.all(eigene.map((k) => bildLaden(k ? lies(k) : null)));
  let geholt = false;
  eigene.forEach((key, seite) => {
    const bild = bilder[seite];
    if (!key || !bild) return;
    const a4 = a4Leinwand(bild.width);
    const a = a4.getContext('2d');
    if (!a) return;
    a.drawImage(bild, 0, 0, a4.width, a4.height);
    const q = a4.width / PAGE_W; // Bildpunkte je mm auf der A4-Seite
    let geaendert = false;
    for (const s of liste) {
      if (s.seite !== seite || s.art !== 'luecke' || s.quelle.h <= 0) continue;
      // Wo die Lücke auf der Rolle steht – geschnitten mit dem Rahmen der Form.
      const zx = s.ziel.x * z;
      const zy = s.ziel.y * z;
      const ix = Math.max(zx, bx);
      const iy = Math.max(zy, by);
      const iw = Math.min(zx + s.quelle.w * z, bx + bw) - ix;
      const ih = Math.min(zy + s.quelle.h * z, by + bh) - iy;
      if (iw <= 0 || ih <= 0) continue;
      // Derselbe Ausschnitt auf der A4-Seite.
      const ax = (s.quelle.x + (ix - zx) / z) * q;
      const ay = (s.quelle.y + (iy - zy) / z) * q;
      const aw = (iw / z) * q;
      const ah = (ih / z) * q;
      const stueck = document.createElement('canvas');
      stueck.width = Math.ceil(iw);
      stueck.height = Math.ceil(ih);
      const st = stueck.getContext('2d');
      if (!st) continue;
      st.drawImage(a4, ax, ay, aw, ah, 0, 0, iw, ih);
      st.globalCompositeOperation = 'destination-in';
      st.drawImage(maske, ix - bx, iy - by, iw, ih, 0, 0, iw, ih);
      if (!hatInhalt(stueck)) continue;
      ziel.drawImage(stueck, 0, 0, iw, ih, ix, iy, iw, ih);
      a.save();
      a.globalCompositeOperation = 'destination-out';
      a.drawImage(maske, ix - bx, iy - by, iw, ih, ax, ay, aw, ah);
      a.restore();
      geaendert = true;
    }
    if (!geaendert) return;
    geholt = true;
    stricheSchreiben(key, a4.toDataURL('image/png', 0.7), inSatz);
  });
  return geholt;
}
