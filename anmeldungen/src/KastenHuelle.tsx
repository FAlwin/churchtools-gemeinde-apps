import type { ReactNode } from 'react';
import { Icon } from '@ui/icons/icons';
import { TextKnopf } from '@ui/bedienung/TextKnopf';
import { ZeilenKnopf } from '@ui/bedienung/ZeilenKnopf';
import { hakenSperre, type Lage } from '@shared/anmeldung/baukasten';
import { feldName } from '@shared/anmeldung/bedingungen';
import { reihe } from '@shared/anmeldung/teilnehmende';
import { KASTEN_TEXT } from './anzeige';
import { inert } from './baukastenEntwurf';
import { sichtbar } from './baukastenReihe';
import k from './Baukasten.module.scss';

/**
 * **Der Kasten „Weitere Personen“/„Kinder“ als eigenes Element** (A2-4; aus `Baukasten.tsx` herausgelöst, unverändert):
 * ziehbar, wählbar (dann seine Bearbeitung mit den Haken „Für jede weitere Person fragen“), ✕ beim Darüberfahren
 * entfernt den Baustein. Bei „Weitere Personen“ steckt eine Vorschau ohne `data-feld` darin (`inert`) – die echten
 * Felder stehen oben bei „Deine Angaben“, jede Kennung nur einmal; bei „Kinder“ liegen die echten Felder mit ihren
 * Hüllen im Kasten.
 */
export function KastenHuelle({
  art,
  inhalt,
  lage,
  darf,
  offen,
  grund,
  ziehenAn,
  wirdGezogen,
  onWaehlen,
  onFertig,
  onHaken,
  onHochRunter,
  onEntfernen,
  onZiehen,
  onZiehenEnde,
}: {
  art: 'weitere' | 'kinder';
  inhalt: ReactNode;
  lage: Lage;
  darf: boolean;
  /** Ist er gewählt (seine Bearbeitung offen)? */
  offen: boolean;
  /** Warum der Baustein gerade nicht geändert werden kann (`kastenSperre`). */
  grund: string | null;
  /** Mit Maus: der Kasten lässt sich ziehen. */
  ziehenAn: boolean;
  wirdGezogen: boolean;
  onWaehlen: () => void;
  onFertig: () => void;
  onHaken: (feldId: string) => void;
  onHochRunter: (um: -1 | 1) => void;
  onEntfernen: () => void;
  onZiehen: () => void;
  onZiehenEnde: () => void;
}) {
  const name = KASTEN_TEXT[art][0];
  const ziehbar = !offen && ziehenAn;
  const { oben, unten } = reihe(lage.formular);
  const eigeneFragen = lage.formular.person.filter(
    (f) => sichtbar(f) && f.id !== 'pname' && f.typ !== 'schritt',
  );
  const bearbeitung = (
    <div className={k.kastenBearbeiten} onClick={(ev) => ev.stopPropagation()}>
      <b>{art === 'weitere' ? 'Für jede weitere Person fragen' : 'Für jedes Kind fragen'}</b>
      <p className={k.kastenText}>
        {art === 'weitere'
          ? 'Die erste Person ist, wer das Formular ausfüllt. Für jede weitere kommen die angehakten Fragen noch einmal.'
          : 'Ein Elternteil meldet seine Kinder an und nimmt selbst nicht teil. Jedes Kind bekommt die Fragen in diesem Kasten.'}
      </p>
      {art === 'weitere' && (
        <ul className={k.kastenHaken}>
          {eigeneFragen.map((f) => {
            const sperre = hakenSperre(lage, f);
            return (
              <li key={f.id}>
                <label>
                  <input
                    type="checkbox"
                    checked={!f.nurErste}
                    disabled={!darf || !!sperre}
                    onChange={() => onHaken(f.id)}
                  />
                  <span>{feldName(f).replace(/[„“]/g, '')}</span>
                </label>
                {sperre && <small className={k.kastenGrund}>{sperre}</small>}
              </li>
            );
          })}
          <li>
            <label>
              <input type="checkbox" checked disabled />
              <span>Name</span>
            </label>
            <small className={k.kastenGrund}>Der Name wird immer gefragt.</small>
          </li>
        </ul>
      )}
      {art === 'weitere' && !eigeneFragen.length && (
        <p className={k.kastenText}>
          Ziehe oben im Formular erst Fragen wie Anrede oder Geburtsdatum hinein, dann kannst du sie
          hier anhaken.
        </p>
      )}
      <div className={k.kastenFuss}>
        <span className={k.werkzeugUnten}>
          <ZeilenKnopf
            label={`${name} nach oben`}
            disabled={!oben.some(sichtbar)}
            onClick={() => onHochRunter(-1)}
          >
            <Icon name="chev-down" size={16} style={{ transform: 'rotate(180deg)' }} />
          </ZeilenKnopf>
          <ZeilenKnopf
            label={`${name} nach unten`}
            disabled={!unten.some(sichtbar)}
            onClick={() => onHochRunter(1)}
          >
            <Icon name="chev-down" size={16} />
          </ZeilenKnopf>
        </span>
        <TextKnopf kompakt onClick={onEntfernen}>
          Entfernen
        </TextKnopf>
        <TextKnopf kompakt onClick={() => onFertig()}>
          Fertig
        </TextKnopf>
      </div>
      {grund && <small className={k.kastenGrund}>{grund}</small>}
    </div>
  );
  return (
    <div
      className={`${k.kastenHuelle} ${offen ? k.aktiv : ''} ${ziehbar ? k.ziehbar : ''} ${wirdGezogen ? k.wirdGezogen : ''}`}
      data-kasten={art}
      // Nur wo er keine eigenen Felder trägt, ist der Kasten selbst ein Platz beim Ziehen eines Felds.
      data-kasten-platz={art === 'weitere' ? '' : undefined}
      draggable={ziehbar}
      onClick={(ev) => {
        ev.stopPropagation();
        onWaehlen();
      }}
      onDragStart={(ev) => {
        if (!ziehbar || ev.target !== ev.currentTarget) return;
        ev.stopPropagation();
        ev.dataTransfer.effectAllowed = 'move';
        ev.dataTransfer.setData('text/plain', name);
        ev.dataTransfer.setDragImage(ev.currentTarget, 24, 24);
        onZiehen();
      }}
      onDragEnd={onZiehenEnde}
    >
      {art === 'weitere' ? (
        <div ref={inert} className={k.inhalt}>
          {inhalt}
        </div>
      ) : (
        inhalt
      )}
      {offen && bearbeitung}
      {/* ✕ beim Darüberfahren (am Handy: sobald der Kasten gewählt ist) – derselbe Weg wie „Entfernen“. */}
      {darf && (
        <button
          type="button"
          className={k.entfernen}
          aria-label={`Baustein entfernen: ${name}`}
          title="Entfernen"
          onClick={(ev) => {
            ev.stopPropagation();
            onEntfernen();
          }}
        >
          <Icon name="x" size={14} stroke={2.2} />
        </button>
      )}
    </div>
  );
}
