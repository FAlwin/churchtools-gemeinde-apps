/**
 * **Der Zustand hinter der Ansicht „Einteilung“** (H4): laden, offene Änderungen, speichern, frisch halten. Die Regeln
 * stehen in `shared/anmeldung/einteilung*.ts`; hier nur, wann was passiert. Vorübergehendes zerstört nie Offenes.
 */
import { useCallback, useEffect, useRef, useState } from 'react';
import {
  aendern as aendernKern,
  arbeitBeginnen,
  aufFrischen,
  offene,
  rueckgaengig as rueckgaengigKern,
  verwerfen as verwerfenKern,
  type Arbeit,
  type BlockStoss,
  type EinteilungsStand,
  type PersonenStoss,
} from '@shared/anmeldung/einteilung';
import { standAus } from '@shared/anmeldung/einteilungAblage';
import { einteilungSpeichern, stoesseEntscheiden } from '@shared/anmeldung/einteilungSpeichern';
import { useLauf } from '@ui/einrichtung/useLauf';
import { fehlerMeldung, type Fehlermeldung } from '@ui/ct/fehlerMeldung';
import { gemerktLesen, gemerktSchreiben, type Merkstelle } from './einteilungGemerkt';
import { einteilungPort } from './einteilungAnschluss';
import { ladeEinteilung, type GeladeneEinteilung } from './einteilungLaden';
import { meineNummer } from './vorlagenAblage';

/** So oft höchstens neu lesen, wenn man zum Tab zurückkommt. */
export const NEU_LESEN_ABSTAND_MS = 10_000;

export type EinteilungsZustand =
  | { art: 'laedt' }
  | { art: 'fehler'; fehler: Fehlermeldung }
  | { art: 'fertig'; daten: GeladeneEinteilung; arbeit: Arbeit };

/** Was ein Speichern gebracht hat – daraus macht die Ansicht ihre Meldung. */
export interface Ergebnis {
  /** Alles ist gespeichert: kein Fehler, kein Zusammenstoß, nichts offen. */
  alles: boolean;
  gespeichert: number;
  /** Namen derer, die nicht mehr dabei sind. */
  weg: string[];
  nichtGeloescht: string[];
  fehler: unknown;
  stoesse: PersonenStoss[];
  blockStoesse: BlockStoss[];
}

const standVon = (d: GeladeneEinteilung): EinteilungsStand =>
  standAus(d.frisch.optionen, d.frisch.wert, d.frisch.zu);

export function useEinteilung(
  veranstaltung: number,
  feld: number,
  /** `ruht`: Ein Fenster ist offen, dann nicht im Hintergrund neu lesen. */
  { ruht, onGespeichert }: { ruht: boolean; onGespeichert?: () => void },
) {
  const [zustand, setZustand] = useState<EinteilungsZustand>({ art: 'laedt' });
  const [versuch, setVersuch] = useState(0);
  const [speichert, setSpeichert] = useState(false);
  const [ergebnis, setErgebnis] = useState<Ergebnis | null>(null);
  const { anzeige, starten, anhalten } = useLauf();

  const stand = useRef<{ daten: GeladeneEinteilung; arbeit: Arbeit } | null>(null);
  const wo = useRef<Merkstelle | null>(null);
  /** Alle je gesehenen Namen: Wer inzwischen weg ist, soll trotzdem beim Namen genannt werden. */
  const namen = useRef(new Map<number, string>());
  const laeuft = useRef(false);
  const ruhtRef = useRef(ruht);
  const gespeichertRef = useRef(onGespeichert);
  const lesenNr = useRef(0);
  const zuletzt = useRef(0);
  useEffect(() => {
    ruhtRef.current = ruht || !!ergebnis?.stoesse.length || !!ergebnis?.blockStoesse.length;
    gespeichertRef.current = onGespeichert;
  });

  /** Der EINE Weg, den Stand zu ändern: merken im Tab geschieht sofort, nicht erst nach dem Zeichnen. */
  const setzen = useCallback((daten: GeladeneEinteilung, arbeit: Arbeit) => {
    stand.current = { daten, arbeit };
    for (const p of daten.personen) namen.current.set(p.id, `${p.vor} ${p.nach}`.trim());
    if (wo.current) gemerktSchreiben(wo.current, arbeit);
    setZustand({ art: 'fertig', daten, arbeit });
  }, []);

  useEffect(() => {
    let da = true;
    stand.current = null;
    setZustand({ art: 'laedt' });
    setErgebnis(null);
    const nr = ++lesenNr.current;
    zuletzt.current = Date.now();
    Promise.all([ladeEinteilung(veranstaltung, feld), meineNummer()]).then(
      ([daten, ich]) => {
        if (!da || nr !== lesenNr.current) return;
        wo.current = ich === null ? null : { ich, veranstaltung, feld };
        const gemerkt = wo.current && gemerktLesen(wo.current);
        const frisch = standVon(daten);
        setzen(daten, gemerkt ? aufFrischen(gemerkt, frisch) : arbeitBeginnen(frisch));
      },
      (e: unknown) => {
        if (da) setZustand({ art: 'fehler', fehler: fehlerMeldung(e) });
      },
    );
    return () => {
      da = false;
    };
  }, [veranstaltung, feld, versuch, setzen]);

  /** Still neu lesen; ein Fehler ändert nichts, eine überholte Antwort wird verworfen. */
  const neuLesen = useCallback(
    async (auchBeiFenster: boolean) => {
      const nr = ++lesenNr.current;
      zuletzt.current = Date.now();
      try {
        const daten = await ladeEinteilung(veranstaltung, feld);
        const jetzt = stand.current;
        if (!jetzt || nr !== lesenNr.current || (!auchBeiFenster && ruhtRef.current)) return;
        setzen(daten, aufFrischen(jetzt.arbeit, standVon(daten)));
      } catch {
        // Der gezeigte Stand bleibt.
      }
    },
    [veranstaltung, feld, setzen],
  );

  useEffect(() => {
    const sichtbar = () => {
      if (
        document.visibilityState !== 'visible' ||
        laeuft.current ||
        ruhtRef.current ||
        !stand.current ||
        Date.now() - zuletzt.current < NEU_LESEN_ABSTAND_MS
      )
        return;
      void neuLesen(false);
    };
    document.addEventListener('visibilitychange', sichtbar);
    return () => document.removeEventListener('visibilitychange', sichtbar);
  }, [neuLesen]);

  /** Ein Handgriff; während des Speicherns ist alles gesperrt. */
  const handgriff = useCallback(
    (tun: (a: Arbeit) => Arbeit) => {
      const s = stand.current;
      if (!s || laeuft.current) return;
      setErgebnis(null);
      setzen(s.daten, tun(s.arbeit));
    },
    [setzen],
  );

  const speichern = useCallback(async (): Promise<boolean> => {
    const s = stand.current;
    if (!s || laeuft.current) return false;
    if (offene(s.arbeit).anzahl === 0) return true;
    laeuft.current = true;
    // Was gerade im Hintergrund gelesen wird, ist gleich veraltet.
    lesenNr.current++;
    setSpeichert(true);
    setErgebnis(null);
    try {
      const a = await einteilungSpeichern(s.arbeit, einteilungPort(veranstaltung, feld), starten());
      const alles =
        a.fehler === null &&
        a.personenStoesse.length === 0 &&
        a.blockStoesse.length === 0 &&
        offene(a.arbeit).anzahl === 0;
      setzen(s.daten, a.arbeit);
      await neuLesen(true);
      if (a.gespeichert > 0) gespeichertRef.current?.();
      setErgebnis({
        alles,
        gespeichert: a.gespeichert,
        weg: a.weg.map((id) => namen.current.get(id) ?? 'Jemand'),
        nichtGeloescht: a.nichtGeloescht,
        fehler: a.fehler,
        stoesse: a.personenStoesse,
        blockStoesse: a.blockStoesse,
      });
      return alles;
    } catch (e) {
      setErgebnis({
        alles: false,
        gespeichert: 0,
        weg: [],
        nichtGeloescht: [],
        fehler: e,
        stoesse: [],
        blockStoesse: [],
      });
      return false;
    } finally {
      laeuft.current = false;
      setSpeichert(false);
    }
  }, [veranstaltung, feld, starten, setzen, neuLesen]);

  /** Die Antwort aus dem Fenster „Inzwischen anders eingeteilt“; ist danach etwas offen, wird gleich gespeichert. */
  const entscheiden = useCallback(
    async (meine: {
      personen: ReadonlySet<number>;
      /** Stellen in `blockStoesse`. */
      bloecke: ReadonlySet<number>;
    }): Promise<boolean> => {
      const s = stand.current;
      if (!s || !ergebnis) return false;
      const arbeit = stoesseEntscheiden(s.arbeit, ergebnis.stoesse, ergebnis.blockStoesse, meine);
      const rest = offene(arbeit).anzahl;
      setErgebnis({
        ...ergebnis,
        stoesse: [],
        blockStoesse: [],
        alles: !rest && ergebnis.fehler === null,
      });
      setzen(s.daten, arbeit);
      return rest ? speichern() : ergebnis.fehler === null;
    },
    [ergebnis, setzen, speichern],
  );

  return {
    zustand,
    ergebnis,
    speichert,
    anzeige,
    anhalten,
    nameVon: (id: number) => namen.current.get(id) ?? 'Jemand',
    nochmal: () => setVersuch((v) => v + 1),
    aendern: (neu: EinteilungsStand) => handgriff((a) => aendernKern(a, neu)),
    rueckgaengig: () => handgriff(rueckgaengigKern),
    verwerfen: () => handgriff(verwerfenKern),
    speichern,
    entscheiden,
  };
}
