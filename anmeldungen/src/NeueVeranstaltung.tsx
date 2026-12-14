import { useEffect, useState } from 'react';
import { useLaden } from '@ui/ct/useLaden';
import { Sheet } from '@ui/fenster/Sheet';
import { FensterKnopf } from '@ui/fenster/FensterKnopf';
import { TextKnopf } from '@ui/bedienung/TextKnopf';
import { MehrMenue } from '@ui/bedienung/MehrMenue';
import { HANDY_BREITE, useMedienAbfrage } from '@ui/bedienung/useMedienAbfrage';
import { ConfirmDialog } from '@ui/fenster/ConfirmDialog';
import { Icon } from '@ui/icons/icons';
import type { MeineGruppe } from '@shared/ct/gruppen';
import { LEER, VORLAGEN, type MitgelieferteVorlage } from '@shared/anmeldung/vorlagen';
import { darfVorlageEntfernen, type GespeicherteVorlage } from '@shared/anmeldung/vorlagenAblage';
import {
  kopiereVeranstaltung,
  legeVeranstaltungAn,
  plaetzeUebernehmen,
  veranstaltungenVon,
} from './einrichten';
import { felderAnlegen } from './formularFelder';
import {
  eigeneVorlagen,
  entferneVorlage,
  entfernenRechte,
  vorlagenEinrichtenWennAdmin,
} from './vorlagenAblage';
import { fehlerMeldung } from './zustand';
import f from './Formular.module.scss';

/**
 * Womit begonnen wird – als Schlüssel, damit er sich in einem Zustand halten lässt: `leer`, `vorschlag:<id>`
 * (mitgeliefert), `eigen:<Wert-Nr.>` (eine gespeicherte Vorlage) oder `kopie` (wie eine frühere Veranstaltung).
 */
type Anfang = string;
const vorschlag = (id: MitgelieferteVorlage): Anfang => `vorschlag:${id}`;
const eigen = (v: GespeicherteVorlage): Anfang => `eigen:${v.wertId}`;

/**
 * **„Neue Veranstaltung“** (A3, #486; A5 nach Entwurf v4 ④): Name, zu welchem Team sie gehört, und womit sie beginnt –
 * zuerst „Leer beginnen“ (vorgewählt), dann **eure Vorlagen** (die ihr mit „Als Vorlage speichern“ gespeichert habt)
 * oder, solange es keine gibt, **Vorschläge zum Start**, und zuletzt „Wie eine frühere“. Angelegt wird ein Entwurf;
 * danach öffnet sich die Veranstaltung zum Einrichten.
 *
 * Eure Vorlagen werden beim Öffnen gelesen. Ein **Lesefehler** (Netz, Drosselung, 5xx) ist nicht „keine Vorlagen“:
 * Das Fenster zeigt dann die Vorschläge UND sagt, dass die Vorlagen sich nicht laden ließen („Nochmal“). Wer die
 * Vorlagen nicht sehen darf (oder es noch keine Ablage gibt), hat einfach keine – ohne Meldung.
 */
export function NeueVeranstaltung({
  teams,
  artId,
  onFertig,
  onClose,
}: {
  /** Nur Teams, unter denen die Person anlegen darf. */
  teams: MeineGruppe[];
  artId: number;
  onFertig: (id: number) => void;
  onClose: () => void;
}) {
  const [name, setName] = useState('');
  const [teamId, setTeamId] = useState(teams[0]?.id ?? 0);
  const [start, setStart] = useState<Anfang>('leer');

  // Ein Admin richtet beim Öffnen die Ablage der Vorlagen ein (Kategorie + Rechte) – im Hintergrund, das Fenster
  // funktioniert auch ohne (Fehler stehen nur in der Konsole). Gelesen wird unabhängig davon: Beim allerersten Mal gibt es
  // ohnehin noch keine Vorlage zu sehen.
  useEffect(() => {
    void vorlagenEinrichtenWennAdmin();
  }, []);
  const vorlagenStand = useLaden(() => eigeneVorlagen(), []);
  const eigene = vorlagenStand.stand.art === 'fertig' ? vorlagenStand.stand.daten : [];
  const vorlagenLaedt = vorlagenStand.stand.art === 'laedt';
  const vorlagenFehler = vorlagenStand.stand.art === 'fehler';
  // A5b: Entfernen – wer es darf, entscheidet `darfVorlageEntfernen` (Ersteller oder „Daten löschen“ an der Kategorie).
  const handy = useMedienAbfrage(HANDY_BREITE);
  const rechte = useLaden(() => entfernenRechte(), []).stand;
  const darfEntfernen = (v: GespeicherteVorlage) =>
    rechte.art === 'fertig' && darfVorlageEntfernen(v, rechte.daten.ich, rechte.daten.admin);
  const [entfernen, setEntfernen] = useState<GespeicherteVorlage | null>(null);
  const [entfernenFehler, setEntfernenFehler] = useState<string | null>(null);
  const [entfernenLaeuft, setEntfernenLaeuft] = useState(false);

  async function vorlageEntfernen() {
    if (!entfernen) return;
    setEntfernenLaeuft(true);
    setEntfernenFehler(null);
    try {
      await entferneVorlage(entfernen.wertId);
      // Neu lesen statt nur herausfiltern: Ein Erfolgssignal ist kein Beleg. Ist keine eigene mehr da, stehen wieder die
      // Vorschläge; eine gewählte, die weg ist, fällt von selbst auf „Leer“ (`sichtbar`).
      vorlagenStand.neu();
      setEntfernen(null);
    } catch (e) {
      setEntfernenFehler(fehlerMeldung(e).text);
    }
    setEntfernenLaeuft(false);
  }
  // Gewählt gilt nur, was in der Liste steht – kommen eure Vorlagen später dazu, ersetzen sie die Vorschläge, und eine
  // gewählte Vorlage, die es nicht mehr gibt, fällt auf „Leer“ zurück.
  const sichtbar = new Set<Anfang>([
    'leer',
    'kopie',
    ...(eigene.length > 0 ? eigene.map(eigen) : VORLAGEN.map((v) => vorschlag(v.id))),
  ]);
  const gewaehlt = sichtbar.has(start) ? start : 'leer';
  const eigeneVorlage = eigene.find((v) => eigen(v) === gewaehlt) ?? null;
  const vorschlagId = VORLAGEN.find((v) => vorschlag(v.id) === gewaehlt)?.id ?? null;

  // Frühere Veranstaltungen des Teams erst holen, wenn „wie eine frühere“ gewählt ist.
  const fruehereStand = useLaden(
    () => (gewaehlt === 'kopie' ? veranstaltungenVon(teamId) : null),
    [gewaehlt, teamId],
  ).stand;
  const fruehere = fruehereStand.art === 'fertig' ? fruehereStand.daten : null;
  // Gewählt gilt nur für die Liste, aus der gewählt wurde – ein anderes Team fängt wieder bei seiner ersten an.
  const [wahl, setWahl] = useState<{ fuer: typeof fruehere; id: number } | null>(null);
  const quelleId =
    fruehere === null ? null : wahl?.fuer === fruehere ? wahl.id : (fruehere[0]?.id ?? null);
  const setQuelleId = (id: number) => setWahl({ fuer: fruehere, id });
  const [arbeitet, setArbeitet] = useState(false);
  const [eigenerFehler, setFehler] = useState<string | null>(null);
  const fehler =
    eigenerFehler ?? (fruehereStand.art === 'fehler' ? fruehereStand.fehler.text : null);

  const bereit = name.trim() !== '' && teamId !== 0 && (gewaehlt !== 'kopie' || quelleId !== null);

  async function anlegen() {
    setArbeitet(true);
    setFehler(null);
    try {
      const id =
        gewaehlt === 'kopie'
          ? await kopiereVeranstaltung(quelleId!, name.trim())
          : await legeVeranstaltungAn({
              name: name.trim(),
              teamId,
              artId,
              // Eure Vorlage: ihre Startwerte; sonst eine der mitgelieferten oder „leer“.
              vorlage: eigeneVorlage?.einstellungen ?? vorschlagId ?? 'leer',
            });
      // Die Spalten für Telefon, Bemerkungen, Allergien … (A5). Die Kopie bringt sie schon mit.
      if (gewaehlt !== 'kopie') await felderAnlegen(id);
      // A5c: Plätze und Warteliste der Vorlage – nur aus einer eigenen, und nur, wenn sie etwas angibt. Scheitert es,
      // steht die Veranstaltung schon da (wie bei den Spalten): der Fehler kommt hoch, gelöscht wird nichts.
      if (eigeneVorlage?.plaetze) await plaetzeUebernehmen(id, eigeneVorlage.plaetze);
      onFertig(id);
    } catch (e) {
      setFehler(fehlerMeldung(e).text);
      setArbeitet(false);
    }
  }

  const zeile = (key: Anfang, titel: string, beschreibung: string) => (
    <button
      key={key}
      type="button"
      className={f.option}
      aria-pressed={gewaehlt === key}
      onClick={() => setStart(key)}
    >
      {titel}
      <small>{beschreibung}</small>
    </button>
  );

  return (
    <>
      <Sheet
        title="Neue Veranstaltung"
        onClose={onClose}
        beschaeftigt={arbeitet}
        knoepfe={
          <FensterKnopf disabled={!bereit || arbeitet} onClick={anlegen}>
            {arbeitet ? 'Wird angelegt …' : 'Anlegen'}
          </FensterKnopf>
        }
      >
        <p className={f.hinweis}>
          Sie wird als Entwurf angelegt – Gäste sehen sie erst, wenn sie freigegeben ist.
        </p>
        <label className={f.feld}>
          <span>Name</span>
          <input
            className={f.eingabe}
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="Gemeindeessen im November"
            maxLength={100}
          />
        </label>
        <label className={f.feld}>
          <span>Gehört zur Gruppe</span>
          <select
            className={f.eingabe}
            value={teamId}
            onChange={(e) => setTeamId(Number(e.target.value))}
          >
            {teams.map((t) => (
              <option key={t.id} value={t.id}>
                {t.name}
              </option>
            ))}
          </select>
        </label>
        <div className={f.feld} role="group" aria-label="Womit beginnen?">
          <span>Womit beginnen?</span>
          <div className={f.optionen}>
            {zeile('leer', LEER.name, LEER.beschreibung)}
            {vorlagenLaedt ? (
              <>
                <div className={f.gruppenTitel}>Eure Vorlagen</div>
                <small className={f.gruppenSatz}>Wird geladen …</small>
              </>
            ) : eigene.length > 0 ? (
              <>
                <div className={f.gruppenTitel}>Eure Vorlagen</div>
                {eigene.map((v) =>
                  darfEntfernen(v) ? (
                    <div key={eigen(v)} className={f.optionZeile}>
                      {zeile(eigen(v), v.name, v.beschreibung)}
                      <span className={f.optionMehr}>
                        <MehrMenue
                          handy={handy}
                          titel={`Mehr zur Vorlage „${v.name}“`}
                          optionen={[
                            {
                              label: 'Entfernen',
                              symbol: <Icon name="trash" size={16} />,
                              onClick: () => {
                                setEntfernenFehler(null);
                                setEntfernen(v);
                              },
                            },
                          ]}
                        />
                      </span>
                    </div>
                  ) : (
                    zeile(eigen(v), v.name, v.beschreibung)
                  ),
                )}
              </>
            ) : (
              <>
                <div className={f.gruppenTitel}>Vorschläge zum Start</div>
                {vorlagenFehler && (
                  <p className={f.fehler} role="alert">
                    Eure Vorlagen ließen sich gerade nicht laden.{' '}
                    <TextKnopf onClick={vorlagenStand.neu}>Nochmal</TextKnopf>
                  </p>
                )}
                {VORLAGEN.map((v) => zeile(vorschlag(v.id), v.name, v.beschreibung))}
                {!vorlagenFehler && (
                  <small className={f.gruppenSatz}>
                    Speichere eine Veranstaltung als Vorlage, dann steht sie hier.
                  </small>
                )}
              </>
            )}
            <div className={f.gruppenTitel}>Oder</div>
            {zeile(
              'kopie',
              'Wie eine frühere',
              'Felder, Preise und Gestaltung werden übernommen, Anmeldungen nicht',
            )}
          </div>
        </div>
        {gewaehlt === 'kopie' && (
          <label className={f.feld}>
            <span>Welche?</span>
            {fruehere === null ? (
              <span className={f.hinweis}>Wird geladen …</span>
            ) : fruehere.length === 0 ? (
              <span className={f.hinweis}>Diese Gruppe hat noch keine Veranstaltung.</span>
            ) : (
              <select
                className={f.eingabe}
                value={quelleId ?? ''}
                onChange={(e) => setQuelleId(Number(e.target.value))}
              >
                {fruehere.map((v) => (
                  <option key={v.id} value={v.id}>
                    {v.name}
                  </option>
                ))}
              </select>
            )}
          </label>
        )}
        {fehler && (
          <p className={f.fehler} role="alert">
            {fehler}
          </p>
        )}
      </Sheet>
      {entfernen && (
        <ConfirmDialog
          title="Vorlage entfernen?"
          message={`„${entfernen.name}“ wird für alle Teams entfernt. Veranstaltungen, die schon daraus entstanden sind, bleiben unverändert.`}
          confirmLabel={entfernenLaeuft ? 'Wird entfernt …' : 'Entfernen'}
          beschaeftigt={entfernenLaeuft}
          onConfirm={() => void vorlageEntfernen()}
          onCancel={() => setEntfernen(null)}
        >
          {entfernenFehler && (
            <p className={f.fehler} role="alert">
              {entfernenFehler}
            </p>
          )}
        </ConfirmDialog>
      )}
    </>
  );
}
