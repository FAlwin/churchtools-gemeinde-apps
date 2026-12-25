import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { BodyPortal } from '@ui/fenster/BodyPortal';
import { Icon } from '@ui/icons/icons';
import { KopfKnopf } from '@ui/bedienung/KopfKnopf';
import { NachbarKnopf } from '@ui/ablauf/NachbarKnopf';
import { TextKnopf } from '@ui/bedienung/TextKnopf';
import { MehrMenue } from '@ui/bedienung/MehrMenue';
import { Etikett } from '@ui/bedienung/Etikett';
import { KlickZeile } from '@ui/bedienung/KlickZeile';
import { ZeilenKnopf } from '@ui/bedienung/ZeilenKnopf';
import { HANDY_BREITE, useMedienAbfrage } from '@ui/bedienung/useMedienAbfrage';
import type { Option } from '@ui/bedienung/OptionWaehlen';
import { ConfirmDialog } from '@ui/fenster/ConfirmDialog';
import { FensterImBody } from '@ui/fenster/fensterImBody';
import { useVollbild } from '@ui/bedienung/useVollbild';
import { useWakeLock } from '@ui/bedienung/useWakeLock';
import { itemLabel, zustaendigeText, type AblaufZeile } from '@shared/ct/ablaufZeile';
import { tagKurz } from '@shared/ct/datum';
import {
  kontoText,
  kontoWort,
  liveLage,
  liveListe,
  restText,
  darfLiveSteuernMit,
  ringLaenge,
  stelleNachziehen,
  weiterZiel,
  zurueckZiel,
  zusatzZiel,
  type LiveGrund,
  type LivePunkt,
  type LiveStand,
  type LiveZiel,
} from '@shared/ct/liveAgenda';
import type { PunktBeginn, PunktDauer } from '@shared/ct/liveVerlauf';
import { abweichungen, dauerJePunkt, resetWechsel, warumPunkte } from '@shared/ct/liveVerlauf';
import { liveSicht } from '@shared/ct/liveSicht';
import { dauerTextAus, infosAus, liveZeilen } from '@shared/ct/liveZeilen';
import { wechselLageAus, wechselSchreiben } from '@shared/ct/liveKlick';
import { tagAusIso, uhrText } from '@shared/ct/zeit';
import type { CtAgenda, CtAgendaItem } from '@shared/ct/typen';
import type { InfoGruppe } from '@shared/types/index';
import { ladeAblauf } from './ladeBeiwerk';
import type { EinstellungenStand } from '@shared/dienstplan/liveEinstellungen';
import { ladeLive, schreibeLive } from './ladeLive';
import { ladeVerlauf, schreibeKorrekturen, schreibeVerlauf } from './ladeVerlauf';
import { DauerNachtragen } from './DauerNachtragen';
import { useMeineAnzeige } from './meineAnzeige';
import { useLiveEinstellungen } from './useBetriebsart';
import { useLive } from './useLive';
import { useVerlauf } from './useVerlauf';
import styles from './LiveAnsicht.module.scss';

/** Uhrzeit eines Zeitpunkts (ms) in der Zeitzone der Gemeinde: „10:08“. */
const uhrzeit = (ms: number, zeitzone: string) => uhrText(new Date(ms), zeitzone);

/** Was über der Ansicht steht, wenn ChurchTools nicht wie erwartet antwortet. */
function fehlerText(grund: LiveGrund, standVon: string | null): string {
  switch (grund) {
    case 'voruebergehend':
      return standVon
        ? `Keine Verbindung – Stand von ${standVon} Uhr. Wird wieder versucht.`
        : 'ChurchTools antwortet gerade nicht – „Jetzt“ folgt bis dahin der Uhr. Wird wieder versucht.';
    case 'abgemeldet':
      return 'Du bist bei ChurchTools abgemeldet. Bitte neu anmelden und „Live“ wieder öffnen.';
    case 'kein-recht':
      return 'ChurchTools lässt dich die Live-Agenda dieses Termins nicht sehen.';
    case 'unlesbar':
    case 'nicht-angekommen':
      return 'ChurchTools antwortet anders als erwartet – „Live“ geht gerade nicht.';
  }
}

/** Was neben den Steuerknöpfen steht, wenn das Schalten nicht geklappt hat. */
function steuerFehlerText(grund: LiveGrund): string {
  switch (grund) {
    case 'nicht-angekommen':
      return 'Nicht übernommen – vermutlich hat gerade jemand anderes geschaltet. Der aktuelle Stand wird geladen.';
    case 'voruebergehend':
      return 'Nicht gespeichert – ChurchTools antwortet gerade nicht. Bitte noch einmal tippen.';
    case 'abgemeldet':
      return 'Du bist bei ChurchTools abgemeldet. Bitte neu anmelden und „Live“ wieder öffnen.';
    case 'kein-recht':
      return 'ChurchTools hat das Schalten abgelehnt.';
    case 'unlesbar':
      return 'ChurchTools antwortet anders als erwartet – Schalten geht gerade nicht.';
  }
}

/** **±** neben der Dauer: grün gespart, rot überzogen; nicht gemessen „–“ (wie im Rückblick). */
function PlusMinus({ dauer: d }: { dauer: PunktDauer | undefined }) {
  if (d?.art === 'gelaufen' && !d.gemessen)
    return (
      <span className={styles.delta} aria-label="nicht gemessen">
        –
      </span>
    );
  if (d?.art !== 'gelaufen' || d.pm === null) return <span className={styles.delta} />;
  return (
    <span
      className={`${styles.delta}${d.pm > 0 ? ` ${styles.deltaPlus}` : d.pm < 0 ? ` ${styles.deltaMinus}` : ''}`}
      aria-label={`Plus/Minus ${kontoText(d.pm)}`}
    >
      {kontoText(d.pm)}
    </span>
  );
}

/**
 * Die zweite Zeit unter der geplanten (`beginnJePunkt`): tatsächlich begonnen als Uhrzeit, voraussichtlich in normaler Stärke mit „≈“.
 * Rot = später als geplant, grün = früher (wie beim Zeitkonto); die Richtung steht auch im Vorlesetext.
 * Gleiche Anzeige wie der Plan (Zeiten mit Sekunden) = keine Zeile.
 */
function ZweiteZeit({
  beginn,
  plan,
  zeitzone,
}: {
  beginn: PunktBeginn | undefined;
  plan: string;
  zeitzone: string;
}) {
  if (!beginn) return null;
  const zeit = uhrzeit(beginn.ms, zeitzone);
  if (zeit === plan) return null;
  const voraus = beginn.art === 'voraussichtlich';
  const spaeter = beginn.richtung === 'spaeter';
  const klassen = [styles.zeitZwei, spaeter ? styles.spaeter : styles.frueher];
  if (voraus) klassen.push(styles.voraus);
  return (
    <span className={klassen.join(' ')}>
      <span aria-hidden="true">{voraus ? `≈${zeit}` : zeit}</span>
      <span className={styles.vorleser}>
        {voraus ? `voraussichtlich ${zeit}` : `begonnen um ${zeit}`}
        {spaeter ? ', später als geplant' : ', früher als geplant'}
      </span>
    </span>
  );
}

type Schalten = 'weiter' | 'zurueck' | 'plus' | 'minus';

/** Wie lange der Hinweis „Fehlklick nicht gezählt“ unten steht (A19). */
export const FEHLKLICK_HINWEIS_MS = 5_000;

/**
 * **„Live“ zum Folgen** (Bauplan E6b-2 L2, Entwurf `e6b-2-live.html` Variante A, Alwin 02.11.2026): der Live-Stand von
 * ChurchTools – derselbe wie in dessen „Live-Agenda“ – im Aufbau der Live-Agenda, aber im Look der App: **Jetzt** mit
 * Zuständigen und den Infos der unter „Spalten“ gewählten Gruppen, **Dann**, der Kreis mit der Restzeit, die
 * Abweichung in Worten und darunter der ganze Ablauf mit erledigten Punkten. Nachgefragt wird alle 2,5 s
 * (`useLive`); die Regeln stehen in `shared/ct/liveAgenda.ts`. Solange niemand gestartet hat, folgt „Jetzt“ der Uhr.
 * Bildschirm bleibt an; Vollbild, wo der Browser es kann.
 *
 * **Live-Ansicht 2, Anzeige** (L4-1, Alwin 23.11.2026): Titel haben in der Liste Vorrang vor den Namen (die brechen um, am
 * Handy stehen sie unter dem Titel); Überschriften als leise Bänder und die Linie „Beginn“ an der Grenze `isBeforeEvent` –
 * nur in der Anzeige, gezählt wird weiter exakt wie in ChurchTools (`liveListe`, T6); die Steuerknöpfe stehen als Leiste
 * unten wie „Davor / Danach“ der Punkt-Ansicht (A11); `infoGruppen` sind schon die richtigen (A16, `liveInfoGruppen`).
 *
 * **Betriebsart + Zeitkonto** (L4-2, Alwin 23.11.2026): Wie lange „Jetzt“ ohne Klick der Uhr folgt, stellen die Planer unter
 * „Einstellungen“ ein (`useBetriebsart`, Standard: bis Beginn nach der Uhr, ab Beginn klicken); das **Zeitkonto** (+ grün =
 * gespart, − rot = Rückstand) ersetzt das alte „Gesamt“. Beides rechnet `liveLage` – diese Datei zeigt nur an.
 *
 * **Tatsächliche und voraussichtliche Zeit** (Alwin 25.12.2026): Unter der geplanten Uhrzeit steht klein, wann der Punkt
 * wirklich begonnen hat bzw. voraussichtlich beginnt – nur ab 1 Minute Abweichung, gerechnet in `beginnJePunkt`.
 *
 * **Live-Verlauf** (L4-3, Alwin 23.11.2026): Die Wechsel der Live-Agenda hält `useVerlauf` je Termin fest (klickendes Gerät schreibt, ein
 * offenes Gerät mit Steuer-Recht trägt nach, gleicher `switchdate` = kein Doppel); daraus rechnet `shared/ct/liveVerlauf.ts` das ± je
 * erledigtem Punkt, „Ende voraussichtlich“, „Warum“ und den **Fehlklick** (A19: zurück auf einen Punkt, alles dazwischen unter 30 s →
 * der Punkt läuft mit seiner alten Zeit weiter; unten ca. 5 s der Hinweis mit „Neu starten“). Die Anzeige rechnet nichts nach – mit dem
 * wirksamen Stand (`wirksamerStand`) rechnet `liveLage`, geschrieben wird der rohe Stand von ChurchTools.
 *
 * **Start nur am Termintag, Zurücksetzen** (Alwin 03.12.2026, nach dem 29.11.: am Donnerstag gestartet, nie beendet): „Starten“ gibt es erst
 * ab 0:00 Uhr (Ortszeit der Gemeinde) des Termintags – davor steht „Starten ab …“ (nur hier; CT-App und CT-Web starten jederzeit; läuft
 * Live schon, sperrt nichts). Wer steuern darf, kann Live im „⋯“-Menü **zurücksetzen** (Stelle 0 in CT, im Verlauf ein Wechsel mit
 * `reset`); hat Live in CT schon vor dem Termintag begonnen, steht oben der Hinweis mit demselben Zurücksetzen. Was als „nicht
 * gemessen“ zählt (vor dem Termintag, überlang, durchgeklickt), rechnet `laeufeAus` – hier bekommt es nur den Termintag und die Liste.
 *
 * **Steuern** (L3, Alwin 02.11.2026: „genau wie ChurchTools“): Wer an diesem Termin in einem Dienst mit „Live-Agenda
 * steuern“ eingeteilt ist (`steuern`) – und seit 21.12.2026, solange die Einstellung es erlaubt, Leitungen und Verantwortliche
 * (`leitung`, `darfLiveSteuernMit`) –, bekommt ‹ Zurück, Weiter ›, −1/+1 Min bzw. „Starten“ – ChurchTools selbst prüft
 * beim Speichern nichts. Vor jedem Schalten wird der Ablauf frisch gelesen: Hat er sich geändert, wird die Stelle
 * erst nachgezogen (`stelleNachziehen`), sonst schaltete man vom falschen Punkt aus weiter. Geschrieben wird über den
 * Kern (nachlesen inklusive); der neue Stand steht sofort da.
 *
 * **Dauer nachtragen** (Alwin 21.12.2026, Entwurf `live-dauer-nachtragen.html`): Wer steuern darf, schaltet über „⋯“ einen Modus
 * ein – oben ein Band mit „Fertig“, erledigte Punkte bekommen einen Stift und öffnen das Fenster (`DauerNachtragen`); Weiter,
 * Zurück und ±1 Min ruhen solange. Die Regel („die Punkte davor rücken“) steht in `laeufeAus`; die Korrekturen hält
 * `useVerlauf`. Zeitkonto, Restzeit und „Ende voraussichtlich“ ändern sich dadurch nicht.
 */
export function LiveAnsicht({
  titel,
  tag,
  beginn,
  terminId,
  agendaId,
  items,
  zeilen,
  infoGruppen,
  zeitzone,
  onSchliessen,
  steuern: eingeteilt = false,
  leitung = false,
  ppBand,
  onAblauf,
  lesen = ladeLive,
  schreiben = schreibeLive,
  ablaufLesen = ladeAblauf,
  betriebsartLesen,
  verlaufLesen = ladeVerlauf,
  verlaufSchreiben = schreibeVerlauf,
  korrekturenSchreiben = schreibeKorrekturen,
}: {
  titel: string;
  /** Tag des Termins (`JJJJ-MM-TT`, Gemeinde-Zeit). */
  tag: string;
  /** „10:00“. */
  beginn: string;
  terminId: number;
  /** Die ID des Ablaufs – ChurchTools will sie beim Lesen (`agenda_id`). */
  agendaId: number;
  /** Die Punkte wie von ChurchTools – daraus die Liste mit derselben Zählung wie dort (`liveListe`). */
  items: readonly CtAgendaItem[];
  /** Dieselben Punkte als Zeilen – für Zuständige, Lied und Infos. */
  zeilen: readonly AblaufZeile[];
  infoGruppen: readonly InfoGruppe[];
  zeitzone: string;
  onSchliessen: () => void;
  /** Bin ich an diesem Termin zum Steuern eingeteilt (`darfLiveSteuern`)? */
  steuern?: boolean;
  /**
   * Darf ich ihn als Leitung steuern (`darfLiveLeiten`: Verantwortliche, Planer/Leitung eines steuernden Dienstes)? Gilt nur,
   * solange die Einstellung „Auch Leitungen und Verantwortliche“ an ist (`darfLiveSteuernMit`).
   */
  leitung?: boolean;
  /** Das Band „In ProPresenter aktualisieren“ (A17-3, `ProPresenterBand`) – steht unter der Kopfzeile. */
  ppBand?: ReactNode;
  /** Ein frisch gelesener, geänderter Ablauf (vor dem Schalten) – damit Liste und Termin-Ansicht ihn zeigen. */
  onAblauf?: (neu: CtAgenda) => void;
  /** Nur für Tests: woher der Stand kommt, wohin geschrieben wird, woher der Ablauf kommt. */
  lesen?: typeof ladeLive;
  schreiben?: typeof schreibeLive;
  ablaufLesen?: (terminId: number) => Promise<CtAgenda | null>;
  betriebsartLesen?: () => Promise<EinstellungenStand>;
  verlaufLesen?: typeof ladeVerlauf;
  verlaufSchreiben?: typeof schreibeVerlauf;
  korrekturenSchreiben?: typeof schreibeKorrekturen;
}) {
  const wurzel = useRef<HTMLDivElement>(null);
  const aktuell = useRef<HTMLLIElement>(null);
  /** Was scrollt: am Handy der ganze Rumpf („Jetzt“ scrollt mit), sonst nur die Liste. */
  const rumpfRef = useRef<HTMLDivElement>(null);
  const listeRef = useRef<HTMLDivElement>(null);
  /**
   * Der große Titel unter „Jetzt“ – ist er aus dem Bild, erscheint am Handy die feste Zeile. Als Zustand (Callback-Ref), damit
   * der Beobachter neu ansetzt, wenn die Überschrift neu entsteht.
   */
  const [jetztZiel, setJetztZiel] = useState<HTMLHeadingElement | null>(null);
  const festRef = useRef<HTMLDivElement>(null);
  const kopfRef = useRef<HTMLLIElement>(null);
  const vollbild = useVollbild(wurzel);
  const { umschalten: vollbildUmschalten } = vollbild;
  useWakeLock(true);
  const live = useLive(terminId, agendaId, lesen);
  const { betriebsart, leitungSteuert } = useLiveEinstellungen(betriebsartLesen);
  const steuern = darfLiveSteuernMit(eingeteilt, leitung, leitungSteuert);
  const anzeige = useMeineAnzeige();

  const liste = useMemo(() => liveListe(items, terminId), [items, terminId]);
  const [beschaeftigt, setBeschaeftigt] = useState(false);
  const [steuerFehler, setSteuerFehler] = useState<LiveGrund | null>(null);
  /** Der Fehlklick, der gerade als „nicht gezählt“ gemeldet ist: der Wechsel (Zeit + Stelle), den „Neu starten“ zurücknimmt. */
  const [fehlklick, setFehlklick] = useState<{ zeit: number; stelle: number } | null>(null);
  /** Der Modus „Dauer nachtragen“ und der Punkt, dessen Fenster offen ist. */
  const [nachtragen, setNachtragen] = useState(false);
  const [nachtragenPunkt, setNachtragenPunkt] = useState<LivePunkt | null>(null);
  // Wer steuern darf, hält die Wechsel fest (T4); alle anderen lesen nur.
  const verlauf = useVerlauf({
    terminId,
    liste,
    stand: live.stand,
    schreibenErlaubt: steuern,
    lesen: verlaufLesen,
    schreiben: verlaufSchreiben,
  });
  const zeileVon = useMemo(() => new Map(zeilen.map((z) => [z.id, z])), [zeilen]);
  /** Titel mit Lied („Lied – Treu“) – aus der Zeile, die auch der Ablauf zeigt. */
  const titelVon = (p: LivePunkt) => {
    const z = zeileVon.get(p.id);
    return z ? itemLabel(z) : p.title;
  };
  // Die ganze Rechnung (Termintag, Läufe, wirksamer Stand, Lage, Restzeit, Zeitkonto, Ende, Weiter/Zurück) steht in
  // `shared/ct/liveSicht.ts` – dieselbe für die Bühne (A17-4). Hier wird nur gezeigt; geschrieben wird der rohe Stand.
  const sicht = liveSicht({
    liste,
    stand: live.stand,
    verlauf: verlauf.verlauf,
    korrekturen: verlauf.korrekturen,
    betriebsart,
    jetzt: live.jetzt,
    versatz: live.versatz,
    tag,
    zeitzone,
    titel: titelVon,
  });
  const { termintag, laeufe, wirksam, jetzt, lage, laeuftInCt, startGesperrt, altStart } = sicht;
  const handy = useMedienAbfrage(HANDY_BREITE);
  const [zuruecksetzenFrage, setZuruecksetzenFrage] = useState(false);
  const altStartText =
    altStart === null
      ? null
      : `${tagKurz(tagAusIso(new Date(altStart).toISOString(), zeitzone))} ${uhrzeit(altStart, zeitzone)}`;

  /**
   * Schalten: Ablauf frisch lesen und die Stelle nachziehen, wenn er sich geändert hat; dann schreiben. Scheitert das
   * Lesen des Ablaufs, wird mit dem gezeigten weitergemacht – ein Aussetzer soll das Steuern nicht blockieren.
   */
  async function schalten(art: Schalten): Promise<void> {
    // Gegen doppeltes Tippen sperren die Knöpfe selbst (`disabled`) – eine Abfrage hier sähe noch den alten Zustand.
    setBeschaeftigt(true);
    setSteuerFehler(null);
    try {
      let punkte = liste;
      let lageSchalten = lage;
      let stand: LiveStand | null = live.stand;
      const wechselt = art === 'weiter' || art === 'zurueck';
      // Beim Wechsel zugleich den Verlauf frisch lesen: Die Fehlklick-Regel braucht ALLE bisherigen Wechsel (ein anderes
      // Gerät kann dazugeschrieben haben). Scheitert das Lesen, gilt der bekannte Verlauf.
      const [frisch, verlaufJetzt] = await Promise.all([
        ablaufLesen(terminId).catch(() => null),
        wechselt ? verlauf.frisch().catch(() => verlauf.verlauf) : Promise.resolve(verlauf.verlauf),
      ]);
      if (frisch) {
        const neu = liveListe(frisch.items, terminId);
        if (neu.map((p) => p.id).join() !== liste.map((p) => p.id).join()) {
          if (stand?.stelle)
            stand = { ...stand, stelle: stelleNachziehen(liste, neu, stand.stelle) };
          punkte = neu;
          // „Weiter“ nach der Uhr rechnet von der gezeigten Stelle aus – die gehört zur neuen Liste.
          lageSchalten = liveLage(neu, stand, Date.now() - live.versatz, betriebsart);
          onAblauf?.(frisch);
        }
      }
      const ziel: LiveZiel =
        art === 'weiter'
          ? weiterZiel(punkte, stand, lageSchalten)
          : art === 'zurueck'
            ? zurueckZiel(punkte, stand, lageSchalten)
            : stand
              ? zusatzZiel(stand, art === 'plus' ? 1 : -1)
              : { stelle: 0, zusatzSek: 0 };
      if (!wechselt) {
        const r = await schreiben(terminId, agendaId, ziel);
        if (!r.ok) {
          setSteuerFehler(r.grund);
          return;
        }
        live.uebernehmen(r.stand, Date.now());
        return;
      }
      // Festhalten, was geschaltet wurde (T4), samt Fehlklick-Ausgleich (A19/T9) – dieselbe Abfolge wie das Mitschalten
      // der ProPresenter-Brücke (`wechselSchreiben`, A17-2a).
      const w = await wechselSchreiben(
        (z) => schreiben(terminId, agendaId, z),
        ziel,
        wechselLageAus({ verlauf: verlaufJetzt, punkte, vorher: live.stand, termintag }),
      );
      if (!w.ok) {
        setSteuerFehler(w.grund);
        return;
      }
      setFehlklick(w.fehlklick);
      verlauf.notieren(w.neue);
      live.uebernehmen(w.stand, Date.now());
    } finally {
      setBeschaeftigt(false);
    }
  }

  /**
   * **„Zurücksetzen“** (Alwin 03.12.2026): Die Agenda steht wieder auf „nicht gestartet“ (Stelle 0, Zusatzzeit 0 in CT), im Verlauf steht
   * ein Wechsel auf Stelle 0 mit `reset` – alle bisherigen Wechsel zählen nicht mehr für ±, Rückblick und Ø. Scheitert das Schreiben
   * in CT, bleibt alles, wie es war (der Fehler steht neben den Steuerknöpfen wie bei `schalten`).
   */
  async function zuruecksetzen(): Promise<void> {
    setBeschaeftigt(true);
    setSteuerFehler(null);
    try {
      const r = await schreiben(terminId, agendaId, { stelle: 0, zusatzSek: 0 });
      if (!r.ok) {
        setSteuerFehler(r.grund);
        return;
      }
      verlauf.notieren([
        resetWechsel(verlauf.verlauf, live.stand, r.stand, Date.now() - live.versatz),
      ]);
      live.uebernehmen(r.stand, Date.now());
      setFehlklick(null);
    } finally {
      setBeschaeftigt(false);
      setZuruecksetzenFrage(false);
    }
  }

  /**
   * **„Neu starten“** (A19): Der Punkt beginnt doch von vorn – ein normaler Wechsel. CT bekommt die Zusatzzeit 0 zurück (der
   * Ausgleich fällt weg), der Verlauf den Vermerk „neu“ am Wechsel; ohne gelungenes Schreiben in CT bleibt alles, wie es war.
   */
  async function neuStarten(): Promise<void> {
    if (!fehlklick) return;
    setBeschaeftigt(true);
    setSteuerFehler(null);
    try {
      const r = await schreiben(terminId, agendaId, { stelle: fehlklick.stelle, zusatzSek: 0 });
      if (!r.ok) {
        setSteuerFehler(r.grund);
        return;
      }
      const w = verlauf.verlauf.find(
        (x) => x.zeit === fehlklick.zeit && x.stelle === fehlklick.stelle,
      );
      if (w) verlauf.notieren([{ ...w, neu: true }]);
      live.uebernehmen(r.stand, Date.now());
      setFehlklick(null);
    } finally {
      setBeschaeftigt(false);
    }
  }

  // Der Hinweis steht nur kurz da – und gilt nur, solange der Stand noch der des Fehlklicks ist.
  useEffect(() => {
    if (!fehlklick) return;
    const id = window.setTimeout(() => setFehlklick(null), FEHLKLICK_HINWEIS_MS);
    return () => window.clearTimeout(id);
  }, [fehlklick]);
  const standSeit = live.stand?.seit ?? null;
  const standStelle = live.stand?.stelle ?? null;
  useEffect(() => {
    if (!fehlklick || standSeit === null) return;
    if (standSeit !== fehlklick.zeit || standStelle !== fehlklick.stelle) setFehlklick(null);
  }, [fehlklick, standSeit, standStelle]);

  function schliessen(): void {
    vollbild.beenden();
    onSchliessen();
  }

  // Ein offenes Fenster schließt Escape selbst (`Sheet`, `ConfirmDialog`) – dann nicht zugleich „Live“; im Modus „Dauer
  // nachtragen“ beendet Escape erst den Modus.
  const escapeRef = useRef<'fenster' | 'modus' | null>(null);
  escapeRef.current =
    nachtragenPunkt !== null || zuruecksetzenFrage ? 'fenster' : nachtragen ? 'modus' : null;
  useEffect(() => {
    wurzel.current?.focus();
    const taste = (ev: KeyboardEvent) => {
      if (ev.altKey || ev.ctrlKey || ev.metaKey) return;
      if (escapeRef.current === 'fenster') return;
      if (ev.key === 'f' || ev.key === 'F') vollbildUmschalten();
      else if (ev.key === 'Escape') {
        // Im Vollbild beendet der Browser selbst das Vollbild – nicht zusätzlich schließen.
        if (document.fullscreenElement) return;
        if (escapeRef.current === 'modus') setNachtragen(false);
        else onSchliessen();
      } else return;
      ev.preventDefault();
    };
    window.addEventListener('keydown', taste);
    return () => window.removeEventListener('keydown', taste);
  }, [vollbildUmschalten, onSchliessen]);

  const jetztPunkt = sicht.jetztPunkt;
  const index = jetztPunkt ? liste.indexOf(jetztPunkt) : -1;

  /**
   * **Handy: „Jetzt“ scrollt mit** (Alwin 07.12.2026, Gottesdienst 06.12.: der feste Kopf ließ nur einen Streifen für den Ablauf).
   * Ist der Titel unter „Jetzt“ aus dem Bild, steht oben eine schmale Zeile: Titel · Restzeit · Zeitkonto. Gemessen mit einem
   * IntersectionObserver – die Ansicht zeichnet alle 2,5 s neu, ein Scroll-Lauscher müsste jedes Mal rechnen.
   */
  const [jetztWeg, setJetztWeg] = useState(false);
  const jetztWegRef = useRef(false);
  jetztWegRef.current = handy && jetztWeg;
  useEffect(() => {
    const ziel = jetztZiel;
    const box = rumpfRef.current;
    if (!handy || !ziel || !box || typeof IntersectionObserver === 'undefined') {
      setJetztWeg(false);
      return;
    }
    const beobachter = new IntersectionObserver(([e]) => setJetztWeg(!e.isIntersecting), {
      root: box,
    });
    beobachter.observe(ziel);
    return () => beobachter.disconnect();
  }, [handy, jetztZiel]);

  /**
   * Der aktuelle Punkt bleibt in der Liste zu sehen – von Hand gescrollt, nie `scrollIntoView` (das scrollt alle Behälter
   * darüber mit). Am Handy nur, wenn „Jetzt“ schon aus dem Bild ist (Alwin 07.12.2026: nach „Weiter“ bleiben, wo man ist,
   * und den neuen Punkt unter der festen Zeile zeigen); sonst steht oben ohnehin „Jetzt“.
   */
  useEffect(() => {
    const li = aktuell.current;
    const box = handy ? rumpfRef.current : listeRef.current;
    if (!li || !box) return;
    if (handy && !jetztWegRef.current) return;
    const verdeckt = handy
      ? (festRef.current?.offsetHeight ?? 0)
      : (kopfRef.current?.offsetHeight ?? 0);
    const b = box.getBoundingClientRect();
    const r = li.getBoundingClientRect();
    const oben = b.top + verdeckt;
    if (r.top < oben) box.scrollTop -= oben - r.top;
    else if (r.bottom > b.bottom) box.scrollTop += r.bottom - b.bottom;
  }, [index, handy]);

  /** Titel mit Lied („Lied – Treu“) und Zuständige – aus der Zeile, die auch der Ablauf zeigt. */
  const teile = (p: LivePunkt) => {
    const z = zeileVon.get(p.id);
    if (!z) return { titel: p.title, wer: '', zeile: null };
    return {
      titel: titelVon(p),
      wer: zustaendigeText(z),
      zeile: z,
    };
  };

  /**
   * Die Infos der Zeile in den Dienstgruppen, die gezeigt werden (`infoGruppen`) – mit Text, in Reihenfolge der Gruppen
   * (`infosAus`, dieselbe Regel wie in der Liste und auf der Bühne). „Meine Anzeige“ (L4-5): Wer die Infos ausgeschaltet hat,
   * sieht keine.
   */
  const gezeigteGruppen = anzeige.infosMeinerGruppen ? infoGruppen : [];
  const infosVon = (z: AblaufZeile | null) => infosAus(z, gezeigteGruppen);

  const jetztTeile = jetztPunkt ? teile(jetztPunkt) : null;
  const { dann, mit, rest, ueber, konto } = sicht;
  const anteil = rest && rest.dauer > 0 ? Math.min(1, Math.max(0, rest.sek / rest.dauer)) : 0;
  // ± je Punkt, „Warum“ und „Ende voraussichtlich“ – gerechnet in `shared/ct/liveVerlauf.ts` (T8), hier nur gezeigt.
  const abw = abweichungen(liste, laeufe, jetzt, wirksam?.stelle ?? null);
  const warum = warumPunkte(liste, abw);
  // Dauer je Punkt (Alwin 07.12.2026): geplant grau, beim Laufen gelaufen / Plan, erledigt gelaufen und ± – dieselbe Rechnung.
  const dauern = dauerJePunkt(liste, laeufe, jetzt, wirksam);
  // Die Zeilen der Liste (Bänder, Beginn-Linie, erledigt/aktuell, Infos, Dauer) – dieselbe Regel wie auf der Bühne „Ablauf“.
  const listenZeilen = liveZeilen({
    items,
    liste,
    lage,
    jetztPunkt,
    zeile: (id) => zeileVon.get(id),
    titel: titelVon,
    wer: (p) => {
      const z = zeileVon.get(p.id);
      return z ? zustaendigeText(z) : '';
    },
    infoGruppen: gezeigteGruppen,
    dauern,
    beginn,
  });
  /** Die Info-Spalten der Tabelle (iPad, Rechner): die gezeigten Gruppen, die im Ablauf überhaupt eine Info haben. */
  const infoSpalten = gezeigteGruppen.filter((g) =>
    zeilen.some((z) => z.infos?.some((i) => i.gruppeId === g.id && i.text)),
  );
  const tabelle = !handy;
  const prog = sicht.prognose;

  const label =
    lage.art === 'ende'
      ? 'Ende'
      : lage.art === 'nach-plan'
        ? lage.wartet
          ? `Wartet auf „${lage.jetzt ? 'Weiter' : 'Starten'}“`
          : 'Jetzt · nach Plan'
        : 'Jetzt';
  /** Der Satz unter „Jetzt“, solange niemand gestartet hat – je nach Betriebsart. */
  const nachPlanHinweis = (l: Extract<typeof lage, { art: 'nach-plan' }>): string => {
    const knopf = l.jetzt ? 'Weiter' : 'Starten';
    // Vor dem Termintag gibt es „Starten“ noch nicht (siehe Leiste unten) – kein „drück ‚Starten‘“.
    if (startGesperrt) return `Noch nicht gestartet – „Starten“ gibt es ab ${tagKurz(tag)}.`;
    if (l.betriebsart === 'klicken')
      return `Nichts läuft von selbst – ${steuern ? `drück „${knopf}“` : `jemand drückt „${knopf}“`}, wenn es losgeht.`;
    if (l.betriebsart === 'bis-beginn' && l.weiterAbJetzt)
      return l.wartet
        ? `Beginn war um ${beginn}. ${steuern ? `Drück „${knopf}“, wenn es losgeht.` : `Es geht weiter, sobald jemand „${knopf}“ drückt.`}`
        : `Bis Beginn folgt „Jetzt“ der Uhr. Ab ${beginn} geht es weiter, wenn jemand „Weiter“ drückt.`;
    return 'Noch nicht gestartet – „Jetzt“ folgt der Uhr.';
  };
  const grossTitel = sicht.jetztTitel;

  // Die Leiste unten nennt den vorigen und den nächsten Punkt – genau die, zu denen `zurueckZiel`/`weiterZiel` führen.
  const { weiterTitel, zurueckTitel } = sicht;
  // Nach der Uhr gibt es nur „Starten“ – außer die Betriebsart „bis Beginn“ zeigt schon einen Punkt: dann ‹ Zurück / Weiter ›.
  const nurStarten = lage.art === 'nach-plan' && !(lage.weiterAbJetzt && lage.jetzt !== null);

  // Das „⋯“-Menü der Leiste, nur mit Steuer-Recht: „Dauer nachtragen …“, sobald ein Punkt erledigt ist; „Zurücksetzen“, wenn
  // Live läuft.
  const etwasErledigt = laeufe.some((l) => l.punktId !== null && l.bis !== null);
  const mehrOptionen: Option[] = [
    ...(steuern && etwasErledigt
      ? [
          {
            label: nachtragen ? 'Dauer nachtragen beenden' : 'Dauer nachtragen …',
            symbol: <Icon name="pencil" size={16} />,
            onClick: () => setNachtragen((an) => !an),
          },
        ]
      : []),
    ...(steuern && laeuftInCt
      ? [
          {
            label: 'Zurücksetzen',
            symbol: <Icon name="refresh" size={16} />,
            gesperrt: beschaeftigt || nachtragen,
            onClick: () => setZuruecksetzenFrage(true),
          },
        ]
      : []),
  ];
  /** Darf die Zeile im Modus angetippt werden? Nur Erledigtes, das schon gelaufen ist (nicht der laufende Punkt). */
  const nachtragbar = (z: { dauer: PunktDauer | undefined; weggelassen: boolean }) =>
    nachtragen && !z.weggelassen && z.dauer?.art === 'gelaufen';
  const punktVon = useMemo(() => new Map(liste.map((p) => [p.id, p])), [liste]);

  const standVon =
    live.gelesenUm !== null ? uhrzeit(live.gelesenUm - live.versatz, zeitzone) : null;

  return (
    <BodyPortal>
      <div
        ref={wurzel}
        className={styles.live}
        role="dialog"
        aria-modal="true"
        aria-label={`Live: ${titel}`}
        tabIndex={-1}
      >
        <div className={styles.leiste}>
          <div className={styles.was}>
            <span
              className={`${styles.marke}${lage.art === 'laeuft' ? ` ${styles.laeuft}` : ''}`}
              data-laeuft={lage.art === 'laeuft'}
            >
              Live
            </span>
            <b>{titel}</b>
            <span className={styles.wann}>
              {tagKurz(tag)} · Beginn {beginn}
            </span>
          </div>
          <div className={styles.knoepfe}>
            <span className={styles.uhr} aria-label="Uhrzeit">
              {uhrzeit(jetzt, zeitzone)}
            </span>
            <FensterImBody.Provider value>
              <MehrMenue optionen={mehrOptionen} handy={handy} titel="Mehr – Live" />
            </FensterImBody.Provider>
            {vollbild.kann && (
              <KopfKnopf
                onClick={vollbildUmschalten}
                label={vollbild.an ? 'Vollbild beenden' : 'Vollbild'}
                symbol={<Icon name={vollbild.an ? 'vollbild-aus' : 'vollbild'} size={16} />}
              />
            )}
            <KopfKnopf
              onClick={schliessen}
              label="Schließen"
              symbol={<Icon name="x" size={16} />}
            />
          </div>
        </div>

        {nachtragen && (
          <div className={styles.nachtragenBand} role="status">
            <span>
              <b>Dauer nachtragen</b> · Tippe auf einen erledigten Punkt. Spätere Klicks bleiben,
              die Punkte davor rücken mit.
            </span>
            <KopfKnopf
              onClick={() => setNachtragen(false)}
              label="Fertig"
              symbol={<Icon name="check" size={16} />}
              haupt
              wortAmHandy
            />
          </div>
        )}

        {live.fehler && (
          <p className={styles.fehler} role="status">
            {fehlerText(live.fehler, standVon)}
          </p>
        )}

        {altStart !== null && (
          <p className={styles.fehler} role="status">
            Live läuft seit {altStartText}
            {steuern ? ' – ' : '.'}
            {steuern && (
              <TextKnopf
                onClick={() => setZuruecksetzenFrage(true)}
                disabled={beschaeftigt}
                kompakt
              >
                zurücksetzen?
              </TextKnopf>
            )}
          </p>
        )}

        {/* Fenster des Bandes (Rückfrage) gehören an `body` wie die Fläche selbst. */}
        <FensterImBody.Provider value>
          <div className={styles.ppBand}>{ppBand}</div>
        </FensterImBody.Provider>

        <div className={styles.rumpfRahmen}>
          {/* Am Handy, sobald „Jetzt“ aus dem Bild gescrollt ist: die schmale Zeile – ein Tipp holt „Jetzt“ zurück. */}
          {handy && jetztWeg && (
            <div ref={festRef} className={styles.festZeile}>
              <KlickZeile
                className={styles.festKnopf}
                pfeil="auf"
                onClick={() => rumpfRef.current?.scrollTo?.({ top: 0, behavior: 'smooth' })}
              >
                <b>
                  <span className={styles.vorleser}>Jetzt: </span>
                  {grossTitel}
                </b>
                {rest && (
                  <span className={ueber ? styles.rot : undefined}>
                    {restText(rest.sek)} {ueber ? 'über' : 'noch'}
                  </span>
                )}
                {konto !== null && (
                  <span className={konto > 0 ? styles.gruen : konto < 0 ? styles.rot : undefined}>
                    {kontoText(konto)}
                  </span>
                )}
                <span className={styles.vorleser}> – nach oben</span>
              </KlickZeile>
            </div>
          )}
          <div className={styles.rumpf} ref={rumpfRef} data-testid="live-rumpf">
            <div className={styles.links}>
              <section className={styles.jetzt} aria-label="Jetzt">
                <span className={styles.etikett}>{label}</span>
                <h2 ref={setJetztZiel}>{grossTitel}</h2>
                {lage.art === 'nach-plan' && !lage.jetzt && !lage.vorbei && (
                  <p className={styles.unter}>Beginn {beginn}</p>
                )}
                {lage.art === 'ende' && lage.seit !== null && (
                  <p className={styles.unter}>Fertig um {uhrzeit(lage.seit, zeitzone)}</p>
                )}
                {/* Die Notiz wie in der Live-Agenda von ChurchTools („Thema folgt“, Test-Instanz 02.11.2026). */}
                {jetztTeile?.zeile?.note && <p className={styles.notiz}>{jetztTeile.zeile.note}</p>}
                {jetztTeile?.wer && <p className={styles.wer}>{jetztTeile.wer}</p>}
                {infosVon(jetztTeile?.zeile ?? null).map((x) => (
                  <p key={x.gruppe} className={styles.info}>
                    <i>{x.gruppe}:</i> {x.text}
                  </p>
                ))}
                {/* Lieder ohne Dauer laufen mit „Jetzt“ mit – je eine eigene Zeile statt „mit …“ (Alwin 07.12.2026). */}
                {mit.length > 0 && (
                  <ul className={styles.mitListe} aria-label="Läuft mit">
                    {mit.map((p) => (
                      <li key={p.id} className={styles.mitLied}>
                        <Icon name="music" size={15} className={styles.mitSymbol} />
                        <b>{teile(p).titel}</b>
                        <small>ohne eigene Zeit</small>
                      </li>
                    ))}
                  </ul>
                )}
                {lage.art === 'nach-plan' && (
                  <p className={styles.hinweis}>{nachPlanHinweis(lage)}</p>
                )}
              </section>

              {dann && (
                <section className={styles.dann} aria-label="Dann">
                  <span className={styles.etikett}>Dann</span>
                  {dann === 'ende' ? (
                    <b>Ende</b>
                  ) : (
                    <>
                      <b>{teile(dann).titel}</b>
                      {teile(dann).wer && <span className={styles.wer}>{teile(dann).wer}</span>}
                    </>
                  )}
                </section>
              )}

              <div className={styles.listeRahmen} ref={listeRef}>
                <ol
                  className={`${styles.liste}${tabelle ? ` ${styles.tabelle}` : ''}`}
                  aria-label="Ablauf"
                  style={
                    tabelle
                      ? {
                          gridTemplateColumns: `52px minmax(180px, 1.4fr) minmax(120px, 1fr)${infoSpalten
                            .map(() => ' fit-content(280px)')
                            .join('')} max-content max-content`,
                        }
                      : undefined
                  }
                >
                  {tabelle && (
                    <li className={styles.kopf} role="presentation" ref={kopfRef}>
                      <span>Zeit</span>
                      <span>Eintrag</span>
                      <span>Zuständig</span>
                      {infoSpalten.map((g) => (
                        <span key={g.id}>{g.name}</span>
                      ))}
                      <span className={styles.rechtsbuendig}>Dauer</span>
                      <span className={styles.rechtsbuendig}>±</span>
                    </li>
                  )}
                  {listenZeilen.map((z) => {
                    if (z.art === 'beginn')
                      return (
                        <li key={z.id} className={styles.beginn} role="presentation">
                          <span>Beginn</span>
                          <span>{z.beginn}</span>
                        </li>
                      );
                    if (z.art === 'band')
                      return (
                        <li key={z.id} className={styles.band} role="presentation">
                          <span role="heading" aria-level={3}>
                            {z.titel}
                          </span>
                        </li>
                      );
                    const tippbar = nachtragbar(z);
                    const p = punktVon.get(z.id);
                    const oeffnen = () => p && setNachtragenPunkt(p);
                    const klasse = [
                      styles.punkt,
                      z.weggelassen ? styles.weggelassen : z.erledigt ? styles.erledigt : '',
                      z.aktuell ? styles.aktuell : '',
                      tippbar ? styles.nachtragbar : '',
                    ]
                      .filter(Boolean)
                      .join(' ');
                    // Infos der eigenen Dienstgruppen – auch beim laufenden Punkt, nicht bei erledigten (A16): am Handy klein
                    // darunter, in der Tabelle in ihrer Spalte (bei erledigten bleibt die Zelle leer).
                    const dauer = dauerTextAus(z.dauer, z.weggelassen);
                    return (
                      <li
                        key={z.id}
                        ref={z.aktuell ? aktuell : undefined}
                        className={klasse}
                        aria-current={z.aktuell ? 'step' : undefined}
                        onClick={tippbar ? oeffnen : undefined}
                      >
                        <span className={styles.zeit}>
                          {z.zeit}
                          <ZweiteZeit
                            beginn={sicht.beginne.get(z.id)}
                            plan={z.zeit}
                            zeitzone={zeitzone}
                          />
                        </span>
                        <span className={styles.titel}>
                          <span className={styles.titelText}>
                            {z.erledigt && !z.weggelassen && (
                              <Icon name="check" size={14} className={styles.haken} />
                            )}
                            {z.titel}
                          </span>
                          {z.dauer?.art === 'gelaufen' && z.dauer.nachgetragen && (
                            <Etikett title="Die Dauer ist nachgetragen – in ChurchTools steht sie, wie geklickt.">
                              nachgetragen
                            </Etikett>
                          )}
                          {tippbar && (
                            <ZeilenKnopf onClick={oeffnen} label={`Dauer nachtragen: ${z.titel}`}>
                              <Icon name="pencil" size={14} />
                            </ZeilenKnopf>
                          )}
                        </span>
                        <span className={styles.werKlein}>{z.wer}</span>
                        {tabelle &&
                          infoSpalten.map((g) => (
                            <span key={g.id} className={styles.infoZelle}>
                              {z.infos.find((x) => x.id === g.id)?.text ?? ''}
                            </span>
                          ))}
                        <span className={styles.dauer}>
                          {dauer.plan ? (
                            <span className={styles.planDauer}>{dauer.text}</span>
                          ) : (
                            dauer.text
                          )}
                        </span>
                        <PlusMinus dauer={z.dauer} />
                        {!tabelle &&
                          z.infos.map((x) => (
                            <span key={x.gruppe} className={styles.infoKlein}>
                              <i>{x.gruppe}:</i> {x.text}
                            </span>
                          ))}
                      </li>
                    );
                  })}
                </ol>
              </div>
            </div>

            <div className={styles.rechts}>
              {rest && (
                <div
                  className={`${styles.ring}${ueber ? ` ${styles.ueber}` : ''}`}
                  aria-label="Restzeit"
                >
                  <svg viewBox="0 0 100 100" aria-hidden="true">
                    <circle className={styles.spur} cx="50" cy="50" r="44" />
                    {/* Ohne Rest kein Bogen – die runde Kappe ließe sonst einen Punkt oben stehen. */}
                    {anteil > 0 && (
                      <circle
                        className={styles.fortschritt}
                        cx="50"
                        cy="50"
                        r="44"
                        style={{ strokeDasharray: `${(anteil * 276.5).toFixed(1)} 276.5` }}
                      />
                    )}
                  </svg>
                  {/* Lange Zahlen (ab „−123:45“, etwa bei altem Start) bekommen eine kleinere Schrift, sonst ragen sie über den Ring. */}
                  <div className={styles.zahl}>
                    <b data-laenge={ringLaenge(restText(rest.sek))}>{restText(rest.sek)}</b>
                    <span>
                      {ueber ? (
                        'über der Zeit'
                      ) : (
                        <>
                          noch
                          <span className={styles.vonDauer}>
                            , von {Math.round(rest.dauer / 60)} Min
                          </span>
                        </>
                      )}
                    </span>
                  </div>
                </div>
              )}
              {konto !== null && (
                <div
                  className={`${styles.konto}${konto > 0 ? ` ${styles.plus}` : konto < 0 ? ` ${styles.minus}` : ''}`}
                  aria-label="Zeitkonto"
                >
                  Zeitkonto
                  <b>{kontoText(konto)}</b>
                  <span>{kontoWort(konto)}</span>
                  {/* Alter Start (Alwin, 07.12.2026): die Zahl bleibt, aber mit dem Grund, warum sie so hoch ist. */}
                  {altStartText !== null && (
                    <small className={styles.kontoGrund}>
                      Zählt seit dem Start am {altStartText} – Live wurde vor dem Termintag
                      gestartet.
                    </small>
                  )}
                </div>
              )}
              {prog && (
                <div className={styles.prog} aria-label="Voraussichtliches Ende">
                  <div className={styles.progEnde}>
                    <span>Ende voraussichtlich</span>
                    <b className={Math.round(prog.konto) < 0 ? styles.progSpaeter : undefined}>
                      {uhrzeit(prog.ende, zeitzone)}
                    </b>
                  </div>
                  <div className={styles.progPlan}>
                    Plan {uhrzeit(prog.plan, zeitzone)}
                    <span className={styles.progWenn}> · wenn der Rest nach Plan läuft</span>
                  </div>
                  {warum.length > 0 && !handy && (
                    <ul className={styles.warum} aria-label="Warum">
                      {warum.map((x) => (
                        <li key={x.punkt.id}>
                          <span>{teile(x.punkt).titel}</span>
                          <i className={x.sek > 0 ? styles.deltaPlus : styles.deltaMinus}>
                            {kontoText(x.sek)}
                          </i>
                        </li>
                      ))}
                    </ul>
                  )}
                </div>
              )}
            </div>
          </div>
        </div>

        {steuern && (
          <div
            className={`${styles.fuss}${nurStarten ? ` ${styles.nurStarten}` : ''}`}
            role="group"
            aria-label="Live-Agenda steuern"
          >
            {startGesperrt ? (
              <p className={styles.startAb}>Starten ab {tagKurz(tag)}</p>
            ) : nurStarten ? (
              <KopfKnopf
                onClick={() => void schalten('weiter')}
                label="Starten"
                title="Live-Agenda starten"
                symbol={<Icon name="play" size={16} />}
                haupt
                disabled={beschaeftigt || nachtragen}
              />
            ) : (
              <>
                <NachbarKnopf
                  richtung="davor"
                  label="ZURÜCK"
                  titel={zurueckTitel}
                  onClick={() => void schalten('zurueck')}
                  disabled={beschaeftigt || nachtragen}
                  ariaLabel="Zum vorigen Punkt"
                  hinweis={`Zum vorigen Punkt: ${zurueckTitel}`}
                />
                <div className={styles.mitte}>
                  {lage.art === 'laeuft' && anzeige.minutenKnoepfe && (
                    <>
                      <KopfKnopf
                        onClick={() => void schalten('minus')}
                        label="1 Min"
                        title="Eine Minute weniger"
                        symbol={<Icon name="minus" size={16} />}
                        disabled={beschaeftigt || nachtragen}
                      />
                      <KopfKnopf
                        onClick={() => void schalten('plus')}
                        label="1 Min"
                        title="Eine Minute mehr"
                        symbol={<Icon name="plus" size={16} />}
                        disabled={beschaeftigt || nachtragen}
                      />
                    </>
                  )}
                </div>
                <NachbarKnopf
                  richtung="danach"
                  label="WEITER"
                  titel={weiterTitel}
                  onClick={() => void schalten('weiter')}
                  disabled={beschaeftigt || nachtragen || lage.art === 'ende'}
                  haupt
                  ariaLabel="Zum nächsten Punkt"
                  hinweis={`Zum nächsten Punkt: ${weiterTitel}`}
                />
              </>
            )}
            {fehlklick && (
              <p className={styles.fehlklick} role="status">
                <span>Zeit läuft weiter – Fehlklick nicht gezählt ·</span>
                <TextKnopf onClick={() => void neuStarten()} disabled={beschaeftigt || nachtragen}>
                  Neu starten
                </TextKnopf>
              </p>
            )}
            {steuerFehler && (
              <p className={styles.steuerFehler} role="alert">
                {steuerFehlerText(steuerFehler)}
              </p>
            )}
          </div>
        )}
        {/* Die Fläche hängt an `body` (über `#root`): Auch ihre Fenster müssen dorthin, sonst lägen sie dahinter (`FensterEbene`). */}
        <FensterImBody.Provider value>
          {nachtragenPunkt && (
            <DauerNachtragen
              punkt={nachtragenPunkt}
              titel={titelVon(nachtragenPunkt)}
              terminId={terminId}
              verlauf={verlauf.verlauf}
              optionen={{ ab: termintag, liste, korrekturen: verlauf.korrekturen }}
              zeitzone={zeitzone}
              schreiben={korrekturenSchreiben}
              onGespeichert={(r) => verlauf.korrekturenUebernehmen(r.korrekturen)}
              onSchliessen={() => setNachtragenPunkt(null)}
            />
          )}
          {zuruecksetzenFrage && (
            <ConfirmDialog
              title="Live zurücksetzen?"
              message="Die Agenda steht danach auf „nicht gestartet“; alle bisherigen Wechsel zählen nicht mehr für ±, Rückblick und Ø."
              confirmLabel="Zurücksetzen"
              onConfirm={() => void zuruecksetzen()}
              onCancel={() => setZuruecksetzenFrage(false)}
              beschaeftigt={beschaeftigt}
            />
          )}
        </FensterImBody.Provider>
      </div>
    </BodyPortal>
  );
}
