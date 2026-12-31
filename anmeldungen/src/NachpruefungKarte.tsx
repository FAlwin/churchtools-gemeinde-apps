import { FensterKnopf } from '@ui/fenster/FensterKnopf';
import { Icon } from '@ui/icons/icons';
import { personLink } from '@ui/ct/links';
import { angefragtText } from '@shared/anmeldung/anfragen';
import { euroText } from '@shared/anmeldung/preis';
import type {
  Betragsbefund,
  Nachpruefung,
  OhneFormularBefund,
} from '@shared/anmeldung/nachpruefung';
import { bedingungsText, type Bedingungsbefund } from '@shared/anmeldung/antwortenAusListe';
import { datumText } from './anzeige';
import { Etikett } from '@ui/bedienung/Etikett';
import s from './Startseite.module.scss';
import v from './VeranstaltungSeite.module.scss';

export type NachpruefungStand =
  | { art: 'laedt' }
  | { art: 'fehler'; text: string }
  | { art: 'fertig'; n: Nachpruefung };

const betrag = (cent: number | null) => (cent === null ? 'nichts' : euroText(cent));

function BetragsZeile({
  b,
  onOeffnen,
}: {
  b: Betragsbefund;
  onOeffnen?: (schluessel: string) => void;
}) {
  const grund =
    b.grund === 'nachgerueckt' ? (
      <span className={v.pruefInfo}>
        {b.nachgerueckt!.join(', ')} {b.nachgerueckt!.length === 1 ? 'ist' : 'sind'} nachgerückt
      </span>
    ) : b.grund === 'preise' ? (
      <span>
        Preise am {datumText(b.preiseGeaendert!)} geändert – nach der Anmeldung (
        {datumText(b.angemeldetAm!)}). Der Betrag bleibt, wie er ist.
      </span>
    ) : b.grund === 'auswahl' ? (
      <span className={v.pruefInfo}>
        {b.auswahl ? `Die Auswahl „${b.auswahl}“ gibt es nicht mehr` : 'Keine Auswahl gespeichert'}{' '}
        – nachrechnen geht nicht. Wurden die Preise nach der Anmeldung umgestellt?
      </span>
    ) : b.grund === 'teil' ? (
      <span className={v.pruefInfo}>
        Erst ein Teil ist bestätigt, der Betrag gilt noch für die ganze Anmeldung
      </span>
    ) : b.grund === 'weniger' ? (
      <span className={v.pruefInfo}>Weniger als gemeldet – hat jemand abgesagt?</span>
    ) : (
      <span className={v.pruefRot}>Betrag weicht von den Regeln ab – bitte prüfen</span>
    );
  return (
    <li className={v.befund}>
      <div className={v.befundOben}>
        <span>
          <b>{b.name}</b> <span className={v.nr}>{b.nr}</span>
        </span>
        {/* H3: „Richtigstellen“ steht im Fenster der Anmeldung. */}
        {b.grund === 'teil' && onOeffnen ? (
          <FensterKnopf art="link" onClick={() => onOeffnen(b.nr)}>
            Anmeldung öffnen
          </FensterKnopf>
        ) : (
          <a className={s.link} href={personLink(b.personId)}>
            In ChurchTools
            <Icon name="external" size={13} />
          </a>
        )}
      </div>
      <div className={v.befundGrund}>{grund}</div>
      <div className={v.befundBetrag}>
        gemeldet {betrag(b.gemeldetCent)}
        {b.sollCent === null ? null : b.grund === 'nachgerueckt' ? (
          <>
            {' → '}
            <b>jetzt {euroText(b.sollCent)}</b>
          </>
        ) : b.grund === 'preise' ? (
          <> · nach heutigen Preisen {euroText(b.sollCent)}</>
        ) : (
          <>
            {' · nach den Regeln '}
            <b>{euroText(b.sollCent)}</b>
          </>
        )}
      </div>
    </li>
  );
}

function BedingungsZeile({
  b,
  onOeffnen,
}: {
  b: Bedingungsbefund;
  onOeffnen?: (schluessel: string) => void;
}) {
  return (
    <li className={v.befund}>
      <div className={v.befundOben}>
        <span>
          <b>{b.name}</b> {b.nr && <span className={v.nr}>{b.nr}</span>}
        </span>
        {onOeffnen && (
          <FensterKnopf art="link" onClick={() => onOeffnen(b.schluessel)}>
            Anmeldung öffnen
          </FensterKnopf>
        )}
      </div>
      <div className={v.befundGrund}>
        <span className={v.pruefInfo}>{bedingungsText(b)}</span>
      </div>
    </li>
  );
}

function OhneFormularZeile({
  b,
  onOeffnen,
}: {
  b: OhneFormularBefund;
  onOeffnen?: (schluessel: string) => void;
}) {
  return (
    <li className={v.befund}>
      <div className={v.befundOben}>
        <span>
          <b>{b.name}</b>
        </span>
        {onOeffnen ? (
          <FensterKnopf art="link" onClick={() => onOeffnen(b.schluessel)}>
            Anmeldung öffnen
          </FensterKnopf>
        ) : (
          <a className={s.link} href={personLink(b.personId)}>
            In ChurchTools
            <Icon name="external" size={13} />
          </a>
        )}
      </div>
      <div className={v.befundGrund}>
        <span className={v.pruefInfo}>Angemeldet am {datumText(b.angemeldetAm)}</span>
      </div>
    </li>
  );
}

/**
 * **Karte „Nachprüfung“** (A6-5c, #623, Entwurf `a6-5c-nachpruefung-v1`) – Plätze, Belegung je Auswahl, Beträge. Ändert
 * nichts. Wo sie steht, entscheidet die Seite (mit Hinweisen oben, sonst unten).
 */
export function NachpruefungKarte({
  stand,
  onNeu,
  onOeffnen,
}: {
  stand: NachpruefungStand;
  onNeu: () => void;
  /** Das Fenster einer Anmeldung öffnen (Bedingungen, F1e). */
  onOeffnen?: (schluessel: string) => void;
}) {
  const n = stand.art === 'fertig' ? stand.n : null;
  const neu = (
    <FensterKnopf art="zweit" onClick={onNeu} disabled={stand.art === 'laedt'}>
      {stand.art === 'laedt' ? 'Prüft …' : 'Neu prüfen'}
    </FensterKnopf>
  );
  const chip = !n ? null : n.hinweise > 0 ? (
    <Etikett>{n.hinweise === 1 ? '1 Hinweis' : `${n.hinweise} Hinweise`}</Etikett>
  ) : (
    <Etikett ton="gruen">Alles stimmt ✓</Etikett>
  );

  return (
    <section className={s.karte} aria-label="Nachprüfung">
      <div className={s.kopf}>
        <h2>Nachprüfung {chip}</h2>
        {neu}
      </div>
      {stand.art === 'fehler' && <p className={v.warnung}>{stand.text}</p>}
      {stand.art === 'laedt' && <p className={v.pruefFuss}>Wird geprüft …</p>}
      {n && (
        <>
          <div className={v.pruefTeil}>
            <h3>Plätze</h3>
            <dl className={v.pruefZeilen}>
              {n.begrenzt && (
                <>
                  <dt>Anmeldungen</dt>
                  <dd className={n.begrenzt.zuViel > 0 ? v.pruefRot : undefined}>
                    <b>
                      {n.begrenzt.anmeldungen} von {n.begrenzt.grenze}
                    </b>
                    {n.begrenzt.zuViel > 0 && ` · ${n.begrenzt.zuViel} zu viel`}
                  </dd>
                </>
              )}
              <dt>{n.begrenzt ? 'Personen' : 'Belegt'}</dt>
              <dd>
                <b>
                  {n.plaetze.max === null
                    ? n.plaetze.belegt
                    : `${n.plaetze.belegt} von ${n.plaetze.max}`}
                </b>
                {angefragtText(n.plaetze) && ` · ${angefragtText(n.plaetze)}`}
              </dd>
              <dt>Warteliste</dt>
              <dd className={n.plaetze.wartend ? v.pruefInfo : undefined}>
                {n.plaetze.wartend === 0
                  ? 'niemand wartet'
                  : n.plaetze.wartend === 1
                    ? '1 wartet'
                    : `${n.plaetze.wartend} warten`}
              </dd>
            </dl>
          </div>
          {n.auswahl && (
            <div className={v.pruefTeil}>
              <h3>{n.auswahl.name || 'Auswahl'}</h3>
              <dl className={v.pruefZeilen}>
                {n.auswahl.optionen.map((o) => (
                  <div key={o.name} className={v.pruefZeile}>
                    <dt>{o.name}</dt>
                    <dd className={o.zustand === 'ueberbucht' ? v.pruefRot : undefined}>
                      <b>
                        {o.zustand === 'unbegrenzt' ? o.belegt : `${o.belegt} von ${o.kontingent}`}
                      </b>
                      {o.zustand === 'unbegrenzt'
                        ? ' · unbegrenzt'
                        : o.zustand === 'ausgebucht'
                          ? ' · ausgebucht'
                          : o.zustand === 'ueberbucht'
                            ? ' · überbucht'
                            : ''}
                    </dd>
                  </div>
                ))}
              </dl>
            </div>
          )}
          {n.geprueft > 0 && (
            <div className={v.pruefTeil}>
              <h3>Beträge</h3>
              {n.betraege.length === 0 ? (
                <p className={v.pruefGruen}>
                  {n.geprueft === 1 ? 'Der Betrag stimmt.' : `Alle ${n.geprueft} Beträge stimmen.`}
                </p>
              ) : (
                <ul className={v.befunde}>
                  {n.betraege.map((b) => (
                    <BetragsZeile key={b.nr} b={b} onOeffnen={onOeffnen} />
                  ))}
                </ul>
              )}
            </div>
          )}
          {n.bedingungen.length > 0 && (
            <div className={v.pruefTeil}>
              <h3>Bedingungen</h3>
              <p className={v.pruefText}>
                In ChurchTools steht, was das Formular nicht erlaubt hätte – meist von Hand
                eingetragen.
              </p>
              <ul className={v.befunde}>
                {n.bedingungen.map((b, i) => (
                  <BedingungsZeile key={i} b={b} onOeffnen={onOeffnen} />
                ))}
              </ul>
            </div>
          )}
          {n.ohneFormular.length > 0 && (
            <div className={v.pruefTeil}>
              <h3>Ohne Anmeldeformular</h3>
              <p className={v.pruefText}>
                Über die ChurchTools-Seite angemeldet oder direkt in ChurchTools eingetragen –
                Preis, Angaben und die Mail ans Team fehlen. Bitte nachfassen oder austragen.
              </p>
              <ul className={v.befunde}>
                {n.ohneFormular.map((b) => (
                  <OhneFormularZeile key={b.schluessel} b={b} onOeffnen={onOeffnen} />
                ))}
              </ul>
            </div>
          )}
          <p className={v.pruefFuss}>
            Geändert wird hier nichts – Beträge, Nachrücken und Absagen gehen im Fenster einer
            Anmeldung (Bereich „Anmeldungen“).
          </p>
        </>
      )}
    </section>
  );
}
