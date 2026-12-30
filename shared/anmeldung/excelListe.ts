/**
 * **Listen und Tabelle als Excel-Datei** (H2, 30.12.2026) – welche Spalte als Zahl, Betrag oder Tag ankommt. Was in den
 * Zellen steht, rechnen weiter `druckliste.ts` und `tabelle.ts`. Ein Tag kommt aus seinem Rohwert (`tagRoh`), nicht aus dem
 * deutschen Text. Zahlen und Beträge werden nur umgewandelt, wenn die Art der Spalte es sagt – nie, weil ein Text zufällig
 * wie eine Zahl aussieht: Telefon, Postleitzahl und Anmelde-Nr. bleiben Text. Die Datei schreibt `shared/dateien/excel.ts`.
 */
import type { ExcelBlatt, ExcelZelle } from '../dateien/excel';
import type { OeffentlicheEinstellungen } from './formular';
import {
  frageSchluessel,
  frageWert,
  listenFragen,
  NICHT_GEDRUCKT,
  tagRoh,
  type DruckTabelle,
} from './druckliste';
import { listenSummeVon, type ListenAnmeldung, type ListenPerson } from './liste';
import { centAusEuroText, kannEtwasKosten } from './preis';
import {
  personZellText,
  summenFrage,
  zahlAus,
  zellText,
  zellTitel,
  type TabellenSpalte,
} from './tabelle';
import { bezahltText, erstBeimNachruecken, personenText, warteText } from './zellTexte';
import { istWaehrung, summenSpalte } from './zeilenListe';

type Art = 'text' | 'zahl' | 'euro';

/** Wie eine Spalte ankommt – nach ihrem Schlüssel im Katalog; was keiner kennt, ist Text. */
function spaltenArt(e: OeffentlicheEinstellungen, schluessel: string): Art {
  if (schluessel === 'alter' || schluessel === 'warteplatz') return 'zahl';
  if (schluessel === 'betrag') return 'euro';
  const typ = listenFragen(e).find((f) => frageSchluessel(f) === schluessel)?.typ;
  return typ === 'number' ? 'zahl' : 'text';
}

/** Der Text einer Zelle in ihrer Art – lässt er sich nicht sicher lesen, bleibt er Text. */
function excelWert(art: Art, text: string): ExcelZelle {
  if (art === 'zahl') {
    const zahl = zahlAus(text);
    return zahl === null ? text : { zahl };
  }
  if (art === 'euro') {
    const cent = centAusEuroText(text);
    return cent === null ? text : { euro: cent / 100 };
  }
  return text;
}

/**
 * **Eine Druckliste** – dieselben Spalten und Zeilen wie im PDF. Zwischenüberschriften („Warteliste“, die Zimmerart)
 * stünden beim Sortieren und Filtern im Weg; sie werden zu einer eigenen Spalte. Summe, Zählung und Stand stehen unter
 * der Tabelle.
 */
export function druckExcel(
  e: OeffentlicheEinstellungen,
  t: DruckTabelle,
  { liste, titel, stand }: { liste: string; titel: string; stand: string },
): ExcelBlatt {
  const arten = t.kopf.map((_, i) => spaltenArt(e, t.schluessel?.[i] ?? ''));
  const abschnitte = t.zeilen.flatMap((z) => ('abschnitt' in z ? [z.abschnitt] : []));
  // Nur Zwischenüberschriften: ein Satz wie „Niemand auf dieser Liste.“ – der gehört unter die leere Tabelle.
  const leer = abschnitte.length === t.zeilen.length;
  const mitAbschnitt = abschnitte.length > 0 && !leer;
  const zeilen: ExcelZelle[][] = [];
  let abschnitt = '';
  for (const z of t.zeilen) {
    if ('abschnitt' in z) abschnitt = z.abschnitt;
    else
      zeilen.push([
        ...z.zellen.map((text, i) => {
          const tag = z.tage?.[i];
          return tag ? { tag } : excelWert(arten[i], text);
        }),
        ...(mitAbschnitt ? [abschnitt] : []),
      ]);
  }
  return {
    name: liste,
    kopf: mitAbschnitt ? [...t.kopf, 'Abschnitt'] : t.kopf,
    zeilen,
    notizen: [
      ...(leer ? abschnitte : []),
      ...(t.oben ? [t.oben] : []),
      t.summe.replace(NICHT_GEDRUCKT, '(nicht in dieser Liste)'),
      ...(t.zaehlung ?? []).map((z) => `${z.titel}: ${z.zahlen.join(' · ')}`),
      titel,
      stand,
    ],
  };
}

/** Eine Zeile der Tabelle: die Anmeldung, je Person dazu die Person. */
export interface ExcelZeile {
  x: ListenAnmeldung;
  p: ListenPerson | null;
}

/**
 * **Die Tabelle, wie sie zu sehen ist** – Spalten, Reihenfolge, Filter und Sortierung kommen fertig vom Aufrufer. Eine
 * Liste mit Zeilen steht ganz da (am Bildschirm ist sie gekürzt), ihre Summe als Zahl mit der Einheit in der Überschrift.
 */
export function tabelleExcel(
  e: OeffentlicheEinstellungen,
  spalten: TabellenSpalte[],
  zeilen: ExcelZeile[],
  { name, notizen }: { name: string; notizen: string[] },
): ExcelBlatt {
  const kostet = kannEtwasKosten(e.preis);
  const einheit = (k: string) => {
    const l = summenFrage(e, k)?.liste;
    return (l && summenSpalte(l)?.einheit?.trim()) || '';
  };
  const zelle = (k: string, { x, p }: ExcelZeile): ExcelZelle => {
    const sf = summenFrage(e, k);
    if (sf) {
      const n = frageWert(e, sf, x, p, listenSummeVon);
      return n === null ? '' : istWaehrung(einheit(k)) ? { euro: n } : { zahl: n };
    }
    if (k === 'personen') return personenText(x);
    if (k === 'bezahlt') return bezahltText(x, kostet);
    if (k === 'status' && p) return p.status === 'wartet' ? warteText(p) : 'Platz';
    if (k === 'betrag' && erstBeimNachruecken(x)) return '';
    const tag = tagRoh(e, k, x, p);
    if (tag) return { tag };
    const text = p ? personZellText(e, k, { x, p }) : zellText(e, k, x);
    return zellTitel(e, k, x, p) ?? excelWert(spaltenArt(e, k), text);
  };
  return {
    name,
    kopf: spalten.map((s) => {
      const u = einheit(s.schluessel);
      return u && !istWaehrung(u) ? `${s.titel} (${u})` : s.titel;
    }),
    zeilen: zeilen.map((z) => spalten.map((s) => zelle(s.schluessel, z))),
    notizen,
  };
}
