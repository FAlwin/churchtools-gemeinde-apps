import { useState } from 'react';
import { AuswahlFenster } from '@ui/bedienung/OptionWaehlen';
import { LeisesPlus } from '@ui/bedienung/LeisesPlus';
import { TextKnopf } from '@ui/bedienung/TextKnopf';
import { ZeilenKnopf } from '@ui/bedienung/ZeilenKnopf';
import { Etikett } from '@ui/bedienung/Etikett';
import { KlickZeile } from '@ui/bedienung/KlickZeile';
import { Icon } from '@ui/icons/icons';
import { hilfsgruppenName } from '@shared/dienstplan/abfrageAutomatik';
import { tagKurz } from '@shared/ct/datum';
import { SchalterKnopf } from '@ui/bedienung/SchalterKnopf';
import { erinnerungenAn, GRENZEN, type Erinnerungspunkt } from '@shared/dienstplan/abfragen';
import {
  PLATZHALTER_BETREFF,
  PLATZHALTER_TEXT,
  standardText,
  unbekannteStellen,
} from '@shared/dienstplan/abfrageMail';
import {
  ART_NAMEN,
  artenZumHinzufuegen,
  belegteVorFristTage,
  mitErinnerungen,
  mitGeaendertemPunkt,
  mitNeuemPunkt,
  mailIstStandard,
  ohnePunkt,
  vorschau,
  wirksamerPlan,
  type Punktart,
} from '@shared/dienstplan/abfragePlan';
import {
  PLAN_GILT_AB_NAECHSTER,
  ERINNERUNGEN_ERKLAERUNG,
  MAILS_AUS,
  MAILS_SCHALTER,
  mailsAusLaufend,
  VERFUEGBARKEIT_ERKLAERUNG,
  VERFUEGBARKEIT_WAHL,
} from './abfragenTexte';
import { BEREICH_TITEL_ID } from './einstellungenTexte';
import { Erklaerung } from './Erklaerung';
import { MailtextFenster } from './MailtextFenster';
import type { ErinnerungsplanZustand } from './useErinnerungsplan';
import karten from './EinstellungenKarten.module.scss';
import styles from './ErinnerungsplanAbschnitt.module.scss';

const bereich = (g: { min: number; max: number }) =>
  Array.from({ length: g.max - g.min + 1 }, (_, i) => g.min + i);

const HINZUFUEGEN: Record<Punktart, string> = {
  oeffnen: ART_NAMEN.oeffnen,
  vorFrist: 'Einige Tage vor der Frist',
  frist: ART_NAMEN.frist,
  nachFrist: 'Nach der Frist, wiederholt',
};

/**
 * **Lesen, Laden und Fehler der Erinnerungen** – für BEIDE Bereiche, die aus einem Dokument leben („Verfügbarkeit fragen“ und
 * „Erinnerungen per Mail“, EO-1): Ein Lesefehler oder ein unlesbarer Wert sperrt beide, und beide sagen es gleich und bieten
 * „Nochmal versuchen“ an. Eine Komponente, damit die zwei Seiten nicht auseinanderlaufen.
 */
export function ErinnerungenLesestatus({ z }: { z: ErinnerungsplanZustand }) {
  return (
    <>
      {z.laedt && (
        <p className={karten.leise} role="status">
          Wird geladen …
        </p>
      )}
      {z.unlesbarText && (
        <p className={karten.fehler} role="alert">
          {z.unlesbarText}
        </p>
      )}
      {z.lesefehler && (
        <>
          <p className={karten.fehler} role="alert">
            {z.lesefehler}
          </p>
          <TextKnopf onClick={z.neuLesen}>Nochmal versuchen</TextKnopf>
        </>
      )}
      {(z.unlesbarText || z.lesefehler) && (
        <p className={karten.leise}>Die Einstellungen lassen sich so nicht ändern.</p>
      )}
    </>
  );
}

/**
 * **Bereich „Verfügbarkeit fragen“** (V-2, seit EO-1 eine eigene Unterseite der Einstellungen, seit EO-3 kompakt): die Art der
 * Abfrage als Karte mit zwei Auswahlzeilen und kurzer Unterzeile; was die Planer davon sehen, steht unter „Wie funktioniert
 * das?“. Sie gilt sofort, nicht erst ab der nächsten Abfrage. Gespeichert wird mit dem einen „Speichern“ der Seite
 * (`useErinnerungsplan`). Die Überschrift der Unterseite benennt die Radiogruppe.
 */
export function VerfuegbarkeitAbschnitt({
  z,
  gesperrt,
}: {
  z: ErinnerungsplanZustand;
  /** Die Seite speichert gerade. */
  gesperrt: boolean;
}) {
  const aus = gesperrt || !z.schreibbar;
  return (
    <>
      <ErinnerungenLesestatus z={z} />
      {z.entwurf && z.schreibbar && (
        <>
          <div className={karten.karte} role="radiogroup" aria-labelledby={BEREICH_TITEL_ID}>
            {VERFUEGBARKEIT_WAHL.map((w) => (
              <label key={w.wert} className={`${karten.zeile} ${karten.wahlZeile}`}>
                <input
                  type="radio"
                  name="verfuegbarkeit-art"
                  checked={z.art === w.wert}
                  disabled={aus}
                  onChange={() => z.setArt(w.wert)}
                />
                <span className={karten.lab}>
                  {w.label}
                  <small>{w.kurz}</small>
                </span>
              </label>
            ))}
          </div>
          <Erklaerung punkte={VERFUEGBARKEIT_ERKLAERUNG} />
        </>
      )}
    </>
  );
}

/**
 * **Bereich „Erinnerungen per Mail“** (R-4, Entwurf `runden-entwurf.html` Schritt 1; seit EO-1 eine eigene Unterseite der
 * Einstellungen, seit EO-3 kompakt – Entwurf `erinnerungen-kompakt.html`): je Dienstgruppe frei einstellbar, wann erinnert wird.
 * Drei Karten – der Schalter, die Zeitpunkte, und darunter zwei Zeilen: **„Mailtext ›“** (öffnet das Fenster `MailtextFenster`)
 * und „In ChurchTools“. Dazwischen der **Stand** (läuft gerade, Vorschau) – immer sichtbar. Alle Erklärsätze stehen gesammelt
 * unter „Wie funktioniert das?“.
 *
 * Das Rechnen steht in `shared/dienstplan/abfragePlan.ts`, Lesen und Speichern im Hook `useErinnerungsplan`; gespeichert wird
 * mit dem einen „Speichern“ der Seite. Die Gruppenwahl liegt über allen Dienstgruppen-Bereichen (`useGruppenWahl`), „Einrichten …“
 * öffnet die Seite selbst (`EinrichtenFenster`, ein Fenster über allem). **Eine Warnung zu unbekannten Platzhaltern steht auch
 * in der Zeile „Mailtext“**, nicht nur im Fenster.
 */
export function ErinnerungsplanAbschnitt({
  z,
  gesperrt,
}: {
  z: ErinnerungsplanZustand;
  /** Das Fenster speichert gerade. */
  gesperrt: boolean;
}) {
  const [hinzufuegen, setHinzufuegen] = useState(false);
  const [mailtextOffen, setMailtextOffen] = useState(false);
  const e = z.entwurf;
  const aus = gesperrt || !z.schreibbar;

  const punkte = (neu: Erinnerungspunkt[]) => e && z.setEntwurf({ ...e, punkte: neu });
  const arten = e ? artenZumHinzufuegen(e.punkte) : [];

  // Unbekannte Platzhalter in Betreff und Text – je einmal, mit Klammern.
  const unbekannt =
    e === null
      ? []
      : [
          ...new Set([
            ...unbekannteStellen(e.betreff, PLATZHALTER_BETREFF),
            ...unbekannteStellen(e.text, PLATZHALTER_TEXT),
          ]),
        ];
  // Standard = Betreff und Text wie vorgegeben; der Text gleich welcher Art (`mailIstStandard`) – der Entwurf zeigt ihn schon in
  // der gewählten Art (`useErinnerungsplan`).
  const mailStandard = e !== null && mailIstStandard(e);
  const standard = standardText(z.art ?? 'zusagen');

  const mailsAn = e !== null && erinnerungenAn(e.punkte);

  const v =
    e && z.schreibbar && z.art !== null
      ? vorschau(wirksamerPlan(e, z.art), z.laufend, z.heute)
      : null;

  const darf = z.einrichten?.darf === true;
  const name = z.gruppe?.name ?? '';

  return (
    <>
      <ErinnerungenLesestatus z={z} />

      {e && z.schreibbar && (
        <>
          <div className={karten.karte}>
            <div className={karten.kopf}>
              <SchalterKnopf
                an={mailsAn}
                disabled={aus}
                onClick={() => z.setEntwurf(mitErinnerungen(e, !mailsAn))}
              >
                {MAILS_SCHALTER}
              </SchalterKnopf>
            </div>
          </div>
          {!mailsAn && <p className={karten.leise}>{MAILS_AUS}</p>}
          {!mailsAn && z.laufend && z.gespeichertAn && (
            <p className={karten.leise} role="status">
              {mailsAusLaufend(tagKurz(z.laufend.frist))}
            </p>
          )}
          {mailsAn && (
            <>
              <div className={karten.karte}>
                <ul className={styles.liste} aria-label="Erinnerungen">
                  {e.punkte.map((p, i) => (
                    <li
                      key={`${p.art}-${p.art === 'vorFrist' ? p.tage : i}`}
                      className={karten.zeile}
                    >
                      <span className={styles.wortReihe}>
                        {p.art === 'oeffnen' && ART_NAMEN.oeffnen}
                        {p.art === 'frist' && ART_NAMEN.frist}
                        {p.art === 'vorFrist' && (
                          <>
                            <select
                              className={karten.auswahl}
                              aria-label="Tage vor der Frist"
                              value={p.tage}
                              disabled={aus}
                              onChange={(ev) =>
                                punkte(
                                  mitGeaendertemPunkt(e.punkte, i, {
                                    art: 'vorFrist',
                                    tage: Number(ev.target.value),
                                  }),
                                )
                              }
                            >
                              {bereich(GRENZEN.tage).map((n) => (
                                <option
                                  key={n}
                                  value={n}
                                  disabled={belegteVorFristTage(e.punkte, i).includes(n)}
                                >
                                  {n}
                                </option>
                              ))}
                            </select>
                            {p.tage === 1 ? 'Tag' : 'Tage'} vor der Frist
                          </>
                        )}
                        {p.art === 'nachFrist' && (
                          <>
                            {/* Zwei Wortgruppen, die nie in sich umbrechen – so steht am Handy kein Komma am Zeilenanfang
                                (EO-3, Abnahme). */}
                            <span className={styles.gruppe}>
                              Nach der Frist
                              <span className={styles.mitKomma}>
                                <select
                                  className={karten.auswahl}
                                  aria-label="Wie oft nach der Frist"
                                  value={p.alleTage}
                                  disabled={aus}
                                  onChange={(ev) =>
                                    punkte(
                                      mitGeaendertemPunkt(e.punkte, i, {
                                        ...p,
                                        alleTage: Number(ev.target.value),
                                      }),
                                    )
                                  }
                                >
                                  {bereich(GRENZEN.tage).map((n) => (
                                    <option key={n} value={n}>
                                      {n === 1 ? 'jeden Tag' : `alle ${n} Tage`}
                                    </option>
                                  ))}
                                </select>
                                ,
                              </span>
                            </span>
                            <span className={styles.gruppe}>
                              höchstens
                              <select
                                className={karten.auswahl}
                                aria-label="Höchstens wie viele Erinnerungen nach der Frist"
                                value={p.hoechstens}
                                disabled={aus}
                                onChange={(ev) =>
                                  punkte(
                                    mitGeaendertemPunkt(e.punkte, i, {
                                      ...p,
                                      hoechstens: Number(ev.target.value),
                                    }),
                                  )
                                }
                              >
                                {bereich(GRENZEN.hoechstens).map((n) => (
                                  <option key={n} value={n}>
                                    {n}
                                  </option>
                                ))}
                              </select>
                              -mal
                            </span>
                          </>
                        )}
                      </span>
                      <ZeilenKnopf
                        label="Erinnerung entfernen"
                        disabled={aus}
                        onClick={() => punkte(ohnePunkt(e.punkte, i))}
                      >
                        <Icon name="x" size={16} />
                      </ZeilenKnopf>
                    </li>
                  ))}
                </ul>
                <div className={karten.dazu}>
                  <LeisesPlus
                    label="Erinnerung hinzufügen"
                    disabled={aus || arten.length === 0}
                    title={
                      arten.length === 0 && e.punkte.length >= GRENZEN.punkte
                        ? `Mehr als ${GRENZEN.punkte} Erinnerungen gehen nicht.`
                        : undefined
                    }
                    onClick={() => setHinzufuegen(true)}
                  />
                </div>
              </div>

              {/* Der Stand – Warnungen und „läuft gerade“ gehören nie hinter eine Erklärung. */}
              {(z.laufend || v) && (
                <div className={karten.stand}>
                  {z.laufend && <p role="status">{PLAN_GILT_AB_NAECHSTER}</p>}
                  {v && (
                    <p aria-label="Vorschau">
                      {v.kopf} →{' '}
                      {v.tage.length > 0
                        ? `Erinnerungen am ${v.tage.map(tagKurz).join(' · ')}`
                        : 'keine Erinnerung'}
                    </p>
                  )}
                </div>
              )}

              <div className={karten.karte}>
                <KlickZeile
                  className={karten.klickZeile}
                  onClick={() => {
                    if (!aus) setMailtextOffen(true);
                  }}
                >
                  <span className={karten.lab}>
                    Mailtext
                    <small>{mailStandard ? 'Standard' : 'Eigener Text'}</small>
                  </span>
                  {unbekannt.length > 0 && (
                    <Etikett ton="rot">{unbekannt.join(', ')} gibt es nicht</Etikett>
                  )}
                </KlickZeile>
                <div role="group" aria-label="In ChurchTools">
                  <div className={karten.zeile}>
                    <span className={karten.lab}>
                      In ChurchTools
                      <small>
                        {z.eingerichtet
                          ? 'Hilfsgruppe mit Routine ist da'
                          : 'Einmalig nötig, damit Mails von selbst rausgehen'}
                      </small>
                    </span>
                    {z.eingerichtet && (
                      <Etikett ton="gruen">
                        <Icon name="check" size={12} /> eingerichtet
                      </Etikett>
                    )}
                    {darf && (
                      <TextKnopf disabled={z.geaendert} onClick={z.einrichtenOeffnen}>
                        {z.eingerichtet ? 'Planer prüfen …' : 'Einrichten …'}
                      </TextKnopf>
                    )}
                  </div>
                  {darf && z.geaendert && (
                    <p className={karten.leise}>Erst speichern, dann einrichten.</p>
                  )}
                  {!z.eingerichtet && !darf && (
                    <p className={karten.leise}>
                      Bitte einen Admin, die Erinnerungen einzurichten.
                    </p>
                  )}
                </div>
              </div>
            </>
          )}
          <Erklaerung
            punkte={[
              ...ERINNERUNGEN_ERKLAERUNG,
              ...(z.eingerichtet
                ? [
                    {
                      wort: 'Hilfsgruppe',
                      text: `Gruppe „${hilfsgruppenName(name)}“ mit einer Routine, die diesen Plan verschickt.`,
                    },
                  ]
                : []),
            ]}
          />
        </>
      )}

      {mailtextOffen && e && (
        <MailtextFenster
          betreff={e.betreff}
          text={e.text}
          standardText={standard}
          onFertig={(neu) => {
            z.setEntwurf({ ...e, betreff: neu.betreff, text: neu.text });
            setMailtextOffen(false);
          }}
          onClose={() => setMailtextOffen(false)}
        />
      )}

      {hinzufuegen && e && (
        <AuswahlFenster
          titel="Erinnerung hinzufügen"
          onClose={() => setHinzufuegen(false)}
          optionen={arten.map((art) => ({
            label: HINZUFUEGEN[art],
            onClick: () => {
              setHinzufuegen(false);
              punkte(mitNeuemPunkt(e.punkte, art));
            },
          }))}
        />
      )}
    </>
  );
}
