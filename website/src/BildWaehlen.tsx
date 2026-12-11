import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react';
import { fehlerMeldung } from '@ui/ct/fehlerMeldung';
import { useLaden } from '@ui/ct/useLaden';
import { BildKachel } from '@ui/bedienung/BildKachel';
import { ConfirmDialog } from '@ui/fenster/ConfirmDialog';
import { Sheet } from '@ui/fenster/Sheet';
import { FensterKnopf } from '@ui/fenster/FensterKnopf';
import { Icon } from '@ui/icons/icons';
import { gemeindeZeitzone, tagAusIso } from '@shared/ct/zeit';
import { tagPunkt } from '@shared/ct/datum';
import type { AblageBild } from '@shared/website/bilder';
import { UNKLAR_TEXT, benutztText, type Benutzung } from '@shared/website/bildBenutzung';
import { BildAnsicht } from './BildAnsicht';
import { useBilder } from './bilderKontext';
import styles from './Bilder.module.scss';

/** Was der Dateiwähler anbietet: Bilder, die gehen – SVG gehört nicht dazu (ChurchTools macht daraus kein Bild). */
const ANNEHMEN = 'image/jpeg,image/png,image/webp,image/gif,image/heic,image/heif,.heic,.heif';

/** Die Meldung, wenn jemand mehr wählen will, als noch in die Galerie passt. */
const ZU_VIELE = (platz: number): string =>
  `Es passen höchstens ${platz} weitere Bilder in die Galerie.`;

/** „1600 × 1067“ – leer, wenn ChurchTools die Maße nicht nennt. */
const maße = (b: AblageBild): string =>
  b.bild.breite && b.bild.hoehe ? `${b.bild.breite} × ${b.bild.hoehe}` : '';

/** „<Name> · 1600 × 1067 · hochgeladen am 11.12.2026“ – was das gewählte Bild über sich sagt. */
function Auskunft({ b, children }: { b: AblageBild; children?: ReactNode }) {
  const teile = [
    maße(b),
    b.erstellt ? `hochgeladen am ${tagPunkt(tagAusIso(b.erstellt, gemeindeZeitzone()))}` : '',
  ].filter((t) => t !== '');
  return (
    <p className={styles.leiste}>
      <b>{b.name}</b>
      {teile.map((t) => ` · ${t}`).join('')}
      {children}
    </p>
  );
}

/**
 * **Fenster „Bild wählen“** (W4-2a, Entwurf w4-2-v1; E-W33): die Bilder der Bildablage als Kacheln, neueste zuerst, dazu
 * „Hochladen“. Ein Klick wählt (Haken), „Übernehmen“ setzt es ein, ein Doppelklick auch. **Mehrfach** (`mehrfach`, Galerie,
 * E-W37): die Kacheln zählen 1, 2, 3 … in der Reihenfolge der Wahl, der Hauptknopf heißt „<n> übernehmen“. Ein frisch
 * hochgeladenes Bild ist sofort gewählt. Das Fenster liegt als zweites über dem Baustein-Fenster (`Sheet`); Escape und X
 * schließen nur dieses.
 *
 * **Löschen (W4-2b, E-W34):** unten links, nur für die Leitung der Website (`loeschen` im Kontext) und nur bei genau EINEM gewählten
 * Bild. Gesperrt, solange das Bild irgendwo benutzt wird (oder sich das nicht prüfen lässt); die Infozeile sagt, wo. Der Klick
 * fragt nach; gelöscht wird erst, nachdem die Benutzung **noch einmal frisch** gelesen ist, und gilt erst, wenn das Bild aus
 * der neu gelesenen Liste verschwunden ist.
 */
export function BildWaehlen({
  mehrfach = false,
  gewaehlt = null,
  platz = Infinity,
  benutztAls,
  onUebernehmen,
  onAbbrechen,
}: {
  mehrfach?: boolean;
  /** Die Kennung des Bildes, das gerade im Baustein steht (vorgewählt). */
  gewaehlt?: string | null;
  /** Wie viele Bilder höchstens dazukommen dürfen (Galerie: 50 minus die vorhandenen). */
  platz?: number;
  /** Wie die Zeile „Wird benutzt auf …“ das gewählte Bild nennt, solange es noch in keinem Stand steht (Vorgabe „Dieser Baustein“; beim Logo „Logo“). */
  benutztAls?: string;
  onUebernehmen: (bilder: AblageBild[]) => void;
  onAbbrechen: () => void;
}) {
  const { stand, anfordern, neu, hochladen, loeschen } = useBilder();
  // Beim Öffnen frisch lesen (andere laden auch hoch) – leise, die Kacheln bleiben stehen; war noch nichts da, wird jetzt gelesen.
  const schonDa = useRef(stand.art === 'fertig');
  useEffect(() => {
    if (schonDa.current) neu();
    else anfordern();
  }, [anfordern, neu]);
  const [wahl, setWahl] = useState<string[]>(gewaehlt ? [gewaehlt] : []);
  const [meldungen, setMeldungen] = useState<string[]>([]);
  const [laeuft, setLaeuft] = useState<{ nr: number; von: number; anteil: number } | null>(null);
  const eingabe = useRef<HTMLInputElement>(null);

  const bilder = stand.art === 'fertig' ? stand.daten.bilder : [];
  const eingerichtet = stand.art === 'fertig' && stand.daten.ablage !== null;
  const gewaehlteBilder = wahl.flatMap((id) => bilder.find((b) => b.bild.id === id) ?? []);
  const letztes = gewaehlteBilder.at(-1);

  // ── Löschen (nur Leitung der Website) ──
  /** Das Bild im Baustein (oder das Logo) zählt als benutzt – man löscht nicht das, was man gerade bearbeitet. */
  const ausserdem = useRef<string[]>(gewaehlt ? [gewaehlt] : []).current;
  const loeschbar = loeschen !== null && gewaehlteBilder.length === 1 ? gewaehlteBilder[0] : null;
  const loeschbarId = loeschbar?.bild.id ?? null;
  const benutzungPruefen = loeschen?.benutzung;
  // Frisch gelesen je gewähltem Bild (über `useLaden`: späte Antworten zu einem anderen Bild zählen nicht). Die Kennung
  // reist mit, damit auch zwischen Auswahl und Laden nie die Lage eines anderen Bildes gilt.
  const { stand: benutzungStand, neu: benutzungNeu } = useLaden<{ id: string; lage: Benutzung }>(
    () => {
      if (!benutzungPruefen || loeschbarId === null) return null;
      const bild = bilder.find((b) => b.bild.id === loeschbarId);
      if (!bild) return null;
      return benutzungPruefen(bild, ausserdem, benutztAls).then((lage) => ({
        id: loeschbarId,
        lage,
      }));
    },
    // `bilder` bleibt draußen: Eine neu gelesene Liste ändert nichts daran, wo das Bild steckt.
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [benutzungPruefen, loeschbarId, ausserdem, benutztAls],
  );
  /** Die Lage zum gerade gewählten Bild – `null`, solange sie noch gelesen wird (dann bleibt „Löschen“ gesperrt). */
  const lage: Benutzung | null =
    loeschbarId === null
      ? null
      : benutzungStand.art === 'fertig'
        ? benutzungStand.daten.id === loeschbarId
          ? benutzungStand.daten.lage
          : null
        : benutzungStand.art === 'fehler'
          ? { art: 'unklar', grund: UNKLAR_TEXT }
          : null;
  const [frage, setFrage] = useState(false);
  const [loeschtGerade, setLoeschtGerade] = useState(false);
  const [loeschFehler, setLoeschFehler] = useState<string | null>(null);
  const loeschenAusfuehren = useCallback(
    async (bild: AblageBild) => {
      if (!loeschen) return;
      setLoeschtGerade(true);
      setLoeschFehler(null);
      try {
        await loeschen.ausfuehren(bild, ausserdem, benutztAls);
        setWahl((w) => w.filter((id) => id !== bild.bild.id));
        setFrage(false);
      } catch (e) {
        setLoeschFehler(fehlerMeldung(e).text);
        benutzungNeu(); // vielleicht ist es inzwischen benutzt – die Infozeile neu lesen
        neu();
      } finally {
        setLoeschtGerade(false);
      }
    },
    [loeschen, ausserdem, benutztAls, neu, benutzungNeu],
  );

  const klick = (b: AblageBild) => {
    setMeldungen([]);
    if (!mehrfach) setWahl([b.bild.id]);
    else if (wahl.includes(b.bild.id)) setWahl(wahl.filter((id) => id !== b.bild.id));
    else if (wahl.length >= platz) setMeldungen([ZU_VIELE(platz)]);
    else setWahl([...wahl, b.bild.id]);
  };

  /** Eins nach dem anderen: jedes verkleinern, hochladen, in der Liste wiederfinden – und wählen. Fehler stehen oben im Fenster. */
  const dateienHochladen = async (dateien: File[]) => {
    setMeldungen([]);
    const fehler: string[] = [];
    for (const [i, datei] of dateien.entries()) {
      setLaeuft({ nr: i + 1, von: dateien.length, anteil: 0 });
      try {
        const bild = await hochladen(datei, (anteil) =>
          setLaeuft((l) => (l ? { ...l, anteil } : l)),
        );
        setWahl((w) => (!mehrfach ? [bild.bild.id] : w.length >= platz ? w : [...w, bild.bild.id]));
      } catch (e) {
        fehler.push(fehlerMeldung(e).text);
        neu(); // vielleicht ist es doch angekommen – die Liste leise neu lesen
      }
    }
    setLaeuft(null);
    setMeldungen([...new Set(fehler)]);
  };

  const uebernehmen = (bilder: AblageBild[]) => {
    if (bilder.length > 0) onUebernehmen(bilder);
  };

  return (
    <>
      <Sheet
        title="Bild wählen"
        onClose={onAbbrechen}
        onAbbrechen={onAbbrechen}
        beschaeftigt={laeuft !== null || loeschtGerade}
        links={
          loeschen && (
            <FensterKnopf
              art="loeschen"
              disabled={lage?.art !== 'frei' || laeuft !== null || loeschtGerade}
              onClick={() => {
                setLoeschFehler(null);
                setFrage(true);
              }}
            >
              Löschen
            </FensterKnopf>
          )
        }
        knoepfe={
          <FensterKnopf
            disabled={gewaehlteBilder.length === 0 || laeuft !== null}
            onClick={() => uebernehmen(gewaehlteBilder)}
          >
            {mehrfach && gewaehlteBilder.length > 0
              ? `${gewaehlteBilder.length} übernehmen`
              : 'Übernehmen'}
          </FensterKnopf>
        }
        mittel
        handyVoll
      >
        {meldungen.map((m) => (
          <p key={m} role="alert" className={styles.meldung}>
            {m}
          </p>
        ))}

        {stand.art === 'fehler' && (
          <div role="alert" className={styles.meldung}>
            {stand.fehler.text}
            {stand.fehler.nochmal && (
              <FensterKnopf art="zweit" className={styles.nochmal} onClick={neu}>
                Erneut versuchen
              </FensterKnopf>
            )}
          </div>
        )}

        {stand.art === 'fertig' && !eingerichtet && (
          <p className={styles.leer}>
            Die Bildablage ist noch nicht eingerichtet – die Leitung legt sie unter Einstellungen →
            „Wer darf was“ mit „Rechte setzen“ an.
          </p>
        )}

        {(stand.art === 'laedt' || stand.art === 'aus') && (
          <p className={styles.leer}>Die Bilder werden geladen …</p>
        )}

        {eingerichtet && (
          <>
            <div className={styles.oben}>
              <FensterKnopf
                art="zweit"
                className={styles.hochladen}
                disabled={laeuft !== null}
                onClick={() => eingabe.current?.click()}
              >
                <Icon name="hochladen" size={18} />
                Hochladen
              </FensterKnopf>
              <p className={styles.rechte}>
                Nur Bilder hochladen, die wir nutzen dürfen; erkennbare Personen müssen
                einverstanden sein.
              </p>
              <input
                ref={eingabe}
                type="file"
                hidden
                multiple
                accept={ANNEHMEN}
                data-testid="bild-datei"
                onChange={(e) => {
                  const dateien = [...(e.target.files ?? [])];
                  e.target.value = ''; // dieselbe Datei darf noch einmal gewählt werden
                  if (dateien.length > 0) void dateienHochladen(dateien);
                }}
              />
            </div>

            {bilder.length === 0 && laeuft === null ? (
              <p className={styles.leer}>
                Noch keine Bilder in der Ablage.
                <br />
                Lade das erste hoch.
              </p>
            ) : (
              <ul className={styles.raster}>
                {laeuft && (
                  <li>
                    <BildKachel name="Lädt hoch …" disabled>
                      <span className={styles.laedt}>
                        <span>
                          Lädt hoch …{laeuft.von > 1 ? ` (${laeuft.nr} von ${laeuft.von})` : ''}
                        </span>
                        <span className={styles.balken}>
                          <i style={{ width: `${Math.round(laeuft.anteil * 100)}%` }} />
                        </span>
                      </span>
                    </BildKachel>
                  </li>
                )}
                {bilder.map((b) => {
                  const nr = wahl.indexOf(b.bild.id) + 1;
                  return (
                    <li key={b.bild.id}>
                      <BildKachel
                        name={b.name}
                        an={nr > 0}
                        marke={mehrfach ? nr : <Icon name="check" size={14} />}
                        onClick={() => klick(b)}
                        onDoubleClick={() => !mehrfach && uebernehmen([b])}
                      >
                        <BildAnsicht bild={b.bild} breite={320} />
                      </BildKachel>
                    </li>
                  );
                })}
              </ul>
            )}
            {letztes && (
              <Auskunft b={letztes}>
                {loeschbar && lage?.art === 'benutzt' && (
                  <span className={styles.benutzt}>{benutztText(lage.wo)}</span>
                )}
                {loeschbar && lage?.art === 'unklar' && (
                  <span className={styles.benutzt}>{UNKLAR_TEXT}</span>
                )}
                {loeschbar && lage?.art === 'frei' && (
                  <span className={styles.benutzt}>Noch nirgends benutzt.</span>
                )}
              </Auskunft>
            )}
          </>
        )}
      </Sheet>
      {frage && loeschbar && (
        <ConfirmDialog
          title="Bild löschen?"
          message={`„${loeschbar.name}“ verschwindet aus der Bildablage. Das lässt sich nicht rückgängig machen.`}
          confirmLabel={loeschtGerade ? 'Wird gelöscht …' : 'Löschen'}
          beschaeftigt={loeschtGerade}
          onCancel={() => setFrage(false)}
          onConfirm={() => void loeschenAusfuehren(loeschbar)}
        >
          {loeschFehler && (
            <p role="alert" className={styles.meldung}>
              {loeschFehler}
            </p>
          )}
        </ConfirmDialog>
      )}
    </>
  );
}
