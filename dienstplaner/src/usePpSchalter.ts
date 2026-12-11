import { useCallback, useEffect, useState } from 'react';
import { fehlerMeldung } from '@ui/ct/fehlerMeldung';
import {
  ppEinstellungAus,
  STANDARD_PP_EINSTELLUNG,
  type PpEinstellungStand,
} from '@shared/propresenter/einstellung';
import { ladePpEinstellung, speicherePpEinstellung } from './ladePropresenter';
import { einstellungenFehlerText } from './einstellungenTexte';

export interface PpSchalterAnschluss {
  lesen: typeof ladePpEinstellung;
  speichern: typeof speicherePpEinstellung;
}

const STANDARD_ANSCHLUSS: PpSchalterAnschluss = {
  lesen: ladePpEinstellung,
  speichern: speicherePpEinstellung,
};

/**
 * **Der Planer-Schalter „ProPresenter schaltet die Live-Ansicht mit“ auf der Einstellungen-Seite** (A17-3) – gelesen beim
 * Öffnen, geändert in der Seite, gespeichert über deren eine Leiste (wie die Betriebsart: zählt als eine Änderung). Alle sehen
 * ihn, ändern dürfen nur Planer. Ein Lesefehler sperrt ihn (es gilt „an“, nichts wird auf „kein Wert“ hin überschrieben). Hat
 * inzwischen ein anderer gespeichert, wird nichts überschrieben: Es steht dann dessen Stand da.
 */
export function usePpSchalter(darfAendern: boolean, a: PpSchalterAnschluss = STANDARD_ANSCHLUSS) {
  const [stand, setStand] = useState<PpEinstellungStand | null>(null);
  const [wahl, setWahl] = useState(STANDARD_PP_EINSTELLUNG.mitschalten);
  const { lesen, speichern: schreiben } = a;

  const laden = useCallback(() => {
    setStand(null);
    lesen().then(
      (s) => {
        setStand(s);
        setWahl(s.inhalt.mitschalten);
      },
      () =>
        setStand({
          inhalt: { ...STANDARD_PP_EINSTELLUNG },
          gespeichert: null,
          unlesbar: false,
          fehler: 'voruebergehend',
        }),
    );
  }, [lesen]);
  useEffect(laden, [laden]);

  const gesperrt = !darfAendern || stand === null || stand.fehler !== null;
  const geaendert = !gesperrt && wahl !== stand.inhalt.mitschalten;

  /** Speichert den Schalter – `null`: geklappt (oder nichts zu tun), sonst der Satz für den Planer. */
  const speichern = async (ich: { personId: number; name: string }): Promise<string | null> => {
    if (!stand || !geaendert) return null;
    try {
      const r = await schreiben({ mitschalten: wahl }, ich, stand.gespeichert?.version ?? null);
      if (r.ok) {
        setStand({
          inhalt: { mitschalten: wahl },
          gespeichert: r.daten ?? stand.gespeichert,
          unlesbar: false,
          fehler: null,
        });
        return null;
      }
      if (r.grund === 'konflikt' && r.jetzt !== undefined) {
        const jetzt = r.jetzt;
        const inhalt = jetzt ? ppEinstellungAus(jetzt.inhalt) : null;
        const mitschalten = inhalt?.mitschalten ?? STANDARD_PP_EINSTELLUNG.mitschalten;
        setStand({
          inhalt: { mitschalten },
          gespeichert: jetzt,
          unlesbar: jetzt !== null && inhalt === null,
          fehler: null,
        });
        setWahl(mitschalten);
        // Steht schon genau das da, was gewünscht war (etwa ein früherer Versuch war doch angekommen): fertig.
        if (jetzt && inhalt?.mitschalten === wahl) return null;
        return `${jetzt?.von.name ?? 'Ein anderer'} hat das inzwischen geändert – nichts überschrieben. Hier steht jetzt der neue Stand.`;
      }
      return einstellungenFehlerText(r.grund, false);
    } catch (e) {
      return fehlerMeldung(e).text;
    }
  };

  return {
    stand,
    wahl,
    setWahl,
    gesperrt,
    geaendert,
    speichern,
    laden,
    /** Zurück auf den gelesenen Stand. */
    verwerfen: () => {
      if (stand) setWahl(stand.inhalt.mitschalten);
    },
  };
}

export type PpSchalter = ReturnType<typeof usePpSchalter>;
