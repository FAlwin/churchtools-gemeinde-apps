import { useEffect, lazy, Suspense, useState, useSyncExternalStore, type ReactNode } from 'react';
import type { SiteConfig } from '@shared/types/index';
import type { Theme, ThemePref } from '../types/index';
import { SeitenGeruest } from '../components/SeitenGeruest';
import { Segment } from '@ui/bedienung/Segment';
import { EinstellungsListe } from '@ui/bedienung/EinstellungsListe';
import { KlickZeile } from '@ui/bedienung/KlickZeile';
import { HANDY_BREITE, useMedienAbfrage } from '@ui/bedienung/useMedienAbfrage';
import { Icon } from '@ui/icons/icons';
import { SupportBox } from '../components/SupportBox';
import { SchalterZeile } from '../components/SchalterZeile';
import { BlattEinstellung } from '../components/BlattWahl';
import { InstallierenHinweis } from '../components/InstallierenHinweis';
import { VerwaltungZeilen } from '../components/VerwaltungZeilen';
import { VerwaltungFenster } from '../components/VerwaltungFenster';
import { VersionsFuss } from '../components/VersionsFuss';
import { EinstellungsGruppe } from '../components/EinstellungsGruppe';
import { UpdateSuche } from '../components/UpdateSuche';
import { useBlatt } from '../hooks/useBlatt';
import { scrolleZumAnfang } from '../hooks/useZumAnfang';
import type { EinstellungenSeite } from '../hooks/useEinstellungenSeite';
import {
  BEREICHE,
  ORT_GERAET,
  ORT_KONTO,
  bereichStaende,
  sichtbareBereiche,
  type EinstellungenBereich,
} from '../utils/einstellungenBereiche';
import { useEinrichtung } from '../hooks/useEinrichtung';
import { useVerwaltung } from '../hooks/useVerwaltung';
import { useSharing } from '../hooks/useSharing';
import { isOfflineAutoEnabled, setOfflineAutoEnabled } from '../services/offlineAuto';
import {
  doppeltippAbonnieren,
  getDoppeltippSchliesst,
  getLiedansicht,
  getLiveMitschalten,
  setLiveMitschalten,
  getAblaufImLiedblatt,
  setAblaufImLiedblatt,
  setDoppeltippSchliesst,
  setLiedansicht,
  setTeilFuerTeil,
  type Liedansicht,
} from '../utils/devicePrefs';
import { useTeilFuerTeil, WEITERSCHALTEN_OPTIONS } from '../hooks/useTeilFuerTeil';
import { Etikett } from '@ui/bedienung/Etikett';
import { liedStart, setLiedStart, type LiedStart } from '../utils/standardAnsicht';
import {
  ABLAUF_ANZEIGEN,
  ABLAUF_SCHRIFTEN,
  setAblaufVorgabe,
  setAblaufSchrift,
  setEigeneImBlatt,
} from '../utils/eigenerAblauf';
import { useAblaufSchrift } from '../hooks/useAblaufSchrift';
import { useEigeneImBlatt, useEigenerAblauf } from '../hooks/useEigenerAblauf';
import styles from './Settings.module.scss';
import { funktionen } from '../services/funktionen';
import { ServerVarianteHinweis } from '../components/ServerVarianteHinweis';

/** Erst beim Öffnen geladen: Die meisten brauchen sie nie, auf dem eigenen Server gibt es sie nicht. */
const Einrichtung = lazy(() => import('../components/einrichtung/Einrichtung'));

interface SettingsProps {
  site: SiteConfig;
  /**
   * Sind die Einstellungen wirklich vom Server geladen – nicht nur die Vorgaben, mit denen die Abfrage
   * startet (13.10.2026)? Erst dann erscheint die Verwaltung: Ihre Fenster übernehmen beim Öffnen die
   * aktuellen Werte als Entwurf. Aus den Vorgaben übernommen, stand dort „nichts gewählt", und ein
   * Speichern hätte die echte Einstellung überschrieben (im Browser-Test aufgefallen). Dieselbe Lehre
   * steht in `useSiteConfig` für die Standard-Ansicht (`dataUpdatedAt > 0`).
   */
  siteGeladen: boolean;
  theme: Theme;
  themePref: ThemePref;
  setThemePref: (t: ThemePref) => void;
  wakePref: boolean;
  onToggleWake: () => void;
  isAdmin: boolean;
  /** Darf Team-Notizen nutzen (teilen + ansehen)? Blendet den Teilen-Schalter ein. */
  canUseGlobalNotes?: boolean;
  /** Name des angemeldeten ChurchTools-Kontos (für die Profilkarte). */
  userName?: string;
  onLogout: () => void;
  /** Startet die geführte Einführung erneut. */
  onReplayIntro: () => void;
  /** Welcher Bereich offen ist – in `App` gehalten, damit der Reiter ihn schließen kann. */
  seite: EinstellungenSeite;
}

const LIEDANSICHT_OPTIONS: { value: Liedansicht; label: string }[] = [
  { value: 'blaettern', label: 'Blättern' },
  { value: 'scrollen', label: 'Scrollen' },
];

const LIEDSTART_OPTIONS: { value: LiedStart; label: string }[] = [
  { value: 'akkorde', label: 'Akkorde & Text' },
  { value: 'text', label: 'Nur Text' },
];

const THEME_OPTIONS: { value: ThemePref; label: string }[] = [
  { value: 'light', label: 'Hell' },
  { value: 'dark', label: 'Dunkel' },
  { value: 'system', label: 'Auto' },
];

/**
 * Reiter „Einstellungen“ (früher „Mehr“, R13): **Übersicht mit Unterseiten** (28.12.2026). Am Handy öffnet jede Zeile
 * eine Unterseite mit „‹ Einstellungen“, am iPad/Rechner steht die Übersicht links und der Bereich rechts. Welche
 * Bereiche es gibt und was ihre Zeile sagt: `utils/einstellungenBereiche.ts`.
 *
 * Der Zustand der Schalter bleibt hier (nicht in den Bereichen), sonst zeigte die Liste am iPad veraltete Stände. Die
 * Verwaltung tragen `useVerwaltung`, `VerwaltungZeilen` (im Inhalt) und `VerwaltungFenster` (in der Überlagerung).
 */
export function Settings({
  site,
  siteGeladen,
  theme,
  themePref,
  setThemePref,
  wakePref,
  onToggleWake,
  isAdmin,
  canUseGlobalNotes = false,
  userName,
  onLogout,
  onReplayIntro,
  seite,
}: SettingsProps) {
  const handy = useMedienAbfrage(HANDY_BREITE);
  const { blatt } = useBlatt();
  const verwaltung = useVerwaltung(site, isAdmin);
  const einrichtung = useEinrichtung(isAdmin);
  const [autoOffline, setAutoOffline] = useState(isOfflineAutoEnabled());
  const [liedansicht, setLiedansichtState] = useState(getLiedansicht);
  const [liveMitschalten, setLiveMitschaltenState] = useState(getLiveMitschalten);
  const [ablaufImBlatt, setAblaufImBlattState] = useState(getAblaufImLiedblatt);
  // Abonniert: Der Vorschlag „Schneller zurück“ kann ihn einschalten, während die Einstellungen offen sind.
  const doppeltipp = useSyncExternalStore(
    doppeltippAbonnieren,
    getDoppeltippSchliesst,
    getDoppeltippSchliesst,
  );
  const teilFuerTeil = useTeilFuerTeil();
  const [start, setStartState] = useState(liedStart);
  const eigenerAblauf = useEigenerAblauf();
  const schrift = useAblaufSchrift();
  const eigene = useEigeneImBlatt();
  function waehleStart(s: LiedStart) {
    setStartState(s);
    setLiedStart(s);
  }
  function waehleLiedansicht(a: Liedansicht) {
    setLiedansichtState(a);
    setLiedansicht(a);
  }
  function toggleAutoOffline() {
    const v = !autoOffline;
    setAutoOffline(v);
    setOfflineAutoEnabled(v);
  }
  // Eigenes Teilen der Anmerkungen: Zustandsmaschine im Hook (#276) – ein vorübergehender Fehler
  // darf hier nicht als „teilt nicht" erscheinen, siehe `useSharing`.
  const {
    enabled: sharing,
    error: sharingError,
    toggle: toggleSharing,
  } = useSharing(canUseGlobalNotes);
  // An der Bau-Adresse statt an der Wurzel: In der Extension liegt die App unter /ccm/<Kürzel>/ (#335).
  const logo = `${import.meta.env.BASE_URL}${theme === 'dark' ? 'logo-rund-dunkel.png' : 'logo-rund-hell.png'}`;

  const sichtbar = sichtbareBereiche({
    teamNotizen: canUseGlobalNotes,
    mitLinks: site.links.length > 0,
    verwaltung: isAdmin && siteGeladen,
  });
  const gewaehlt = seite.bereich && sichtbar.includes(seite.bereich) ? seite.bereich : null;
  // Am iPad/Rechner ist immer ein Bereich offen, am Handy sonst die Übersicht.
  const offen: EinstellungenBereich | null = handy ? gewaehlt : (gewaehlt ?? 'aussehen');

  // Breit geöffnet, dann schmal gedreht: den Verlaufseintrag nachholen, damit „Zurück“ zur Übersicht führt. Gibt es
  // ihn schon, ersetzt `oeffnen` ihn nur – doppelte Aufrufe schaden also nicht.
  const oeffnen = seite.oeffnen;
  useEffect(() => {
    if (handy && gewaehlt) oeffnen(gewaehlt, true);
  }, [handy, gewaehlt, oeffnen]);

  const staende = bereichStaende({
    themePref,
    blatt,
    start,
    ablauf: eigenerAblauf,
    liedansicht,
    doppeltipp,
    display: wakePref,
    ablaufImBlatt,
    live: liveMitschalten,
    offline: funktionen.offline ? autoOffline : undefined,
    teilen: sharing,
    links: site.links,
  });

  // In der Übersicht nur, wenn etwas zu tun ist.
  const einrichtungOffen =
    einrichtung.zeile?.etikett?.ton === 'rot' ? einrichtung.zeile.etikett : undefined;

  const inhalt: Record<EinstellungenBereich, () => ReactNode> = {
    aussehen: () => (
      <EinstellungsGruppe ort={ORT_GERAET}>
        <div className={`${styles.setRow} ${styles.setRowUmbruch}`}>
          <span className={styles.setLabel}>Erscheinungsbild</span>
          <Segment
            className={styles.themeSeg}
            value={themePref}
            ariaLabel="Erscheinungsbild"
            options={THEME_OPTIONS}
            onChange={setThemePref}
          />
        </div>
        {/* OS3: dunkles Liedblatt – je Gerät, auch im Liedblatt unter „Aussehen“. */}
        <BlattEinstellung />
      </EinstellungsGruppe>
    ),

    liedblatt: () => (
      <>
        <EinstellungsGruppe titel="Inhalt" ort={ORT_KONTO}>
          {/* 30.10.2026: für Sängerinnen und Sänger – persönlich (Konto-Einstellung). */}
          <div className={`${styles.setRow} ${styles.setRowUmbruch}`}>
            <span className={styles.setLabel}>Lieder öffnen mit</span>
            <Segment
              className={styles.themeSeg}
              value={start}
              ariaLabel="Lieder öffnen mit"
              options={LIEDSTART_OPTIONS}
              onChange={waehleStart}
            />
          </div>
          <p className={styles.installHint}>Eine eigene Wahl am Lied hat Vorrang.</p>
        </EinstellungsGruppe>

        {/* „Ablauf darstellen“ und „Eigene Einträge“ bleiben auch bei „Wie im Text“ sichtbar: Ein einzelnes Lied kann
            im Lied-Menü „Wie gesungen“ gewählt haben, dann wirken beide (`pdfOptionsForSong`). */}
        <EinstellungsGruppe titel="Eigener Ablauf eines Lieds" ort={ORT_KONTO}>
          {/* #1216: drei Stufen, Vorgabe „Wie im Text“. Gilt für jedes Lied ohne eigene Wahl im Lied-Menü. */}
          <div className={`${styles.setRow} ${styles.setRowUmbruch}`}>
            <span className={styles.setLabel}>Eigener Ablauf</span>
            <Segment
              className={styles.themeSeg}
              value={eigenerAblauf}
              ariaLabel="Eigener Ablauf"
              options={ABLAUF_ANZEIGEN}
              onChange={setAblaufVorgabe}
            />
          </div>
          <p className={styles.installHint}>
            Für Lieder, in denen eine eigene Reihenfolge steht. „Mit Ablaufhinweis“ zeigt oben die
            Ablaufzeile, die Teile bleiben wie im Text. „Wie gesungen“ stellt die Teile in diese
            Reihenfolge, Wiederholungen ausgeschrieben. Im Lied-Menü unter „Ablauf“ kannst du für
            einzelne Lieder etwas anderes wählen.
          </p>
          {/* #1221: Darstellung des Ablaufs im Kopf (Dezent / Kürzel / Groß). */}
          <div className={`${styles.setRow} ${styles.setRowUmbruch}`}>
            <span className={styles.setLabel}>Ablauf darstellen</span>
            <Segment
              className={styles.themeSeg}
              value={schrift}
              ariaLabel="Ablauf darstellen"
              options={ABLAUF_SCHRIFTEN}
              onChange={setAblaufSchrift}
            />
          </div>
          <p className={styles.installHint}>
            „Dezent“ schreibt den Ablauf aus, „Kürzel“ kurz als V · C · V · C² (C² = zweimal
            Chorus), „Groß“ dieselben Kürzel größer.
          </p>
          <SchalterZeile
            label="Eigene Einträge auch im Blatt"
            hinweis="Zum Beispiel „Zwischenspiel“ als schmale Zeile: steht im Ablauf, aber nicht im Text. Wirkt nur bei „Wie gesungen“."
            an={eigene}
            onUmschalten={() => setEigeneImBlatt(!eigene)}
          />
        </EinstellungsGruppe>
      </>
    ),

    blaettern: () => (
      <>
        <EinstellungsGruppe ort={ORT_GERAET}>
          {/* #551: Seiten untereinander statt blättern (am Handy vielleicht anders als am iPad). */}
          <div className={`${styles.setRow} ${styles.setRowUmbruch}`}>
            <span className={styles.setLabel}>Liedansicht</span>
            <Segment
              className={styles.themeSeg}
              value={liedansicht}
              ariaLabel="Liedansicht"
              options={LIEDANSICHT_OPTIONS}
              onChange={waehleLiedansicht}
            />
          </div>
          <p className={styles.installHint}>
            „Scrollen“ geht Teil für Teil: Jeder Klick oder Tritt bringt den nächsten Teil nach
            oben.
          </p>
          {/* OS2 „Teil für Teil“: diese drei wirken nur beim Scrollen – beim Blättern gibt es sie nicht. */}
          {liedansicht === 'scrollen' && (
            <div className={styles.unter}>
              <SchalterZeile
                label="Nach dem Sprung aufleuchten"
                neu
                an={teilFuerTeil.aufleuchten}
                onUmschalten={() => setTeilFuerTeil({ aufleuchten: !teilFuerTeil.aufleuchten })}
              />
              <SchalterZeile
                label="Sprungleiste am Rand"
                neu
                an={teilFuerTeil.sprungleiste}
                onUmschalten={() => setTeilFuerTeil({ sprungleiste: !teilFuerTeil.sprungleiste })}
              />
              <div className={`${styles.setRow} ${styles.setRowUmbruch}`}>
                <span className={styles.setLabel}>
                  Weiterschalten <Etikett ton="blau">neu</Etikett>
                </span>
                <Segment
                  className={styles.themeSeg}
                  value={teilFuerTeil.weiterschalten}
                  ariaLabel="Weiterschalten"
                  options={WEITERSCHALTEN_OPTIONS}
                  onChange={(w) => setTeilFuerTeil({ weiterschalten: w })}
                />
              </div>
              <p className={styles.installHint}>
                „Sofort“ wirkt über Apple TV oft ruhiger. Du findest diese drei auch im Liedblatt
                unter „Aussehen“.
              </p>
            </div>
          )}
        </EinstellungsGruppe>

        <EinstellungsGruppe ort={ORT_GERAET}>
          {/* 21.12.2026: Doppeltipp in die Mitte schließt das Liedblatt – Vorgabe aus. */}
          <SchalterZeile
            label="Doppeltipp schließt das Lied"
            neu
            hinweis="Zweimal schnell in die Mitte tippen führt zurück zum Ablauf oder zur Liederliste. Ein einfacher Tipp blendet die Leisten dann einen Moment später aus und ein."
            an={doppeltipp}
            onUmschalten={() => setDoppeltippSchliesst(!doppeltipp)}
          />
        </EinstellungsGruppe>
      </>
    ),

    gottesdienst: () => (
      <>
        <EinstellungsGruppe ort={ORT_GERAET}>
          <SchalterZeile label="Display aktiv halten" an={wakePref} onUmschalten={onToggleWake} />
          {funktionen.offline && (
            <SchalterZeile
              label="Kommende Gottesdienste offline halten"
              an={autoOffline}
              onUmschalten={toggleAutoOffline}
            />
          )}
        </EinstellungsGruppe>
        <EinstellungsGruppe titel="Ablauf und Live" ort={ORT_GERAET}>
          <SchalterZeile
            label="Ablauf im Liedblatt"
            neu
            hinweis="Zeigt den Ablauf beim Spielen: am Handy unten zum Durchwischen, am iPad über „Ablauf“ oben links. Ein Tipp auf ein Lied öffnet es."
            an={ablaufImBlatt}
            onUmschalten={() => {
              setAblaufImBlattState(!ablaufImBlatt);
              setAblaufImLiedblatt(!ablaufImBlatt);
            }}
          />
          {/* LK2: erst damit gibt es am Blatt den Knopf „Live“ – und nur für alle, die Live steuern dürfen. */}
          <SchalterZeile
            label="Live mitschalten"
            neu
            hinweis="Zeigt am Liedblatt den Knopf „Live“. Ist er an, geht die Live-Ansicht von ChurchTools beim Weiterblättern mit. Du siehst ihn nur, wenn du sie bei diesem Termin steuern darfst."
            an={liveMitschalten}
            onUmschalten={() => {
              setLiveMitschaltenState(!liveMitschalten);
              setLiveMitschalten(!liveMitschalten);
            }}
          />
        </EinstellungsGruppe>
      </>
    ),

    notizen: () => (
      <EinstellungsGruppe ort={ORT_KONTO}>
        <SchalterZeile
          label="Meine Anmerkungen teilen"
          an={Boolean(sharing)}
          onUmschalten={toggleSharing}
        />
        {sharingError && <p className={styles.sharingError}>{sharingError}</p>}
        <p className={styles.installHint}>
          Berechtigte Teammitglieder können deine Anmerkungen dann im Lied unter „Notizen von …“
          (der Pfeil neben „Anmerken“) ansehen und übernehmen.
        </p>
      </EinstellungsGruppe>
    ),

    angebote: () => (
      <EinstellungsGruppe>
        {site.links.map((link) => (
          <a
            key={link.id}
            className={`${styles.setRow} ${styles.tappable} ${styles.linkRow}`}
            href={link.url}
            target="_blank"
            rel="noopener noreferrer"
          >
            <span className={styles.setLabel}>{link.label}</span>
            <Icon name="external" size={18} className={styles.extIcon} />
          </a>
        ))}
      </EinstellungsGruppe>
    ),

    verwaltung: () => <VerwaltungZeilen site={site} v={verwaltung} einrichtung={einrichtung} />,
  };

  const profil = (
    <div className={styles.profileCard}>
      <img className={styles.profileLogo} src={logo} alt="" />
      <div>
        <div className={styles.profileName}>{site.orgName}</div>
        {userName && <div className={styles.profileSub}>Angemeldet als {userName}</div>}
      </div>
    </div>
  );

  const liste = (
    <div className={styles.liste}>
      <EinstellungsListe
        strich={1.75}
        eintraege={sichtbar.map((b) => ({
          id: b,
          ...BEREICHE[b],
          stand: staende[b],
          ...(b === 'verwaltung' && einrichtungOffen && { etikett: einrichtungOffen }),
        }))}
        aktiv={handy ? undefined : (offen ?? undefined)}
        onOeffnen={(b) => {
          seite.oeffnen(b, handy);
          scrolleZumAnfang();
        }}
      />
    </div>
  );

  // Was nicht zu einem Bereich gehört: steht auf der ersten Seite (am iPad/Rechner links unter der Liste).
  const einzeln = (
    <>
      {isAdmin && !siteGeladen && (
        <p className={styles.installHint}>
          Die Verwaltung erscheint, sobald die Einstellungen geladen sind.
        </p>
      )}
      <EinstellungsGruppe>
        <KlickZeile className={styles.setRow} onClick={onReplayIntro}>
          <span className={styles.setLabel}>Einführung ansehen</span>
        </KlickZeile>
        {funktionen.updateSuche && <UpdateSuche />}
      </EinstellungsGruppe>

      {/* In der ChurchTools-Erweiterung meldet man sich in ChurchTools ab (#336). */}
      {funktionen.abmelden && (
        <EinstellungsGruppe>
          <button className={`${styles.setRow} ${styles.tappable}`} onClick={onLogout}>
            <span className={`${styles.setLabel} ${styles.danger}`}>Abmelden</span>
            <Icon name="logout" size={18} className={styles.dangerIcon} />
          </button>
        </EinstellungsGruppe>
      )}

      {funktionen.hinweisAufServerVariante && <ServerVarianteHinweis />}

      {/* Freiwillige Unterstützung – dezent, ganz unten */}
      <SupportBox />

      <VersionsFuss />
    </>
  );

  const fenster = (
    <>
      <VerwaltungFenster site={site} isAdmin={isAdmin} v={verwaltung} />
      {einrichtung.offen && (
        <Suspense fallback={null}>
          <Einrichtung
            onSchliessen={einrichtung.schliessen}
            onGeaendert={einrichtung.neuLaden}
            onGeprueft={einrichtung.setGeprueft}
          />
        </Suspense>
      )}
    </>
  );

  if (handy && offen) {
    return (
      <SeitenGeruest
        key={offen}
        titel={BEREICHE[offen].titel}
        zurueck={seite.zurueck}
        zurueckLabel="Einstellungen"
        ueberlagerung={fenster}
      >
        {inhalt[offen]()}
        <div className={styles.abstandUnten} />
      </SeitenGeruest>
    );
  }

  if (handy) {
    return (
      <SeitenGeruest
        key="uebersicht"
        titel="Einstellungen"
        // Die Gemeinde-Karte steht an der Stelle der Überschrift – „Einstellungen“ sagt schon der Reiter (28.10.2026, R13).
        stattTitel={profil}
        ueberlagerung={fenster}
      >
        {liste}
        {funktionen.installieren && <InstallierenHinweis />}
        {einzeln}
      </SeitenGeruest>
    );
  }

  return (
    <SeitenGeruest titel="Einstellungen" stattTitel={<></>} ueberlagerung={fenster}>
      <div className={styles.zwei}>
        <div className={styles.links}>
          {profil}
          {liste}
          {funktionen.installieren && <InstallierenHinweis />}
          {einzeln}
        </div>
        {offen && (
          <section aria-labelledby="einstellungen-bereich">
            <h2 id="einstellungen-bereich" className={styles.bereichTitel}>
              {BEREICHE[offen].titel}
            </h2>
            {inhalt[offen]()}
            <div className={styles.abstandUnten} />
          </section>
        )}
      </div>
    </SeitenGeruest>
  );
}
