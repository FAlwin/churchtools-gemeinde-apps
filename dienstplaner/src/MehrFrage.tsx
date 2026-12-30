/** Die freiwillige Frage „Wer darf noch mehr?“ der Einrichtung (ER-4a). Nichts ist vorausgewählt; was sie auslöst, steht in ihr. */
import type { ReactNode } from 'react';
import { WahlZeile } from '@ui/einrichtung/WahlZeile';
import type { Eintrag } from '@shared/ct/einrichtungAuswahl';
import type { MehrWahl } from '@shared/dienstplan/einrichtungMehr';
import type { PlanendeGruppe } from './mehrWahl';
import styles from './Einrichtung.module.scss';

const wechsel = (liste: readonly number[], id: number, an: boolean) =>
  an ? [...liste, id] : liste.filter((x) => x !== id);

function Wahl({
  titel,
  liste,
  gewaehlt,
  onWahl,
}: {
  titel: string;
  liste: readonly Eintrag[];
  gewaehlt: readonly number[];
  onWahl: (ids: number[]) => void;
}) {
  return (
    <fieldset className={styles.gruppe}>
      <legend>{titel}</legend>
      <div className={styles.reihe}>
        {liste.map((x) => (
          <WahlZeile
            key={x.id}
            an={gewaehlt.includes(x.id)}
            onWechsel={(an) => onWahl(wechsel(gewaehlt, x.id, an))}
          >
            {x.name}
          </WahlZeile>
        ))}
      </div>
    </fieldset>
  );
}

/** Ein Häkchen mit seiner Warnung; erst angehakt klappt auf, was noch zu wählen ist. */
function Recht({
  titel,
  satz,
  an,
  gesperrt = false,
  onWechsel,
  children,
}: {
  titel: string;
  satz: string;
  an: boolean;
  gesperrt?: boolean;
  onWechsel: (an: boolean) => void;
  children: ReactNode;
}) {
  return (
    <section className={styles.recht} aria-label={titel}>
      <WahlZeile an={an} gesperrt={gesperrt} onWechsel={onWechsel}>
        <b>{titel}</b>
        <small>{satz}</small>
      </WahlZeile>
      {gesperrt && (
        <p className={styles.hinweis}>
          ChurchTools zeigt dir die Kalender nicht. Ohne sie lässt sich das hier nicht festlegen.
        </p>
      )}
      {an && !gesperrt && <div className={styles.dazu}>{children}</div>}
    </section>
  );
}

export function MehrFrage({
  gruppen,
  kalender,
  wahl,
  onWahl,
}: {
  gruppen: readonly PlanendeGruppe[];
  kalender: readonly Eintrag[] | null;
  wahl: MehrWahl;
  onWahl: (wahl: MehrWahl) => void;
}) {
  const { ablauf, infos, abwesenheiten } = wahl;
  const rollen = (gewaehlt: readonly number[], weiter: (ids: number[]) => void) =>
    gruppen.map((g) => (
      <Wahl
        key={g.id}
        titel={`Rollen in „${g.name}“`}
        liste={g.rollen}
        gewaehlt={gewaehlt}
        onWahl={weiter}
      />
    ));
  const kalenderWahl = (gewaehlt: readonly number[], weiter: (ids: number[]) => void) => (
    <Wahl titel="Kalender" liste={kalender ?? []} gewaehlt={gewaehlt} onWahl={weiter} />
  );
  const fehltNoch = (x: { rollen: number[]; kalender: number[] }) =>
    (x.rollen.length === 0 || x.kalender.length === 0) && (
      <p className={styles.hinweis}>Wähle mindestens eine Rolle und einen Kalender.</p>
    );
  return (
    <>
      {gruppen.length === 0 && (
        <p className={styles.hinweis}>
          Unter „Wer plant?“ ist noch keine Rolle gewählt. Nur planende Rollen stehen hier zur Wahl.
        </p>
      )}
      <Recht
        titel="Abläufe schreiben"
        satz="Gilt für alle Termine im gewählten Kalender, auch in ChurchTools selbst."
        an={!!ablauf}
        gesperrt={kalender === null}
        onWechsel={(an) =>
          onWahl({
            ...wahl,
            ablauf: an ? { rollen: [], kalender: [], vorlagen: false } : undefined,
          })
        }
      >
        {ablauf && (
          <>
            {fehltNoch(ablauf)}
            {kalenderWahl(ablauf.kalender, (k) =>
              onWahl({ ...wahl, ablauf: { ...ablauf, kalender: k } }),
            )}
            <WahlZeile
              an={ablauf.vorlagen}
              onWechsel={(vorlagen) => onWahl({ ...wahl, ablauf: { ...ablauf, vorlagen } })}
            >
              Auch Ablaufvorlagen ändern
              <small>Vorlagen nutzt die ganze Gemeinde.</small>
            </WahlZeile>
            {rollen(ablauf.rollen, (r) => onWahl({ ...wahl, ablauf: { ...ablauf, rollen: r } }))}
          </>
        )}
      </Recht>
      <Recht
        titel="Infos und Dateien an Terminen ändern"
        satz="ChurchTools nennt das „Events bearbeiten“. Es gilt auch in ChurchTools selbst und umfasst dort mehr als Infos und Dateien."
        an={!!infos}
        gesperrt={kalender === null}
        onWechsel={(an) =>
          onWahl({ ...wahl, infos: an ? { rollen: [], kalender: [] } : undefined })
        }
      >
        {infos && (
          <>
            {fehltNoch(infos)}
            {kalenderWahl(infos.kalender, (k) =>
              onWahl({ ...wahl, infos: { ...infos, kalender: k } }),
            )}
            {rollen(infos.rollen, (r) => onWahl({ ...wahl, infos: { ...infos, rollen: r } }))}
          </>
        )}
      </Recht>
      <Recht
        titel="Abwesenheiten aller sehen und pflegen"
        satz="Achtung: Diese Personen sehen und ändern die Abwesenheiten der ganzen Gemeinde, nicht nur ihres Teams."
        an={!!abwesenheiten}
        onWechsel={(an) => onWahl({ ...wahl, abwesenheiten: an ? { rollen: [] } : undefined })}
      >
        {abwesenheiten && (
          <>
            {abwesenheiten.rollen.length === 0 && (
              <p className={styles.hinweis}>Wähle mindestens eine Rolle.</p>
            )}
            {rollen(abwesenheiten.rollen, (r) => onWahl({ ...wahl, abwesenheiten: { rollen: r } }))}
          </>
        )}
      </Recht>
    </>
  );
}
