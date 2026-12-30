import { useState, type CSSProperties } from 'react';
import type { ChordProSection, SetlistSong } from '@shared/types/index';
import { parseLine } from '@shared/lieder/chordpro';
import { transposeChord } from '@shared/lieder/transpose';
import { Sheet } from '@ui/fenster/Sheet';
import { FensterKnopf } from '@ui/fenster/FensterKnopf';
import { Segment } from '@ui/bedienung/Segment';
import { ZahlWahl } from '@ui/bedienung/ZahlWahl';
import { ZeilenKnopf } from '@ui/bedienung/ZeilenKnopf';
import { Icon } from '@ui/icons/icons';
import { BlattFarbWahl } from '@ui/lied/BlattFarbWahl';
import { farbeCss } from '@ui/lied/blattFarben';
import { chartHead, kopfAngaben } from '@ui/lied/chordPdf';
import {
  FARB_VORGABE,
  GROESSE_MAX,
  GROESSE_MIN,
  TEXT_ARTEN,
  farbeSetzen,
  gezeigteFarbe,
  gezeigteGroesse,
  groessenSchritt,
  groesseSetzen,
  hatEigenenWert,
  hatWerte,
  zeigenSetzen,
  type AugenArt,
  type StilWerte,
  type TextArt,
} from '@ui/lied/blattStil';
import { useBlatt } from '../hooks/useBlatt';
import { useEigeneFarben } from '../hooks/useEigeneFarben';
import { useStilStand } from '../hooks/useStilStand';
import { FONT_MAX, FONT_MIN, stepFontSize, type SongSettings } from '../utils/chartSettings';
import { pdfOptionsForSong } from '../utils/chartPdfOptions';
import { setEigeneFarben } from '../utils/eigeneFarben';
import {
  eigeneWerteEntfernen,
  fuerAlleUebernehmen,
  liedHatEigenes,
  setStilKonto,
  setStilLied,
  stilKonto,
} from '../utils/blattStil';
import { liedStart, setLiedStart } from '../utils/standardAnsicht';
import styles from './GroessenFarbenFenster.module.scss';

type Gilt = 'lied' | 'alle';

const GILT: { value: Gilt; label: string }[] = [
  { value: 'lied', label: 'Dieses Lied' },
  { value: 'alle', label: 'Alle Lieder' },
];

/** Vorschau: A−/A+-Einheit → Pixel (Text 20 → 16 px), damit das Stück Blatt ins Fenster passt. */
const VORSCHAU_PX = 0.8;

/** Verschiebt etwas an diesen Werten den Umbruch (Größen, Augen)? Farben allein nicht. */
const verschiebtUmbruch = (w: StilWerte): boolean => hatWerte({ ...w, farben: undefined });

const istAugenArt = (art: TextArt): art is AugenArt => art === 'angaben' || art === 'teil';

/**
 * **„Größen und Farben“** (OS4, Entwurf `os4-groessen-farben-v1`, Variante A – Alwin 22.12.2026): aus dem Menü
 * „Aussehen“. Oben „Dieses Lied | Alle Lieder“ und eine Vorschau aus dem offenen Lied, darunter je Textart eine Zeile mit
 * − Größe +, Farbpunkt (die Palette klappt unter der Zeile auf) und – bei Angaben, Teil-Überschrift und Akkorden – dem
 * Auge.
 *
 *  - **Text** ist A−/A+ (`fontSize` des Lieds); „Alle Lieder“ setzt die Größe für Lieder ohne eigene.
 *  - Die übrigen Größen sind Abstände zum Text – A−/A+ macht weiter alles zusammen größer oder kleiner.
 *  - **Akkorde aus** = das heutige „Nur Text“ (kein zweiter Schalter): für dieses Lied die Anzeige des Lieds, für alle
 *    Lieder „Lieder öffnen mit: Nur Text“.
 *  - Ein eigener Wert des Lieds bleibt stehen, wenn „Alle Lieder“ sich ändert (blauer Punkt), bis „Eigene Werte dieses
 *    Lieds entfernen“. Bei „Alle Lieder“ zeigt das Fenster nur die Werte für alle.
 *
 * Jede Änderung läuft über `onSetting` bzw. `onStilAendern`: Das Blatt macht vorher die Notizen fest (OSN) und liest
 * danach die Einstellungen neu.
 */
export function GroessenFarbenFenster({
  song,
  set,
  sections,
  onSetting,
  onStilAendern,
  onClose,
  zurueck,
}: {
  song: SetlistSong;
  /** Die Einstellungen des Lieds (Schrift, Nur Text, `stil` = Lied vor „Alle Lieder“). */
  set: SongSettings;
  /** Die Teile der gewählten Version – für die Vorschau. */
  sections: ChordProSection[];
  /** Eine Einstellung des Lieds ändern (Schrift, Nur Text) – das Blatt macht dabei die Notizen fest. */
  onSetting: (patch: Partial<SongSettings>) => void;
  /**
   * Stil oder Vorgabe ändern: Notizen festmachen (`fuerAlle`: in jedem Lied des offenen Hefts), `aendern()` ausführen,
   * Einstellungen neu lesen.
   */
  onStilAendern: (aendern: () => void, fuerAlle?: boolean) => void;
  onClose: () => void;
  /** „‹“ – zurück zum Menü „Aussehen“. */
  zurueck?: () => void;
}) {
  useStilStand(); // neu zeichnen, wenn sich ein Wert oder eine eigene Farbe ändert
  const { dunkel } = useBlatt();
  const eigene = useEigeneFarben();
  const [gilt, setGilt] = useState<Gilt>('lied');
  const [offen, setOffen] = useState<TextArt | null>(null);
  /** In „Alle Lieder“ wurde etwas geändert, das den Umbruch verschiebt – festgemacht wird nur, was offen ist (OSN). */
  const [umbruchFuerAlle, setUmbruchFuerAlle] = useState(false);
  const songId = song.id;
  const versionKey = set.versionKey;
  const liedEigen = liedHatEigenes(songId, versionKey);
  const lied = liedEigen.stil;
  const konto = stilKonto();
  const alleNurText = liedStart() === 'text';
  /** Akkorde lassen sich für das Lied nur abschalten, wenn es Akkorde zeigt (kein Dokument). */
  const mitAkkorden = set.viewSource === 'chords';

  // Was das Fenster zeigt: bei „Dieses Lied“ das, was für das Lied gilt; bei „Alle Lieder“ nur die Werte für alle.
  const w: StilWerte = gilt === 'lied' ? set.stil : konto;
  const schrift = gilt === 'lied' ? set.fontSize : (konto.text ?? 20);
  const akkordeAn = gilt === 'lied' ? !set.lyricsOnly : !alleNurText;
  const farbe = (art: TextArt) => gezeigteFarbe(art, w, eigene);
  const zeigt = (art: TextArt) =>
    art === 'akkorde' ? akkordeAn : istAugenArt(art) ? w.zeigen?.[art] !== false : true;
  const groesse = (art: TextArt) => gezeigteGroesse(art, schrift, w);

  /** Den Stil des gewählten Bereichs ändern. `satz`: verschiebt den Umbruch (Größe, Auge). */
  const stilAendern = (neu: (alt: StilWerte) => StilWerte, satz: boolean) => {
    const alt = gilt === 'lied' ? lied : konto;
    // Derselbe Wert noch einmal (Farbe, Größe am Anschlag): nichts festmachen, nichts schreiben.
    if (JSON.stringify(neu(alt)) === JSON.stringify(alt)) return;
    if (satz && gilt === 'alle') setUmbruchFuerAlle(true);
    onStilAendern(
      () => {
        if (gilt === 'lied') setStilLied(songId, versionKey, neu(lied));
        else setStilKonto(neu(konto));
      },
      satz && gilt === 'alle',
    );
  };

  const farbeWaehlen = (art: TextArt, kennung: string) =>
    stilAendern((alt) => farbeSetzen(alt, art, kennung, gilt), false);

  const groesseAendern = (art: TextArt, richtung: 1 | -1) => {
    if (art === 'text') {
      if (gilt === 'lied') onSetting({ fontSize: stepFontSize(set.fontSize, richtung) });
      else stilAendern((alt) => ({ ...alt, text: stepFontSize(schrift, richtung) }), true);
      return;
    }
    // Der Abstand rechnet von der Schrift des Bereichs – im Lied von dessen A−/A+, für alle von deren Vorgabe.
    stilAendern((alt) => groesseSetzen(alt, art, groessenSchritt(art, schrift, w, richtung)), true);
  };

  const augeUmschalten = (art: TextArt) => {
    const an = !zeigt(art);
    if (art === 'akkorde') {
      if (gilt === 'lied') onSetting({ lyricsOnly: !an });
      else {
        setUmbruchFuerAlle(true);
        onStilAendern(() => setLiedStart(an ? 'akkorde' : 'text'), true);
      }
      return;
    }
    if (istAugenArt(art)) stilAendern((alt) => zeigenSetzen(alt, art, an, gilt), true);
  };

  /** Der blaue Punkt bei „Alle Lieder“: Hier gilt für dieses Lied ein eigener Wert. */
  const liedHatHier = (art: TextArt) =>
    hatEigenenWert(lied, art) ||
    (art === 'text' && liedEigen.schrift) ||
    (art === 'akkorde' && liedEigen.nurText);
  const liedHatEtwas = hatWerte(lied) || liedEigen.schrift || liedEigen.nurText;
  const kontoHatEtwas = hatWerte(konto) || alleNurText;

  return (
    <Sheet title="Größen und Farben" onClose={onClose} knoepfe={null} zurueck={zurueck}>
      <div className={styles.lbl}>Gilt für</div>
      <Segment value={gilt} options={GILT} onChange={setGilt} ariaLabel="Gilt für" />
      {gilt === 'alle' && liedHatEtwas && (
        <p className={styles.eigen}>
          <span className={styles.punkt} aria-hidden />
          Dieses Lied hat eigene Werte – sie gelten hier weiter.
        </p>
      )}

      <div className={styles.lbl}>Vorschau</div>
      <Vorschau
        song={song}
        set={set}
        sections={sections}
        dunkel={dunkel}
        farbe={(art) => farbeCss(farbe(art), dunkel)}
        angabenGewaehlt={farbe('angaben') !== FARB_VORGABE.angaben}
        px={(art) => groesse(art) * VORSCHAU_PX}
        zeigt={zeigt}
      />

      <div className={styles.lbl}>Textarten</div>
      <div className={styles.liste}>
        {TEXT_ARTEN.map(({ art, name, hinweis }) => {
          const an = zeigt(art);
          const hatAuge = art === 'akkorde' ? mitAkkorden || gilt === 'alle' : istAugenArt(art);
          const g = groesse(art);
          const [min, max] = art === 'text' ? [FONT_MIN, FONT_MAX] : [GROESSE_MIN, GROESSE_MAX];
          return (
            <div key={art} className={styles.zeile} data-aus={!an || undefined}>
              <div className={styles.kopf}>
                <span className={styles.name}>
                  {name}
                  {gilt === 'alle' && liedHatHier(art) && (
                    <span
                      className={styles.punkt}
                      title="Dieses Lied hat hier einen eigenen Wert"
                      aria-label="eigener Wert in diesem Lied"
                    />
                  )}
                  {hinweis && <span className={styles.hinweis}>{hinweis}</span>}
                </span>
                <span className={styles.knoepfe}>
                  <ZahlWahl
                    label={`Größe: ${name}`}
                    wert={g}
                    min={min}
                    max={max}
                    disabled={!an}
                    text={(n) => String(n)}
                    onChange={(neu) => {
                      if (neu !== null) groesseAendern(art, neu > g ? 1 : -1);
                    }}
                  />
                  <ZeilenKnopf
                    label={`Farbe: ${name}`}
                    an={offen === art}
                    disabled={!an}
                    onClick={() => setOffen(offen === art ? null : art)}
                  >
                    {/* Die Farbe groß, der Grund des Blatts nur als Ring – man sieht, ob sie dort lesbar ist. */}
                    <span
                      className={styles.farbPunkt}
                      data-blatt={dunkel ? 'dunkel' : undefined}
                      style={{ background: farbeCss(farbe(art), dunkel) }}
                    />
                  </ZeilenKnopf>
                  {hatAuge ? (
                    // Kein `an`: Der Baustein füllte dann das Symbol – das Auge selbst zeigt offen oder zu.
                    <ZeilenKnopf
                      label={an ? `${name} ausblenden` : `${name} zeigen`}
                      title={
                        art === 'akkorde'
                          ? an
                            ? 'Akkorde ausblenden (Nur Text)'
                            : 'Akkorde zeigen'
                          : undefined
                      }
                      onClick={() => augeUmschalten(art)}
                    >
                      <Icon name={an ? 'eye' : 'eye-off'} size={20} />
                    </ZeilenKnopf>
                  ) : (
                    <span className={styles.augePlatz} aria-hidden />
                  )}
                </span>
              </div>
              {offen === art && an && (
                <div className={styles.palette}>
                  <BlattFarbWahl
                    label={`Farbe: ${name}`}
                    wert={farbe(art)}
                    eigene={eigene}
                    dunkel={dunkel}
                    ersatz={FARB_VORGABE[art]}
                    onWahl={(k) => farbeWaehlen(art, k)}
                    onEigene={setEigeneFarben}
                  />
                </div>
              )}
            </div>
          );
        })}
      </div>

      {gilt === 'alle' && umbruchFuerAlle && (
        <p className={styles.warn} role="status">
          <Icon name="warnung" size={16} />
          <span>
            In Liedern außerhalb dieses Ablaufs können ältere Anmerkungen danach neben ihrer Stelle
            liegen.
          </span>
        </p>
      )}

      {gilt === 'lied' && liedHatEtwas && (
        <div className={styles.liedKnoepfe}>
          {/* Wer erst am Lied einstellt und dann merkt, dass es für alle gelten soll (Alwin, 22.12.2026). */}
          <FensterKnopf
            art="hell"
            onClick={() => {
              if (verschiebtUmbruch(lied) || liedEigen.schrift || liedEigen.nurText)
                setUmbruchFuerAlle(true);
              onStilAendern(() => fuerAlleUebernehmen(songId, versionKey), true);
              setGilt('alle');
            }}
          >
            Für alle Lieder übernehmen
          </FensterKnopf>
          <FensterKnopf
            art="zweit"
            onClick={() => onStilAendern(() => eigeneWerteEntfernen(songId, versionKey))}
          >
            Eigene Werte dieses Lieds entfernen
          </FensterKnopf>
        </div>
      )}
      {gilt === 'alle' && kontoHatEtwas && (
        <FensterKnopf
          art="zweit"
          className={styles.zuruecksetzen}
          onClick={() => {
            if (verschiebtUmbruch(konto) || alleNurText) setUmbruchFuerAlle(true);
            onStilAendern(() => {
              setStilKonto({});
              setLiedStart('akkorde');
            }, true);
          }}
        >
          Alle Lieder auf Vorgabe zurücksetzen
        </FensterKnopf>
      )}
      <p className={styles.hin}>
        {gilt === 'lied'
          ? 'Gilt nur für dieses Lied. Geteilt und gedruckt kommen Größen und Farben mit.'
          : 'Gilt für alle Lieder ohne eigene Werte, auf jedem Gerät. Geteilt und gedruckt kommen Größen und Farben mit.'}{' '}
        A−/A+ im Menü „Aussehen“ macht alles zusammen größer oder kleiner.
      </p>
    </Sheet>
  );
}

/**
 * Ein Stück des offenen Lieds in den gewählten Werten: Kopfband mit Titel und Angaben, die erste Teil-Überschrift und
 * die ersten zwei Zeilen – in der Schrift des Blatts (Helvetica). Ohne Liedtext ein Beispiel.
 */
function Vorschau({
  song,
  set,
  sections,
  dunkel,
  farbe,
  angabenGewaehlt,
  px,
  zeigt,
}: {
  song: SetlistSong;
  set: SongSettings;
  sections: ChordProSection[];
  dunkel: boolean;
  farbe: (art: TextArt) => string;
  angabenGewaehlt: boolean;
  px: (art: TextArt) => number;
  zeigt: (art: TextArt) => boolean;
}) {
  const head = chartHead(song);
  const opts = pdfOptionsForSong(song, set);
  const teil = sections.find((s) => s.lines.some((l) => l.trim())) ?? null;
  const zeilen = teil
    ? teil.lines
        .filter((l) => l.trim())
        .slice(0, 2)
        .map((l) => parseLine(l))
    : [
        [
          { chord: 'G', text: 'Hier steht die ' },
          { chord: 'D', text: 'erste Zeile' },
        ],
      ];
  const semi = opts.semitones ?? 0;
  const angaben = kopfAngaben(song, opts);
  const stil = (art: TextArt): CSSProperties => ({ color: farbe(art), fontSize: px(art) });

  return (
    <div
      className={styles.vorschau}
      data-blatt={dunkel ? 'dunkel' : undefined}
      data-testid="stil-vorschau"
    >
      <div className={styles.band}>
        <div className={styles.titel} style={stil('titel')}>
          {head.title}
        </div>
        {zeigt('angaben') && (head.author || angaben.length > 0) && (
          <div
            className={styles.angaben}
            // In der Vorgabe die heutige Mischung (Autor gedämpft, Rest kräftig), sonst ganz in der gewählten Farbe.
            style={
              angabenGewaehlt
                ? stil('angaben')
                : { fontSize: px('angaben'), color: farbe('angaben') }
            }
            data-gewaehlt={angabenGewaehlt || undefined}
          >
            {head.author && <span>{head.author}</span>}
            {angaben.map((a, n) => (
              <span key={a}>
                {(n > 0 || head.author) && ' · '}
                <b>{a}</b>
              </span>
            ))}
          </div>
        )}
      </div>
      {zeigt('teil') && teil?.label && (
        <div className={styles.teil} style={stil('teil')}>
          {teil.label.toUpperCase()}
        </div>
      )}
      {zeilen.map((paare, z) => (
        <div key={z} className={styles.zeileBlatt}>
          {paare.map((p, i) => (
            <span key={i} className={styles.paar}>
              {zeigt('akkorde') && (
                <span className={styles.akkord} style={stil('akkorde')}>
                  {p.chord ? transposeChord(p.chord, semi, opts.mitB?.griff?.includes(0)) : ' '}
                </span>
              )}
              <span style={stil('text')}>{p.text || ' '}</span>
            </span>
          ))}
        </div>
      ))}
    </div>
  );
}
