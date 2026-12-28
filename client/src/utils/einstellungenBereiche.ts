/**
 * **Die Bereiche der Einstellungen** (28.12.2026): Übersicht mit Unterseiten statt einer langen Seite. Welche es gibt und
 * was jede Zeile der Übersicht sagt, steht hier – reine Regeln, ohne Oberfläche.
 */
import type { SiteLink } from '@shared/types/index';
import type { ThemePref } from '../types/index';
import type { IconName } from '@ui/icons/icons';
import type { BlattFarbe, Liedansicht } from './devicePrefs';
import type { LiedStart } from './standardAnsicht';
import { ABLAUF_ANZEIGEN, type AblaufAnzeige } from './eigenerAblauf';
import { BLATT_OPTIONS } from '../hooks/useBlatt';

export type EinstellungenBereich =
  | 'aussehen'
  | 'liedblatt'
  | 'blaettern'
  | 'gottesdienst'
  | 'notizen'
  | 'angebote'
  | 'verwaltung';

export const BEREICHE: Record<EinstellungenBereich, { titel: string; icon: IconName }> = {
  aussehen: { titel: 'Aussehen', icon: 'palette' },
  liedblatt: { titel: 'Liedblatt', icon: 'file-music' },
  blaettern: { titel: 'Blättern und Tippen', icon: 'pointer' },
  gottesdienst: { titel: 'Im Gottesdienst', icon: 'church' },
  notizen: { titel: 'Team-Notizen', icon: 'message-square-text' },
  angebote: { titel: 'Weitere Angebote', icon: 'external-link' },
  verwaltung: { titel: 'Verwaltung', icon: 'shield-check' },
};

/** Für wen eine Gruppe von Einstellungen gilt – steht über der Karte statt im Fließtext. */
export const ORT_GERAET = 'Nur dieses Gerät';
export const ORT_KONTO = 'Alle deine Geräte';
export const ORT_GEMEINDE = 'Für die ganze Gemeinde';

export interface Sichtbarkeit {
  /** Darf Team-Notizen nutzen. */
  teamNotizen: boolean;
  /** Hat die Gemeinde externe Links eingetragen? */
  mitLinks: boolean;
  /** Admin UND die Einstellungen sind wirklich geladen (sonst übernähmen die Fenster die Vorgaben). */
  verwaltung: boolean;
}

/** Die Bereiche, die diese Person sieht – in der Reihenfolge der Übersicht. */
export function sichtbareBereiche(s: Sichtbarkeit): EinstellungenBereich[] {
  return (Object.keys(BEREICHE) as EinstellungenBereich[]).filter(
    (b) =>
      (b !== 'notizen' || s.teamNotizen) &&
      (b !== 'angebote' || s.mitLinks) &&
      (b !== 'verwaltung' || s.verwaltung),
  );
}

export interface Werte {
  themePref: ThemePref;
  blatt: BlattFarbe;
  start: LiedStart;
  ablauf: AblaufAnzeige;
  liedansicht: Liedansicht;
  doppeltipp: boolean;
  display: boolean;
  ablaufImBlatt: boolean;
  live: boolean;
  /** `undefined` = diese Auslieferung hat keine Offline-Reserve. */
  offline: boolean | undefined;
  /** `null` = Stand unbekannt (lädt oder nicht ermittelbar) – dann wird NICHT „nicht geteilt“ behauptet. */
  teilen: boolean | null;
  links: readonly SiteLink[];
}

const THEMA: Record<ThemePref, string> = { light: 'Hell', dark: 'Dunkel', system: 'Auto' };

function wort<T extends string>(liste: readonly { value: T; label: string }[], wert: T): string {
  return liste.find((o) => o.value === wert)?.label ?? wert;
}

/** Was jede Zeile der Übersicht unter dem Namen des Bereichs sagt. */
export function bereichStaende(w: Werte): Record<EinstellungenBereich, string> {
  const imGottesdienst = [
    w.display && 'Display bleibt an',
    w.ablaufImBlatt && 'Ablauf am Blatt',
    w.live && 'Live',
    w.offline && 'Offline',
  ].filter(Boolean);
  return {
    aussehen: `App: ${THEMA[w.themePref]} · Blatt: ${wort(BLATT_OPTIONS, w.blatt)}`,
    liedblatt: `${w.start === 'text' ? 'Nur Text' : 'Akkorde & Text'} · Ablauf: ${wort(ABLAUF_ANZEIGEN, w.ablauf)}`,
    blaettern: `${w.liedansicht === 'scrollen' ? 'Scrollen' : 'Blättern'}${w.doppeltipp ? ' · Doppeltipp an' : ''}`,
    gottesdienst: imGottesdienst.join(' · ') || 'alles aus',
    notizen:
      w.teilen === null
        ? 'Stand unbekannt'
        : w.teilen
          ? 'Du teilst deine Anmerkungen'
          : 'Nicht geteilt',
    angebote: w.links.map((l) => l.label).join(', '),
    verwaltung: 'Nur für Admins',
  };
}
