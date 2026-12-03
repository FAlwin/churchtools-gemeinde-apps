import { useCallback, useEffect, useRef, useState } from 'react';
import type { Versioniert } from '@shared/ct/versionierterWert';
import {
  gewolltEntfernen,
  gewolltSetzen,
  type Gewolltes,
  type GewolltErgebnis,
} from '@shared/organigramm/gewollt';
import { aendereGewolltImSpeicher, ladeGewollt, NUR_LEITUNG } from './gewolltSpeicher';
import { GEPRUEFT, planFehlerText } from './planTexte';

/**
 * Was die Haken „gewollt“ gerade sind (O10-3):
 * - `da`: gelesen (oder „noch nie gespeichert“ = `stand: null`) – nur hier lässt sich abhaken,
 * - `gesperrt`: nicht sauber gelesen. Dann wird NICHT geschrieben (ein Schreiben mit „erwartet: nichts“ legte einen zweiten
 *   Wert an oder überschriebe einen unleserlichen). `kein-recht` = nichts abgehakt, alles zeigen; sonst gilt dasselbe, und
 *   „Erneut versuchen“ liest neu.
 */
export type GewolltStand =
  | { art: 'laedt' }
  | { art: 'da'; stand: Versioniert<Gewolltes> | null }
  | { art: 'gesperrt'; warum: 'kein-recht' | 'abgemeldet' | 'unlesbar' | 'voruebergehend' };

/** Der Satz zu einer Sperre – `nochmal`: lohnt „Erneut versuchen“? */
export function sperrText(warum: Extract<GewolltStand, { art: 'gesperrt' }>['warum']): {
  text: string;
  nochmal: boolean;
} {
  switch (warum) {
    case 'kein-recht':
      return {
        text: 'Abhaken geht für dich nicht: Dir fehlt in ChurchTools das Recht, die Kategorie „Geprüfte Hinweise“ zu lesen.',
        nochmal: false,
      };
    case 'abgemeldet':
      return { text: planFehlerText('abgemeldet', GEPRUEFT), nochmal: false };
    case 'unlesbar':
      return {
        text: 'Der gespeicherte Stand ließ sich nicht lesen – abhaken ist gesperrt, damit nichts überschrieben wird.',
        nochmal: true,
      };
    case 'voruebergehend':
      return {
        text: 'ChurchTools antwortet gerade nicht – abhaken ist gesperrt.',
        nochmal: true,
      };
  }
}

/** Was nach einem gescheiterten Speichern gesagt wird. */
function speicherText(r: Extract<GewolltErgebnis, { ok: false }>): string {
  if (r.grund === 'unlesbar') {
    return 'Der gespeicherte Stand ließ sich nicht lesen – nichts überschrieben, abhaken ist gesperrt.';
  }
  if (r.grund === 'kein-recht') return NUR_LEITUNG;
  if (r.grund === 'konflikt') {
    const von = r.jetzt?.von.name ?? 'Jemand anderes';
    return `${von} hat gerade ebenfalls geändert – nichts überschrieben. Bitte noch einmal versuchen.`;
  }
  return planFehlerText(r.grund, GEPRUEFT);
}

/**
 * **Die Haken „gewollt“ halten** (O10-3): Lesen, sobald `aktiv` ist (der Reiter Hinweise ist da), und Abhaken/Zurücknehmen.
 * Der angezeigte Stand kommt immer aus dem Speicher-Ergebnis – kein Haken steht, der nicht gespeichert ist. Währenddessen
 * (`beschaeftigt`) ist jeder Haken gesperrt: Ein zweiter Klick speicherte sonst mit derselben erwarteten Version.
 */
export function useGewollt(aktiv: boolean, ich: { personId: number; name: string } | null) {
  const [stand, setStand] = useState<GewolltStand>({ art: 'laedt' });
  const [beschaeftigt, setBeschaeftigt] = useState(false);
  const [meldung, setMeldung] = useState<string | null>(null);
  // Beim Speichern „kein Recht“ oder abgemeldet: für diese Sitzung gesperrt, die abgehakten bleiben aber sichtbar.
  const [schreibSperre, setSchreibSperre] = useState(false);
  const aktuell = useRef(stand);
  aktuell.current = stand;
  const laeuft = useRef(false);
  const lebt = useRef(true);
  useEffect(() => {
    lebt.current = true;
    return () => {
      lebt.current = false;
    };
  }, []);

  const laden = useCallback(() => {
    setStand({ art: 'laedt' });
    setMeldung(null);
    setSchreibSperre(false);
    void ladeGewollt()
      .catch(() => ({ art: 'fehler' as const, grund: 'voruebergehend' as const }))
      .then((r) => {
        if (!lebt.current) return;
        if (r.art === 'da') setStand({ art: 'da', stand: r.daten });
        else if (r.art === 'keine') setStand({ art: 'da', stand: null });
        else if (r.art === 'unlesbar') setStand({ art: 'gesperrt', warum: 'unlesbar' });
        else
          setStand({
            art: 'gesperrt',
            warum:
              r.grund === 'konflikt' || r.grund === 'zu-gross' || r.grund === 'nicht-angekommen'
                ? 'voruebergehend'
                : r.grund,
          });
      });
  }, []);

  useEffect(() => {
    if (aktiv) laden();
  }, [aktiv, laden]);

  /** Eine Gruppe abhaken (`an`) oder den Haken zurücknehmen – `obergruppen`: ihre aktuellen direkten Obergruppen. */
  const umschalten = useCallback(
    async (gruppeId: number, obergruppen: readonly number[], an: boolean) => {
      const jetzt = aktuell.current;
      if (jetzt.art !== 'da' || !ich || laeuft.current) return;
      laeuft.current = true;
      setBeschaeftigt(true);
      setMeldung(null);
      try {
        const r = await aendereGewolltImSpeicher(
          jetzt.stand,
          (g) => (an ? gewolltSetzen(g, gruppeId, obergruppen) : gewolltEntfernen(g, gruppeId)),
          ich,
        );
        if (!lebt.current) return;
        if (r.ok) {
          setStand({ art: 'da', stand: r.daten });
          return;
        }
        setMeldung(speicherText(r));
        if (r.grund === 'unlesbar') setStand({ art: 'gesperrt', warum: 'unlesbar' });
        else if (r.grund === 'kein-recht' || r.grund === 'abgemeldet') setSchreibSperre(true);
        else if (r.jetzt !== undefined) setStand({ art: 'da', stand: r.jetzt });
      } catch {
        // Das Speichern wirft nicht; käme doch etwas, wurde jedenfalls nichts bestätigt.
        if (lebt.current) setMeldung(planFehlerText('voruebergehend', GEPRUEFT));
      } finally {
        laeuft.current = false;
        if (lebt.current) setBeschaeftigt(false);
      }
    },
    [ich],
  );

  return { stand, beschaeftigt, schreibSperre, meldung, umschalten, nochmal: laden };
}
