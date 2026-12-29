/** Die freiwillige Frage „Wer darf noch mehr?“ der Einrichtung (ER-4a). Nichts ist vorausgewählt; was sie auslöst, steht in ihr. */
import type { ReactNode } from 'react';
import { WahlZeile } from '@ui/einrichtung/WahlZeile';
import type { Eintrag } from '@shared/ct/einrichtungAuswahl';
import type { MehrWahl } from '@shared/dienstplan/einrichtungMehr';
import { rollenLagen, type Rolle } from '@shared/dienstplan/einrichtungSoll';
import { namenAus, type EinrichtungsStand } from './einrichtungDaten';
import styles from './Einrichtung.module.scss';

export interface PlanendeGruppe {
  id: number;
  name: string;
  rollen: Rolle[];
}

/** Die Rollen aus „Wer plant?“, je Gruppe einmal – auch wenn sie mehrere Dienstgruppen besetzt. */
export function planendeGruppen(s: EinrichtungsStand): PlanendeGruppe[] {
  const namen = namenAus(s);
  const je = new Map<number, PlanendeGruppe>();
  for (const l of rollenLagen(s.auswahl, namen)) {
    const rolle = namen.rolle(l.gruppe, l.rolle);
    if (l.planer.length === 0 || rolle === null) continue;
    const g = je.get(l.gruppe) ?? { id: l.gruppe, name: namen.gruppe(l.gruppe), rollen: [] };
    g.rollen.push(rolle);
    je.set(l.gruppe, g);
  }
  return [...je.values()];
}

/** Womit die Frage beginnt: das Gespeicherte ohne Rollen, die nicht mehr planen, und ohne Kalender, die es nicht mehr gibt. */
export function mehrAnfang(
  mehr: MehrWahl | undefined,
  gruppen: readonly PlanendeGruppe[],
  kalender: readonly Eintrag[] | null,
): MehrWahl {
  const rollen = (ids: readonly number[]) =>
    ids.filter((id) => gruppen.some((g) => g.rollen.some((r) => r.id === id)));
  const nurDa = <T extends { rollen: number[]; kalender: number[] }>(x: T): T => ({
    ...x,
    rollen: rollen(x.rollen),
    kalender: kalender ? x.kalender.filter((id) => kalender.some((k) => k.id === id)) : x.kalender,
  });
  return {
    // Ohne Kalender sind diese zwei gesperrt – dann bleibt das Gespeicherte, wie es ist.
    ...(mehr?.ablauf && { ablauf: kalender ? nurDa(mehr.ablauf) : mehr.ablauf }),
    ...(mehr?.infos && { infos: kalender ? nurDa(mehr.infos) : mehr.infos }),
    ...(mehr?.abwesenheiten && { abwesenheiten: { rollen: rollen(mehr.abwesenheiten.rollen) } }),
  };
}

/** Zu jedem Häkchen gehört mindestens eine Rolle und, wo es Kalender gibt, ein Kalender. */
export const mehrBereit = (w: MehrWahl, kalender: readonly Eintrag[] | null): boolean =>
  (kalender === null ||
    [w.ablauf, w.infos].every((x) => !x || (x.rollen.length > 0 && x.kalender.length > 0))) &&
  (!w.abwesenheiten || w.abwesenheiten.rollen.length > 0);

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
