/**
 * „Neues Lied" – ein Lied in ChurchTools anlegen (#322, Schritt 10b; umgebaut in #378).
 *
 * **Das Blatt ist nur noch das Formular.** Die Wegwahl („Bei SongSelect suchen / Selbst eintippen") und
 * die CCLI-Suche standen hier, bis die Suche in den Einfüge-Dialog wanderte (#378, Entscheidung Alwin, 14.08.2026):
 * Gesucht wird dort im einen Suchfeld; SongSelect steht als Angebot darunter. Ein Treffer öffnet dieses Blatt
 * mit `startTreffer` – vorbelegt, aber noch nicht angelegt.
 *
 * Damit gibt es die SongSelect-Suche **genau einmal**. Zwei Fassungen wären zwei Stellen, an denen jede
 * künftige Korrektur landen müsste, und die zweite wird vergessen – die teuerste Fehlerklasse in diesem
 * Projekt.
 *
 * **Die Kategorie ist Pflicht und wird nicht vorbelegt.** Die App bietet an, was das ChurchTools-Recht
 * hergibt (der Server schneidet die Liste zu), und entscheidet nichts vor. Genau deshalb führt ein
 * SongSelect-Treffer hierher und nicht direkt in ChurchTools.
 *
 * Was hier **nicht** entschieden wird: das Recht und die doppelte CCLI-Nummer. Das macht der Server
 * (`songVerwaltung.ts`) – eine Prüfung, die nur in der Oberfläche steht, umgeht jeder, der den Endpunkt
 * direkt aufruft. Angezeigt wird seine Meldung.
 *
 * Seit dem 20.09.2026 (#395) **fragt** das Blatt aber vorher: Trägt ein Lied der Bibliothek dieselbe
 * CCLI-Nummer, öffnet `LiedSchonVorhanden` – verwenden, trotzdem anlegen oder abbrechen. Das nimmt dem
 * Server nichts ab, es ersetzt nur seine Fehlermeldung durch eine Entscheidung.
 */
import { useEffect, useState } from 'react';
import type { SongLibraryEntry, SongSelectTreffer } from '@shared/types/index';
import { LIED_GRENZEN } from '@shared/types/index';
import { FensterKnopf } from '../fenster/FensterKnopf';
import { Sheet } from '../fenster/Sheet';
import { FensterEbene } from '../fenster/FensterEbene';
import { LiedSchonVorhanden } from './LiedSchonVorhanden';
import { Icon } from '../icons/icons';
import { CenterMessage } from '../bedienung/CenterMessage';
import { SongFields } from './SongFields';
import { ChordEditor } from './editor/ChordEditor';
// Die Feld-Stile direkt aus dem Modul: Ein Re-Export über die Komponente bricht Fast Refresh.
import feld from './SongFields.module.scss';
import { useSongCategories, useSongLibrary, useSongSelectSong } from './liedDaten';
import { useLiedZugriff } from './liedZugriff';
import { useNeuesLied } from './useNeuesLied';
import { useLiedinfoQuelle } from './useLiedinfoQuelle';
import {
  LEERES_FORMULAR,
  formularAusTreffer,
  formularBereit,
  namensWarnung,
  vorhandenesLied,
  type NeuesLiedFormular,
} from './liedFormular';
import styles from './NewSongSheet.module.scss';

interface NewSongSheetProps {
  /**
   * Ein Treffer aus der Quelle „SongSelect" (#378) – füllt das Formular beim Öffnen.
   *
   * Das Copyright fehlt in der Trefferliste von CCLI und wird nachgeholt (`useSongSelectSong`); der Rest
   * steht sofort da, damit man nicht auf eine Abfrage wartet, die ~800 ms dauert.
   */
  startTreffer?: SongSelectTreffer;
  /**
   * Ein vorbelegter **Titel** – für den Weg „Selbst eintippen" aus der Suche (04.09.2026): Was man ins
   * Suchfeld getippt und nirgends gefunden hat, ist mit hoher Wahrscheinlichkeit der Titel des neuen
   * Liedes. Nochmal tippen wäre eine Zumutung.
   */
  startName?: string;
  /**
   * Öffnet das fertige Lied (Chart-Ansicht) – **optional.**
   *
   * Im Liederheft gibt es diesen Weg; aus dem Ablauf heraus nicht, denn dort wird das Lied mit dem
   * Eintrag verknüpft (`onVerknuepfen`) und ist danach einen Fingertipp entfernt. Ein „Lied öffnen", das aus dem Ablauf
   * ins Liederheft springt, hätte den Nutzer woanders abgesetzt, als er hergekommen ist.
   */
  onOpenSong?: (songId: number, arrangementId: number) => void;
  /**
   * **Verknüpfen statt Eintragen** – der Weg aus „Lied verknüpfen" (#391, 18.09.2026).
   *
   * Dort wird einem **vorhandenen** Ablaufpunkt ein Lied zugeordnet; das neue Lied darf also nicht als
   * eigener Punkt in den Ablauf, sondern geht als Verknüpfung an den Aufrufer zurück – seit 05.10.2026
   * auch beim Anlegen eines neuen Punkts (`PunktFenster modus="neu"` mit `LiedVerknuepfen`).
   * Ist dieser Weg gesetzt, führt aus der Erfolgsansicht **jeder** Ausgang über ihn – der Knopf wie
   * das „Fertig" –, damit ein angelegtes Lied nie unverknüpft liegen bleibt. „Noch ein Lied anlegen"
   * entfällt: Ein Punkt trägt genau ein Lied.
   */
  onVerknuepfen?: (arrangementId: number, name: string) => void;
  /**
   * **Ein vorhandenes Lied nehmen statt ein neues anzulegen** (#395).
   *
   * Trägt ein Lied der Bibliothek schon dieselbe CCLI-Nummer, fragt die App vor dem Anlegen
   * (`LiedSchonVorhanden`). Was „verwenden" dann bedeutet, weiß nur der Aufrufer: in den Ablauf
   * eintragen, mit dem Punkt verknüpfen oder öffnen – dieselbe Handlung wie bei einem Treffer aus der
   * Suche. Fehlt dieser Weg, bleibt die Frage trotzdem stehen, nur ohne den ersten Knopf.
   */
  onVorhandenes?: (song: SongLibraryEntry) => void;
  onClose: () => void;
  /** „‹“ – zurück zur Suche, aus der das Formular aufging (Liederheft › „Neues Lied“, 02.11.2026). */
  zurueck?: () => void;
}

export function NewSongSheet({
  startTreffer,
  startName,
  onOpenSong,
  onVerknuepfen,
  onVorhandenes,
  onClose,
  zurueck,
}: NewSongSheetProps) {
  const canUseCcli = useLiedZugriff().useRechte()?.ccli ?? false;
  const kategorien = useSongCategories(true);
  // Nur für die Warnung bei gleichem Namen. Die Liste ist beim Öffnen längst geladen (Liederheft und
  // Lied-Auswahl nutzen dieselbe Query) – deshalb kein zusätzlicher Abruf gegen ChurchTools.
  const bibliothek = useSongLibrary(true);

  /**
   * Der Treffer, der dieses Formular vorbelegt hat – **als Zustand, nicht direkt das Prop.**
   *
   * „Noch ein Lied anlegen" muss ihn loswerden können: Sonst füllte die nachgeholte Abfrage das gerade
   * geleerte Formular wieder mit dem alten Lied.
   */
  const [vorbelegung, setVorbelegung] = useState<SongSelectTreffer | null>(startTreffer ?? null);
  const details = useSongSelectSong(vorbelegung?.songNumber ?? null);
  /**
   * Der vollständigste bekannte Stand des Treffers – **abgeleitet, kein eigener Zustand.**
   *
   * Er entscheidet mit, ob nach dem Anlegen ein Notenblatt zu holen ist (`notenblattPlan`): Die
   * Einzelabfrage weiß, welche Formate CCLI hergibt, der Listentreffer nur das Nötigste.
   */
  const treffer = details.data ?? vorbelegung;

  const [formular, setFormular] = useState<NeuesLiedFormular>(() =>
    startTreffer
      ? formularAusTreffer(startTreffer)
      : startName
        ? { ...LEERES_FORMULAR, name: startName }
        : LEERES_FORMULAR,
  );

  /**
   * Das nachgeholte Copyright ins Formular spiegeln.
   *
   * Hängt an `details.data` und damit an einem Wert, den die Abfrage stabil hält – ein Effekt an einem
   * Prop-Objekt wäre bei jedem Rendern neu gelaufen. Die bereits eingetippten Felder bleiben stehen
   * (`formularAusTreffer` legt nur die Treffer-Felder darüber).
   */
  useEffect(() => {
    const voll = details.data;
    if (voll) setFormular((f) => formularAusTreffer(voll, f));
  }, [details.data]);

  const neuesLied = useNeuesLied({ canUseCcli });
  const ergebnis = neuesLied.ergebnis;

  /**
   * Das vorhandene Lied mit derselben CCLI-Nummer – gesetzt, solange die Rückfrage offen steht (#395).
   * `null` = keine Frage offen; das Formular ist sichtbar.
   */
  const [doppel, setDoppel] = useState<SongLibraryEntry | null>(null);

  /**
   * Der Editor nach dem Anlegen – **ein Angebot, kein Schritt** (Entscheidung Alwin, 04.09.2026):
   * Er öffnet sich nur auf den Knopf „Notenblatt bearbeiten", für jedes Lied. `text` ist der
   * Startinhalt (das geholte Blatt oder das Gerüst aus dem Formular); `null` = Editor zu.
   */
  const [editor, setEditor] = useState<{ text: string } | null>(null);
  // Liedinfo im Editor (L4): Wer ein Lied anlegt, darf seine Stammdaten ändern.
  const liedinfo = useLiedinfoQuelle(
    editor && neuesLied.ergebnis ? neuesLied.ergebnis.songId : null,
    neuesLied.ergebnis?.arrangementId ?? null,
    true,
  );
  const [editorLaedt, setEditorLaedt] = useState(false);
  const editorOeffnen = async (): Promise<void> => {
    setEditorLaedt(true);
    try {
      setEditor({ text: await neuesLied.notenblattText(formular) });
    } finally {
      setEditorLaedt(false);
    }
  };

  const setzeFeld = (feld: keyof NeuesLiedFormular, wert: string): void =>
    setFormular((f) => ({ ...f, [feld]: wert }));

  const kategorieListe = kategorien.data ?? [];
  /**
   * **Während des Anlegens keine Namenswarnung** (Fehler vom 19.09.2026, gemeldet von Alwin).
   *
   * `useLiedAnlegen` verwirft die Bibliothek, sobald das Lied in ChurchTools steht – danach läuft aber
   * noch der Notenblatt-Download aus SongSelect, und das kann dauern. In dieser Zeit ist das Formular
   * weiterhin zu sehen, die Bibliothek enthält das eben angelegte Lied bereits, und die Warnung meldete
   * **das eigene Werk als fremdes Doppel**: „„Heilig ist der Herr" gibt es schon" – für ein Lied, das es
   * eine Sekunde vorher nicht gab. Wer gerade auf „Lied anlegen" gedrückt hat, kann den Namen ohnehin
   * nicht mehr ändern; die Warnung hat dort nichts zu suchen.
   */
  const warnung = neuesLied.laeuft ? null : namensWarnung(formular.name, bibliothek.data ?? []);
  const bereit = formularBereit(formular) && kategorieListe.length > 0;

  /* ---------------------------------------------------------------- Erfolgsansicht */

  if (ergebnis) {
    const verknuepfen = onVerknuepfen
      ? () => onVerknuepfen(ergebnis.arrangementId, ergebnis.name)
      : undefined;

    /* **Solange der Editor offen ist, tritt das Fenster zurück** (02.12.2026, zweite Stelle zu #1231). Vorher stand der
       Editor in den Kindern dieses Fensters – dessen Escape blieb aktiv, und ein Druck auf die Taste schloss das Fenster
       samt Editor und ungespeichertem Text (aus dem Ablauf: verknüpfte und schloss). Dasselbe Muster wie im
       Stammdaten-Fenster (`EditSongSheet`). `OriginalNotenblatt` passt hier nicht: Gespeichert wird über
       `useNeuesLied`, damit die Erfolgsansicht danach „mit Notenblatt“ weiß, und das Gerüst kommt aus dem Formular.
       **Die Fenster-Ebene braucht der Editor dann selbst** – ohne sie läge er dort, wo der Aufrufer das Blatt zeichnet
       (im Ablauf: in der Seite, unter Vollflächen). Dieselbe Komponente wie im Lied, ohne Versionsname: geschrieben
       wird das ORIGINAL. */
    if (editor) {
      return (
        <FensterEbene>
          <div className={styles.editorEbene}>
            <ChordEditor
              songTitle={ergebnis.name}
              initialText={editor.text}
              initialName=""
              isNew
              mitVersionsname={false}
              liedinfo={liedinfo}
              saving={neuesLied.notenblattLaeuft}
              error={neuesLied.notenblattFehler}
              onSave={(text) => {
                void neuesLied.notenblattSpeichern(text).then((ok) => ok && setEditor(null));
              }}
              onClose={() => setEditor(null)}
            />
          </div>
        </FensterEbene>
      );
    }
    return (
      <Sheet
        title="Lied angelegt"
        onClose={verknuepfen ?? onClose}
        cancelLabel="Fertig"
        knoepfe={
          /* Alle nächsten Schritte unten (Alwin, E6-O F3 #726): der Hauptweg – zurück zum Eintrag oder ins Lied –
             steht rechts, ohne ihn das Notenblatt. Am Handy untereinander, der Hauptweg oben. */
          <>
            {!verknuepfen && (
              <FensterKnopf
                art="hell"
                onClick={() => {
                  neuesLied.zuruecksetzen();
                  setFormular(LEERES_FORMULAR);
                  // Muss mit zurück: Sonst legte die Abfrage zum alten Treffer das leere Formular wieder voll.
                  setVorbelegung(null);
                }}
              >
                Noch ein Lied anlegen
              </FensterKnopf>
            )}
            {/* Für JEDES Lied: ohne Blatt das Gerüst, mit Blatt (aus SongSelect) den Text zum Anpassen. */}
            <FensterKnopf
              art={onOpenSong || verknuepfen ? 'hell' : 'haupt'}
              disabled={editorLaedt}
              onClick={() => void editorOeffnen()}
            >
              {editorLaedt
                ? 'Notenblatt wird geladen …'
                : ergebnis.notenblatt
                  ? 'Notenblatt bearbeiten'
                  : 'Notenblatt schreiben'}
            </FensterKnopf>
            {onOpenSong && (
              <FensterKnopf
                art={verknuepfen ? 'hell' : 'haupt'}
                onClick={() => onOpenSong(ergebnis.songId, ergebnis.arrangementId)}
              >
                Lied öffnen
              </FensterKnopf>
            )}
            {verknuepfen && <FensterKnopf onClick={verknuepfen}>Zurück zum Eintrag</FensterKnopf>}
          </>
        }
      >
        <div className={styles.success}>
          <span className={styles.successIcon}>
            <Icon name="check" size={26} stroke={2.6} />
          </span>
          <div>
            „{ergebnis.name}" ist angelegt
            {ergebnis.notenblattQuelle === 'songselect'
              ? ' – mit Notenblatt aus SongSelect'
              : ergebnis.notenblattQuelle === 'songselect-text'
                ? ' – mit Notenblatt aus dem Liedtext von SongSelect'
                : ergebnis.notenblatt
                  ? ' – mit Notenblatt'
                  : ''}
            {/* Neutral, weil derselbe Weg beim Bearbeiten („Speichern") und beim Anlegen („Hinzufügen")
                endet – 05.10.2026. */}
            {verknuepfen ? ' und wird mit dem Eintrag gespeichert' : ''}.
          </div>
        </div>

        {/* Teilerfolge stehen hier als ganze Sätze: Was fehlt, erfährt man jetzt – nicht erst, wenn
            man es vermisst. */}
        {ergebnis.notenblattQuelle === 'songselect-text' && (
          <div className={styles.hint}>
            Notenblatt mit dem Liedtext aus SongSelect – Akkorde kannst du im Editor ergänzen.
          </div>
        )}
        {ergebnis.hinweise.map((h) => (
          <div key={h} className={styles.hint}>
            {h}
          </div>
        ))}

        {neuesLied.notenblattFehler && (
          <div className={styles.err}>{neuesLied.notenblattFehler}</div>
        )}
      </Sheet>
    );
  }

  /* -------------------------------------------------------------------- Formular */

  return (
    <Sheet
      title="Neues Lied"
      onClose={onClose}
      zurueck={zurueck}
      // Mit Vorgänger (Suche) führt auch „Abbrechen“ dorthin zurück; das X schließt alles (02.11.2026).
      onAbbrechen={zurueck ?? onClose}
      knoepfe={
        // „Lied anlegen“ nur, wo das Formular steht – nicht beim Laden, Fehler oder ohne Kategorie (F3, #726).
        !kategorien.isError && !kategorien.isLoading && kategorieListe.length > 0 ? (
          <FensterKnopf
            disabled={!bereit || neuesLied.laeuft}
            onClick={() => {
              // `formularBereit` stellt sicher, dass eine Kategorie gewählt ist – deshalb hier kein
              // `?? 0`: Das wäre stillschweigend „Aktive Songs" gewesen.
              if (formular.categoryId === null) return;
              // Trägt ein Lied die Nummer schon, wird gefragt statt angelegt (#395). Der Server lehnte
              // sonst mit 409 ab – eine Sackgasse, aus der nur Abbrechen führte.
              const schon = vorhandenesLied(formular.ccli, bibliothek.data ?? []);
              if (schon) {
                setDoppel(schon);
                return;
              }
              void neuesLied.anlegen(formular, formular.categoryId, treffer);
            }}
          >
            {neuesLied.laeuft
              ? 'Wird angelegt …'
              : neuesLied.ungewiss
                ? 'Trotzdem erneut anlegen'
                : 'Lied anlegen'}
          </FensterKnopf>
        ) : null
      }
    >
      {neuesLied.fehler && <div className={styles.err}>{neuesLied.fehler}</div>}

      {kategorien.isError ? (
        <CenterMessage
          icon="warnung"
          text="Die Lied-Kategorien konnten nicht geladen werden."
          onRetry={() => void kategorien.refetch()}
        />
      ) : kategorien.isLoading ? (
        <CenterMessage loading text="Kategorien werden geladen…" />
      ) : kategorieListe.length === 0 ? (
        /* Der Admin-Fall aus `ctSongCategories`: ohne freigegebene Kategorie kann ChurchTools kein
           Lied annehmen. Dann ist ein ehrlicher Satz besser als ein Formular, das am Ende abgelehnt
           wird. */
        <div className={styles.hint}>
          In ChurchTools ist dir keine Lied-Kategorie zum Bearbeiten freigegeben. Ohne sie lässt
          sich kein Lied anlegen – das kann ein Administrator ändern.
        </div>
      ) : (
        <div>
          <SongFields
            formular={formular}
            onFeld={setzeFeld}
            onKategorie={(id) => setFormular((f) => ({ ...f, categoryId: id }))}
            kategorien={kategorieListe}
            warnung={warnung}
            copyrightPlatzhalter={details.isLoading ? 'Wird von SongSelect geholt …' : 'Optional'}
            autoFocus
          >
            {/* Nur beim Anlegen: Beides gehört zum ERSTEN Arrangement, nicht zum Lied. Beim Ändern der
                Stammdaten haben sie deshalb nichts zu suchen. */}
            <div className={feld.field}>
              <span className={feld.label}>Tonart</span>
              <input
                className={feld.input}
                placeholder="z. B. E"
                value={formular.key}
                maxLength={LIED_GRENZEN.key}
                onChange={(e) => setzeFeld('key', e.target.value)}
              />
            </div>

            <div className={feld.field}>
              <span className={feld.label}>Name des Arrangements</span>
              <input
                className={feld.input}
                placeholder="Standard"
                value={formular.arrangementName}
                maxLength={LIED_GRENZEN.arrangementName}
                onChange={(e) => setzeFeld('arrangementName', e.target.value)}
              />
            </div>
          </SongFields>
        </div>
      )}

      {doppel && (
        <LiedSchonVorhanden
          vorhanden={doppel}
          onVerwenden={onVorhandenes && ((song) => onVorhandenes(song))}
          onTrotzdem={() => {
            // Ohne die Nummer des anderen Liedes – ChurchTools vergibt sie nur einmal. Das Notenblatt
            // kommt trotzdem, `notenblattPlan` nimmt dann die Nummer des Treffers.
            const ohneNummer = { ...formular, ccli: '' };
            setFormular(ohneNummer);
            setDoppel(null);
            if (ohneNummer.categoryId !== null) {
              void neuesLied.anlegen(ohneNummer, ohneNummer.categoryId, treffer);
            }
          }}
          onClose={() => setDoppel(null)}
        />
      )}
    </Sheet>
  );
}
