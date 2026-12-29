/** Die Frage „Welche Teams bieten Veranstaltungen an?“ (ER-6b) – aufgebaut wie `ui/einrichtung/ZugriffWahl`. */
import type { ReactNode } from 'react';
import { TextKnopf } from '@ui/bedienung/TextKnopf';
import styles from '@ui/einrichtung/Einrichtung.module.scss';
import { WahlZeile } from '@ui/einrichtung/WahlZeile';
import type { Eintrag, RollenJe } from '@shared/ct/einrichtungAuswahl';
import { teamGewaehlt, teamVorschlag, type TeamWahl } from '@shared/anmeldung/teamSoll';

/** Ein gezeigtes Team. `neu`: gerade dazugenommen – sobald seine Rollen da sind, gilt der Vorschlag. */
export type TeamZeile = TeamWahl & { neu?: true };

/** Neue Teams mit ihrem Vorschlag; wer schon etwas gewählt hat oder gespeichert ist, bleibt unberührt. */
export const mitVorschlag = (teams: readonly TeamZeile[], rollen: RollenJe): TeamZeile[] =>
  teams.map((t) => (t.neu && rollen[t.id] ? teamVorschlag(t.id, rollen[t.id]) : t));

const wechsel = (liste: readonly number[], id: number, an: boolean) =>
  an ? [...liste, id] : liste.filter((x) => x !== id);

/** Gewähltes, das ChurchTools nicht mehr nennt, bleibt sichtbar – sonst ließe es sich nie abwählen. */
const mitVerschwundenen = (da: readonly Eintrag[], ids: readonly number[], was: string) => [
  ...da,
  ...ids
    .filter((id) => !da.some((x) => x.id === id))
    .map((id) => ({ id, name: `${was} ${id} (nicht mehr zu finden)` })),
];

export function TeamsFrage({
  gruppen,
  kalender,
  rollen,
  laedt,
  wahl,
  onWahl,
  children,
}: {
  gruppen: readonly Eintrag[];
  kalender: readonly Eintrag[] | null;
  rollen: RollenJe;
  laedt: boolean;
  wahl: readonly TeamZeile[];
  onWahl: (wahl: TeamZeile[]) => void;
  /** Steht vor „Team dazunehmen“, z. B. ein Ladefehler. */
  children?: ReactNode;
}) {
  const aendere = (id: number, neu: (t: TeamZeile) => TeamZeile) =>
    onWahl(wahl.map((t) => (t.id === id ? neu(t) : t)));
  return (
    <>
      {wahl.map((t) => {
        const name = gruppen.find((g) => g.id === t.id)?.name ?? `Gruppe ${t.id}`;
        const alle = rollen[t.id];
        return (
          <section key={t.id} className={styles.karte} aria-label={name}>
            <h3 className={styles.unterkopf}>{name}</h3>
            {laedt && !alle && <p className={styles.leise}>Wird geladen …</p>}
            {alle?.length === 0 && (
              <p className={styles.leise}>
                Die Rollen dieses Teams sind für dich in ChurchTools nicht zu sehen.
              </p>
            )}
            {alle && (alle.length > 0 || teamGewaehlt(t)) && (
              <>
                <fieldset className={styles.wahlGruppe}>
                  <legend>Legt Veranstaltungen an, richtet sie ein und gibt sie frei</legend>
                  {mitVerschwundenen(alle, t.einrichten, 'Rolle').map((r) => (
                    <WahlZeile
                      key={r.id}
                      an={t.einrichten.includes(r.id)}
                      onWechsel={(an) =>
                        aendere(t.id, (x) => ({
                          ...x,
                          einrichten: wechsel(x.einrichten, r.id, an),
                          bearbeiten: wechsel(x.bearbeiten, r.id, false),
                        }))
                      }
                    >
                      {r.name}
                    </WahlZeile>
                  ))}
                </fieldset>
                <fieldset className={styles.wahlGruppe}>
                  <legend>Bearbeitet die Anmeldungen (bezahlt, Warteliste, absagen)</legend>
                  {mitVerschwundenen(alle, t.bearbeiten, 'Rolle').map((r) => {
                    // Wer einrichtet, bearbeitet auch.
                    const richtetEin = t.einrichten.includes(r.id);
                    return (
                      <WahlZeile
                        key={r.id}
                        an={richtetEin || t.bearbeiten.includes(r.id)}
                        gesperrt={richtetEin}
                        onWechsel={(an) =>
                          aendere(t.id, (x) => ({
                            ...x,
                            bearbeiten: wechsel(x.bearbeiten, r.id, an),
                          }))
                        }
                      >
                        {r.name}
                      </WahlZeile>
                    );
                  })}
                </fieldset>
                {t.einrichten.length > 0 && kalender === null && (
                  <p className={styles.leise}>
                    Die Kalender sind für dich in ChurchTools nicht zu sehen. Ein Recht daran kann
                    die App deshalb nicht setzen.
                  </p>
                )}
                {t.einrichten.length > 0 && kalender !== null && (
                  <fieldset className={styles.wahlGruppe}>
                    <legend>Stellt Termine in diese Kalender</legend>
                    <p className={styles.leise}>
                      Wer Veranstaltungen anlegt, darf dort dann alle Termine ändern und löschen.
                    </p>
                    {mitVerschwundenen(kalender, t.kalender, 'Kalender').map((k) => (
                      <WahlZeile
                        key={k.id}
                        an={t.kalender.includes(k.id)}
                        onWechsel={(an) =>
                          aendere(t.id, (x) => ({ ...x, kalender: wechsel(x.kalender, k.id, an) }))
                        }
                      >
                        {k.name}
                      </WahlZeile>
                    ))}
                  </fieldset>
                )}
              </>
            )}
            <TextKnopf
              ariaLabel={`${name} aus der Auswahl nehmen`}
              onClick={() => onWahl(wahl.filter((x) => x.id !== t.id))}
            >
              Team aus der Auswahl nehmen
            </TextKnopf>
          </section>
        );
      })}
      {children}
      <label className={styles.dazu}>
        <span>Team</span>
        <select
          value=""
          onChange={(e) => {
            const id = Number(e.target.value);
            if (id)
              onWahl([...wahl, { id, einrichten: [], bearbeiten: [], kalender: [], neu: true }]);
          }}
        >
          <option value="">Team dazunehmen …</option>
          {gruppen
            .filter((g) => !wahl.some((t) => t.id === g.id))
            .map((g) => (
              <option key={g.id} value={g.id}>
                {g.name}
              </option>
            ))}
        </select>
      </label>
    </>
  );
}
