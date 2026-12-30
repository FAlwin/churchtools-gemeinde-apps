import { useMemo, useState } from 'react';
import { AnmeldeFormular } from '@ui/anmeldeformular/AnmeldeFormular';
import type { LoginModus } from '@ui/anmeldeformular/daten';
import type { Abschicken } from '@ui/anmeldeformular/useAbsenden';
import { Etikett } from '@ui/bedienung/Etikett';
import { PersonBild } from '@ui/bedienung/PersonBild';
import { ctBasis } from '@ui/ct/verbindung';
import { FensterKnopf } from '@ui/fenster/FensterKnopf';
import { Sheet } from '@ui/fenster/Sheet';
import { initialenAus } from '@shared/organigramm/mitglieder';
import { anmeldeLink } from '@shared/anmeldung/termin';
import { standWort, type AnmeldePerson, type OffeneVeranstaltung } from '@shared/anmeldung/offene';
import { passtPerson } from '@shared/anmeldung/fuerWen';
import { heuteImKalender } from '@shared/ct/zeit';
import { adresseFuer, type Profil } from './laden';
import { aktuellerSender } from './senden';
import styles from './AnmeldeFenster.module.scss';

/**
 * **Das Fenster „Anmelden“** (Paket L, L2, Entwurf `l-login-v1` ②) – in einem Fenster: erst **wer mitkommt** (die
 * Personen, die ChurchTools nennt, zum Anhaken; wer schon dabei ist, steht grau mit Etikett da), dazu der Kontakt aus dem
 * Profil (nur Anzeige); dann **die Fragen der Veranstaltung** je gewählter Person – dasselbe Formular wie beim Link
 * (`AnmeldeFormular` im Login-Modus: Preise, Bedingungen, Warteliste, Datenschutz), geschickt mit derselben Schleife
 * (`senden.ts`). Danach die Ergebnis-Seite des Formulars; schließt man das Fenster nach einem Abschicken, lädt die Liste
 * neu (`onClose(true)`), damit die Etiketten stimmen.
 *
 * Es gibt je Ansicht genau einen gefüllten Knopf: „Weiter“ bei der Auswahl, „Verbindlich anmelden“ im Formular.
 */
export function AnmeldeFenster({
  veranstaltung: v,
  ich,
  gemeinde,
  formularAdresse,
  onClose,
}: {
  veranstaltung: OffeneVeranstaltung;
  ich: Profil;
  gemeinde: string | null;
  formularAdresse: string | null;
  /** `neuLaden`: Es wurde (zum Teil) abgeschickt – die Seite liest den Stand neu. */
  onClose: (neuLaden: boolean) => void;
}) {
  const e = v.veranstaltung.einstellungen;
  // L3 (E105): Wer laut Zielgruppe/Altersgruppe nicht passt, ist grau und nicht vorgewählt – anhaken geht trotzdem.
  const passt = (p: AnmeldePerson) =>
    passtPerson(v.fuerWen, v.tag, { sexId: p.sexId, geburt: p.geburtstag });
  // Wer sich anmelden darf: alle, die noch nicht dabei sind. `ich` zuerst – in der Anmeldung ist Person 1, wer anmeldet.
  const frei = useMemo(
    () => [...v.personen].sort((a, b) => Number(b.id === ich.id) - Number(a.id === ich.id)),
    [v.personen, ich.id],
  );
  const [gewaehlt, setGewaehlt] = useState<ReadonlySet<number>>(() => {
    // Wer selbst teilnimmt, ist vorgewählt – bei „Kinder anmelden“ meldet der Elternteil nur an.
    const selbst = frei.find((p) => p.id === ich.id && p.stand === 'NOT_CLICKED' && passt(p));
    return new Set(selbst && e.wer !== 'kinder' ? [selbst.id] : []);
  });
  const [schritt, setSchritt] = useState<'wahl' | 'formular'>('wahl');
  const [sendet, setSendet] = useState(false);
  const [gesendet, setGesendet] = useState(false);
  const heute = heuteImKalender();
  const adresse = adresseFuer(v, formularAdresse);
  const einzeln = e.wer === 'einzeln';

  const umschalten = (id: number) =>
    setGewaehlt((alt) => {
      // „Einzeln“: nur eine Person – ein neuer Haken ersetzt den alten.
      if (einzeln) return alt.has(id) ? new Set() : new Set([id]);
      const neu = new Set(alt);
      if (!neu.delete(id)) neu.add(id);
      return neu;
    });

  const personen = frei.filter((p) => gewaehlt.has(p.id));
  const instanz = new URL(ctBasis()).host;
  const login: LoginModus = {
    personen: personen.map((p) => ({
      vor: p.vorname,
      nach: p.nachname,
      // Ich: das Profil (`/whoami`), die anderen: `formData` der Gruppe – was ChurchTools nicht nennt, bleibt leer.
      geburt: (p.id === ich.id ? ich.geburt : '') || p.geburtstag,
    })),
    kontakt: { vor: ich.vor, nach: ich.nach, mail: ich.mail },
    weitereLink: adresse ? anmeldeLink(adresse, ctBasis(), v.id) : null,
  };

  const onAbsenden: Abschicken = async ({ antworten, wahl, nur, nr }) => {
    setSendet(true);
    try {
      const r = await aktuellerSender({
        gruppeId: v.id,
        instanz,
        ich: ich.id,
        personIds: personen.map((p) => p.id),
        e,
        antworten,
        wahl,
        heute,
        formularBasis: adresse,
        nur,
        nr,
      });
      // Ab hier steht (zum Teil) etwas in ChurchTools: kein Zurück mehr, und die Liste liest beim Schließen neu.
      setGesendet(true);
      return r;
    } finally {
      setSendet(false);
    }
  };

  if (schritt === 'formular')
    return (
      <Sheet
        title={v.name}
        knoepfe={null}
        breit
        handyVoll
        beschaeftigt={sendet}
        onClose={() => onClose(gesendet)}
        zurueck={gesendet ? undefined : () => setSchritt('wahl')}
      >
        <AnmeldeFormular
          // Neu aufbauen, wenn andere Personen gewählt sind: Die Antworten starten mit ihren Namen.
          key={personen.map((p) => p.id).join(',')}
          ansicht={{
            basis: ctBasis(),
            name: v.name,
            gemeinde,
            einstellungen: e,
            bildUrl: v.veranstaltung.bildUrl,
            freiePlaetze: v.veranstaltung.freiePlaetze,
            warteliste: v.veranstaltung.warteliste,
            anfrage: v.veranstaltung.anfrage,
          }}
          heute={heute}
          login={login}
          onAbsenden={onAbsenden}
        />
      </Sheet>
    );

  return (
    <Sheet
      title={v.name}
      onClose={() => onClose(gesendet)}
      knoepfe={
        <FensterKnopf disabled={personen.length === 0} onClick={() => setSchritt('formular')}>
          Weiter
        </FensterKnopf>
      }
    >
      <p className={styles.wann}>{v.wann}</p>
      {!v.veranstaltung.offen && (
        <p className={styles.hinweis} role="status">
          Zu dieser Veranstaltung kann man sich gerade nicht anmelden. Öffnet die Anmeldung erst
          noch, lade die Seite dann neu.
        </p>
      )}
      <h3 id="wer-kommt" className={styles.ueberschrift}>
        Wer kommt mit?
      </h3>
      <ul className={styles.personen} aria-labelledby="wer-kommt">
        {frei.map((p) => {
          const dabei = standWort(p.stand);
          const passtNicht = !dabei && !passt(p);
          return (
            <li key={p.id}>
              <label
                className={`${styles.person}${dabei ? ` ${styles.grau}` : ''}${passtNicht ? ` ${styles.passtNicht}` : ''}`}
              >
                <input
                  type="checkbox"
                  checked={gewaehlt.has(p.id)}
                  disabled={!!dabei}
                  onChange={() => umschalten(p.id)}
                />
                <PersonBild
                  name={p.name}
                  bild={null}
                  initialen={initialenAus(p.name)}
                  groesse={28}
                />
                <span className={styles.name}>
                  {p.name}
                  {passtNicht && (
                    <small className={styles.passtNichtText}>passt laut Ausschreibung nicht</small>
                  )}
                </span>
                {dabei && <Etikett ton={dabei.ton}>{dabei.text}</Etikett>}
              </label>
            </li>
          );
        })}
      </ul>
      {einzeln && <p className={styles.leise}>Hier kann nur eine Person angemeldet werden.</p>}
      <h3 className={styles.ueberschrift}>Kontakt</h3>
      <p className={styles.kontakt}>
        <span className={styles.name}>{`${ich.vor} ${ich.nach}`.trim() || 'Dein Profil'}</span>
        {ich.mail && <span>{ich.mail}</span>}
      </p>
      <p className={styles.leise}>
        Aus deinem Profil in ChurchTools. Dorthin kommt die Bestätigung per E-Mail.
      </p>
    </Sheet>
  );
}
