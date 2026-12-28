import type { Punkt } from '@shared/ct/einrichtung';
import { laufKacheln, type KachelAngabe, type LaufArt } from '@shared/ct/einrichtungKacheln';
import { EinrichtungsKachel, KachelRaster } from './KachelRaster';
import { StandZeichen } from './StandZeichen';
import styles from './Einrichtung.module.scss';

const WORT: Record<LaufArt, string> = {
  ok: 'erledigt',
  laeuft: 'läuft gerade',
  offen: 'noch offen',
};

/** „3 von 9 Dienstgruppen fertig“ – ohne Kacheln (nur Gemeinsames) schlicht „Wird eingerichtet …“. */
export function laufTitel(
  k: KachelAngabe,
  punkte: readonly Punkt[],
  fertig: ReadonlySet<string>,
): string {
  const { kacheln } = laufKacheln(k, punkte, fertig);
  if (kacheln.length === 0) return 'Wird eingerichtet …';
  const n = kacheln.filter((x) => x.art === 'ok').length;
  return kacheln.length === 1
    ? `„${kacheln[0].titel}“ wird eingerichtet …`
    : `${n} von ${kacheln.length} ${k.einheit.viele} fertig`;
}

/** Der Durchlauf als Kacheln: Eine nach der anderen wird fertig. `steht`: Pause oder angehalten – dann dreht sich nichts. */
export function KachelLauf({
  kacheln: k,
  folge,
  fertig,
  steht,
}: {
  kacheln: KachelAngabe;
  folge: readonly Punkt[];
  fertig: ReadonlySet<string>;
  steht: boolean;
}) {
  const { kacheln, gemeinsam } = laufKacheln(k, folge, fertig);
  const zeichen = (art: LaufArt) => {
    const a = steht && art === 'laeuft' ? 'offen' : art;
    return <StandZeichen stand={a} label={WORT[a]} />;
  };
  return (
    <>
      {gemeinsam && (
        <div className={styles.zeile}>
          {zeichen(gemeinsam)}
          <span>Für alle {k.einheit.viele}</span>
        </div>
      )}
      <KachelRaster>
        {kacheln.map((x) => (
          <EinrichtungsKachel
            key={x.id}
            zeichen={zeichen(x.art)}
            titel={x.titel}
            leise={x.art === 'offen'}
          />
        ))}
      </KachelRaster>
    </>
  );
}
