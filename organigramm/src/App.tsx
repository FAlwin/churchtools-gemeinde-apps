import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ErweiterungsSeite, type SeitenZustand } from '@ui/erweiterung/ErweiterungsSeite';
import { fehlerMeldung } from '@ui/ct/fehlerMeldung';
import { CenterMessage } from '@ui/bedienung/CenterMessage';
import { ApiError } from '@ui/ct/fehler';
import { SuchLupe } from '@ui/bedienung/SuchLupe';
import type { Reiter } from '@ui/bedienung/ReiterLeiste';
import { HANDY_BREITE, useMedienAbfrage } from '@ui/bedienung/useMedienAbfrage';
import { baumOhneTypen, knotenNachId, type Knoten } from '@shared/organigramm/gruppen';
import { bereicheSortiert, praesentationAus } from '@shared/organigramm/praesentation';
import {
  alleAuf,
  alleZu,
  anfangsOffen,
  knotenAmPfad,
  pfadVon,
  sichtbarerBaum,
} from '@shared/organigramm/ansichten';
import {
  hatBereich,
  personenGrenze,
  personenImBereich,
  sichtbereich,
} from '@shared/organigramm/sichtbereich';
import { hinweiseAus, mehrfachZeilen } from '@shared/organigramm/hinweise';
import { istGewollt } from '@shared/organigramm/gewollt';
import { findbarePersonen, sucheImBaum } from '@shared/organigramm/suche';
import {
  andereStellen,
  mehrfachStellen,
  mehrfachWege,
  sprungSperre,
  unterSpitze,
} from '@shared/organigramm/stellen';
import type { Mitglied } from '@shared/organigramm/mitglieder';
import { rollenZurWahl, type PersonenWahl } from '@shared/organigramm/personen';
import { ladeStart, type Start } from './start';
import {
  dazu,
  gescheiterteGruppen,
  ladeMitglieder,
  ungeladeneGruppen,
  type MitgliederDaten,
} from './ladeMitglieder';
import { ladeEinsaetze, type EinsaetzeStand } from './ladeEinsaetze';
import { Organigramm } from './Organigramm';
import { SprungZurueck } from './SprungZurueck';
import { useSprung } from './useSprung';
import { GruppenFenster } from './GruppenFenster';
import { Personen } from './Personen';
import { PersonFenster } from './PersonFenster';
import { Hinweise } from './Hinweise';
import { Praesentation, type Stand } from './Praesentation';
import { ladePlan } from './plan';
import { planAlsBaum, planBaum, planGruppen, type PlanAenderungen } from '@shared/organigramm/plan';
import { NeueGliederung } from './NeueGliederung';
import { ladeSichtbarkeit } from './sichtbarkeitSpeicher';
import { useGewollt } from './useGewollt';
import { EinstellungenFenster } from './EinstellungenFenster';
import { ALLES_SICHTBAR, type Sichtbarkeit } from '@shared/organigramm/sichtbarkeit';
import type { Versioniert } from '@shared/ct/versionierterWert';
import type { ZugangLage } from '@shared/organigramm/zugangSoll';
import { ladeZugangLage } from './zugangDaten';
import { ZugangEinrichtung } from './ZugangEinrichtung';
import { ZugangHinweis } from './ZugangHinweis';
import { PdfFenster } from './PdfFenster';
import { KinderJugend } from './KinderJugend';
import { ladeEinrichtung, type EinrichtungLesen } from './gruppenwechselSpeicher';
import { EinrichtungUnlesbar, NichtEingerichtet } from './EinrichtungSeite';
import { kjZugang } from '@shared/organigramm/gruppenwechselSicht';
import type { RollenFilter } from './kastenPersonen';
import {
  leseAnsicht,
  lesePersonen,
  leseRollenAus,
  merkeAnsicht,
  merkePersonen,
  merkeRollenAus,
  type BaumAnsicht,
} from './auswahl';

type Ansicht = 'organigramm' | 'personen' | 'hinweise' | 'kinder' | 'gliederung';
/**
 * Die Reiter: „Kinder & Jugend“ (O9-2) nur für Leitungen der Stufen, Bereichsleitung und Admins; Personen und Hinweise
 * nur mit eigenem Bereich. Der Plan „neue Gliederung“ (O7, nur für Gruppen-Admins) ist seit R13 (20.11.2026) kein Reiter
 * mehr, sondern ein Eintrag im „⋯“ des Reiters Organigramm – er hat nur noch die Adresse `#gliederung`.
 */
function reiterFuer(bereich: boolean, kinder: boolean): Reiter<Ansicht>[] {
  const r: Reiter<Ansicht>[] = [{ id: 'organigramm', label: 'Organigramm', icon: 'grid' }];
  if (bereich) {
    r.push({ id: 'personen', label: 'Personen', icon: 'people' });
    r.push({ id: 'hinweise', label: 'Hinweise', icon: 'info' });
  }
  // Am Handy kurz: sonst bricht der Name in der Leiste unten um (Alwin, 20.11.2026).
  if (kinder) r.push({ id: 'kinder', label: 'Kinder & Jugend', kurz: 'Kinder', icon: 'people' });
  return r;
}
/** Die Ansicht aus der Adresse – nur eine, die es für diese Person als Reiter gibt. */
const ansichtAusAdresse = (hash: string, reiter: readonly Reiter<Ansicht>[]): Ansicht =>
  reiter.find((r) => r.id !== 'organigramm' && hash === `#${r.id}`)?.id ?? 'organigramm';

/** Was für alle ausgeblendet ist – bis es geladen ist, und wenn es sich gerade nicht lesen lässt. */
type ZentralStand =
  | { art: 'laedt' }
  | { art: 'da'; stand: Versioniert<Sichtbarkeit> | null }
  /** `unlesbar` = es steht etwas da, aber diese Fassung erkennt es nicht (30.12.2026). */
  | { art: 'fehler'; unlesbar: boolean };

/** Ein offenes Fenster des Organigramms – Gruppe oder Person (für den Verlauf von „‹“). */
type OffenesFenster = { art: 'gruppe' | 'person'; id: number };

/**
 * Das Organigramm in ChurchTools (Bauplan O2/O3): erst Gruppen und Baum (schnell), dann – nebeneinander – die
 * Mitglieder aller Gruppen (gedrosselt) und die Termine mit den Einsätzen. Der Baum steht schon, während beides lädt.
 * Personen und Hinweise gibt es nur für den eigenen Bereich (`sichtbereich`); wer nichts leitet und kein Admin ist,
 * sieht nur das Organigramm – ohne Reiter. Die Präsentation (O4) gibt es für alle; sie blendet dieselben
 * Gruppentypen aus wie der Baum (Alwin, 22.10.2026) – deshalb liegt diese Wahl hier und nicht im Baum. Gruppen-Admins
 * mit einem Plan präsentieren auch die „Neue Gliederung“ (O7-4). Was Gruppen-Admins für alle ausgeblendet haben (O7b-7),
 * kommt zusammen mit dem Start – der Baum erscheint erst, wenn auch das feststeht.
 */
export function App() {
  const [zustand, setZustand] = useState<SeitenZustand>({ art: 'laedt' });
  const [start, setStart] = useState<Start | null>(null);
  const [mitglieder, setMitglieder] = useState<MitgliederDaten | null>(null);
  const [einsaetze, setEinsaetze] = useState<EinsaetzeStand>({ art: 'laedt' });
  const [offeneGruppe, setOffeneGruppe] = useState<number | null>(null);
  const [offenePerson, setOffenePerson] = useState<number | null>(null);
  /** Die Fenster davor, für „‹“ (02.11.2026, siehe `ausFensterGruppe`). */
  const [verlauf, setVerlauf] = useState<OffenesFenster[]>([]);
  /** Die Stelle im Baum (Pfad), aus der das Gruppenfenster geöffnet wurde (O10-2) – `null`, wenn nicht aus dem Baum. */
  const [herkunft, setHerkunft] = useState<string | null>(null);
  // Was das Organigramm für alle zeigt (O7b-7) – von Gruppen-Admins eingestellt, im Speicher der Erweiterung.
  const [zentral, setZentral] = useState<ZentralStand>({ art: 'laedt' });
  const [einstellungenOffen, setEinstellungenOffen] = useState(false);
  // Die geführte Einrichtung (ER-5b): Ist die Ablage da? Nur für Leute gefragt, die einrichten könnten; `null` = nichts zu sagen.
  const [zugangLage, setZugangLage] = useState<ZugangLage | null>(null);
  const [einrichtenOffen, setEinrichtenOffen] = useState(false);
  const [praesentiert, setPraesentiert] = useState(false);
  // Präsentation „Neue Gliederung | Heute“ (O7-4): der Plan, frisch beim Öffnen gelesen – nur für Gruppen-Admins.
  const [praesPlan, setPraesPlan] = useState<PlanAenderungen | null>(null);
  const [praesStand, setPraesStand] = useState<Stand>('heute');
  const [hash, setHash] = useState(() => window.location.hash);
  const handy = useMedienAbfrage(HANDY_BREITE);
  // Ansichten des Baums (O7b): gewählt und im Gerät gemerkt – ohne Wahl am Handy die Liste, sonst von oben (Alwin,
  // 26.10.2026).
  const [gewaehlt, setGewaehlt] = useState(leseAnsicht);
  // Personen in Diagramm und Liste (O7b-6): ohne Wahl „Aus“, je Gerät gemerkt.
  const [personenWahl, setPersonenWahl] = useState(lesePersonen);
  // „Welche Rollen“ (#915): die abgewählten Rollennamen, je Gerät gemerkt – für Reiter und Präsentation dieselben.
  const [rollenAus, setRollenAus] = useState(leseRollenAus);
  const baumAnsicht: BaumAnsicht = gewaehlt ?? (handy ? 'liste' : 'oben');
  const [spitze, setSpitze] = useState<string | null>(null);
  // `null`, solange niemand etwas auf- oder zugeklappt hat: dann gilt der Anfang (Gemeinde und Bereiche offen) – auch
  // für Bereiche, die erst wieder auftauchen, wenn Gruppen-Admins sie einblenden.
  const [offenWahl, setOffenWahl] = useState<Set<string> | null>(null);
  // Organigramm als PDF (O7b-4) – übernimmt Ansicht, Spitze und Aufgeklapptes vom Reiter.
  const [pdfOffen, setPdfOffen] = useState(false);
  // Die Lupe „Person suchen“ im Reiter Personen (R7/E11): neben den Reitern; die App hält den Zustand, `Personen` filtert.
  const [personenSuche, setPersonenSuche] = useState({ offen: false, begriff: '' });
  // Die Lupe im Reiter Organigramm (O10-1): sucht Gruppen und Personen in allen Ansichten. `sucheWahl` ist das Auf-/Zuklappen
  // WÄHREND der Suche – getrennt von `offenWahl`, damit nach ✕/Esc wieder gilt, was vorher aufgeklappt war.
  const [baumSuche, setBaumSuche] = useState({ offen: false, begriff: '' });
  const [sucheWahl, setSucheWahl] = useState<Set<string> | null>(null);
  // Gruppenwechsel der Kinder (O9-2): die Einrichtung aus dem Speicher; `null`, solange sie nicht gelesen ist. Ohne sie –
  // nicht eingerichtet, nicht lesbar oder gerade nicht erreichbar – gibt es den Reiter „Kinder & Jugend“ nur für
  // „Berechtigungen verwalten“ (O9-5c), und dort sagt er genau, welcher der Fälle es ist. Nichts geht dabei verloren.
  const [einrichtungLesen, setEinrichtungLesen] = useState<EinrichtungLesen | null>(null);
  const einrichtungHolen = useCallback(
    () =>
      ladeEinrichtung().then(setEinrichtungLesen, () =>
        // Vorübergehend ist nicht „nicht eingerichtet“.
        setEinrichtungLesen({ art: 'fehler', grund: 'voruebergehend' }),
      ),
    [],
  );

  const abgemeldetOderFehler = useCallback(
    (e: unknown) => setZustand({ art: 'fehler', fehler: fehlerMeldung(e) }),
    [],
  );

  const einsaetzeLaden = useCallback(() => {
    setEinsaetze({ art: 'laedt' });
    ladeEinsaetze().then(
      (x) => setEinsaetze({ art: 'fertig', einsaetze: x }),
      (e: unknown) => {
        // Abgemeldet gilt für alles; jeder andere Fehler ist vorübergehend und betrifft nur die Einsätze.
        if (e instanceof ApiError && e.status === 401) abgemeldetOderFehler(e);
        else setEinsaetze({ art: 'fehler' });
      },
    );
  }, [abgemeldetOderFehler]);

  const zentralLaden = useCallback(
    () =>
      ladeSichtbarkeit()
        .catch(() => ({ ok: false as const, grund: 'voruebergehend' as const }))
        .then((r) =>
          setZentral(
            r.ok
              ? { art: 'da', stand: r.daten }
              : // Ohne Leserecht gilt für diese Person nichts davon – kein Hinweis, der bei allen ohne Recht leuchtet.
                r.grund === 'kein-recht'
                ? { art: 'da', stand: null }
                : { art: 'fehler', unlesbar: r.grund === 'unlesbar' },
          ),
        ),
    [],
  );

  // Läuft neben dem Baum und hält ihn nie auf. Lässt es sich nicht lesen, steht kein Hinweis da – nie „nicht eingerichtet“.
  const zugangLageLaden = useCallback(
    (s: Start) => {
      const darf = { darfAnlegen: s.ablagenAnlegen, verwalten: s.rechte.rechteVerwalten };
      if (!darf.darfAnlegen && !darf.verwalten) return setZugangLage(null);
      ladeZugangLage(darf).then(setZugangLage, (e: unknown) => {
        setZugangLage(null);
        if (e instanceof ApiError && e.status === 401) abgemeldetOderFehler(e);
      });
    },
    [abgemeldetOderFehler],
  );

  // Alle Gruppen nach dem letzten Lesen – für das erste Laden der Mitglieder, das länger dauert als eine Änderung daneben.
  const gruppenIds = useRef<number[]>([]);
  /** Mitglieder einzelner Gruppen (nach)laden und in den Stand von JETZT mischen (`dazu`). */
  const mitgliederHolen = useCallback(async (ids: readonly number[]) => {
    if (ids.length === 0) return;
    const neu = await ladeMitglieder(ids);
    setMitglieder((jetzt) => jetzt && dazu(jetzt, neu));
  }, []);

  const laden = useCallback(() => {
    setZustand({ art: 'laedt' });
    // Beides zugleich – und erst zeigen, wenn auch feststeht, was für alle ausgeblendet ist: sonst blitzten diese
    // Gruppen kurz auf. Lässt es sich gerade nicht lesen, gilt „alles sichtbar“ mit Hinweis (vorübergehend ist nicht
    // „nichts ausgeblendet“ – es wird nichts gespeichert, und „Erneut versuchen“ holt es nach).
    Promise.all([ladeStart(), zentralLaden()]).then(([s]) => {
      setStart(s);
      setZustand({ art: 'fertig', vorname: s.vorname, gemeinde: s.gemeinde });
      setMitglieder(null);
      gruppenIds.current = s.gruppen.map((g) => g.id);
      ladeMitglieder(gruppenIds.current)
        .then(async (m) => {
          setMitglieder(m);
          // Schon während des Ladens eine Untergruppe angelegt? Sie fehlte in diesem Abruf.
          await mitgliederHolen(ungeladeneGruppen(m, gruppenIds.current));
        })
        .catch(abgemeldetOderFehler);
      einsaetzeLaden();
      void einrichtungHolen();
      zugangLageLaden(s);
    }, abgemeldetOderFehler);
  }, [
    abgemeldetOderFehler,
    einsaetzeLaden,
    einrichtungHolen,
    mitgliederHolen,
    zentralLaden,
    zugangLageLaden,
  ]);

  useEffect(laden, [laden]);

  useEffect(() => {
    const folgen = () => setHash(window.location.hash);
    window.addEventListener('hashchange', folgen);
    return () => window.removeEventListener('hashchange', folgen);
  }, []);

  const nachladen = useCallback(() => {
    if (mitglieder) mitgliederHolen(gescheiterteGruppen(mitglieder)).catch(abgemeldetOderFehler);
  }, [mitglieder, mitgliederHolen, abgemeldetOderFehler]);

  // Nach einer Änderung an der Struktur (O5): Gruppen und Hierarchie neu, Mitglieder nur für neue Gruppen. Ein
  // vorübergehender Fehler lässt den bisherigen Stand stehen („vorübergehend ist nicht ungültig“) – nur „abgemeldet“
  // gilt für die ganze Seite.
  const strukturNeu = useCallback(async (): Promise<boolean> => {
    try {
      const s = await ladeStart();
      setStart(s);
      gruppenIds.current = s.gruppen.map((g) => g.id);
      if (mitglieder) await mitgliederHolen(ungeladeneGruppen(mitglieder, gruppenIds.current));
      return true;
    } catch (e) {
      if (e instanceof ApiError && e.status === 401) abgemeldetOderFehler(e);
      return false;
    }
  }, [mitglieder, mitgliederHolen, abgemeldetOderFehler]);

  // Nach dem Schreiben von „Einrichten“, „Nachtragen“ oder „Rechte setzen“ (O9-5d): Die Einrichtung UND die Gruppen neu
  // lesen – sonst fehlten dem Stand die neuen Wechsel-Gruppen und der neue Gruppentyp, und die Seite zeigte Altes.
  const nachSchreiben = useCallback(() => {
    void strukturNeu();
    void einrichtungHolen();
  }, [strukturNeu, einrichtungHolen]);

  // Nach der geführten Einrichtung (ER-5b): Der Hinweis verschwindet, und was für alle gilt, ist jetzt vielleicht zu lesen.
  const nachZugang = () => {
    if (start) zugangLageLaden(start);
    void zentralLaden();
  };

  // Nach einer Änderung an den Mitgliedern einer Gruppe (O6): nur diese Gruppe neu – über dieselbe Stelle wie das
  // Nachladen gescheiterter Gruppen. Vorübergehende Fehler landen als „nicht ladbar“ bei der Gruppe (wie in O2).
  const mitgliederNeu = useCallback(
    async (gruppeId: number): Promise<boolean> => {
      if (!mitglieder) return false;
      try {
        await mitgliederHolen([gruppeId]);
        return true;
      } catch (e) {
        if (e instanceof ApiError && e.status === 401) abgemeldetOderFehler(e);
        return false;
      }
    },
    [mitglieder, mitgliederHolen, abgemeldetOderFehler],
  );

  const knoten = useMemo(
    () => (start ? knotenNachId(start.baum) : new Map<number, Knoten>()),
    [start],
  );
  const bereich = useMemo(
    () =>
      start
        ? sichtbereich(start.baum, start.geleitet, start.rechte.gruppenVerwalten)
        : new Set<number>(),
    [start],
  );
  const zeigtMehr = !!start && hatBereich(bereich);
  // Der Baum, wie Karten, Liste und „Hier anfangen“ ihn sehen: ohne ausgeblendete Typen, große Bereiche zuerst –
  // dieselbe Reihenfolge wie in der Präsentation.
  const fuerAlle =
    zentral.art === 'da' ? (zentral.stand?.inhalt ?? ALLES_SICHTBAR) : ALLES_SICHTBAR;
  // Ausgeblendet ist, was Gruppen-Admins für alle ausgeblendet haben (O7b-7). Eigene Typ-Schildchen je Gerät gibt es
  // nicht mehr (30.10.2026): Ein Typ ging samt allem darunter – oben stehen meist Dienstbereiche, dann war alles weg.
  // Wie viel man von den Personen je Gruppe sieht (#915 C): im eigenen Bereich alles, sonst höchstens, was Gruppen-Admins
  // eingestellt haben. Lässt sich das gerade nicht lesen, vorsichtshalber keine Namen (entschieden 12.11.2026) – fehlt
  // nur das Leserecht, gilt nichts davon (`zentralLaden`); davor warnt das Fenster „Einstellungen“.
  const sonst = zentral.art === 'fehler' ? 'zahl' : fuerAlle.personen;
  const grenze = useMemo(() => personenGrenze(bereich, sonst), [bereich, sonst]);
  const typenAus = useMemo(() => new Set(fuerAlle.typen), [fuerAlle]);
  const gruppenAus = useMemo(() => new Set(fuerAlle.gruppen), [fuerAlle]);
  const sichtBaum = useMemo(
    () => (start ? bereicheSortiert(baumOhneTypen(start.baum, typenAus, gruppenAus)) : []),
    [start, typenAus, gruppenAus],
  );
  // Gruppen unter mehreren Obergruppen (O10-2): das Zeichen „2×“ in Karten, Liste und Diagrammen. Gerechnet am gezeigten Baum (ohne
  // Ausgeblendetes), nicht am gefilterten der Suche.
  const mehrfach = useMemo(() => mehrfachStellen(sichtBaum), [sichtBaum]);
  // Eine Spitze, die es nicht mehr gibt (für alle ausgeblendet, Änderung in ChurchTools), wird vergessen – sonst spränge
  // die Ansicht zurück, sobald die Gruppe wieder auftaucht. Das geschieht noch beim Zeichnen, nicht in einem Effekt
  // danach: Ein zweiter Klick (damals Doppelklick auf ein Typ-Schildchen) kam sonst vor dem Effekt, und die Spitze blieb
  // (Test-Instanz 26.10.2026). React zeichnet dann gleich noch einmal, ohne das Bild mit der ungültigen Spitze zu zeigen.
  if (spitze !== null && !knotenAmPfad(sichtBaum, spitze)) setSpitze(null);
  // Lesbare Mitglieder und Anfragen – Grundlage für Personen, Hinweise und das Personenfenster.
  const lesbar = useMemo(() => {
    const m = new Map<number, Mitglied[]>();
    const a = new Map<number, Mitglied[]>();
    for (const [id, s] of mitglieder?.je ?? []) {
      if (s.art !== 'sichtbar') continue;
      m.set(id, s.mitglieder);
      a.set(id, s.angefragt);
    }
    return { mitglieder: m, angefragt: a };
  }, [mitglieder]);
  const offen = useMemo(() => offenWahl ?? anfangsOffen(sichtBaum), [offenWahl, sichtBaum]);
  // Die Gemeinde heißt ohne Namen aus ChurchTools so; die Spitze der Diagramme ist sie.
  const gemeindeName = start?.gemeinde ?? 'Gemeinde';
  // Die Suche (O10-1): Treffer und ihr Weg, innerhalb des gewählten Bereichs. Sie hat ihren EIGENEN Baum – `sichtBaum` und
  // damit der Spitzen-Check oben, „Hier anfangen“, PDF und Präsentation bleiben unberührt.
  const lesbareNamen = useMemo(
    () =>
      start
        ? findbarePersonen(
            lesbar.mitglieder,
            start.rollen,
            grenze,
            (id) => mitglieder?.personen.get(id)?.name ?? '',
          )
        : () => [],
    [start, lesbar, grenze, mitglieder],
  );
  const suche = useMemo(
    () => sucheImBaum(sichtBaum, spitze, baumSuche.begriff, lesbareNamen),
    [sichtBaum, spitze, baumSuche.begriff, lesbareNamen],
  );
  const zeigtBaum = suche?.baum ?? sichtBaum;
  const offenZeigen = suche ? (sucheWahl ?? suche.offen) : offen;
  const sicht = useMemo(
    () => sichtbarerBaum(zeigtBaum, gemeindeName, spitze, offenZeigen),
    [zeigtBaum, gemeindeName, spitze, offenZeigen],
  );
  const klappen = suche ? setSucheWahl : setOffenWahl;
  const umklappen = (schluessel: string) => {
    const neu = new Set(offenZeigen);
    if (neu.has(schluessel)) neu.delete(schluessel);
    else neu.add(schluessel);
    klappen(neu);
  };
  // Eine neue Spitze steht offen da – sonst sähe man nach der Wahl nur ein Kästchen.
  const spitzeSetzen = (pfad: string | null) => {
    setSpitze(pfad);
    setSucheWahl(null);
    if (pfad !== null && !offen.has(pfad)) setOffenWahl(new Set([...offen, pfad]));
  };
  const ansichtWaehlen = (a: BaumAnsicht) => {
    merkeAnsicht(a);
    setGewaehlt(a);
  };
  const personenWaehlen = (w: PersonenWahl) => {
    merkePersonen(w);
    setPersonenWahl(w);
  };
  const rollenWaehlen = (aus: Set<string>) => {
    merkeRollenAus(aus);
    setRollenAus(aus);
  };
  const admin = !!start?.rechte.gruppenVerwalten;
  const einrichtung = einrichtungLesen?.art === 'da' ? einrichtungLesen.einrichtung : null;
  // „Berechtigungen verwalten“ richtet den Gruppenwechsel ein und sieht den Reiter deshalb immer (O9-5c); alle anderen
  // erst, wenn es ihn gibt und sie dort etwas zu sehen haben.
  const rechteVerwalten = !!start?.rechte.rechteVerwalten;
  const kinderZugang = useMemo(
    () =>
      start && einrichtung
        ? (kjZugang(einrichtung, start.geleitet, admin) ??
          (rechteVerwalten ? ({ art: 'bereich' } as const) : null))
        : null,
    [start, einrichtung, admin, rechteVerwalten],
  );
  const kinderReiter = !!kinderZugang || (rechteVerwalten && !!einrichtungLesen && !einrichtung);
  const reiter = reiterFuer(zeigtMehr, kinderReiter);
  const zeigtReiter = reiter.length > 1;
  // Der Plan hat keinen Reiter, nur die Adresse – und die gilt nur für Gruppen-Admins (auch ohne weitere Reiter).
  const ansicht: Ansicht =
    admin && hash === '#gliederung'
      ? 'gliederung'
      : zeigtReiter
        ? ansichtAusAdresse(hash, reiter)
        : 'organigramm';

  const rollenZumAnhaken = useMemo(
    () => (start ? rollenZurWahl(lesbar.mitglieder.values(), start.rollen) : []),
    [start, lesbar],
  );
  const rollenFilter: RollenFilter = {
    rollen: rollenZumAnhaken,
    aus: rollenAus,
    onAus: rollenWaehlen,
  };
  const personen = useMemo(() => personenImBereich(lesbar.mitglieder, bereich), [lesbar, bereich]);
  const praesentation = useMemo(() => {
    if (!praesentiert || !start || !mitglieder) return null;
    let baum = start.baum;
    let personen: ReadonlyMap<number, readonly Mitglied[]> = lesbar.mitglieder;
    if (praesStand === 'neu' && praesPlan) {
      const plan = planAlsBaum(
        planBaum(planGruppen({ gruppen: start.gruppen, eltern: start.eltern }, praesPlan)),
        start.gruppen,
      );
      baum = plan.baum;
      // Neue Gruppen haben (noch) niemanden – sichtbar leer, nicht „nicht sichtbar“.
      personen = new Map<number, readonly Mitglied[]>([
        ...lesbar.mitglieder,
        ...plan.neueIds.map((id): [number, readonly Mitglied[]] => [id, []]),
      ]);
    }
    return praesentationAus(
      baumOhneTypen(baum, typenAus, gruppenAus),
      personen,
      start.rollen,
      (id) => mitglieder.personen.get(id)?.name ?? '',
      rollenAus,
      grenze,
    );
  }, [
    praesentiert,
    start,
    mitglieder,
    lesbar,
    typenAus,
    gruppenAus,
    praesStand,
    praesPlan,
    rollenAus,
    grenze,
  ]);

  const praesentieren = () => {
    if (!start?.rechte.gruppenVerwalten) {
      setPraesPlan(null);
      setPraesStand('heute');
      setPraesentiert(true);
      return;
    }
    // Gibt es einen Plan, beginnt die Präsentation mit ihm (Entwurf 19.10.2026). Ist er gerade nicht lesbar, eben mit
    // „Heute“ – die Präsentation darf daran nicht scheitern.
    ladePlan().then(
      (r) => {
        const plan = r.ok ? (r.daten?.inhalt ?? null) : null;
        setPraesPlan(plan);
        setPraesStand(plan ? 'neu' : 'heute');
        setPraesentiert(true);
      },
      () => {
        setPraesPlan(null);
        setPraesStand('heute');
        setPraesentiert(true);
      },
    );
  };
  // Gruppen unter mehreren Obergruppen im Reiter Hinweise (O10-3): dieselbe Zählregel wie das Zeichen „2×“ (am gezeigten
  // Baum), die Haken „gewollt“ für alle aus dem Speicher. Ob ein Haken noch gilt, entscheiden die Obergruppen aus den
  // UNGEFILTERTEN Gruppendaten (`start.eltern`) – nicht aus dem, was diese Person im Baum sieht.
  const ich = useMemo(
    () => (start ? { personId: start.ichId, name: start.vorname } : null),
    [start],
  );
  const gewolltHalter = useGewollt(zeigtMehr, ich);
  const mehrfachMitWegen = useMemo(() => mehrfachWege(sichtBaum), [sichtBaum]);
  const gewolltInhalt =
    gewolltHalter.stand.art === 'da' ? (gewolltHalter.stand.stand?.inhalt ?? null) : null;
  const abgehakt = useMemo(
    () =>
      new Set(
        [...mehrfachMitWegen.keys()].filter((id) =>
          istGewollt(gewolltInhalt, id, start?.eltern.get(id) ?? []),
        ),
      ),
    [mehrfachMitWegen, gewolltInhalt, start],
  );
  const hinweise = useMemo(
    () =>
      start && mitglieder
        ? hinweiseAus({
            ...lesbar,
            rollen: start.rollen,
            einsaetze: einsaetze.art === 'fertig' ? einsaetze.einsaetze : null,
            dienste: start.dienste,
            bereich,
            mehrfach: mehrfachMitWegen,
            abgehakt,
          })
        : [],
    [start, mitglieder, lesbar, einsaetze, bereich, mehrfachMitWegen, abgehakt],
  );
  const gewolltZeilen = useMemo(
    () => mehrfachZeilen({ mehrfach: mehrfachMitWegen, abgehakt, bereich }).gewollt,
    [mehrfachMitWegen, abgehakt, bereich],
  );

  const wechseln = (id: Ansicht) => {
    window.location.hash = id === 'organigramm' ? '' : id;
    setHash(window.location.hash);
  };
  // „Dorthin“ und „zurück“ (O10-2). Während der Suche gilt die Auswahl der Suche – dort springt man nicht (`sprungSperre`).
  const sprung = useSprung({
    offen,
    aufklappen: setOffenWahl,
    zumOrganigramm: () => {
      if (ansicht !== 'organigramm') wechseln('organigramm');
    },
  });
  const fertig = zustand.art === 'fertig';
  const bereiche =
    fertig && zeigtReiter
      ? // Auf dem Plan bleibt „Organigramm“ markiert (wie „Termine“ auf den Ablaufvorlagen); Tippen darauf führt zurück.
        { reiter, aktiv: ansicht === 'gliederung' ? 'organigramm' : ansicht, onWechsel: wechseln }
      : undefined;

  const offenerKnoten = offeneGruppe === null ? undefined : knoten.get(offeneGruppe);
  // „Hier anfangen“ (O7b-2): nur für eine Gruppe mit Untergruppen, die im gefilterten Baum steht.
  const offenerPfad = offeneGruppe === null ? null : pfadVon(sichtBaum, offeneGruppe);
  const hierAnfangen =
    offenerPfad !== null && (knotenAmPfad(sichtBaum, offenerPfad)?.kinder.length ?? 0) > 0
      ? () => {
          spitzeSetzen(offenerPfad);
          setOffeneGruppe(null);
          wechseln('organigramm');
        }
      : undefined;
  // Personen gibt es nur im eigenen Bereich – eine Person außerhalb öffnet kein Fenster.
  const offenePersonImBereich = offenePerson === null ? undefined : personen.get(offenePerson);
  /**
   * **Ein Verlauf der Fenster** (Alwin, 02.11.2026: „Wechselt ein Screen im Fenster, soll es einen Zurück-Pfeil
   * geben“): Aus einer Person geht es in eine Gruppe, von dort in die Obergruppe, eine Untergruppe … „‹“ führt jeweils
   * einen Schritt zurück, das X schließt. Wer ein Fenster aus der Seite heraus öffnet (Baum, Liste, Hinweise), fängt
   * neu an.
   */
  const zeigen = (o: OffenesFenster | null) => {
    setOffeneGruppe(o?.art === 'gruppe' ? o.id : null);
    setOffenePerson(o?.art === 'person' ? o.id : null);
  };
  const jetzt: OffenesFenster | null =
    offeneGruppe !== null
      ? { art: 'gruppe', id: offeneGruppe }
      : offenePerson !== null
        ? { art: 'person', id: offenePerson }
        : null;
  /** Aus der Seite heraus; `pfad` = die Stelle im Baum, aus der geöffnet wird (Liste, Diagramm, Karten – sonst `null`). */
  const gruppeOeffnen = (id: number, pfad: string | null = null) => {
    setVerlauf([]);
    setHerkunft(pfad);
    zeigen({ art: 'gruppe', id });
  };
  const personOeffnen = (id: number) => {
    setVerlauf([]);
    setHerkunft(null);
    zeigen({ art: 'person', id });
  };
  /** Aus einem offenen Fenster heraus: Das jetzige kommt in den Verlauf. */
  const ausFensterGruppe = (id: number) => {
    if (jetzt) setVerlauf((v) => [...v, jetzt]);
    setHerkunft(null);
    zeigen({ art: 'gruppe', id });
  };
  const fensterZurueck =
    verlauf.length > 0
      ? () => {
          setHerkunft(null);
          zeigen(verlauf[verlauf.length - 1]);
          setVerlauf(verlauf.slice(0, -1));
        }
      : undefined;
  // „Auch unter …“ im Gruppenfenster (O10-2): die anderen Obergruppen der Gruppe. Aus dem Baum geöffnet fehlt die eigene
  // Stelle; sonst stehen alle da.
  // Nach einer Änderung im offenen Fenster (umgehängt, neu eingehängt) gibt es die Ausgangsstelle vielleicht nicht mehr – dann
  // gilt sie wie „nicht aus dem Baum geöffnet“ (Abnahme 07.12.2026: „Auch unter“ nannte beide Stellen).
  const ausgang = herkunft !== null && knotenAmPfad(sichtBaum, herkunft) ? herkunft : null;
  const stellen = offeneGruppe === null ? [] : andereStellen(sichtBaum, offeneGruppe, ausgang);
  const auchUnter = stellen.length
    ? {
        titel: ausgang === null ? 'Steht im Organigramm unter' : 'Auch unter',
        stellen: stellen.map((s) => ({
          ...s,
          sperre: sprungSperre(s.pfad, spitze, suche !== null),
        })),
        onDorthin: (pfad: string) => {
          const von = ausgang;
          zeigen(null);
          sprung.springen(pfad, von);
        },
      }
    : undefined;
  // „zurück“ gibt es nur, solange die Ausgangsstelle noch erreichbar ist (nicht in der Suche, nicht außerhalb von „Bereich“).
  const zurueckZiel = sprung.zurueck;
  const zurueckDa =
    ansicht === 'organigramm' &&
    jetzt === null &&
    zurueckZiel !== null &&
    suche === null &&
    unterSpitze(zurueckZiel, spitze) &&
    knotenAmPfad(sichtBaum, zurueckZiel) !== null;
  // Den Verlauf muss das X nicht leeren: Ein neues Fenster aus der Seite fängt ohnehin neu an.
  const fensterZu = () => zeigen(null);

  // Die Lupe gibt es dort, wo es etwas zu suchen gibt: im Reiter Personen (Namen) und im Organigramm (Gruppen und Personen,
  // O10-1) – je Reiter ein eigener Begriff, es ist nie ein zweites Feld daneben (R7).
  const lupe =
    zustand.art !== 'fertig' ? undefined : ansicht === 'personen' ? (
      <SuchLupe
        platzhalter="Person suchen …"
        knopfName="Person suchen"
        feldName="Person suchen"
        offen={personenSuche.offen}
        begriff={personenSuche.begriff}
        onOeffnen={() => setPersonenSuche({ offen: true, begriff: '' })}
        onBegriff={(begriff) => setPersonenSuche({ offen: true, begriff })}
        onSchliessen={() => setPersonenSuche({ offen: false, begriff: '' })}
      />
    ) : ansicht === 'organigramm' ? (
      <SuchLupe
        platzhalter="Gruppe oder Person suchen …"
        knopfName="Gruppe oder Person suchen"
        feldName="Gruppe oder Person suchen"
        offen={baumSuche.offen}
        begriff={baumSuche.begriff}
        onOeffnen={() => setBaumSuche({ offen: true, begriff: '' })}
        onBegriff={(begriff) => {
          // Ein neuer Begriff = ein neuer Weg: was in der Suche zu- oder aufgeklappt war, gilt nicht mehr.
          setSucheWahl(null);
          setBaumSuche({ offen: true, begriff });
        }}
        onSchliessen={() => {
          setSucheWahl(null);
          setBaumSuche({ offen: false, begriff: '' });
        }}
      />
    ) : undefined;

  return (
    <ErweiterungsSeite
      app="Organigramm"
      zustand={zustand}
      bereiche={bereiche}
      // Auf dem Plan keine Begrüßung – er ist eine Unterseite des Organigramms, nicht dessen Start.
      gruss={ansicht !== 'gliederung'}
      handy={handy}
      // „Einstellungen“ ist der letzte Reiter (E24, B8b) – vorher ein Knopf im Kopf neben „Hallo …“, nur im Organigramm.
      einstellungen={
        // Wer nur „Berechtigungen verwalten“ hat, kommt hier zur Einrichtung – und nur dorthin (ER-5b).
        admin || rechteVerwalten
          ? { onOeffnen: () => setEinstellungenOffen(true), offen: einstellungenOffen }
          : undefined
      }
      startName="Organigramm"
      lupe={lupe}
      onNochmal={laden}
    >
      {zugangLage && ansicht === 'organigramm' && (
        <ZugangHinweis lage={zugangLage} onEinrichten={() => setEinrichtenOffen(true)} />
      )}
      {start && ansicht === 'organigramm' && (
        <Organigramm
          start={start}
          mitglieder={mitglieder}
          einsaetze={einsaetze.art === 'fertig' ? einsaetze.einsaetze : null}
          lesbar={lesbar.mitglieder}
          fuerAlle={fuerAlle}
          fuerAlleFehler={zentral.art === 'fehler' && (zentral.unlesbar ? 'unlesbar' : 'gerade')}
          grenze={grenze}
          onFuerAlleNochmal={() => void zentralLaden()}
          baum={sichtBaum}
          suche={suche}
          sucheBegriff={baumSuche.begriff.trim()}
          ansicht={baumAnsicht}
          onAnsicht={ansichtWaehlen}
          personen={personenWahl}
          onPersonen={personenWaehlen}
          rollenFilter={rollenFilter}
          spitze={spitze}
          onSpitze={spitzeSetzen}
          sicht={sicht}
          onUmklappen={umklappen}
          onAlleAuf={() => klappen(alleAuf(zeigtBaum, spitze, offenZeigen))}
          onAlleZu={() => klappen(alleZu(zeigtBaum, spitze, offenZeigen))}
          onNachladen={nachladen}
          onGruppe={(id, pfad) => gruppeOeffnen(id, pfad)}
          mehrfach={mehrfach}
          ziel={sprung.ziel}
          handy={handy}
          onPraesentieren={praesentieren}
          praesentierenGesperrt={!mitglieder}
          onPdf={() => setPdfOffen(true)}
          onGliederung={admin ? () => wechseln('gliederung') : undefined}
        />
      )}
      {zurueckDa && <SprungZurueck onZurueck={sprung.zurueckSpringen} onWeg={sprung.zurueckAus} />}
      {start && ansicht === 'personen' && (
        <Personen
          start={start}
          mitglieder={mitglieder}
          einsaetze={einsaetze}
          bereich={bereich}
          suche={personenSuche.begriff}
          onPerson={personOeffnen}
          onEinsaetzeNachladen={einsaetzeLaden}
        />
      )}
      {start && ansicht === 'hinweise' && (
        <Hinweise
          start={start}
          hinweise={hinweise}
          mitglieder={mitglieder}
          einsaetze={einsaetze}
          gewolltZeilen={gewolltZeilen}
          gewollt={{
            stand: gewolltHalter.stand,
            beschaeftigt: gewolltHalter.beschaeftigt,
            schreibSperre: gewolltHalter.schreibSperre,
            meldung: gewolltHalter.meldung,
            onUmschalten: (id, an) =>
              void gewolltHalter.umschalten(id, start.eltern.get(id) ?? [], an),
            onNochmal: gewolltHalter.nochmal,
          }}
          onGruppe={(id) => gruppeOeffnen(id)}
          onPerson={personOeffnen}
          onEinsaetzeNachladen={einsaetzeLaden}
        />
      )}
      {start && ansicht === 'kinder' && rechteVerwalten && einrichtungLesen?.art === 'keine' && (
        <NichtEingerichtet start={start} onGeschrieben={nachSchreiben} />
      )}
      {start && ansicht === 'kinder' && rechteVerwalten && einrichtungLesen?.art === 'unlesbar' && (
        <EinrichtungUnlesbar />
      )}
      {start && ansicht === 'kinder' && rechteVerwalten && einrichtungLesen?.art === 'fehler' && (
        <CenterMessage
          icon="warnung"
          text="Die Einrichtung ließ sich gerade nicht lesen. Es wird nichts verändert."
          onRetry={() => void einrichtungHolen()}
        />
      )}
      {start && einrichtung && kinderZugang && ansicht === 'kinder' && (
        <KinderJugend
          start={start}
          einrichtung={einrichtung}
          zugang={kinderZugang}
          onAbgemeldet={abgemeldetOderFehler}
          onGeschrieben={nachSchreiben}
        />
      )}
      {start && ansicht === 'gliederung' && (
        <NeueGliederung
          start={start}
          onStruktur={strukturNeu}
          onZurueck={() => wechseln('organigramm')}
        />
      )}
      {start && offenerKnoten && (
        <GruppenFenster
          key={offenerKnoten.gruppe.id}
          start={start}
          knoten={offenerKnoten}
          mitglieder={mitglieder}
          onGruppe={ausFensterGruppe}
          onNachladen={nachladen}
          onSchliessen={fensterZu}
          zurueck={fensterZurueck}
          onHierAnfangen={hierAnfangen}
          onStruktur={strukturNeu}
          onMitgliederNeu={() => mitgliederNeu(offenerKnoten.gruppe.id)}
          personenStufe={grenze(offenerKnoten.gruppe.id)}
          auchUnter={auchUnter}
        />
      )}
      {start && offenePersonImBereich && (
        <PersonFenster
          start={start}
          person={offenePersonImBereich}
          mitglieder={mitglieder}
          einsaetze={einsaetze}
          onGruppe={ausFensterGruppe}
          onSchliessen={fensterZu}
          zurueck={fensterZurueck}
        />
      )}
      {start && einstellungenOffen && admin && (
        <EinstellungenFenster
          start={start}
          stand={zentral.art === 'da' ? zentral.stand : null}
          onStand={(stand) => setZentral({ art: 'da', stand })}
          onSchliessen={() => setEinstellungenOffen(false)}
          onEinrichtungGeschrieben={rechteVerwalten ? nachZugang : undefined}
        />
      )}
      {einstellungenOffen && !admin && rechteVerwalten && (
        <ZugangEinrichtung
          onGeschrieben={nachZugang}
          onSchliessen={() => setEinstellungenOffen(false)}
        />
      )}
      {einrichtenOffen && (
        <ZugangEinrichtung
          direkt
          onGeschrieben={nachZugang}
          onSchliessen={() => setEinrichtenOffen(false)}
        />
      )}
      {start && pdfOffen && (
        <PdfFenster
          baum={sichtBaum}
          gemeinde={gemeindeName}
          offen={offen}
          spitze={spitze}
          ansicht={baumAnsicht}
          typFarben={start.typFarben}
          personen={{ wahl: personenWahl, mitglieder, rollen: start.rollen, grenze }}
          rollenFilter={rollenFilter}
          onSchliessen={() => setPdfOffen(false)}
        />
      )}
      {start && mitglieder && praesentation && (
        <Praesentation
          start={start}
          daten={praesentation}
          mitglieder={mitglieder}
          stand={praesPlan ? { wert: praesStand, onWechsel: setPraesStand } : undefined}
          personen={{ wahl: personenWahl, onWahl: personenWaehlen, grenze }}
          rollenFilter={rollenFilter}
          onSchliessen={() => setPraesentiert(false)}
        />
      )}
    </ErweiterungsSeite>
  );
}
