import { lazy, Suspense, useCallback, useEffect, useRef, useState } from 'react';
import { FehlerKasten } from '@ui/erweiterung/ErweiterungsSeite';
import { fehlerMeldung, type Fehlermeldung } from '@ui/ct/fehlerMeldung';
import { TitelWahl } from '@ui/bedienung/TitelWahl';
import { gemeindeZeitzone, heuteImKalender, tagAusIso } from '@shared/ct/zeit';
import type { ProtokollGruppe } from '@shared/protokolle/gruppen';
import { protokollSchluessel, type Sitzung } from '@shared/protokolle/sitzungen';
import { naechsteNach } from '@shared/protokolle/planen';
import type { TeilenRahmen } from './ProtokollTeilen';
import type { Aufgabe } from '@shared/protokolle/aufgaben';
import {
  ablehnen,
  annehmen,
  aufsNaechsteMal,
  neuerVorschlag,
  offeneFuer,
  uebernommenFuer,
  vorschlagAendern,
  zielSitzung,
  zugeordneteSitzung,
  zuordnen,
  vertagtVon,
  zurueckziehen,
  type Vorschlag,
} from '@shared/protokolle/vorschlaege';
import { ladeMitarbeit, ladeSitzungen, type GruppenSitzungen } from './lesen';
import { VorschlaegeKarte, type VorschlagAktionen } from './Vorschlaege';
import { SitzungWaehlen, VorschlagAblehnen, VorschlagFenster } from './VorschlagFenster';
import { vorschlagEinreichen, vorschlagSchreiben } from './vorschlaegeSchreiben';
import { freigabeZuruecknehmen } from './schreiben';
import { ConfirmDialog } from '@ui/fenster/ConfirmDialog';
import { Toast } from '@ui/fenster/Toast';
import { useToast } from '@ui/fenster/useToast';
import { loeschbar } from '@shared/protokolle/loeschen';
import { ProtokollLoeschen } from './ProtokollLoeschen';
import { SitzungAnsicht } from './SitzungAnsicht';
import { SitzungZeile } from './SitzungZeile';
import { SitzungenAlle, ALLE } from './SitzungenAlle';
import { ProtokollBeginnen } from './ProtokollBeginnen';
import { ProtokollNachtragen } from './ProtokollNachtragen';
import { NochOhneProtokoll } from './NochOhneProtokoll';
import { SitzungFestlegen } from './SitzungFestlegen';
import { SitzungBearbeiten } from './SitzungBearbeiten';
import { NaechsteSitzung } from './NaechsteSitzung';
import { ProtokollNeu } from './ProtokollNeu';
import { HinzufuegenMenue, type Option } from '@ui/bedienung/OptionWaehlen';
import { HANDY_BREITE, useMedienAbfrage } from '@ui/bedienung/useMedienAbfrage';
import { darfSchreibenIn, darfSitzungFestlegen, istLeitungIn } from '@shared/protokolle/zugang';
import styles from './Sitzungen.module.scss';

// Der Editor (BlockNote, gut 1 MB) wird erst geladen, wenn die Leitung ein Protokoll schreibt (S4-1) – wer nur liest,
// lädt ihn nie.
const ProtokollSchreiben = lazy(() =>
  import('./ProtokollSchreiben').then((m) => ({ default: m.ProtokollSchreiben })),
);

type Zustand =
  | { art: 'laedt' }
  | { art: 'fehler'; fehler: Fehlermeldung }
  | { art: 'fertig'; daten: GruppenSitzungen; aufgaben: Aufgabe[]; vorschlaege: Vorschlag[] };

/**
 * Von der Startseite (S3-3) oder der Suche (S3-4b) gewählt: diese Gruppe – und, wenn angegeben, gleich diese Sitzung
 * öffnen und zu diesem Tagesordnungspunkt springen.
 */
export interface SitzungsAuswahl {
  gruppe: number;
  sitzung?: string;
  /** Block-ID des Tagesordnungspunkts. */
  punkt?: string | null;
}

/**
 * **Reiter „Sitzungen“** (Bauplan S3-2, Entwurf 7): je Gruppe „Kommend“ (Termine mit Besprechungsanfrage,
 * Gruppentreffen, begonnene Protokolle) und „Protokolle“ (freigegeben). Ein Tipp öffnet die Sitzung zum Lesen – einen
 * Entwurf, wenn man schreiben darf (Leitung oder „Schreibt mit“, W16), im Editor (S4-1). Ohne Protokoll kann es dort
 * beginnen, wer schreiben darf (S5-1, W16); danach öffnet es sich gleich im Editor. Die Leitung legt die nächste Sitzung fest – im Protokoll (Bereich
 * Termine) oder außerordentlich über „Neue Sitzung“ (S5-2, dasselbe Fenster) – und ändert oder sagt sie ab (K2b).
 * Bei mehreren Gruppen wählt man sie oben.
 */
export function Sitzungen({
  modul,
  gruppen,
  ich,
  vollerName = ich.name,
  gemeinde = null,
  schreibbar = [],
  auswahl = null,
}: {
  modul: number;
  gruppen: ProtokollGruppe[];
  /** Wer angemeldet ist – für die Schreibsperre („Alwin schreibt gerade“). */
  ich: { person: number; name: string };
  /** Vor- und Nachname – so steht man unter einem Vorschlag und im Protokoll („vorgeschlagen von …“, S5-4). */
  vollerName?: string;
  /** Name der Gemeinde – oben rechts auf dem PDF eines Protokolls (S6-3b). */
  gemeinde?: string | null;
  /**
   * Kategorien, in denen man schreiben darf (`Start.schreibbar`) – dort öffnet ein Entwurf im Editor (S4-1). Ob man auch
   * Leitung ist, sagt erst die Einstellung der Gruppe (`istLeitungIn`, W16).
   */
  schreibbar?: readonly number[];
  auswahl?: SitzungsAuswahl | null;
}) {
  const [gruppeId, setGruppeId] = useState<number | null>(
    auswahl?.gruppe ?? gruppen[0]?.id ?? null,
  );
  // Ohne gewählte Gruppe (Sprung von Startseite/Suche) startet der Reiter mit „Alle Gruppen“ – bei nur einer Gruppe gibt
  // es diese Ansicht nicht.
  const [alleGruppen, setAlleGruppen] = useState(!auswahl && gruppen.length > 1);
  const inAlle = alleGruppen && gruppen.length > 1;
  const [zustand, setZustand] = useState<Zustand>({ art: 'laedt' });
  const [offen, setOffen] = useState<Sitzung | null>(null);
  const [beginnt, setBeginnt] = useState<Sitzung | null>(null);
  // „Protokoll nachtragen“ (v1.0.1): Fenster für frühere Treffen ohne Protokoll.
  const [nachtragen, setNachtragen] = useState(false);
  // „Nächste Sitzung festlegen“ (aus dieser Sitzung) oder „Neue Sitzung“ (S5-2).
  // „Neues Protokoll“ ohne Termin (K2a).
  const [neu, setNeu] = useState(false);
  const [festlegen, setFestlegen] = useState<{
    art: 'naechste' | 'neu';
    bis: Sitzung | null;
  } | null>(null);
  // „Sitzung bearbeiten“ (K2b) – aus der Ansicht oder dem Kasten „Nächste Sitzung“.
  const [bearbeiten, setBearbeiten] = useState<Sitzung | null>(null);
  // Die gewünschte Sitzung gilt nur für das erste Laden – danach bestimmt die Bedienung hier.
  const wunsch = useRef(auswahl?.sitzung);
  const [zuPunkt, setZuPunkt] = useState<string | null>(auswahl?.punkt ?? null);
  // „Öffnen“ im Fenster eines früheren Protokolls (K3b-2): Woher man kam – „Zurück“ führt wieder dorthin.
  const [herkunft, setHerkunft] = useState<string | null>(null);
  // Vorschläge (S5-4): das offene Fenster und eine Meldung, wenn eine Aktion in der Karte scheiterte.
  const [vorschlagFenster, setVorschlagFenster] = useState<
    | { art: 'neu'; id: string; sitzung?: string }
    | { art: 'aendern'; v: Vorschlag }
    | { art: 'ablehnen'; v: Vorschlag }
    | { art: 'zuordnen'; v: Vorschlag }
    | null
  >(null);
  const [vorschlagFehler, setVorschlagFehler] = useState<string | null>(null);
  // „Freigabe zurücknehmen“ (S6-1): die Rückfrage und, falls es scheitert, warum.
  const [zuruecknehmen, setZuruecknehmen] = useState<{
    laeuft: boolean;
    fehler: string | null;
  } | null>(null);
  // „Löschen“ (W6): die Rückfrage – und danach ein Hinweis in der Liste.
  const [loeschen, setLoeschen] = useState(false);
  const { toast, showToast } = useToast();
  // Handy-Breite: „Neu ⌄“ klappt dort als Blatt von unten auf (`HinzufuegenMenue`).
  const handy = useMedienAbfrage(HANDY_BREITE);
  const gruppe = gruppen.find((g) => g.id === gruppeId) ?? gruppen[0] ?? null;

  const laden = useCallback(() => {
    if (!gruppe || inAlle) return;
    setZustand({ art: 'laedt' });
    setOffen(null);
    // Das Ziel gilt für das Laden, das es vorfand: Läuft ein zweites Laden schon, bevor das erste fertig ist
    // (React-Prüfmodus, „Erneut versuchen“), hat es dasselbe Ziel – und löscht den Sprung nicht.
    const ziel = wunsch.current;
    Promise.all([
      ladeSitzungen(modul, gruppe, gemeindeZeitzone()),
      ladeMitarbeit(modul, gruppe),
    ]).then(
      ([daten, { aufgaben, vorschlaege }]) => {
        setZustand({ art: 'fertig', daten, aufgaben, vorschlaege });
        if (ziel === undefined) return;
        wunsch.current = undefined;
        const s = [...daten.kommend, ...daten.protokolle].find((x) => x.schluessel === ziel);
        if (s) setOffen(s);
        else setZuPunkt(null);
      },
      (e: unknown) => setZustand({ art: 'fehler', fehler: fehlerMeldung(e) }),
    );
  }, [modul, gruppe, inAlle]);

  useEffect(laden, [laden]);

  // Still nachladen, ohne „Wird geladen …“: Der Editor bleibt offen (er hängt am Zustand „fertig“), nur „Kommend“ und
  // damit die nächste Sitzung sind danach frisch. Scheitert es, bleibt die alte Liste – das nächste Laden holt es nach.
  const nachladen = useCallback(() => {
    if (!gruppe || inAlle) return;
    Promise.all([
      ladeSitzungen(modul, gruppe, gemeindeZeitzone()),
      ladeMitarbeit(modul, gruppe),
    ]).then(
      ([daten, { aufgaben, vorschlaege }]) => {
        setZustand({ art: 'fertig', daten, aufgaben, vorschlaege });
        // Die offene Sitzung frisch aus der Liste – nach „Bearbeiten“ im Editor stimmen Titel und Zeit im Kopf. Der
        // Editor hängt nur an der Sitzungs-ID, ein neues Objekt lädt ihn nicht neu.
        setOffen(
          (o) =>
            o &&
            ([...daten.kommend, ...daten.protokolle].find((s) => s.schluessel === o.schluessel) ??
              o),
        );
      },
      () => {},
    );
  }, [modul, gruppe, inAlle]);

  // W16: Schreiben (Leitung und „Schreibt mit“) und Leitung sind zwei Fragen – die Regel steht in `@shared/protokolle/zugang`.
  // Schreiben: Editor, Protokoll beginnen/nachtragen/„Neues Protokoll“, Vorschläge übernehmen oder aufs nächste Mal.
  // Leitung: Sitzung festlegen/bearbeiten, Freigeben (auch zurücknehmen), Löschen, Vorschläge ablehnen.
  const darfSchreibenHier = (g: ProtokollGruppe) => darfSchreibenIn(g, schreibbar);
  const istLeitung =
    !!gruppe && zustand.art === 'fertig' && istLeitungIn(gruppe, schreibbar, zustand.daten.stufen);

  const alle =
    zustand.art === 'fertig' ? [...zustand.daten.kommend, ...zustand.daten.protokolle] : [];
  const darfFestlegen =
    !!gruppe && zustand.art === 'fertig' && darfSitzungFestlegen(gruppe, schreibbar, zustand.daten);
  // Bearbeiten darf die Leitung, was nicht freigegeben ist und einen Termin oder ein Protokoll hat (K2b).
  const darfBearbeiten = (s: Sitzung) =>
    istLeitung && s.kopf?.status !== 'frei' && (s.termin !== null || s.kopf !== null);
  // „Teilen / PDF“ (S6-3b): mit vollem Namen (sich selbst kennt man auch ohne Mitgliederliste) und der nächsten Sitzung.
  const teilenVon = (s: Sitzung): TeilenRahmen => ({
    gemeinde,
    ich: { person: ich.person, name: vollerName },
    naechste: naechsteNach(s, alle)?.beginn ?? null,
  });
  const naechsteVon = (s: Sitzung) => {
    const n = naechsteNach(s, alle);
    return (
      <NaechsteSitzung
        naechste={n}
        zeitzone={gemeindeZeitzone()}
        onFestlegen={
          darfFestlegen && s.kopf?.status !== 'frei'
            ? () => setFestlegen({ art: 'naechste', bis: s })
            : undefined
        }
        onAendern={
          n && darfBearbeiten(n) && s.kopf?.status !== 'frei' ? () => setBearbeiten(n) : undefined
        }
      />
    );
  };
  const bearbeitenFenster = (geoeffnetImEditor: boolean) =>
    bearbeiten &&
    gruppe &&
    gruppe.protokolle !== null &&
    zustand.art === 'fertig' && (
      <SitzungBearbeiten
        gruppe={gruppe}
        modul={modul}
        kategorie={gruppe.protokolle}
        sitzung={bearbeiten}
        sitzungen={alle}
        ich={ich}
        zeitzone={gemeindeZeitzone()}
        onFertig={() => {
          setBearbeiten(null);
          if (geoeffnetImEditor) {
            nachladen();
            return;
          }
          // Neu laden und die offene Sitzung wieder öffnen – nach einer Absage ist sie weg, dann die Liste.
          if (offen) wunsch.current = offen.schluessel;
          laden();
        }}
        onClose={() => setBearbeiten(null)}
      />
    );
  const festlegenFenster = (geoeffnetImEditor: boolean) =>
    festlegen &&
    gruppe &&
    gruppe.protokolle !== null &&
    zustand.art === 'fertig' &&
    zustand.daten.kalender !== null && (
      <SitzungFestlegen
        art={festlegen.art}
        gruppe={gruppe}
        modul={modul}
        kategorie={gruppe.protokolle}
        kalender={zustand.daten.kalender}
        sitzungen={alle}
        bis={festlegen.bis}
        ich={ich}
        zeitzone={gemeindeZeitzone()}
        onFestgelegt={(id) => {
          setFestlegen(null);
          if (geoeffnetImEditor) {
            nachladen();
            return;
          }
          // Aus der Liste oder der Ansicht: neu laden und die neue Sitzung öffnen.
          if (id !== null) wunsch.current = protokollSchluessel(id);
          laden();
        }}
        onClose={() => setFestlegen(null)}
      />
    );

  // Vorschläge (S5-4) – lesen und schreiben in „Mitarbeit“; jede Aktion liest frisch, schreibt und liest nach.
  const zone = gemeindeZeitzone();
  const heute = heuteImKalender(new Date(), zone);
  const mOrt = gruppe && gruppe.mitarbeit !== null ? { modul, kategorie: gruppe.mitarbeit } : null;
  const ichV = { person: ich.person, name: vollerName };
  const jetzt = () => new Date().toISOString();
  const kommend = zustand.art === 'fertig' ? zustand.daten.kommend : [];
  const vorschlaege = zustand.art === 'fertig' ? zustand.vorschlaege : [];
  const direkt = zustand.art === 'fertig' && zustand.daten.punkte === 'direkt';
  // Vorschläge (W16): übernehmen und aufs nächste Mal darf, wer schreibt; ablehnen nur die Leitung.
  const schreibtHier = !!gruppe && darfSchreibenHier(gruppe);
  const vorschlagSetzen = (v: Vorschlag) =>
    setZustand((z) =>
      z.art !== 'fertig'
        ? z
        : {
            ...z,
            vorschlaege: z.vorschlaege.some((x) => x.id === v.id)
              ? z.vorschlaege.map((x) => (x.id === v.id ? v : x))
              : [...z.vorschlaege, v],
          },
    );
  const vorschlagTun = async (id: string, f: (v: Vorschlag) => Vorschlag) => {
    if (!mOrt) return;
    setVorschlagFehler(null);
    try {
      vorschlagSetzen(await vorschlagSchreiben(mOrt, id, f));
    } catch (e) {
      setVorschlagFehler(fehlerMeldung(e).text);
    }
  };
  // Übernehmen und „Nächstes Mal“ brauchen eine festgelegte Sitzung; ablehnen geht immer.
  const vorschlagAktionen = (s: Sitzung | null): VorschlagAktionen => ({
    aendern: (v) => setVorschlagFenster({ art: 'aendern', v }),
    zurueckziehen: (v) => vorschlagTun(v.id, (x) => zurueckziehen(x, ichV, jetzt())),
    ...(schreibtHier && s
      ? {
          uebernehmen: (v: Vorschlag) => vorschlagTun(v.id, (x) => annehmen(x, s, ichV, jetzt())),
          naechstesMal: (v: Vorschlag) =>
            vorschlagTun(v.id, (x) => aufsNaechsteMal(x, s, ichV, jetzt())),
        }
      : {}),
    ...(istLeitung
      ? { ablehnen: (v: Vorschlag) => setVorschlagFenster({ art: 'ablehnen', v }) }
      : {}),
  });
  // Vorgemerkt ohne Sitzung (W17): ändern und zurückziehen wie sonst; eine Sitzung geben darf, wer schreibt – solange es
  // eine ab heute gibt. „Übernehmen“ gibt es hier nicht: Erst bekommt der Punkt eine Sitzung, dann entscheidet man dort.
  const abHeute = kommend.filter((s) => tagAusIso(s.beginn, zone) >= heute);
  const vorgemerktAktionen: VorschlagAktionen = {
    aendern: (v) => setVorschlagFenster({ art: 'aendern', v }),
    zurueckziehen: (v) => vorschlagTun(v.id, (x) => zurueckziehen(x, ichV, jetzt())),
    ...(schreibtHier && abHeute.length
      ? { zuordnen: (v: Vorschlag) => setVorschlagFenster({ art: 'zuordnen', v }) }
      : {}),
    ...(istLeitung
      ? { ablehnen: (v: Vorschlag) => setVorschlagFenster({ art: 'ablehnen', v }) }
      : {}),
  };
  // Gesammelte vertagte zählen nicht je Sitzung – die Zahl leuchtete sonst an jeder Zeile.
  // Ein vertagter Punkt geht nie zurück in die Sitzung, aus der er kommt – bleibt keine, gibt es nichts zu wählen.
  const waehlbar = (v: Vorschlag) => {
    const herkunft = vertagtVon(v)?.sitzung;
    return herkunft ? abHeute.filter((s) => s.kopf?.sitzung !== herkunft) : abHeute;
  };
  const vertagtAktionen = (v: Vorschlag): VorschlagAktionen =>
    waehlbar(v).length ? vorgemerktAktionen : { ...vorgemerktAktionen, zuordnen: undefined };
  const offeneFuerZeile = (s: Sitzung) =>
    offeneFuer(vorschlaege, s, kommend, heute, zone).filter(
      (v) => !vertagtVon(v) || zugeordneteSitzung(v, kommend),
    ).length;
  const uebernommenFuerZeile = (s: Sitzung) =>
    uebernommenFuer(vorschlaege, s, kommend, heute, zone);
  const vorschlagFensterAnzeigen = () => {
    if (!vorschlagFenster || !gruppe || !mOrt) return null;
    if (vorschlagFenster.art === 'ablehnen') {
      const v = vorschlagFenster.v;
      return (
        <VorschlagAblehnen
          vorschlag={v}
          onAblehnen={async (grund) => {
            vorschlagSetzen(
              await vorschlagSchreiben(mOrt, v.id, (x) => ablehnen(x, grund, ichV, jetzt())),
            );
            setVorschlagFenster(null);
          }}
          onClose={() => setVorschlagFenster(null)}
        />
      );
    }
    if (vorschlagFenster.art === 'zuordnen') {
      const v = vorschlagFenster.v;
      return (
        <SitzungWaehlen
          vorschlag={v}
          sitzungen={waehlbar(v)}
          zeitzone={zone}
          onWaehlen={async (s) => {
            vorschlagSetzen(
              await vorschlagSchreiben(mOrt, v.id, (x) => zuordnen(x, s, ichV, jetzt())),
            );
            setVorschlagFenster(null);
          }}
          onClose={() => setVorschlagFenster(null)}
        />
      );
    }
    const f = vorschlagFenster;
    const vorher = f.art === 'aendern' ? f.v : null;
    return (
      <VorschlagFenster
        gruppen={[
          {
            id: gruppe.id,
            name: gruppe.name,
            mitarbeit: mOrt.kategorie,
            sitzungen: abHeute,
            direkt,
          },
        ]}
        start={{ gruppe: gruppe.id, sitzung: f.art === 'neu' ? f.sitzung : null }}
        gruppeFest
        vorher={vorher}
        jetzt={vorher ? zielSitzung(vorher, kommend, heute, zone) : null}
        zeitzone={zone}
        onSpeichern={async ({ titel, text, ziel }) => {
          const x = { titel, text, ziel };
          vorschlagSetzen(
            f.art === 'aendern'
              ? await vorschlagSchreiben(mOrt, f.v.id, (y) => vorschlagAendern(y, x, ichV, jetzt()))
              : await vorschlagEinreichen(
                  mOrt,
                  neuerVorschlag({ id: f.id, gruppe: gruppe.id, ...x, ich: ichV, am: jetzt() }),
                ),
          );
          setVorschlagFenster(null);
        }}
        onClose={() => setVorschlagFenster(null)}
      />
    );
  };

  // Gelöscht (W6): zurück zur Liste der Gruppe – gibt es Termin oder Treffen noch, steht die Sitzung dort wieder „ohne
  // Protokoll“ (das ergibt das Laden von selbst).
  const geloescht = () => {
    setLoeschen(false);
    setOffen(null);
    setZuPunkt(null);
    setHerkunft(null);
    showToast('Protokoll gelöscht');
    laden();
  };

  if (!gruppe)
    return (
      <p className={styles.ruhig}>Du bist in keiner Gruppe, die hier Protokolle führen kann.</p>
    );

  // Die Überschrift ist die Gruppenwahl – mit „Alle Gruppen“ obenan, wenn es mehrere Gruppen gibt.
  const titelWahl = (
    <TitelWahl
      optionen={[
        ...(gruppen.length > 1 ? [{ wert: ALLE, text: 'Alle Gruppen' }] : []),
        ...gruppen.map((g) => ({ wert: String(g.id), text: g.name })),
      ]}
      wert={inAlle ? ALLE : String(gruppe.id)}
      onWahl={(v) => {
        setAlleGruppen(v === ALLE);
        if (v !== ALLE) setGruppeId(Number(v));
      }}
    />
  );

  if (inAlle)
    return (
      <SitzungenAlle
        modul={modul}
        gruppen={gruppen}
        ich={ich}
        vollerName={vollerName}
        schreibbar={schreibbar}
        titelWahl={titelWahl}
        onOeffnen={(g, schluessel) => {
          // Derselbe Weg wie der Sprung von Startseite und Suche: Gruppe wählen, das Laden öffnet die Sitzung (`wunsch`).
          wunsch.current = schluessel;
          setZuPunkt(null);
          setGruppeId(g);
          setAlleGruppen(false);
        }}
      />
    );

  if (
    offen?.kopf?.status === 'entwurf' &&
    zustand.art === 'fertig' &&
    gruppe.protokolle !== null &&
    darfSchreibenHier(gruppe)
  )
    return (
      <Suspense fallback={<p className={styles.ruhig}>Editor wird geladen …</p>}>
        {festlegenFenster(true)}
        {bearbeitenFenster(true)}
        <ProtokollSchreiben
          sitzung={offen}
          gruppe={gruppe.name}
          gruppeId={gruppe.id}
          modul={modul}
          kategorie={gruppe.protokolle}
          mitarbeit={gruppe.mitarbeit}
          protokolle={zustand.daten.protokolle}
          teile={zustand.daten.teile}
          ich={ich}
          zeitzone={gemeindeZeitzone()}
          naechste={naechsteVon(offen)}
          teilen={teilenVon(offen)}
          kommend={kommend}
          direkt={direkt}
          vollerName={vollerName}
          leitung={istLeitung}
          onVorschlag={vorschlagSetzen}
          onFreigegeben={() => {
            // Neu laden und gleich wieder öffnen – jetzt zum Lesen, mit „freigegeben am … von …“.
            wunsch.current = offen.schluessel;
            laden();
          }}
          onBearbeiten={darfBearbeiten(offen) ? () => setBearbeiten(offen) : undefined}
          onGeloescht={istLeitung ? geloescht : undefined}
          onZurueck={(geaendert) => {
            setOffen(null);
            if (geaendert) laden();
          }}
          onZuSitzung={(s, geaendert) => {
            setHerkunft(offen.schluessel);
            setZuPunkt(null);
            if (!geaendert) {
              setOffen(s);
              return;
            }
            // Gespeichert: neu laden (wie „Zurück“) und danach gleich das gewählte Protokoll öffnen.
            wunsch.current = s.schluessel;
            laden();
          }}
        />
      </Suspense>
    );

  const darfSchreiben = darfSchreibenHier(gruppe);
  /**
   * **Alles, was etwas hinzufügt, in EINEM grünen Knopf „Neu ⌄“** (B6, R3/E14) – vorher vier Knöpfe in der Kopfzeile von
   * „Kommend“, zwei davon grün. „Protokoll nachtragen“ ist seltener und steht hinter einer Linie. „Neue Sitzung“ braucht
   * einen Kalender – wer sie darf, darf also immer auch schreiben. Ohne Recht bleibt „Punkt vorschlagen“ allein.
   */
  const neuOptionen: Option[] = [
    ...(darfSchreiben
      ? [{ label: 'Neues Protokoll', onClick: () => setNeu(true) } satisfies Option]
      : []),
    ...(darfFestlegen
      ? [
          {
            label: 'Neue Sitzung',
            onClick: () => setFestlegen({ art: 'neu', bis: null }),
          } satisfies Option,
        ]
      : []),
    ...(mOrt
      ? [
          {
            label: 'Punkt vorschlagen',
            onClick: () => setVorschlagFenster({ art: 'neu', id: crypto.randomUUID() }),
          } satisfies Option,
        ]
      : []),
    ...(darfSchreiben
      ? [
          {
            label: 'Protokoll nachtragen',
            // Die Linie trennt das Seltenere vom Übrigen („Neues Protokoll“ steht für jeden, der nachtragen darf, davor).
            trenner: true,
            onClick: () => setNachtragen(true),
          } satisfies Option,
        ]
      : []),
  ];
  // „Protokoll beginnen“ – aus der geöffneten Sitzung, aus „Noch ohne Protokoll“ und aus „Protokoll nachtragen“.
  const beginnenFenster = () =>
    beginnt &&
    gruppe.protokolle !== null &&
    zustand.art === 'fertig' && (
      <ProtokollBeginnen
        sitzung={beginnt}
        gruppeId={gruppe.id}
        modul={modul}
        kategorie={gruppe.protokolle}
        mitarbeit={gruppe.mitarbeit}
        protokolle={zustand.daten.protokolle}
        teile={zustand.daten.teile}
        ich={ich}
        zeitzone={gemeindeZeitzone()}
        frueher={beginnt.kopf === null && tagAusIso(beginnt.beginn, zone) < heute}
        onBegonnen={(id) => {
          // Neu laden und gleich dieses Protokoll öffnen – als Entwurf im Editor (S4-1).
          setBeginnt(null);
          wunsch.current = protokollSchluessel(id);
          laden();
        }}
        onClose={() => setBeginnt(null)}
      />
    );

  if (offen && zustand.art === 'fertig')
    return (
      <>
        <SitzungAnsicht
          sitzung={offen}
          gruppe={gruppe.name}
          gruppeId={gruppe.id}
          protokolle={zustand.daten.protokolle}
          teile={zustand.daten.teile}
          aufgaben={zustand.aufgaben}
          vorschlaege={zustand.vorschlaege}
          zeitzone={gemeindeZeitzone()}
          springeZu={zuPunkt}
          mitlesen={
            gruppe.protokolle !== null ? { modul, kategorie: gruppe.protokolle } : undefined
          }
          naechste={naechsteVon(offen)}
          teilen={teilenVon(offen)}
          onBeginnen={darfSchreiben ? () => setBeginnt(offen) : undefined}
          // W17: einen Punkt für diese Sitzung vorschlagen – nur für kommende ab heute, nur mit „Mitarbeit“.
          onVorschlagen={
            mOrt && abHeute.some((s) => s.schluessel === offen.schluessel)
              ? () =>
                  setVorschlagFenster({
                    art: 'neu',
                    id: crypto.randomUUID(),
                    sitzung: offen.schluessel,
                  })
              : undefined
          }
          onBearbeiten={darfBearbeiten(offen) ? () => setBearbeiten(offen) : undefined}
          onZuruecknehmen={
            istLeitung && offen.kopf?.status === 'frei'
              ? () => setZuruecknehmen({ laeuft: false, fehler: null })
              : undefined
          }
          onLoeschen={
            istLeitung && gruppe.protokolle !== null && loeschbar(offen.kopf?.status)
              ? () => setLoeschen(true)
              : undefined
          }
          onZurueck={() => {
            setZuPunkt(null);
            setHerkunft(null);
            setOffen(
              (herkunft &&
                [...zustand.daten.kommend, ...zustand.daten.protokolle].find(
                  (x) => x.schluessel === herkunft,
                )) ||
                null,
            );
          }}
          onZuSitzung={(s) => {
            setHerkunft(offen.schluessel);
            setZuPunkt(null);
            setOffen(s);
          }}
        />
        {beginnenFenster()}
        {festlegenFenster(false)}
        {bearbeitenFenster(false)}
        {vorschlagFensterAnzeigen()}
        {loeschen && offen.kopf && gruppe.protokolle !== null && (
          <ProtokollLoeschen
            sitzung={offen}
            gruppe={{ id: gruppe.id, protokolle: gruppe.protokolle, mitarbeit: gruppe.mitarbeit }}
            modul={modul}
            ich={ichV}
            zeitzone={gemeindeZeitzone()}
            aufgaben={zustand.aufgaben}
            onFertig={geloescht}
            onClose={() => setLoeschen(false)}
          />
        )}
        {zuruecknehmen && offen.kopf && gruppe.protokolle !== null && (
          <ConfirmDialog
            title="Freigabe zurücknehmen?"
            message="Das Protokoll wird wieder ein Entwurf und lässt sich bearbeiten. Im Protokoll steht, wer es wann zurückgenommen hat. Das Gruppentreffen bleibt abgeschlossen, ein Beitrag in der Gruppe bleibt stehen. Beim nächsten Freigeben kannst du wieder Bescheid geben."
            confirmLabel="Zurücknehmen"
            beschaeftigt={zuruecknehmen.laeuft}
            onConfirm={() => {
              const ort = { modul, kategorie: gruppe.protokolle!, sitzung: offen.kopf!.sitzung };
              setZuruecknehmen({ laeuft: true, fehler: null });
              freigabeZuruecknehmen(ort, ichV).then(
                () => {
                  setZuruecknehmen(null);
                  wunsch.current = offen.schluessel;
                  laden();
                },
                (e: unknown) => setZuruecknehmen({ laeuft: false, fehler: fehlerMeldung(e).text }),
              );
            }}
            onCancel={() => setZuruecknehmen(null)}
          >
            {zuruecknehmen.fehler && <p role="alert">{zuruecknehmen.fehler}</p>}
          </ConfirmDialog>
        )}
      </>
    );

  return (
    <div className={styles.seite}>
      {toast && <Toast message={toast} />}
      <div className={styles.kopf}>
        {/* Die Überschrift ist die Gruppenwahl (eine Gruppe: einfache Überschrift) – keine Leiste, die am Handy überläuft. */}
        {titelWahl}
        {/* Ein grüner Knopf für alles, was etwas hinzufügt (R3/E14: „Immer wenn was Grünes kommt, ist es etwas hinzufügen“). */}
        {zustand.art === 'fertig' && (
          <HinzufuegenMenue label="Neu" titel="Neu" pfeil handy={handy} optionen={neuOptionen} />
        )}
      </div>
      {zustand.art === 'laedt' && <p className={styles.ruhig}>Wird geladen …</p>}
      {zustand.art === 'fehler' && <FehlerKasten fehler={zustand.fehler} onNochmal={laden} />}
      {zustand.art === 'fertig' && (
        <>
          {darfSchreiben && gruppe.protokolle !== null && (
            <NochOhneProtokoll
              modul={modul}
              gruppe={gruppe}
              daten={zustand.daten}
              zeitzone={zone}
              onBeginnen={setBeginnt}
            />
          )}
          <section className={styles.karte} aria-labelledby="kommend">
            <div className={styles.kartenkopf}>
              <h3 id="kommend">Kommend</h3>
              <span className={styles.anzahl}>{zustand.daten.kommend.length}</span>
            </div>
            {zustand.daten.kommend.length ? (
              <ul className={styles.liste}>
                {zustand.daten.kommend.map((s) => (
                  <SitzungZeile
                    key={s.schluessel}
                    s={s}
                    vorschlaege={offeneFuerZeile(s)}
                    uebernommen={uebernommenFuerZeile(s)}
                    onOeffnen={() => setOffen(s)}
                  />
                ))}
              </ul>
            ) : (
              <p className={styles.innen}>Keine kommenden Sitzungen.</p>
            )}
            {zustand.daten.kalender === null && (
              <p className={styles.fuss}>
                Für diese Gruppe ist noch kein Kalender gewählt – Termine erscheinen, sobald ein
                Admin ihn in den Einstellungen festlegt.
              </p>
            )}
            {zustand.daten.treffenNichtFreigegeben && (
              <p className={styles.fuss}>
                Die Gruppentreffen dieser Gruppe sind für dich in ChurchTools nicht freigegeben –
                hier stehen nur die Termine aus dem Kalender.
              </p>
            )}
          </section>
          {mOrt && (
            <VorschlaegeKarte
              gruppe={gruppe.id}
              leitung={istLeitung}
              liste={vorschlaege}
              kommend={kommend}
              heute={heute}
              zeitzone={zone}
              ich={ich.person}
              direkt={direkt}
              aktionen={vorschlagAktionen}
              vorgemerktAktionen={vorgemerktAktionen}
              vertagtAktionen={vertagtAktionen}
              fehler={vorschlagFehler}
            />
          )}
          {vorschlagFensterAnzeigen()}
          {festlegenFenster(false)}
          {beginnenFenster()}
          {nachtragen && gruppe.protokolle !== null && (
            <ProtokollNachtragen
              gruppeId={gruppe.id}
              gruppeName={gruppe.name}
              modul={modul}
              kategorie={gruppe.protokolle}
              mitarbeit={gruppe.mitarbeit}
              kalender={zustand.daten.kalender}
              kommend={zustand.daten.kommend}
              protokolle={zustand.daten.protokolle}
              teile={zustand.daten.teile}
              ich={ich}
              zeitzone={zone}
              onBegonnen={(id) => {
                setNachtragen(false);
                wunsch.current = protokollSchluessel(id);
                laden();
              }}
              onClose={() => setNachtragen(false)}
            />
          )}
          {neu && (
            <ProtokollNeu
              modul={modul}
              gruppen={gruppen.filter(darfSchreibenHier)}
              start={gruppe.id}
              ich={ich}
              zeitzone={gemeindeZeitzone()}
              onAngelegt={(g, id) => {
                // Die neue Sitzung gleich im Editor öffnen – auch, wenn im Fenster eine andere Gruppe gewählt wurde.
                setNeu(false);
                wunsch.current = protokollSchluessel(id);
                if (g === gruppe.id) laden();
                else setGruppeId(g);
              }}
              onClose={() => setNeu(false)}
            />
          )}
          <section className={styles.karte} aria-labelledby="protokolle">
            <div className={styles.kartenkopf}>
              <h3 id="protokolle">Protokolle</h3>
              <span className={styles.anzahl}>{zustand.daten.protokolle.length}</span>
            </div>
            {zustand.daten.protokolle.length ? (
              <ul className={styles.liste}>
                {zustand.daten.protokolle.map((s) => (
                  <SitzungZeile key={s.schluessel} s={s} onOeffnen={() => setOffen(s)} />
                ))}
              </ul>
            ) : (
              <p className={styles.innen}>Noch keine freigegebenen Protokolle.</p>
            )}
          </section>
        </>
      )}
    </div>
  );
}
