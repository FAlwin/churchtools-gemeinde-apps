/**
 * **Was die Bühne zeigt** (A17-4, Entwurf `a17-propresenter.html` Teil 1): aus der Rechnung der Live-Ansicht (`liveSicht` in
 * `shared/ct/liveSicht.ts`) die Fassung (`voll`/`klein`/`zeit`), die Texte und die Farben. **Hier wird nichts gerechnet** –
 * Restzeit, Zeitkonto, „Ende voraussichtlich“, „Danach“ und alle Grenzen kommen fertig aus `liveSicht`; diese Datei wählt nur
 * Worte und Farbe. So zeigt die Bühne in ProPresenter auf die Sekunde dasselbe wie die Live-Ansicht im Dienstplaner.
 *
 * Regeln aus dem Entwurf (Alwin 07.12.2026): Restzeit weiß → gelb in der letzten Minute → rot im Minus; Zeitkonto grün = gespart,
 * rot = Rückstand; nie eine leere Fläche (auch beim Laden, ohne Termin, nach dem Ende); ohne Verbindung der letzte Stand und ein
 * kleines rotes Schild.
 */
import { tagKurz } from '../ct/datum';
import { kontoText, kontoWort, restText, type LivePunkt } from '../ct/liveAgenda';
import type { LiveSicht } from '../ct/liveSicht';
import { uhrText } from '../ct/zeit';

/**
 * Die vier Fassungen: voll (Moderator, Operator), klein (Musiker), zeit (flacher Streifen) und **ablauf** (A17-4b: der ganze
 * Ablauf auf einem Monitor am Bühnenrand). `ablauf` gibt es **nur fest aus der Adresse** – ein 24-Zoll-Monitor ist so groß wie
 * `voll`, nach der Größe lässt es sich nicht erkennen.
 */
export const FASSUNGEN = ['voll', 'klein', 'zeit', 'ablauf'] as const;
export type Fassung = (typeof FASSUNGEN)[number];

/** Fassung `ablauf`, Aufbau: `jetzt` = „Jetzt“ groß oben, die Liste darunter; `liste` = nur die Liste (Restzeit in der Zeile). */
export type BuehnenAufbau = 'jetzt' | 'liste';
/** Erledigte Punkte: `grau` = abgeblendet mit Haken (höchstens zwei über dem laufenden), `weg` = ausgeblendet. */
export type BuehnenErledigt = 'grau' | 'weg';
/** Infos unter den Punkten: `alle` Dienstgruppen, `keine` oder nur die mit diesen IDs. */
export type BuehnenInfos = 'alle' | 'keine' | readonly number[];

/** Was ein Bildschirm in der Fassung `ablauf` zeigt – steht in seiner eigenen Adresse, nichts wird gespeichert. */
export interface AblaufWahl {
  aufbau: BuehnenAufbau;
  erledigt: BuehnenErledigt;
  infos: BuehnenInfos;
}

/** Was gilt, wenn die Adresse nichts sagt (und bei jedem unbekannten Wert). */
export const ABLAUF_VORGABE: AblaufWahl = { aufbau: 'jetzt', erledigt: 'grau', infos: 'alle' };

/** Flacher als das (Breite : Höhe) – oder niedriger als `ZEIT_HOEHE` – zeigt nur die Zeit (400×140 → „zeit“). */
export const ZEIT_SEITEN = 2.5;
export const ZEIT_HOEHE = 200;
/** Schmaler oder niedriger als das zeigt nur Punkt und Restzeit (582×378 → „klein“; 1920×1080 → „voll“). */
export const KLEIN_BREITE = 1000;
export const KLEIN_HOEHE = 560;

/**
 * **Welche Fassung** – nach der Fläche, die die Seite sieht (in ProPresenter = die Form im Bühnen-Layout, gemessen §7), oder fest
 * aus der Adresse (`ansicht=voll|klein|zeit|ablauf`), die immer gewinnt. `ablauf` kommt nie aus der Größe. Ein unbekannter Wert zählt wie keiner.
 */
export function fassungAus(breite: number, hoehe: number, fest?: string | null): Fassung {
  if (fest && (FASSUNGEN as readonly string[]).includes(fest)) return fest as Fassung;
  if (hoehe < ZEIT_HOEHE || breite / Math.max(1, hoehe) >= ZEIT_SEITEN) return 'zeit';
  if (breite < KLEIN_BREITE || hoehe < KLEIN_HOEHE) return 'klein';
  return 'voll';
}

export type BuehnenFarbe = 'weiss' | 'gelb' | 'rot' | 'gruen';

export type BuehnenAnzeige =
  | {
      /** Ein Punkt ist dran (gestartet oder nach Plan). */
      art: 'jetzt';
      etikett: string;
      titel: string;
      /** Zuständige; `''` ohne. */
      wer: string;
      rest: string;
      restFarbe: BuehnenFarbe;
      /** „Danach“: Titel (· Zuständige) des Punkts, zu dem „Weiter“ führt, oder „Ende“; `null` ohne. */
      danach: string | null;
      konto: { text: string; wort: string; farbe: BuehnenFarbe } | null;
      /** „Ende voraussichtlich“ als Uhrzeit; `null` ohne. */
      ende: string | null;
      uhr: string;
    }
  | {
      /** Alles andere – mittig: oben ein Wort, groß eine Zahl oder ein Tag, unten eine Zeile. */
      art: 'mitte';
      oben: string;
      gross: string | null;
      grossFarbe: BuehnenFarbe;
      unten: string | null;
    };

/** Was die Bühne über den Termin weiß – Name, Tag (`JJJJ-MM-TT`) und Beginn („10:00“), alles in der Uhr der Gemeinde. */
export interface BuehnenTermin {
  name: string;
  tag: string;
  beginn: string;
}

export interface BuehnenEingabe {
  /** Die Rechnung (`liveSicht`); `null`, solange nichts gelesen ist oder kein Termin gilt. */
  sicht: LiveSicht | null;
  /** Der Termin; `null` = kein Termin mit Ablauf in Sicht. */
  termin: BuehnenTermin | null;
  zeitzone: string;
  /** Zuständige eines Punkts als Text (`zustaendigeText`); ohne: keine. */
  wer?: (p: LivePunkt) => string;
  /** Die erste Antwort steht noch aus. */
  laedt?: boolean;
  /** Die Anmeldung mit dem Schlüssel der Adresse ging nicht mehr (Erweiterungsweg). */
  abgelaufen?: boolean;
}

const farbeVon = (sek: number): BuehnenFarbe => (sek > 0 ? 'gruen' : sek < 0 ? 'rot' : 'weiss');

/** Die Anzeige der Bühne – siehe Dateikopf. */
export function buehnenAnzeige(e: BuehnenEingabe): BuehnenAnzeige {
  const { sicht, termin, zeitzone } = e;
  const wer = e.wer ?? (() => '');
  const uhr = (ms: number) => uhrText(new Date(ms), zeitzone);
  if (e.abgelaufen)
    return {
      art: 'mitte',
      oben: 'Anmeldung abgelaufen',
      gross: null,
      grossFarbe: 'weiss',
      unten: 'Adresse neu einrichten',
    };
  if (e.laedt && !sicht)
    return {
      art: 'mitte',
      oben: 'Live-Ablauf',
      gross: null,
      grossFarbe: 'weiss',
      unten: 'Wird geladen …',
    };
  if (!termin || !sicht)
    return {
      art: 'mitte',
      oben: 'Kein Termin mit Ablauf',
      gross: null,
      grossFarbe: 'weiss',
      unten: 'in den nächsten zwei Wochen',
    };

  const { lage } = sicht;
  // Vor dem Termintag (und Live läuft nicht): der nächste Termin, kein Countdown über Tage.
  if (sicht.startGesperrt)
    return {
      art: 'mitte',
      oben: 'Als Nächstes',
      gross: tagKurz(termin.tag),
      grossFarbe: 'weiss',
      unten: `${termin.name} · ${termin.beginn}`,
    };
  if (lage.art === 'ende')
    return {
      art: 'mitte',
      oben: 'Ende',
      gross: lage.konto === null ? null : kontoText(lage.konto),
      grossFarbe: lage.konto === null ? 'weiss' : farbeVon(lage.konto),
      unten:
        [
          lage.konto === null ? null : kontoWort(lage.konto),
          lage.seit === null ? null : `vorbei um ${uhr(lage.seit)}`,
        ]
          .filter(Boolean)
          .join(' · ') || termin.name,
    };
  const p = sicht.jetztPunkt;
  if (!p) {
    if (lage.art === 'nach-plan' && lage.vorbei)
      return {
        art: 'mitte',
        oben: 'Laut Plan vorbei',
        gross: null,
        grossFarbe: 'weiss',
        unten: termin.name,
      };
    // Am Termintag vor dem ersten Punkt: wann es losgeht und womit.
    const zuerst = sicht.weiterPunkt ? `zuerst: ${sicht.weiterTitel}` : null;
    const bis = sicht.bisBeginnSek;
    return {
      art: 'mitte',
      oben: bis !== null && bis > 0 ? `${termin.name} beginnt in` : termin.name,
      gross: bis !== null && bis > 0 ? restText(bis) : null,
      grossFarbe: 'weiss',
      unten: [`Beginn ${termin.beginn}`, zuerst].filter(Boolean).join(' · '),
    };
  }
  const n = sicht.weiterPunkt;
  return {
    art: 'jetzt',
    etikett: 'Jetzt',
    titel: sicht.jetztTitel,
    wer: wer(p),
    rest: sicht.rest ? restText(sicht.rest.sek) : '',
    restFarbe: sicht.ueber ? 'rot' : sicht.letzteMinute ? 'gelb' : 'weiss',
    danach: n ? [sicht.weiterTitel, wer(n)].filter(Boolean).join(' · ') : sicht.weiterTitel || null,
    konto:
      sicht.konto === null
        ? null
        : {
            text: kontoText(sicht.konto),
            wort: kontoWort(sicht.konto),
            farbe: farbeVon(sicht.konto),
          },
    ende: sicht.prognose ? uhr(sicht.prognose.ende) : null,
    uhr: uhr(sicht.jetzt),
  };
}

/**
 * **Das rote Schild** ohne Verbindung (vorübergehend, ChurchTools antwortet nicht eindeutig): der letzte Stand bleibt stehen,
 * die Uhr läuft weiter. `standUm` = wann zuletzt gelesen wurde, in der Uhr von ChurchTools; `null` = noch nie.
 */
export function schildText(standUm: number | null, zeitzone: string): string {
  return standUm === null
    ? 'Keine Verbindung'
    : `Keine Verbindung · Stand ${uhrText(new Date(standUm), zeitzone)}`;
}
