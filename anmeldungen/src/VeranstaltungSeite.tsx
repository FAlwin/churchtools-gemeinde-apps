import { useCallback, useEffect, useRef, useState } from 'react';
import { Icon } from '@ui/icons/icons';
import { ctBasis } from '@ui/ct/basis';
import { heuteImKalender } from '@shared/ct/zeit';
import { eigeneGrenze } from '@shared/anmeldung/begrenzung';
import { geburtsdatumAn, type OeffentlicheEinstellungen } from '@shared/anmeldung/formular';
import { anmeldeBeginnText, terminWann, type KalenderVergleich } from '@shared/anmeldung/termin';
import { kannEtwasKosten } from '@shared/anmeldung/preis';
import { STANDARD_ZAHLARTEN, zahlartenFuer } from '@shared/anmeldung/zahlung';
import { loeschDatum } from '@shared/anmeldung/termin';
import type { MeineGruppe } from '@shared/ct/gruppen';
import {
  anmeldungVon,
  anmeldungenZahl,
  istGruppenAdmin,
  teamVon,
  darfAblaeufeEinrichten,
  darfAnmeldungenBearbeiten,
  darfEinladen,
  darfVeranstaltungEinrichten,
  terminNachziehen,
  einstellungenVon,
  belegungNachziehen,
  kopfVon,
  ladeFuerWenStammdaten,
  type AnmeldeEinstellungen,
} from './einrichten';
import { AnmeldungFenster, LoeschfristFenster, TerminFenster } from './Bearbeiten';
import { BezahlungFenster } from './BezahlungFenster';
import { schlussTag } from '@shared/anmeldung/zahlungsziel';
import { PreisFensterZeigen } from './Preise';
import { FuerWenFenster } from './FuerWenFenster';
import type { FuerWenStamm } from './VorbereitenKarten';
import { NICHTS_GEWAEHLT, type FuerWenWahl } from '@shared/anmeldung/fuerWen';
import { VerwaltenFenster } from './Verwalten';
import { EinrichtenFenster } from './EinrichtenFenster';
import { FreigebenFenster } from './FreigebenFenster';
import { NachpruefungKarte, type NachpruefungStand } from './NachpruefungKarte';
import { Vorbereiten, type VorbereitenFenster } from './Vorbereiten';
import { ablaeufeAbgleichen, ablaeufeLesen, type AblaufStand } from './ablaeufe';
import { SOFORT_DABEI, type AnfrageRegel } from '@shared/anmeldung/anfragen';
import { begrenzungNachziehen, nacheinander, standZurueck } from './begrenzungNachziehen';
import { useZaehlTakt } from './useZaehlTakt';
import { MailsFenster } from './MailsFenster';
import { nachpruefungAus } from './nachpruefung';
import { ladeMitglieder } from './mitglieder';
import { AnmeldungenReiter, type ListenFilter, type MitgliederZustand } from './AnmeldungenReiter';
import { Kennzahlen, SchrittLeiste } from './Einstieg';
import { freigebenPlatz, schritteBisZurFreigabe, type SchrittId } from './schritte';
import { Etikett } from '@ui/bedienung/Etikett';
import { Baukasten } from './Baukasten';
import { ReiterLeiste } from '@ui/bedienung/ReiterLeiste';
import { FensterKnopf } from '@ui/fenster/FensterKnopf';
import { KopfLink } from '@ui/bedienung/KopfKnopf';
import { MehrMenue } from '@ui/bedienung/MehrMenue';
import { HANDY_BREITE, useMedienAbfrage } from '@ui/bedienung/useMedienAbfrage';
import type { Option } from '@ui/bedienung/OptionWaehlen';
import type { Aenderung } from './Rueckgaengig';
import { RechteHinweis } from './ReiterHinweise';
import { useBestaetigung } from './useBestaetigung';
import { fehlerMeldung, type Fehlermeldung } from './zustand';
import { alsVorlageSpeichern } from './vorlagenAblage';
import { FehlerKasten } from '@ui/erweiterung/ErweiterungsSeite';
import s from './Startseite.module.scss';
import v from './VeranstaltungSeite.module.scss';
import f from './Formular.module.scss';

/**
 * **Eine Veranstaltung einrichten** (A3, #486) – der Reiter „Veranstaltung“ aus dem Entwurf: Termin,
 * Anmeldung, wer sich anmeldet, Preise und Bezahlung (A4), Löschfrist; dazu Freigeben und „Probe rechnen“.
 * Bearbeiten darf, wem ChurchTools es erlaubt (Leitung und Organisatoren des Teams) – alle anderen sehen
 * die Karten ohne „Bearbeiten“ und dürfen probeweise rechnen.
 * Daneben der Reiter „Formular“ (A5): der Baukasten mit Bausteinen und Design, und der Reiter „Anmeldungen“ (A7).
 */

/**
 * Was auf der Seite offen ist (U1, Alwin 28.10.2026: zwei Bereiche). „Vorbereiten“ = alles im Vorfeld; „Formular“ ist
 * der Baukasten darin (eigene Ansicht, weil er die ganze Breite braucht); „Anmeldungen“ = was danach reinkommt. Ohne
 * Angabe öffnet die Seite je nach Stand: Entwurf → Vorbereiten, freigegeben → Anmeldungen.
 */
export type Reiter = 'vorbereiten' | 'formular' | 'anmeldungen';
/** Die zwei Bereiche oben (U1) – Text mit blauer Unterstreichung wie die Reiter in ChurchTools. */
type Bereich = 'vorbereiten' | 'anmeldungen';

interface Daten {
  name: string;
  statusId: number;
  /** Titelbild (Gruppenbild), `null` = Bild der Vorlage. */
  bildUrl: string | null;
  einstellungen: OeffentlicheEinstellungen;
  anmeldung: AnmeldeEinstellungen;
  /** Zielgruppe und Altersgruppen der Gruppe (L3). */
  fuerWen: FuerWenWahl;
  /** Wie die Veranstaltung mit Anfragen umgeht (H3). */
  anfragen: AnfrageRegel;
  darf: boolean;
  /** Darf die Anmeldungen bearbeiten, auch ohne einzurichten (Mitarbeiter). */
  bearbeiten: boolean;
  /** Darf hier zu ChurchTools einladen (L5, E117) – `false` auch, wenn sich das Recht nicht lesen ließ (nie raten). */
  einladen: boolean;
  /** Angemeldet und Warteliste (A4: Hinweis beim Ändern der Preise); `null` = nicht bekannt. */
  anmeldungen: number | null;
  /** Das Team, zu dem die Veranstaltung gehört (Verwalten). */
  team: { id: number; name: string } | null;
  /** Gruppen-Admin: darf verschieben (Verwalten). */
  admin: boolean;
}

type Fenster = VorbereitenFenster | 'verwalten' | null;

/** Erster Tag der Veranstaltung (fürs Alter in Liste und Nachprüfung), ohne Termin heute – die eine Stelle dafür. */
const stichtagVon = (e: OeffentlicheEinstellungen) =>
  e.termin?.beginn.slice(0, 10) ?? heuteImKalender();

/** Merkt sich je Gerät, welchen Hinweis „verschoben“ man gesehen hat (K1, V5) – ohne Speicher eben jedes Mal. */
function gesehenLesen(id: number): string | null {
  try {
    return localStorage.getItem(`anmeldungen.verschoben.${id}`);
  } catch {
    return null;
  }
}

/**
 * **Hinweis „im Kalender verschoben“** (K1, V1/V5/V6, Alwin 05.11.2026) – wer nur in der Erweiterung arbeitet, soll nicht
 * überrascht sein: was vorher stand, was jetzt gilt, und dass die Angemeldeten es noch nicht wissen („Rundmail
 * schreiben“). Jede Person sieht ihn einmal („Verstanden“, je Gerät); eine neue Verschiebung zeigt ihn wieder.
 */
function VerschobenHinweis({
  id,
  e,
  anmeldungen,
  onRundmail,
}: {
  id: number;
  e: OeffentlicheEinstellungen;
  anmeldungen: number;
  onRundmail?: () => void;
}) {
  const [gesehen, setGesehen] = useState(() => gesehenLesen(id));
  const vs = e.terminVerschoben;
  const t = e.termin;
  if (!vs || !t || gesehen === vs.am) return null;
  const tag = vs.vorher.beginn !== t.beginn || vs.vorher.ende !== t.ende;
  const ort = vs.vorher.ort !== t.ort;
  const ortText = (x: string) => (x ? `„${x}“` : 'kein Ort');
  const verstanden = () => {
    try {
      localStorage.setItem(`anmeldungen.verschoben.${id}`, vs.am);
    } catch {
      // Ohne Speicher (privates Fenster): nur für jetzt ausblenden.
    }
    setGesehen(vs.am);
  };
  return (
    <section className={`${s.karte} ${v.verschoben}`} aria-label="Termin verschoben">
      <p>
        {tag ? (
          <>
            <b>Der Termin wurde im Kalender verschoben:</b> vorher {terminWann(vs.vorher)} – jetzt{' '}
            {terminWann(t)}.
            {ort && ` Ort: jetzt ${ortText(t.ort)} (vorher ${ortText(vs.vorher.ort)}).`}
          </>
        ) : (
          <>
            <b>Der Ort wurde im Kalender geändert:</b> vorher {ortText(vs.vorher.ort)} – jetzt{' '}
            {ortText(t.ort)}.
          </>
        )}{' '}
        {tag
          ? 'Formular, Löschdatum und Erinnerungen sind angepasst.'
          : 'Das Formular ist angepasst.'}
        {anmeldungen > 0 &&
          (anmeldungen === 1
            ? ' Die eine angemeldete Person weiß davon noch nichts.'
            : ` Die ${anmeldungen} Angemeldeten wissen davon noch nichts.`)}
      </p>
      <div className={v.aktionen}>
        {anmeldungen > 0 && onRundmail && (
          <FensterKnopf art="zweit" onClick={onRundmail}>
            Rundmail schreiben
          </FensterKnopf>
        )}
        <FensterKnopf art="zweit" onClick={verstanden}>
          Verstanden
        </FensterKnopf>
      </div>
    </section>
  );
}

export function VeranstaltungSeite({
  id,
  reiter,
  onReiter = () => {},
  gemeinde = null,
  formularAdresse = null,
  zahlarten = [...STANDARD_ZAHLARTEN],
  zeitzone,
  teams = [],
  onZurueck,
  onGeaendert = () => {},
}: {
  id: number;
  /** Ohne Angabe je nach Stand (U1): Entwurf → Vorbereiten, freigegeben → Anmeldungen. */
  reiter?: Reiter;
  onReiter?: (r: Reiter) => void;
  /** Gemeindename für den Kopf des Formulars (Vorschau). */
  gemeinde?: string | null;
  /** Adresse der Formular-Seite der Gemeinde (Einstellungen) – ohne sie gibt es keinen Link (A6-2). */
  formularAdresse?: string | null;
  /** Zahlarten der Gemeinde (A7-2). */
  zahlarten?: string[];
  zeitzone: string;
  /** Die eigenen Gruppen – Ziele für „In ein anderes Team“. */
  teams?: MeineGruppe[];
  onZurueck: () => void;
  /**
   * Nach jeder Änderung: was geändert wurde und wie es zurückgeht (Leiste „Rückgängig“ der App).
   * `zurUebersicht`: Die Veranstaltung ist archiviert und hier nicht mehr zu sehen.
   */
  onGeaendert?: (a: Aenderung, zurUebersicht: boolean) => void;
}) {
  const [daten, setDaten] = useState<Daten | null>(null);
  const [fehler, setFehler] = useState<Fehlermeldung | null>(null);
  const [fenster, setFenster] = useState<Fenster>(null);
  // A5: „Als Vorlage speichern“ im ⋯-Menü – läuft gerade? Und was ging schief (steht unter der Kopfzeile)?
  const vorlageLaeuft = useRef(false);
  const [vorlageFehler, setVorlageFehler] = useState<string | null>(null);
  const handy = useMedienAbfrage(HANDY_BREITE);
  // A7-1: Mitglieder einmal laden – für die Liste und die Nachprüfung (A6-5c). `null` = Entwurf, nichts geladen.
  const [mitglieder, setMitglieder] = useState<MitgliederZustand | null>(null);
  const ladeLauf = useRef(0);
  // Für die Nachprüfung beim Laden der Mitglieder – dort sind die Daten der Seite noch nicht gesetzt.
  const anfragenRef = useRef<AnfrageRegel>(SOFORT_DABEI);
  // Wo die Nachprüfung zuletzt stand – beim „Neu prüfen“ bleibt sie dort, statt nach unten und zurück zu springen.
  const [pruefWarOben, setPruefWarOben] = useState(false);
  // A9-1: Stand der Bestätigungsmails – nebenher geladen, die Seite wartet nicht darauf. `null` = lädt noch.
  const [ablauf, setAblauf] = useState<AblaufStand | 'fehler' | null>(null);
  const mitBestaetigung = useBestaetigung(id, ablauf);
  // A9-5 (F3): Darf man fehlende Abläufe einrichten? Nur gefragt, wenn welche fehlen – sonst braucht es niemand.
  const [darfMails, setDarfMails] = useState(false);
  // U1: Eine Kennzahl-Kachel springt in eine Ansicht der Liste – `n` zählt hoch, damit derselbe Sprung neu beginnt.
  const [sprung, setSprung] = useState<{
    filter: ListenFilter;
    n: number;
    rundmail?: boolean;
    /** Diese Anmeldung gleich öffnen (aus der Nachprüfung, F1e). */
    oeffnen?: string;
  }>({
    filter: 'alle',
    n: 0,
  });
  // K1: Wie der Termin im Kalender steht – nur für den Hinweis „nicht mehr da“ an der Karte (V3, V7).
  const [kalender, setKalender] = useState<KalenderVergleich | null>(null);
  // L3: Namen der Zielgruppen und Altersgruppen für die Karte „Für wen?“ – einmal nebenher, die Seite wartet nicht darauf.
  const [fuerWenStamm, setFuerWenStamm] = useState<FuerWenStamm>('laedt');
  useEffect(() => {
    let weg = false;
    Promise.resolve()
      .then(() => ladeFuerWenStammdaten())
      .then(
        (st) => !weg && setFuerWenStamm(st ?? 'nicht-lesbar'),
        (x: unknown) => {
          console.warn('Zielgruppen und Altersgruppen nicht gelesen', x);
          if (!weg) setFuerWenStamm('fehler');
        },
      );
    return () => {
      weg = true;
    };
  }, []);

  const mitgliederLaden = useCallback(
    (einstellungen: OeffentlicheEinstellungen, maxPlaetze: number | null, leise = false) => {
      const lauf = ++ladeLauf.current;
      if (!leise) setMitglieder({ art: 'laedt' });
      // L5: Die Einladungsgruppe der Veranstaltung (E115) – wer dort Mitglied ist, „möchte Zugang“.
      ladeMitglieder(id, einstellungen.einladungGruppe).then(
        (stand) => {
          if (lauf !== ladeLauf.current) return;
          setMitglieder(stand ? { art: 'fertig', stand } : { art: 'verboten' });
          setPruefWarOben(
            !!stand &&
              nachpruefungAus(
                einstellungen,
                stand,
                maxPlaetze,
                stichtagVon(einstellungen),
                anfragenRef.current,
              ).hinweise > 0,
          );
        },
        (x: unknown) =>
          lauf === ladeLauf.current &&
          // Leise (Zählen im Takt): Ein Aussetzer nimmt weder die gute Liste noch ein offenes Fenster weg.
          setMitglieder((m) =>
            leise && m?.art === 'fertig' ? m : { art: 'fehler', text: fehlerMeldung(x).text },
          ),
      );
    },
    [id],
  );

  /** G3: Bei „höchstens … Anmeldungen“ zählen und die Grenze in ChurchTools nachziehen – nur mit Bearbeiten-Recht. */
  const grenzeNachziehen = useCallback(
    (einstellungen: OeffentlicheEinstellungen) =>
      begrenzungNachziehen(id).then(
        (n) => {
          if (!n) return;
          setDaten((d) => d && { ...d, anmeldung: { ...d.anmeldung, maxPlaetze: n.maxPlaetze } });
          // Eben voll oder wieder offen: Dann stimmen auch die gezeigten Zahlen nicht mehr.
          if (n.geaendert) mitgliederLaden(einstellungen, n.maxPlaetze, true);
        },
        // Scheitert es, bleibt alles, wie es ist – beim nächsten Zählen wieder.
        (x: unknown) => console.warn('Begrenzung nach Anmeldungen nicht nachgezogen', x),
      ),
    [id, mitgliederLaden],
  );

  const laden = useCallback(() => {
    setFehler(null);
    Promise.all([
      kopfVon(id),
      einstellungenVon(id),
      anmeldungVon(id),
      darfVeranstaltungEinrichten(id),
      anmeldungenZahl(id),
      teamVon(id),
      istGruppenAdmin(),
      // Eine Zugabe: Lässt sich das Recht nicht lesen, fehlt nur der Menüpunkt – die Seite lädt trotzdem.
      darfEinladen(id).catch((x: unknown) => {
        console.warn('Recht „zu ChurchTools einladen“ nicht gelesen', x);
        return false;
      }),
      darfAnmeldungenBearbeiten(id),
    ]).then(
      ([kopf, einstellungen, anmeldung, darf, anmeldungen, team, admin, einladen, bearbeiten]) => {
        const anfragen = kopf.anfragen ?? SOFORT_DABEI;
        anfragenRef.current = anfragen;
        setDaten({
          ...kopf,
          anfragen,
          fuerWen: kopf.fuerWen ?? NICHTS_GEWAEHLT,
          einstellungen,
          anmeldung,
          darf,
          bearbeiten,
          einladen,
          anmeldungen,
          team,
          admin,
        });
        // A6-5b: Belegung der Auswahl für das Formular nachziehen – nebenher, ohne die Seite aufzuhalten. Scheitert
        // es (z. B. vorübergehend), bleibt der alte Stand; beim nächsten Öffnen wird wieder gezählt.
        if (darf)
          belegungNachziehen(id).catch((x: unknown) =>
            console.warn('Belegung der Auswahl nicht nachgezogen', x),
          );
        // K1 (V1, V2): Wer bearbeiten darf, zieht zuerst den Termin aus dem Kalender nach – der Abgleich der Mails danach
        // nimmt Löschdatum und Erinnerungen dann schon vom neuen Tag. Scheitert das Lesen (vorübergehend), bleibt alles.
        const nachgezogen =
          darf && einstellungen.termin?.terminId
            ? terminNachziehen(id, zeitzone).then(
                (r) => {
                  if (!r) return;
                  setKalender(r.vergleich);
                  if (r.vergleich.art === 'geaendert')
                    setDaten((d) => d && { ...d, einstellungen: r.einstellungen });
                },
                (x: unknown) => console.warn('Termin im Kalender nicht gelesen', x),
              )
            : Promise.resolve();
        // A9-2a: Wer einrichten darf, gleicht die Mails mit den Einstellungen ab (Termin, Bezahlung … geändert). Fehlt
        // das Recht für Routinen, bleibt es beim Lesen.
        const mitGrenze = darf && !!einstellungen.begrenzung;
        if (kopf.statusId === 2) {
          if (mitGrenze) void nachgezogen.then(() => grenzeNachziehen(einstellungen));
        } else
          void nachgezogen
            .then(() =>
              (darf
                ? nacheinander(id, () => ablaeufeAbgleichen(id)).catch((x: unknown) => {
                    console.warn('Mails nicht abgeglichen', x);
                    return ablaeufeLesen(id);
                  })
                : ablaeufeLesen(id)
              ).then(
                (stand) => {
                  setAblauf(stand);
                  if (darf && (!stand.platz || !stand.warte))
                    darfAblaeufeEinrichten(id).then(setDarfMails, (x: unknown) =>
                      console.warn('Recht für Routinen nicht gelesen', x),
                    );
                  // A9-3a: Der Abgleich kann den Anmeldeschluss vorgezogen haben – die Karte „Anmeldung“ zeigt ihn gleich. Er
                  // zieht ihn nur vor, leert ihn nie; ein leerer Stand ändert darum nichts.
                  const schluss = stand.anmeldeschluss;
                  setDaten((d) =>
                    d && schluss !== null && d.anmeldung.bis !== schluss
                      ? { ...d, anmeldung: { ...d.anmeldung, bis: schluss } }
                      : d,
                  );
                },
                (x: unknown) => {
                  console.warn('Stand der Mails nicht gelesen', x);
                  setAblauf('fehler');
                },
              ),
            )
            .then(() => (mitGrenze ? grenzeNachziehen(einstellungen) : undefined));
        // A6-5c: In einem Entwurf hat sich noch niemand angemeldet.
        if (kopf.statusId !== 2) mitgliederLaden(einstellungen, anmeldung.maxPlaetze);
        else setMitglieder(null);
      },
      (e: unknown) => setFehler(fehlerMeldung(e)),
    );
  }, [id, zeitzone, mitgliederLaden, grenzeNachziehen]);

  useEffect(laden, [laden]);
  useZaehlTakt(
    daten?.darf && daten.einstellungen.begrenzung ? daten.einstellungen : null,
    (x) => void grenzeNachziehen(x),
  );

  /** Nach dem Speichern eines Fensters: neu laden, „Rückgängig“ schreibt den gerade gezeigten Stand zurück. */
  const gespeichert = (was: string) => () => {
    setFenster(null);
    if (daten) {
      const vorher = {
        name: daten.name,
        statusId: daten.statusId,
        einstellungen: daten.einstellungen,
        anmeldung: daten.anmeldung,
        fuerWen: daten.fuerWen,
      };
      onGeaendert({ text: was, rueckgaengig: () => standZurueck(id, vorher) }, false);
    }
    laden();
  };

  const zurueck = (
    <button type="button" className={v.zurueck} onClick={onZurueck}>
      <Icon name="chev-left" size={18} />
      Übersicht
    </button>
  );

  if (fehler) {
    return (
      <div className={v.seite}>
        {zurueck}
        <FehlerKasten fehler={fehler} onNochmal={laden} />
      </div>
    );
  }
  if (!daten) {
    return (
      <div className={v.seite}>
        {zurueck}
        <p className={s.leise}>Wird geladen …</p>
      </div>
    );
  }

  const { einstellungen: e, anmeldung: a, darf } = daten;
  const entwurf = daten.statusId === 2;
  const bearbeiten = (w: Fenster) => (darf ? () => setFenster(w) : undefined);
  const pruef: NachpruefungStand | null =
    !mitglieder || mitglieder.art === 'verboten'
      ? null
      : mitglieder.art === 'laedt'
        ? { art: 'laedt' }
        : mitglieder.art === 'fehler'
          ? { art: 'fehler', text: `Ließ sich gerade nicht prüfen. ${mitglieder.text}` }
          : {
              art: 'fertig',
              n: nachpruefungAus(e, mitglieder.stand, a.maxPlaetze, stichtagVon(e), daten.anfragen),
            };
  const neuLaden = () => mitgliederLaden(e, a.maxPlaetze);
  const pruefOben = pruef?.art === 'fertig' ? pruef.n.hinweise > 0 : pruefWarOben;
  const pruefKarte = pruef && (
    <NachpruefungKarte
      stand={pruef}
      onNeu={neuLaden}
      // F1e: „Anmeldung öffnen“ – in den Bereich „Anmeldungen“, das Fenster dieser Anmeldung offen.
      onOeffnen={(schluessel) => {
        setSprung((x) => ({ filter: 'alle', n: x.n + 1, oeffnen: schluessel }));
        onReiter('anmeldungen');
      }}
    />
  );
  const heute = heuteImKalender();
  const t = e.termin;
  const geburt = geburtsdatumAn(e.formular);
  const kostet = kannEtwasKosten(e.preis);
  const b = e.bezahlung;
  // Die Zahlarten dieser Veranstaltung – für die Karte „Bezahlung“ und den Reiter „Anmeldungen“ (A7-2).
  const zahlartenHier = zahlartenFuer(zahlarten, b.ohneZahlarten ?? []);

  // Welcher Bereich offen ist: aus der Adresse, sonst je nach Stand (U1).
  const offen: Reiter = reiter ?? (entwurf ? 'vorbereiten' : 'anmeldungen');
  const bereich: Bereich = offen === 'anmeldungen' ? 'anmeldungen' : 'vorbereiten';

  // Im Formular-Baukasten steht NUR der Baukasten (A1, E85): ohne Kennzahlen, Nachprüfung und die Reiter der
  // Veranstaltung – seine Kopfzeile bringt den Weg zurück und den Namen mit.
  if (offen === 'formular') {
    return (
      <div className={v.seite}>
        <Baukasten
          id={id}
          name={daten.name}
          gemeinde={gemeinde}
          einstellungen={e}
          bildUrl={daten.bildUrl}
          darf={darf}
          anmeldungen={daten.anmeldungen}
          heute={heute}
          onZurueck={() => onReiter('vorbereiten')}
          onGespeichert={(text, umkehrbar) =>
            umkehrbar
              ? gespeichert(text)()
              : (onGeaendert({ text, rueckgaengig: null }, false), laden())
          }
        />
      </div>
    );
  }
  const schritte = schritteBisZurFreigabe(e, a, zeitzone);
  // A4: Unter „Vorbereiten“ führt die Schrittleiste (erledigt/offen) – das Band „Nächster Schritt“ steht nur noch daneben.
  const bandDa = entwurf && offen !== 'vorbereiten';
  const kopfMenue: Option[] = [
    // Das Band trägt „Freigeben“ nur, wo es steht – unter „Vorbereiten“ ersetzt die Schrittleiste es (Schritt 5 hat den Knopf).
    ...(freigebenPlatz(schritte, entwurf, darf) === 'menue' || (bandDa === false && entwurf && darf)
      ? [
          {
            label: 'Freigeben',
            symbol: <Icon name="kreis-haken" size={16} />,
            onClick: () => setFenster('freigeben'),
          },
        ]
      : []),
    ...(darf
      ? [
          {
            label: 'Als Vorlage speichern',
            symbol: <Icon name="kopieren" size={16} />,
            onClick: () => void alsVorlage(),
          },
          {
            label: 'Verwalten',
            symbol: <Icon name="zahnrad" size={16} />,
            onClick: () => setFenster('verwalten'),
          },
        ]
      : []),
  ];
  /**
   * **Als Vorlage speichern** (A5): sofort, unter dem Namen der Veranstaltung – ohne eigenes Fenster. Die Rückmeldung steht
   * in der Leiste (Erfolg, auch „ersetzt“); scheitert es (kein Recht, Ablage nicht eingerichtet, zu groß, Netz), steht der
   * Grund unter der Kopfzeile.
   */
  const alsVorlage = async () => {
    if (vorlageLaeuft.current) return;
    vorlageLaeuft.current = true;
    setVorlageFehler(null);
    try {
      const ergebnis = await alsVorlageSpeichern({
        name: daten.name,
        gruppe: daten.team?.name ?? '',
        einstellungen: daten.einstellungen,
        plaetze: {
          // G3: nie die Sperrzahl einer vollen Veranstaltung.
          max: eigeneGrenze(daten.einstellungen, daten.anmeldung.maxPlaetze),
          warteliste: daten.anmeldung.warteliste,
        },
      });
      onGeaendert(
        {
          text:
            ergebnis === 'ersetzt'
              ? `Gespeichert – die Vorlage „${daten.name}“ wurde ersetzt und steht unter „Eure Vorlagen“.`
              : 'Gespeichert – die Vorlage steht jetzt unter „Eure Vorlagen“.',
          rueckgaengig: null,
        },
        false,
      );
    } catch (x) {
      setVorlageFehler(fehlerMeldung(x).text);
    } finally {
      vorlageLaeuft.current = false;
    }
  };
  const schritt = (id: SchrittId) => {
    if (id === 'formular') onReiter('formular');
    else setFenster(id);
  };
  const zurListe = (filter: ListenFilter) => {
    setSprung((x) => ({ filter, n: x.n + 1 }));
    onReiter('anmeldungen');
  };

  return (
    <div className={v.seite}>
      {zurueck}
      <header className={v.kopf}>
        <div>
          <h1>{daten.name}</h1>
          <Etikett ton={entwurf ? 'neutral' : 'gruen'}>
            {entwurf ? 'Entwurf' : 'Freigegeben'}
          </Etikett>
        </div>
        <div className={v.aktionen}>
          <KopfLink
            still
            href={`${ctBasis()}/groups/${id}`}
            label="In ChurchTools"
            symbol={<Icon name="external" size={14} />}
          />
          <MehrMenue optionen={kopfMenue} handy={handy} />
        </div>
      </header>
      {!darf && <RechteHinweis bearbeiten={daten.bearbeiten} />}
      {vorlageFehler && (
        <p className={f.fehler} role="alert">
          {vorlageFehler}
        </p>
      )}
      <VerschobenHinweis
        id={id}
        e={e}
        anmeldungen={entwurf ? 0 : (daten.anmeldungen ?? 0)}
        onRundmail={
          darf
            ? () => {
                setSprung((x) => ({ filter: 'alle', n: x.n + 1, rundmail: true }));
                onReiter('anmeldungen');
              }
            : undefined
        }
      />

      {/* Einstieg (U1, Variante D): vor der Freigabe die Schritte, danach die Kennzahlen. */}
      {entwurf ? (
        bandDa && <SchrittLeiste schritte={schritte} darf={darf} onSchritt={schritt} />
      ) : (
        <Kennzahlen
          einstellungen={e}
          zustand={mitglieder}
          stichtag={stichtagVon(e)}
          maxPlaetze={a.maxPlaetze}
          anmeldeschluss={a.bis}
          heute={heute}
          zeitzone={zeitzone}
          onAnsicht={zurListe}
          onAnmeldung={bearbeiten('anmeldung')}
          anfragen={daten.anfragen}
        />
      )}
      {/* Mit Hinweisen oben, sonst klein unten bei den Anmeldungen (Entwurf a6-5c). */}
      {pruefOben && pruefKarte}

      <ReiterLeiste<Bereich>
        oben
        aktiv={bereich}
        onWechsel={(b) => onReiter(b)}
        reiter={[
          { id: 'vorbereiten', label: 'Vorbereiten', icon: 'cog' },
          { id: 'anmeldungen', label: 'Anmeldungen', icon: 'people' },
        ]}
      />

      {offen === 'vorbereiten' && (
        <Vorbereiten
          id={id}
          name={daten.name}
          e={e}
          a={a}
          zeitzone={zeitzone}
          heute={heute}
          entwurf={entwurf}
          darf={darf}
          gemeinde={gemeinde}
          formularAdresse={formularAdresse}
          zahlarten={zahlarten}
          ablauf={ablauf}
          darfMails={darfMails}
          kalender={kalender}
          fuerWen={daten.fuerWen}
          fuerWenStamm={fuerWenStamm}
          hinweise={
            pruef?.art === 'fertig'
              ? pruef.n.hinweise
              : pruef === null
                ? entwurf
                  ? null
                  : 0
                : null
          }
          stand={daten}
          onOeffnen={setFenster}
          onFormular={() => onReiter('formular')}
          gespeichert={gespeichert}
        />
      )}

      {offen === 'anmeldungen' && (
        <>
          <AnmeldungenReiter
            key={sprung.n}
            startFilter={sprung.filter}
            startRundmail={sprung.rundmail}
            startOffen={sprung.oeffnen}
            id={id}
            veranstaltung={daten.name}
            e={e}
            maxPlaetze={a.maxPlaetze}
            anfragen={daten.anfragen}
            warteliste={a.warteliste}
            anmeldeschluss={a.bis}
            entwurf={entwurf}
            zustand={mitglieder}
            stichtag={stichtagVon(e)}
            heute={heute}
            darf={darf}
            bearbeiten={daten.bearbeiten}
            darfEinladen={daten.einladen}
            zahlarten={zahlartenHier}
            gemeinde={gemeinde}
            onNeuLaden={neuLaden}
            // Alles neu laden, nicht nur die Mitglieder: Das erste „bezahlt“ legt bei älteren Veranstaltungen das Feld
            // „Zahlart“ an – ohne seine Nummer aus den Einstellungen fehlte die Zahlart in der Anzeige (echter Test 19.10.2026).
            // „Rückgängig“ steht im Fenster, nicht in der Leiste unten (Alwin, 19.10.2026).
            onGespeichert={laden}
            mitBestaetigung={mitBestaetigung}
          />
          {!pruefOben && pruefKarte}
        </>
      )}

      {fenster === 'termin' && (
        <TerminFenster
          id={id}
          name={daten.name}
          termin={e.termin}
          zeitzone={zeitzone}
          formularAdresse={formularAdresse}
          onClose={() => setFenster(null)}
          onGespeichert={gespeichert('Termin gespeichert.')}
        />
      )}
      {fenster === 'anmeldung' && (
        <AnmeldungFenster
          id={id}
          anmeldung={a}
          plaetze={e.plaetze}
          begrenzung={e.begrenzung ?? null}
          wer={e.wer}
          kontakt={e.kontakt}
          zeitzone={zeitzone}
          loeschDatum={ablauf !== null && ablauf !== 'fehler' ? ablauf.loeschDatum : null}
          bezahlung={b}
          onClose={() => setFenster(null)}
          onGespeichert={gespeichert('Anmeldung gespeichert.')}
        />
      )}
      {fenster === 'fuerwen' && typeof fuerWenStamm === 'object' && (
        <FuerWenFenster
          id={id}
          wahl={daten.fuerWen}
          stamm={fuerWenStamm}
          onClose={() => setFenster(null)}
          onGespeichert={gespeichert('„Für wen?“ gespeichert.')}
        />
      )}
      {fenster === 'bezahlung' && (
        <BezahlungFenster
          id={id}
          bezahlung={b}
          kostet={kostet}
          schluss={schlussTag(a.bis, zeitzone)}
          zahlarten={zahlarten}
          onClose={() => setFenster(null)}
          onGespeichert={gespeichert('Bezahlung gespeichert.')}
        />
      )}
      {fenster !== null && typeof fenster === 'object' && (
        <PreisFensterZeigen
          key={JSON.stringify(fenster.preis)}
          id={id}
          fenster={fenster.preis}
          preis={e.preis}
          geburtsdatum={geburt}
          anmeldungen={daten.anmeldungen}
          onClose={() => setFenster(null)}
          onGespeichert={gespeichert('Preise gespeichert.')}
          onWechsel={(w) => setFenster({ preis: w })}
        />
      )}
      {fenster === 'verwalten' && (
        <VerwaltenFenster
          id={id}
          name={daten.name}
          statusId={daten.statusId}
          team={daten.team}
          teams={teams}
          admin={daten.admin}
          anmeldungen={daten.anmeldungen}
          // A9-4: Im Entwurf liest die Seite die Abläufe nicht – dort zählt das Datum aus den Einstellungen.
          loeschDatum={
            entwurf
              ? loeschDatum(e)
              : ablauf !== null && ablauf !== 'fehler'
                ? ablauf.loeschDatum
                : undefined
          }
          heute={heute}
          onClose={() => setFenster(null)}
          onGeaendert={(aenderung, weg) => {
            setFenster(null);
            onGeaendert(aenderung, weg);
            if (!weg) laden();
          }}
        />
      )}
      {fenster === 'loeschfrist' && (
        <LoeschfristFenster
          id={id}
          e={e}
          // Ins Datum schreibt nur, wer auch abgleichen darf – sonst nur die Frist (A9-3a). Im Entwurf liest die Seite die
          // Abläufe nicht; dort richtet erst das Freigeben sie ein.
          ablauf={daten.darf && ablauf !== null && ablauf !== 'fehler' ? ablauf : null}
          anzahl={daten.anmeldungen}
          heute={heute}
          onClose={() => setFenster(null)}
          onGespeichert={(geloescht) => {
            if (!geloescht) return gespeichert('Löschfrist gespeichert.')();
            // Gelöschte Anmeldungen bringt kein „Rückgängig“ zurück.
            setFenster(null);
            onGeaendert(
              {
                text: 'Löschfrist gespeichert – die Anmeldungen sind entfernt.',
                rueckgaengig: null,
              },
              false,
            );
            laden();
          }}
        />
      )}
      {fenster === 'einrichten' && (
        <EinrichtenFenster
          id={id}
          name={daten.name}
          onClose={() => setFenster(null)}
          // Kein „Rückgängig“ – zurück ginge nur, indem die Routinen wieder gelöscht würden.
          onEingerichtet={(text) => {
            setFenster(null);
            onGeaendert({ text, rueckgaengig: null }, false);
            laden();
          }}
        />
      )}
      {fenster === 'mails' && ablauf !== null && ablauf !== 'fehler' && (
        <MailsFenster
          id={id}
          veranstaltung={daten.name}
          e={e}
          stand={ablauf}
          heute={heute}
          onClose={() => setFenster(null)}
          // Kein „Rückgängig“ über die Einstellungen – der Text steht in den Routinen, nicht in den Einstellungen.
          onGespeichert={(text) => {
            setFenster(null);
            onGeaendert({ text, rueckgaengig: null }, false);
            laden();
          }}
        />
      )}
      {fenster === 'freigeben' && (
        <FreigebenFenster
          id={id}
          formularAdresse={formularAdresse}
          ohneWarteplatz={!!e.begrenzung}
          hinweis={
            <p className={f.hinweis}>
              Danach können sich Gäste anmelden – sobald der Anmeldezeitraum begonnen hat
              {a.ab ? ` (${anmeldeBeginnText(a.ab, zeitzone)})` : ''}.
              {!t && ' Es ist noch kein Termin gewählt.'}
              {!a.ab &&
                ' Es ist noch kein Anmeldebeginn gesetzt – ohne ihn nimmt ChurchTools nichts an.'}
              {kostet && !b.iban && ' Es gibt Preise, aber noch keine Bankverbindung.'}
            </p>
          }
          onClose={() => setFenster(null)}
          onFreigegeben={(text) => gespeichert(text)()}
        />
      )}
    </div>
  );
}
