import { useEffect, useRef, useState, type KeyboardEvent, type ReactNode } from 'react';
import { AuswahlFenster } from '@ui/bedienung/OptionWaehlen';
import { SchalterKnopf } from '@ui/bedienung/SchalterKnopf';
import { TextKnopf } from '@ui/bedienung/TextKnopf';
import { ZahlWahl } from '@ui/bedienung/ZahlWahl';
import { ZeilenKnopf } from '@ui/bedienung/ZeilenKnopf';
import { Sheet } from '@ui/fenster/Sheet';
import { FensterKnopf } from '@ui/fenster/FensterKnopf';
import { Icon } from '@ui/icons/icons';
import type { ZauberEntwurf } from '@shared/dienstplan/zauberRegelnFormular';
import { GRENZE_ZAHL, teiltJahr, type Zaehlart } from '@shared/dienstplan/zauberRegeln';
import { Erklaerung } from './Erklaerung';
import {
  abschnittVorschau,
  ausnahmeText,
  FOLGE_SCHALTER,
  hoechstensSatz,
  imAbschnitt,
  laengeText,
  malText,
  mindestensSatz,
  SPERRE_SCHALTER,
  START_WAHL,
  terminWort,
  VORRANG_SCHALTER,
  ZAEHLEN_WAHL,
  ZAUBER_ERKLAERUNG,
  ZIEL_SCHALTER,
} from './zielTexte';
import type { ZauberRegelnZustand } from './useZauberRegeln';
import styles from './ZauberstabAbschnitt.module.scss';

/** Eine Regel = eine Karte: oben der Schalter mit dem Namen, darunter (nur wenn an) ihre Zeilen. */
function Regel({
  name,
  an,
  disabled,
  umschalten,
  children,
}: {
  name: string;
  an: boolean;
  disabled: boolean;
  umschalten: () => void;
  children?: ReactNode;
}) {
  return (
    <div className={styles.karte}>
      <div className={styles.kopf}>
        <SchalterKnopf an={an} disabled={disabled} onClick={umschalten}>
          {name}
        </SchalterKnopf>
      </div>
      {children}
    </div>
  );
}

/** Ein Feldtext des Entwurfs als Zahl – `null`, wenn leer (bei Personen: „wie alle“). */
const zahlAus = (t: string): number | null =>
  /^\d{1,2}$/.test(t.trim()) ? Number(t.trim()) : null;

/**
 * **Bereich „Zauberstab“** der Einstellungen (Z1-1, eigene Unterseite seit EO-1, kompakt seit EO-2; Entwurf
 * `einstellungen-ordnung.html`): **eine Karte je Regel** – Wie oft je Person, nicht zu oft hintereinander (Z1-2), wichtige Termine
 * zuerst (Z1-3), gesperrte Plätze (Z2). Alle Erklärungen stehen gesammelt unter „Wie funktioniert das?“.
 *
 * **„Wie oft je Person“ (EO-2b, Entwurf `zauberstab-wie-oft-v3.html`)** zählt in Abschnitten von 1 bis 12 Monaten ab einem
 * Startmonat; alle Werte stellt man mit − und + (`ZahlWahl`) ein, nichts wird getippt. Der Höchstwert kennt „keine Grenze“;
 * **ein Mindestwert über dem Höchstwert wird nie still geradegerückt** – die Fehlermeldung bleibt an der Zeile.
 *
 * **Ausnahmen stehen nur für Personen mit eigenen Werten** (Alwin, 17.12.2026), nicht für die ganze Dienstgruppe. Maßgeblich ist
 * der Schlüssel im Entwurf: „+ Ausnahme für eine Person“ legt ihn mit leeren Feldern an (leer = wie alle) und öffnet das Fenster
 * der Person; ✕ entfernt ihn. **Schließt man das Fenster einer neuen Person, ohne etwas zu ändern, verschwindet die Zeile wieder**
 * (leere Felder fallen beim Speichern weg, `regelnAusEntwurf` – sonst bliebe eine Zeile, die still verloren geht).
 *
 * Das Rechnen steht in `shared/dienstplan/zauberRegeln*.ts`, Lesen und Speichern im Hook `useZauberRegeln`; gespeichert wird
 * mit dem einen „Speichern“ der Seite.
 */
export function ZauberstabAbschnitt({
  z,
  gesperrt,
}: {
  z: ZauberRegelnZustand;
  /** Die Seite speichert gerade. */
  gesperrt: boolean;
}) {
  const [waehltPerson, setWaehltPerson] = useState(false);
  /** Die Person, deren Fenster offen ist. */
  const [offen, setOffen] = useState<number | null>(null);
  // „Wichtige Termine zuerst“ (Z1-3): das Feld für ein neues Stichwort und sein Fehlertext liegen im Hook (`useZauberRegeln`) –
  // sie sollen den Wechsel der Unterseite überleben. Wer die Seite verlässt, ohne das Feld zu verlassen (Browser-„Zurück“), hat
  // sonst nichts übernommen: Beim Verschwinden dieses Bereichs wird das Stichwort deshalb noch aufgenommen.
  const wortDazuRef = useRef(z.wortDazu);
  useEffect(() => {
    wortDazuRef.current = z.wortDazu;
  });
  useEffect(
    () => () => {
      wortDazuRef.current();
    },
    [],
  );
  const e = z.entwurf;
  const aus = gesperrt || !z.schreibbar;
  const setze = (teil: Partial<ZauberEntwurf>) => e && z.setEntwurf({ ...e, ...teil });
  /** Setzt den eigenen Wert einer Person (nr 0 = mindestens, 1 = höchstens); `null` = wieder wie alle. */
  const setzePerson = (id: number, nr: 0 | 1, wert: number | null) => {
    if (!e) return;
    const alt = e.personen[String(id)] ?? ['', ''];
    const t = wert === null ? '' : String(wert);
    const neu: [string, string] = nr === 0 ? [t, alt[1]] : [alt[0], t];
    setze({ personen: { ...e.personen, [String(id)]: neu } });
  };
  const zeileEntfernen = (id: number) => {
    if (!e) return;
    const rest = { ...e.personen };
    delete rest[String(id)];
    setze({ personen: rest });
  };
  /** Das Fenster einer Person schließen – eine Zeile ohne eigene Werte fällt dabei weg. */
  const personSchliessen = () => {
    const id = offen;
    setOffen(null);
    if (id !== null && e) {
      const p = e.personen[String(id)];
      if (p && p[0] === '' && p[1] === '') zeileEntfernen(id);
    }
  };

  const wortEnter = (ev: KeyboardEvent<HTMLInputElement>) => {
    if (ev.key !== 'Enter') return;
    // Enter schickt hier nichts ab (die Seite hat ihr eigenes „Speichern“) – er fügt das Stichwort hinzu.
    ev.preventDefault();
    z.wortDazu();
  };

  // Die Werte für alle als Zahlen; `maxAlle === null` = keine Grenze.
  const minAlle = e ? (zahlAus(e.min) ?? 0) : 0;
  const maxAlle = e ? zahlAus(e.max) : null;
  /** Was für eine Person WIRKSAM gilt: der eigene Wert, sonst der für alle. */
  const wirksam = (id: number): { min: number; max: number | null } => {
    const p = e?.personen[String(id)] ?? ['', ''];
    return { min: zahlAus(p[0]) ?? minAlle, max: p[1].trim() === '' ? maxAlle : zahlAus(p[1]) };
  };

  const feldFehler = (id: number): string | null =>
    z.fehler[`p${id}min`] ?? z.fehler[`p${id}max`] ?? z.fehler[`p${id}`] ?? null;
  const hatZeile = (id: number) => e?.personen[String(id)] !== undefined;
  const mitEigenen = (z.mitglieder ?? []).filter((m) => hatZeile(m.id));
  const waehlbar = (z.mitglieder ?? []).filter((m) => !m.keinMitglied && !hatZeile(m.id));
  const offenePerson = offen === null ? null : (mitEigenen.find((m) => m.id === offen) ?? null);
  // Fehler an Personen, deren Zeile nicht zu sehen ist (Mitglieder nicht geladen) – sonst bliebe das Speichern ohne sichtbaren
  // Grund gesperrt.
  const gezeigt = new Set(mitEigenen.map((m) => String(m.id)));
  const verborgeneFehler = Object.keys(z.fehler).some((k) => {
    const m = /^p(\d+)/.exec(k);
    return m !== null && !gezeigt.has(m[1]);
  });
  // Geprüft wird auch eine ausgeschaltete Regel. Ohne diesen Satz wäre „Speichern“ gesperrt und kein Feld zu sehen.
  const fehlerImZiel = Object.keys(z.fehler).some((k) =>
    /^(min|max|standard|zeitraum|p\d)/.test(k),
  );

  const vorschau = e ? abschnittVorschau(e, z.heute) : null;
  const heuteJahr = Number(z.heute.slice(0, 4));
  const jahre = e
    ? [...new Set([heuteJahr - 1, heuteJahr, heuteJahr + 1, e.jahr])].sort((a, b) => a - b)
    : [];

  return (
    <>
      {z.laedt && (
        <p className={styles.leise} role="status">
          Zauberstab-Regeln werden geladen …
        </p>
      )}
      {z.unlesbarText && (
        <p className={styles.fehler} role="alert">
          {z.unlesbarText}
        </p>
      )}
      {z.lesefehler && (
        <>
          <p className={styles.fehler} role="alert">
            {z.lesefehler}
          </p>
          <TextKnopf onClick={z.neuLesen}>Nochmal versuchen</TextKnopf>
        </>
      )}
      {(z.unlesbarText || z.lesefehler) && (
        <p className={styles.leise}>Die Regeln lassen sich so nicht ändern.</p>
      )}

      {e && z.schreibbar && (
        <>
          <Regel
            name={ZIEL_SCHALTER}
            an={e.an}
            disabled={aus}
            umschalten={() => setze({ an: !e.an })}
          >
            {!e.an && fehlerImZiel && (
              <p className={styles.fehler} role="alert">
                Hier ist noch ein Wert ungültig. Bitte einschalten und die markierte Zeile prüfen.
              </p>
            )}
            {e.an && (
              <>
                <div className={`${styles.zeile} ${styles.umbr}`}>
                  <span className={styles.lab}>
                    Gezählt je
                    <small>
                      {vorschau?.art === 'beginnt' ? (
                        <>beginnt {vorschau.erster}</>
                      ) : vorschau ? (
                        <>
                          jetzt <b>{vorschau.jetzt}</b>, dann {vorschau.dann.join(', ')} …
                        </>
                      ) : null}
                    </small>
                  </span>
                  <ZahlWahl
                    label="Länge"
                    wert={e.monate}
                    min={1}
                    max={12}
                    text={laengeText}
                    disabled={aus}
                    onChange={(n) => n !== null && setze({ monate: n })}
                  />
                  {z.fehler.zeitraum && (
                    <span className={styles.zeilenFehler} role="alert">
                      {z.fehler.zeitraum}
                    </span>
                  )}
                </div>
                <div className={styles.zeile}>
                  <span>ab</span>
                  <span className={styles.bereich}>
                    <select
                      className={styles.auswahl}
                      aria-label="Startmonat"
                      value={e.start}
                      disabled={aus}
                      onChange={(ev) => setze({ start: Number(ev.target.value) })}
                    >
                      {START_WAHL.map((w) => (
                        <option key={w.wert} value={w.wert}>
                          {w.label}
                        </option>
                      ))}
                    </select>
                    {!teiltJahr(e.monate) && (
                      <select
                        className={styles.auswahl}
                        aria-label="Startjahr"
                        value={e.jahr}
                        disabled={aus}
                        onChange={(ev) => setze({ jahr: Number(ev.target.value) })}
                      >
                        {jahre.map((j) => (
                          <option key={j} value={j}>
                            {j}
                          </option>
                        ))}
                      </select>
                    )}
                  </span>
                </div>
                <div className={`${styles.zeile} ${styles.umbr}`}>
                  <span className={styles.lab}>
                    Mindestens {imAbschnitt(e.monate)}
                    <small>{mindestensSatz(minAlle, e.monate)}</small>
                  </span>
                  <ZahlWahl
                    label="Mindestens"
                    wert={minAlle}
                    min={0}
                    max={GRENZE_ZAHL}
                    text={malText}
                    disabled={aus}
                    onChange={(n) => n !== null && setze({ min: n === 0 ? '' : String(n) })}
                  />
                  {z.fehler.min && (
                    <span className={styles.zeilenFehler} role="alert">
                      {z.fehler.min}
                    </span>
                  )}
                </div>
                <div className={`${styles.zeile} ${styles.umbr}`}>
                  <span className={styles.lab}>
                    Höchstens {imAbschnitt(e.monate)}
                    <small>{hoechstensSatz(maxAlle, e.monate)}</small>
                  </span>
                  <ZahlWahl
                    label="Höchstens"
                    wert={maxAlle}
                    min={0}
                    max={GRENZE_ZAHL}
                    ohneGrenze
                    ausKeineGrenze={Math.max(minAlle, 1)}
                    text={malText}
                    disabled={aus}
                    onChange={(n) => setze({ max: n === null ? '' : String(n) })}
                  />
                  {(z.fehler.max ?? z.fehler.standard) && (
                    <span className={styles.zeilenFehler} role="alert">
                      {z.fehler.max ?? z.fehler.standard}
                    </span>
                  )}
                </div>
                <label className={styles.zeile}>
                  <span>Zwei Dienste am selben Tag</span>
                  <select
                    className={styles.auswahl}
                    value={e.zaehlen}
                    disabled={aus}
                    onChange={(ev) => setze({ zaehlen: ev.target.value as Zaehlart })}
                  >
                    {ZAEHLEN_WAHL.map((w) => (
                      <option key={w.wert} value={w.wert}>
                        {w.label}
                      </option>
                    ))}
                  </select>
                </label>

                {z.mitgliederLaedt && (
                  <p className={styles.leise} role="status">
                    Personen werden geladen …
                  </p>
                )}
                {z.mitgliederFehler && (
                  <div className={styles.hinweis}>
                    <p className={styles.fehler} role="alert">
                      Die Personen der Dienstgruppe konnten nicht geladen werden. Ausnahmen für
                      einzelne Personen sind bis dahin nicht zu sehen.
                    </p>
                    <TextKnopf onClick={z.mitgliederNeu}>Nochmal versuchen</TextKnopf>
                  </div>
                )}
                {(mitEigenen.length > 0 || waehlbar.length > 0) && (
                  <p className={styles.ueberschrift}>Ausnahmen</p>
                )}
                {mitEigenen.length > 0 && (
                  <ul className={styles.personen} aria-label="Ausnahmen je Person">
                    {mitEigenen.map((m) => {
                      const w = wirksam(m.id);
                      return (
                        <li key={m.id} className={`${styles.zeile} ${styles.person}`}>
                          <span className={styles.lab}>
                            {m.name}
                            {m.keinMitglied && <small>nicht in der Gruppe</small>}
                            <small>{ausnahmeText(w.min, w.max)}</small>
                          </span>
                          <span className={styles.bereich}>
                            <TextKnopf
                              disabled={aus}
                              ariaLabel={`${m.name}: Werte ändern`}
                              onClick={() => setOffen(m.id)}
                            >
                              Ändern
                            </TextKnopf>
                            <ZeilenKnopf
                              label={`${m.name}: wieder wie alle`}
                              disabled={aus}
                              onClick={() => zeileEntfernen(m.id)}
                            >
                              <Icon name="x" size={14} />
                            </ZeilenKnopf>
                          </span>
                          {feldFehler(m.id) && (
                            <span className={styles.zeilenFehler} role="alert">
                              {feldFehler(m.id)}
                            </span>
                          )}
                        </li>
                      );
                    })}
                  </ul>
                )}
                {waehlbar.length > 0 && (
                  <div className={styles.dazu}>
                    <TextKnopf disabled={aus} onClick={() => setWaehltPerson(true)}>
                      + Ausnahme für eine Person
                    </TextKnopf>
                  </div>
                )}
                {verborgeneFehler && (
                  <p className={styles.fehler} role="alert">
                    Bei einer Person, die hier nicht zu sehen ist, passen die Werte nicht.
                  </p>
                )}
              </>
            )}
          </Regel>

          <Regel
            name={FOLGE_SCHALTER}
            an={e.folgeAn}
            disabled={aus}
            umschalten={() => setze({ folgeAn: !e.folgeAn })}
          >
            {e.folgeAn && (
              <div className={styles.zeile}>
                <span>Höchstens in Folge</span>
                <span className={styles.bereich}>
                  <input
                    type="text"
                    inputMode="numeric"
                    className={styles.zahl}
                    aria-label="Höchstens in Folge"
                    value={e.folgeMax}
                    maxLength={3}
                    aria-invalid={!!z.fehler.folgeMax}
                    disabled={aus}
                    onChange={(ev) => setze({ folgeMax: ev.target.value })}
                  />
                  {terminWort(Number(e.folgeMax))}
                </span>
                {z.fehler.folgeMax && (
                  <span className={styles.zeilenFehler} role="alert">
                    {z.fehler.folgeMax}
                  </span>
                )}
              </div>
            )}
          </Regel>

          <Regel
            name={VORRANG_SCHALTER}
            an={e.vorrangAn}
            disabled={aus}
            umschalten={() => setze({ vorrangAn: !e.vorrangAn })}
          >
            {e.vorrangAn && (
              <div className={styles.woerterZeile}>
                {e.woerter.length > 0 && (
                  <ul className={styles.woerter} aria-label="Zuerst, wenn der Name enthält">
                    {e.woerter.map((w) => (
                      <li key={w}>
                        <span>{w}</span>
                        <ZeilenKnopf
                          label={`${w} entfernen`}
                          disabled={aus}
                          onClick={() => {
                            z.wortFehlerLoeschen();
                            setze({ woerter: e.woerter.filter((x) => x !== w) });
                          }}
                        >
                          <Icon name="x" size={14} />
                        </ZeilenKnopf>
                      </li>
                    ))}
                  </ul>
                )}
                <div className={styles.wortNeu}>
                  <input
                    type="text"
                    className={styles.wortFeld}
                    aria-label="Neues Stichwort"
                    aria-invalid={!!z.wortFehler || !!z.fehler.woerter}
                    placeholder="Wort im Namen, z. B. Ostern"
                    value={z.neuesWort}
                    maxLength={60}
                    disabled={aus}
                    onChange={(ev) => {
                      z.setNeuesWort(ev.target.value);
                    }}
                    onKeyDown={wortEnter}
                    // Wer tippt und gleich „Speichern“ drückt, verliert das Wort nicht: Verlassen des Felds nimmt es auf.
                    onBlur={z.wortDazu}
                  />
                  <TextKnopf disabled={aus} onClick={z.wortDazu}>
                    Hinzufügen
                  </TextKnopf>
                </div>
                {(z.wortFehler ?? z.fehler.woerter) && (
                  <p className={styles.fehler} role="alert">
                    {z.wortFehler ?? z.fehler.woerter}
                  </p>
                )}
              </div>
            )}
          </Regel>

          <Regel
            name={SPERRE_SCHALTER}
            an={e.sperreBleibt}
            disabled={aus}
            umschalten={() => setze({ sperreBleibt: !e.sperreBleibt })}
          />

          <Erklaerung punkte={ZAUBER_ERKLAERUNG} />
        </>
      )}

      {waehltPerson && (
        <AuswahlFenster
          titel="Ausnahme für …"
          optionen={waehlbar.map((m) => ({
            label: m.name,
            onClick: () => {
              setWaehltPerson(false);
              setOffen(m.id);
              setze({ personen: { ...e?.personen, [String(m.id)]: ['', ''] } });
            },
          }))}
          onClose={() => setWaehltPerson(false)}
        />
      )}

      {offenePerson && (
        <Sheet
          title={offenePerson.name}
          onClose={personSchliessen}
          cancelLabel={null}
          knoepfe={<FensterKnopf onClick={personSchliessen}>Fertig</FensterKnopf>}
        >
          {(() => {
            const w = wirksam(offenePerson.id);
            return (
              <>
                <p className={styles.leise}>
                  Andere Werte als für alle ({ausnahmeText(minAlle, maxAlle)})
                </p>
                <div className={`${styles.zeile} ${styles.umbr}`}>
                  <span className={styles.lab}>Mindestens {imAbschnitt(e?.monate ?? 3)}</span>
                  <ZahlWahl
                    label={`${offenePerson.name}: mindestens`}
                    wert={w.min}
                    min={0}
                    max={GRENZE_ZAHL}
                    text={malText}
                    disabled={aus}
                    onChange={(n) => n !== null && setzePerson(offenePerson.id, 0, n)}
                  />
                </div>
                <div className={`${styles.zeile} ${styles.umbr}`}>
                  <span className={styles.lab}>Höchstens {imAbschnitt(e?.monate ?? 3)}</span>
                  <ZahlWahl
                    label={`${offenePerson.name}: höchstens`}
                    wert={w.max}
                    min={0}
                    max={GRENZE_ZAHL}
                    ausKeineGrenze={1}
                    text={malText}
                    disabled={aus}
                    onChange={(n) => n !== null && setzePerson(offenePerson.id, 1, n)}
                  />
                </div>
                {feldFehler(offenePerson.id) && (
                  <p className={styles.fehler} role="alert">
                    {feldFehler(offenePerson.id)}
                  </p>
                )}
              </>
            );
          })()}
        </Sheet>
      )}
    </>
  );
}
