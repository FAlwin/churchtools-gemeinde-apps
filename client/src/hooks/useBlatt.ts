import { useSyncExternalStore } from 'react';
import { blattAbonnieren, getBlatt, setBlatt, type BlattFarbe } from '../utils/devicePrefs';

/**
 * **Das Liedblatt hell oder dunkel (OS3, Bühne/OnSong)** – je Gerät, Vorgabe hell.
 *
 * „Wie die App“ folgt dem Aussehen, das gerade WIRKT: `data-theme` an `<html>`. Das setzen beide Auslieferungen
 * selbst – die App aus ihrer Einstellung (`useSettings`, „System“ schon aufgelöst), die Erweiterung aus ChurchTools
 * (`folgeChurchToolsThema`). Schaltet das System abends um, zieht das Blatt mit.
 */
export function blattIstDunkel(blatt: BlattFarbe, appDunkel: boolean): boolean {
  return blatt === 'dunkel' || (blatt === 'app' && appDunkel);
}

function appDunkel(): boolean {
  return document.documentElement.dataset.theme === 'dark';
}

function appAbonnieren(f: () => void): () => void {
  const beobachter = new MutationObserver(f);
  beobachter.observe(document.documentElement, {
    attributes: true,
    attributeFilter: ['data-theme'],
  });
  return () => beobachter.disconnect();
}

export function useBlatt(): {
  blatt: BlattFarbe;
  setBlatt: (b: BlattFarbe) => void;
  /** Wird das Blatt gerade dunkel gezeigt? */
  dunkel: boolean;
} {
  const blatt = useSyncExternalStore(blattAbonnieren, getBlatt);
  const app = useSyncExternalStore(appAbonnieren, appDunkel);
  return { blatt, setBlatt, dunkel: blattIstDunkel(blatt, app) };
}

/** Die drei Stufen zum Umschalten – Einstellungen und Menü „Aussehen“ zeigen dieselben. */
export const BLATT_OPTIONS: { value: BlattFarbe; label: string }[] = [
  { value: 'hell', label: 'Hell' },
  { value: 'dunkel', label: 'Dunkel' },
  { value: 'app', label: 'Wie die App' },
];
