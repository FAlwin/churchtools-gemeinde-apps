import { useState } from 'react';
import { CenterMessage } from '@ui/bedienung/CenterMessage';
import { useLaden } from '@ui/ct/useLaden';
import { EinrichtungsFenster, type AssistentSchritt } from '@ui/einrichtung/EinrichtungsFenster';
import { einrichtungsMeldung } from '@ui/einrichtung/meldung';
import { WahlZeile } from '@ui/einrichtung/WahlZeile';
import { Sheet } from '@ui/fenster/Sheet';
import { KATEGORIEN } from '@shared/gebetsabend/einrichten';
import { punkteAus, type Auswahl } from '@shared/gebetsabend/einrichtungSoll';
import {
  einrichten,
  kalenderName,
  kalenderPunkt,
  ladeAssistent,
  ladeRollen,
  namenAus,
  pruefen,
  type AssistentStand,
} from './einrichtungDaten';
import type { Start } from './start';
import styles from './EinstellungenFenster.module.scss';

export interface AssistentProps {
  start: Start;
  /** Bei welcher Frage es losgeht; `null` = keine Fragen, nur die Vorschau („Beheben“). */
  schritt: number | null;
  /** Schon eingerichtet: „Ändern …“ / „Beheben …“. */
  aendern: boolean;
  onSchliessen: (gelaufen: boolean) => void;
  onFertig: () => void;
}

const titelVon = (aendern: boolean) =>
  aendern ? 'Einrichtung ergänzen' : 'Gemeinde-Stream einrichten';

const BLEIBT =
  'Wenn du hier etwas abwählst, bleiben die Rechte in ChurchTools bestehen. Wegnehmen kannst du sie nur dort.';

/** Nummern, zu denen ChurchTools keinen Namen mehr liefert. */
const verschwunden = (ids: readonly number[], da: readonly { id: number }[], was: string) =>
  ids
    .filter((id) => !da.some((x) => x.id === id))
    .map((id) => ({ id, name: `${was} ${id} (nicht mehr zu finden)` }));

/** Der Assistent des Gemeinde-Streams: lädt Status, Gruppen, Kalender und Gespeichertes, dann das gemeinsame Fenster. */
export function Assistent(props: AssistentProps) {
  // `behalten`: Liest die Seite dahinter gerade neu (`start`), bleiben die Antworten und ein laufender Lauf stehen.
  const { stand, neu } = useLaden(() => ladeAssistent(props.start), [props.start], {
    behalten: true,
  });
  if (stand.art === 'fertig') return <Fragen {...props} daten={stand.daten} />;
  return (
    <Sheet
      title={titelVon(props.aendern)}
      mittel
      knoepfe={null}
      onClose={() => props.onSchliessen(false)}
    >
      {stand.art === 'fehler' ? (
        <CenterMessage icon="warnung" text={stand.fehler.text} onRetry={neu} />
      ) : (
        <CenterMessage loading text="Wird geladen …" />
      )}
    </Sheet>
  );
}

function Fragen({
  start,
  schritt,
  aendern,
  onSchliessen,
  onFertig,
  daten,
}: AssistentProps & { daten: AssistentStand }) {
  const [auswahl, setAuswahl] = useState<Auswahl>(daten.auswahl);
  const [kalender, setKalender] = useState(daten.einstellungen.kalender);
  const [suchwort, setSuchwort] = useState(daten.einstellungen.suchwort);
  // Die Rollen der gespeicherten Gruppe sind schon da; erst eine andere Wahl lädt nach.
  const andere = auswahl.gruppe !== daten.auswahl.gruppe ? auswahl.gruppe : null;
  const rollenStand = useLaden(() => (andere === null ? null : ladeRollen(andere)), [andere]);
  const geladen = rollenStand.stand.art === 'fertig' ? rollenStand.stand.daten : [];
  const rollen = andere === null ? daten.rollen : geladen;
  const gruppe = daten.gruppen.find((g) => g.id === auswahl.gruppe)?.name ?? null;
  const namen = namenAus(daten.status, rollen, gruppe);
  const punkte = punkteAus(auswahl, namen);
  // Auch „kein Termin“ ist eine Änderung, wenn bisher ein Kalender gespeichert ist.
  if (kalender !== null || daten.einstellungen.kalender !== null)
    punkte.push(
      kalenderPunkt(
        start,
        kalender,
        suchwort,
        kalender === null ? '' : kalenderName(daten.kalender, kalender),
      ),
    );
  // Gespeichertes, das es in ChurchTools nicht mehr gibt, bleibt sichtbar – sonst ließe es sich nie abwählen.
  const statusListe = [
    ...daten.status,
    ...verschwunden(daten.auswahl.status, daten.status, 'Status'),
  ];
  const rollenListe =
    andere === null ? [...rollen, ...verschwunden(daten.auswahl.rollen, rollen, 'Rolle')] : rollen;

  const wechsel = (liste: number[], id: number, an: boolean) =>
    an ? [...liste, id] : liste.filter((x) => x !== id);
  const hinweis = aendern ? <p className={styles.leise}>{BLEIBT}</p> : null;

  const fragen: AssistentSchritt[] = [
    {
      titel: 'Wer darf zuhören?',
      text: 'Alle mit diesem Status sehen den Gemeinde-Stream im Menü.',
      bereit: auswahl.status.length > 0,
      inhalt: (
        <>
          {statusListe.map((s) => (
            <WahlZeile
              key={s.id}
              an={auswahl.status.includes(s.id)}
              onWechsel={(an) => setAuswahl((a) => ({ ...a, status: wechsel(a.status, s.id, an) }))}
            >
              {s.name}
            </WahlZeile>
          ))}
          {hinweis}
        </>
      ),
    },
    {
      titel: 'Wer startet die Übertragung?',
      text: 'Diese Personen dürfen starten, beenden und die Einstellungen ändern.',
      bereit: auswahl.gruppe !== null && auswahl.rollen.length > 0,
      inhalt: (
        <div className={styles.felder}>
          <label>
            Gruppe
            <select
              className={styles.feld}
              value={auswahl.gruppe ?? ''}
              onChange={(e) =>
                setAuswahl((a) => ({
                  ...a,
                  gruppe: e.target.value ? Number(e.target.value) : null,
                  rollen: [],
                }))
              }
            >
              <option value="">– bitte wählen –</option>
              {auswahl.gruppe !== null && gruppe === null && (
                <option value={auswahl.gruppe}>{`Gruppe ${auswahl.gruppe}`}</option>
              )}
              {daten.gruppen.map((g) => (
                <option key={g.id} value={g.id}>
                  {g.name}
                </option>
              ))}
            </select>
          </label>
          {auswahl.gruppe !== null && (
            <fieldset className={styles.gruppe}>
              <legend>Rollen in dieser Gruppe</legend>
              {rollenStand.stand.art === 'laedt' && <p className={styles.leise}>Wird geladen …</p>}
              {andere !== null && rollenStand.stand.art === 'fehler' && (
                <CenterMessage
                  icon="warnung"
                  text={rollenStand.stand.fehler.text}
                  onRetry={rollenStand.neu}
                />
              )}
              {rollenListe.map((r) => (
                <WahlZeile
                  key={r.id}
                  an={auswahl.rollen.includes(r.id)}
                  onWechsel={(an) =>
                    setAuswahl((a) => ({ ...a, rollen: wechsel(a.rollen, r.id, an) }))
                  }
                >
                  {r.name}
                </WahlZeile>
              ))}
            </fieldset>
          )}
          {hinweis}
        </div>
      ),
    },
    {
      titel: 'Wann wird übertragen?',
      text: 'Daraus nimmt die Seite den nächsten Termin.',
      bereit: true,
      inhalt: (
        <div className={styles.felder}>
          <label>
            Kalender
            <select
              className={styles.feld}
              value={kalender ?? ''}
              onChange={(e) => setKalender(e.target.value ? Number(e.target.value) : null)}
            >
              <option value="">– kein Termin anzeigen –</option>
              {kalender !== null && !daten.kalender.some((k) => k.id === kalender) && (
                <option value={kalender}>{`Kalender ${kalender}`}</option>
              )}
              {daten.kalender.map((k) => (
                <option key={k.id} value={k.id}>
                  {k.name}
                </option>
              ))}
            </select>
          </label>
          {kalender !== null && (
            <>
              <label>
                Nur Termine mit diesem Wort im Namen (freiwillig)
                <input
                  className={styles.feld}
                  value={suchwort}
                  onChange={(e) => setSuchwort(e.target.value)}
                />
              </label>
              <p className={styles.leise}>
                Damit alle den Termin sehen, müssen sie diesen Kalender in ChurchTools sehen dürfen.
              </p>
            </>
          )}
        </div>
      ),
    },
  ];

  return (
    <EinrichtungsFenster
      titel={titelVon(aendern)}
      fertigTitel="Gemeinde-Stream ist startklar"
      fertigKnopf="Übertragung öffnen"
      schritte={schritt === null ? [] : fragen}
      startSchritt={schritt ?? 0}
      punkte={punkte}
      ablagen={KATEGORIEN}
      pruefen={(p) => pruefen(start, p, daten.auswahl.weggelassen)}
      ausfuehren={(p, abgewaehlt, fertig, vollstaendig) =>
        einrichten(start, auswahl, p, abgewaehlt, fertig, vollstaendig)
      }
      meldung={einrichtungsMeldung}
      onSchliessen={onSchliessen}
      onFertig={onFertig}
    />
  );
}
