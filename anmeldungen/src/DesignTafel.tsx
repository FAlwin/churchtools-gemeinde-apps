import { useRef, useState, type ReactNode } from 'react';
import { Segment } from '@ui/bedienung/Segment';
import { Schalter } from '@ui/bedienung/Schalter';
import { ReiterLeiste, type Reiter } from '@ui/bedienung/ReiterLeiste';
import { TextKnopf } from '@ui/bedienung/TextKnopf';
import { SCHRIFT } from '@ui/anmeldeformular/daten';
import type { Gestaltung, GestaltungWerte, Schrift } from '@shared/anmeldung/formular';
import {
  FARBEN,
  MAX_ABSCHNITT_FARBEN,
  MAX_EIGENE_FARBEN,
  NEUTRALFARBEN,
  STANDARD_ABSCHNITT_FARBEN,
  VORLAGEN_GESTALTUNG,
  abschnittFarbenVon,
  geaendertSeitVorlage,
  kontrastVerhaeltnis,
  logoAnzeige,
  titelbildGross,
  vorlageVon,
  vorlageWechseln,
} from '@shared/anmeldung/gestaltung';
import { farbeSauber } from '@shared/anmeldung/farbFavoriten';
import { ctBasis } from '@ui/ct/basis';
import { LogoAuswahl } from './LogoAuswahl';
import type { Favoriten } from './farbFavoriten';
import k from './Baukasten.module.scss';

/**
 * **Die Leiste „Design“** (A5, Entwurf v3 vom 13.10.2026 – Alwin: „gefällt mir sehr gut, gerne so umsetzen“).
 * Eine Vorlage ist nur der Startpunkt; darunter ist jede Einstellung einzeln änderbar. Oben steht, was seit
 * dem Startpunkt geändert wurde.
 */

/**
 * **Sechs Reiter statt elf Gruppen untereinander** (B1, E89/E90, Entwurf „C · Reiter“): Start · Aufbau · Kopf · Farben ·
 * Schrift · Felder. Der gewählte Reiter lebt nur in der Tafel (kein Speichern); beim Öffnen steht „Start“.
 */
type DesignReiter = 'start' | 'aufbau' | 'kopf' | 'farben' | 'schrift' | 'felder';
const REITER: Reiter<DesignReiter>[] = [
  { id: 'start', label: 'Start', icon: 'dokument' },
  { id: 'aufbau', label: 'Aufbau', icon: 'dokument' },
  { id: 'kopf', label: 'Kopf', icon: 'dokument' },
  { id: 'farben', label: 'Farben', icon: 'dokument' },
  { id: 'schrift', label: 'Schrift', icon: 'dokument' },
  { id: 'felder', label: 'Felder', icon: 'dokument' },
];

const NAMEN: Record<keyof GestaltungWerte, string> = {
  aufbau: 'Aufbau',
  kopfHoehe: 'Kopfhöhe',
  kopfAusrichtung: 'Ausrichtung',
  hintergrund: 'Hintergrund',
  muster: 'Muster',
  musterfarbe: 'Musterfarbe',
  farbe: 'Hauptfarbe',
  seitenfarbe: 'Seitenfarbe',
  kartenfarbe: 'Formularfarbe',
  schriftfarbe: 'Schriftfarbe',
  kopfSchrift: 'Überschriften',
  textSchrift: 'Text',
  gross: 'Schriftgröße',
  ecken: 'Ecken',
  schatten: 'Schatten',
  rahmen: 'Rahmen',
  bunt: 'bunte Abschnitte',
  feldstil: 'Eingabefelder',
  knoepfe: 'Knopf',
  knopfVoll: 'Knopfbreite',
};

/** Was der Reiter „Farben“ einfärbt: erst die Rolle antippen, dann die Farbe (B2, E92). */
type FarbRolle = 'farbe' | 'seitenfarbe' | 'kartenfarbe' | 'schriftfarbe' | 'musterfarbe';
const ROLLEN: [FarbRolle, string][] = [
  ['farbe', 'Haupt'],
  ['seitenfarbe', 'Seite'],
  ['kartenfarbe', 'Formular'],
  ['schriftfarbe', 'Schrift'],
  ['musterfarbe', 'Muster'],
];
/** Schrift auf dem Formular: darunter wird gewarnt (WCAG AA für normalen Text). */
const MIN_KONTRAST_SCHRIFT = 4.5;

const SCHRIFTEN: [Schrift, string][] = [
  ['standard', 'Standard'],
  ['rund', 'Rund'],
  ['serif', 'Serifen'],
  ['klassisch', 'Klassisch'],
  ['lesbar', 'Lesbar'],
];

const MUSTER: [Gestaltung['muster'], string][] = [
  ['punkte', 'Punkte'],
  ['konfetti', 'Konfetti'],
  ['sterne', 'Sterne'],
  ['wellen', 'Wellen'],
  ['raster', 'Raster'],
];

const AUFBAU: [Gestaltung['aufbau'], string, string][] = [
  ['kopfband', 'Kopfband', 'Farbe oder Bild oben'],
  ['seite', 'Bild über alles', 'Formular schwebt darauf'],
  ['geteilt', 'Zweigeteilt', 'Kopf links'],
  ['karte', 'Karte', 'Einladung in der Mitte'],
];

/** Kleines Vorschaubild eines Aufbaus – nur Andeutungen, das Formular links zeigt die Wahl sofort. */
function Mini({
  w,
}: {
  w: Pick<GestaltungWerte, 'aufbau' | 'farbe' | 'seitenfarbe' | 'kartenfarbe'>;
}) {
  const karte = { background: w.kartenfarbe, borderRadius: 3 };
  return (
    <span className={k.mini} style={{ background: w.seitenfarbe }}>
      {w.aufbau === 'kopfband' && (
        <>
          <i style={{ left: 0, right: 0, top: 0, height: 20, background: w.farbe }} />
          <i style={{ left: '18%', right: '18%', top: 14, bottom: 5, ...karte }} />
        </>
      )}
      {w.aufbau === 'seite' && (
        <>
          <i
            style={{
              inset: 0,
              background: 'linear-gradient(#4c6fa3,#f3c58a 58%,#3f5a64 59%,#1e3328)',
            }}
          />
          <i style={{ left: '22%', right: '22%', top: 10, bottom: 5, ...karte, opacity: 0.9 }} />
        </>
      )}
      {w.aufbau === 'geteilt' && (
        <>
          <i style={{ left: 0, top: 0, bottom: 0, width: '38%', background: w.farbe }} />
          <i style={{ left: '46%', right: '8%', top: 8, bottom: 5, ...karte }} />
        </>
      )}
      {w.aufbau === 'karte' && (
        <i
          style={{
            left: '26%',
            right: '26%',
            top: 6,
            bottom: 6,
            ...karte,
            outline: `1px solid ${w.farbe}`,
            outlineOffset: -3,
          }}
        />
      )}
    </span>
  );
}

function Gruppe({ titel, children }: { titel: string; children: ReactNode }) {
  return (
    <>
      <h3 className={k.gruppe}>{titel}</h3>
      {children}
    </>
  );
}

function SchalterZeile({ name, an, onKlick }: { name: string; an: boolean; onKlick: () => void }) {
  return (
    <button type="button" className={k.schalterZeile} aria-pressed={an} onClick={onKlick}>
      {name}
      <Schalter an={an} />
    </button>
  );
}

export function DesignTafel({
  gestaltung: g,
  onGestaltung,
  ctLogo,
  veranstaltungId,
  favoriten,
  onMerken,
}: {
  gestaltung: Gestaltung;
  onGestaltung: (g: Gestaltung) => void;
  veranstaltungId: number;
  /** Das Gemeindelogo aus ChurchTools (`undefined` = wird noch geladen, `null` = keins hinterlegt). */
  ctLogo: string | null | undefined;
  /** Die Lieblingsfarben des Teams (B3): lädt noch, nicht lesbar (dann ist das Merken aus) oder bereit. */
  favoriten: Favoriten;
  /** Eine Farbe fürs Team merken (`true`) oder nicht mehr merken; wirft mit einer Meldung zum Anzeigen. */
  onMerken: (hex: string, merken: boolean) => Promise<void>;
}) {
  const setze = <K extends keyof Gestaltung>(feld: K, wert: Gestaltung[K]) =>
    onGestaltung({ ...g, [feld]: wert });
  const geaendert = geaendertSeitVorlage(g);
  // „Eigenes“ angetippt, aber noch keins gewählt: Auswahl zeigen, das Formular bleibt, wie es ist.
  const [eigenOffen, setEigenOffen] = useState(false);
  const eigenesZeigen = g.logo === 'eigen' || eigenOffen;
  // Reiter „Farben“: gewählte Rolle, eigene Farben dieser Sitzung, letzte Farbe des offenen Wählers; die Lieblingsfarben
  // des Teams (B3) kommen von außen und stehen in „Deine Farben“ vorn.
  const [merkenLaeuft, setMerkenLaeuft] = useState(false);
  const [merkenHinweis, setMerkenHinweis] = useState<string | null>(null);
  const [rolle, setRolle] = useState<string>('farbe');
  const [eigene, setEigene] = useState<string[]>([]);
  const zuletzt = useRef<string | null>(null);
  // „Abschnitte bunt“ (B4d): hinter den festen Rollen je Farbe der Reihe eine Rolle „Abschnitt n“.
  const abschnitte = g.bunt ? abschnittFarbenVon(g) : [];
  const rollen: [string, string][] = [
    ...ROLLEN.filter(([id]) => id !== 'musterfarbe' || g.hintergrund === 'muster'),
    ...abschnitte.map((_, i): [string, string] => [`abschnitt-${i}`, `Abschnitt ${i + 1}`]),
  ];
  const aktRolle = rollen.some(([id]) => id === rolle) ? rolle : 'farbe';
  const aktAbschnitt = aktRolle.startsWith('abschnitt-') ? Number(aktRolle.slice(10)) : -1;
  const farbeVon = (id: string) =>
    id.startsWith('abschnitt-') ? abschnitte[Number(id.slice(10))] : g[id as FarbRolle];
  const aktFarbe = farbeVon(aktRolle);
  /** Die gewählte Rolle einfärben; bei einem Abschnitt wird die ganze Reihe geschrieben (erste Änderung = Standardreihe + Änderung). */
  const faerbe = (hex: string) =>
    aktAbschnitt >= 0
      ? onGestaltung({
          ...g,
          abschnittFarben: abschnitte.map((x, i) => (i === aktAbschnitt ? hex : x)),
        })
      : setze(aktRolle as FarbRolle, hex);
  const farbePlus = () =>
    onGestaltung({
      ...g,
      abschnittFarben: [
        ...abschnitte,
        STANDARD_ABSCHNITT_FARBEN[abschnitte.length % STANDARD_ABSCHNITT_FARBEN.length],
      ],
    });
  const farbeMinus = () => {
    if (aktAbschnitt === abschnitte.length - 1) setRolle('farbe');
    onGestaltung({ ...g, abschnittFarben: abschnitte.slice(0, -1) });
  };
  const lieblinge = favoriten.art === 'bereit' ? favoriten.farben : [];
  const sitzungsFarben = eigene.filter((h) => !lieblinge.includes(h));
  const aktSauber = farbeSauber(aktFarbe);
  const gemerkt = aktSauber !== null && lieblinge.includes(aktSauber);
  const merkenMoeglich = favoriten.art === 'bereit' && aktSauber !== null && !merkenLaeuft;
  const merkenUmschalten = () => {
    if (aktSauber === null) return;
    setMerkenLaeuft(true);
    setMerkenHinweis(null);
    onMerken(aktSauber, !gemerkt)
      .catch((e: unknown) =>
        setMerkenHinweis(
          e instanceof Error && e.message
            ? e.message
            : 'Merken hat nicht geklappt – bitte später noch einmal.',
        ),
      )
      .finally(() => setMerkenLaeuft(false));
  };
  const eigeneWaehlen = (hex: string) => {
    faerbe(hex);
    const h = hex.toLowerCase();
    if ([...FARBEN, ...NEUTRALFARBEN].some(([x]) => x === h)) return;
    // Zieht man im Wähler, kommt jede Zwischenfarbe an – die ersetzt die vorige, statt die Liste zu füllen.
    const vorige = zuletzt.current; // jetzt lesen: der Updater läuft erst beim nächsten Rendern
    setEigene((alt) =>
      [h, ...alt.filter((x) => x !== h && x !== vorige)].slice(0, MAX_EIGENE_FARBEN),
    );
    zuletzt.current = h;
  };
  // EIN Knopf für beides (Rolle mit Wort, Farbpunkt ohne): gleiche Form, gleicher Pressed-Zustand.
  const farbKnopf = (
    id: string,
    hex: string,
    pressed: boolean,
    onKlick: () => void,
    name: string,
    wort?: string,
    stern?: boolean,
  ) => (
    <button
      key={id}
      type="button"
      className={wort ? k.rolle : k.farbe}
      aria-label={wort ? undefined : name}
      aria-pressed={pressed}
      style={wort ? undefined : { background: hex }}
      onClick={onKlick}
    >
      {wort && <span className={k.rollenPunkt} style={{ background: hex }} />}
      {wort}
      {stern && (
        <span className={k.stern} aria-hidden="true">
          ★
        </span>
      )}
    </button>
  );
  const punkt = (hex: string, name: string) =>
    farbKnopf(hex, hex, aktFarbe.toLowerCase() === hex, () => faerbe(hex), name);

  const schriftSchwer = kontrastVerhaeltnis(g.schriftfarbe, g.kartenfarbe) < MIN_KONTRAST_SCHRIFT;

  const [reiter, setReiter] = useState<DesignReiter>('start');

  return (
    <div className={k.tafel}>
      <ReiterLeiste
        oben
        flach
        name="Bereiche des Designs"
        aktiv={reiter}
        onWechsel={setReiter}
        reiter={REITER}
      />
      {reiter === 'start' && (
        <>
          <Gruppe titel="Startpunkt">
            <div className={k.vorlagen}>
              {VORLAGEN_GESTALTUNG.map((x) => (
                <button
                  key={x.id}
                  type="button"
                  className={k.vorlage}
                  aria-pressed={x.id === g.vorlage}
                  onClick={() => onGestaltung(vorlageWechseln(g, x.id))}
                >
                  <Mini w={x.werte} />
                  <b>{x.name}</b>
                  <small>{x.hinweis}</small>
                </button>
              ))}
            </div>
            <p className={k.startpunkt}>
              Start: {vorlageVon(g.vorlage).name} · seitdem geändert:{' '}
              {geaendert.length ? geaendert.map((x) => NAMEN[x]).join(', ') : 'nichts'}
            </p>
          </Gruppe>
        </>
      )}
      {reiter === 'aufbau' && (
        <>
          <Gruppe titel="Aufbau">
            <div className={k.vorlagen}>
              {AUFBAU.map(([id, name, hinweis]) => (
                <button
                  key={id}
                  type="button"
                  className={k.vorlage}
                  aria-pressed={g.aufbau === id}
                  onClick={() => setze('aufbau', id)}
                >
                  <Mini w={{ ...g, aufbau: id }} />
                  <b>{name}</b>
                  <small>{hinweis}</small>
                </button>
              ))}
            </div>
          </Gruppe>

          <Gruppe titel="Breite des Formulars">
            <Segment
              ariaLabel="Breite des Formulars"
              value={g.breite}
              onChange={(v) => setze('breite', v)}
              options={[
                { value: 'schmal', label: 'Schmal' },
                { value: 'normal', label: 'Normal' },
                { value: 'breit', label: 'Breit' },
              ]}
            />
          </Gruppe>
        </>
      )}
      {reiter === 'kopf' && (
        <>
          <Gruppe titel="Kopf">
            {g.aufbau === 'karte' ? (
              <p className={k.klein}>Bei „Karte“ steht der Titel in der Karte – keine Kopfhöhe.</p>
            ) : (
              <>
                {g.aufbau === 'geteilt' && <span className={k.klein}>Höhe des Kopfs am Handy</span>}
                <Segment
                  ariaLabel={g.aufbau === 'geteilt' ? 'Höhe des Kopfs am Handy' : 'Kopfhöhe'}
                  value={g.kopfHoehe}
                  onChange={(v) => setze('kopfHoehe', v)}
                  options={[
                    { value: 'klein', label: 'Klein' },
                    { value: 'mittel', label: 'Mittel' },
                    { value: 'gross', label: 'Groß' },
                  ]}
                />
                {g.aufbau === 'geteilt' && (
                  <p className={k.klein}>Am Computer füllt der Kopf die linke Spalte.</p>
                )}
              </>
            )}
            <Segment
              ariaLabel="Ausrichtung im Kopf"
              value={g.kopfAusrichtung}
              onChange={(v) => setze('kopfAusrichtung', v)}
              options={[
                { value: 'links', label: 'Links' },
                { value: 'mitte', label: 'Mitte' },
              ]}
            />
          </Gruppe>

          <Gruppe titel="Logo">
            <div className={k.logoWahl}>
              <button
                type="button"
                className={k.vorlage}
                aria-pressed={g.logo === 'ct' && !eigenOffen}
                disabled={ctLogo === null}
                onClick={() => {
                  setEigenOffen(false);
                  onGestaltung({ ...g, logo: 'ct', logoUrl: ctLogo ?? g.logoUrl });
                }}
              >
                {ctLogo ? (
                  <img src={titelbildGross(ctLogo, 120)} alt="" />
                ) : (
                  <span className={k.leerLogo}>?</span>
                )}
                <b>Gemeindelogo</b>
                <small>{ctLogo === null ? 'in ChurchTools keins' : 'aus ChurchTools'}</small>
              </button>
              <button
                type="button"
                className={k.vorlage}
                aria-pressed={eigenesZeigen}
                onClick={() => setEigenOffen(true)}
              >
                {g.logo === 'eigen' && logoAnzeige(g, ctBasis()) ? (
                  <img src={titelbildGross(logoAnzeige(g, ctBasis())!, 120)} alt="" />
                ) : (
                  <span className={k.leerLogo}>+</span>
                )}
                <b>Eigenes</b>
                <small>hochladen</small>
              </button>
              <button
                type="button"
                className={k.vorlage}
                aria-pressed={g.logo === 'keins'}
                onClick={() => {
                  setEigenOffen(false);
                  setze('logo', 'keins');
                }}
              >
                <span className={k.leerLogo}>–</span>
                <b>Kein Logo</b>
                <small>&nbsp;</small>
              </button>
            </div>
            {eigenesZeigen && (
              <LogoAuswahl
                veranstaltungId={veranstaltungId}
                gewaehlt={g.logo === 'eigen' ? logoAnzeige(g, ctBasis()) : null}
                onWaehlen={(url) => onGestaltung({ ...g, logo: 'eigen', logoUrl: url })}
                onEntfernt={(url) => {
                  if (g.logoUrl === url) onGestaltung({ ...g, logo: 'keins', logoUrl: null });
                }}
              />
            )}
            {g.logo !== 'keins' && (
              <Segment
                ariaLabel="Platz des Logos"
                value={g.logoOrt}
                onChange={(v) => setze('logoOrt', v)}
                options={[
                  { value: 'oben', label: 'Oben in der Mitte' },
                  { value: 'links', label: 'Links neben dem Titel' },
                ]}
              />
            )}
          </Gruppe>
        </>
      )}
      {reiter === 'farben' && (
        <>
          <Gruppe titel="Was einfärben?">
            <div className={k.rollen} role="group" aria-label="Was einfärben?">
              {rollen.map(([id, name]) =>
                farbKnopf(id, farbeVon(id), aktRolle === id, () => setRolle(id), name, name),
              )}
              {g.bunt && (
                <>
                  <TextKnopf
                    kompakt
                    disabled={abschnitte.length >= MAX_ABSCHNITT_FARBEN}
                    onClick={farbePlus}
                  >
                    + Farbe
                  </TextKnopf>
                  <TextKnopf kompakt disabled={abschnitte.length <= 1} onClick={farbeMinus}>
                    – Farbe
                  </TextKnopf>
                </>
              )}
            </div>
          </Gruppe>

          <Gruppe titel="Grundfarben">
            <div className={k.farben} role="group" aria-label="Grundfarben">
              {FARBEN.map(([hex, name]) => punkt(hex, name))}
              <span className={k.trenn} aria-hidden="true" />
              {NEUTRALFARBEN.map(([hex, name]) => punkt(hex, name))}
            </div>
          </Gruppe>

          <Gruppe titel="Deine Farben">
            <div className={k.farben} role="group" aria-label="Deine Farben">
              {lieblinge.map((hex) =>
                farbKnopf(
                  hex,
                  hex,
                  aktFarbe.toLowerCase() === hex,
                  () => faerbe(hex),
                  `Lieblingsfarbe ${hex}`,
                  undefined,
                  true,
                ),
              )}
              {sitzungsFarben.map((hex) => punkt(hex, `Eigene Farbe ${hex}`))}
              <label className={`${k.farbe} ${k.farbePlus}`} title="Eigene Farbe wählen">
                +
                <input
                  type="color"
                  className={k.farbeWaehler}
                  value={aktFarbe}
                  aria-label="Eigene Farbe wählen"
                  onChange={(e) => eigeneWaehlen(e.target.value)}
                  onBlur={() => {
                    zuletzt.current = null;
                  }}
                />
              </label>
              <TextKnopf
                kompakt
                disabled={!merkenMoeglich}
                titel="Die Farbe der gewählten Rolle fürs ganze Team merken"
                ariaLabel="Farbe der gewählten Rolle fürs ganze Team merken"
                ariaPressed={gemerkt}
                onClick={merkenUmschalten}
              >
                {gemerkt ? '★ gemerkt' : '☆ merken'}
              </TextKnopf>
            </div>
            {favoriten.art === 'fehler' && (
              <p className={k.klein} role="status">
                Gemerkte Farben konnten nicht geladen werden.
              </p>
            )}
            {merkenHinweis && (
              <p className={k.klein} role="status">
                {merkenHinweis}
              </p>
            )}
            {schriftSchwer && (
              <p className={k.klein}>
                Schrift auf Formular ist schwer lesbar – dunkler oder heller wählen.
              </p>
            )}
          </Gruppe>

          <Gruppe titel="Hintergrund der Seite">
            <Segment
              ariaLabel="Hintergrund der Seite"
              value={g.hintergrund}
              onChange={(v) => setze('hintergrund', v)}
              options={[
                { value: 'farbe', label: 'Farbe' },
                { value: 'muster', label: 'Muster' },
                { value: 'bild', label: 'Titelbild' },
              ]}
            />
            {g.hintergrund === 'muster' && (
              <div className={k.musterWahl}>
                {MUSTER.map(([id, name]) => (
                  <button
                    key={id}
                    type="button"
                    className={k.vorlage}
                    aria-pressed={g.muster === id}
                    onClick={() => setze('muster', id)}
                  >
                    <span className={`${k.mini} ${k[`muster-${id}`]}`} />
                    <b>{name}</b>
                  </button>
                ))}
              </div>
            )}
            {g.hintergrund === 'bild' && (
              <p className={k.klein}>
                Das Titelbild liegt hinter dem ganzen Formular (oben im Bild änderbar).
              </p>
            )}
          </Gruppe>

          <SchalterZeile
            name="Abschnitte bunt (je eine Farbe)"
            an={g.bunt}
            onKlick={() => setze('bunt', !g.bunt)}
          />
        </>
      )}
      {reiter === 'schrift' && (
        <>
          <Gruppe titel="Schrift">
            {(
              [
                ['kopfSchrift', 'Überschriften'],
                ['textSchrift', 'Text'],
              ] as const
            ).map(([feld, name]) => (
              <div key={feld} className={k.schriftZeile}>
                <span>{name}</span>
                <div className={k.schriften} role="group" aria-label={`Schrift: ${name}`}>
                  {SCHRIFTEN.map(([id, label]) => (
                    <button
                      key={id}
                      type="button"
                      className={k.schrift}
                      aria-pressed={g[feld] === id}
                      style={{ fontFamily: SCHRIFT[id] }}
                      onClick={() => setze(feld, id)}
                    >
                      {label}
                    </button>
                  ))}
                </div>
              </div>
            ))}
            <SchalterZeile
              name="Größere Schrift"
              an={g.gross}
              onKlick={() => setze('gross', !g.gross)}
            />
            <p className={k.klein}>
              Nur Schriften, die jedes Gerät schon hat – nichts wird von Google geladen.
            </p>
          </Gruppe>
        </>
      )}
      {reiter === 'felder' && (
        <>
          <Gruppe titel="Abschnitte">
            <Segment
              ariaLabel="Ecken"
              value={g.ecken}
              onChange={(v) => setze('ecken', v)}
              options={[
                { value: 'eckig', label: 'Eckig' },
                { value: 'rund', label: 'Rund' },
                { value: 'sehrrund', label: 'Sehr rund' },
              ]}
            />
            <SchalterZeile
              name="Schatten"
              an={g.schatten}
              onKlick={() => setze('schatten', !g.schatten)}
            />
            <SchalterZeile name="Rahmen" an={g.rahmen} onKlick={() => setze('rahmen', !g.rahmen)} />
          </Gruppe>

          <Gruppe titel="Eingabefelder">
            <Segment
              ariaLabel="Eingabefelder"
              value={g.feldstil}
              onChange={(v) => setze('feldstil', v)}
              options={[
                { value: 'kasten', label: 'Kasten' },
                { value: 'linie', label: 'Linie' },
                { value: 'gefuellt', label: 'Gefüllt' },
              ]}
            />
          </Gruppe>

          <Gruppe titel="Knopf „Anmelden“">
            <Segment
              ariaLabel="Knopf"
              value={g.knoepfe}
              onChange={(v) => setze('knoepfe', v)}
              options={[
                { value: 'eckig', label: 'Eckig' },
                { value: 'leicht', label: 'Leicht rund' },
                { value: 'rund', label: 'Rund' },
              ]}
            />
            <SchalterZeile
              name="Volle Breite"
              an={g.knopfVoll}
              onKlick={() => setze('knopfVoll', !g.knopfVoll)}
            />
          </Gruppe>
        </>
      )}
    </div>
  );
}
