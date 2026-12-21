import { useCallback, useEffect, useRef, useState } from 'react';
import {
  msBisTakt,
  uhrAbgleich,
  uhrMessung,
  type LiveGrund,
  type LiveStand,
  type UhrMessung,
} from '@shared/ct/liveAgenda';
import { ladeLive } from './ladeLive';

/** Wie oft nachgefragt wird – so oft wie die Live-Agenda von ChurchTools (gemessen 02.11.2026, Alwin: „wie CT“). */
export const TAKT_MS = 2500;

/** Fehler, nach denen weiteres Nachfragen nichts bringt: abgemeldet, kein Recht, Antwort anders als gemessen. */
const ENDGUELTIG: readonly LiveGrund[] = ['abgemeldet', 'kein-recht', 'unlesbar'];

export interface LiveZustand {
  /** Der zuletzt gelesene Stand – bleibt bei einem Fehler stehen (vorübergehend ist nicht ungültig). */
  stand: LiveStand | null;
  /** Um wie viele ms die Uhr des Geräts der von ChurchTools vorausgeht – die genaueste Messung (`uhrAbgleich`). */
  versatz: number;
  /** Wann zuletzt erfolgreich gelesen wurde (Uhr des Geräts); `null` vor dem ersten Erfolg. */
  gelesenUm: number | null;
  /** Der letzte Fehler, `null` nach einem Erfolg. */
  fehler: LiveGrund | null;
  /**
   * Jetzt, in der Uhr des Geräts – springt jede Sekunde, und zwar NUR im Sekundentakt (`msBisTakt`), nie nach einer Abfrage
   * oder einem Klick: sonst stünde eine Sekunde mal 0,5 s, mal 1,5 s (Fund 20.12.2026).
   */
  jetzt: number;
  /**
   * Einen frisch geschriebenen und nachgelesenen Stand sofort zeigen (Steuern, L3) – nicht erst bei der nächsten
   * Abfrage. `empfangen` = wann die Antwort kam (Uhr des Geräts).
   */
  uebernehmen: (stand: LiveStand, empfangen: number) => void;
}

/**
 * **Den Live-Stand eines Termins verfolgen** (E6b-2 L2): sofort lesen, dann alle 2,5 s – die nächste Abfrage erst, wenn
 * die vorige zurück ist (keine Stapel bei langsamer Leitung). Nur solange die Seite sichtbar ist; wird sie wieder
 * sichtbar, wird sofort gelesen. Ein vorübergehender Fehler lässt den letzten Stand stehen und versucht es weiter;
 * nach „abgemeldet“, „kein Recht“ oder „unlesbar“ wird nicht mehr gefragt.
 */
export function useLive(
  eventId: number,
  agendaId: number,
  lesen: typeof ladeLive = ladeLive,
): LiveZustand {
  const [zustand, setZustand] = useState<{
    stand: LiveStand | null;
    uhr: UhrMessung | null;
    gelesenUm: number | null;
    fehler: LiveGrund | null;
  }>({ stand: null, uhr: null, gelesenUm: null, fehler: null });
  const [jetzt, setJetzt] = useState(() => Date.now());
  // Zählt jedes `uebernehmen`: Eine Abfrage, die davor losging, bringt einen älteren Stand – sie wird verworfen.
  const uebernommen = useRef(0);
  const versatz = zustand.uhr?.versatz ?? 0;

  // Der Sekundentakt – mittig zwischen den Sprüngen der Anzeige, nach jedem Takt neu ausgerichtet (kein Weglaufen).
  useEffect(() => {
    let timer: number | undefined;
    const naechster = () => {
      timer = window.setTimeout(
        () => {
          setJetzt(Date.now());
          naechster();
        },
        msBisTakt(Date.now(), versatz),
      );
    };
    naechster();
    return () => window.clearTimeout(timer);
  }, [versatz]);

  useEffect(() => {
    let aus = false;
    let laeuft = false;
    // Nach einem endgültigen Fehler fragt auch das Wiederkehren auf die Seite nicht mehr nach.
    let beendet = false;
    let timer: number | undefined;

    // Verdeckt fragt `holen` selbst nicht – dort endet die Kette, beim Zurückkehren beginnt sie neu.
    const planen = () => {
      window.clearTimeout(timer);
      if (!aus) timer = window.setTimeout(() => void holen(), TAKT_MS);
    };

    async function holen(): Promise<void> {
      if (aus || beendet || laeuft || document.visibilityState === 'hidden') return;
      laeuft = true;
      const nr = uebernommen.current;
      // Gemessen wird ab dem Senden: Die Laufzeit bestimmt, wie genau der Versatz ist (`uhrMessung`).
      const gesendet = Date.now();
      const r = await lesen(eventId, agendaId);
      laeuft = false;
      if (aus) return;
      if (nr !== uebernommen.current) {
        planen();
        return;
      }
      const um = Date.now();
      if (r.ok) {
        const messung = uhrMessung(r.stand, gesendet, um);
        setZustand((z) => ({
          stand: r.stand,
          uhr: uhrAbgleich(z.uhr, messung),
          gelesenUm: um,
          fehler: null,
        }));
        // Die Uhr springt hier NICHT außer der Reihe – genau dieses Neusetzen nach jeder Abfrage ließ die Sekunden springen.
        planen();
        return;
      }
      setZustand((z) => ({ ...z, fehler: r.grund }));
      if (ENDGUELTIG.includes(r.grund)) beendet = true;
      else planen();
    }

    const sichtbar = () => {
      if (document.visibilityState !== 'hidden') void holen();
    };
    document.addEventListener('visibilitychange', sichtbar);
    void holen();
    return () => {
      aus = true;
      window.clearTimeout(timer);
      document.removeEventListener('visibilitychange', sichtbar);
    };
  }, [eventId, agendaId, lesen]);

  const uebernehmen = useCallback((stand: LiveStand, empfangen: number) => {
    uebernommen.current++;
    setZustand((z) => ({
      stand,
      uhr: uhrAbgleich(z.uhr, uhrMessung(stand, null, empfangen)),
      gelesenUm: empfangen,
      fehler: null,
    }));
    // Auch hier kein Neusetzen der Uhr: Sie steht auf der letzten vollen Sekunde (Takt), `switchdate` ebenso – der neue Punkt
    // beginnt also mit seiner Dauer. Eine frische Uhr mitten in der Sekunde zeigte, je nach Laufzeit, schon Dauer − 1.
  }, []);

  return {
    stand: zustand.stand,
    versatz,
    gelesenUm: zustand.gelesenUm,
    fehler: zustand.fehler,
    jetzt,
    uebernehmen,
  };
}
