import { useState } from 'react';
import { Sheet } from '@ui/fenster/Sheet';
import { FensterKnopf } from '@ui/fenster/FensterKnopf';
import { Segment } from '@ui/bedienung/Segment';
import { Entzogen } from '@ui/ct/fehler';
import { fehlerMeldung, type Fehlermeldung } from '@ui/ct/fehlerMeldung';
import { useLaden } from '@ui/ct/useLaden';
import type { GruppenRolle } from '@shared/ct/rollenRechte';
import { STUFEN, type PunkteVonMitgliedern, type Stufe } from '@shared/protokolle/einrichten';
import {
  gruppeEinrichten,
  ladeGruppe,
  vorschlag,
  type Kalender,
  type VerwaltungsGruppe,
  type Wahl,
} from './einrichten';
import styles from './GruppeEinrichten.module.scss';

type Laden =
  | { art: 'laedt' }
  | { art: 'fehler'; fehler: Fehlermeldung }
  | { art: 'fertig'; rollen: GruppenRolle[]; gespeichert: boolean };

/** Gespeicherte Stufen übernehmen; neue Rollen bekommen den Vorschlag. */
function wahlAus({ rollen, einstellung }: Awaited<ReturnType<typeof ladeGruppe>>): Wahl {
  const v = vorschlag(rollen);
  return einstellung
    ? {
        rollen: v.rollen.map((r) => einstellung.rollen.find((x) => x.rolle === r.rolle) ?? r),
        punkte: einstellung.punkte,
        kalender: einstellung.kalender,
      }
    : v;
}

/**
 * **Fenster „Gruppe einrichten“** (Bauplan S2-2, Entwurf 7): je Rolle Kein Zugriff · Lesen + eigene To-Dos ·
 * Schreibt mit (W16) · Leitung, wie Mitglieder Tagesordnungspunkte einbringen, und der Kalender für die Sitzungstermine. Speichern
 * dauert einige Sekunden (jeder Schritt wird nachgelesen) – solange ist der Knopf gesperrt; scheitert es, bleibt
 * das Fenster offen und sagt warum.
 */
export function GruppeEinrichten({
  modul,
  gruppe,
  kalender,
  onClose,
  onFertig,
  onVersuch,
}: {
  modul: number;
  gruppe: VerwaltungsGruppe;
  kalender: readonly Kalender[];
  onClose: () => void;
  onFertig: () => void;
  /** Jetzt wird gespeichert – auch ein gescheiterter Versuch kann schon etwas geschrieben haben. */
  onVersuch?: () => void;
}) {
  const geladen = useLaden(() => ladeGruppe(modul, gruppe.id), [modul, gruppe.id]).stand;
  const laden: Laden =
    geladen.art === 'fertig'
      ? {
          art: 'fertig',
          rollen: geladen.daten.rollen,
          gespeichert: geladen.daten.einstellung !== null,
        }
      : geladen.art === 'fehler'
        ? geladen
        : { art: 'laedt' };
  /** Im Fenster geändert – bis dahin gilt das Gespeicherte bzw. der Vorschlag. */
  const [eigene, setWahl] = useState<Wahl | null>(null);
  const wahl = eigene ?? (geladen.art === 'fertig' ? wahlAus(geladen.daten) : null);
  const [laeuft, setLaeuft] = useState(false);
  const [fehler, setFehler] = useState<Fehlermeldung | null>(null);
  /** Gespeichert, aber einzelne Rechte sind in ChurchTools bewusst entzogen. */
  const [entzogen, setEntzogen] = useState<string | null>(null);

  const stufeSetzen = (rolle: number, stufe: Stufe) => {
    if (wahl)
      setWahl({
        ...wahl,
        rollen: wahl.rollen.map((r) => (r.rolle === rolle ? { ...r, stufe } : r)),
      });
  };

  const speichern = () => {
    if (!wahl) return;
    setLaeuft(true);
    setFehler(null);
    onVersuch?.();
    gruppeEinrichten(modul, gruppe, wahl).then(onFertig, (e: unknown) => {
      if (e instanceof Entzogen) setEntzogen(e.message);
      else setFehler(fehlerMeldung(e));
      setLaeuft(false);
    });
  };

  // „Eingerichtet“ heißt: die Einstellung steht (sie wird als Letztes geschrieben). Die Liste sieht nur die
  // Kategorien – sind die da, die Einstellung aber nicht, ist ein früherer Versuch mittendrin gescheitert.
  // Solange geladen wird, gilt der Stand der Liste – sonst hieße eine eingerichtete Gruppe kurz „einrichten“.
  const gespeichert = laden.art === 'fertig' ? laden.gespeichert : gruppe.eingerichtet;
  const unvollstaendig = laden.art === 'fertig' && !laden.gespeichert && gruppe.eingerichtet;
  const titel = `${gespeichert ? 'Gruppe' : 'Gruppe einrichten'}: ${gruppe.name}`;
  if (entzogen !== null)
    return (
      <Sheet
        title={`Gruppe: ${gruppe.name}`}
        onClose={onFertig}
        cancelLabel={null}
        knoepfe={<FensterKnopf onClick={onFertig}>Fertig</FensterKnopf>}
      >
        <p className={styles.unter}>Die Gruppe ist eingerichtet.</p>
        <p role="status">{entzogen}</p>
      </Sheet>
    );
  return (
    <Sheet
      title={titel}
      onClose={onClose}
      beschaeftigt={laeuft}
      knoepfe={
        laden.art === 'fertig' && wahl ? (
          <FensterKnopf disabled={laeuft} onClick={speichern}>
            {laeuft
              ? gespeichert
                ? 'Wird gespeichert …'
                : 'Wird eingerichtet …'
              : gespeichert
                ? 'Speichern'
                : 'Einrichten'}
          </FensterKnopf>
        ) : null
      }
    >
      <p className={styles.unter}>Nur Admins dürfen das in ChurchTools – deshalb liegt es hier.</p>
      {laden.art === 'laedt' && <p className={styles.unter}>Wird geladen …</p>}
      {laden.art === 'fehler' && (
        <p className={styles.fehler} role="alert">
          {laden.fehler.text}
        </p>
      )}
      {laden.art === 'fertig' && wahl && (
        <>
          <div className={styles.abschnitt}>
            <span className={styles.titel}>Was darf welche Rolle?</span>
            {laden.rollen.length === 0 ? (
              <p className={styles.unter}>Die Gruppe hat keine Rollen.</p>
            ) : (
              <table className={styles.tabelle}>
                <thead>
                  <tr>
                    <th scope="col">Rolle</th>
                    {STUFEN.map((s) => (
                      <th key={s.wert} scope="col">
                        {/* geschütztes Trennzeichen: „To-Dos“ bricht nicht mitten im Wort um */}
                        {s.text.replace('-', '\u2011')}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {laden.rollen.map((r) => {
                    const stufe = wahl.rollen.find((x) => x.rolle === r.id)?.stufe ?? 'keine';
                    return (
                      <tr key={r.id}>
                        <th scope="row">{r.name}</th>
                        {STUFEN.map((s) => (
                          <td key={s.wert}>
                            <input
                              type="radio"
                              name={`rolle-${r.id}`}
                              aria-label={`${r.name}: ${s.text}`}
                              checked={stufe === s.wert}
                              disabled={laeuft}
                              onChange={() => stufeSetzen(r.id, s.wert)}
                            />
                          </td>
                        ))}
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            )}
            <small className={styles.klein}>
              Schreibt mit = Entwürfe schreiben, Anwesenheit eintragen, Mit KI füllen. Leitung =
              zusätzlich freigeben, löschen, Sitzungen festlegen, To-Dos anderer ändern. Wer keinen
              Zugriff hat, sieht die Protokolle nicht – auch nicht über die Schnittstelle.
            </small>
          </div>

          <div className={styles.abschnitt}>
            <span className={styles.titel}>Tagesordnungspunkte von Mitgliedern</span>
            <Segment<PunkteVonMitgliedern>
              value={wahl.punkte}
              options={[
                { value: 'vorschlagen', label: 'Vorschlagen' },
                { value: 'direkt', label: 'Direkt eintragen' },
              ]}
              onChange={(punkte) => setWahl({ ...wahl, punkte })}
              ariaLabel="Tagesordnungspunkte von Mitgliedern"
              verbunden
            />
          </div>

          <div className={styles.abschnitt}>
            <label className={styles.titel} htmlFor="kalender">
              Kalender für die Sitzungstermine
            </label>
            <select
              id="kalender"
              className={styles.auswahl}
              value={wahl.kalender ?? ''}
              disabled={laeuft}
              onChange={(e) =>
                setWahl({ ...wahl, kalender: e.target.value ? Number(e.target.value) : null })
              }
            >
              <option value="">Noch keiner</option>
              {kalender.map((k) => (
                <option key={k.id} value={k.id}>
                  {k.name}
                </option>
              ))}
            </select>
            <small className={styles.klein}>
              Die Leitung darf dort Termine anlegen, alle anderen mit Zugriff sehen sie.
            </small>
          </div>

          {gruppe.versteckt && (
            <p className={styles.hinweis}>
              <b>Die Gruppe ist in ChurchTools versteckt.</b> Sie bleibt versteckt. Wer Zugriff hat,
              bekommt zusätzlich „versteckte Gruppe sehen“ – sonst sieht man die eigene Gruppe
              nicht.
            </p>
          )}

          {unvollstaendig && (
            <p className={styles.fehler} role="status">
              Die Einrichtung ist unvollständig – ein früherer Versuch wurde nicht fertig. Bitte
              noch einmal einrichten.
            </p>
          )}

          {fehler && (
            <p className={styles.fehler} role="alert">
              {fehler.text}
            </p>
          )}
        </>
      )}
    </Sheet>
  );
}
