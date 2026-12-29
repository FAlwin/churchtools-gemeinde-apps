import { useState } from 'react';
import { useLaden } from '@ui/ct/useLaden';
import { Sheet } from '@ui/fenster/Sheet';
import { FensterKnopf } from '@ui/fenster/FensterKnopf';
import type { OeffentlicheEinstellungen } from '@shared/anmeldung/formular';
import {
  RECHTS_LINKS,
  linksFuer,
  linksGueltig,
  linksVeraltet,
  mitEigenenLinks,
  type RechtsLinks,
} from '@shared/anmeldung/rechtsLinks';
import { Fehler } from './Bearbeiten';
import { aendereEinstellungen } from './einrichten';
import { gemeindeEinstellungen } from './gemeinde';
import { RechtsLinkFelder } from './RechtsLinkFelder';
import { useSpeichern } from './useSpeichern';
import { Karte, Zeile } from './VeranstaltungKarte';
import f from './Formular.module.scss';
import v from './VeranstaltungSeite.module.scss';

/**
 * **Karte „Links in der Fußzeile“** – welche Links in der Fußzeile dieser Anmeldung stehen und woher sie kommen
 * (`rechtsLinks.ts`). Hat die Gemeinde ihre Links geändert, seit diese Veranstaltung zuletzt gespeichert wurde, steht hier
 * der Hinweis; übernommen wird nur, wenn jemand speichert (Alwin, 29.12.2026: „nur ein Hinweis“). Lassen sich die
 * Einstellungen der Gemeinde nicht lesen, fehlt nur der Hinweis – die Links selbst stehen in der Veranstaltung.
 */
export function RechtsLinksKarte({
  id,
  e,
  darf,
  onGespeichert,
}: {
  id: number;
  e: OeffentlicheEinstellungen;
  darf: boolean;
  onGespeichert: () => void;
}) {
  const [offen, setOffen] = useState(false);
  const { stand } = useLaden(() => gemeindeEinstellungen().then((g) => g.links), []);
  const gemeinde = stand.art === 'fertig' ? stand.daten : undefined;
  const links = linksFuer(e);
  return (
    <>
      <Karte titel="Links in der Fußzeile" onBearbeiten={darf ? () => setOffen(true) : undefined}>
        {RECHTS_LINKS.map(([art, name]) => (
          <Zeile key={art} titel={name}>
            {links[art] ? (
              <>
                <span className={v.adresse}>{links[art]}</span>
                <small className={v.klein}>
                  {e.eigeneLinks?.[art]
                    ? 'nur für diese Veranstaltung'
                    : 'aus den Einstellungen der Gemeinde'}
                </small>
              </>
            ) : (
              'kein Link'
            )}
          </Zeile>
        ))}
        {linksVeraltet(e, gemeinde) && (
          <Zeile titel="Hinweis">
            <span className={v.fehlt}>Die Links der Gemeinde sind hier noch nicht übernommen.</span>
            <small className={v.klein}>
              {darf
                ? 'Hier gilt das erst, wenn du „Bearbeiten“ öffnest und speicherst.'
                : 'Hier gilt das erst, wenn jemand aus der Leitung die Veranstaltung speichert.'}
            </small>
          </Zeile>
        )}
      </Karte>
      {offen && (
        <RechtsLinksFenster
          id={id}
          e={e}
          gemeinde={gemeinde ?? e.gemeindeLinks ?? {}}
          onClose={() => setOffen(false)}
          onGespeichert={() => {
            setOffen(false);
            onGespeichert();
          }}
        />
      )}
    </>
  );
}

function RechtsLinksFenster({
  id,
  e,
  gemeinde,
  onClose,
  onGespeichert,
}: {
  id: number;
  e: OeffentlicheEinstellungen;
  gemeinde: RechtsLinks;
  onClose: () => void;
  onGespeichert: () => void;
}) {
  const [eigene, setEigene] = useState<RechtsLinks>(e.eigeneLinks ?? {});
  const { arbeitet, fehler, speichern } = useSpeichern(onGespeichert);
  return (
    <Sheet
      title="Links in der Fußzeile"
      onClose={onClose}
      beschaeftigt={arbeitet}
      knoepfe={
        <FensterKnopf
          // Auch ohne Änderung: Das Speichern übernimmt die aktuellen Links der Gemeinde.
          disabled={!linksGueltig(eigene) || arbeitet}
          onClick={() =>
            speichern(() => aendereEinstellungen(id, (x) => mitEigenenLinks(x, eigene)))
          }
        >
          {arbeitet ? 'Wird gespeichert …' : 'Speichern'}
        </FensterKnopf>
      }
    >
      <p className={f.hinweis}>
        Die Links stehen unten auf dem Anmeldeformular. Bleibt ein Feld leer, gilt der Link aus den
        Einstellungen der Gemeinde. Trag hier nur etwas ein, wenn diese Veranstaltung eigene Seiten
        hat, zum Beispiel ein Camp.
      </p>
      <RechtsLinkFelder wert={eigene} sonst={gemeinde} onWert={setEigene} />
      <Fehler text={fehler} />
    </Sheet>
  );
}
