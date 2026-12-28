import type { IconName } from '@ui/icons/icons';
import type { Betriebsart } from '@shared/ct/liveAgenda';
import type { SpeicherGrund } from '@shared/ct/versionierterWert';
import type { ErklaerungPunkt } from './Erklaerung';
import type { EinstellungenBereich } from './reiter';

/**
 * Die drei Betriebsarten der Live-Ansicht (A3/A4) – Wortlaut aus dem abgenommenen Entwurf `live-2.html`, Abschnitt 8. Seit EO-3
 * steht auf der Seite nur die kurze Unterzeile (`kurz`); `erklaerung` ist der ganze Satz für „Wie funktioniert das?“.
 */
export const BETRIEBSART_WAHL: {
  wert: Betriebsart;
  label: string;
  kurz: string;
  erklaerung: string;
}[] = [
  {
    wert: 'bis-beginn',
    label: 'Bis Beginn nach der Uhr, ab Beginn klicken',
    kurz: 'Ab Beginn wartet die Ansicht auf „Weiter“.',
    erklaerung:
      'Vor Beginn läuft alles von selbst. Ab Beginn wartet die Ansicht auf „Weiter“ und läuft sonst rot ins Minus.',
  },
  {
    wert: 'immer-uhr',
    label: 'Immer nach der Uhr',
    kurz: 'Folgt der Uhr, bis jemand „Starten“ drückt.',
    erklaerung: 'Wie bisher: folgt der Uhr, bis jemand „Starten“ drückt.',
  },
  {
    wert: 'klicken',
    label: 'Von Anfang an klicken',
    kurz: 'Auch der erste Punkt muss gestartet werden.',
    erklaerung: 'Auch der erste Punkt vor Beginn muss gestartet werden.',
  },
];

/** Der Schalter „Leitungen klicken weiter“ (Alwin 21.12.2026) – Regel `darfLiveLeiten`/`darfLiveSteuernMit`. */
export const LEITUNG_STEUERT = {
  label: 'Auch Leitungen und Verantwortliche klicken weiter',
  kurz: 'Ohne eingeteilt zu sein: die Verantwortlichen des Termins und wer einen Dienst mit „Live-Agenda steuern“ an diesem Termin planen darf.',
} as const;

/** „Wie funktioniert das?“ zur Live-Ansicht (EO-3): für wen es gilt, wer weiterklicken darf und was die drei Arten tun. */
export const LIVE_ERKLAERUNG: readonly ErklaerungPunkt[] = [
  { wort: 'Gilt für', text: 'alle. Ändern dürfen Planer.' },
  {
    wort: 'Weiterklicken',
    text: 'Wer in einem Dienst eingeteilt ist, der in ChurchTools „Erlaubt, die Live-Agenda zu steuern“ hat. Mit dem Schalter darunter auch die Verantwortlichen des Termins und wer einen solchen Dienst an diesem Termin planen darf (Planer der Dienstgruppe, Leitung der Gruppe des Dienstes) – nur hier im Dienstplaner, in der Live-Agenda von ChurchTools nicht.',
  },
  ...BETRIEBSART_WAHL.map((w) => ({ wort: w.label, text: w.erklaerung })),
];

/** Was unter dem Fenster steht, wenn Lesen oder Speichern scheitert. */
export function einstellungenFehlerText(grund: SpeicherGrund, lesen: boolean): string {
  switch (grund) {
    case 'konflikt':
      return 'Ein anderer hat die Einstellung gerade geändert – nichts überschrieben.';
    case 'abgemeldet':
      return 'Nicht mehr bei ChurchTools angemeldet – Seite neu laden.';
    case 'kein-recht':
      return 'ChurchTools erlaubt dir das nicht. Dafür braucht es in ChurchTools die Rechte für die Kategorie „Dienstplaner: Einstellungen“.';
    case 'voruebergehend':
      return lesen
        ? 'ChurchTools antwortet gerade nicht – die Einstellung konnte nicht gelesen werden. Bis dahin gilt die Standard-Einstellung.'
        : 'ChurchTools antwortet gerade nicht – nicht gespeichert. Bitte gleich noch einmal.';
    case 'nicht-angekommen':
      return 'ChurchTools hat es angenommen, nachgelesen steht aber der alte Wert da.';
    case 'zu-gross':
      return 'Das ist zu groß für einen Wert in ChurchTools.';
  }
}

/**
 * **Wie viele ungespeicherte Änderungen die Leiste der Einstellungen-Seite nennt** – die einzige Stelle, die zählt: die
 * Live-Ansicht (Betriebsart), die Art der Verfügbarkeits-Abfrage, der Erinnerungsplan, der ProPresenter-Schalter (A17-3)
 * und die Zauberstab-Regeln (Z1-1) je eine. „Meine Anzeige“ wirkt sofort und kommt hier nicht vor. Höchstens 5.
 */
export function anzahlAenderungen(g: {
  live: boolean;
  art: boolean;
  plan: boolean;
  pp?: boolean;
  zauber?: boolean;
}): number {
  return [g.live, g.art, g.plan, g.pp === true, g.zauber === true].filter(Boolean).length;
}

/** „1 Änderung nicht gespeichert“ / „2 Änderungen nicht gespeichert“. */
export function aenderungenText(n: number): string {
  return `${n} ${n === 1 ? 'Änderung' : 'Änderungen'} nicht gespeichert`;
}

/** Die Überschrift der Unterseite – auf ihr hängt der Name der Radiogruppen (`aria-labelledby`). */
export const BEREICH_TITEL_ID = 'einstellungen-bereich-titel';

/**
 * **Für wen ein Bereich gilt** (EO-1): `ich` = nur für mich (Meine Anzeige), `gruppe` = je Dienstgruppe (die Wahl der Gruppe
 * steht darüber), `alle` = für alle, ändern dürfen Planer. Daraus ergeben sich die drei Blöcke der Übersicht – in der
 * Reihenfolge von `EINSTELLUNGEN_BEREICHE`.
 */
export type Geltung = 'ich' | 'gruppe' | 'alle';

/** Name, Symbol und Geltung je Bereich – vollständig nach Typ, sobald `EINSTELLUNGEN_BEREICHE` wächst. */
export const BEREICH_INFO: Record<
  EinstellungenBereich,
  { titel: string; icon: IconName; geltung: Geltung }
> = {
  anzeige: { titel: 'Meine Anzeige', icon: 'eye', geltung: 'ich' },
  verfuegbarkeit: { titel: 'Verfügbarkeit fragen', icon: 'user-slash', geltung: 'gruppe' },
  erinnerungen: { titel: 'Erinnerungen per Mail', icon: 'brief', geltung: 'gruppe' },
  zauberstab: { titel: 'Zauberstab', icon: 'zauberstab', geltung: 'gruppe' },
  live: { titel: 'Live-Ansicht', icon: 'play', geltung: 'alle' },
  propresenter: { titel: 'ProPresenter', icon: 'link', geltung: 'alle' },
  bildschirme: { titel: 'Bildschirme', icon: 'vollbild', geltung: 'alle' },
  einrichtung: { titel: 'Einrichtung', icon: 'zahnrad', geltung: 'alle' },
};

/** Die Überschrift eines Blocks der Übersicht (bei `gruppe` steht stattdessen die Wahl der Dienstgruppe). */
export const BLOCK_TITEL: Record<Exclude<Geltung, 'gruppe'>, string> = {
  ich: 'Für mich',
  alle: 'Für alle',
};

/** Der leise Satz unter dem Namen einer Unterseite, die nicht je Dienstgruppe gilt. */
export const GELTUNG_SATZ: Record<Exclude<Geltung, 'gruppe'>, string> = {
  ich: 'Nur für mich',
  alle: 'Für alle',
};
