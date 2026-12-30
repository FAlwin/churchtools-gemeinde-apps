/**
 * **Was ein Bildschirm in seiner Adresse einstellt** – EINE Regel für beide Wege der Bühne: die Erweiterung
 * (`#/buehne?…`, `dienstplaner/src/reiter.ts`) und die Brücke (`/buehne?…`, `brueckenSeite.tsx`). Unbekannte Werte gelten wie
 * keine Angabe.
 */
import {
  ABLAUF_VORGABE,
  type AblaufWahl,
  type BuehnenInfos,
} from '@shared/propresenter/buehne';

export interface BuehnenWahl extends AblaufWahl {
  /** Die feste Fassung; `null` = nach der Größe der Form. */
  ansicht: string | null;
  /**
   * `hintergrund=schwarz`: für einen Bildschirm mit Browser (Infoscreen, Monitor am Bühnenrand). Ohne Angabe bleibt die Bühne
   * durchsichtig – das braucht ProPresenter (Web-Füllung über dem Bühnen-Layout); im Browser läge die weiße Schrift sonst auf Weiß.
   */
  schwarz: boolean;
}

function infosAusAdresse(wert: string | null): BuehnenInfos {
  if (wert === 'keine') return 'keine';
  if (wert === null || wert === 'alle') return 'alle';
  const ids = wert.split(',').map((t) => (/^\d+$/.test(t.trim()) ? Number(t) : NaN));
  // Ein Tippfehler in der Liste soll nicht still Infos wegnehmen: dann gilt die Vorgabe.
  return ids.length > 0 && ids.every((n) => Number.isInteger(n) && n > 0)
    ? [...new Set(ids)].sort((a, b) => a - b)
    : ABLAUF_VORGABE.infos;
}

export function buehnenWahlAus(q: URLSearchParams): BuehnenWahl {
  return {
    ansicht: q.get('ansicht'),
    schwarz: q.get('hintergrund') === 'schwarz',
    aufbau: q.get('aufbau') === 'liste' ? 'liste' : ABLAUF_VORGABE.aufbau,
    erledigt: q.get('erledigt') === 'weg' ? 'weg' : ABLAUF_VORGABE.erledigt,
    infos: infosAusAdresse(q.get('infos')),
  };
}
