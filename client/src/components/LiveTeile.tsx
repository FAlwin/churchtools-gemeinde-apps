import { KlickZeile } from '@ui/bedienung/KlickZeile';
import { KopfKnopf } from '@ui/bedienung/KopfKnopf';
import { TextKnopf } from '@ui/bedienung/TextKnopf';
import { Sheet } from '@ui/fenster/Sheet';
import type { LivePunkt } from '@shared/ct/liveAgenda';
import type { SetlistSong } from '@shared/types/index';
import type { LiveBlatt } from '../hooks/useLiveBlatt';
import { fokusLoesen } from '../utils/fokusLoesen';
import { punktName } from '../utils/liveBlatt';
import { Toast } from './Toast';
import styles from './LiveTeile.module.scss';

/** **Der rote Punkt**: Von diesem Gerät aus wird live geschaltet (grau = aus oder gerade ohne Verbindung). */
export function LivePunktZeichen({ an = true }: { an?: boolean }) {
  return (
    <span
      className={`${styles.punkt}${an ? ' ' + styles.punktAn : ''}`}
      data-an={an}
      aria-hidden="true"
    />
  );
}

/**
 * **Das Band über dem Blatt** (LK2, Entwurf v7): Was läuft, wenn das Blatt es nicht zeigt – Gebet, Predigt, ein anderes Lied,
 * noch nicht gestartet. Steht neben dem Blatt, nicht darin: Ein Tipp darauf blättert nicht.
 */
export function LiveBandZeile({
  live,
  gesperrt,
  leistenAus,
}: {
  live: LiveBlatt;
  /** Beim Anmerken: Das Band bleibt, seine Knöpfe nicht – dann schaltet Live nicht. */
  gesperrt: boolean;
  leistenAus: boolean;
}) {
  const { band, verbunden } = live;
  if (!live.an || (!band && verbunden)) return null;
  const offline = verbunden ? null : 'Keine Verbindung – der Stand kann veraltet sein';

  let titel = 'Live';
  let unter: string | null = offline;
  let punkt = true;
  let knoepfe: { label: string; onClick: () => void }[] = [];
  switch (band?.art) {
    case 'schaust': {
      const { zu, hierher } = band;
      titel = 'Du schaust nur';
      unter = offline ?? `Live läuft: ${band.laeuft}`;
      punkt = false;
      if (zu !== null) knoepfe = [{ label: 'Zurück zu Live', onClick: live.zumLaufenden }];
      if (hierher)
        knoepfe.push({ label: 'Live hierher', onClick: () => live.schalte(hierher, false) });
      break;
    }
    case 'jetzt': {
      const { weiter } = band;
      titel = `Jetzt: ${band.name}`;
      unter = offline ?? (weiter ? `danach ${punktName(weiter)}` : 'letzter Punkt');
      if (weiter)
        knoepfe = [
          {
            label: band.liedBeginnt ? 'Lied beginnt' : 'Weiter',
            onClick: () => live.schalte(weiter, live.scrollen ? false : 'passend'),
          },
        ];
      break;
    }
    case 'nicht-gestartet': {
      const { ziel } = band;
      titel = 'Live ist noch nicht gestartet';
      unter = offline ?? (ziel && `Beginnt mit: ${punktName(ziel)}`);
      punkt = false;
      if (ziel) knoepfe = [{ label: 'Starten', onClick: () => live.schalte(ziel, false) }];
      break;
    }
    case 'zu-frueh':
      titel = 'Live ist noch nicht gestartet';
      unter = offline ?? 'Starten geht erst am Tag des Termins';
      punkt = false;
      break;
    case 'alter-start':
      titel = 'Live steht noch von früher';
      unter = offline ?? `auf „${band.name}“ – bitte im Dienstplaner zurücksetzen`;
      punkt = false;
      break;
    case 'ende':
      titel = 'Live ist zu Ende';
      punkt = false;
      break;
  }
  return (
    <div
      className={`${styles.band}${punkt ? '' : ' ' + styles.bandBlau}${leistenAus ? ' ' + styles.bandOben : ''}`}
      onClick={fokusLoesen}
      data-testid="live-band"
    >
      <LivePunktZeichen an={punkt} />
      <div className={styles.bandText} role="status">
        <b>{titel}</b>
        {unter && <small>{unter}</small>}
      </div>
      {!gesperrt && knoepfe.length > 0 && (
        <div className={styles.bandKnoepfe}>
          {knoepfe.map((k) => (
            <KopfKnopf
              key={k.label}
              label={k.label}
              symbol={null}
              onClick={k.onClick}
              wortAmHandy
            />
          ))}
        </div>
      )}
    </div>
  );
}

/** Ohne Leisten und ohne Band: klein oben rechts „● Live“. Ein Tipp holt nur die Leisten zurück, er schaltet nichts. */
export function LiveMarke({ onTipp, scrollen }: { onTipp: () => void; scrollen: boolean }) {
  return (
    <div
      className={`${styles.marke}${scrollen ? ' ' + styles.markeNebenLeiste : ''}`}
      onClick={fokusLoesen}
    >
      <TextKnopf onClick={onTipp} ariaLabel="Live ist an. Leisten zeigen">
        <span className={styles.markeSchild}>
          <LivePunktZeichen /> Live
        </span>
      </TextKnopf>
    </div>
  );
}

/** „Live: …“ mit „Rückgängig“, oder warum es nicht ging. Eigener Hinweis: Andere Meldungen dürfen ihn nicht verdrängen. */
export function LiveMeldungZeile({ live, platzMachen }: { live: LiveBlatt; platzMachen: boolean }) {
  const m = live.meldung;
  if (!m) return null;
  // Steht unten schon ein anderer Hinweis, rückt dieser darüber – „Rückgängig“ darf nie verdeckt sein.
  const lage = platzMachen ? { hoch: true } : { ueberFuss: true };
  if (m.art === 'geschaltet')
    return (
      <Toast
        {...lage}
        message={
          <>
            Live: <b>{m.name}</b>
          </>
        }
        aktion={{ label: 'Rückgängig', onClick: live.zurueck }}
      />
    );
  const schliessen = { label: 'Schließen', onClick: live.meldungSchliessen };
  return m.nochmal ? (
    <Toast
      {...lage}
      message={m.text}
      aktion={{ label: 'Nochmal', onClick: live.nochmal }}
      nebenAktion={schliessen}
    />
  ) : (
    <Toast {...lage} message={m.text} aktion={schliessen} />
  );
}

/**
 * **Der Ablauf, von links hereingeschoben** (iPad, Entwurf v7): Ein Tipp auf ein Lied öffnet nur das Blatt, erst „Live hierher“
 * schaltet.
 */
export function LiveAblauf({
  live,
  songs,
  punkte,
  onClose,
}: {
  live: LiveBlatt;
  songs: readonly SetlistSong[];
  /** Zu jedem Lied die ID seines Ablaufpunkts. */
  punkte: readonly number[];
  onClose: () => void;
}) {
  const jetzt = live.sicht?.jetzt?.id;
  const darfSchalten = live.sicht?.art === 'laeuft' || live.sicht?.art === 'nicht-gestartet';
  const zeile = (p: LivePunkt) => {
    const nr = punkte.indexOf(p.id);
    const lied = nr >= 0 ? songs[nr] : null;
    // Ein Lied ohne Dauer hängt am Punkt davor – dorthin geht „Live hierher“ dort, nicht an jedem Lied einzeln.
    const ziel = p.liedOhneDauer ? null : p;
    return (
      <div
        key={p.id}
        className={`${styles.zeile}${p.id === jetzt ? ' ' + styles.zeileLaeuft : ''}`}
      >
        {lied ? (
          <KlickZeile
            className={`${styles.zeileText} ${styles.zeileLied}${p.id === live.gewaehlterPunkt ? ' ' + styles.zeileOffen : ''}`}
            onClick={() => {
              onClose();
              live.zeige(p.id);
            }}
          >
            <span>
              {nr + 1} {lied.title}
              <small>
                {[lied.targetKey || lied.originalKey, lied.bpm && `${lied.bpm} bpm`]
                  .filter(Boolean)
                  .join(' · ')}
              </small>
            </span>
          </KlickZeile>
        ) : (
          <span className={styles.zeileText}>{punktName(p)}</span>
        )}
        {p.id === jetzt ? (
          <span className={styles.laeuft}>
            <LivePunktZeichen /> läuft
          </span>
        ) : (
          ziel &&
          darfSchalten && (
            <TextKnopf
              ariaLabel={`Live hierher: ${punktName(p)}`}
              onClick={() => {
                onClose();
                live.schalte(ziel, lied ? p.id : 'passend');
              }}
            >
              Live hierher
            </TextKnopf>
          )
        )}
      </div>
    );
  };
  return (
    <Sheet title="Ablauf" onClose={onClose} knoepfe={null} vonLinks>
      {live.punkte.map(zeile)}
    </Sheet>
  );
}
