import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useSyncExternalStore,
  type MutableRefObject,
} from 'react';
import type { LivePunkt } from '@shared/ct/liveAgenda';
import { liveSchalten, liveStand, liveTermin } from '../services/liveMitschalten';
import {
  liedZuLive,
  liveBand,
  punkteDerSeiten,
  stelleFuer,
  stelleImFormat,
  stelleNachUmbau,
  weiterSchritt,
  type BlattStelle,
} from '../utils/liveBlatt';
import type { SeitenHerkunft } from '../utils/seiteNachUmbau';
import { liveSteuerungFuer, type LiveDienst, type LiveZustand } from '../utils/liveSteuerung';
import { useLatestRef } from './useLatestRef';

/** Was das Liedblatt über den Termin wissen muss – nur aus einem Ablauf heraus, ein einzelnes Lied hat kein „Live“. */
export interface LiveAngaben {
  eventId: number;
  /** Zu jedem Lied des Hefts die ID seines Ablaufpunkts, in derselben Reihenfolge – wie der Ablauf JETZT ist. */
  punkte: readonly number[];
  /** Fingerabdruck des Ablaufs in ChurchTools: Ändert er sich, werden die Punkte neu geholt. */
  ablauf: string;
  /** Nur für Demo und Tests. */
  dienst?: LiveDienst;
}

const DIENST: LiveDienst = { liveTermin, liveStand, liveSchalten };
const RUHE: LiveZustand = {
  an: false,
  termin: null,
  stand: null,
  verbunden: true,
  meldung: null,
  rueck: null,
};
const NICHTS = () => () => {};

interface Args {
  /** `undefined`: kein Ablauf, oder in den Einstellungen aus. */
  live: LiveAngaben | undefined;
  /** Welches Lied auf welcher Seite steht. */
  owners: readonly SeitenHerkunft[];
  /** Zu jedem Lied, wie es auf den Seiten STEHT, die ID seines Ablaufpunkts (`useHeftSeiten`) – auch ohne „Live“. */
  punkteJeLied: readonly number[] | undefined;
  /** Zählt das Blättern von Hand (`useChartNavigation`). */
  zug: number;
  pageIdx: number;
  activeIdx: number;
  maxLeft: number;
  zeigeStelle: (links: number, aktiv: number, mensch?: boolean) => void;
  /** Die gerade sichtbaren Lieder (Stelle im Heft) und das gewählte. */
  sichtbar: ReadonlySet<number>;
  gewaehlt: number;
  scrollen: boolean;
  /** Beim Anmerken und im Editor schaltet Live nicht. */
  gesperrt: boolean;
  /** Hier legt der Hook ab, was vor jedem Blättern gefragt wird (`useChartNavigation`). */
  vorDemBlaettern: MutableRefObject<((richtung: 1 | -1) => boolean) | null>;
}

/**
 * **„Live“ im Liedblatt** (LK2): verbindet die Lage der Seiten mit der Steuerung (`liveSteuerung`). Regeln stehen in `liveBlatt`
 * und im Kern, Netz und Reihenfolge in der Steuerung – hier wird nur verdrahtet.
 */
export function useLiveBlatt({
  live,
  owners,
  punkteJeLied: punkte,
  pageIdx,
  activeIdx,
  maxLeft,
  zug,
  zeigeStelle,
  sichtbar,
  gewaehlt,
  scrollen,
  gesperrt,
  vorDemBlaettern,
}: Args) {
  const eventId = live?.eventId;
  const dienst = live?.dienst ?? DIENST;
  const steuerung = useMemo(
    () => (eventId === undefined ? null : liveSteuerungFuer(eventId, dienst)),
    [eventId, dienst],
  );
  const zustand = useSyncExternalStore(
    steuerung?.abonnieren ?? NICHTS,
    steuerung?.lesen ?? (() => RUHE),
  );

  const ablauf = live?.ablauf ?? '';
  useEffect(() => {
    return steuerung?.verfolgen();
  }, [steuerung]);
  useEffect(() => {
    void steuerung?.laden(ablauf);
  }, [steuerung, ablauf]);

  const liste = zustand.termin?.darf ? zustand.termin.liste : null;
  const punktJeSeite = punkteDerSeiten(owners, punkte);
  const mitBlatt = new Set(punktJeSeite);
  const lage = { links: pageIdx, aktiv: activeIdx, maxLinks: maxLeft, punktJeSeite };
  const sicht = zustand.an ? (steuerung?.sicht() ?? null) : null;

  const zeige = (id: number | null, mensch = true) => {
    const s = id === null ? null : stelleFuer(lage, id, scrollen);
    if (s && (s.links !== pageIdx || s.aktiv !== activeIdx)) zeigeStelle(s.links, s.aktiv, mensch);
  };

  /** Live stellen; `zeigen`: das Blatt geht mit – auf dieses Lied, sonst auf das, das zum neuen Stand gehört. */
  const schalte = (ziel: LivePunkt, zeigen: false | number | 'passend') => {
    if (!steuerung || !liste || gesperrt) return;
    const vorher = { links: pageIdx, aktiv: activeIdx };
    const id =
      zeigen === 'passend'
        ? liedZuLive(liste, { art: 'laeuft', jetzt: ziel, dazu: [ziel.id], weiter: null }, mitBlatt)
        : zeigen;
    const nachher = id === false || id === null ? null : stelleFuer(lage, id, scrollen);
    const bewegt =
      nachher !== null && (nachher.links !== vorher.links || nachher.aktiv !== vorher.aktiv);
    steuerung.schalte(ziel, bewegt ? { vorher, nachher } : null);
    if (bewegt) zeigeStelle(nachher.links, nachher.aktiv);
  };

  const imFormat = (s: BlattStelle) => stelleImFormat(s, owners.length, maxLeft);
  const zurueck = () => {
    const s = steuerung?.zurueck();
    // Hochkant steht nur EINE Seite da: die des gewählten Lieds, nicht die linke von damals.
    const hochkant = maxLeft >= owners.length - 1;
    if (s) zeigeStelle(hochkant ? s.aktiv : s.links, s.aktiv);
  };

  // „Nochmal“ gilt nur, solange das Blatt dort steht. Beim Öffnen zählt es als bewegt: Es ist womöglich ein anderes Lied.
  const gemeldeterZug = useRef<number | null>(null);
  useEffect(() => {
    const anzahl = gemeldeterZug.current === null ? 1 : zug - gemeldeterZug.current;
    gemeldeterZug.current = zug;
    if (anzahl > 0) steuerung?.geblaettert(anzahl);
  }, [zug, steuerung]);

  // Ein Neuaufbau der Seiten (Schriftgröße, Abgleich, Datei) ändert die Nummern, nicht die Stellen: „Rückgängig“ und das
  // Zurückwischen merken sich Nummern und werden deshalb mitgezogen.
  const vorigeOwners = useRef(owners);
  useLayoutEffect(() => {
    const alt = vorigeOwners.current;
    if (alt === owners || owners.length === 0) return;
    vorigeOwners.current = owners;
    steuerung?.blattUmrechnen((s) => stelleNachUmbau(s, alt, owners, maxLeft));
  }, [owners, maxLeft, steuerung]);

  // ── Blättern: der eine Weg für Wisch, Pfeil und Pedal ──
  const blaetternZaehlt = zustand.an && !scrollen && !gesperrt;
  const naechster = blaetternZaehlt && sicht && liste ? weiterSchritt(lage, liste, sicht) : null;
  const nachher = zustand.rueck?.blatt ? imFormat(zustand.rueck.blatt.nachher) : null;
  const anDerStelleNachher = nachher?.links === pageIdx && nachher.aktiv === activeIdx;
  const zurueckNimmtMit = blaetternZaehlt && anDerStelleNachher;
  vorDemBlaettern.current = blaetternZaehlt
    ? (richtung) => {
        if (richtung === -1) {
          if (!zurueckNimmtMit) return false;
          zurueck();
          return true;
        }
        if (naechster?.ziel)
          steuerung?.schalte(naechster.ziel, {
            vorher: { links: pageIdx, aktiv: activeIdx },
            nachher: naechster.nach,
          });
        // Schaltet am Ende nichts (Gebet läuft, noch kein Stand), gilt die Regel des Blatts: „Weiter“ wählt das rechte Lied.
        if (pageIdx < maxLeft || !naechster) return false;
        zeigeStelle(naechster.nach.links, naechster.nach.aktiv);
        return true;
      }
    : null;

  // ── Beim Einschalten springt das Blatt einmal zum laufenden Lied ──
  // Gemerkt wird der Zählerstand beim Einschalten: Wurde seitdem von Hand geblättert, springt nichts mehr – ein
  // Neuaufbau der Seiten dagegen ändert nur Nummern.
  const springen = useRef<number | null>(null);
  const zugJetzt = useLatestRef(zug);
  const umschalten = useCallback(() => {
    if (!steuerung) return;
    const an = !steuerung.lesen().an;
    springen.current = an ? zugJetzt.current : null;
    steuerung.schalteAn(an);
  }, [steuerung, zugJetzt]);
  const springe = useLatestRef(() => {
    if (!sicht || !liste) return;
    const seit = springen.current;
    springen.current = null;
    // Kommt der erste Stand spät und wurde schon geblättert, bleibt das Blatt, wo es ist – nie mitten im Lied weg.
    if (seit !== zug || scrollen || sicht.art !== 'laeuft') return;
    zeige(liedZuLive(liste, sicht, mitBlatt), false);
  });
  useEffect(() => {
    if (springen.current !== null) springe.current();
  }, [zustand.stand, springe]);

  const band =
    sicht && liste
      ? liveBand({
          liste,
          sicht,
          mitBlatt,
          scrollen,
          sichtbar: new Set([...sichtbar].map((i) => punkte?.[i] ?? -1)),
          gewaehlt: punkte?.[gewaehlt] ?? -1,
        })
      : null;

  return {
    /** Gibt es den Knopf „Live“? Nur, wer hier steuern darf. */
    zeigen: liste !== null,
    an: zustand.an,
    scrollen,
    umschalten,
    /** Der Stand ist bekannt und frisch – erst dann schaltet Blättern wirklich mit (roter Punkt). */
    verbunden: zustand.verbunden && !!zustand.stand,
    band,
    /** Die Punkte für Menü und Fußleiste – ohne Weggelassenes. */
    punkte: liste?.filter((p) => !p.weggelassen) ?? [],
    sicht,
    /** Läuft gerade ein Lied, das ein Blatt hat? (Sonst steht das Band da.) */
    laeuftLied: sicht?.dazu.some((id) => mitBlatt.has(id)) ?? false,
    /** Punkt des gewählten Lieds. */
    gewaehlterPunkt: punkte?.[gewaehlt] ?? null,
    /** Wohin das nächste „Weiter“ Live schaltet; `null` = nur das Blatt. */
    danach: naechster?.ziel ?? null,
    /** Am Ende des Hefts: Geht „Weiter“ trotzdem? */
    weiterAmEnde: pageIdx >= maxLeft && naechster !== null,
    zurueckNimmtMit,
    meldung: zustand.meldung,
    schalte,
    zurueck,
    zeige,
    zumLaufenden: () => zeige(sicht && liste ? liedZuLive(liste, sicht, mitBlatt) : null),
    nochmal: () => steuerung?.nochmal(),
    meldungSchliessen: () => steuerung?.meldungSchliessen(),
  };
}

export type LiveBlatt = ReturnType<typeof useLiveBlatt>;
