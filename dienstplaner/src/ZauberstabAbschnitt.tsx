import { useState, type KeyboardEvent } from 'react';
import { ConfirmDialog } from '@ui/fenster/ConfirmDialog';
import { FensterKnopf } from '@ui/fenster/FensterKnopf';
import { Sheet } from '@ui/fenster/Sheet';
import { HANDY_BREITE, useMedienAbfrage } from '@ui/bedienung/useMedienAbfrage';
import { SchalterKnopf } from '@ui/bedienung/SchalterKnopf';
import { TextKnopf } from '@ui/bedienung/TextKnopf';
import { ZeilenKnopf } from '@ui/bedienung/ZeilenKnopf';
import { Icon } from '@ui/icons/icons';
import { wortHinzufuegen } from '@shared/dienstplan/vorrang';
import type { ZauberEntwurf } from '@shared/dienstplan/zauberRegelnFormular';
import {
  BLOCK_WAHL,
  FOLGE_AUS_SATZ,
  FOLGE_SCHALTER,
  folgeAnSatz,
  SPERRE_SATZ,
  SPERRE_SCHALTER,
  terminWort,
  VORRANG_AN_SATZ,
  VORRANG_AUS_SATZ,
  VORRANG_EINZELN_SATZ,
  VORRANG_SCHALTER,
  VORRANG_WOERTER_TITEL,
  zielBereichText,
} from './zielTexte';
import type { ZauberRegelnZustand } from './useZauberRegeln';
import fenster from './EinstellungenSeite.module.scss';
import styles from './ZauberstabAbschnitt.module.scss';

const ZAEHLEN_WAHL: { wert: 'tag' | 'dienst'; label: string; erklaerung: string }[] = [
  {
    wert: 'tag',
    label: 'Je Tag einmal',
    erklaerung: 'Mehrere Dienste am selben Tag zählen einmal.',
  },
  { wert: 'dienst', label: 'Je Dienst', erklaerung: 'Jeder Dienst zählt für sich.' },
];

/**
 * **Abschnitt „Zauberstab“** auf der Seite „Einstellungen“ (Z1-1, Entwurf `z1-zauberstab-regeln.html` Bild 2): je Dienstgruppe
 * ein Ziel je Person und Zeitraum – mindestens und höchstens so oft dran, als Standard der Gruppe und je Person abweichend.
 * Darunter der zweite Schalter „Nicht zu oft hintereinander“ (Z1-2): höchstens N Termine in Folge, unabhängig vom Ziel.
 * Das Rechnen steht in `shared/dienstplan/zauberRegeln*.ts`, Lesen und Speichern im Hook `useZauberRegeln`; gespeichert wird
 * mit dem einen „Speichern“ der Seite. Am Handy steht je Person eine Zeile „1–3“, ein Tipp öffnet ein kleines Fenster.
 */
export function ZauberstabAbschnitt({
  z,
  gesperrt,
}: {
  z: ZauberRegelnZustand;
  /** Die Seite speichert gerade. */
  gesperrt: boolean;
}) {
  const handy = useMedienAbfrage(HANDY_BREITE);
  const [person, setPerson] = useState<{ id: number; name: string } | null>(null);
  // „Wichtige Termine zuerst“ (Z1-3): das Feld für ein neues Stichwort und sein Fehlertext – nur die Eingabe, nicht der Entwurf.
  const [neuesWort, setNeuesWort] = useState('');
  const [wortFehler, setWortFehler] = useState<string | null>(null);
  const e = z.entwurf;
  const aus = gesperrt || !z.schreibbar;
  const setze = (teil: Partial<ZauberEntwurf>) => e && z.setEntwurf({ ...e, ...teil });
  const setzePerson = (id: number, nr: 0 | 1, t: string) => {
    if (!e) return;
    const alt = e.personen[String(id)] ?? ['', ''];
    const neu: [string, string] = nr === 0 ? [t, alt[1]] : [alt[0], t];
    setze({ personen: { ...e.personen, [String(id)]: neu } });
  };
  const standardZuruecksetzen = (id: number) => {
    if (!e) return;
    const rest = { ...e.personen };
    delete rest[String(id)];
    setze({ personen: rest });
  };

  const wortDazu = () => {
    if (!e) return;
    if (neuesWort.trim() === '') return;
    const r = wortHinzufuegen(e.woerter, neuesWort);
    if ('fehler' in r) {
      setWortFehler(r.fehler);
      return;
    }
    setWortFehler(null);
    setNeuesWort('');
    setze({ woerter: r.woerter });
  };
  const wortEnter = (ev: KeyboardEvent<HTMLInputElement>) => {
    if (ev.key !== 'Enter') return;
    // Enter schickt hier nichts ab (die Seite hat ihr eigenes „Speichern“) – er fügt das Stichwort hinzu.
    ev.preventDefault();
    wortDazu();
  };

  const standardMin = e && e.min.trim() !== '' ? e.min.trim() : '0';
  const standardMax = e && e.max.trim() !== '' ? e.max.trim() : 'keine';
  const zusammen = (id: number): string => {
    const p = e?.personen[String(id)];
    if (!p || (p[0].trim() === '' && p[1].trim() === '')) return 'Standard';
    const a = p[0].trim() === '' ? standardMin : p[0].trim();
    const b = p[1].trim() === '' ? (e?.max.trim() ?? '') : p[1].trim();
    return b === '' ? `ab ${a}` : `${a}–${b}`;
  };

  const feldFehler = (id: number): string | null =>
    z.fehler[`p${id}min`] ?? z.fehler[`p${id}max`] ?? z.fehler[`p${id}`] ?? null;
  /** Ein Zahlfeld einer Person (nr 0 = mindestens, 1 = höchstens) – leer zeigt den Standard als graue Vorgabe. */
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
        onChange={(ev) => setzePerson(id, nr, ev.target.value)}
      />
    );
  };
  const hatEigenes = (id: number) => zusammen(id) !== 'Standard';
  // Fehler an Personen, die nicht (mehr) in der Tabelle stehen – sonst bliebe das Speichern ohne sichtbaren Grund gesperrt.
  const gezeigt = new Set((z.mitglieder ?? []).map((m) => String(m.id)));
  const verborgeneFehler = Object.keys(z.fehler).some((k) => {
    const m = /^p(\d+)/.exec(k);
    return m !== null && !gezeigt.has(m[1]);
  });

  return (
    <section aria-labelledby="zauber-titel" className={styles.abschnitt}>
      <div className={styles.kopf}>
        <h3 id="zauber-titel">Zauberstab</h3>
        {z.gruppen.length > 1 && (
          <select
            className={styles.wahl}
            aria-label="Dienstgruppe für den Zauberstab"
            value={z.gewaehlt ?? ''}
            disabled={gesperrt}
            onChange={(ev) => z.waehle(Number(ev.target.value))}
          >
            {z.gruppen.map((g) => (
              <option key={g.id} value={g.id}>
                {g.name}
              </option>
            ))}
          </select>
        )}
      </div>
      {z.gruppen.length === 1 && <p className={styles.leise}>Für {z.gruppen[0].name}.</p>}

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
          <SchalterKnopf an={e.an} disabled={aus} onClick={() => setze({ an: !e.an })}>
            Ziel je Person und Zeitraum
          </SchalterKnopf>
          <p className={styles.leise}>
            {e.an
              ? 'Der Zauberstab schlägt zuerst die vor, die noch unter ihrem Mindestwert liegen, und lässt niemanden über den Höchstwert. Er rechnet so nur für diese Dienstgruppe.'
              : 'Aus: Der Zauberstab rechnet wie ChurchTools, ohne eigene Regeln.'}
          </p>

          {e.an && (
            <>
              <p id="zauber-zeitraum" className={styles.feldName}>
                Zeitraum
              </p>
              <div className={fenster.wahl} role="radiogroup" aria-labelledby="zauber-zeitraum">
                {BLOCK_WAHL.map((w) => (
                  <label key={w.wert}>
                    <input
                      type="radio"
                      name="zauber-zeitraum"
                      checked={e.monate === w.wert}
                      disabled={aus}
                      onChange={() => setze({ monate: w.wert })}
                    />
                    <span>
                      {w.label}
                      <small>{w.bloecke}</small>
                    </span>
                  </label>
                ))}
              </div>

              <p id="zauber-zaehlen" className={styles.feldName}>
                Gezählt wird
              </p>
              <div className={fenster.wahl} role="radiogroup" aria-labelledby="zauber-zaehlen">
                {ZAEHLEN_WAHL.map((w) => (
                  <label key={w.wert}>
                    <input
                      type="radio"
                      name="zauber-zaehlen"
                      checked={e.zaehlen === w.wert}
                      disabled={aus}
                      onChange={() => setze({ zaehlen: w.wert })}
                    />
                    <span>
                      {w.label}
                      <small>{w.erklaerung}</small>
                    </span>
                  </label>
                ))}
              </div>

              <p className={styles.feldName}>Standard für alle</p>
              <div className={styles.standard}>
                <label>
                  mindestens
                  <input
                    type="text"
                    inputMode="numeric"
                    className={styles.zahl}
                    placeholder="0"
                    value={e.min}
                    maxLength={3}
                    aria-invalid={!!(z.fehler.min ?? z.fehler.standard)}
                    disabled={aus}
                    onChange={(ev) => setze({ min: ev.target.value })}
                  />
                </label>
                <label>
                  höchstens
                  <input
                    type="text"
                    inputMode="numeric"
                    className={styles.zahl}
                    placeholder="keine Obergrenze"
                    value={e.max}
                    maxLength={3}
                    aria-invalid={!!(z.fehler.max ?? z.fehler.standard)}
                    disabled={aus}
                    onChange={(ev) => setze({ max: ev.target.value })}
                  />
                </label>
              </div>
              {(z.fehler.min ?? z.fehler.max ?? z.fehler.standard) && (
                <p className={styles.fehler} role="alert">
                  {z.fehler.min ?? z.fehler.max ?? z.fehler.standard}
                </p>
              )}
              <p className={styles.leise}>
                Höchstens leer lassen = keine Obergrenze. „0“ bei höchstens heißt: nie vorschlagen.
              </p>

              {z.mitgliederLaedt && (
                <p className={styles.leise} role="status">
                  Personen werden geladen …
                </p>
              )}
              {z.mitgliederFehler && (
                <>
                  <p className={styles.fehler} role="alert">
                    Die Personen der Dienstgruppe konnten nicht geladen werden – bis dahin gibt es
                    nur den Standard.
                  </p>
                  <TextKnopf onClick={z.mitgliederNeu}>Nochmal versuchen</TextKnopf>
                </>
              )}
              {z.mitglieder && z.mitglieder.length > 0 && (
                <>
                  <p className={styles.feldName}>Abweichend je Person</p>
                  <ul className={styles.personen} aria-label="Ziele je Person">
                    <li className={`${styles.kopfZeile}`} aria-hidden="true">
                      <span>Person</span>
                      {!handy && <span>mindestens</span>}
                      {!handy && <span>höchstens</span>}
                      <span />
                    </li>
                    {z.mitglieder.map((m) => (
                      <li key={m.id} className={feldFehler(m.id) ? styles.mitFehler : undefined}>
                        <span className={styles.name}>
                          {m.name}
                          {m.keinMitglied && (
                            <span className={styles.keinMitglied}> · nicht in der Gruppe</span>
                          )}
                        </span>
                        {handy ? (
                          <TextKnopf
                            disabled={aus}
                            ariaLabel={`${m.name}: Ziel ändern`}
                            onClick={() => setPerson({ id: m.id, name: m.name })}
                          >
                            {zusammen(m.id)}
                          </TextKnopf>
                        ) : (
                          <>
                            {personFeld(m.id, m.name, 0)}
                            {personFeld(m.id, m.name, 1)}
                            <span className={styles.rechts}>
                              {hatEigenes(m.id) ? (
                                <TextKnopf
                                  disabled={aus}
                                  ariaLabel={`${m.name}: wieder Standard`}
                                  onClick={() => standardZuruecksetzen(m.id)}
                                >
                                  Standard
                                </TextKnopf>
                              ) : (
                                <span className={styles.leise}>Standard</span>
                              )}
                            </span>
                          </>
                        )}
                        {feldFehler(m.id) && (
                          <span className={styles.zeilenFehler} role="alert">
                            {feldFehler(m.id)}
                          </span>
                        )}
                      </li>
                    ))}
                  </ul>
                  <p className={styles.leise}>
                    Leer lassen heißt: es gilt der Standard (
                    {zielBereichText({
                      min: Number(standardMin) || 0,
                      max: e.max.trim() === '' ? null : Number(e.max),
                    })}
                    ).
                  </p>
                </>
              )}
              {verborgeneFehler && (
                <p className={styles.fehler} role="alert">
                  Bei einer Person, die nicht mehr in der Gruppe ist, passen die Werte nicht mehr
                  zum Standard.
                </p>
              )}
              {z.fehlerAnzahl > 0 && (
                <p className={styles.fehler} role="status">
                  Bitte die markierten Felder prüfen – gespeichert wird erst danach.
                </p>
              )}
            </>
          )}

          {/* „Nicht zu oft hintereinander“ (Z1-2): ein eigener Schalter, unabhängig vom Ziel. */}
          <div className={styles.folge}>
            <SchalterKnopf
              an={e.folgeAn}
              disabled={aus}
              onClick={() => setze({ folgeAn: !e.folgeAn })}
            >
              {FOLGE_SCHALTER}
            </SchalterKnopf>
            {e.folgeAn ? (
              <>
                <div className={styles.standard}>
                  <label>
                    Höchstens
                    <input
                      type="text"
                      inputMode="numeric"
                      className={styles.zahl}
                      value={e.folgeMax}
                      maxLength={3}
                      aria-invalid={!!z.fehler.folgeMax}
                      disabled={aus}
                      onChange={(ev) => setze({ folgeMax: ev.target.value })}
                    />
                    {terminWort(Number(e.folgeMax))} in Folge
                  </label>
                </div>
                {z.fehler.folgeMax && (
                  <p className={styles.fehler} role="alert">
                    {z.fehler.folgeMax}
                  </p>
                )}
                <p className={styles.leise}>{folgeAnSatz(z.gruppe?.name ?? 'die Dienstgruppe')}</p>
              </>
            ) : (
              <p className={styles.leise}>{FOLGE_AUS_SATZ}</p>
            )}
          </div>

          {/* „Wichtige Termine zuerst planen“ (Z1-3): ein dritter Schalter, unabhängig von Ziel und Folge. */}
          <div className={styles.folge}>
            <SchalterKnopf
              an={e.vorrangAn}
              disabled={aus}
              onClick={() => setze({ vorrangAn: !e.vorrangAn })}
            >
              {VORRANG_SCHALTER}
            </SchalterKnopf>
            {e.vorrangAn ? (
              <>
                <p className={styles.leise}>{VORRANG_AN_SATZ}</p>
                <p id="zauber-woerter" className={styles.feldName}>
                  {VORRANG_WOERTER_TITEL}
                </p>
                {e.woerter.length > 0 && (
                  <ul className={styles.woerter} aria-labelledby="zauber-woerter">
                    {e.woerter.map((w) => (
                      <li key={w}>
                        <span>{w}</span>
                        <ZeilenKnopf
                          label={`${w} entfernen`}
                          disabled={aus}
                          onClick={() => {
                            setWortFehler(null);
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
                    aria-invalid={!!wortFehler || !!z.fehler.woerter}
                    placeholder="z. B. Weihnachten"
                    value={neuesWort}
                    maxLength={60}
                    disabled={aus}
                    onChange={(ev) => {
                      setNeuesWort(ev.target.value);
                      setWortFehler(null);
                    }}
                    onKeyDown={wortEnter}
                    // Wer tippt und gleich „Speichern“ drückt, verliert das Wort nicht: Verlassen des Felds nimmt es auf.
                    onBlur={wortDazu}
                  />
                  <TextKnopf disabled={aus} onClick={wortDazu}>
                    Hinzufügen
                  </TextKnopf>
                </div>
                {(wortFehler ?? z.fehler.woerter) && (
                  <p className={styles.fehler} role="alert">
                    {wortFehler ?? z.fehler.woerter}
                  </p>
                )}
                <p className={styles.leise}>{VORRANG_EINZELN_SATZ}</p>
              </>
            ) : (
              <p className={styles.leise}>{VORRANG_AUS_SATZ}</p>
            )}
          </div>

          {/* „Sperre bleibt“ (Z2): ob ein gesperrter Platz nach dem Eintragen gesperrt bleibt – gilt für die Dienstgruppe. */}
          <div className={styles.folge}>
            <SchalterKnopf
              an={e.sperreBleibt}
              disabled={aus}
              onClick={() => setze({ sperreBleibt: !e.sperreBleibt })}
            >
              {SPERRE_SCHALTER}
            </SchalterKnopf>
            <p className={styles.leise}>{SPERRE_SATZ}</p>
          </div>
        </>
      )}

      {person && e && (
        <Sheet
          title={person.name}
          onClose={() => setPerson(null)}
          cancelLabel={null}
          knoepfe={<FensterKnopf onClick={() => setPerson(null)}>Fertig</FensterKnopf>}
        >
          <p className={styles.leise}>Leer lassen heißt: es gilt der Standard.</p>
          <div className={`${styles.standard} ${styles.untereinander}`}>
            <label>
              mindestens
              {personFeld(person.id, person.name, 0)}
            </label>
            <label>
              höchstens
              {personFeld(person.id, person.name, 1)}
            </label>
          </div>
          {feldFehler(person.id) && (
            <p className={styles.fehler} role="alert">
              {feldFehler(person.id)}
            </p>
          )}
          {hatEigenes(person.id) && (
            <TextKnopf onClick={() => standardZuruecksetzen(person.id)}>Wieder Standard</TextKnopf>
          )}
        </Sheet>
      )}
      {z.wechselFrage !== null && (
        <ConfirmDialog
          title="Änderungen verwerfen?"
          message={`Der Zauberstab für ${z.gruppe?.name ?? 'diese Dienstgruppe'} ist noch nicht gespeichert. Beim Wechsel gehen die Änderungen verloren.`}
          confirmLabel="Verwerfen und wechseln"
          onConfirm={z.wechselBestaetigen}
          onCancel={z.wechselAbbrechen}
        />
      )}
    </section>
  );
}
