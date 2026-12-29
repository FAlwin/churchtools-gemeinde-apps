import { useState } from 'react';
import { useLaden } from '@ui/ct/useLaden';
import { KlickZeile } from '@ui/bedienung/KlickZeile';
import { Sheet } from '@ui/fenster/Sheet';
import { FensterKnopf } from '@ui/fenster/FensterKnopf';
import type { EinrichtungsLage } from '@shared/anmeldung/einrichtungSoll';
import { WEG_ZUR_ERLAUBTEN_HERKUNFT } from '@shared/anmeldung/erlaubteHerkunft';
import { WEG_ZUR_EINRICHTUNG } from '@shared/anmeldung/einstellungenKategorie';
import { formularAdresseAus } from '@shared/anmeldung/oeffentlich';
import {
  RECHTS_LINKS,
  gleicheLinks,
  linksGueltig,
  linksSauber,
  type RechtsLinks,
} from '@shared/anmeldung/rechtsLinks';
import { ZAHLART_MAX, zahlartenSauber } from '@shared/anmeldung/zahlung';
import {
  vorgabenVollstaendig,
  type NeuePersonVorgaben,
  type Stammdaten,
} from '@shared/anmeldung/vorbereiten';
import { stammdaten } from './einrichten';
import {
  gemeindeEinstellungen,
  gemeindeVorgaben,
  pruefeFormularSeite,
  speichereGemeindeEinstellungen,
  type SeitenPruefung,
} from './gemeinde';
import { fehlerMeldung } from './zustand';
import { FRAGE_ANMELDEN } from './Assistent';
import { EinladungBereich } from './EinladungBereich';
import { Pruefung } from './Pruefung';
import { RechtsLinkFelder } from './RechtsLinkFelder';
import { VorgabenFelder } from './VorgabenFelder';
import f from './Formular.module.scss';

/**
 * **Einstellungen der Gemeinde** (A6-2, #548) – für Gruppen-Admins und alle mit „Berechtigungen verwalten“:
 * - die **Adresse der Formular-Seite** (Alwin, 14.10.2026: jede Gemeinde ihre eigene, „Voraussetzung für diese
 *   Extension“) – geprüft, ob sie antwortet und in ChurchTools als erlaubte Herkunft steht;
 * - welchen Status, Standort und Bereich neue Personen bekommen („einmal je Gemeinde“; ohne nimmt ChurchTools keine
 *   Anmeldung an – gemessen);
 * - die **Zahlarten** (A7-2) – jede Veranstaltung kann einzelne abwählen;
 * - **Impressum und Datenschutzerklärung** – die Links für die Fußzeile aller Anmeldungen (`rechtsLinks.ts`);
 * - die **Einladung zu ChurchTools** (Paket L, L4) – ihr Stand, eingerichtet wird sie im Assistenten (`EinladungBereich`);
 * - die **Einrichtung** (ER-6a) – die Prüfliste, nur mit „Berechtigungen verwalten“. Gibt es die Ablage „Einstellungen“
 *   noch nicht (oder sieht man sie nicht), steht nur sie da: Speichern könnte dann niemand.
 */
export function GemeindeFenster({
  lage,
  anfang = 'formular',
  onAssistent,
  onClose,
  onGespeichert,
}: {
  lage: EinrichtungsLage;
  /** Womit das Fenster aufgeht – nach dem Assistenten wieder mit der Prüfliste. */
  anfang?: 'formular' | 'pruefung';
  /** Den Assistenten öffnen (`null` = nur die Vorschau); `einladung`: die Einladung zu ChurchTools ist vorgewählt. */
  onAssistent: (schritt: number | null, einladung?: boolean) => void;
  onClose: () => void;
  onGespeichert: (text: string) => void;
}) {
  const [seite, setSeite] = useState(anfang);
  if (seite === 'pruefung' || !lage.einstellungen)
    return (
      <Sheet
        title="Einrichtung"
        mittel
        knoepfe={null}
        zurueck={lage.einstellungen ? () => setSeite('formular') : undefined}
        onClose={onClose}
      >
        {lage.verwalten ? (
          <Pruefung onAssistent={onAssistent} />
        ) : (
          <p className={f.hinweis}>
            Die Anmeldungen sind noch nicht eingerichtet, oder dir fehlt in ChurchTools das Recht,
            die Einstellungen zu lesen. {WEG_ZUR_EINRICHTUNG}
          </p>
        )}
      </Sheet>
    );
  return (
    <Einstellungen
      onClose={onClose}
      onGespeichert={onGespeichert}
      onEinrichtung={lage.verwalten ? () => setSeite('pruefung') : undefined}
      onEinladung={lage.verwalten ? () => onAssistent(FRAGE_ANMELDEN, true) : undefined}
    />
  );
}

function Einstellungen({
  onClose,
  onGespeichert,
  onEinrichtung,
  onEinladung,
}: {
  onClose: () => void;
  onGespeichert: (text: string) => void;
  onEinrichtung?: () => void;
  onEinladung?: () => void;
}) {
  const geladen = useLaden(
    () =>
      stammdaten().then(async (daten) => {
        const [wahl, gespeichert] = await Promise.all([
          gemeindeVorgaben(daten),
          gemeindeEinstellungen(),
        ]);
        return {
          daten,
          wahl,
          vorschlag: !gespeichert.neuePersonen,
          adresse: gespeichert.formularAdresse ?? '',
          zahlarten: gespeichert.zahlarten,
          links: gespeichert.links ?? {},
        };
      }),
    [],
  ).stand;
  const g = geladen.art === 'fertig' ? geladen.daten : null;
  const daten: Stammdaten | null = g?.daten ?? null;
  const vorschlag = g?.vorschlag ?? false;
  // Im Fenster geändert – bis dahin gilt, was gespeichert ist.
  const [eigen, setEigen] = useState<{
    wahl?: Partial<NeuePersonVorgaben>;
    adresse?: string;
    zahlarten?: string[];
    links?: RechtsLinks;
  }>({});
  const wahl = eigen.wahl ?? g?.wahl ?? {};
  const adresse = eigen.adresse ?? g?.adresse ?? '';
  const zahlarten = eigen.zahlarten ?? g?.zahlarten ?? [];
  const links = eigen.links ?? g?.links ?? {};
  const setWahl = (w: Partial<NeuePersonVorgaben>) => setEigen((e) => ({ ...e, wahl: w }));
  const setAdresse = (a: string) => setEigen((e) => ({ ...e, adresse: a }));
  const setZahlarten = (z: string[]) => setEigen((e) => ({ ...e, zahlarten: z }));
  const [neueZahlart, setNeueZahlart] = useState('');
  const [pruefung, setPruefung] = useState<SeitenPruefung | null>(null);
  const [prueft, setPrueft] = useState(false);
  const [arbeitet, setArbeitet] = useState(false);
  const [eigenerFehler, setFehler] = useState<string | null>(null);
  const fehler = eigenerFehler ?? (geladen.art === 'fehler' ? geladen.fehler.text : null);

  const gueltig = formularAdresseAus(adresse);
  const bereit = zahlarten.length > 0 && linksGueltig(links);
  const geaendert =
    g !== null &&
    (neueZahlart.trim() !== '' ||
      RECHTS_LINKS.some(([art]) => (links[art] ?? '') !== (g.links[art] ?? '')) ||
      JSON.stringify([adresse, wahl, zahlarten]) !==
        JSON.stringify([g.adresse, g.wahl, g.zahlarten]));
  /** Weg von diesem Fenster geht es nur ohne offene Eingaben – sie wären sonst still weg. */
  const ohneVerlust = (weiter: () => void) => () =>
    geaendert ? setFehler('Du hast hier etwas geändert. Speichere es zuerst.') : weiter();

  async function pruefen() {
    if (!gueltig) return;
    setPrueft(true);
    setPruefung(await pruefeFormularSeite(gueltig));
    setPrueft(false);
  }

  const hinzufuegen = () => {
    setZahlarten(zahlartenSauber([...zahlarten, neueZahlart]));
    setNeueZahlart('');
  };

  async function speichern() {
    if (!g || !vorgabenVollstaendig(wahl) || !gueltig || !bereit) return;
    setArbeitet(true);
    setFehler(null);
    try {
      await speichereGemeindeEinstellungen({
        neuePersonen: wahl,
        formularAdresse: gueltig,
        zahlarten,
        links: linksSauber(links),
      });
      onGespeichert(
        gleicheLinks(linksSauber(links), g.links)
          ? 'Einstellungen der Gemeinde gespeichert.'
          : 'Gespeichert. Damit die Links überall stimmen: Bitte jede offene Veranstaltung einmal öffnen und speichern.',
      );
    } catch (e) {
      setFehler(fehlerMeldung(e).text);
      setArbeitet(false);
    }
  }

  return (
    <Sheet
      title="Einstellungen der Gemeinde"
      onClose={onClose}
      beschaeftigt={arbeitet}
      knoepfe={
        <FensterKnopf
          disabled={arbeitet || !vorgabenVollstaendig(wahl) || !gueltig || !bereit}
          onClick={() => void speichern()}
        >
          {arbeitet ? 'Wird gespeichert …' : 'Speichern'}
        </FensterKnopf>
      }
    >
      <label className={f.feld}>
        <span>Adresse des Anmeldeformulars</span>
        <input
          className={f.eingabe}
          value={adresse}
          placeholder="anmeldung.eure-gemeinde.de"
          onChange={(e) => {
            setAdresse(e.target.value);
            setPruefung(null);
          }}
          onBlur={() => void pruefen()}
        />
      </label>
      <p className={f.hinweis}>
        Die Seite, auf der sich Gäste anmelden – das Formular-Paket vom Release, auf eurem Webspace.
        Jeder Link zu einer Anmeldung beginnt mit dieser Adresse.
      </p>
      {adresse.trim() && !gueltig && (
        <p className={f.fehler}>Bitte eine https-Adresse ohne „?“ und „#“ eintragen.</p>
      )}
      {prueft && <p className={f.hinweis}>Wird geprüft …</p>}
      {pruefung && (
        <ul className={f.liste} aria-label="Prüfung der Formular-Seite">
          <li>
            {pruefung.erreichbar
              ? '✓ Die Seite antwortet.'
              : '✗ Die Seite antwortet nicht – ist das Formular dort hochgeladen?'}
          </li>
          <li>
            {pruefung.erlaubt === true
              ? `✓ ${pruefung.herkunft} ist in ChurchTools als erlaubte Herkunft eingetragen.`
              : pruefung.erlaubt === false
                ? `✗ ${pruefung.herkunft} fehlt in ChurchTools bei den erlaubten Herkünften – ohne den Eintrag blockt der Browser das Formular. Eintragen unter ${WEG_ZUR_ERLAUBTEN_HERKUNFT}.`
                : '? Ob die Herkunft in ChurchTools erlaubt ist, ließ sich nicht lesen.'}
          </li>
        </ul>
      )}

      <p className={f.hinweis}>
        Wer sich anmeldet und in ChurchTools noch nicht bekannt ist, wird dort neu angelegt – mit
        diesen Angaben. Ohne sie nimmt ChurchTools keine Anmeldung an. Gilt für alle
        Veranstaltungen.
      </p>
      {daten ? (
        <>
          <VorgabenFelder daten={daten} wahl={wahl} onWahl={setWahl} />
          {vorschlag && (
            <p className={f.hinweis}>
              Noch nicht gespeichert – das ist der Vorschlag. Bis jemand speichert, gilt er so.
            </p>
          )}
        </>
      ) : (
        !fehler && <p className={f.hinweis}>Wird geladen …</p>
      )}
      {daten && (
        <div className={f.feld}>
          <span>Zahlarten</span>
          <ul className={f.zahlarten} aria-label="Zahlarten">
            {zahlarten.map((z) => (
              <li key={z} className={f.zahlart}>
                {z}
                <button
                  type="button"
                  className={f.textKnopf}
                  aria-label={`${z} entfernen`}
                  disabled={zahlarten.length === 1}
                  onClick={() => setZahlarten(zahlarten.filter((x) => x !== z))}
                >
                  Entfernen
                </button>
              </li>
            ))}
          </ul>
          <div className={f.hinzu}>
            <input
              className={f.eingabe}
              value={neueZahlart}
              maxLength={ZAHLART_MAX}
              placeholder="z. B. Kartenzahlung"
              aria-label="Neue Zahlart"
              onChange={(e) => setNeueZahlart(e.target.value)}
              onKeyDown={(e) => e.key === 'Enter' && neueZahlart.trim() && hinzufuegen()}
            />
            <FensterKnopf art="zweit" disabled={!neueZahlart.trim()} onClick={hinzufuegen}>
              Hinzufügen
            </FensterKnopf>
          </div>
          <small className={f.hinweis}>
            Stehen beim Abhaken von „bezahlt“ zur Wahl. Jede Veranstaltung kann einzelne abwählen
            (Karte „Bezahlung“). Entfernen ändert nichts an schon gespeicherten Zahlungen.
          </small>
        </div>
      )}
      {daten && (
        <>
          <RechtsLinkFelder
            wert={links}
            onWert={(l) => setEigen((alt) => ({ ...alt, links: l }))}
          />
          <p className={f.hinweis}>
            Beide Links stehen unten auf jedem Anmeldeformular, neue Veranstaltungen bekommen sie
            von selbst. In schon vorhandenen gelten sie erst, wenn du dort im Schritt „Mails &amp;
            Datenschutz“ bei „Links in der Fußzeile“ auf „Bearbeiten“ gehst und speicherst. Dort
            kann eine Veranstaltung auch eigene Links bekommen.
          </p>
        </>
      )}
      {daten && <EinladungBereich onEinrichten={onEinladung && ohneVerlust(onEinladung)} />}
      {fehler && (
        <p className={f.fehler} role="alert">
          {fehler}
        </p>
      )}
      {onEinrichtung && (
        <KlickZeile
          className={f.zurEinrichtung}
          pfeil="weiter"
          onClick={ohneVerlust(onEinrichtung)}
        >
          <span>
            Einrichtung
            <small>Ablagen, Rechte und Formular prüfen</small>
          </span>
        </KlickZeile>
      )}
    </Sheet>
  );
}
