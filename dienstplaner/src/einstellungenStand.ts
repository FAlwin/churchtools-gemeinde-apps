import type { EtikettTon } from '@ui/bedienung/Etikett';
import type { Betriebsart } from '@shared/ct/liveAgenda';
import { erinnerungenAn, type VerfuegbarkeitArt } from '@shared/dienstplan/abfragen';
import type { PlanEntwurf } from '@shared/dienstplan/abfragePlan';
import type { EinstellungenStand } from '@shared/dienstplan/liveEinstellungen';
import { regelnAusEntwurf, type ZauberEntwurf } from '@shared/dienstplan/zauberRegelnFormular';
import type { PpEinstellungStand } from '@shared/propresenter/einstellung';
import { VERFUEGBARKEIT_WAHL } from './abfragenTexte';
import { BETRIEBSART_WAHL } from './einstellungenTexte';
import { EINSTELLUNGEN_BEREICHE, type EinstellungenBereich } from './reiter';
import { ANZEIGE_FELDER, RUECKBLICK_SPALTEN, type MeineAnzeige } from './meineAnzeige';
import { folgeSatz, regelSatz, vorrangSatz } from './zielTexte';

/**
 * **Die Stand-Texte der Übersicht „Einstellungen“** (EO-1): je Bereich eine Zeile darunter, die sagt, was gerade gewählt ist
 * („Nur abwesend“, „An · 3 Zeitpunkte“). Reine Funktionen, ohne Oberfläche. Gezeigt wird der **gerade gewählte** Stand – auch der
 * noch ungespeicherte –, und **nie ein Standardwert, der so aussieht, als wäre er gelesen**: Alle Quellen setzen bei einem
 * Lesefehler einen Standard ein (die Betriebsart `STANDARD_BETRIEBSART`, die Art `null`, der Schalter „an“) – darum kommt hier
 * zuerst „lädt“, dann „Lesefehler“, erst dann der Wert. Die Sätze selbst kommen aus den Erzeugern der Seiten
 * (`regelSatz`, `folgeSatz`, `vorrangSatz`, `BETRIEBSART_WAHL`, `VERFUEGBARKEIT_WAHL`) – hier wird nichts nachgebaut.
 */
export interface Stand {
  text: string;
  /** Ein Etikett neben (am Handy unter) dem Text. */
  etikett?: { ton: EtikettTon; text: string };
}

export const STAND_LAEDT: Stand = { text: 'Wird geladen …' };
export const STAND_NICHT_GELESEN: Stand = { text: 'Konnte nicht gelesen werden' };

/** Was die Hooks der Dienstgruppen-Bereiche (`useErinnerungsplan`, `useZauberRegeln`) über das Lesen sagen. */
export interface Lesezustand {
  laedt: boolean;
  lesefehler: string | null;
  unlesbarText: string | null;
}

/** Die gemeinsame Vorrangregel: lädt → Lesefehler/unlesbar → sonst `null` (= der Wert darf gezeigt werden). */
function lesestand(z: Lesezustand): Stand | null {
  if (z.laedt) return STAND_LAEDT;
  if (z.lesefehler !== null || z.unlesbarText !== null) return STAND_NICHT_GELESEN;
  return null;
}

/**
 * „Meine Anzeige“: „Alles wird gezeigt“ / „Nichts wird gezeigt“ / „4 von 6 werden gezeigt“. Die zwei Spalten des Rückblicks
 * zählen nur mit, solange der Rückblick an ist – sonst sind sie ausgegraut und zeigen nichts.
 */
export function anzeigeStand(a: MeineAnzeige): Stand {
  const zaehlt = (f: keyof MeineAnzeige) =>
    a[f] && (!RUECKBLICK_SPALTEN.includes(f) || a.rueckblick);
  const an = ANZEIGE_FELDER.filter(zaehlt).length;
  if (an === ANZEIGE_FELDER.length) return { text: 'Alles wird gezeigt' };
  if (an === 0) return { text: 'Nichts wird gezeigt' };
  return { text: `${an} von ${ANZEIGE_FELDER.length} werden gezeigt` };
}

/** „Verfügbarkeit fragen“: das Wort der gewählten Art (auch ungespeichert). */
export function verfuegbarkeitStand(z: Lesezustand & { art: VerfuegbarkeitArt | null }): Stand {
  const l = lesestand(z);
  if (l) return l;
  const w = VERFUEGBARKEIT_WAHL.find((x) => x.wert === z.art);
  return w ? { text: w.label } : STAND_NICHT_GELESEN;
}

/**
 * „Erinnerungen per Mail“: „Aus“ / „An · 1 Zeitpunkt“ / „An · 4 Zeitpunkte“ nach dem Entwurf (auch ungespeichert). Dazu ein
 * rotes „nicht eingerichtet“ – nur, wenn die Erinnerungen an sind, sich lesen ließen und in ChurchTools noch nichts steht,
 * das sie verschickt.
 */
export function erinnerungenStand(
  z: Lesezustand & { entwurf: PlanEntwurf | null; eingerichtet: boolean },
): Stand {
  const l = lesestand(z);
  if (l) return l;
  if (z.entwurf === null) return STAND_NICHT_GELESEN;
  if (!erinnerungenAn(z.entwurf.punkte)) return { text: 'Aus' };
  const n = z.entwurf.punkte.length;
  return {
    text: `An · ${n} ${n === 1 ? 'Zeitpunkt' : 'Zeitpunkte'}`,
    etikett: z.eingerichtet ? undefined : { ton: 'rot', text: 'nicht eingerichtet' },
  };
}

/**
 * „Zauberstab“: die Sätze der eingeschalteten Regeln mit „ · “, ohne Regel „Ohne eigene Regeln“, bei ungültigen Feldern „Bitte
 * Eingaben prüfen“. „Sperre bleibt“ (Z2) hat keinen Schalter und keinen Satz – sie nennt die Übersicht nicht.
 */
export function zauberStand(z: Lesezustand & { entwurf: ZauberEntwurf | null }): Stand {
  const l = lesestand(z);
  if (l) return l;
  if (z.entwurf === null) return STAND_NICHT_GELESEN;
  const { regeln, fehler } = regelnAusEntwurf(z.entwurf);
  if (Object.keys(fehler).length > 0) return { text: 'Bitte Eingaben prüfen' };
  const saetze = [
    regeln.ziel.an ? regelSatz(regeln.ziel) : null,
    regeln.folge.an ? folgeSatz(regeln.folge.max) : null,
    regeln.vorrang.an ? vorrangSatz(regeln.vorrang.woerter) : null,
  ].filter((s): s is string => s !== null);
  return { text: saetze.length > 0 ? saetze.join(' · ') : 'Ohne eigene Regeln' };
}

/**
 * „Live-Ansicht“: das Wort der gewählten Betriebsart. `null` = noch nicht gelesen; ein Lesefehler setzt in der Seite die
 * Standard-Betriebsart ein – darum zählt `fehler` vor dem Wert. Ein unlesbarer Wert gilt als nicht gelesen, solange nichts
 * anderes gewählt ist.
 */
export function liveStand(s: EinstellungenStand | null, wahl: Betriebsart): Stand {
  if (s === null) return STAND_LAEDT;
  if (s.fehler !== null) return STAND_NICHT_GELESEN;
  if (s.unlesbar && wahl === s.betriebsart) return STAND_NICHT_GELESEN;
  const w = BETRIEBSART_WAHL.find((x) => x.wert === wahl);
  return w ? { text: w.label } : STAND_NICHT_GELESEN;
}

/**
 * „ProPresenter“: „Schaltet die Live-Ansicht mit“ / „… nicht mit“ (der Schalter, auch ungespeichert) und das Etikett des
 * Abschnitts (`abschnittEtikett`, nur wenn sich Rechner melden). Konnte die Ablage nie gelesen werden (`ablageFehler`: es gibt
 * keinen Stand, nur den Fehler) oder der Schalter nicht, steht das da – nicht der Standard „an“.
 */
export function ppStand(g: {
  ablageFehler: boolean;
  /** Nicht eingerichtet (A17-6d, nur wer einrichten darf sieht die Zeile dann): ob die Ablage schon da ist. */
  fehlt?: { ablage: boolean };
  schalter: PpEinstellungStand | null;
  mitschalten: boolean;
  etikett?: Stand['etikett'];
}): Stand {
  const { etikett } = g;
  if (g.ablageFehler) return { ...STAND_NICHT_GELESEN };
  if (g.fehlt)
    return {
      text: g.fehlt.ablage ? 'Noch meldet sich keine Brücke' : 'Brücke einrichten',
      etikett,
    };
  if (g.schalter === null) return { ...STAND_LAEDT, etikett };
  if (g.schalter.fehler !== null) return { ...STAND_NICHT_GELESEN, etikett };
  return {
    text: g.mitschalten ? 'Schaltet die Live-Ansicht mit' : 'Schaltet die Live-Ansicht nicht mit',
    etikett,
  };
}

/** Geprüft wird erst auf der Unterseite – die Übersicht behauptet nichts. */
export const EINRICHTUNG_STAND: Stand = { text: 'Ablagen und Rechte prüfen' };

export const BILDSCHIRME_STAND: Stand = { text: 'Adresse für Bühne, Infoscreen oder ProPresenter' };

/**
 * **Welche Bereiche jemand in der Übersicht sieht** – wie vor EO-1 die Abschnitte: „Meine Anzeige“ und „Live-Ansicht“ alle;
 * die drei Dienstgruppen-Bereiche nur Planer mit mindestens einer planbaren Dienstgruppe (Zauberstab zusätzlich nur mit
 * Anschluss); „ProPresenter“ nur, wenn sich Rechner melden oder das Lesen scheitert – wer einrichten darf, auch ohne Brücke (`ppZeigen` in `ppLage.ts`); „Bildschirme“ nur Planer;
 * „Einrichtung“ nur, wer in ChurchTools Berechtigungen verwalten oder Ablagen anlegen darf (ER-3).
 * In der Reihenfolge von `EINSTELLUNGEN_BEREICHE`.
 */
export function sichtbareBereiche(g: {
  darfAendern: boolean;
  dienstgruppen: boolean;
  zauber: boolean;
  propresenter: boolean;
  einrichtung: boolean;
}): EinstellungenBereich[] {
  const sichtbar: Record<EinstellungenBereich, boolean> = {
    anzeige: true,
    verfuegbarkeit: g.dienstgruppen,
    erinnerungen: g.dienstgruppen,
    zauberstab: g.dienstgruppen && g.zauber,
    live: true,
    propresenter: g.propresenter,
    bildschirme: g.darfAendern,
    einrichtung: g.einrichtung,
  };
  return EINSTELLUNGEN_BEREICHE.filter((b) => sichtbar[b]);
}
