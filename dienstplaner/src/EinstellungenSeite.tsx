import { useCallback, useEffect, useLayoutEffect, useRef, useState, type ReactNode } from 'react';
import { TitelWahl } from '@ui/bedienung/TitelWahl';
import { Etikett } from '@ui/bedienung/Etikett';
import { ConfirmDialog } from '@ui/fenster/ConfirmDialog';
import { FensterKnopf } from '@ui/fenster/FensterKnopf';
import { fehlerMeldung } from '@ui/ct/fehlerMeldung';
import { STANDARD_BETRIEBSART, type Betriebsart } from '@shared/ct/liveAgenda';
import { einstellungenAus, type EinstellungenStand } from '@shared/dienstplan/liveEinstellungen';
import { ladeEinstellungen, speichereEinstellungen } from './ladeEinstellungen';
import { RUECKBLICK_SPALTEN, useMeineAnzeigeAendern, type MeineAnzeige } from './meineAnzeige';
import {
  aenderungenText,
  anzahlAenderungen,
  BEREICH_TITEL_ID,
  BETRIEBSART_WAHL,
  einstellungenFehlerText,
} from './einstellungenTexte';
import { ErinnerungsplanAbschnitt, VerfuegbarkeitAbschnitt } from './ErinnerungsplanAbschnitt';
import { EinrichtenFenster } from './EinrichtenFenster';
import { ZauberstabAbschnitt } from './ZauberstabAbschnitt';
import { useZauberRegeln, type ZauberMitglied } from './useZauberRegeln';
import type { ladeZauberRegeln, speichereZauberRegeln } from './ladeZauberRegeln';
import { BildschirmeAbschnitt } from './BildschirmeAbschnitt';
import { ABSCHNITT_TAKT_MS, ProPresenterAbschnitt, PpSchalterTeil } from './ProPresenterAbschnitt';
import { ppEtikett, ppLage, ppZeigen } from './ppLage';
import { usePpAblage } from './usePpAblage';
import { useGruppenWahl } from './useGruppenWahl';
import {
  EinstellungenUebersicht,
  EinstellungenUnterseitenKopf,
  UEBERSICHT_TITEL_ID,
} from './EinstellungenUebersicht';
import {
  type Stand,
  anzeigeStand,
  BILDSCHIRME_STAND,
  erinnerungenStand,
  liveStand,
  ppStand,
  sichtbareBereiche,
  verfuegbarkeitStand,
  zauberStand,
} from './einstellungenStand';
import type { EinstellungenBereich } from './reiter';
import { usePpSchalter, type PpSchalterAnschluss } from './usePpSchalter';
import type { ladePpAblage } from './ladePropresenter';
import { gemeindeZeitzone } from '@shared/ct/zeit';
import type { InfoGruppe } from '@shared/types/index';
import { useErinnerungsplan, type ErinnerungenAnschluss } from './useErinnerungsplan';
import styles from './EinstellungenSeite.module.scss';

interface Props {
  /** Darf ändern, wer plant – die App prüft es (ChurchTools prüft zusätzlich die Rechte der Kategorie). */
  darfAendern: boolean;
  ich: { personId: number; name: string };
  /**
   * Die Bereiche „Verfügbarkeit fragen“ und „Erinnerungen per Mail“ (R-4): die Dienstgruppen, die man planen darf, und der Anschluss zu den Abfragen.
   * Ohne ihn (oder ohne Planer-Recht) gibt es den Abschnitt nicht.
   */
  abfragen?: ErinnerungenAnschluss;
  /**
   * Meldet der App, ob es ungespeicherte Änderungen gibt (Leiste sichtbar) – die App fragt damit beim Reiterklick und bei
   * „Zurück“ im Browser nach. Beim Verlassen der Seite kommt `false`.
   */
  onGeaendert?: (geaendert: boolean) => void;
  /** Alle Dienstgruppen der Gemeinde – für die Infos im Fenster des Abschnitts „Bildschirme“ (nur Planer). */
  dienstgruppen?: readonly InfoGruppe[];
  /** Zeitzone der Gemeinde – für die Zeiten im Abschnitt „ProPresenter“. */
  zeitzone?: string;
  /**
   * Der Abschnitt „Zauberstab“ (Z1-1) – Lesen und Speichern der Regeln (App: `ladeZauberRegeln`/`speichereZauberRegeln`) und
   * die Mitglieder einer Dienstgruppe für die Ausnahmen bei „Wie oft je Person“ (App: aus `ladePersonen` über die ChurchTools-
   * Gruppen ihrer Dienste; ohne sie gibt es nur den Standard). Ohne diese Angabe gibt es den Abschnitt nicht.
   */
  zauber?: {
    lesen: typeof ladeZauberRegeln;
    speichern: typeof speichereZauberRegeln;
    mitglieder?: (dienstgruppeId: number) => Promise<ZauberMitglied[]>;
    /** Namen zu Nummern für gespeicherte Abweichungen von Personen, die nicht in der Gruppe sind (App: `ladeNamen`). */
    namen?: (ids: readonly number[]) => Promise<Map<number, string>>;
  };
  /** Nur für Tests. */
  lesen?: typeof ladeEinstellungen;
  speichern?: typeof speichereEinstellungen;
  ppLesen?: typeof ladePpAblage;
  ppSchalter?: PpSchalterAnschluss;
  /**
   * Welche Unterseite offen ist (aus der Adresse, `einstellungenBereichAusAdresse`) – `null`/ohne: die Übersicht. Ein Bereich, den
   * man nicht sehen darf (Mitglied auf `#/einstellungen/zauberstab`), zeigt die Übersicht.
   */
  bereich?: EinstellungenBereich | null;
  /** Der Wunsch, eine Unterseite zu öffnen (`null` = zurück zur Übersicht) – die App setzt die Adresse. */
  onBereich?: (bereich: EinstellungenBereich | null) => void;
}

/**
 * **Einstellungen als Übersicht mit Unterseiten** (EO-1, Entwurf B; Adresse `#/einstellungen`, Unterseiten
 * `#/einstellungen/<bereich>` – `reiter.ts`). Die Übersicht zeigt je Bereich eine Zeile mit dem **Stand** (`einstellungenStand.ts`),
 * eine Unterseite den bisherigen Inhalt des Bereichs: **Meine Anzeige** (L4-5, A15: jeder stellt für sich ein, was er sehen
 * will; die Schalter wirken sofort und zählen nie als Änderung), **Verfügbarkeit fragen**, **Erinnerungen per Mail** und
 * **Zauberstab** (je Dienstgruppe, nur Planer), **Live-Ansicht** (die drei Betriebsarten; alle sehen die Wahl, ändern dürfen nur
 * Planer), **ProPresenter** (A17-3: je Rechner, ob die Brücke sich meldet, darunter der Planer-Schalter) und **Bildschirme**
 * (nur Planer).
 *
 * **Die Seite bleibt beim Wechsel zwischen Übersicht und Unterseiten dieselbe** (kein `key`, die App reicht nur `bereich`
 * herein): Alle Entwürfe – Live-Ansicht, Art der Abfrage, Erinnerungsplan, Zauberstab, ProPresenter-Schalter – liegen hier und
 * in den Hooks, nicht in den Bereichen, und überleben darum „Zurück“ und einen anderen Bereich. Dasselbe gilt für das noch nicht
 * übernommene Stichwort im Zauberstab (`useZauberRegeln`).
 *
 * **EINE Gruppenwahl** (`useGruppenWahl`) für Verfügbarkeit, Erinnerungen und Zauberstab – ihre Überschrift ist die Wahl
 * (`TitelWahl`) in der Übersicht und auf diesen Unterseiten. Ein Wechsel mit Ungespeichertem in einem der drei fragt EINMAL
 * („Änderungen verwerfen?“) und verwirft danach beide Entwürfe. Änderungen an Live-Ansicht und ProPresenter berührt er nicht.
 *
 * **Eine Leiste unten statt Fenster-Knöpfen**, auf der Übersicht und allen Unterseiten, nur für Planer und nur, solange es
 * Ungespeichertes gibt: „N Änderung(en) nicht gespeichert · Verwerfen · Speichern“. N zählt `anzahlAenderungen` (Live-Ansicht,
 * Art der Abfrage, Erinnerungsplan, ProPresenter-Schalter, Zauberstab – je eine). Gelesen wird beim Öffnen frisch; ein Lesefehler
 * sperrt das Speichern (es gilt der Standard, nichts wird auf „kein Wert“ hin überschrieben). Hat inzwischen ein anderer
 * gespeichert, wird nichts überschrieben: Die Seite zeigt dann dessen Stand. Sind Zauberstab-Felder ungültig, ist Speichern
 * gesperrt – und die Leiste sagt es auch, wenn man gerade auf einer anderen Seite ist.
 *
 * **Wege aus der Seite:** Reiterklick und „Zurück“ weg von den Einstellungen fragt die App ab (`onGeaendert`) – der Wechsel
 * zwischen Übersicht und Unterseiten nicht –, Neuladen/Tab schließen der `beforeunload`-Hinweis des Browsers (hier, nur solange es
 * Änderungen gibt). **„Einrichten …“** (Fenster über der Seite) liest den Stand danach neu, was ungespeicherte Plan-/Art-Änderungen
 * still verwerfen würde; der Knopf ist aber gesperrt, solange es welche gibt – so geht dort nichts verloren.
 *
 * **Die Ablage „ProPresenter“ liest die Seite einmal** (`usePpAblage`) und reicht den Stand an Übersicht und Bereich.
 */
export function EinstellungenSeite({
  darfAendern,
  ich,
  abfragen,
  dienstgruppen = [],
  onGeaendert,
  zeitzone = gemeindeZeitzone(),
  lesen = ladeEinstellungen,
  speichern = speichereEinstellungen,
  ppLesen,
  ppSchalter,
  zauber: zauberAnschluss,
  bereich: bereichGewuenscht = null,
  onBereich,
}: Props) {
  const [stand, setStand] = useState<EinstellungenStand | null>(null);
  const [wahl, setWahl] = useState<Betriebsart>(STANDARD_BETRIEBSART);
  const [arbeitet, setArbeitet] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);

  const laden = useCallback(() => {
    setStand(null);
    setProblem(null);
    lesen().then(
      (s) => {
        setStand(s);
        setWahl(s.betriebsart);
      },
      (e: unknown) => {
        setStand({
          betriebsart: STANDARD_BETRIEBSART,
          gespeichert: null,
          unlesbar: false,
          fehler: 'voruebergehend',
        });
        setProblem(`Live-Ansicht: ${fehlerMeldung(e).text}`);
      },
    );
  }, [lesen]);
  useEffect(laden, [laden]);

  // Nur Planer mit mindestens einer planbaren Dienstgruppe sehen die Bereiche der Dienstgruppen.
  const zeigeErinnerungen = darfAendern && !!abfragen && abfragen.gruppen.length > 0;
  // Der Bereich „Zauberstab“ (Z1-1): dieselben Dienstgruppen wie die Erinnerungen, ein eigener Wert je Dienstgruppe.
  const zeigeZauber = zeigeErinnerungen && !!zauberAnschluss;

  // EINE Gruppenwahl für Verfügbarkeit, Erinnerungen und Zauberstab (EO-1).
  const gruppenWahl = useGruppenWahl(zeigeErinnerungen && abfragen ? abfragen.gruppen : []);
  const erinnerungen = useErinnerungsplan(
    zeigeErinnerungen ? abfragen : undefined,
    gruppenWahl.gruppeId,
  );
  const zauber = useZauberRegeln(
    zeigeZauber && abfragen && zauberAnschluss
      ? {
          lesen: zauberAnschluss.lesen,
          speichern: zauberAnschluss.speichern,
          ich,
          gruppen: abfragen.gruppen,
          heute: abfragen.heute,
          mitglieder: zauberAnschluss.mitglieder,
          namen: zauberAnschluss.namen,
        }
      : undefined,
    gruppenWahl.gruppeId,
  );

  const { anzeige, setzen: anzeigeSetzen, abgleichFehler } = useMeineAnzeigeAendern();
  const pp = usePpSchalter(darfAendern, ppSchalter);
  // Die Ablage „ProPresenter“: EINMAL gelesen, für Übersicht und Bereich (Takt wie bisher im Abschnitt).
  const ppAblage = usePpAblage(true, ABSCHNITT_TAKT_MS, ppLesen);
  const lage = ppLage(ppAblage.ablage, ppAblage.fehler);

  const gesperrt = !darfAendern || stand === null || stand.fehler !== null;

  // Was ungespeichert ist – nur Planer, nur mit gelesenem Stand. `wahl` kann sich nur bei `!gesperrt` ändern.
  const liveGeaendert = !gesperrt && wahl !== stand.betriebsart;
  const anzahl = anzahlAenderungen({
    live: liveGeaendert,
    art: darfAendern && erinnerungen.artGeaendert,
    plan: darfAendern && erinnerungen.planGeaendert,
    pp: pp.geaendert,
    zauber: darfAendern && zauber.geaendert,
  });
  const zeigeLeiste = darfAendern && anzahl > 0;

  useEffect(() => {
    onGeaendert?.(zeigeLeiste);
    return () => onGeaendert?.(false);
  }, [zeigeLeiste, onGeaendert]);

  // Neu laden oder Tab schließen mit Ungespeichertem: der Hinweis des Browsers – nur solange es Änderungen gibt.
  useEffect(() => {
    if (!zeigeLeiste) return;
    const warnen = (e: BeforeUnloadEvent) => {
      e.preventDefault();
      e.returnValue = '';
    };
    window.addEventListener('beforeunload', warnen);
    return () => window.removeEventListener('beforeunload', warnen);
  }, [zeigeLeiste]);

  /** Speichert die Betriebsart – `null`: geklappt, sonst der Satz für den Planer. */
  const betriebsartSpeichern = async (aktuell: EinstellungenStand): Promise<string | null> => {
    try {
      const r = await speichern({ betriebsart: wahl }, ich, aktuell.gespeichert?.version ?? null);
      if (r.ok) {
        setStand({
          betriebsart: wahl,
          gespeichert: r.daten ?? aktuell.gespeichert,
          unlesbar: false,
          fehler: null,
        });
        return null;
      }
      if (r.grund === 'konflikt' && r.jetzt !== undefined) {
        const jetzt = r.jetzt;
        const inhalt = jetzt ? einstellungenAus(jetzt.inhalt) : null;
        // Steht schon genau das da, was gewünscht war (etwa ein früherer Versuch war doch angekommen): fertig.
        if (jetzt && inhalt?.betriebsart === wahl) {
          setStand({ betriebsart: wahl, gespeichert: jetzt, unlesbar: false, fehler: null });
          return null;
        }
        setStand({
          betriebsart: inhalt?.betriebsart ?? STANDARD_BETRIEBSART,
          gespeichert: jetzt,
          unlesbar: jetzt !== null && inhalt === null,
          fehler: null,
        });
        setWahl(inhalt?.betriebsart ?? STANDARD_BETRIEBSART);
        return `${jetzt?.von.name ?? 'Ein anderer'} hat das inzwischen geändert – nichts überschrieben. Hier steht jetzt der neue Stand.`;
      }
      return einstellungenFehlerText(r.grund, false);
    } catch (e) {
      return fehlerMeldung(e).text;
    }
  };

  /**
   * **Ein „Speichern“ für die ganze Seite** (R1), aber nur, was sich geändert hat: die Betriebsart und der Erinnerungsplan
   * der gewählten Dienstgruppe sind zwei getrennte Werte. Scheitert einer, sagt die Meldung welcher; der andere bleibt
   * gespeichert (sein Stand ist nachgezogen, ein zweiter Klick schreibt ihn nicht noch einmal). Nichts wird wiederholt.
   */
  const speichernKlick = async () => {
    if (stand === null) return;
    const betriebsartNoetig = wahl !== stand.betriebsart;
    if (!betriebsartNoetig && !erinnerungen.geaendert && !pp.geaendert && !zauber.geaendert) return;
    setArbeitet(true);
    setProblem(null);
    try {
      const probleme: string[] = [];
      const gespeichertes: string[] = [];
      if (betriebsartNoetig) {
        const m = await betriebsartSpeichern(stand);
        if (m === null) gespeichertes.push('Live-Ansicht');
        else probleme.push(`Live-Ansicht: ${m}`);
      }
      if (pp.geaendert) {
        const m = await pp.speichern(ich);
        if (m === null) gespeichertes.push('ProPresenter');
        else probleme.push(`ProPresenter: ${m}`);
      }
      if (erinnerungen.geaendert) {
        const name = erinnerungen.gruppe?.name ?? 'Dienstgruppe';
        const r = await erinnerungen.speichern();
        if (r.art === 'ok') gespeichertes.push(`Erinnerungen für ${name}`);
        else if (r.art === 'fehler') probleme.push(`Erinnerungen für ${name}: ${r.text}`);
      }
      if (zauber.geaendert) {
        const name = zauber.gruppe?.name ?? 'Dienstgruppe';
        const r = await zauber.speichern();
        if (r.art === 'ok') gespeichertes.push(`Zauberstab für ${name}`);
        else if (r.art === 'fehler') probleme.push(`Zauberstab für ${name}: ${r.text}`);
      }
      // Alles geklappt: nichts zu melden, die Leiste verschwindet von selbst (der Stand ist nachgezogen).
      if (probleme.length === 0) return;
      setProblem(
        [
          ...probleme,
          ...(gespeichertes.length ? [`Gespeichert: ${gespeichertes.join(', ')}.`] : []),
        ].join(' '),
      );
    } finally {
      setArbeitet(false);
    }
  };

  /** Die Entwürfe der gewählten Dienstgruppe (Verfügbarkeit, Erinnerungen, Zauberstab) zurück auf den gelesenen Stand. */
  const gruppeVerwerfen = () => {
    erinnerungen.verwerfen();
    zauber.verwerfen();
  };

  /** Alles zurück auf den gelesenen Stand – die Betriebsart hier, Plan und Art im Erinnerungs-Hook. */
  const verwerfen = () => {
    if (stand) setWahl(stand.betriebsart);
    gruppeVerwerfen();
    pp.verwerfen();
    setProblem(null);
  };

  const meldung = problem && (
    <p className={styles.meldung} role="alert">
      {problem}
    </p>
  );

  // ---- Übersicht und Unterseiten (EO-1)

  const sichtbar = sichtbareBereiche({
    darfAendern,
    dienstgruppen: zeigeErinnerungen,
    zauber: zeigeZauber,
    propresenter: ppZeigen(lage),
  });
  // Eine Unterseite, die man nicht sehen darf, zeigt die Übersicht. Ausnahme „ProPresenter“: Wer die Adresse kennt, bekommt
  // „wird geladen“ bzw. „nicht eingerichtet“ – die Zeile in der Übersicht gibt es nur mit Rechnern.
  const aktiv: EinstellungenBereich | null =
    bereichGewuenscht !== null &&
    (sichtbar.includes(bereichGewuenscht) || bereichGewuenscht === 'propresenter')
      ? bereichGewuenscht
      : null;

  // Beim Öffnen einer Unterseite (und zurück) steht der Rollbereich oben – nicht dort, wo man in der Übersicht gerollt hatte.
  // Der Rollbereich ist der nächste Vorfahr mit `overflow-y: auto|scroll` (der `ErweiterungsRahmen` rollt, nicht das Dokument);
  // nie `scrollIntoView` (das rollt alle Behälter darüber), und das Dokument fasst `seiteNachOben` an, nicht wir.
  const seiteRef = useRef<HTMLElement>(null);
  const erstesMal = useRef(true);
  useLayoutEffect(() => {
    if (erstesMal.current) {
      erstesMal.current = false;
      return;
    }
    for (let k = seiteRef.current?.parentElement ?? null; k; k = k.parentElement) {
      const y = window.getComputedStyle(k).overflowY;
      if (y === 'auto' || y === 'scroll') {
        k.scrollTop = 0;
        return;
      }
    }
  }, [aktiv]);

  const ungespeichertJe: Partial<Record<EinstellungenBereich, boolean>> = {
    verfuegbarkeit: darfAendern && erinnerungen.artGeaendert,
    erinnerungen: darfAendern && erinnerungen.planGeaendert,
    zauberstab: darfAendern && zauber.geaendert,
    live: liveGeaendert,
    propresenter: pp.geaendert,
  };

  const staende: Record<EinstellungenBereich, Stand> = {
    anzeige: anzeigeStand(anzeige),
    verfuegbarkeit: verfuegbarkeitStand({ ...erinnerungen, art: erinnerungen.art }),
    erinnerungen: erinnerungenStand(erinnerungen),
    zauberstab: zauberStand(zauber),
    live: liveStand(stand, wahl),
    propresenter: ppStand({
      ablageFehler: lage.art === 'fehler',
      schalter: pp.stand,
      mitschalten: pp.wahl,
      etikett: ppEtikett(lage),
    }),
    bildschirme: BILDSCHIRME_STAND,
  };

  // Die Wahl der Dienstgruppe: die Überschrift ist der Knopf (bei nur einer Gruppe deren Name). Während gespeichert wird,
  // wechselt nichts (vorher sperrte `disabled` die Auswahlfelder).
  const dienstgruppeWahl: ReactNode = zeigeErinnerungen && abfragen && (
    <TitelWahl
      titel="Dienstgruppe"
      ebene={3}
      optionen={abfragen.gruppen.map((g) => ({ wert: String(g.id), text: g.name }))}
      wert={String(gruppenWahl.gruppeId ?? '')}
      onWahl={(id) => {
        if (!arbeitet)
          gruppenWahl.waehle(
            Number(id),
            erinnerungen.geaendert || zauber.geaendert,
            gruppeVerwerfen,
          );
      }}
    />
  );

  const oeffnen = (b: EinstellungenBereich | null) => onBereich?.(b);

  const zusatz =
    aktiv === 'propresenter' && ppEtikett(lage) ? (
      <Etikett ton={ppEtikett(lage)?.ton ?? 'neutral'}>{ppEtikett(lage)?.text}</Etikett>
    ) : undefined;

  return (
    <section
      ref={seiteRef}
      className={styles.seite}
      aria-labelledby={aktiv === null ? UEBERSICHT_TITEL_ID : BEREICH_TITEL_ID}
    >
      {aktiv === null ? (
        <EinstellungenUebersicht
          bereiche={sichtbar}
          staende={staende}
          ungespeichert={ungespeichertJe}
          dienstgruppe={dienstgruppeWahl}
          onOeffnen={oeffnen}
        />
      ) : (
        <>
          <EinstellungenUnterseitenKopf
            bereich={aktiv}
            dienstgruppe={dienstgruppeWahl}
            zusatz={zusatz}
            onZurueck={() => oeffnen(null)}
          />
          {aktiv === 'anzeige' && (
            <MeineAnzeigeTeil
              anzeige={anzeige}
              setzen={anzeigeSetzen}
              abgleichFehler={abgleichFehler}
            />
          )}
          {aktiv === 'verfuegbarkeit' && (
            <VerfuegbarkeitAbschnitt z={erinnerungen} gesperrt={arbeitet} />
          )}
          {aktiv === 'erinnerungen' && (
            <ErinnerungsplanAbschnitt z={erinnerungen} gesperrt={arbeitet} />
          )}
          {aktiv === 'zauberstab' && <ZauberstabAbschnitt z={zauber} gesperrt={arbeitet} />}
          {aktiv === 'live' && (
            <>
              <p className={styles.leise}>
                {darfAendern ? 'Ändern dürfen Planer. ' : 'Ändern dürfen nur Planer. '}
                Wer weiterklicken darf, steht in ChurchTools am Dienst („Erlaubt, die Live-Agenda zu
                steuern“).
              </p>
              {stand === null ? (
                <p className={styles.leise} role="status">
                  Wird geladen …
                </p>
              ) : (
                <div className={styles.wahl} role="radiogroup" aria-label="Live-Ansicht – für alle">
                  {BETRIEBSART_WAHL.map((w) => (
                    <label key={w.wert}>
                      <input
                        type="radio"
                        name="betriebsart"
                        checked={wahl === w.wert}
                        disabled={gesperrt || arbeitet}
                        onChange={() => setWahl(w.wert)}
                      />
                      <span>
                        {w.label}
                        <small>{w.erklaerung}</small>
                      </span>
                    </label>
                  ))}
                </div>
              )}
              {stand?.fehler && (
                <>
                  <p className={styles.fehler} role="alert">
                    {einstellungenFehlerText(stand.fehler, true)}
                  </p>
                  <FensterKnopf art="zweit" onClick={laden}>
                    Nochmal versuchen
                  </FensterKnopf>
                </>
              )}
            </>
          )}
          {aktiv === 'propresenter' && (
            <ProPresenterAbschnitt
              lage={lage}
              zeitzone={zeitzone}
              kinder={<PpSchalterTeil z={pp} darfAendern={darfAendern} arbeitet={arbeitet} />}
            />
          )}
          {aktiv === 'bildschirme' && darfAendern && (
            <BildschirmeAbschnitt gruppen={dienstgruppen} />
          )}
        </>
      )}
      {/* Fenster und Rückfragen stehen auf der Seite, nicht in den Bereichen: „Zurück“ im Browser nimmt den Bereich weg,
          während ein Fenster offen ist – ein Fenster im Bereich bliebe sonst mit offenem Zustand zurück. */}
      {erinnerungen.einrichtenOffen && erinnerungen.gruppe && erinnerungen.einrichten && (
        <EinrichtenFenster
          gruppe={erinnerungen.gruppe}
          gruppenIds={erinnerungen.einrichten.gruppenIds(erinnerungen.gruppe.id)}
          anschluss={erinnerungen.einrichten.anschluss}
          onGelaufen={erinnerungen.neuLesen}
          onClose={erinnerungen.einrichtenSchliessen}
        />
      )}
      {gruppenWahl.wechselFrage !== null && (
        <ConfirmDialog
          title="Änderungen verwerfen?"
          message={`Für ${gruppenWahl.gruppe?.name ?? 'diese Dienstgruppe'} ist noch etwas nicht gespeichert (Verfügbarkeit, Erinnerungen oder Zauberstab). Beim Wechsel zu ${gruppenWahl.wechselFrage.name} gehen die Änderungen verloren.`}
          confirmLabel="Verwerfen und wechseln"
          onConfirm={() => gruppenWahl.bestaetigen(gruppeVerwerfen)}
          onCancel={gruppenWahl.abbrechen}
        />
      )}
      {zeigeLeiste ? (
        // Die Leiste klebt unten und bleibt beim Scrollen sichtbar – gestaltet nach `.sendeLeiste` in `Planen.module.scss`,
        // Markup nach `useEinteilen.tsx` („N Entwürfe noch nicht gesendet“). Bewusst lokal gebaut, kein geteilter Baustein.
        <div className={styles.leiste} role="group" aria-label="Noch nicht gespeichert">
          {meldung}
          <span role="status">
            {aenderungenText(anzahl)}
            {zauber.fehlerAnzahl > 0 && aktiv !== 'zauberstab' && (
              <small className={styles.leistenHinweis}>
                Zauberstab: bitte die markierten Felder prüfen
              </small>
            )}
          </span>
          <span className={styles.leisteKnoepfe}>
            <FensterKnopf art="loeschen" disabled={arbeitet} onClick={verwerfen}>
              Verwerfen
            </FensterKnopf>
            <FensterKnopf
              // Ungültige Felder im Zauberstab sperren das Speichern (der Bereich nennt die Felder).
              disabled={arbeitet || zauber.fehlerAnzahl > 0}
              onClick={() => void speichernKlick()}
            >
              {arbeitet ? 'Wird gespeichert …' : 'Speichern'}
            </FensterKnopf>
          </span>
        </div>
      ) : (
        meldung
      )}
    </section>
  );
}

/** Die Schalter von „Meine Anzeige“ – Wortlaut aus dem abgenommenen Entwurf `live-2.html`, Abschnitt 8. */
const SCHALTER: { feld: keyof MeineAnzeige; label: string }[] = [
  {
    feld: 'minutenKnoepfe',
    label: '„−1 / +1 Min“ in der Live-Ansicht zeigen (wie in ChurchTools)',
  },
  { feld: 'schnittBeimPlanen', label: 'Durchschnitt beim Ablauf bearbeiten zeigen' },
  { feld: 'rueckblick', label: 'Rückblick im Termin zeigen' },
  { feld: 'spalteSchnitt', label: 'Spalte „Ø bisher“' },
  { feld: 'spalteAbweichung', label: 'Spalte „±“' },
  { feld: 'infosMeinerGruppen', label: 'Infos meiner Dienstgruppen in der Live-Ansicht' },
];

function MeineAnzeigeTeil({
  anzeige,
  setzen,
  abgleichFehler,
}: {
  anzeige: MeineAnzeige;
  setzen: (teil: Partial<MeineAnzeige>) => void;
  abgleichFehler: boolean;
}) {
  return (
    <>
      <p className={styles.leise}>Gilt für dich auf allen deinen Geräten.</p>
      <div className={styles.haken}>
        {SCHALTER.map((sch) => (
          <label
            key={sch.feld}
            className={RUECKBLICK_SPALTEN.includes(sch.feld) ? styles.eingerueckt : undefined}
          >
            <input
              type="checkbox"
              checked={anzeige[sch.feld]}
              // Die zwei Spalten gehören zum Rückblick: Ist er aus, sind sie ausgegraut (ihr Wert bleibt erhalten).
              disabled={RUECKBLICK_SPALTEN.includes(sch.feld) && !anzeige.rueckblick}
              onChange={(e) => setzen({ [sch.feld]: e.target.checked })}
            />
            <span>{sch.label}</span>
          </label>
        ))}
      </div>
      {abgleichFehler && (
        <p className={styles.leise} role="status">
          Noch nicht in ChurchTools gespeichert – deine Auswahl gilt vorerst nur auf diesem Gerät
          und wird nachgeholt.
        </p>
      )}
    </>
  );
}
