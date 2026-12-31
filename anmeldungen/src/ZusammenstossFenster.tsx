import { useState } from 'react';
import { FensterKnopf } from '@ui/fenster/FensterKnopf';
import { Sheet } from '@ui/fenster/Sheet';
import type { PersonenStoss } from '@shared/anmeldung/einteilung';
import styles from './EinteilungFenster.module.scss';

/** **„Inzwischen anders eingeteilt“** (H4): je Person „So lassen“ (vorgewählt) oder „Meine“. */
export function ZusammenstossFenster({
  stoesse,
  gruppen,
  nameVon,
  onFertig,
}: {
  stoesse: PersonenStoss[];
  gruppen: readonly { key: string; name: string }[];
  nameVon: (id: number) => string;
  /** Die Personen, bei denen „Meine“ gilt. Schließen = niemand. */
  onFertig: (meine: Set<number>) => void;
}) {
  const [meine, setMeine] = useState<ReadonlySet<number>>(new Set());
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
      onClose={() => onFertig(new Set())}
      cancelLabel={null}
      knoepfe={
        <FensterKnopf art="haupt" onClick={() => onFertig(new Set(meine))}>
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
    </Sheet>
  );
}
