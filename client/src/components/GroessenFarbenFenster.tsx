import { useState } from 'react';
import { Sheet } from '@ui/fenster/Sheet';
import { Segment } from '@ui/bedienung/Segment';
import { ZeilenKnopf } from '@ui/bedienung/ZeilenKnopf';
import { FensterKnopf } from '@ui/fenster/FensterKnopf';
import { Icon } from '@ui/icons/icons';
import { BlattFarbWahl } from '@ui/lied/BlattFarbWahl';
import { farbeCss } from '@ui/lied/blattFarben';
import {
  FARB_VORGABE,
  TEXT_ARTEN,
  farbeSetzen,
  gezeigteFarbe,
  hatEigenenWert,
  hatWerte,
  type TextArt,
} from '@ui/lied/blattStil';
import { useBlatt } from '../hooks/useBlatt';
import { useEigeneFarben } from '../hooks/useEigeneFarben';
import { useStilStand } from '../hooks/useStilStand';
import { setEigeneFarben } from '../utils/eigeneFarben';
import { setStilKonto, setStilLied, stilKonto, stilLied } from '../utils/blattStil';
import { liedStart } from '../utils/standardAnsicht';
import styles from './GroessenFarbenFenster.module.scss';

type Gilt = 'lied' | 'alle';

const GILT: { value: Gilt; label: string }[] = [
  { value: 'lied', label: 'Dieses Lied' },
  { value: 'alle', label: 'Alle Lieder' },
];

/**
 * **„Größen und Farben“** (OS4, Entwurf `os4-groessen-farben-v1`, Variante A – Alwin 22.12.2026): aus dem Menü
 * „Aussehen“. Oben „Dieses Lied | Alle Lieder“ und eine kleine Vorschau, darunter je Textart eine Zeile mit Farbpunkt
 * (die Palette klappt unter der Zeile auf) und – bei den Akkorden – dem Auge.
 *
 * Teil 1: Farben und das Auge der Akkorde. Die Akkorde aus = das heutige „Nur Text“ (kein zweiter Schalter): für dieses
 * Lied die Anzeige des Lieds, für alle Lieder „Lieder öffnen mit: Nur Text“. Ein eigener Wert des Lieds bleibt stehen,
 * wenn „Alle Lieder“ sich ändert (blauer Punkt), bis „Eigene Werte dieses Lieds entfernen“.
 */
export function GroessenFarbenFenster({
  songId,
  versionKey,
  nurText,
  onNurText,
  onNurTextAlle,
  onClose,
  zurueck,
}: {
  songId: number;
  versionKey: string;
  /** Zeigt dieses Lied gerade „Nur Text“? */
  nurText: boolean;
  /** Akkorde dieses Lieds an/aus (die Anzeige des Lieds). `undefined`: Das Lied zeigt ein Dokument – kein Auge. */
  onNurText?: (nurText: boolean) => void;
  /** „Lieder öffnen mit: Nur Text“ für alle Lieder umstellen. */
  onNurTextAlle: (nurText: boolean) => void;
  onClose: () => void;
  /** „‹“ – zurück zum Menü „Aussehen“. */
  zurueck?: () => void;
}) {
  useStilStand(); // neu zeichnen, wenn sich ein Wert oder eine eigene Farbe ändert
  const { dunkel } = useBlatt();
  const eigene = useEigeneFarben();
  const [gilt, setGilt] = useState<Gilt>('lied');
  const [offen, setOffen] = useState<TextArt | null>(null);
  const lied = stilLied(songId, versionKey);
  const konto = stilKonto();
  const alleNurText = liedStart() === 'text';

  const farbe = (art: TextArt) => gezeigteFarbe(art, lied, konto, eigene);
  const waehlen = (art: TextArt, kennung: string) => {
    if (gilt === 'lied') setStilLied(songId, versionKey, farbeSetzen(lied, art, kennung));
    else setStilKonto(farbeSetzen(konto, art, kennung));
  };
  const akkordeAn = gilt === 'lied' ? !nurText : !alleNurText;
  const akkordeUmschalten = () => {
    if (gilt === 'lied') onNurText?.(akkordeAn);
    else onNurTextAlle(akkordeAn);
  };

  return (
    <Sheet title="Größen und Farben" onClose={onClose} knoepfe={null} zurueck={zurueck}>
      <div className={styles.lbl}>Gilt für</div>
      <Segment value={gilt} options={GILT} onChange={setGilt} ariaLabel="Gilt für" />
      {gilt === 'alle' && hatWerte(lied) && (
        <p className={styles.eigen}>
          <span className={styles.punkt} aria-hidden />
          Dieses Lied hat eigene Werte – sie gelten hier weiter.
        </p>
      )}

      <div className={styles.lbl}>Vorschau</div>
      <div
        className={styles.vorschau}
        data-blatt={dunkel ? 'dunkel' : undefined}
        data-testid="stil-vorschau"
      >
        <div className={styles.band}>
          <div className={styles.titel} style={{ color: farbeCss(farbe('titel'), dunkel) }}>
            Lied A – Morgenlicht
          </div>
          <div
            className={styles.angaben}
            // Angaben in der Vorgabe: heutige Mischung (gedämpft), sonst ganz in der gewählten Farbe.
            style={
              hatGewaehlt('angaben') ? { color: farbeCss(farbe('angaben'), dunkel) } : undefined
            }
          >
            Mia K. · <b>Tonart G</b> · <b>Takt 4/4</b>
          </div>
        </div>
        <div className={styles.teil} style={{ color: farbeCss(farbe('teil'), dunkel) }}>
          VERS 1
        </div>
        {akkordeAn && (
          <div className={styles.akkorde} style={{ color: farbeCss(farbe('akkorde'), dunkel) }}>
            G{'      '}D{'        '}Em
          </div>
        )}
        <div style={{ color: farbeCss(farbe('text'), dunkel) }}>Hier steht die erste Zeile</div>
      </div>

      <div className={styles.lbl}>Textarten</div>
      <div className={styles.liste}>
        {TEXT_ARTEN.map(({ art, name, hinweis }) => {
          const aus = art === 'akkorde' && !akkordeAn;
          return (
            <div key={art} className={styles.zeile} data-aus={aus || undefined}>
              <div className={styles.kopf}>
                <span className={styles.name}>
                  {name}
                  {gilt === 'alle' && hatEigenenWert(lied, art) && (
                    <span
                      className={styles.punkt}
                      title="Dieses Lied hat hier einen eigenen Wert"
                      aria-label="eigener Wert in diesem Lied"
                    />
                  )}
                  {hinweis && <span className={styles.hinweis}>{hinweis}</span>}
                </span>
                <ZeilenKnopf
                  label={`Farbe: ${name}`}
                  an={offen === art}
                  onClick={() => setOffen(offen === art ? null : art)}
                >
                  {/* Der Punkt auf der Farbe des Blatts – man sieht, ob die Farbe dort lesbar ist. */}
                  <span className={styles.farbGrund} data-blatt={dunkel ? 'dunkel' : undefined}>
                    <span style={{ background: farbeCss(farbe(art), dunkel) }} />
                  </span>
                </ZeilenKnopf>
                {art === 'akkorde' && (gilt === 'alle' || onNurText) ? (
                  <ZeilenKnopf
                    label={akkordeAn ? 'Akkorde ausblenden (Nur Text)' : 'Akkorde zeigen'}
                    an={akkordeAn}
                    onClick={akkordeUmschalten}
                  >
                    <Icon name={akkordeAn ? 'eye' : 'eye-off'} size={20} />
                  </ZeilenKnopf>
                ) : (
                  <span className={styles.augePlatz} aria-hidden />
                )}
              </div>
              {offen === art && (
                <div className={styles.palette}>
                  <BlattFarbWahl
                    label={`Farbe: ${name}`}
                    wert={farbe(art)}
                    eigene={eigene}
                    dunkel={dunkel}
                    ersatz={FARB_VORGABE[art]}
                    onWahl={(k) => waehlen(art, k)}
                    onEigene={setEigeneFarben}
                  />
                </div>
              )}
            </div>
          );
        })}
      </div>

      {gilt === 'lied' && hatWerte(lied) && (
        <FensterKnopf
          art="zweit"
          className={styles.zuruecksetzen}
          onClick={() => setStilLied(songId, versionKey, {})}
        >
          Eigene Werte dieses Lieds entfernen
        </FensterKnopf>
      )}
      {gilt === 'alle' && hatWerte(konto) && (
        <FensterKnopf art="zweit" className={styles.zuruecksetzen} onClick={() => setStilKonto({})}>
          Alle Lieder auf Vorgabe zurücksetzen
        </FensterKnopf>
      )}
      <p className={styles.hin}>
        {gilt === 'lied'
          ? 'Gilt nur für dieses Lied. Geteilt und gedruckt kommen die Farben mit.'
          : 'Gilt für alle Lieder ohne eigene Werte, auf jedem Gerät. Geteilt und gedruckt kommen die Farben mit.'}{' '}
        A−/A+ im Menü „Aussehen“ macht alles zusammen größer oder kleiner.
      </p>
    </Sheet>
  );

  /** Ist für diese Textart eine andere Farbe als die Vorgabe gewählt? */
  function hatGewaehlt(art: TextArt): boolean {
    return farbe(art) !== FARB_VORGABE[art];
  }
}
