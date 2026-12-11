import { useEffect, useId, useMemo, useRef, useState } from 'react';
import { ApiError } from '@ui/ct/fehler';
import { fehlerMeldung } from '@ui/ct/fehlerMeldung';
import { FensterKnopf } from '@ui/fenster/FensterKnopf';
import { Sheet } from '@ui/fenster/Sheet';
import { Icon } from '@ui/icons/icons';
import {
  istSichererSchriftname,
  schriftNameAusDatei,
  schriftSchluessel,
} from '@shared/website/schriften';
import { useBilder } from './bilderKontext';
import { KEINE_SCHRIFT } from './schriftLader';
import { schriftRegistrieren, zeilenSchrift } from './schriftRegistrieren';
import { useSchriften } from './useSchriften';
import styles from './Bilder.module.scss';

/** Was der Dateiwähler anbietet: nur WOFF2. */
const ANNEHMEN = '.woff2,font/woff2';

/** Die Probe in jeder Zeile – Umlaute, ß und Ziffern zeigen, ob die Schrift sie kann. */
export const SCHRIFT_PROBE = 'ABC abc ÄÖÜ äöü ß 123';

const NAME_FEHLT = 'Bitte gib der Schrift einen Namen.';
const NAME_UNGUELTIG =
  'Der Name darf nur Buchstaben, Ziffern, Leerzeichen und Bindestriche enthalten, beginnt mit einem Buchstaben oder einer Ziffer und ist höchstens 60 Zeichen lang.';

/**
 * **Fenster „Eigene Schrift“** (W4-3b, Entwurf Alwin): die WOFF2-Dateien der Bildablage als Liste mit Auswahlpunkt – jede Zeile
 * zeigt eine Probe in ihrer eigenen Schrift (geladen über denselben Zwischenspeicher wie die Vorschau, `useSchriften`; bis sie da
 * ist die Systemschrift, scheitert es „Vorschau nicht verfügbar“, wählbar bleibt sie trotzdem) und den Dateinamen. „Schrift
 * hochladen“ prüft die Datei (nur WOFF2, höchstens 1 MB, Kennung `wOF2` – `schriftPruefen`), lädt sie in dieselbe Ablage wie die
 * Bilder und wählt sie sofort. Der **Name** ist das, was in der Auswahl steht – vorbelegt aus dem Dateinamen, geprüft mit
 * `istSichererSchriftname` (er landet im Namen der Auswahl, nicht im CSS: dort steht die interne Familie aus der Datei).
 * „Übernehmen“ gibt Name und Datei (Dateinummer als Zeichenfolge) zurück. Eine Datei löschen geht hier nicht.
 */
export function SchriftWaehlen({
  gewaehltDatei = null,
  gewaehltName = null,
  onUebernehmen,
  onAbbrechen,
}: {
  /** Die Datei, die für diese Rolle gerade gewählt ist (vorgewählt). */
  gewaehltDatei?: string | null;
  gewaehltName?: string | null;
  onUebernehmen: (wahl: { name: string; datei: string }) => void;
  onAbbrechen: () => void;
}) {
  const { stand, anfordern, neu, schriftHochladen } = useBilder();
  // Beim Öffnen frisch lesen (andere laden auch hoch) – leise; war noch nichts da, wird jetzt gelesen.
  const schonDa = useRef(stand.art === 'fertig');
  useEffect(() => {
    if (schonDa.current) neu();
    else anfordern();
  }, [anfordern, neu]);

  const [datei, setDatei] = useState<string | null>(gewaehltDatei);
  const [name, setName] = useState(gewaehltName ?? '');
  const [meldung, setMeldung] = useState<string | null>(null);
  const [laeuft, setLaeuft] = useState<number | null>(null);
  const eingabe = useRef<HTMLInputElement>(null);
  const nameId = useId();

  const eingerichtet = stand.art === 'fertig' && stand.daten.ablage !== null;
  const schriften = useMemo(() => (stand.art === 'fertig' ? stand.daten.schriften : []), [stand]);
  const schluessel = useMemo(() => schriften.map((s) => schriftSchluessel(s.dateiId)), [schriften]);
  const gewaehlt = schriften.find((s) => schriftSchluessel(s.dateiId) === datei);

  // Jede Schrift der Liste laden (derselbe Zwischenspeicher wie die Vorschau) und im Dokument anmelden.
  const geladen = useSchriften(schluessel, undefined, {
    gebraucht: [],
    liste: eingerichtet ? schriften : null,
  });
  const [kaputt, setKaputt] = useState<ReadonlySet<string>>(new Set());
  const adressen = schluessel.map((k) => geladen.adresse(k)).join('\n');
  useEffect(() => {
    for (const k of schluessel) {
      const adresse = geladen.adresse(k);
      if (adresse === KEINE_SCHRIFT) continue;
      schriftRegistrieren(k, adresse).catch(() => setKaputt((alt) => new Set(alt).add(k)));
    }
    // `adressen` steht für „etwas ist neu geladen“; `geladen.adresse` wechselt bei jedem Stand.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [adressen]);

  const waehlen = (k: string, dateiname: string) => {
    setDatei(k);
    setName(schriftNameAusDatei(dateiname));
  };

  const sauber = name.trim();
  const nameFehler =
    sauber === '' ? NAME_FEHLT : istSichererSchriftname(sauber) ? null : NAME_UNGUELTIG;

  const hochladen = async (f: File) => {
    setMeldung(null);
    setLaeuft(0);
    try {
      const neue = await schriftHochladen(f, (anteil) => setLaeuft(anteil));
      waehlen(schriftSchluessel(neue.dateiId), neue.name);
    } catch (e) {
      setMeldung(fehlerMeldung(e).text);
      // Abgelehnt vor dem Hochladen (falsche Datei, zu groß): nichts ist passiert. Sonst ist sie vielleicht doch angekommen.
      if (!(e instanceof ApiError && (e.status === 422 || e.status === 413))) neu();
    } finally {
      setLaeuft(null);
    }
  };

  return (
    <Sheet
      title="Eigene Schrift"
      onClose={onAbbrechen}
      onAbbrechen={onAbbrechen}
      beschaeftigt={laeuft !== null}
      knoepfe={
        <FensterKnopf
          disabled={!gewaehlt || nameFehler !== null || laeuft !== null}
          onClick={() => gewaehlt && onUebernehmen({ name: sauber, datei: datei as string })}
        >
          Übernehmen
        </FensterKnopf>
      }
      mittel
      handyVoll
    >
      {meldung && (
        <p role="alert" className={styles.meldung}>
          {meldung}
        </p>
      )}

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
        <p className={styles.leer}>Die Schriften werden geladen …</p>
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
              Schrift hochladen
            </FensterKnopf>
            <p className={styles.rechte}>
              Nur WOFF2-Dateien bis 1 MB. Nur Schriften hochladen, die wir auf einer Website nutzen
              dürfen – die Lizenz prüft die Gemeinde.
            </p>
            <input
              ref={eingabe}
              type="file"
              hidden
              accept={ANNEHMEN}
              data-testid="schrift-datei"
              onChange={(e) => {
                const f = e.target.files?.[0];
                e.target.value = ''; // dieselbe Datei darf noch einmal gewählt werden
                if (f) void hochladen(f);
              }}
            />
          </div>

          {laeuft !== null && (
            <p className={styles.leise} role="status">
              Lädt hoch … {Math.round(laeuft * 100)} %
            </p>
          )}

          {schriften.length === 0 && laeuft === null ? (
            <p className={styles.leer}>Noch keine Schrift hochgeladen.</p>
          ) : (
            <ul className={styles.schriften} role="radiogroup" aria-label="Schriften der Ablage">
              {schriften.map((s) => {
                const k = schriftSchluessel(s.dateiId);
                const nichtDa = kaputt.has(k) || geladen.gescheitert(k);
                return (
                  <li key={k}>
                    <label className={styles.schriftZeile}>
                      <input
                        type="radio"
                        name="eigene-schrift"
                        checked={datei === k}
                        onChange={() => waehlen(k, s.name)}
                      />
                      <span
                        className={styles.schriftProbe}
                        style={nichtDa ? undefined : { fontFamily: zeilenSchrift(k) }}
                      >
                        {nichtDa ? 'Vorschau nicht verfügbar' : SCHRIFT_PROBE}
                      </span>
                      <span className={styles.schriftName}>{s.name}</span>
                    </label>
                  </li>
                );
              })}
            </ul>
          )}

          <div className={styles.schriftFeld}>
            <label htmlFor={nameId}>Name der Schrift</label>
            <input
              id={nameId}
              value={name}
              maxLength={80}
              spellCheck={false}
              autoComplete="off"
              aria-invalid={datei !== null && nameFehler !== null}
              onChange={(e) => setName(e.target.value)}
            />
            <p>So heißt sie in der Auswahl. Buchstaben, Ziffern, Leerzeichen und Bindestriche.</p>
            {datei !== null && nameFehler && <p role="alert">{nameFehler}</p>}
          </div>
        </>
      )}
    </Sheet>
  );
}
