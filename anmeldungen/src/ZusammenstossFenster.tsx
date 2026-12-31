import { useState } from 'react';
import { FensterKnopf } from '@ui/fenster/FensterKnopf';
import { Sheet } from '@ui/fenster/Sheet';
import type { BlockStoss, PersonenStoss } from '@shared/anmeldung/einteilung';
import { aufzaehlung } from '@shared/anmeldung/einteilungSicht';
import styles from './EinteilungFenster.module.scss';

/** **„Inzwischen anders eingeteilt“** (H4): je Person und je Block „So lassen“ (vorgewählt) oder „Meine“. */
export function ZusammenstossFenster({
  stoesse,
  blockStoesse = [],
  gruppen,
  nameVon,
  onFertig,
}: {
  stoesse: PersonenStoss[];
  blockStoesse?: BlockStoss[];
  gruppen: readonly { key: string; name: string }[];
  nameVon: (id: number) => string;
  /** Wo „Meine“ gilt: Personen und Stellen in `blockStoesse`. Schließen = nirgends. */
  onFertig: (meine: { personen: Set<number>; bloecke: Set<number> }) => void;
}) {
  const [meine, setMeine] = useState<ReadonlySet<number>>(new Set());
  const [meineBloecke, setMeineBloecke] = useState<ReadonlySet<number>>(new Set());
  const stand = (bloecke: number[][]) =>
    bloecke.length
      ? bloecke.map((b) => `${aufzaehlung(b.map(nameVon))} gehören zusammen`).join('; ')
      : 'gehören nicht zusammen';
  const nichts = () => onFertig({ personen: new Set(), bloecke: new Set() });
  const gruppe = (key: string | null) =>
    key === null ? 'ohne Gruppe' : (gruppen.find((g) => g.key === key)?.name ?? null);
  const waehlen = (id: number, an: boolean) => {
    const neu = new Set(meine);
    if (an) neu.add(id);
    else neu.delete(id);
    setMeine(neu);
  };
  return (
    <Sheet
      title="Inzwischen anders eingeteilt"
      onClose={nichts}
      cancelLabel={null}
      knoepfe={
        <FensterKnopf
          art="haupt"
          onClick={() => onFertig({ personen: new Set(meine), bloecke: new Set(meineBloecke) })}
        >
          Fertig
        </FensterKnopf>
      }
    >
      {stoesse.map((s) => {
        const mein = gruppe(s.meine);
        return (
          <fieldset key={s.personId} className={styles.person}>
            <legend>{nameVon(s.personId)}</legend>
            <label className={styles.wahl}>
              <input
                type="radio"
                name={`stoss-${s.personId}`}
                checked={!meine.has(s.personId)}
                onChange={() => waehlen(s.personId, false)}
              />
              <span>So lassen ({gruppe(s.ihre) ?? 'ohne Gruppe'})</span>
            </label>
            {mein !== null && (
              <label className={styles.wahl}>
                <input
                  type="radio"
                  name={`stoss-${s.personId}`}
                  checked={meine.has(s.personId)}
                  onChange={() => waehlen(s.personId, true)}
                />
                <span>Meine ({mein})</span>
              </label>
            )}
          </fieldset>
        );
      })}
      {blockStoesse.map((s, i) => (
        <fieldset key={`block-${s.personen.join('-')}`} className={styles.person}>
          <legend>{aufzaehlung(s.personen.map(nameVon))}</legend>
          {[false, true].map((mein) => (
            <label key={String(mein)} className={styles.wahl}>
              <input
                type="radio"
                name={`block-${i}`}
                checked={meineBloecke.has(i) === mein}
                onChange={() => {
                  const neu = new Set(meineBloecke);
                  if (mein) neu.add(i);
                  else neu.delete(i);
                  setMeineBloecke(neu);
                }}
              />
              <span>
                {mein ? 'Meine' : 'So lassen'} ({stand(mein ? s.meine : s.ihre)})
              </span>
            </label>
          ))}
        </fieldset>
      ))}
    </Sheet>
  );
}
