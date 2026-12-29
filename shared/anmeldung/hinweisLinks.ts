/**
 * **Links in Hinweistexten** (Etappe F, Scheibe F5b; Klick-Runde 6: Knopf „Link“, nur `https`; Entwurf
 * `f5b-links-v1`, Variante A am 17.11.2026). Im Text steht ein Link als `[Linktext](https://…)` – so sieht die Leitung
 * im Baukasten genau, was gespeichert ist. Die EINE Stelle, die dieses Format kennt: Zerlegen für die Anzeige,
 * Einsetzen, Ändern, Entfernen und die Prüfung der Adresse.
 *
 * Eine nackte Adresse `https://…` im Text wird in der Anzeige (`hinweisTeile`) ebenfalls zum Link (E82); „ändern“ und
 * „entfernen“ im Baukasten kennen weiter nur `[..](..)` (`hinweisLinks`).
 *
 * Sicherheit: Als Link gilt nur, was mit `https://` beginnt und sich als Adresse lesen lässt. Alles andere bleibt
 * Text – `javascript:` oder `http:` werden nie zu einem Link. Angezeigt wird über React, also ohne eigenes HTML.
 */
import { sichererLink } from '../ct/sichereAdresse';

/**
 * Ein Link im Text: `[Linktext](Adresse)` – Linktext ohne `]` und Zeilenumbruch, Adresse ohne Leerzeichen. Ob die
 * Adresse taugt (nur `https`), entscheidet allein `adresseGueltig`.
 */
const LINK = /\[([^\]\n]{1,120})\]\(([^\s)]+)\)/g;

/** Ein Stück des Hinweistexts: Text oder Link. */
export type HinweisTeil =
  | { art: 'text'; text: string }
  | { art: 'link'; text: string; adresse: string };

/** Ein Link mit seiner Stelle im Text (für „ändern“ und „entfernen“). */
export interface HinweisLink {
  von: number;
  bis: number;
  text: string;
  adresse: string;
}

/** **Taugt die Adresse für einen Link?** Nur `https`, mit Rechnername (mindestens ein Punkt), ohne Leerzeichen. */
export function adresseGueltig(adresse: string): boolean {
  const a = adresse.trim();
  // Ohne Leerzeichen und Klammer – sonst ginge das Format `[Text](…)` kaputt. Das Protokoll prüft `sichererLink` unten.
  if (!/^\S+$/.test(a) || a.includes(')')) return false;
  const link = sichererLink(a, { nurHttps: true });
  return link !== null && new URL(link).hostname.includes('.');
}

/** Die Links im Text, in ihrer Reihenfolge. Was nicht gültig ist (`adresseGueltig`), bleibt Text. */
export function hinweisLinks(text: string): HinweisLink[] {
  return [...text.matchAll(LINK)]
    .filter((m) => adresseGueltig(m[2]))
    .map((m) => ({ von: m.index, bis: m.index + m[0].length, text: m[1], adresse: m[2] }));
}

/** Eine nackte Adresse im Text: `https://…` bis zum nächsten Leerraum (Satzzeichen am Ende schneidet `nackteAdressen`). */
const NACKT = /https:\/\/\S+/g;

/**
 * **Nackte Adressen im Text** (E82): `https://…` ohne `[Text](…)` drumherum. Satzzeichen am Ende (`.,;:!?`) gehören nicht
 * zur Adresse, eine schließende `)` nur, wenn die Adresse selbst eine `(` enthält (sonst ist sie die Klammer des Satzes).
 * Was in `belegt` liegt (die `[..](..)`-Links), zählt nicht noch einmal. Taugt die Adresse nicht (`adresseGueltig`),
 * bleibt sie Text.
 */
function nackteAdressen(text: string, belegt: readonly HinweisLink[]): HinweisLink[] {
  const treffer: HinweisLink[] = [];
  for (const m of text.matchAll(NACKT)) {
    let adresse = m[0];
    for (;;) {
      const letzte = adresse.at(-1) ?? '';
      const offeneKlammer = letzte === ')' && !adresse.slice(0, -1).includes('(');
      if (!'.,;:!?'.includes(letzte) && !offeneKlammer) break;
      adresse = adresse.slice(0, -1);
    }
    const von = m.index;
    const bis = von + adresse.length;
    if (belegt.some((l) => von < l.bis && bis > l.von)) continue;
    // Eine Adresse mit `)` lehnt `adresseGueltig` ab (sie ginge im Format `[..](..)` kaputt) – sie bleibt Text.
    if (!adresseGueltig(adresse)) continue;
    treffer.push({ von, bis, text: adresse, adresse });
  }
  return treffer;
}

/** **Der Text in Stücken** – für die Anzeige im Formular. Auch eine nackte `https://…`-Adresse ist ein Link (E82). */
export function hinweisTeile(text: string): HinweisTeil[] {
  const geklammert = hinweisLinks(text);
  const alle = [...geklammert, ...nackteAdressen(text, geklammert)].sort((a, b) => a.von - b.von);
  const teile: HinweisTeil[] = [];
  let pos = 0;
  for (const l of alle) {
    if (l.von > pos) teile.push({ art: 'text', text: text.slice(pos, l.von) });
    teile.push({ art: 'link', text: l.text, adresse: l.adresse });
    pos = l.bis;
  }
  if (pos < text.length) teile.push({ art: 'text', text: text.slice(pos) });
  return teile;
}

/** Was im Fenster stehen darf: Linktext ohne `]`/Umbruch, sonst ginge das Format kaputt. */
const linkText = (t: string) => t.replace(/[\]\n[]/g, ' ').trim();

/**
 * **Einen Link setzen** – über die Stelle `von`–`bis` (die Markierung oder ein vorhandener Link). Gibt den neuen Text
 * zurück; `null`, wenn die Adresse nicht taugt oder der Linktext leer ist.
 */
export function linkSetzen(
  text: string,
  von: number,
  bis: number,
  anzeige: string,
  adresse: string,
): string | null {
  const t = linkText(anzeige);
  if (!t || !adresseGueltig(adresse)) return null;
  return `${text.slice(0, von)}[${t}](${adresse.trim()})${text.slice(bis)}`;
}

/** **Einen Link entfernen** – der Linktext bleibt als Text stehen. */
export function linkEntfernen(text: string, l: HinweisLink): string {
  return `${text.slice(0, l.von)}${l.text}${text.slice(l.bis)}`;
}
