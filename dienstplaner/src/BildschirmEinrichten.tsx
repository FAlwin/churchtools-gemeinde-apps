import { lazy, Suspense, useEffect, useMemo, useRef, useState } from 'react';
import { Segment } from '@ui/bedienung/Segment';
import { AnsichtWahl } from '@ui/bedienung/AnsichtWahl';
import { HANDY_BREITE, useMedienAbfrage } from '@ui/bedienung/useMedienAbfrage';
import { MehrfachWahl } from '@ui/bedienung/MehrfachWahl';
import { useKopieren } from '@ui/bedienung/useKopieren';
import { ctBasis } from '@ui/ct/basis';
import { FensterKnopf } from '@ui/fenster/FensterKnopf';
import { Sheet } from '@ui/fenster/Sheet';
import {
  ABLAUF_VORGABE,
  type BuehnenAufbau,
  type BuehnenErledigt,
  type Fassung,
} from '@shared/propresenter/buehne';
import type { InfoGruppe } from '@shared/types/index';
import { buehnenAdresse, SCHLUESSEL_PLATZHALTER, type BuehnenEinstellung } from './reiter';
import { MODUL_KUERZEL } from './start';
import styles from './BildschirmEinrichten.module.scss';

const BuehnenVorschau = lazy(() =>
  import('./BuehnenVorschau').then((m) => ({ default: m.BuehnenVorschau })),
);

type AnsichtWahl = Fassung | 'auto';

/** So steht ein eingefügter Schlüssel im Adressfeld. */
const VERDECKT = '••••••';

const ANSICHTEN: { value: AnsichtWahl; label: string }[] = [
  { value: 'auto', label: 'Automatisch' },
  { value: 'voll', label: 'Groß' },
  { value: 'klein', label: 'Klein' },
  { value: 'zeit', label: 'Nur Zeit' },
  { value: 'ablauf', label: 'Ablauf' },
];

/**
 * **Fenster „Adresse zusammenstellen“** (A17-4b): Ansicht, bei „Ablauf“ dazu Aufbau, Erledigte und Infos je Dienstgruppe, eine
 * Vorschau mit Beispieldaten und die fertige Adresse zum Kopieren. Die Adresse baut `buehnenAdresse` (`reiter.ts`) – dieselbe
 * Stelle, die auch die Bühne beim Lesen benutzt. Der Login-Token kann eingefügt werden (Alwin, 14.12.2026) – er lebt nur im
 * offenen Fenster, steht verdeckt im Adressfeld und voll in der kopierten Adresse; ohne ihn steht der Platzhalter `HIER` darin.
 */
export function BildschirmEinrichten({
  gruppen,
  onClose,
}: {
  gruppen: readonly InfoGruppe[];
  onClose: () => void;
}) {
  // Fünf Ansichten passen am Handy nicht in einen Umschalter – dort ein Knopf mit Fenster (R4).
  const handy = useMedienAbfrage(HANDY_BREITE);
  const [fuer, setFuer] = useState<'pp' | 'browser'>('pp');
  const [ansicht, setAnsicht] = useState<AnsichtWahl>('auto');
  const [aufbau, setAufbau] = useState<BuehnenAufbau>(ABLAUF_VORGABE.aufbau);
  const [erledigt, setErledigt] = useState<BuehnenErledigt>(ABLAUF_VORGABE.erledigt);
  const [gewaehlt, setGewaehlt] = useState<ReadonlySet<number>>(
    () => new Set(gruppen.map((g) => g.id)),
  );

  // Alle gewählt = „alle“ (auch eine später dazukommende Gruppe), keine = „keine“, sonst die Nummern.
  const einstellung: BuehnenEinstellung = {
    ansicht: ansicht === 'auto' ? null : ansicht,
    schwarz: fuer === 'browser',
    aufbau,
    erledigt,
    infos:
      gewaehlt.size >= gruppen.length
        ? 'alle'
        : gewaehlt.size === 0
          ? 'keine'
          : [...gewaehlt].sort((a, b) => a - b),
  };
  // Der Schlüssel lebt nur, solange das Fenster offen ist – kein Speicher, keine Vorschau. Kopiert wird die volle Adresse,
  // angezeigt wird er verdeckt; nur wenn man von Hand kopieren muss, steht er im Feld.
  const [schluessel, setSchluessel] = useState('');
  const adresse = buehnenAdresse(ctBasis(), einstellung, MODUL_KUERZEL, schluessel);
  const mitSchluessel = schluessel.trim() !== '';
  const feld = useRef<HTMLTextAreaElement>(null);
  const { stand, kopieren } = useKopieren(adresse, feld);
  const anzeige =
    mitSchluessel && stand !== 'vonHand'
      ? adresse.split(encodeURIComponent(schluessel.trim())).join(VERDECKT)
      : adresse;
  // Wechselt das Feld zur vollen Adresse, geht die Markierung von `useKopieren` verloren – danach neu markieren.
  useEffect(() => {
    if (stand === 'vonHand') feld.current?.select();
  }, [stand]);
  const gruppenFuerWahl = useMemo(
    () => [{ titel: '', optionen: gruppen.map((g) => ({ wert: g.id, text: g.name })) }],
    [gruppen],
  );
  const umschalten = (id: number) =>
    setGewaehlt((alt) => {
      const neu = new Set(alt);
      if (!neu.delete(id)) neu.add(id);
      return neu;
    });
  const istAblauf = ansicht === 'ablauf';

  return (
    <Sheet
      title="Adresse zusammenstellen"
      onClose={onClose}
      cancelLabel="Schließen"
      breit
      knoepfe={
        <FensterKnopf onClick={() => void kopieren()}>
          {stand === 'kopiert' ? 'Kopiert' : 'Adresse kopieren'}
        </FensterKnopf>
      }
    >
      <div className={styles.feld}>
        <span className={styles.beschriftung}>Für</span>
        <Segment
          verbunden
          ariaLabel="Für"
          value={fuer}
          options={[
            { value: 'pp', label: 'ProPresenter' },
            { value: 'browser', label: 'Bildschirm mit Browser' },
          ]}
          onChange={setFuer}
        />
      </div>
      <div className={styles.feld}>
        <span className={styles.beschriftung}>Ansicht</span>
        <AnsichtWahl
          handy={handy}
          ariaLabel="Ansicht"
          value={ansicht}
          options={ANSICHTEN}
          onChange={setAnsicht}
        />
      </div>
      {istAblauf && (
        <>
          <div className={styles.feld}>
            <span className={styles.beschriftung}>Aufbau</span>
            <Segment
              verbunden
              ariaLabel="Aufbau"
              value={aufbau}
              options={[
                { value: 'jetzt', label: 'Jetzt oben' },
                { value: 'liste', label: 'Nur Liste' },
              ]}
              onChange={setAufbau}
            />
          </div>
          <div className={styles.feld}>
            <span className={styles.beschriftung}>Erledigte</span>
            <Segment
              verbunden
              ariaLabel="Erledigte"
              value={erledigt}
              options={[
                { value: 'grau', label: 'Abgeblendet' },
                { value: 'weg', label: 'Ausgeblendet' },
              ]}
              onChange={setErledigt}
            />
          </div>
          {gruppen.length > 0 && (
            <div className={styles.feld}>
              <span className={styles.beschriftung}>Infos zeigen von</span>
              <MehrfachWahl
                titel="Dienstgruppen wählen"
                platzhalter="Keine Infos"
                gruppen={gruppenFuerWahl}
                gewaehlt={gewaehlt}
                onUmschalten={umschalten}
              />
            </div>
          )}
        </>
      )}
      <Suspense fallback={null}>
        <BuehnenVorschau einstellung={einstellung} gruppen={gruppen} />
      </Suspense>
      <label className={styles.beschriftung} htmlFor="bildschirm-schluessel">
        Login-Token des Kontos „Bühne“ (optional)
      </label>
      <input
        id="bildschirm-schluessel"
        className={styles.schluessel}
        type="password"
        autoComplete="off"
        spellCheck={false}
        value={schluessel}
        placeholder="Einfügen – wird nicht gespeichert"
        onChange={(e) => setSchluessel(e.target.value)}
      />
      <label className={styles.beschriftung} htmlFor="bildschirm-adresse">
        Adresse
      </label>
      <textarea
        id="bildschirm-adresse"
        ref={feld}
        className={styles.adresse}
        readOnly
        rows={3}
        value={anzeige}
        onFocus={(e) => e.target.select()}
      />
      <p className={styles.hinweis} role="status">
        {stand === 'vonHand'
          ? 'Kopieren hat nicht geklappt – die Adresse ist markiert, bitte von Hand kopieren.'
          : mitSchluessel
            ? 'Der Login-Token steckt in der kopierten Adresse (hier verdeckt). Gespeichert wird er nicht – beim Schließen ist er weg.'
            : `Ohne Login-Token: ${SCHLUESSEL_PLATZHALTER} zweimal durch den Login-Token des Kontos „Bühne“ ersetzen – Anleitung: Schritt 16.`}
      </p>
    </Sheet>
  );
}
