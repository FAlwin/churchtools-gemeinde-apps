import {
  useEffect,
  useRef,
  useState,
  lazy,
  Suspense,
  type ComponentProps,
  type CSSProperties,
} from 'react';
import { blattAblauf } from './utils/blattAblauf';
import { useQueryClient } from '@tanstack/react-query';
import { setSessionExpiredHandler } from './services/api';
import { setSpeicherVollMelder } from './utils/lokalSpeicher';
import { setSettingsSyncErrorHandler } from './services/userSettings';
import { setAnnotationsSyncErrorHandler } from './services/annotations';
import { Login } from './pages/Login';
import { Agenda } from './pages/Agenda';
import {
  ablaufRechteAus,
  vorlagenRechteAus,
  darfAblaufBearbeiten,
  darfAblaufImKalender,
} from '@shared/ct/ablaufRecht';
import type { Service } from '@shared/types/index';
import { useSettings } from './hooks/useSettings';
import { useWakeLock } from '@ui/bedienung/useWakeLock';
import { useAuth } from './hooks/useAuth';
import { useSiteConfig } from './hooks/useSiteConfig';
import { useVorlagenSeite } from './hooks/useVorlagenSeite';
import { useEinstellungenSeite } from './hooks/useEinstellungenSeite';
import { useAppNav } from './hooks/useAppNav';
import { useDirektLink } from './hooks/useDirektLink';
import { useOfflineAutoSync } from './hooks/useOfflineAutoSync';
import {
  useServices,
  useTermineAm,
  useAgenda,
  useReorderAgenda,
  useDeleteAgendaItem,
  useRestoreAgendaItem,
  useUpdateAgendaItem,
  useSetAgendaItemVorBeginn,
  useSetAgendaItemWeggelassen,
  useAgendaServices,
  useCreateAgendaItem,
  useSongLibrary,
  useSongUsage,
  useSongChart,
  useCapabilities,
} from './hooks/useServices';
import { useSetlistLiveSync, useMarkSeenAfterShown } from './hooks/useSetlistLiveSync';
import { Screen } from './components/Screen';
import { CenterMessage } from '@ui/bedienung/CenterMessage';
import { TabBar, type TabId } from './components/TabBar';
import { VollbildKnopf } from './components/VollbildKnopf';
import { VollbildImReiter } from './components/VollbildOrt';
import { HANDY_BREITE, useMedienAbfrage } from '@ui/bedienung/useMedienAbfrage';
import { ZurueckVorschlag } from './components/ZurueckVorschlag';
import { Toast } from './components/Toast';
import { useToast } from './hooks/useToast';
import { Coachmarks } from './components/Coachmarks';
import { AblaufChangedBanner } from './components/AblaufChangedBanner';
import {
  TERMINE_STEPS,
  TOUR_TERMINE,
  isTourDone,
  markTourDone,
  resetTours,
} from './utils/onboarding';
import { useOnlineStatus } from './hooks/useOnlineStatus';
import { ApiError } from './services/api';
import { withChunkReload } from './utils/chunkReload';
import { liedZumPunkt } from './utils/liedZumPunkt';
import { funktionen } from './services/funktionen';
import { useVollbildHinweis } from './hooks/useVollbildHinweis';
import { KeineLiedRechte } from './services/churchtoolsApi';
import { schluessel } from './hooks/abfrageSchluessel';
import { terminZeile } from './utils/terminZeile';

/**
 * Lade-Anzeige, während ein per Code-Splitting nachgeladener Seiten-Chunk eintrifft (#142).
 * Hängt der Chunk-Load ungewöhnlich lange (lahmes Netz, Cache-Miss), erscheint nach einigen
 * Sekunden ein „Neu laden"-Knopf als Rückweg – statt eines endlosen Spinners ohne Ausweg (#151).
 */
function PageFallback() {
  const [showReload, setShowReload] = useState(false);
  useEffect(() => {
    const t = setTimeout(() => setShowReload(true), 8000);
    return () => clearTimeout(t);
  }, []);
  return (
    <Screen>
      <CenterMessage
        loading
        text="Einen Moment…"
        actionLabel={showReload ? 'Neu laden' : undefined}
        onAction={showReload ? () => window.location.reload() : undefined}
      />
    </Screen>
  );
}

// Code-Splitting (#142): nur Login + Agenda (Erststart) werden sofort geladen. Die schweren, erst
// nach einer Aktion nötigen Seiten kommen als eigene Chunks nach – v. a. ChordChart, das pdf.js
// (~1 MB) über useSetlistPages hineinzieht. Der Service Worker precacht alle Chunks (globPatterns
// js/mjs) → offline bleiben sie verfügbar (#32); es blitzt nur beim allerersten Nachladen kurz der
// Lade-Screen. Jede Seite bekommt einen dünnen Wrapper mit Suspense, damit die Verwendungsstellen
// unten unverändert bleiben (`<Setlist … />`). `withChunkReload` fängt veraltete Chunks nach
// einem Deploy ab (#151).
const SetlistLazy = lazy(
  withChunkReload(() => import('./pages/Setlist').then((m) => ({ default: m.Setlist }))),
);
const ChordChartLazy = lazy(
  withChunkReload(() => import('./pages/ChordChart').then((m) => ({ default: m.ChordChart }))),
);
const AllSongsLazy = lazy(
  withChunkReload(() => import('./pages/AllSongs').then((m) => ({ default: m.AllSongs }))),
);
const SettingsLazy = lazy(
  withChunkReload(() => import('./pages/Settings').then((m) => ({ default: m.Settings }))),
);
const VorlagenLazy = lazy(
  withChunkReload(() => import('./pages/Vorlagen').then((m) => ({ default: m.Vorlagen }))),
);
const AvailabilityLazy = lazy(
  withChunkReload(() => import('./pages/Availability').then((m) => ({ default: m.Availability }))),
);

const Setlist = (props: ComponentProps<typeof SetlistLazy>) => (
  <Suspense fallback={<PageFallback />}>
    <SetlistLazy {...props} />
  </Suspense>
);
const ChordChart = (props: ComponentProps<typeof ChordChartLazy>) => (
  <Suspense fallback={<PageFallback />}>
    <ChordChartLazy {...props} />
  </Suspense>
);
const AllSongs = (props: ComponentProps<typeof AllSongsLazy>) => (
  <Suspense fallback={<PageFallback />}>
    <AllSongsLazy {...props} />
  </Suspense>
);
const Vorlagen = (props: ComponentProps<typeof VorlagenLazy>) => (
  <Suspense fallback={<PageFallback />}>
    <VorlagenLazy {...props} />
  </Suspense>
);
const Settings = (props: ComponentProps<typeof SettingsLazy>) => (
  <Suspense fallback={<PageFallback />}>
    <SettingsLazy {...props} />
  </Suspense>
);
const Availability = (props: ComponentProps<typeof AvailabilityLazy>) => (
  <Suspense fallback={<PageFallback />}>
    <AvailabilityLazy {...props} />
  </Suspense>
);

/** Wurzel-Komponente: Auth + Tab-Navigation (Termine/Lieder/Einstellungen) mit echten ChurchTools-Daten. */
export default function App() {
  const settings = useSettings();
  useWakeLock(settings.wakePref);
  const auth = useAuth();
  const siteQuery = useSiteConfig();
  const site = siteQuery.data;
  const queryClient = useQueryClient();

  const capsQuery = useCapabilities(auth.isAuthenticated);
  const caps = capsQuery.data;
  // Abgelaufene/ungültige ChurchTools-Sitzung: Unser App-Cookie ist noch da (darum kein Login-
  // Screen), aber ChurchTools kennt uns nicht mehr (401). Wiederholen ist zwecklos → automatisch
  // abmelden (verwirft das tote Cookie) und zum Login führen, statt „Erneut versuchen" anzubieten.
  const sessionExpired = capsQuery.error instanceof ApiError && capsQuery.error.status === 401;
  const canViewAgendas = caps?.canViewAgendas ?? false;
  const canViewSongs = caps?.canViewSongs ?? false;
  // Ob ein Ablauf bearbeitet werden darf, hängt am Termin (Kalender, Termin-Admin) – die eine Regel (#635).
  const ablaufRechte = ablaufRechteAus(caps);
  const ichId = auth.user?.id ?? null;
  const darfAblauf = (s: Service): boolean => darfAblaufBearbeiten(ablaufRechte, s, ichId);
  const canEditSongs = caps?.canEditSongs ?? false;
  const isAdmin = caps?.isAdmin ?? false;
  const canUseAvailability = caps?.canUseAvailability ?? false;

  // servicesQuery hängt nicht vom Navigations-Zustand ab → vor useAppNav, das die Terminliste
  // braucht, um den gespeicherten Gottesdienst nach einem Kaltstart wiederzufinden.
  // Der 60-Sekunden-Takt der Terminliste läuft nur, wenn man sie auch sieht (#306). Er kostet ~17
  // ChurchTools-Anfragen je Runde und lief bisher auch im Liederheft weiter. Der kleine Umweg über
  // einen Zustand ist nötig, weil `useAppNav` (das `tab`/`view` liefert) selbst die Termindaten
  // braucht – die Abfrage muss also vorher stehen.
  const [pollServices, setPollServices] = useState(true);
  const servicesQuery = useServices(auth.isAuthenticated && canViewAgendas, pollServices);
  // Direktlink aus dem Dienstplaner (E6-O O4): Liegt sein Termin außerhalb der geladenen Wochen (vergangen, weit voraus),
  // genau seinen Tag nachladen – sonst landete die App in der Übersicht (Test-Instanz, 28.10.2026).
  const direkt = useDirektLink();
  const direktNachladen =
    !!direkt?.am &&
    servicesQuery.data !== undefined &&
    !servicesQuery.data.some((s) => s.id === direkt.terminId);
  const direktTag = useTermineAm(direkt?.am ?? null, direktNachladen);
  const termineFuerNav =
    direktNachladen && direktTag.data
      ? [...(servicesQuery.data ?? []), ...direktTag.data]
      : servicesQuery.data;
  const bearbeitbareTermine = (servicesQuery.data ?? []).filter(darfAblauf);
  // Hält den nächsten Gottesdienst automatisch offline bereit (falls in den Einstellungen aktiv).
  useOfflineAutoSync(funktionen.offline ? servicesQuery.data : undefined);
  // Offline-Zustand: Liedersammlung braucht das Netz (Charts werden je Lied geladen) → Tab wird
  // ohne Netz ausgegraut, ein Tipp erklärt das kurz (#32).
  const online = useOnlineStatus();
  const { toast, showToast } = useToast();

  // Geführte Einführung (#Onboarding): startet automatisch beim ersten Mal, sobald die Termine
  // geladen sind (dann existieren die hervorzuhebenden Elemente). „Einführung nochmal ansehen"
  // im Reiter „Einstellungen“ setzt zurück und startet sie erneut.
  const [tourActive, setTourActive] = useState(false);
  // Termine → ⋯ → „Ablaufvorlagen“ (E10-V3b, R13): welche Unterseite offen ist und warum sie hier und nicht in `useAppNav` liegt – siehe `useVorlagenSeite`.
  const vorlagenSeite = useVorlagenSeite();
  // Welcher Bereich der Einstellungen offen ist – hier, damit der erneute Tipp auf den Reiter ihn schließt.
  const einstellungenSeite = useEinstellungenSeite();
  // Reiter am iPad/Rechner oben (wie ChurchTools „Events“), am Handy unten (Scheibe S, 26.10.2026).
  const handy = useMedienAbfrage(HANDY_BREITE);

  const {
    restored,
    tab,
    setTab,
    view,
    setView,
    service,
    setService,
    songIndex,
    setSongIndex,
    libSel,
    setLibSel,
    zielPunkt,
    zielErreicht,
  } = useAppNav({
    isAuthenticated: auth.isAuthenticated,
    isAuthLoading: auth.isLoading,
    services: termineFuerNav,
    direkt,
    // Solange die Rechte noch kommen, ist die Terminabfrage abgeschaltet – und „abgeschaltet“ heißt bei React Query nicht
    // „lädt“. Ohne diesen Zusatz hielt die Wiederherstellung die leere Liste für fertig und gab den Termin auf
    // (gefunden mit dem Direktlink, E6-O O4; dieselbe Lücke traf den Kaltstart).
    servicesLoading:
      servicesQuery.isLoading ||
      (auth.isAuthenticated && capsQuery.isPending) ||
      (direktNachladen && direktTag.isPending),
  });

  /**
   * Ein Lied aus dem Liederheft in der Chart-Ansicht öffnen – **die eine Stelle dafür.**
   *
   * Es gibt zwei Anlässe: das Antippen in der Liste und ein frisch angelegtes Lied (#322). Beide
   * setzen dieselben zwei Zustände; als zwei Kopien nebeneinander wäre die nächste Änderung an genau
   * einer davon gelandet.
   */
  const openLibrarySong = (songId: number, arrangementId: number): void => {
    setLibSel({ songId, arrangementId });
    setView({ type: 'chart', source: 'lieder' });
  };

  const agendaQuery = useAgenda(service?.id ?? null);
  const reorderAgenda = useReorderAgenda(service?.id ?? null);
  const deleteAgendaItem = useDeleteAgendaItem(service?.id ?? null);
  const restoreAgendaItem = useRestoreAgendaItem(service?.id ?? null);
  const updateAgendaItem = useUpdateAgendaItem(service?.id ?? null);
  const setAgendaItemVorBeginn = useSetAgendaItemVorBeginn(service?.id ?? null);
  const setAgendaItemWeggelassen = useSetAgendaItemWeggelassen(service?.id ?? null);
  const agendaServices = useAgendaServices(
    auth.isAuthenticated && service !== null && darfAblauf(service) && view?.type === 'setlist',
  );
  const createAgendaItem = useCreateAgendaItem(service?.id ?? null);
  const songLibrary = useSongLibrary(
    auth.isAuthenticated && (tab === 'lieder' || view?.type === 'chart'),
  );
  // Statistik nur mit dem Recht „Song-Statistik sehen" – bei der ECG bekommen es nur die Musiker.
  const canViewStats = caps?.canViewSongStatistics ?? false;
  const songUsage = useSongUsage(auth.isAuthenticated && tab === 'lieder' && canViewStats);
  const songChart = useSongChart(
    view?.type === 'chart' && view.source === 'lieder' ? libSel : null,
  );
  const items = agendaQuery.data ?? [];
  const songs = items.flatMap((i) => (i.song ? [i.song] : []));

  // Direktlink aus dem Dienstplaner (E6-O O4): Steht der Ablauf dieses Termins, zum Lied des Punkts springen – gezählt
  // wie `songs` oben (`liedZumPunkt`). Hat der Punkt kein Lied (mehr), zeigt die App den Ablauf.
  useEffect(() => {
    if (zielPunkt === null || !service || !agendaQuery.data) return;
    const i = liedZumPunkt(agendaQuery.data, zielPunkt);
    if (i !== null) setSongIndex(i);
    else setView({ type: 'setlist' });
    zielErreicht();
  }, [zielPunkt, service, agendaQuery.data, setSongIndex, setView, zielErreicht]);

  // Live-Abgleich des geöffneten Ablaufs + „gesehen"-Basislinie nach dem Anzeigen –
  // Details in hooks/useSetlistLiveSync.ts.
  // Takt nachziehen, sobald sich die Ansicht ändert (#306). Ein Render Verzug ist bei 60 Sekunden
  // ohne Belang. Das Frischholen beim Zurückkehren macht `useServices` selbst – es gehört neben den
  // Takt, nicht hierher.
  useEffect(() => {
    setPollServices(tab === 'termine' && view === null);
  }, [tab, view]);

  const inSetlistView = view?.type === 'setlist' && !!service;
  const inSetlistChart = view?.type === 'chart' && view.source === 'setlist' && !!service;
  const { chartOutdated, reloadAblauf, dismissChartOutdated, ablaufStand } = useSetlistLiveSync({
    eventId: service?.id ?? null,
    inSetlistView,
    inSetlistChart,
    online,
  });
  // Gemerkt wird erst, wenn die Ablauf-Ansicht WIRKLICH steht – nicht schon, wenn die Daten da sind
  // (die Seite wird nachgeladen und kam sonst zu spät, 12.10.2026).
  const [ablaufSichtbar, setAblaufSichtbar] = useState(false);
  useMarkSeenAfterShown({
    eventId: service?.id ?? null,
    angezeigt: inSetlistView && ablaufSichtbar,
    items: agendaQuery.data,
    stand: agendaQuery.dataUpdatedAt,
    laedt: agendaQuery.isFetching,
  });

  // Wer keine Abläufe sehen darf, startet im Lieder-Tab
  useEffect(() => {
    if (caps && !caps.canViewAgendas && caps.canViewSongs && tab === 'termine') {
      setTab('lieder');
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [caps]);
  // Verfügbarkeit (#177): Der Tab ist gespeichert, aber das Recht ist weg (Gruppe verlassen, Admin
  // hat die Gruppenauswahl geändert) → zurück zu den Terminen statt auf einen leeren Bereich.
  useEffect(() => {
    if (caps && tab === 'verfuegbarkeit' && !caps.canUseAvailability) setTab('termine');
  }, [caps, tab, setTab]);

  // Abgelaufene Sitzung → automatisch abmelden, damit der Login-Screen erscheint.
  useEffect(() => {
    if (sessionExpired) void auth.logout();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [sessionExpired]);

  // Hinweis, wenn Lied-Einstellungen nicht gespeichert werden konnten (#213) – z. B. weil die
  // Konto-Obergrenze erreicht ist. Vorher verschwand die Änderung kommentarlos.
  useEffect(() => {
    setSettingsSyncErrorHandler((msg) => showToast(msg));
    return () => setSettingsSyncErrorHandler(null);
  }, [showToast]);

  // Dasselbe für Anmerkungen (#245): Ein Netz-/Serverfehler wird jetzt wiederholt, aber eine
  // erreichte Konto-Obergrenze bleibt endgültig – dann muss der Nutzer es erfahren.
  useEffect(() => {
    setAnnotationsSyncErrorHandler((msg) => showToast(msg));
    return () => setAnnotationsSyncErrorHandler(null);
  }, [showToast]);

  // Und für einen vollen Gerätespeicher (#251, #457) – einmal je Sitzung, aus `lokalSchreiben`.
  useEffect(() => {
    setSpeicherVollMelder((msg) => showToast(msg));
    return () => setSpeicherVollMelder(null);
  }, [showToast]);

  // Globaler „Session abgelaufen"-Fänger (#186): Ein 401 aus JEDER Query/Mutation (nicht nur der
  // Rechte-Abfrage oben) führt sauber zum Login, statt in eine „Erneut versuchen"-Sackgasse.
  // logout via Ref, damit der Handler nur einmal registriert wird; ein Guard verhindert, dass
  // mehrere gleichzeitige 401er das Abmelden mehrfach anstoßen.
  const logoutRef = useRef(auth.logout);
  logoutRef.current = auth.logout;
  const authedRef = useRef(auth.isAuthenticated);
  authedRef.current = auth.isAuthenticated;
  const loggingOutRef = useRef(false);
  useEffect(() => {
    setSessionExpiredHandler(() => {
      // Nur abmelden, wenn wir uns überhaupt für angemeldet halten: Ein 401 auf dem Login-Screen
      // (oder kurz nach dem Abmelden) darf nicht das Geräte-Aufräumen auslösen (#210).
      if (!authedRef.current) return;
      if (loggingOutRef.current) return;
      loggingOutRef.current = true;
      void logoutRef.current().finally(() => {
        loggingOutRef.current = false;
      });
    });
    return () => setSessionExpiredHandler(null);
  }, []);

  // Einmaliger Hinweis auf den Vollbild-Knopf (nur Erweiterung, v2.32.0).
  useVollbildHinweis(
    funktionen.vollbildKnopf && auth.isAuthenticated && !!caps && !tourActive,
    showToast,
  );

  // Einführung beim ersten Mal automatisch starten – erst wenn die Termine da sind (dann existieren
  // die hervorzuhebenden Elemente) und keine Vollansicht offen ist.
  useEffect(() => {
    if (
      tab === 'termine' &&
      view === null &&
      canViewAgendas &&
      (servicesQuery.data?.length ?? 0) > 0 &&
      !isTourDone(TOUR_TERMINE)
    ) {
      setTourActive(true);
    }
  }, [tab, view, canViewAgendas, servicesQuery.data]);

  if (auth.isLoading) {
    return (
      <Screen>
        <CenterMessage loading text="Einen Moment…" />
      </Screen>
    );
  }

  // Status unklar, weil ChurchTools gerade nicht antwortet (#270) – VOR der Login-Weiche: Die
  // Anmeldung ist nicht weg, sie ließ sich nur nicht bestätigen. Mit Rückwegen in beide Richtungen
  // („Erneut versuchen" und „Abmelden"), damit hier keine Sackgasse entsteht (#186).
  if (auth.statusUnknown) {
    return (
      <Screen>
        <CenterMessage
          icon="warnung"
          text="ChurchTools antwortet gerade nicht. Die Anmeldung bleibt bestehen – bitte gleich noch einmal versuchen."
          onRetry={auth.retryStatus}
          actionLabel={funktionen.abmelden ? 'Abmelden' : undefined}
          onAction={funktionen.abmelden ? () => auth.logout() : undefined}
        />
      </Screen>
    );
  }

  if (!auth.isAuthenticated) {
    return (
      <Login
        site={site}
        theme={settings.theme}
        offline={!online}
        onLogin={async (email, password) => {
          await auth.login(email, password);
        }}
      />
    );
  }

  if (!caps) {
    return (
      <Screen>
        {sessionExpired ? (
          // Sitzung abgelaufen: Der Effekt oben meldet gerade ab → gleich erscheint der Login.
          // Der „Abmelden"-Knopf ist der Rückweg, falls das automatische Abmelden scheitert
          // (z. B. Server kurz weg): ohne ihn bliebe hier ein Dauer-Spinner stehen (#152).
          <CenterMessage
            loading
            text="Sitzung abgelaufen – bitte neu anmelden…"
            actionLabel={funktionen.abmelden ? 'Abmelden' : undefined}
            onAction={funktionen.abmelden ? () => auth.logout() : undefined}
          />
        ) : !online ? (
          // Offline und keine gespeicherten Berechtigungen (z. B. nach einem App-Update) → kein
          // Endlos-Warten, sondern klare Meldung + Rückweg (statt Sackgasse).
          <CenterMessage
            icon="offline"
            text="Offline – Berechtigungen nicht verfügbar. Bitte die App einmal online öffnen."
            actionLabel={funktionen.abmelden ? 'Abmelden' : undefined}
            onAction={funktionen.abmelden ? () => auth.logout() : undefined}
          />
        ) : capsQuery.isError ? (
          // Nach den automatischen Neuversuchen: Entweder fehlen der Person in ChurchTools die Rechte
          // für Lieder und Abläufe (echte Antwort, #444) – oder ChurchTools hatte einen Aussetzer
          // (leere Rechte-Antwort, 502, #99). „Erneut versuchen" gibt es in beiden Fällen.
          <CenterMessage
            icon={capsQuery.error instanceof KeineLiedRechte ? 'lock' : 'warnung'}
            text={
              capsQuery.error instanceof KeineLiedRechte
                ? 'Dir fehlen in ChurchTools die Rechte für Lieder und Abläufe. Bitte frag die Verantwortlichen deiner Gemeinde.'
                : 'Berechtigungen konnten nicht geladen werden. Bitte erneut versuchen.'
            }
            onRetry={() => capsQuery.refetch()}
            actionLabel={funktionen.abmelden ? 'Abmelden' : undefined}
            onAction={funktionen.abmelden ? () => auth.logout() : undefined}
          />
        ) : (
          <CenterMessage loading text="Einen Moment…" />
        )}
      </Screen>
    );
  }

  // Während eine wiederhergestellte Ansicht ihre Daten nachlädt: kurzer Lade-Screen, statt
  // kurz zur Tab-Ebene zu springen. Greift nur nach einem Kaltstart mit gespeichertem Stand.
  const restoringView =
    !!restored &&
    view !== null &&
    // Ein Direktlink wartet auf sein Lied – das Blatt erst zeigen, wenn klar ist, wo es anfängt.
    (zielPunkt !== null ||
      (view.type === 'setlist' && !service) ||
      (view.type === 'chart' &&
        view.source === 'setlist' &&
        (!service || (songs.length === 0 && agendaQuery.isLoading))));
  // Direktes „Liederheft" aus der Terminliste: Charts geöffnet, aber der Ablauf (und damit die
  // Lieder) lädt noch → kurzer Lade-Screen statt Durchfall zur Tab-Ebene.
  const loadingSongbook =
    view?.type === 'chart' &&
    view.source === 'setlist' &&
    !!service &&
    songs.length === 0 &&
    agendaQuery.isLoading;
  if (restoringView || loadingSongbook) {
    return (
      <Screen>
        <CenterMessage
          loading
          text="Einen Moment…"
          // Sicherheits-Rückweg: dauert das Laden (z. B. offline, Daten nicht im Cache) zu lange,
          // kommt man immer zur Terminübersicht zurück – kein Hängenbleiben im Lade-Screen.
          actionLabel="Zur Übersicht"
          onAction={() => {
            setService(null);
            setView(null);
            setTab('termine');
          }}
        />
      </Screen>
    );
  }

  // ── Gepushte Vollbild-Ansichten (ohne Tab-Bar) ──
  if (view?.type === 'setlist' && service) {
    // Der Termin FRISCH aus der Terminliste, nicht die Kopie vom Antippen: Sonst käme ein neuer Zustand
    // (etwa „abgeschlossen", 09.10.2026) auf dieser Seite nie an. Die Kopie bleibt der Rückfall.
    const frischerTermin = servicesQuery.data?.find((s) => s.id === service.id) ?? service;
    return (
      <>
        <Setlist
          service={frischerTermin}
          items={items}
          isLoading={agendaQuery.isLoading}
          isError={agendaQuery.isError}
          onRetry={() => agendaQuery.refetch()}
          onSelect={(i) => {
            setSongIndex(i);
            setView({ type: 'chart', source: 'setlist' });
          }}
          onBack={() => setView(null)}
          isReordering={reorderAgenda.isPending}
          actions={{
            reorder: (order, gesehen) =>
              reorderAgenda.mutateAsync({ order, gesehen }).then(() => undefined),
            remove: (itemId) =>
              deleteAgendaItem.mutateAsync(itemId).then((r) => r.wiederherstellen ?? null),
            restore: (g) => restoreAgendaItem.mutateAsync(g).then(() => undefined),
            update: (itemId, fields, gesehen) =>
              updateAgendaItem.mutateAsync({ itemId, fields, gesehen }).then(() => undefined),
            setVorBeginn: (itemId, vorBeginn) =>
              setAgendaItemVorBeginn.mutateAsync({ itemId, vorBeginn }).then(() => undefined),
            setWeggelassen: (itemId, weggelassen) =>
              setAgendaItemWeggelassen.mutateAsync({ itemId, weggelassen }).then(() => undefined),
            add: (data) => createAgendaItem.mutateAsync(data).then(() => undefined),
          }}
          services={agendaServices.data ?? []}
          canEdit={darfAblauf(frischerTermin)}
          // Unbekannt (`undefined`) heißt: kein Hinweis.
          gruppenVerborgen={caps?.siehtAlleDienstgruppen === false}
          infoGruppen={caps?.infoGruppen}
          onAblaufSichtbar={setAblaufSichtbar}
          vorlagenRechte={vorlagenRechteAus(caps)}
        />
        {/* Nach dem dritten „← Ablauf“ im Liedblatt: einmal der Vorschlag, den Doppeltipp einzuschalten (21.12.2026). */}
        <ZurueckVorschlag />
      </>
    );
  }

  if (view?.type === 'chart') {
    if (view.source === 'setlist' && service && songs.length > 0) {
      const ablauf = blattAblauf(items);
      return (
        <>
          <ChordChart
            songs={songs}
            startIndex={songIndex}
            kopf={{ titel: `${service.name} – ${terminZeile(service)}`, zurueckZiel: 'Ablauf' }}
            onBack={() => setView({ type: 'setlist' })}
            onReload={() => agendaQuery.refetch()}
            canEditSong={canEditSongs}
            canEditTempo={caps.canEditTempo}
            canUseGlobalNotes={caps.canUseGlobalNotes}
            canUseCcli={caps.canUseCcli}
            live={{
              eventId: service.id,
              punkte: ablauf.lieder,
              ablauf: ablaufStand,
            }}
            ablauf={ablauf}
          />
          {/* Live-Abgleich: Ablauf wurde währenddessen geändert → Hinweis statt Auto-Umsortieren
              (Seiten dürfen mitten im Spielen nicht springen). */}
          {chartOutdated && (
            <AblaufChangedBanner
              onReload={() => reloadAblauf(service.id)}
              onDismiss={dismissChartOutdated}
            />
          )}
        </>
      );
    }
    if (view.source === 'lieder') {
      return songChart.data ? (
        <ChordChart
          songs={[songChart.data]}
          startIndex={0}
          // Aus der Liederliste: der Liedname als Titel (Alwin, 28.10.2026).
          kopf={{ titel: songChart.data.title, zurueckZiel: 'Lieder' }}
          onBack={() => setView(null)}
          onReload={() => songChart.refetch()}
          canEditSong={canEditSongs}
          canEditTempo={caps.canEditTempo}
          canUseGlobalNotes={caps.canUseGlobalNotes}
          canUseCcli={caps.canUseCcli}
        />
      ) : (
        <Screen>
          {songChart.isError ? (
            <CenterMessage
              icon="warnung"
              text="Lied konnte nicht geladen werden."
              onRetry={() => songChart.refetch()}
            />
          ) : (
            <CenterMessage loading text="Lied wird geladen…" />
          )}
        </Screen>
      );
    }
  }

  // ── Tab-Ebene (mit Tab-Bar) ──
  const tabs: TabId[] = [];
  if (canViewAgendas) tabs.push('termine');
  if (canViewSongs) tabs.push('lieder');
  if (canUseAvailability) tabs.push('verfuegbarkeit');
  tabs.push('mehr');

  const reiter = (
    <TabBar
      oben={!handy}
      // Am iPad/Rechner steht der Vollbild-Knopf neben den Reitern, nicht in jedem Seitenkopf (B8).
      rechts={!handy ? <VollbildKnopf still /> : undefined}
      active={tab}
      tabs={tabs}
      dimmed={online ? [] : ['lieder']}
      onChange={(t) => {
        if (!online && t === 'lieder') {
          showToast('Liedersammlung ist offline nicht verfügbar.');
          return;
        }
        vorlagenSeite.reiterGewechselt();
        einstellungenSeite.zurueck();
        setTab(t);
      }}
      // Der aktive Reiter noch einmal: auch das schließt die Vorlagen (bei „Termine“ der einzige Weg zurück außer „‹ Termine“).
      onErneut={() => {
        vorlagenSeite.reiterGewechselt();
        einstellungenSeite.zurueck();
      }}
    />
  );

  return (
    <div style={{ height: '100%', display: 'flex', flexDirection: 'column' }}>
      {!handy && reiter}
      <VollbildImReiter.Provider value={!handy}>
        <div
          style={{
            flex: 1,
            position: 'relative',
            overflow: 'hidden',
            // Am Handy liegt die Reiterleiste darunter: Das Plus steht 16px über ihr, nicht über dem Home-Strich.
            // Sonst liegt sie darüber und hält schon den Platz für die Statusleiste frei – die Köpfe darunter beginnen
            // wie unter einer Leiste, nicht noch einmal mit der Safe-Area (12.11.2026).
            ...(handy
              ? ({ '--plus-boden': '0px' } as CSSProperties)
              : ({ '--inhalt-pad-top': 'var(--inhalt-pad-unter-reiter)' } as CSSProperties)),
          }}
        >
          {tab === 'termine' && vorlagenSeite.offen && canViewAgendas && (
            <Vorlagen
              caps={caps}
              offeneId={vorlagenSeite.vorlage}
              onOeffnen={vorlagenSeite.vorlageOeffnen}
              zurueck={vorlagenSeite.zurueck}
            />
          )}

          {tab === 'termine' && !vorlagenSeite.offen && canViewAgendas && (
            <Agenda
              // Wer Abläufe sehen darf (diese Seite gibt es nur dann), sieht auch die Vorlagen; bearbeiten entscheidet die Seite je Kalender.
              onVorlagen={vorlagenSeite.vorlagenOeffnen}
              services={servicesQuery.data ?? []}
              isLoading={servicesQuery.isLoading}
              isError={servicesQuery.isError}
              onRetry={() => servicesQuery.refetch()}
              kannAblaufAnlegen={darfAblauf}
              darfAblaufImKalender={(id) => darfAblaufImKalender(ablaufRechte, id)}
              onSelect={(s) => {
                setService(s);
                setView({ type: 'setlist' });
                // „Gesehen" wird gemerkt, NACHDEM der frische Stand angezeigt wurde (Effekt oben,
                // 12.10.2026) – nicht hier, sonst kämen die Markierungen gar nicht erst an.
                // Ablauf frisch holen: Der Cache wird sofort angezeigt, aber nur ein frischer
                // Abruf bringt die aktuellen „geändert"-Markierungen mit (sonst blinkt beim
                // schnellen Wieder-Öffnen nichts, weil der 30-s-Cache noch als frisch gilt).
                void queryClient.invalidateQueries({ queryKey: schluessel.agenda(s.id) });
              }}
              onOpenSongs={(s) => {
                setService(s);
                setSongIndex(0);
                setView({ type: 'chart', source: 'setlist' });
                void queryClient.invalidateQueries({ queryKey: schluessel.agenda(s.id) });
              }}
            />
          )}

          {tab === 'lieder' && canViewSongs && (
            <AllSongs
              songs={songLibrary.data ?? []}
              usage={songUsage.data}
              usageLoading={songUsage.isLoading}
              usageError={songUsage.isError}
              showStats={canViewStats}
              isLoading={songLibrary.isLoading}
              isError={songLibrary.isError}
              onRetry={() => songLibrary.refetch()}
              onSelect={(e) => {
                if (!online) {
                  showToast('Liedersammlung ist offline nicht verfügbar.');
                  return;
                }
                openLibrarySong(e.songId, e.arrangementId);
              }}
              /* Nur Termine, deren Ablauf man bearbeiten darf (#635) – sonst endete das Hinzufügen mit 403. */
              canAddToAgenda={bearbeitbareTermine.length > 0}
              services={bearbeitbareTermine}
              /* Anlegen braucht Netz: Es schreibt in ChurchTools (#322). */
              canCreateSong={canEditSongs && online}
              onOpenSong={openLibrarySong}
              onToast={showToast}
            />
          )}

          {tab === 'verfuegbarkeit' && canUseAvailability && (
            <Availability online={online} onToast={showToast} />
          )}

          {tab === 'mehr' && (
            <Settings
              site={site}
              siteGeladen={siteQuery.dataUpdatedAt > 0}
              theme={settings.theme}
              themePref={settings.themePref}
              setThemePref={settings.setThemePref}
              wakePref={settings.wakePref}
              onToggleWake={settings.toggleWake}
              isAdmin={isAdmin}
              canUseGlobalNotes={caps.canUseGlobalNotes}
              userName={
                auth.user ? `${auth.user.firstName} ${auth.user.lastName}`.trim() : undefined
              }
              onLogout={() => auth.logout()}
              seite={einstellungenSeite}
              onReplayIntro={() => {
                einstellungenSeite.zurueck();
                resetTours();
                setTab('termine');
                setTourActive(true);
              }}
            />
          )}
        </div>
      </VollbildImReiter.Provider>
      {handy && reiter}
      <Toast message={toast} />
      {/* Aus der Liederliste („← Lieder“) landet man hier – derselbe Vorschlag wie im Ablauf. */}
      <ZurueckVorschlag />
      {tab === 'termine' && tourActive && (
        <Coachmarks
          steps={TERMINE_STEPS}
          onClose={() => {
            markTourDone(TOUR_TERMINE);
            setTourActive(false);
          }}
        />
      )}
    </div>
  );
}
