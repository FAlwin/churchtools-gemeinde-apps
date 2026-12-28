/** Die Frage „Wer bekommt Zugriff?“ (ER-5b, aus den Anmeldungen herausgezogen): Status und Rollen zum Ankreuzen. */
import type { ReactNode } from 'react';
import type { Eintrag, GruppenWahl, RollenJe } from '@shared/ct/einrichtungAuswahl';
import { TextKnopf } from '../bedienung/TextKnopf';
import { WahlZeile } from './WahlZeile';
import styles from './Einrichtung.module.scss';

const wechsel = (liste: readonly number[], id: number, an: boolean) =>
  an ? [...liste, id] : liste.filter((x) => x !== id);

/** Nummern, zu denen ChurchTools keinen Namen mehr liefert – sichtbar, sonst ließen sie sich nie abwählen. */
const mitVerschwundenen = (da: readonly Eintrag[], ids: readonly number[], was: string) => [
  ...da,
  ...ids
    .filter((id) => !da.some((x) => x.id === id))
    .map((id) => ({ id, name: `${was} ${id} (nicht mehr zu finden)` })),
];

export function StatusWahl({
  alle,
  vorher,
  wahl,
  onWahl,
}: {
  alle: readonly Eintrag[];
  /** Womit es losging. */
  vorher: readonly number[];
  wahl: readonly number[];
  onWahl: (aendern: (alt: number[]) => number[]) => void;
}) {
  return (
    <fieldset className={styles.wahlGruppe}>
      <legend>Nach Status</legend>
      {mitVerschwundenen(alle, vorher, 'Status').map((s) => (
        <WahlZeile
          key={s.id}
          an={wahl.includes(s.id)}
          onWechsel={(an) => onWahl((alt) => wechsel(alt, s.id, an))}
        >
          {s.name}
        </WahlZeile>
      ))}
    </fieldset>
  );
}

/** Rollen je Gruppe – oder je Gruppentyp: dieselbe Bedienung, nur das Wort ist ein anderes. */
export function RollenWahl({
  was,
  alle,
  vorher,
  wahl,
  rollen,
  laedt = false,
  onWahl,
  children,
}: {
  was: 'Gruppe' | 'Gruppentyp';
  alle: readonly Eintrag[];
  vorher: readonly GruppenWahl[];
  /** Alle gezeigten – auch solche, bei denen (noch) keine Rolle gewählt ist. */
  wahl: readonly GruppenWahl[];
  rollen: RollenJe;
  laedt?: boolean;
  onWahl: (aendern: (alt: GruppenWahl[]) => GruppenWahl[]) => void;
  /** Steht vor „… dazunehmen“, z. B. ein Ladefehler. */
  children?: ReactNode;
}) {
  const name = (id: number) => alle.find((x) => x.id === id)?.name;
  // Ein Typ heißt oft wie eine Gruppe („Dienst“) – darum steht das Wort dabei.
  const titel = (id: number) => {
    const n = name(id);
    if (n === undefined) return `${was} ${id}`;
    return was === 'Gruppentyp' ? `Gruppentyp „${n}“` : n;
  };
  return (
    <>
      {wahl.map((g) => (
        <fieldset key={g.id} className={styles.wahlGruppe}>
          <legend>{titel(g.id)}</legend>
          {laedt && !rollen[g.id] && <p className={styles.leise}>Wird geladen …</p>}
          {rollen[g.id] &&
            mitVerschwundenen(
              rollen[g.id],
              vorher.find((x) => x.id === g.id)?.rollen ?? [],
              'Rolle',
            ).map((r) => (
              <WahlZeile
                key={r.id}
                an={g.rollen.includes(r.id)}
                onWechsel={(an) =>
                  onWahl((alt) =>
                    alt.map((x) =>
                      x.id === g.id ? { ...x, rollen: wechsel(x.rollen, r.id, an) } : x,
                    ),
                  )
                }
              >
                {r.name}
              </WahlZeile>
            ))}
          <TextKnopf
            ariaLabel={`${name(g.id) ?? was} aus der Auswahl nehmen`}
            onClick={() => onWahl((alt) => alt.filter((x) => x.id !== g.id))}
          >
            {was} aus der Auswahl nehmen
          </TextKnopf>
        </fieldset>
      ))}
      {children}
      <label className={styles.dazu}>
        <span>Nach {was}</span>
        <select
          value=""
          onChange={(e) => {
            const id = Number(e.target.value);
            if (id) onWahl((alt) => [...alt, { id, rollen: [] }]);
          }}
        >
          <option value="">{was} dazunehmen …</option>
          {alle
            .filter((x) => !wahl.some((g) => g.id === x.id))
            .map((x) => (
              <option key={x.id} value={x.id}>
                {x.name}
              </option>
            ))}
        </select>
      </label>
    </>
  );
}
