import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { ApiError } from '@ui/ct/fehler';
import { useLaden } from '@ui/ct/useLaden';
import { Icon } from '@ui/icons/icons';
import { KopfKnopf } from '@ui/bedienung/KopfKnopf';
import { LeisesPlus } from '@ui/bedienung/LeisesPlus';
import { MehrMenue } from '@ui/bedienung/MehrMenue';
import { KlickZeile } from '@ui/bedienung/KlickZeile';
import { HANDY_BREITE, useMedienAbfrage } from '@ui/bedienung/useMedienAbfrage';
import type { Option } from '@ui/bedienung/OptionWaehlen';
import { AblaufListe } from '@ui/ablauf/AblaufListe';
import { usePunktAnsicht } from '@ui/ablauf/usePunktAnsicht';
import { useAblaufBearbeiten, verlangtNeuLaden } from '@ui/ablauf/useAblaufBearbeiten';
import { AblaufAnlegenFenster, type KopieVorschlag } from '@ui/ablauf/AblaufAnlegenFenster';
import { NeuAufsetzen } from '@ui/ablauf/NeuAufsetzen';
import { useAlsVorlage } from '@ui/ablauf/useAlsVorlage';
import { browserAlsVorlageZugriff, browserSerieSetzen } from '@ui/ablauf/browserAblaufZugriff';
import { PredigtserieFenster } from '@ui/ablauf/PredigtserieFenster';
import { InfoSpaltenFenster } from '@ui/ablauf/InfoSpalten';
import { useInfoSpalten } from '@ui/ablauf/infoSpaltenWahl';
import { browserAblaufLeser, browserSchreiber } from '@ui/ct/schreiber';
import { useAblaufAbschluss } from '@ui/ablauf/useAblaufAbschluss';
import { infoGruppen, siehtAlleDienstgruppen } from '@shared/ct/dienstRechte';
import {
  ablaufDauer,
  ablaufDauerKurz,
  ablaufEnde,
  ablaufZeileAus,
  type AblaufZeile,
} from '@shared/ct/ablaufZeile';
import { datumText, tagKurz } from '@shared/ct/datum';
import type { AblaufTermin } from '@shared/ct/ablaufRecht';
import { ablaufAnlegen } from '@shared/ct/ablaufAnlegen';
import {
  ablaufBestandLesen,
  ablaufNeuAufsetzen,
  verbundeneTermine,
  type AblaufStand,
} from '@shared/ct/ablaufNeu';
import { vorlagenFuer } from '@shared/ct/ablaufVorschlaege';
import { liveInfoGruppen } from '@shared/ct/liveAgenda';
import { ortszeitAus } from '@shared/ct/zeit';
import { ablaufAbschliessen, serieAus } from '@shared/ct/schreibKern';
import type { CtAgenda, CtSong } from '@shared/ct/typen';
import type { AblaufQuelle, AblaufVorlage, InfoGruppe } from '@shared/types/index';
import { autorVon, ladeAblauf, ladeLiedDaten } from './ladeBeiwerk';
import { ablaufAktionen, GESPERRT } from './ablaufAktionen';
import { ladeKopieVorschlaege, ladeVorlagen, WOCHEN_ZURUECK } from './ladeAnlegen';
import { ablaufBearbeitbar, vorlageBearbeitbar, type Start } from './start';
import { LiedAnsicht } from './LiedAnsicht';
import { AblaufAnzeige } from './AblaufAnzeige';
import { LiveAnsicht } from './LiveAnsicht';
import { ProPresenterBand } from './ProPresenterBand';
import { darfPpAuftrag, LIVE_BAND_TAKT_MS, ppBandUeberAblauf, TERMIN_BAND_TAKT_MS } from './ppBand';
import { ladeLiveLaeuft } from './ladeLive';
import { LiedWahl } from './LiedWahl';
import { LivePunkt } from './LivePunkt';
import styles from './TerminAblauf.module.scss';

const NEU_LADEN_FEHLT =
  'Gespeichert. Der Ablauf ließ sich danach nicht neu laden – zum Aktualisieren den Termin neu öffnen.';

/** Was der Ablauf über seinen Termin wissen muss – aus der Termin-Ansicht oder einer Spalte der Matrix. */
export interface AblaufFuerTermin {
  id: number;
  name: string;
  /** Tag (`JJJJ-MM-TT`, Ortszeit der Gemeinde) und Uhrzeit des Beginns („10:00“). */
  tag: string;
  uhrzeit: string;
  /** Beginn wie von ChurchTools (`startDate`, ISO) – für „Ablauf anlegen“. */
  beginn: string;
  /** Kalender und Admins für die Bearbeiten-Regel (`ablaufBearbeitbar`). */
  ablaufTermin: AblaufTermin;
  /** Bin ich zum Steuern der Live-Agenda eingeteilt (`darfLiveSteuern`, aus `planAus`)? */
  liveSteuern?: boolean;
  /** Darf ich als Leitung steuern (`darfLiveLeiten`, aus `planAus`) – wenn die Einstellung es erlaubt? */
  liveLeitung?: boolean;
  /** Die Dienstgruppen, in denen ich an diesem Termin eingeteilt bin (`eigeneDienstgruppen`) – Infos in „Live“ (A16). */
  eigeneGruppen?: readonly number[];
}

/** Was `TerminAblauf` an seinen Aufrufer gibt – der stellt die Teile an ihre Orte. */
export interface AblaufTeile {
  /** Ansicht, Bearbeiten-Liste oder „kein Ablauf“ (mit „Ablauf anlegen“, wo man darf). */
  inhalt: ReactNode;
  /**
   * Das grüne „+ Eintrag hinzufügen“ am Rechner: in der Termin-Ansicht im Kopf, in der Matrix als Plus neben „N Punkte“
   * (E6-6c).
   */
  kopfKnopf: ReactNode;
  /** Fenster und Hinweise – schweben über der Seite. */
  ueberlagerung: ReactNode;
  /** Darf man diesen Ablauf bearbeiten (`ablaufBearbeitbar`)? */
  darf: boolean;
  /** Die Fehlerzeile über der Bearbeiten-Liste leeren (beim Umschalten des Stifts). */
  fehlerLoeschen: () => void;
  /**
   * Das „⋯“-Menü des Ablauf-Kopfs (Ruhige Bedienung B8, R6 – wie in der Musik-App): in der Ansicht „Spalten wählen“ (Infos
   * je Dienstgruppe, E6-4) und „Ablauf zeigen“ (E6b-1, der Ablauf ruhig im Vollbild); im Bearbeiten „Als Vorlage …“ und
   * „Neu aufsetzen …“. `null`, wo es nichts zu wählen gibt – und in der Matrix (dort ist `mitNeuAufsetzen` aus, die
   * Ansicht-Einträge gibt es nur in der Termin-Ansicht).
   */
  mehrKnopf: ReactNode;
  /**
   * „Live“ (E6b-2 L2): der Live-Stand von ChurchTools zum Folgen – an jedem Termin mit Ablauf (zum Vorbereiten), wie
   * „Ablauf zeigen“ nur in der Termin-Ansicht. Am Tag des Termins mit rotem Punkt, solange ChurchTools ihn als gestartet
   * führt (Alwin, 02.11.2026).
   */
  liveKnopf: ReactNode;
  /**
   * Band „In ProPresenter aktualisieren“ (A17-3) – nur in der Termin-Ansicht, nur für Planer und wer Live steuern darf; `null`,
   * solange die Brücke nichts zu diesem Termin meldet. Liest nicht, solange „Live“ offen ist (dort steht es selbst).
   */
  ppBand: ReactNode;
  /**
   * Wann der Ablauf endet („10:48“, `ablaufEnde`) – für den Kopf der Termin-Ansicht und die Anzeige. Kein „ca.“ und nicht
   * das Ende des Termins aus ChurchTools: Das Ende ist, wann der letzte Punkt vorbei ist (Alwin, 30.10.2026). `null` ohne
   * Ablauf oder ohne Punkt mit Uhrzeit – dann steht kein Ende da.
   */
  ende: string | null;
  /** „Dauer 35 Min“ neben dem Ende im Kopf der Termin-Ansicht (`ablaufDauerKurz`, Alwin 28.11.2026); `null` wie `ende`. */
  dauer: string | null;
  /** Die Predigtserie des Ablaufs (`series`, getrimmt) – `null` ohne. Für das Termin-PDF. */
  serie: string | null;
  /** In ChurchTools abgeschlossen (`isLocked`) – die Termin-Ansicht zeigt dann ein Schloss im Ablauf-Kopf. */
  abgeschlossen: boolean;
  /**
   * „Öffnen“ für einen abgeschlossenen Ablauf – nur mit dem Recht, ihn zu bearbeiten, nur in der Termin-Ansicht (04.12.2026,
   * `useAblaufAbschluss`). Die Ansicht setzt ihn an die Stelle von „Bearbeiten“, im Bearbeiten davor.
   */
  oeffnenKnopf: ReactNode;
  /**
   * Fürs Teilen (E8-1): die Zeilen, wie die Ansicht sie zeigt, die Infos-Gruppen, die man sieht, und die unter
   * „Spalten“ gewählten – damit das Termin-Blatt nichts davon ein zweites Mal rechnet.
   */
  zeilen: readonly AblaufZeile[];
  infoGruppen: readonly InfoGruppe[];
  infoSpalten: readonly number[];
}

/**
 * **Der Ablauf eines Termins** – eine Stelle für die Termin-Ansicht (E6-1b … E6-5) und jede Spalte der Matrix (E6-6a,
 * Entwurf `e6-6-entwurf-2.html`): Lieder nachladen, Ansicht, Bearbeiten-Liste (`useAblaufBearbeiten`), Lied-Ansicht
 * (O4), „Ablauf anlegen“ und „Neu aufsetzen“ (nur Termin-Ansicht), und nach dem Speichern den Ablauf neu lesen. Vorher
 * stand das alles in der Termin-Ansicht; die Matrix hätte es nachbauen müssen.
 *
 * Den Ablauf selbst lädt der Aufrufer (die Termin-Ansicht zusammen mit dem Termin, die Matrix für die gezeigten Spalten)
 * und bekommt jeden neu gelesenen Stand über `onAblauf` zurück. Je Termin eine eigene Instanz (`key` = Termin): Ein
 * Neu-Lesen, das erst nach dem Wechsel ankommt, zählt dann nicht mehr.
 */
const KEINE_LIEDER = new Map<number, CtSong>();

export function TerminAblauf({
  start,
  zeitzone,
  termin,
  ablauf,
  onAblauf,
  bearbeiten,
  onBearbeiten,
  musikApp,
  schmal = false,
  mitNeuAufsetzen = true,
  schnittText,
  onLiveGeschlossen,
  liveStart = false,
  planer = false,
  children,
}: {
  start: Start;
  zeitzone: string;
  termin: AblaufFuerTermin;
  /** Der geladene Ablauf; `null` = der Termin hat keinen. */
  ablauf: CtAgenda | null;
  onAblauf: (neu: CtAgenda | null) => void;
  /** Bearbeiten-Modus – gilt nur, wo man darf. */
  bearbeiten: boolean;
  /** Nach „Ablauf anlegen“ gleich bearbeiten (`true`), nach einem inzwischen gelöschten Ablauf nicht mehr (`false`). */
  onBearbeiten: (an: boolean) => void;
  /** Adresse der Musik-App für die Lied-Ansicht: `undefined` = noch unbekannt, `null` = nicht installiert. */
  musikApp: string | null | undefined;
  /** Schmale Form für die Matrix: nur Uhrzeit, Dauer und Titel. */
  schmal?: boolean;
  /**
   * „Neu aufsetzen …“ anbieten – nur in der Termin-Ansicht: Es ersetzt den ganzen Ablauf und braucht Platz für die
   * Nachfrage (Entwurf E6-6 Bild 2). Die Matrix lässt es weg, auch am Handy.
   */
  mitNeuAufsetzen?: boolean;
  /** „Ø 8:10“ je Punkt beim Bearbeiten (L4-4, A8) – ohne: nichts davon. */
  schnittText?: (zeile: AblaufZeile) => string | null;
  /** „Live“ wurde geschlossen (L4-4): Der Verlauf hat sich vermutlich geändert, der Rückblick liest neu. */
  onLiveGeschlossen?: () => void;
  /** „Live“ gleich offen (Adresse `#/termin/ID/live`, Knopf „Live“ auf der Startseite). Gilt nur beim ersten Zeigen. */
  liveStart?: boolean;
  /** Plant man an diesem Termin (Termin-Ansicht) – mit Steuer-Recht die Bedingung für das ProPresenter-Band (A17-3). */
  planer?: boolean;
  children: (teile: AblaufTeile) => ReactNode;
}) {
  const terminId = termin.id;
  const darf = ablaufBearbeitbar(start, termin.ablaufTermin);
  // „In ProPresenter aktualisieren“ (A17-3): Planer und wer die Live-Agenda steuern darf.
  const darfPp = darfPpAuftrag(planer, termin.liveSteuern === true);
  const ich = { personId: start.ichId, name: start.vorname };
  const aktiv = bearbeiten && darf;
  // Die Lied-Ansicht (E6-O O4): aus der Ablauf-Ansicht der angetippte Punkt.
  const [liedOffen, setLiedOffen] = useState<AblaufZeile | null>(null);
  // „Ablauf zeigen“ (E6b-1): die Anzeige im Vollbild.
  const [zeigen, setZeigen] = useState(false);
  // „Live“ (E6b-2 L2): offen? Und läuft der Termin heute gerade in ChurchTools (roter Punkt am Knopf)?
  const [live, setLive] = useState(liveStart);
  // „Predigtserie“ (27.11.2026): das Fenster zum Setzen – nur im Bearbeiten.
  const [serieOffen, setSerieOffen] = useState(false);
  const agendaId = ablauf?.id;
  const items = ablauf?.items;
  // „Ablauf anlegen“ (E6-5a) und „Neu aufsetzen“ (E6-5b, `neu`): Fenster und was es braucht – erst beim Öffnen geladen.
  const [anlegen, setAnlegen] = useState<{
    neu: boolean;
    vorlagen: { liste: AblaufVorlage[]; laedt: boolean; fehler: boolean };
    vorschlaege: KopieVorschlag[] | null;
  } | null>(null);
  // Nur das zuletzt angestoßene Neu-Lesen zählt – sonst überschriebe eine langsame ältere Antwort eine neuere. Nach dem
  // Aushängen (anderer Termin) zählt keines mehr.
  const ladeNr = useRef(0);
  // Eigener Merker statt `ladeNr` zu verderben: Im StrictMode hängt React Effekte einmal aus und wieder ein.
  const eingehaengt = useRef(false);
  useEffect(() => {
    eingehaengt.current = true;
    return () => {
      eingehaengt.current = false;
    };
  }, []);

  // Lieder des Ablaufs einmal je Stand nachladen (der Ablauf nennt weder Autor noch Dateien, gemessen E6-O0).
  const liedIds = useMemo(
    () => (ablauf?.items ?? []).flatMap((i) => (i.song ? [i.song.songId] : [])).join(','),
    [ablauf],
  );
  // Die Lieder des Ablaufs aus ChurchTools: Autor für die Lied-Karte (E6-O1), alles Weitere für die Lied-Ansicht (O4).
  // Scheitert es, stehen die Karten ohne Autor da.
  const liederStand = useLaden(
    () => ladeLiedDaten(liedIds ? liedIds.split(',').map(Number) : []),
    [liedIds],
  ).stand;
  const lieder = liederStand.art === 'fertig' ? liederStand.daten : KEINE_LIEDER;
  const zeilen = useMemo(
    () =>
      (ablauf?.items ?? []).map((i) => {
        const z = ablaufZeileAus(i, terminId, zeitzone);
        const autor = i.song ? autorVon(lieder.get(i.song.songId)) : null;
        return z.song && autor ? { ...z, song: { ...z.song, author: autor } } : z;
      }),
    [ablauf, terminId, zeitzone, lieder],
  );
  const dienste = useMemo(
    () => [...start.dienste.values()].map((d) => ({ id: d.id, name: d.name })),
    [start.dienste],
  );
  // Infos je Dienstgruppe (E6-4): nur die Gruppen, die man sieht – dieselbe Regel, nach der ChurchTools filtert.
  const gruppen = useMemo(
    () => infoGruppen(start.rechte, start.dienstgruppen),
    [start.rechte, start.dienstgruppen],
  );
  const spalten = useInfoSpalten('dienstplaner.ablauf.infoSpalten', gruppen);
  const handy = useMedienAbfrage(HANDY_BREITE);
  // „Spalten wählen“ aus dem „⋯“-Menü öffnet ein kleines Fenster (wie in der Musik-App).
  const [spaltenOffen, setSpaltenOffen] = useState(false);
  // Der Punkt zum Ansehen (B8, E16/E20): Tipp auf den Punkt – am Handy eine Seite, sonst ein Fenster; die Lied-Karte öffnet
  // weiter die Lied-Ansicht. In der Matrix (schmal) gibt es sie nicht.
  const punktAnsicht = usePunktAnsicht({
    zeilen,
    infoGruppen: gruppen,
    fotos: true,
    onLied: (_, p) => setLiedOffen(p),
    zurueckLabel: 'Ablauf',
  });

  /** Die Lied-Ansicht zu einem Punkt (E6-O O4) – eine Stelle für die Ablauf-Ansicht und das Punkt-Fenster. */
  const liedAnsicht = (p: AblaufZeile, schliessen: () => void, zurueck?: () => void) =>
    p.song ? (
      <LiedAnsicht
        terminId={terminId}
        tag={termin.tag}
        punkt={{ ...p, song: p.song }}
        lied={p.song.songId !== undefined ? lieder.get(p.song.songId) : undefined}
        musikApp={musikApp}
        onClose={schliessen}
        zurueck={zurueck}
      />
    ) : null;

  const ziel = {
    beginn: termin.beginn,
    tag: termin.tag,
    kalenderId: termin.ablaufTermin.kalenderId ?? null,
  };

  // „Als Vorlage …“ (E10-V5): nur in der Termin-Ansicht (wie „Neu aufsetzen …“) und nur mit Recht im Kalender des Termins.
  const alsVorlageZugriff = useMemo(() => browserAlsVorlageZugriff(terminId), [terminId]);
  const alsVorlage = useAlsVorlage({
    an: mitNeuAufsetzen && ablauf !== null,
    darfIn: (kalenderId) => vorlageBearbeitbar(start, kalenderId),
    terminKalenderId: ziel.kalenderId,
    terminTitel: termin.name,
    terminText: `${termin.name} · ${datumText(termin.tag)}`,
    punkte: zeilen.length,
    zugriff: alsVorlageZugriff,
  });

  // „Ablauf abschließen …“ im „⋯“ und „Öffnen“ – derselbe Baustein wie in der Musik-App. Nur in der Termin-Ansicht, nicht in der
  // Matrix (`schmal`). Nach dem Schreiben – auch nach einem Fehler, der Stand kann inzwischen ein anderer sein – neu lesen.
  const abschluss = useAblaufAbschluss({
    abgeschlossen: ablauf?.isLocked === true,
    darf: darf && !schmal && ablauf !== null,
    setzen: async (zu) => {
      try {
        await ablaufAbschliessen(browserSchreiber, terminId, zu);
      } finally {
        ablaufNeuLaden();
      }
    },
  });

  const liste = useAblaufBearbeiten({
    aktiv,
    infoSpalten: spalten.gewaehlt,
    bereit: ablauf !== null,
    items: zeilen,
    // Dieselbe Uhrzeit wie der Balken „Beginn“ in der Ansicht.
    beginn: termin.uhrzeit,
    abgeschlossen: ablauf?.isLocked === true,
    sperrHinweis: GESPERRT,
    aktionen: ablaufAktionen(terminId, () => ablaufNeuLaden()),
    dienste,
    gruppenVerborgen: !siehtAlleDienstgruppen(start.rechte, start.dienstgruppen),
    infoGruppen: gruppen,
    // Ablauf inzwischen anders (404/409/412/423, Regel `verlangtNeuLaden`): frisch lesen, damit Liste und Hinweis
    // stimmen. Einen Knopf „neu laden“ gibt es hier nicht.
    beiFehler: (e) => {
      if (verlangtNeuLaden(e)) ablaufNeuLaden();
    },
    // „Neu aufsetzen“ ersetzt den ganzen Ablauf und braucht Platz für die Nachfrage – nur in der Termin-Ansicht
    // (Entwurf E6-6 Bild 2).
    neuAufsetzen: mitNeuAufsetzen ? () => anlegenOeffnen(true) : undefined,
    hinweisLinks: alsVorlage.link ? [alsVorlage.link] : undefined,
    // „Als Vorlage …“ und „Neu aufsetzen …“ liegen im „⋯“-Menü, der blaue Stift an jeder Zeile entfällt – wie in der
    // Musik-App (B8): Antippen der Zeile öffnet den Punkt.
    linksImMenue: true,
    ohneStift: true,
    // Am Rechner/iPad das grüne „+“ oben rechts im Ablauf-Kopf (wie „+ Termin“ im ChurchTools-Kalender), am Handy
    // bleibt das schwebende Plus (Alwin, 28.10.2026 – wie die Musik-App seit S2). In der Matrix nur das Plus, neben
    // „N Punkte“ in der Gruppenzeile (E6-6c, Alwin 29.10.2026).
    plusImKopf: true,
    plusName: `Eintrag hinzufügen – ${termin.name}, ${tagKurz(termin.tag)}`,
    schmal,
    // In der Matrix zieht jede Spalte im gemeinsamen Zieh-Bereich – auch in einen anderen Termin (E6-6b).
    ziehen: schmal ? { spalte: terminId, neuLaden: ablaufNeuLaden } : undefined,
    // Im Punkt-Fenster die Liedauswahl wie in der Musik-App (LW2b, Alwin 06.11.2026): anderes Lied, Verknüpfung
    // aufheben, „Neues Lied“. Die Lied-Ansicht bleibt über das Lied im Ablauf erreichbar. Ohne das Recht, Lieder zu
    // sehen, gibt es keine Liedauswahl – dann öffnet die Zeile „Lied“ weiter die Lied-Ansicht (Alwin, 28.10.2026).
    schnittText,
    liedWahl: start.lieder?.sehen ? (args) => <LiedWahl {...args} /> : undefined,
    liedAnsehen: (p, zurueck, schliessen) => liedAnsicht(p, schliessen, zurueck),
  });

  // Fest je Termin – `NeuAufsetzen` liest damit beim Öffnen und bei „Weiter“.
  const bestandLesen = useCallback(
    () => ablaufBestandLesen(browserAblaufLeser, terminId, zeitzone),
    [terminId, zeitzone],
  );

  /**
   * Nach dem Speichern nur den Ablauf neu lesen. Scheitert das, war das Speichern trotzdem gelungen: Der Stand bleibt
   * stehen, oben steht ein Hinweis – zurückgerollt wird nichts.
   */
  function ablaufNeuLaden(): void {
    const nr = ++ladeNr.current;
    ladeAblauf(terminId).then(
      (neu) => {
        if (nr !== ladeNr.current || !eingehaengt.current) return;
        onAblauf(neu);
        if (neu === null) onBearbeiten(false); // inzwischen gelöscht
      },
      () => {
        if (nr === ladeNr.current && eingehaengt.current) {
          liste.fehlerZeigen(null, NEU_LADEN_FEHLT);
        }
      },
    );
  }

  /**
   * Fenster „Ablauf anlegen“ bzw. „Neu aufsetzen“ (`neu`) öffnen und Vorlagen + frühere Termine nachladen (Beiwerk:
   * Fehler steht im Fenster).
   */
  function anlegenOeffnen(neu = false): void {
    setAnlegen({ neu, vorlagen: { liste: [], laedt: true, fehler: false }, vorschlaege: null });
    ladeVorlagen().then(
      (vorlagen) =>
        setAnlegen(
          (a) =>
            a && {
              ...a,
              vorlagen: {
                liste: vorlagenFuer(vorlagen, ziel.kalenderId),
                laedt: false,
                fehler: false,
              },
            },
        ),
      () => setAnlegen((a) => a && { ...a, vorlagen: { liste: [], laedt: false, fehler: true } }),
    );
    ladeKopieVorschlaege({ id: terminId, ...ziel }, zeitzone).then(
      (vorschlaege) => setAnlegen((a) => a && { ...a, vorschlaege }),
      () => setAnlegen((a) => a && { ...a, vorschlaege: [] }),
    );
  }

  /** Anlegen über den Schreibkern (prüft vorher und liest nachher nach), danach gleich bearbeiten. */
  async function anlegenMit(quelle: AblaufQuelle): Promise<void> {
    if (ziel.kalenderId === null) {
      throw new ApiError(
        409,
        'Der Kalender dieses Termins ist unbekannt. Bitte die Seite neu laden.',
      );
    }
    await ablaufAnlegen(browserSchreiber, terminId, ziel.kalenderId, quelle);
    setAnlegen(null);
    onBearbeiten(true);
    ablaufNeuLaden();
  }

  /**
   * Neu aufsetzen über den Kern (vergleicht vorher mit der Nachfrage, liest nachher nach). Ohne Kalender nimmt er den
   * des Ablaufs – gebraucht wird er nur beim Lösen.
   */
  function neuAufsetzenMit(
    quelle: AblaufQuelle,
    gesehen: AblaufStand,
    nurDieser: boolean,
  ): Promise<void> {
    return ablaufNeuAufsetzen(
      browserSchreiber,
      terminId,
      ziel.kalenderId,
      quelle,
      gesehen,
      nurDieser,
    );
  }

  const fuer = `${termin.name} · ${datumText(termin.tag)} · ${termin.uhrzeit} Uhr`;
  const keineVorschlaege =
    anlegen?.vorschlaege === null
      ? 'Frühere Termine werden geladen …'
      : `Kein früherer Termin mit Ablauf in den letzten ${WOCHEN_ZURUECK} Wochen.`;

  // „Ablauf anlegen“: Wer den Ablauf bearbeiten darf, darf ihn auch anlegen (gemessen E6-0) – dieselbe Regel. In der
  // Matrix steht der Knopf erst nach dem Stift (Entwurf E6-6 Bild 2), sonst stünde er in jeder leeren Spalte.
  const anlegenKnopf = darf && (!schmal || aktiv) && (
    <LeisesPlus label="Ablauf anlegen" onClick={() => anlegenOeffnen()} />
  );

  // „Spalten“ und „Ablauf zeigen“ gehören zur Ansicht: nicht in der Matrix, nicht beim Bearbeiten, nicht ohne Punkte.
  const ansichtKnoepfe = !schmal && !aktiv && ablauf !== null && zeilen.length > 0;

  // Die Predigtserie (27.11.2026, wie die ChurchTools-App): in der Ansicht eine leise Zeile, nur wenn eine gesetzt ist; im
  // Bearbeiten (Recht + nicht abgeschlossen) immer – die ganze Zeile öffnet das Fenster. Nicht in der Matrix.
  const serie = serieAus(ablauf?.series);
  const abgeschlossen = ablauf?.isLocked === true;
  const serieText = (
    <>
      <span className={styles.serieLabel}>Predigtserie</span>
      <span className={serie ? styles.serieWert : styles.serieLeer}>{serie ?? 'keine'}</span>
    </>
  );
  const serieZeile =
    schmal || ablauf === null ? null : aktiv && !abgeschlossen ? (
      <KlickZeile className={styles.serie} onClick={() => setSerieOffen(true)}>
        {serieText}
      </KlickZeile>
    ) : serie ? (
      <div className={styles.serie}>{serieText}</div>
    ) : null;

  const ablaufInhalt =
    ablauf === null ? (
      schmal ? (
        anlegenKnopf ? (
          <div className={styles.anlegenSchmal}>{anlegenKnopf}</div>
        ) : (
          <span className={styles.keiner} aria-label="kein Ablauf">
            –
          </span>
        )
      ) : (
        <div className={styles.ohneAblauf}>
          <p className={styles.hinweis}>Noch kein Ablauf.</p>
          {anlegenKnopf}
        </div>
      )
    ) : aktiv ? (
      <div className={styles.ablaufGrund}>{liste.liste}</div>
    ) : zeilen.length === 0 ? (
      <p className={`${styles.hinweis}${schmal ? ` ${styles.leerSchmal}` : ''}`}>
        Der Ablauf ist noch leer.
      </p>
    ) : (
      // Die Liste wie die ChurchTools-App (E6-O1): weiß mit feinen Linien, bis an den Rand.
      <div className={styles.ablaufGrund}>
        <AblaufListe
          zeilen={zeilen}
          beginn={termin.uhrzeit}
          onLied={(_, p) => setLiedOffen(p)}
          onPunkt={schmal ? undefined : punktAnsicht.oeffnen}
          schmal={schmal}
          // Wo der Ablauf aufhört und wie lange er dauert – Matrix seit 29.10.2026 (Entwurf `e6-6-trennung.html` C),
          // Termin-Ansicht seit 28.11.2026 (Gesamtdauer, Alwin).
          mitEnde
          infoSpalten={spalten.gewaehlt}
          // Eine Erweiterung in ChurchTools: Fotos laden dort direkt.
          fotos
        />
      </div>
    );
  const inhalt = serieZeile ? (
    <>
      {serieZeile}
      {ablaufInhalt}
    </>
  ) : (
    ablaufInhalt
  );

  const ueberlagerung = (
    <>
      {liste.ueberlagerung}
      {alsVorlage.ueberlagerung}
      {!schmal && punktAnsicht.ueberlagerung}
      {spaltenOffen && ansichtKnoepfe && gruppen.length > 0 && (
        <InfoSpaltenFenster
          gruppen={gruppen}
          zeilen={zeilen}
          ids={spalten.ids}
          onIds={spalten.setIds}
          onClose={() => setSpaltenOffen(false)}
        />
      )}
      {liedOffen && liedAnsicht(liedOffen, () => setLiedOffen(null))}
      {zeigen && (
        <AblaufAnzeige
          titel={termin.name}
          tag={termin.tag}
          beginn={termin.uhrzeit}
          zeilen={zeilen}
          serie={serie}
          infoGruppen={spalten.gewaehlt}
          zeitzone={zeitzone}
          onSchliessen={() => setZeigen(false)}
        />
      )}
      {live && agendaId !== undefined && (
        <LiveAnsicht
          titel={termin.name}
          tag={termin.tag}
          beginn={termin.uhrzeit}
          terminId={terminId}
          agendaId={agendaId}
          items={items ?? []}
          zeilen={zeilen}
          infoGruppen={liveInfoGruppen(termin.eigeneGruppen ?? [], gruppen, spalten.gewaehlt)}
          zeitzone={zeitzone}
          onSchliessen={() => {
            setLive(false);
            onLiveGeschlossen?.();
          }}
          steuern={termin.liveSteuern === true}
          leitung={termin.liveLeitung === true}
          onAblauf={onAblauf}
          ppBand={
            <ProPresenterBand
              an={darfPp}
              terminId={terminId}
              wer={ich}
              zeitzone={zeitzone}
              taktMs={LIVE_BAND_TAKT_MS}
            />
          }
        />
      )}
      {abschluss.dialog}
      {serieOffen && aktiv && ablauf !== null && (
        <PredigtserieFenster
          serie={serie}
          geteilt={verbundeneTermine(ablauf, terminId).length > 0}
          onSpeichern={async (neu) => {
            try {
              await browserSerieSetzen(terminId, neu);
            } catch (e) {
              // Abgeschlossen oder inzwischen anders: frisch lesen, die Meldung steht im Fenster.
              if (verlangtNeuLaden(e)) ablaufNeuLaden();
              throw e;
            }
            setSerieOffen(false);
            ablaufNeuLaden();
          }}
          onClose={() => setSerieOffen(false)}
        />
      )}
      {anlegen && !anlegen.neu && (
        <AblaufAnlegenFenster
          fuer={fuer}
          vorlagen={anlegen.vorlagen}
          vorschlaege={anlegen.vorschlaege ?? []}
          keineVorschlaege={keineVorschlaege}
          onAnlegen={anlegenMit}
          onClose={() => setAnlegen(null)}
        />
      )}
      {anlegen?.neu && (
        <NeuAufsetzen
          fuer={fuer}
          vorlagen={anlegen.vorlagen}
          vorschlaege={anlegen.vorschlaege ?? []}
          keineVorschlaege={keineVorschlaege}
          bestandLesen={bestandLesen}
          neuAufsetzen={neuAufsetzenMit}
          neuLaden={ablaufNeuLaden}
          onClose={() => setAnlegen(null)}
        />
      )}
    </>
  );

  // Der rote Punkt: nur am Tag des Termins einmal nachsehen (Alwin, 02.11.2026) – beim Öffnen und nach dem Schließen
  // von „Live“, nie in der Matrix. Scheitert es, fehlt nur der Punkt.
  const liveStand = useLaden(() => {
    if (schmal || live || agendaId === undefined || !items) return null;
    if (termin.tag !== ortszeitAus(new Date().toISOString(), zeitzone).slice(0, 10)) return null;
    return ladeLiveLaeuft(terminId, agendaId, items);
  }, [schmal, live, agendaId, items, terminId, termin.tag, zeitzone]).stand;
  const liveLaeuft = liveStand.art === 'fertig' && liveStand.daten;

  const ende = ablauf !== null ? ablaufEnde(zeilen) : null;
  const dauer = ablauf !== null ? ablaufDauerKurz(ablaufDauer(zeilen, termin.uhrzeit)) : null;

  // Das „⋯“-Menü (R6): in der Ansicht „Spalten wählen“ und „Ablauf zeigen“, im Bearbeiten „Als Vorlage …“/„Neu aufsetzen …“.
  const mehrGrund: Option[] = aktiv
    ? liste.mehrOptionen
    : ansichtKnoepfe
      ? [
          ...(gruppen.length > 0
            ? [
                {
                  label: 'Spalten wählen',
                  symbol: <Icon name="columns" size={16} />,
                  onClick: () => setSpaltenOffen(true),
                },
              ]
            : []),
          {
            label: 'Ablauf zeigen',
            symbol: <Icon name="vollbild" size={16} />,
            onClick: () => setZeigen(true),
          },
        ]
      : [];
  // „Ablauf abschließen …“ ist der LETZTE Punkt – in der Ansicht und im Bearbeiten.
  const mehrOptionen: Option[] = [...mehrGrund, ...(abschluss.option ? [abschluss.option] : [])];

  return children({
    inhalt,
    kopfKnopf: liste.kopfKnopf,
    ueberlagerung,
    darf,
    fehlerLoeschen: liste.fehlerLoeschen,
    ende,
    dauer,
    serie,
    abgeschlossen,
    oeffnenKnopf: abschluss.oeffnenKnopf,
    zeilen,
    infoGruppen: gruppen,
    infoSpalten: spalten.ids,
    mehrKnopf: <MehrMenue optionen={mehrOptionen} handy={handy} titel="Mehr" />,
    ppBand: (
      <ProPresenterBand
        an={ppBandUeberAblauf(darfPp, {
          schmal,
          liveOffen: live,
          mitAblauf: agendaId !== undefined,
        })}
        terminId={terminId}
        wer={ich}
        zeitzone={zeitzone}
        taktMs={TERMIN_BAND_TAKT_MS}
      />
    ),
    liveKnopf:
      ansichtKnoepfe && agendaId !== undefined ? (
        <KopfKnopf
          onClick={() => setLive(true)}
          label="Live"
          title={
            liveLaeuft ? 'Live – läuft gerade in ChurchTools' : 'Live-Agenda von ChurchTools folgen'
          }
          symbol={liveLaeuft ? <LivePunkt /> : <Icon name="clock" size={16} stroke={2.2} />}
        />
      ) : null,
  });
}
