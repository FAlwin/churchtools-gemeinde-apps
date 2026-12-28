import {
  Fragment,
  useLayoutEffect,
  useRef,
  useState,
  useSyncExternalStore,
  type ReactNode,
} from 'react';
import type { HeadInfoPart } from '../utils/activeSongView';
import { LivePunktZeichen } from './LiveTeile';
import { fokusLoesen } from '../utils/fokusLoesen';
import { KlickPunkt } from './KlickAnzeigen';
import { AblaufLeiste, type LeistenLied } from './AblaufLeiste';
import { VollbildKopfKnopf } from './VollbildKnopf';
import { Icon } from '@ui/icons/icons';
import { KopfKnopf, KopfZurueck } from '@ui/bedienung/KopfKnopf';
import {
  KNAPP_NUR_SYMBOL,
  WERKZEUG_KURZ,
  WERKZEUG_NAME,
  hatNotizenWahl,
  kopfAufbau,
  type KopfAufbau,
  verfuegbareWerkzeuge,
  werkzeugeKnapp,
  type WerkzeugId,
} from '../utils/werkzeuge';
import { zoomAbonnieren, zoomProzent } from '../utils/zoomAnzeige';
import styles from './BlattKopf.module.scss';

/** Was der Aufrufer über den Kopf sagt (`App.tsx`): woher man kommt und was oben steht (Scheibe B1). */
export interface BlattKopfAngaben {
  /** Aus dem Ablauf: der Termin („So 01.11.2026, 10:00 – Gottesdienst“); aus der Liederliste: der Liedname. */
  titel: string;
  /** Wohin „Zurück“ führt – steht auf dem Knopf („Ablauf“, „Lieder“). */
  zurueckZiel: string;
}

/** `gross`: am Handy hochkant (Raster) größere Symbole – Entwurf B, 29.10.2026. */
function werkzeugSymbol(
  id: WerkzeugId,
  zeichnen: boolean,
  gross: boolean,
  puls: boolean,
): ReactNode {
  const s = gross ? 21 : 17;
  switch (id) {
    case 'aussehen':
      return <b className={styles.aa}>Aa</b>;
    case 'tempo':
      return (
        <span className={styles.tempoSymbol}>
          <Icon name="metronome" size={s} stroke={1.9} />
          {/* Liegt AUF dem Symbol (CSS) – ohne Platz daneben, beim Start rückt nichts. */}
          <KlickPunkt an={puls} />
        </span>
      );
    case 'zoom':
      return null; // eigener Knopf (`ZoomKnopf`)
    case 'team':
      return <Icon name="people" size={s} stroke={2} />;
    case 'anmerken':
      return zeichnen ? (
        <Icon name="check" size={s} stroke={2.6} />
      ) : (
        <Icon name="pencil" size={s} stroke={2.2} />
      );
  }
}

/**
 * **„Zoom zurücksetzen“ mit der Größe in Prozent** (28.12.2026) – vorn in der Leiste, blau. Hört selbst auf
 * `utils/zoomAnzeige`, damit beim Zoomen nur dieser Knopf neu gezeichnet wird.
 */
function ZoomKnopf({
  onClick,
  kompakt,
  breit,
}: {
  onClick: () => void;
  kompakt: boolean;
  breit: boolean;
}) {
  const prozent = `${useSyncExternalStore(zoomAbonnieren, zoomProzent)} %`;
  return (
    <span className={styles.zoom}>
      <KopfKnopf
        onClick={onClick}
        label={prozent}
        title={WERKZEUG_NAME.zoom}
        kurz={prozent}
        raster={kompakt}
        still={breit}
        wortAmHandy={!kompakt}
        symbol={<Icon name="zoom-reset" size={kompakt ? 21 : 17} stroke={2} />}
      />
    </span>
  );
}

/** „Live“ im Kopf (LK2) – nur, wenn in den Einstellungen an und die Person hier steuern darf. */
export interface BlattKopfLive {
  /** Stand bekannt? Vorher (und ohne Verbindung) bleibt der Punkt grau. */
  verbunden: boolean;
  an: boolean;
  onUmschalten: () => void;
  /** Beim Scrollen: „Live weiter: <nächster Punkt>“. `null` = gerade nicht (Band übernimmt, letzter Punkt). */
  weiter: { name: string; onClick: () => void } | null;
}

interface BlattKopfProps {
  kopf: BlattKopfAngaben;
  /** Die Lieder der Leiste – im Ablauf alle, aus der Liederliste das eine (Scheibe B2). */
  lieder: LeistenLied[];
  mitNummer: boolean;
  sichtbar: ReadonlySet<number>;
  /** Das gewählte Lied (Index im Ablauf) – darauf wirken Knöpfe und Lied-Menü. */
  gewaehlt: number;
  onLiedTipp: (idx: number) => void;
  /** Info des gewählten Lieds aus `deriveActiveSongView` – reine Daten, die Darstellung macht diese Komponente. */
  headInfo: HeadInfoPart[];
  /** Lied-Menü offen (für `aria-expanded`). */
  menuOpen: boolean;
  /** Lied-Menü oder eines seiner Fenster (Tonart, Kapo, Dateien …) offen. */
  liedFensterOffen: boolean;
  /** Welches Werkzeug-Fenster gerade offen ist – sein Knopf ist dann hellblau. */
  offenesWerkzeug: 'aussehen' | 'tempo' | 'team' | null;
  /** Es werden gerade fremde Notizen angesehen. */
  viewing: boolean;
  /** Statt der Akkorde wird ein hochgeladenes Dokument gezeigt. */
  showsDocument: boolean;
  canUseGlobalNotes: boolean;
  drawMode: boolean;
  /** Eine sichtbare Seite ist reingezoomt. */
  zoomed: boolean;
  /** Signal „Puls“ an? Dann schlägt der Punkt im Tempo-Knopf mit, solange der Klick läuft. */
  puls: boolean;
  /** Geltendes Tempo – das im Klick-Fenster eingestellte, sonst das des Lieds. `null` = keines. */
  tempo: number | null;
  /** Läuft der Klick? Hebt den Tempo-Knopf hervor. */
  tempoAktiv: boolean;
  onBack: () => void;
  /**
   * Die Werkzeuge. **Jeder Aufruf schaltet sein Fenster selbst um** – alle Fenster teilen sich ein Zustandsfeld
   * (`useChartOverlay`); ein Schließen hinterher setzte das gerade geöffnete sofort wieder zurück (05.08.2026).
   */
  onAppearance: () => void;
  onTempo: () => void;
  onResetZoom: () => void;
  onToggleTeamNotes: () => void;
  onToggleDraw: () => void;
  /**
   * Vollbild der ganzen App (nur Erweiterung, `useAppVollbild`). Ohne `onVollbild` kein Knopf – in der
   * Homescreen-App fehlt die ChurchTools-Leiste, die er verdecken könnte. Kein Werkzeug: Er steht ganz rechts.
   */
  vollbildAn?: boolean;
  onVollbild?: () => void;
  live?: BlattKopfLive;
  /** Der Ablauf von links (nur breit) – bei „Live“ oder mit „Ablauf im Liedblatt“. */
  onAblauf?: () => void;
  /** Meldet den gemessenen Aufbau – die Fußleiste richtet sich bei „Live“ danach. */
  onAufbau?: (aufbau: KopfAufbau) => void;
}

/**
 * **Die Kopfkarte des Liedblatts** (Scheibe B1+B2, Entwurf Variante B und Prototyp mit Alwin, 26.–28.10.2026) –
 * löst die Titel-Kapseln und runden Knöpfe ab (`ChartHeader`, Alwin: „eher wie eine eigenständige iPhone-App“).
 *
 * Eine weiße Karte wie „Events › Ablaufpläne“ in ChurchTools:
 * - **breit** (iPad quer und hochkant, Rechner): Titelzeile „← Ablauf · Termin · Vollbild“; darunter in EINER Zeile
 *   die Ablauf-Leiste (`AblaufLeiste`, scrollt) und rechts die beschrifteten Knöpfe.
 * - **kompakt** (Handy): keine Titelzeile – Zurück und Vollbild als Symbol neben der Leiste, die Knöpfe im Raster
 *   mit Kurzwort darunter.
 * - **flach** (Handy quer): alles in einer Zeile, die Knöpfe nur als Symbol.
 *
 * Welcher Aufbau gilt, sagt `kopfAufbau` (gemessene Breite und Höhe).
 *
 * Die Knöpfe wirken auf das **gewählte** Lied – im Querformat wählt man das andere über die Leiste (vorher hatte
 * jede Hälfte eigene Knöpfe, #421). Welche Knöpfe es gibt, sagt `verfuegbareWerkzeuge`.
 *
 * **Die Unterkante wird gemessen** (`--blatt-kopf-unten`): Die Karte ist je Größe verschieden hoch; darunter gehen
 * Lied-Menü, Aussehen und Tempo auf, und der Hinweis „Ablauf geändert“ hängt dort.
 */
export function BlattKopf({
  kopf,
  lieder,
  mitNummer,
  sichtbar,
  gewaehlt,
  onLiedTipp,
  headInfo,
  menuOpen,
  liedFensterOffen,
  offenesWerkzeug,
  viewing,
  showsDocument,
  canUseGlobalNotes,
  drawMode,
  zoomed,
  puls,
  tempo,
  tempoAktiv,
  onBack,
  onAppearance,
  onTempo,
  onResetZoom,
  onToggleTeamNotes,
  onToggleDraw,
  vollbildAn = false,
  onVollbild,
  live,
  onAblauf,
  onAufbau,
}: BlattKopfProps) {
  const kopfRef = useRef<HTMLDivElement>(null);

  // ── breit oder kompakt: laufend gemessen ──
  const [aufbau, setAufbau] = useState<KopfAufbau>('breit');
  const [knapp, setKnapp] = useState(false);
  useLayoutEffect(() => {
    const el = kopfRef.current;
    if (!el) return;
    const messen = () => {
      setAufbau(kopfAufbau({ breite: el.clientWidth, hoehe: window.innerHeight }));
      setKnapp(werkzeugeKnapp(el.clientWidth));
    };
    messen();
    window.addEventListener('resize', messen);
    const ro = typeof ResizeObserver === 'undefined' ? null : new ResizeObserver(messen);
    ro?.observe(el);
    return () => {
      window.removeEventListener('resize', messen);
      ro?.disconnect();
    };
  }, []);
  useLayoutEffect(() => {
    onAufbau?.(aufbau);
  }, [aufbau, onAufbau]);
  const kompakt = aufbau === 'kompakt';
  // Ohne Titelzeile (Zurück und Vollbild als Symbol in der Zeile der Leiste): kompakt und flach.
  const ohneTitelzeile = aufbau !== 'breit';
  const flach = aufbau === 'flach';
  // Variante A: Nur im breiten Aufbau – Trennlinie, Fläche unter den Werkzeugen und (am iPad hochkant) knappe Beschriftung.
  const breit = aufbau === 'breit';
  const werkzeugKnapp = breit && knapp;

  // ── Unterkante für die Fenster darunter: im Liedblatt (relativ) und für Schwebendes (Bildschirm) ──
  useLayoutEffect(() => {
    const el = kopfRef.current;
    if (!el) return;
    const wurzel = document.documentElement.style;
    const messen = () => {
      const r = el.getBoundingClientRect();
      const oben = (el.offsetParent as HTMLElement | null)?.getBoundingClientRect().top ?? 0;
      wurzel.setProperty('--blatt-kopf-unten', `${Math.round(r.bottom - oben)}px`);
      wurzel.setProperty('--blatt-kopf-unten-fix', `${Math.round(r.bottom)}px`);
    };
    messen();
    const ro = typeof ResizeObserver === 'undefined' ? null : new ResizeObserver(messen);
    ro?.observe(el);
    return () => {
      ro?.disconnect();
      wurzel.removeProperty('--blatt-kopf-unten');
      wurzel.removeProperty('--blatt-kopf-unten-fix');
    };
  }, []);

  /**
   * Tempo-Angabe. Als Funktion, weil sie an ZWEI Stellen gebraucht wird: im Teil, den das Lied mitbringt,
   * und – wenn das Lied gar keins hat – als eigener Teil für ein nur eingestelltes.
   */
  const tempoAnzeige = (bpm: number) => (
    <>
      <Icon name="metronome" size={14} stroke={1.9} className={styles.infoMetronom} />
      {bpm}
    </>
  );
  /**
   * Hat das Lied selbst ein Tempo? Wenn nicht, steht in `headInfo` kein Tempo-Teil – dann fehlte die Anzeige,
   * obwohl eins eingestellt war („Der Puls wird erst sichtbar, wenn ich in ChurchTools gespeichert habe.").
   */
  const hatEigenesTempo = headInfo.some((p) => p.art === 'bpm');
  const info =
    headInfo.length > 0 || tempo !== null ? (
      <span className={styles.info}>
        {headInfo.map((part, i) => (
          <span key={i} className={styles.infoTeil}>
            {i > 0 && <span className={styles.infoPunkt}>·</span>}
            {part.art === 'key' && <span className={styles.infoKey}>{part.text}</span>}
            {part.art === 'capo' && <span className={styles.infoCapo}>{part.text}</span>}
            {part.art === 'bpm' && tempoAnzeige(tempo ?? part.bpm)}
            {part.art === 'plain' && part.text}
          </span>
        ))}
        {!hatEigenesTempo && tempo !== null && (
          <span className={styles.infoTeil}>
            {headInfo.length > 0 && <span className={styles.infoPunkt}>·</span>}
            {tempoAnzeige(tempo)}
          </span>
        )}
      </span>
    ) : null;

  // ── Knöpfe ──
  const aktion: Record<WerkzeugId, () => void> = {
    aussehen: onAppearance,
    tempo: onTempo,
    zoom: onResetZoom,
    team: onToggleTeamNotes,
    anmerken: onToggleDraw,
  };
  // Der Pfeil an „Anmerken“ (Notizen von …): nicht beim Malen – dort sitzt der Knopf in der Mal-Leiste.
  const mitPfeil =
    !drawMode &&
    !viewing &&
    hatNotizenWahl({ zeigtDokument: showsDocument, teamNotizen: canUseGlobalNotes });
  const werkzeuge = verfuegbareWerkzeuge({
    zeigtDokument: showsDocument,
    ansehen: viewing,
    gezoomt: zoomed,
    teamNotizen: canUseGlobalNotes,
  });
  /** Beschriftung je Zustand: Beim Zeichnen und beim Ansehen fremder Notizen führt der Knopf wieder heraus. */
  const beschriftung = (id: WerkzeugId): { label: string; kurz: string } =>
    id === 'anmerken' && drawMode
      ? { label: 'Anmerken beenden', kurz: 'Fertig' }
      : id === 'team' && viewing
        ? { label: 'Zurück zu den eigenen Notizen', kurz: 'Eigene' }
        : { label: WERKZEUG_NAME[id], kurz: WERKZEUG_KURZ[id] };
  const liveKnopf = live && (
    <span className={styles.liveHuelle} onClick={fokusLoesen}>
      <KopfKnopf
        label="Live"
        title="Live mitschalten"
        symbol={<LivePunktZeichen an={live.an && live.verbunden} />}
        aktiv={live.an}
        onClick={live.onUmschalten}
        raster={kompakt}
        still={aufbau === 'breit' && !live.an}
        wortAmHandy={!kompakt}
        dataTour="live-knopf"
      />
    </span>
  );
  const liveWeiter = live?.weiter && (
    <span className={styles.liveWeiter} onClick={fokusLoesen} data-tour="live-weiter">
      <KopfKnopf
        label={`Live weiter: ${live.weiter.name}`}
        symbol={<Icon name="chev-right" size={18} stroke={2.2} />}
        symbolHinten
        gefahr
        wortAmHandy
        onClick={live.weiter.onClick}
      />
    </span>
  );
  const knoepfe = (
    <div
      className={
        kompakt
          ? styles.raster
          : breit
            ? `${styles.knoepfe} ${styles.knoepfeFlaeche}`
            : styles.knoepfe
      }
      style={
        kompakt
          ? {
              // „Anmerken“ samt Pfeil bekommt anderthalb Spalten.
              gridTemplateColumns: [
                ...werkzeuge.map((id) => (id === 'anmerken' && mitPfeil ? 1.5 : 1)),
                ...(live ? [1] : []),
              ]
                .map((f) => `minmax(0, ${f}fr)`)
                .join(' '),
            }
          : undefined
      }
      data-tour="chart-werkzeuge"
    >
      {werkzeuge.map((id, i) => {
        const { label, kurz } = beschriftung(id);
        // Der Tempo-Knopf zeigt die Zahl statt seines Worts (Entwurf); sein Name bleibt „Tempo“.
        const zahl = id === 'tempo' && tempo !== null ? String(tempo) : null;
        // Gruppen am iPad/Rechner: Zoom | Aussehen, Tempo | Anmerken.
        const trennstrich =
          breit && i > 0 && (werkzeuge[i - 1] === 'zoom' || id === 'anmerken') ? (
            <span className={styles.gruppenTrenner} aria-hidden="true" />
          ) : null;
        if (id === 'zoom')
          return <ZoomKnopf key={id} onClick={onResetZoom} kompakt={kompakt} breit={breit} />;
        const knopf = (
          <KopfKnopf
            onClick={aktion[id]}
            // Knapp (iPad hochkant) zeigt „Aussehen“ nur „Aa“ – der volle Name bleibt im Tooltip.
            label={zahl ?? label}
            title={label}
            kurz={zahl ?? kurz}
            raster={kompakt}
            // Werkzeuge einer Werkzeugzeile sind still (R2, B8) – am iPad/Rechner. Am Handy (kompakt, flach) behalten sie
            // ihren Rahmen: Das Handy quer ist breiter als die Grenze des Stylesheets, dort wäre ein stiller Knopf rahmenlos (R12).
            still={aufbau === 'breit'}
            nurSymbol={flach || (werkzeugKnapp && KNAPP_NUR_SYMBOL.includes(id))}
            symbol={werkzeugSymbol(id, drawMode, kompakt, puls)}
            zahl={zahl !== null && !kompakt && flach ? (tempo ?? undefined) : undefined}
            aktiv={
              (id === 'tempo' && tempoAktiv) ||
              (id === 'team' && viewing) ||
              (id === 'anmerken' && drawMode)
            }
            offen={offenesWerkzeug === id}
          />
        );
        return (
          <Fragment key={id}>
            {trennstrich}
            {id === 'anmerken' && mitPfeil ? (
              // Zwei Knöpfe, die wie einer aussehen: „Anmerken“ malt sofort, der Pfeil öffnet „Notizen von …“.
              <span className={styles.paar}>
                {knopf}
                <KopfKnopf
                  onClick={onToggleTeamNotes}
                  label={WERKZEUG_NAME.team}
                  nurSymbol
                  raster={kompakt}
                  still={breit}
                  menuOffen={offenesWerkzeug === 'team'}
                  offen={offenesWerkzeug === 'team'}
                  symbol={<Icon name="chev-down" size={kompakt ? 16 : 14} stroke={2.4} />}
                />
              </span>
            ) : (
              knopf
            )}
          </Fragment>
        );
      })}
      {kompakt && liveKnopf}
    </div>
  );

  /**
   * **Aussehen und Tempo öffnen unter IHREM Knopf.** Die Mitte wird gemessen und als Variable gesetzt (`.appMenu`); am
   * Rand begrenzt das CSS. Der Zeiger des Fensters (`WerkzeugFenster`) zeigt trotzdem auf die echte Knopfmitte
   * (`--werkzeug-zeiger`). Am Handy ist das Klick-Fenster so breit wie der Kopf. Neu gemessen wird auch bei
   * Größenänderung: Beim Drehen des iPads bleibt der Aufbau „breit“, der Knopf wandert trotzdem.
   * Gesucht wird über den Namen des Knopfs – derselbe, den Screenreader vorlesen.
   */
  useLayoutEffect(() => {
    const el = kopfRef.current;
    if (!el || !offenesWerkzeug) return;
    const wurzel = document.documentElement.style;
    const namen = [
      '--werkzeug-links',
      '--werkzeug-rechts',
      '--werkzeug-verschub',
      '--werkzeug-breite',
      '--werkzeug-zeiger',
    ];
    const messen = () => {
      const knopf = el.querySelector<HTMLElement>(`[title="${WERKZEUG_NAME[offenesWerkzeug]}"]`);
      if (!knopf) return;
      const r = knopf.getBoundingClientRect();
      const kopfRect = el.getBoundingClientRect();
      const mitte = r.left + r.width / 2 - kopfRect.left;
      const voll = offenesWerkzeug === 'tempo' && aufbau !== 'breit';
      // „Notizen von …“ ist eine schmale Liste (`.notizenFenster`) – mit den Maßen von „Aussehen“ zeigte die Spitze daneben.
      const breite = { tempo: 340, team: 300, aussehen: 320 }[offenesWerkzeug];
      const halb = offenesWerkzeug === 'aussehen' ? 180 : breite / 2 + 8;
      // Dieselbe Begrenzung wie im `clamp` darunter – daraus folgt, wie weit der Zeiger neben der Fenstermitte sitzt.
      const fensterMitte = Math.min(Math.max(mitte, halb), kopfRect.width - halb);
      const werte = voll
        ? ['0px', '0px', '0', 'auto', `${mitte}px`]
        : [
            `clamp(${halb}px, ${mitte}px, calc(100% - ${halb}px))`,
            'auto',
            '-50% 0',
            `${breite}px`,
            `calc(50% + ${mitte - fensterMitte}px)`,
          ];
      namen.forEach((n, i) => wurzel.setProperty(n, werte[i]));
    };
    messen();
    window.addEventListener('resize', messen);
    const ro = typeof ResizeObserver === 'undefined' ? null : new ResizeObserver(messen);
    ro?.observe(el);
    return () => {
      window.removeEventListener('resize', messen);
      ro?.disconnect();
      for (const n of namen) wurzel.removeProperty(n);
    };
  }, [offenesWerkzeug, aufbau]);

  const vollbild = onVollbild ? (
    <VollbildKopfKnopf an={vollbildAn} onClick={onVollbild} still={aufbau === 'breit'} />
  ) : null;
  const leiste = (
    <AblaufLeiste
      lieder={lieder}
      mitNummer={mitNummer}
      sichtbar={sichtbar}
      gewaehlt={gewaehlt}
      info={info}
      menuOffen={menuOpen}
      liedFensterOffen={liedFensterOffen}
      onTipp={onLiedTipp}
    />
  );

  return (
    <div
      className={`${styles.kopf}${ohneTitelzeile ? ' ' + styles.kopfKompakt : ''}${flach ? ' ' + styles.kopfFlach : ''}`}
      ref={kopfRef}
    >
      <div className={styles.karte}>
        {!ohneTitelzeile && (
          <div className={styles.titelZeile}>
            {onAblauf ? (
              <>
                {/* „Ablauf“ öffnet jetzt das Menü – der Weg zurück ist dann nur der Pfeil. */}
                <KopfKnopf
                  onClick={onBack}
                  label={`Zurück zu ${kopf.zurueckZiel}`}
                  nurSymbol
                  symbol={<Icon name="pfeil-links" size={17} stroke={2.2} />}
                />
                <KopfKnopf
                  onClick={onAblauf}
                  label="Ablauf"
                  title="Ablauf zeigen"
                  symbol={<Icon name="liste" size={17} stroke={2} />}
                  dataTour={live?.an ? 'live-ablauf' : undefined}
                />
              </>
            ) : (
              <KopfZurueck onClick={onBack} ziel={kopf.zurueckZiel} />
            )}
            <span className={styles.titel}>{kopf.titel}</span>
            {liveWeiter}
            {liveKnopf}
            {vollbild}
          </div>
        )}
        <div className={styles.zeile}>
          {ohneTitelzeile && (
            <KopfKnopf
              onClick={onBack}
              label={`Zurück zu ${kopf.zurueckZiel}`}
              nurSymbol
              symbol={<Icon name="pfeil-links" size={kompakt ? 20 : 17} stroke={2.2} />}
            />
          )}
          {leiste}
          {kompakt && vollbild}
          {breit && werkzeuge.length > 0 && (
            <span className={styles.werkzeugTrenner} aria-hidden="true" />
          )}
          {flach && liveWeiter}
          {knoepfe}
          {flach && liveKnopf}
          {flach && vollbild}
          {kompakt && liveWeiter}
        </div>
      </div>
    </div>
  );
}
