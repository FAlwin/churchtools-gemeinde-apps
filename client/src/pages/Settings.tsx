import { useState, useSyncExternalStore } from 'react';
import type { SiteConfig } from '@shared/types/index';
import type { Theme, ThemePref } from '../types/index';
import { SeitenGeruest } from '../components/SeitenGeruest';
import { Segment } from '@ui/bedienung/Segment';
import { Icon } from '@ui/icons/icons';
import { SupportBox } from '../components/SupportBox';
import { SchalterZeile } from '../components/SchalterZeile';
import { BlattEinstellung } from '../components/BlattWahl';
import { InstallierenHinweis } from '../components/InstallierenHinweis';
import { VerwaltungZeilen } from '../components/VerwaltungZeilen';
import { VerwaltungFenster } from '../components/VerwaltungFenster';
import { VersionsFuss } from '../components/VersionsFuss';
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
}

const LIEDANSICHT_OPTIONS: { value: Liedansicht; label: string }[] = [
  { value: 'blaettern', label: 'Blättern' },
  { value: 'scrollen', label: 'Scrollen' },
];

const LIEDSTART_OPTIONS: { value: LiedStart; label: string }[] = [
  { value: 'akkorde', label: 'Akkorde & Text' },
  { value: 'text', label: 'Nur Text' },
];

const THEME_OPTIONS: { value: ThemePref; label: string; icon: 'sun' | 'moon' | 'cog' }[] = [
  { value: 'light', label: 'Hell', icon: 'sun' },
  { value: 'dark', label: 'Dunkel', icon: 'moon' },
  { value: 'system', label: 'Auto', icon: 'cog' },
];

/**
 * Reiter „Einstellungen“ (früher „Mehr“, R13): Profil, Installieren, Darstellung, Display-Sperre, Offline, Links, Team-Notizen,
 * Verwaltung (Admin), Hilfe, Abmelden.
 *
 * **Nur noch Zusammensetzung** (#407, 23.09.2026). Bis dahin stand alles in dieser einen Datei (623
 * Zeilen, zwölf Zustände, sechs Fenster). Jetzt tragen die Bausteine ihren Zustand selbst:
 * `InstallierenHinweis`, `VersionsFuss`, und die Verwaltung über `useVerwaltung` mit
 * `VerwaltungZeilen` (im Inhalt) und `VerwaltungFenster` (in der Überlagerung). Was die Seite tut,
 * halten die Tests in `Settings.test.tsx` fest – geschrieben und grün VOR dem Aufteilen.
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
}: SettingsProps) {
  const verwaltung = useVerwaltung(site, isAdmin);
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

  return (
    <SeitenGeruest
      titel="Einstellungen"
      // Die Gemeinde-Karte steht an der Stelle der Überschrift – „Einstellungen“ sagt schon der Reiter (28.10.2026, Name seit R13).
      // Die Ablaufvorlagen sind nicht mehr hier, sondern im „⋯“ der Termine: Arbeitsseiten gehören in ihren Reiter (R13).
      stattTitel={
        <div className={styles.profileCard}>
          <img className={styles.profileLogo} src={logo} alt="" />
          <div>
            <div className={styles.profileName}>{site.orgName}</div>
            {userName && <div className={styles.profileSub}>Angemeldet als {userName}</div>}
          </div>
        </div>
      }
      ueberlagerung={<VerwaltungFenster site={site} isAdmin={isAdmin} v={verwaltung} />}
    >
      {funktionen.installieren && <InstallierenHinweis />}

      {/* Darstellung */}
      <div className={styles.group}>
        <div className={styles.groupHdr}>Darstellung</div>
        <div className={styles.cardList}>
          <div className={styles.setRow}>
            <span className={styles.setLabel}>Erscheinungsbild</span>
            <Segment
              className={styles.themeSeg}
              value={themePref}
              options={THEME_OPTIONS.map((o) => ({ value: o.value, label: o.label }))}
              onChange={setThemePref}
            />
          </div>
          {/* OS3: dunkles Liedblatt – je Gerät, auch im Liedblatt unter „Aussehen“. */}
          <BlattEinstellung />
        </div>
      </div>

      {/* Während des Spielens */}
      <div className={styles.group}>
        <div className={styles.groupHdr}>Während des Spielens</div>
        <div className={styles.cardList}>
          <SchalterZeile label="Display aktiv halten" an={wakePref} onUmschalten={onToggleWake} />
          {/* #551: Seiten untereinander statt blättern – je Gerät (am Handy vielleicht anders als am iPad). */}
          <div className={styles.setRow}>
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
            oben. Gilt nur für dieses Gerät.
          </p>
          <SchalterZeile
            label="Ablauf im Liedblatt"
            neu
            hinweis="Zeigt den Ablauf beim Spielen: am Handy unten zum Durchwischen, am iPad über „Ablauf“ oben links. Ein Tipp auf ein Lied öffnet es. Gilt nur für dieses Gerät."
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
            hinweis="Zeigt am Liedblatt den Knopf „Live“. Ist er an, geht die Live-Ansicht von ChurchTools beim Weiterblättern mit. Du siehst ihn nur, wenn du sie bei diesem Termin steuern darfst. Gilt nur für dieses Gerät."
            an={liveMitschalten}
            onUmschalten={() => {
              setLiveMitschaltenState(!liveMitschalten);
              setLiveMitschalten(!liveMitschalten);
            }}
          />
          {/* OS2 „Teil für Teil“: drei Einstellungen fürs Scrollen, je Gerät – auch im Liedblatt unter „Aussehen“. */}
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
          <div className={styles.setRow}>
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
            Diese drei gelten bei „Scrollen“ und nur für dieses Gerät. „Sofort“ wirkt über Apple TV
            oft ruhiger. Du findest sie auch im Liedblatt unter „Aussehen“.
          </p>
          {/* 21.12.2026: Doppeltipp in die Mitte schließt das Liedblatt – je Gerät, Vorgabe aus. */}
          <SchalterZeile
            label="Doppeltipp schließt das Lied"
            neu
            an={doppeltipp}
            onUmschalten={() => setDoppeltippSchliesst(!doppeltipp)}
          />
          <p className={styles.installHint}>
            Zweimal schnell in die Mitte des Liedblatts tippen führt zurück zum Ablauf bzw. zur
            Liederliste. Ein einfacher Tipp blendet die Leisten dann einen Moment später aus und
            ein. Gilt nur für dieses Gerät.
          </p>
          {/* 30.10.2026: für Sängerinnen und Sänger – persönlich, auf allen Geräten (Konto-Einstellung). */}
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
          <p className={styles.installHint}>
            Gilt auf allen deinen Geräten. Was du an einem Lied selbst wählst, bleibt für dieses
            Lied.
          </p>
          {/* #1216: drei Stufen, Vorgabe „Wie im Text“; persönlich, auf allen Geräten (Konto-Einstellung). Gilt für jedes
              Lied ohne eigene Wahl im Lied-Menü (18.12.2026). */}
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
            Für Lieder mit eigenem Ablauf: „Mit Ablaufhinweis“ zeigt oben die Ablaufzeile, die Teile
            bleiben wie im Text. „Wie gesungen“ stellt die Teile in diese Reihenfolge,
            Wiederholungen ausgeschrieben. Das ist die Vorgabe – im Lied-Menü unter „Ablauf“ kannst
            du für einzelne Lieder etwas anderes wählen. Gilt auf allen deinen Geräten.
          </p>
          {/* #1221: Darstellung des Ablaufs im Kopf (Dezent / Kürzel / Groß) – persönlich, auf allen Geräten. */}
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
            hinweis="Zum Beispiel „Zwischenspiel“: Steht im Ablauf, aber nicht im Text. An: eine schmale Zeile an dieser Stelle. Wirkt nur bei „Wie gesungen“. Gilt auf allen deinen Geräten."
            an={eigene}
            onUmschalten={() => setEigeneImBlatt(!eigene)}
          />
        </div>
      </div>

      {/* Offline-Reserve */}
      {funktionen.offline && (
        <div className={styles.group}>
          <div className={styles.groupHdr}>Offline</div>
          <div className={styles.cardList}>
            <SchalterZeile
              label="Kommende Gottesdienste offline halten"
              an={autoOffline}
              onUmschalten={toggleAutoOffline}
            />
          </div>
        </div>
      )}

      {/* Weitere Angebote: frei konfigurierbare externe Links (für alle sichtbar) */}
      {site.links.length > 0 && (
        <div className={styles.group}>
          <div className={styles.groupHdr}>Weitere Angebote</div>
          <div className={styles.cardList}>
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
          </div>
        </div>
      )}

      {/* Team-Notizen: eigenes Teilen (nur für berechtigte Teammitglieder sichtbar) */}
      {canUseGlobalNotes && (
        <div className={styles.group}>
          <div className={styles.groupHdr}>Team-Notizen</div>
          <div className={styles.cardList}>
            <SchalterZeile
              label="Meine Anmerkungen teilen"
              an={Boolean(sharing)}
              onUmschalten={toggleSharing}
            />
            {sharingError && <p className={styles.sharingError}>{sharingError}</p>}
            <p className={styles.installHint}>
              Berechtigte Teammitglieder können deine Anmerkungen dann im Lied unter „Notizen von …"
              ansehen und übernehmen.
            </p>
          </div>
        </div>
      )}

      {isAdmin &&
        (siteGeladen ? (
          <VerwaltungZeilen site={site} v={verwaltung} />
        ) : (
          <p className={styles.installHint}>
            Die Verwaltung erscheint, sobald die Einstellungen geladen sind.
          </p>
        ))}

      {/* Hilfe */}
      <div className={styles.group}>
        <div className={styles.groupHdr}>Hilfe</div>
        <div className={styles.cardList}>
          <button className={`${styles.setRow} ${styles.tappable}`} onClick={onReplayIntro}>
            <span className={styles.setLabel}>Einführung nochmal ansehen</span>
            <Icon name="chev-right" size={18} className={styles.extIcon} />
          </button>
        </div>
      </div>

      {/* Konto – in der ChurchTools-Erweiterung meldet man sich in ChurchTools ab (#336). */}
      {funktionen.abmelden && (
        <div className={styles.group}>
          <div className={styles.cardList}>
            <button className={`${styles.setRow} ${styles.tappable}`} onClick={onLogout}>
              <span className={`${styles.setLabel} ${styles.danger}`}>Abmelden</span>
              <Icon name="logout" size={18} className={styles.dangerIcon} />
            </button>
          </div>
        </div>
      )}

      {funktionen.hinweisAufServerVariante && <ServerVarianteHinweis />}

      {/* Freiwillige Unterstützung – dezent, ganz unten */}
      <SupportBox />

      <VersionsFuss />
    </SeitenGeruest>
  );
}
