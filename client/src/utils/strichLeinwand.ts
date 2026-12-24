/**
 * **Strich-Bilder ohne Blinken auf eine sichtbare Leinwand bringen** (24.12.2026).
 *
 * Der Abgleich (alle 30 s, Rückkehr ins Fenster) malt die Seite neu. Früher wurde dabei sofort geleert und erst nach
 * dem Dekodieren gemalt – die Striche waren kurz weg. Jetzt gilt je Leinwand:
 * - andere Seite (Schlüssel, Größe oder neues Element): **sofort** leeren – nie Striche der vorigen Seite zeigen;
 * - dieselbe Seite, dasselbe Bild: nichts tun;
 * - dieselbe Seite, anderes Bild: das alte bleibt stehen, Leeren und Malen erst beim fertigen Bild, in einem Zug.
 *
 * Gemerkt wird, welchem gespeicherten Stand die Leinwand entspricht. Wer selbst auf ihr malt, meldet das
 * (`leinwandBeruehrt`, `leinwandGespeichert`, `leinwandVerworfen`) – sonst hielte der Merker sie fälschlich für aktuell.
 */

interface Stand {
  key: string | null;
  /** Das Bild, das zu sehen ist (`null` = leer) – `undefined`: unbekannt, beim nächsten Mal neu malen. */
  bild: string | null | undefined;
  /** Geleert, das Bild der Seite noch nicht gemalt – neue Striche dürfen es nicht verdrängen. */
  wartet: boolean;
  /** Gerade wird gemalt (Strich läuft, noch nicht gespeichert). */
  offen: boolean;
  /** Zählt die eigenen Änderungen an der Leinwand. */
  aenderung: number;
  /** Der neueste Auftrag – ältere, noch dekodierende Bilder sind überholt. */
  auftrag: number;
}

const staende = new WeakMap<HTMLCanvasElement, Stand>();

/** Auf der Leinwand beginnt ein Strich. */
export function leinwandBeruehrt(c: HTMLCanvasElement): void {
  const s = staende.get(c);
  if (!s) return;
  s.offen = true;
  s.aenderung++;
}

/** Die Leinwand wurde so gespeichert, wie sie ist – `bild` ist jetzt ihr Stand. */
export function leinwandGespeichert(c: HTMLCanvasElement, bild: string): void {
  const s = staende.get(c);
  if (!s) return;
  s.offen = false;
  s.aenderung++;
  s.bild = s.wartet ? undefined : bild;
}

/** Ein begonnener Strich wurde abgebrochen – beim nächsten Mal wieder das Gespeicherte malen. */
export function leinwandVerworfen(c: HTMLCanvasElement): void {
  const s = staende.get(c);
  if (!s) return;
  s.offen = false;
  s.bild = undefined;
}

/** Die Leinwand in `breite` × `hoehe` auf den Stand `bild` der Seite `key` bringen. */
export function stricheMalen(
  c: HTMLCanvasElement,
  key: string | null,
  bild: string | null,
  breite: number,
  hoehe: number,
): void {
  const ctx = c.getContext('2d')!;
  let s = staende.get(c);
  const gleicheSeite = !!s && s.key === key && c.width === breite && c.height === hoehe;
  if (!s || !gleicheSeite) {
    s = {
      key,
      bild: undefined,
      wartet: true,
      offen: false,
      aenderung: 0,
      auftrag: s?.auftrag ?? 0,
    };
    staende.set(c, s);
    // Maße nur setzen, wenn sie sich ändern (das leert auch); sonst nur leeren.
    if (c.width !== breite) c.width = breite;
    if (c.height !== hoehe) c.height = hoehe;
    ctx.clearRect(0, 0, breite, hoehe);
  } else if (s.offen) {
    // Mitten im Strich: nicht darübermalen. Ein noch ladendes Bild der Seite kommt trotzdem (darunter).
    return;
  }
  const stand = s;
  const auftrag = ++stand.auftrag;
  if (gleicheSeite && stand.bild === bild) return;
  if (bild === null) {
    ctx.clearRect(0, 0, breite, hoehe);
    stand.bild = null;
    stand.wartet = false;
    return;
  }
  const vorher = stand.aenderung;
  const img = new Image();
  img.onload = () => {
    if (stand.auftrag !== auftrag || staende.get(c) !== stand) return;
    const beruehrt = stand.aenderung !== vorher;
    // Seit dem Auftrag selbst gemalt: Stehen die alten Striche noch da, ist die Leinwand neuer als das Bild.
    if (beruehrt && !stand.wartet) return;
    // Der Radierer lässt „destination-out“ stehen – damit würde das Bild löschen statt malen.
    ctx.globalAlpha = 1;
    ctx.globalCompositeOperation = beruehrt ? 'destination-over' : 'source-over';
    // Frisch geleert und schon bemalt: das Bild UNTER die neuen Striche, sonst gingen die alten beim Speichern verloren.
    if (!beruehrt) ctx.clearRect(0, 0, breite, hoehe);
    ctx.drawImage(img, 0, 0);
    ctx.globalCompositeOperation = 'source-over';
    stand.bild = beruehrt ? undefined : bild;
    stand.wartet = false;
  };
  img.src = bild;
}
