import { useState } from 'react';
import { fehlerMeldung } from '@ui/ct/fehlerMeldung';
import { personOhneName } from '@shared/dienstplan/verantwortliche';
import { wortHinzufuegen } from '@shared/dienstplan/vorrang';
import { useLaden } from '@ui/ct/useLaden';
import type { Dienstgruppe } from '@shared/ct/dienstgruppen';
import {
  standardRegeln,
  zauberRegelnAus,
  type ZauberRegeln,
} from '@shared/dienstplan/zauberRegeln';
import type { ZauberRegelnStand } from '@shared/dienstplan/zauberRegelnSpeicher';
import {
  entwurfVon,
  regelnAusEntwurf,
  regelnGleich,
  type ZauberEntwurf,
  type ZauberFehler,
} from '@shared/dienstplan/zauberRegelnFormular';
import type { TeilErgebnis } from './useErinnerungsplan';
import { abfragenFehlerText } from './abfragenTexte';
import type { ZauberRegelnLader } from './ladeZauberRegeln';
import type { speichereZauberRegeln } from './ladeZauberRegeln';

/** Ein Mitglied einer Dienstgruppe – für „andere Werte“ beim Ziel je Person. */
export interface ZauberMitglied {
  id: number;
  name: string;
  /** Hat eine gespeicherte Abweichung, ist aber nicht (mehr) Mitglied der Dienstgruppe – die Zeile sagt es. */
  keinMitglied?: boolean;
}

/** Was der Abschnitt „Zauberstab“ von außen braucht. */
export interface ZauberAnschluss {
  lesen: ZauberRegelnLader;
  speichern: typeof speichereZauberRegeln;
  ich: { personId: number; name: string };
  /** Die Dienstgruppen, die man planen darf – dieselbe Liste wie bei den Erinnerungen. */
  gruppen: readonly Dienstgruppe[];
  /** „Heute“ in der Gemeinde (`JJJJ-MM-TT`, App: `heuteImKalender()`) – für „jetzt Okt–Dez, dann …“ und das Startjahr. */
  heute: string;
  /** Die Mitglieder der Dienstgruppe (ChurchTools-Gruppen ihrer Dienste). Ohne: nur die Werte für alle. */
  mitglieder?: (dienstgruppeId: number) => Promise<ZauberMitglied[]>;
  /**
   * Die Namen zu Personen-Nummern (App: `ladeNamen`) – für gespeicherte Abweichungen von Personen, die nicht (mehr) Mitglied
   * sind. Ohne, oder wenn es scheitert: „Person {Nummer}“ – die Liste bleibt benutzbar.
   */
  namen?: (ids: readonly number[]) => Promise<Map<number, string>>;
}

export const ZAUBER_UNLESBAR =
  'Die gespeicherten Zauberstab-Regeln lassen sich nicht lesen (vielleicht stammen sie aus einer neueren Fassung). Sie werden nicht überschrieben.';

/**
 * **Die Zauberstab-Regeln einer Dienstgruppe auf der Seite „Einstellungen“** (Z1-1): frisch lesen beim Öffnen und mit jeder
 * Gruppe, bearbeiten (Entwurf mit Feldtexten, `zauberRegelnFormular.ts`), speichern. Hausregeln wie `useErinnerungsplan`: ein
 * Lesefehler sperrt den Abschnitt, ein **unlesbarer** Wert wird nie überschrieben, bei einem Konflikt wird nichts
 * überschrieben und der neue Stand erscheint, nichts wird automatisch wiederholt. Ungültige Felder sperren das Speichern.
 * **Die Gruppe kommt von außen** (`gruppeVon`, EO-1: EINE Gruppenwahl für alle Dienstgruppen-Bereiche, `useGruppenWahl`); dort liegt
 * auch die Rückfrage bei einem Wechsel mit Ungespeichertem, danach wird mit `verwerfen` zurückgesetzt.
 *
 * **Das getippte, noch nicht übernommene Stichwort** („Wichtige Termine zuerst“) liegt hier und nicht im Abschnitt: Der
 * Abschnitt verschwindet beim Wechsel der Unterseite, und ein `onBlur` feuert dabei nicht (weder bei „Zurück“ im Browser noch
 * beim Entfernen des Felds) – so ginge die Eingabe still verloren. Der Abschnitt übernimmt es beim Verlassen (`wortDazu`).
 */
export function useZauberRegeln(a: ZauberAnschluss | undefined, gruppeVon: number | null) {
  const gruppen = a?.gruppen ?? [];
  const [bearb, setBearb] = useState<{ fuer: ZauberRegelnStand; wert: ZauberEntwurf } | null>(null);
  const [neuesWort, setNeuesWortRoh] = useState('');
  const [wortFehler, setWortFehler] = useState<string | null>(null);

  const lesen = a?.lesen;
  const gruppe = gruppen.find((g) => g.id === gruppeVon) ?? null;
  const gruppeId = gruppe?.id ?? null;
  const { stand, neu, setze } = useLaden<ZauberRegelnStand>(
    () => (lesen && gruppeId !== null ? lesen(gruppeId) : null),
    [lesen, gruppeId],
  );
  const lese = stand.art === 'fertig' ? stand.daten : null;
  const lesefehler =
    stand.art === 'fehler'
      ? stand.fehler.text
      : lese?.fehler
        ? abfragenFehlerText(lese.fehler, true)
        : null;
  const schreibbar = lese !== null && lese.fehler === null && !lese.unlesbar;

  const mitgliederFn = a?.mitglieder;
  const mitglieder = useLaden<ZauberMitglied[]>(
    () => (mitgliederFn && gruppeId !== null ? mitgliederFn(gruppeId) : null),
    [mitgliederFn, gruppeId],
  );

  // Abweichungen von Personen, die nicht unter den Mitgliedern stehen, bleiben sichtbar und zurücksetzbar („nicht in der
  // Gruppe“). Maßgeblich ist der gespeicherte Stand: Die Zeile bleibt, bis gespeichert ist. Erst wenn die Mitglieder da sind –
  // vorher oder ohne sie ließe sich nicht sagen, wer „fehlt“.
  const bekannt = mitglieder.stand.art === 'fertig' ? mitglieder.stand.daten : null;
  const fremdeIds =
    bekannt && lese
      ? Object.keys(lese.inhalt.ziel.personen)
          .map(Number)
          .filter((id) => !bekannt.some((m) => m.id === id))
          .sort((x, y) => x - y)
      : [];
  const namenFn = a?.namen;
  const fremdeSchluessel = fremdeIds.join(',');
  const fremdeNamen = useLaden<Map<number, string>>(
    () => (namenFn && fremdeIds.length > 0 ? namenFn(fremdeIds) : null),
    // `fremdeIds` ist durch den Schlüssel abgedeckt.
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [namenFn, fremdeSchluessel],
  );
  const namenMap = fremdeNamen.stand.art === 'fertig' ? fremdeNamen.stand.daten : null;
  const alle: ZauberMitglied[] | null = bekannt && [
    ...bekannt,
    ...fremdeIds.map((id) => ({
      id,
      name: namenMap?.get(id) ?? personOhneName(id),
      keinMitglied: true,
    })),
  ];

  const entwurf: ZauberEntwurf | null = lese
    ? bearb?.fuer === lese
      ? bearb.wert
      : entwurfVon(lese.inhalt, a ? Number(a.heute.slice(0, 4)) : undefined)
    : null;
  const geprueft = entwurf ? regelnAusEntwurf(entwurf) : null;
  const fehler: ZauberFehler = geprueft?.fehler ?? {};
  const fehlerAnzahl = Object.keys(fehler).length;
  const geaendert =
    schreibbar &&
    geprueft !== null &&
    (fehlerAnzahl > 0 || !regelnGleich(geprueft.regeln, lese.inhalt));

  const setEntwurf = (wert: ZauberEntwurf) => {
    if (lese) setBearb({ fuer: lese, wert });
  };
  const verwerfen = () => {
    setBearb(null);
    setNeuesWortRoh('');
    setWortFehler(null);
  };

  /** Nimmt das getippte Stichwort in die Liste auf – bei einem Fehler bleibt es stehen, der Satz dazu steht in `wortFehler`. */
  const wortDazu = () => {
    if (!entwurf || neuesWort.trim() === '') return;
    const r = wortHinzufuegen(entwurf.woerter, neuesWort);
    if ('fehler' in r) {
      setWortFehler(r.fehler);
      return;
    }
    setWortFehler(null);
    setNeuesWortRoh('');
    setEntwurf({ ...entwurf, woerter: r.woerter });
  };

  /** Speichert die Regeln, wenn sich etwas geändert hat – ein Versuch, nie automatisch wiederholt. */
  const speichern = async (): Promise<TeilErgebnis> => {
    if (!a || !gruppe || !lese || !schreibbar || !geprueft || !geaendert) return { art: 'nichts' };
    if (fehlerAnzahl > 0)
      return { art: 'fehler', text: 'Bitte erst die markierten Felder prüfen.' };
    const wunsch: ZauberRegeln = geprueft.regeln;
    try {
      const r = await a.speichern(gruppe.id, wunsch, a.ich, lese.gespeichert?.version ?? null);
      if (r.ok) {
        if (r.daten)
          setze({ inhalt: r.daten.inhalt, gespeichert: r.daten, unlesbar: false, fehler: null });
        else neu();
        setBearb(null);
        return { art: 'ok' };
      }
      if (r.grund === 'konflikt') {
        if (r.jetzt === undefined) {
          neu();
          return {
            art: 'fehler',
            text: 'Ein anderer hat das inzwischen geändert – nichts überschrieben. Bitte neu ansehen.',
          };
        }
        const jetzt = r.jetzt;
        const inhalt = jetzt ? zauberRegelnAus(jetzt.inhalt) : null;
        // Steht schon genau das da, was gewünscht war (ein früherer Versuch kam doch an): fertig.
        if (jetzt && inhalt && regelnGleich(inhalt, wunsch)) {
          setze({ inhalt, gespeichert: { ...jetzt, inhalt }, unlesbar: false, fehler: null });
          setBearb(null);
          return { art: 'ok' };
        }
        setze(
          jetzt === null
            ? { inhalt: standardRegeln(), gespeichert: null, unlesbar: false, fehler: null }
            : inhalt
              ? { inhalt, gespeichert: { ...jetzt, inhalt }, unlesbar: false, fehler: null }
              : {
                  inhalt: standardRegeln(),
                  gespeichert: { ...jetzt, inhalt: standardRegeln() },
                  unlesbar: true,
                  fehler: null,
                },
        );
        setBearb(null);
        return {
          art: 'fehler',
          text: `${jetzt?.von.name ?? 'Ein anderer'} hat das inzwischen geändert – nichts überschrieben. Hier steht jetzt der neue Stand.`,
        };
      }
      return { art: 'fehler', text: abfragenFehlerText(r.grund, false) };
    } catch (e) {
      return { art: 'fehler', text: fehlerMeldung(e).text };
    }
  };

  return {
    gruppen,
    gruppe,
    laedt: stand.art === 'laedt',
    lesefehler,
    unlesbarText: lese?.unlesbar ? ZAUBER_UNLESBAR : null,
    neuLesen: neu,
    schreibbar,
    entwurf,
    setEntwurf,
    fehler,
    fehlerAnzahl,
    geaendert,
    verwerfen,
    neuesWort,
    setNeuesWort: (t: string) => {
      setNeuesWortRoh(t);
      setWortFehler(null);
    },
    wortFehler,
    wortDazu,
    /** Ein Stichwort ist entfernt worden: ein alter Fehler zum Eintippen gilt nicht mehr. */
    wortFehlerLoeschen: () => setWortFehler(null),
    speichern,
    heute: a?.heute ?? '',
    mitglieder: alle,
    mitgliederLaedt: mitglieder.stand.art === 'laedt' && mitgliederFn !== undefined,
    mitgliederFehler: mitglieder.stand.art === 'fehler',
    mitgliederNeu: mitglieder.neu,
    mitgliederMoeglich: mitgliederFn !== undefined,
  };
}

export type ZauberRegelnZustand = ReturnType<typeof useZauberRegeln>;
