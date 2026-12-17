import { useEffect, useRef, useState, type KeyboardEvent, type ReactNode } from 'react';
import { AuswahlFenster } from '@ui/bedienung/OptionWaehlen';
import { SchalterKnopf } from '@ui/bedienung/SchalterKnopf';
import { TextKnopf } from '@ui/bedienung/TextKnopf';
import { ZeilenKnopf } from '@ui/bedienung/ZeilenKnopf';
import { Icon } from '@ui/icons/icons';
import type { ZauberEntwurf } from '@shared/dienstplan/zauberRegelnFormular';
import type { Blocklaenge, Zaehlart } from '@shared/dienstplan/zauberRegeln';
import { Erklaerung } from './Erklaerung';
import {
  BLOCK_WAHL,
  FOLGE_SCHALTER,
  SPERRE_SCHALTER,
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

/**
 * **Bereich „Zauberstab“** der Einstellungen (Z1-1, eigene Unterseite seit EO-1, kompakt seit EO-2; Entwurf
 * `einstellungen-ordnung.html`): **eine Karte je Regel** – Ziel je Person, nicht zu oft hintereinander (Z1-2), wichtige Termine
 * zuerst (Z1-3), gesperrte Plätze (Z2). Alle Erklärungen stehen gesammelt unter „Wie funktioniert das?“.
 *
 * **Beim Ziel stehen nur die Personen mit eigenen Werten** (Alwin, 17.12.2026), nicht die ganze Dienstgruppe. Maßgeblich ist
 * der Schlüssel im Entwurf: „+ Andere Werte für eine Person“ legt ihn mit leeren Feldern an (die graue Vorgabe ist der Wert für
 * alle), ✕ entfernt ihn. Leere Felder fallen beim Speichern weg (`regelnAusEntwurf`) – die Zeile verschwindet also nicht beim
 * Tippen, und gespeichert wird nur, was wirklich abweicht.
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
  /** Gerade über „+ Andere Werte …“ dazugekommen – ihr erstes Feld bekommt den Fokus. */
  const [neuePerson, setNeuePerson] = useState<number | null>(null);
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
  const setzePerson = (id: number, nr: 0 | 1, t: string) => {
    if (!e) return;
    const alt = e.personen[String(id)] ?? ['', ''];
    const neu: [string, string] = nr === 0 ? [t, alt[1]] : [alt[0], t];
    setze({ personen: { ...e.personen, [String(id)]: neu } });
  };
  const zeileEntfernen = (id: number) => {
    if (!e) return;
    setNeuePerson(null);
    const rest = { ...e.personen };
    delete rest[String(id)];
    setze({ personen: rest });
  };

  const wortEnter = (ev: KeyboardEvent<HTMLInputElement>) => {
    if (ev.key !== 'Enter') return;
    // Enter schickt hier nichts ab (die Seite hat ihr eigenes „Speichern“) – er fügt das Stichwort hinzu.
    ev.preventDefault();
    z.wortDazu();
  };

  const standardMin = e && e.min.trim() !== '' ? e.min.trim() : '0';
  const standardMax = e && e.max.trim() !== '' ? e.max.trim() : '–';

  const feldFehler = (id: number): string | null =>
    z.fehler[`p${id}min`] ?? z.fehler[`p${id}max`] ?? z.fehler[`p${id}`] ?? null;
  /** Ein Zahlfeld einer Person (nr 0 = mindestens, 1 = höchstens) – leer zeigt den Wert für alle als graue Vorgabe. */
  const personFeld = (id: number, name: string, nr: 0 | 1) => {
    const p = e?.personen[String(id)] ?? ['', ''];
    const art = nr === 0 ? 'min' : 'max';
    return (
      <input
        type="text"
        inputMode="numeric"
        className={styles.zahl}
        aria-label={`${name}: ${nr === 0 ? 'mindestens' : 'höchstens'}`}
        aria-invalid={!!(z.fehler[`p${id}${art}`] ?? z.fehler[`p${id}`])}
        placeholder={nr === 0 ? standardMin : standardMax}
        value={p[nr]}
        maxLength={3}
        disabled={aus}
        autoFocus={nr === 0 && id === neuePerson}
        onChange={(ev) => setzePerson(id, nr, ev.target.value)}
      />
    );
  };
  const hatZeile = (id: number) => e?.personen[String(id)] !== undefined;
  const mitEigenen = (z.mitglieder ?? []).filter((m) => hatZeile(m.id));
  const waehlbar = (z.mitglieder ?? []).filter((m) => !m.keinMitglied && !hatZeile(m.id));
  // Fehler an Personen, deren Zeile nicht zu sehen ist (Mitglieder nicht geladen) – sonst bliebe das Speichern ohne sichtbaren
  // Grund gesperrt.
  const gezeigt = new Set(mitEigenen.map((m) => String(m.id)));
  const verborgeneFehler = Object.keys(z.fehler).some((k) => {
    const m = /^p(\d+)/.exec(k);
    return m !== null && !gezeigt.has(m[1]);
  });
  // Geprüft wird auch ein ausgeschaltetes Ziel. Ohne diesen Satz wäre „Speichern“ gesperrt und kein Feld zu sehen.
  const fehlerImZiel = Object.keys(z.fehler).some((k) => /^(min|max|standard|p\d)/.test(k));
  const standardFehler = z.fehler.min ?? z.fehler.max ?? z.fehler.standard;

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
                Hier ist noch ein Wert ungültig. Bitte einschalten und das markierte Feld prüfen.
              </p>
            )}
            {e.an && (
              <>
                <div className={styles.zeile}>
                  <span>Für alle</span>
                  <span className={styles.bereich}>
                    <input
                      type="text"
                      inputMode="numeric"
                      className={styles.zahl}
                      aria-label="mindestens"
                      placeholder="0"
                      value={e.min}
                      maxLength={3}
                      aria-invalid={!!(z.fehler.min ?? z.fehler.standard)}
                      disabled={aus}
                      onChange={(ev) => setze({ min: ev.target.value })}
                    />
                    bis
                    <input
                      type="text"
                      inputMode="numeric"
                      className={styles.zahl}
                      aria-label="höchstens"
                      placeholder="–"
                      value={e.max}
                      maxLength={3}
                      aria-invalid={!!(z.fehler.max ?? z.fehler.standard)}
                      disabled={aus}
                      onChange={(ev) => setze({ max: ev.target.value })}
                    />
                  </span>
                  {standardFehler && (
                    <span className={styles.zeilenFehler} role="alert">
                      {standardFehler}
                    </span>
                  )}
                </div>
                <label className={styles.zeile}>
                  <span>Zeitraum</span>
                  <select
                    className={styles.auswahl}
                    value={e.monate}
                    disabled={aus}
                    onChange={(ev) => setze({ monate: Number(ev.target.value) as Blocklaenge })}
                  >
                    {BLOCK_WAHL.map((w) => (
                      <option key={w.wert} value={w.wert}>
                        {w.label}
                      </option>
                    ))}
                  </select>
                </label>
                <label className={styles.zeile}>
                  <span>Zwei Dienste am Tag</span>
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
                      Die Personen der Dienstgruppe konnten nicht geladen werden. Andere Werte für
                      einzelne Personen sind bis dahin nicht zu sehen.
                    </p>
                    <TextKnopf onClick={z.mitgliederNeu}>Nochmal versuchen</TextKnopf>
                  </div>
                )}
                {mitEigenen.length > 0 && (
                  <ul className={styles.personen} aria-label="Andere Werte je Person">
                    {mitEigenen.map((m) => (
                      <li key={m.id} className={`${styles.zeile} ${styles.person}`}>
                        <span className={styles.name}>
                          {m.name}
                          {m.keinMitglied && <small>nicht in der Gruppe</small>}
                        </span>
                        <span className={styles.bereich}>
                          {personFeld(m.id, m.name, 0)}
                          bis
                          {personFeld(m.id, m.name, 1)}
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
                    ))}
                  </ul>
                )}
                {waehlbar.length > 0 && (
                  <div className={styles.dazu}>
                    <TextKnopf disabled={aus} onClick={() => setWaehltPerson(true)}>
                      + Andere Werte für eine Person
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
          titel="Andere Werte für …"
          optionen={waehlbar.map((m) => ({
            label: m.name,
            onClick: () => {
              setWaehltPerson(false);
              setNeuePerson(m.id);
              setze({ personen: { ...e?.personen, [String(m.id)]: ['', ''] } });
            },
          }))}
          onClose={() => setWaehltPerson(false)}
        />
      )}
    </>
  );
}
