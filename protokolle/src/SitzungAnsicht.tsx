import { useEffect, useMemo, useState, type ReactNode } from 'react';
import { Icon } from '@ui/icons/icons';
import { KopfKnopf } from '@ui/bedienung/KopfKnopf';
import {
  dokumentDerSitzung,
  type ProtokollKopf,
  type ProtokollTeil,
} from '@shared/protokolle/speicher';
import type { Block } from '@shared/protokolle/dokument';
import type { Sitzung } from '@shared/protokolle/sitzungen';
import type { Aufgabe } from '@shared/protokolle/aufgaben';
import { vertagtePunkte } from '@shared/protokolle/vertagen';
import type { Vorschlag } from '@shared/protokolle/vorschlaege';
import { loeschbar } from '@shared/protokolle/loeschen';
import { wannLang } from './anzeige';
import { Etikett } from '@ui/bedienung/Etikett';
import { FreigabeMarke, ZurueckVermerk } from './FreigabeVermerk';
import { ProtokollAnsicht } from './ProtokollAnsicht';
import { Bereiche } from './Bereiche';
import { FestePunkteRahmen } from './FestePunkteRahmen';
import { ProtokollTeilen, TeilenKnopf, type TeilenRahmen } from './ProtokollTeilen';
import { ReiheAnbieter } from './ReiheAnbieter';
import { protokollLesen } from './schreiben';
import { useMitlesen } from './useMitlesen';
import styles from './SitzungAnsicht.module.scss';

/**
 * **Eine Sitzung ansehen** (Bauplan S3-2, Entwurf 7) – oben Titel und Stand, darunter das Protokoll als Dokument und
 * die Bereiche Beschlüsse · To-Dos · Termine aus derselben Ableitung (Bauplan 3.2). Nur lesen; geschrieben wird im
 * Editor (S4). Ohne Protokoll bietet sie der Leitung „Protokoll beginnen“ an (S5-1), dazu „Bearbeiten“ (K2b) und „Löschen“ (W6). Kommt man aus der Suche (S3-4b),
 * springt die Ansicht zum Tagesordnungspunkt des Treffers und hebt ihn kurz hervor. „Teilen / PDF“ (S6-3b) gibt es für
 * alle, die das Protokoll lesen – im Entwurf mit „ENTWURF“ auf dem PDF.
 *
 * **Mitlesen** (W16): Ein Entwurf liest sich alle `MITLESEN_MS` selbst nach (`useMitlesen`, Pause bei verdecktem Fenster) –
 * wer zusieht, während jemand schreibt, sieht den neuen Text von selbst. Freigegebene Protokolle nicht. Nachgeladen wird
 * nur der Text, nichts baut sich neu auf – die Seite bleibt, wo sie ist. Ist der neue Stand gerade nicht vollständig
 * lesbar (mitten im Speichern) oder scheitert das Lesen, bleibt der bisherige stehen.
 */
export function SitzungAnsicht({
  sitzung,
  gruppe,
  gruppeId,
  protokolle,
  teile,
  aufgaben,
  vorschlaege,
  zeitzone,
  springeZu = null,
  naechste,
  teilen,
  onBeginnen,
  onVorschlagen,
  onBearbeiten,
  onZuruecknehmen,
  onLoeschen,
  onZurueck,
  onZuSitzung,
  mitlesen,
}: {
  sitzung: Sitzung;
  gruppe: string;
  gruppeId: number;
  /** Die freigegebenen Protokolle der Gruppe – für den festen Punkt „Letztes Protokoll“ (S4-3a). */
  protokolle: readonly Sitzung[];
  teile: readonly ProtokollTeil[];
  aufgaben: readonly Aufgabe[];
  /** Die Vorschläge der Gruppe – an ihnen hängt der Vermerk „vertagt“. */
  vorschlaege?: readonly Vorschlag[];
  zeitzone: string;
  /** Block-ID des Tagesordnungspunkts, zu dem gesprungen wird. */
  springeZu?: string | null;
  /** „Nächste Sitzung“ im Bereich Termine (S5-2). */
  naechste?: ReactNode;
  /** „Teilen / PDF“ (S6-3b) – fehlt es, gibt es den Knopf nicht. */
  teilen?: TeilenRahmen;
  /** Wer schreiben darf (S5-1, seit W16 auch „Schreibt mit“): Protokoll zu dieser Sitzung beginnen – fehlt sonst. */
  onBeginnen?: () => void;
  /**
   * W17: „Punkt vorschlagen“ für diese Sitzung – der Aufrufer gibt es nur für kommende Sitzungen ab heute in Gruppen mit
   * „Mitarbeit“ (freigegebene stehen nie unter „Kommend“).
   */
  onVorschlagen?: () => void;
  /** Nur für die Leitung (K2b): Titel, Zeit, Eingeladene ändern oder absagen – fehlt bei freigegebenen Protokollen. */
  onBearbeiten?: () => void;
  /** Nur für die Leitung (S6-1): „Freigabe zurücknehmen“ bei einem freigegebenen Protokoll. */
  onZuruecknehmen?: () => void;
  /** Nur für die Leitung (W6): „Löschen“ bei einem Entwurf oder freigegebenen Protokoll – öffnet die Rückfrage. */
  onLoeschen?: () => void;
  onZurueck: () => void;
  /** „Öffnen“ im Fenster eines früheren Protokolls: zu dieser Sitzung springen (K3b-2). */
  onZuSitzung?: (s: Sitzung) => void;
  /** Mitlesen (W16): wo das Protokoll liegt – fehlt es, wird nichts nachgeladen. */
  mitlesen?: { modul: number; kategorie: number };
}) {
  // Der zuletzt mitgelesene Stand – gilt nur für diese Sitzung und solange die Liste dahinter keinen neueren Kopf bringt.
  const [frisch, setFrisch] = useState<{
    fuer: string;
    basis: string | undefined;
    kopf: ProtokollKopf;
    dokument: Block[];
  } | null>(null);
  const gilt = frisch?.fuer === sitzung.schluessel && frisch.basis === sitzung.kopf?.stand;
  const kopf = gilt ? frisch.kopf : sitzung.kopf;
  const dokument = gilt ? frisch.dokument : dokumentDerSitzung(kopf, teile);
  useMitlesen(!!mitlesen && kopf?.status === 'entwurf', async () => {
    const vorher = sitzung.kopf;
    if (!mitlesen || !vorher) return;
    const r = await protokollLesen({ ...mitlesen, sitzung: vorher.sitzung }).catch(() => null);
    // Weg, gerade nicht vollständig lesbar oder nicht lesbar: Das Bisherige bleibt stehen.
    if (!r?.kopf || !r.dokument) return;
    if (r.kopf.stand === kopf?.stand && r.kopf.status === kopf.status) return;
    setFrisch({
      fuer: sitzung.schluessel,
      basis: vorher.stand,
      kopf: r.kopf,
      dokument: r.dokument,
    });
  });
  const vertagt = useMemo(
    () => new Set(vertagtePunkte(vorschlaege ?? [], sitzung.kopf?.sitzung ?? '').keys()),
    [vorschlaege, sitzung.kopf?.sitzung],
  );
  const [teilenOffen, setTeilenOffen] = useState(false);
  const darfTeilen = !!teilen && !!dokument && kopf?.status !== 'geplant';

  // Zum Punkt springen, sobald er da ist. Effekt-Rumpf mit { } – `scrollIntoView` liefert in neuen Browsern ein
  // Promise, und ein zurückgegebenes Promise hielte React für die Aufräum-Funktion (Chrome 152, weiße Seite).
  useEffect(() => {
    if (!springeZu) return;
    document.getElementById(`punkt-${springeZu}`)?.scrollIntoView?.({ block: 'start' });
  }, [springeZu]);

  return (
    <ReiheAnbieter gruppeId={gruppeId} dokument={dokument ?? []}>
      <div className={styles.seite}>
        <button type="button" className={styles.zurueck} onClick={onZurueck}>
          <Icon name="chev-left" size={18} />
          Sitzungen
        </button>
        <header className={styles.kopf}>
          <h2>
            {sitzung.titel} · {gruppe}
          </h2>
          <p>{wannLang(sitzung.beginn, zeitzone)}</p>
          <div className={styles.marken}>
            {!kopf && <Etikett ton="neutral">noch kein Protokoll</Etikett>}
            {kopf?.status === 'geplant' && <Etikett ton="neutral">geplant</Etikett>}
            {kopf?.status === 'entwurf' && (
              <Etikett ton="neutral">Entwurf – noch nicht freigegeben</Etikett>
            )}
            {kopf?.status === 'frei' && <FreigabeMarke kopf={kopf} zeitzone={zeitzone} />}
          </div>
          {(onVorschlagen || onBearbeiten || onZuruecknehmen || onLoeschen || darfTeilen) && (
            <div className={styles.aktionen}>
              {onVorschlagen && (
                <KopfKnopf
                  label="Punkt vorschlagen"
                  title="Einen Punkt für diese Sitzung vorschlagen"
                  symbol={<Icon name="idee" size={16} />}
                  onClick={onVorschlagen}
                />
              )}
              {onBearbeiten && (
                <KopfKnopf
                  label="Bearbeiten"
                  title="Sitzung bearbeiten (Zeit, Titel, Eingeladene, absagen)"
                  symbol={<Icon name="pencil" size={16} />}
                  onClick={onBearbeiten}
                />
              )}
              {darfTeilen && <TeilenKnopf onClick={() => setTeilenOffen(true)} />}
              {onZuruecknehmen && kopf?.status === 'frei' && (
                <KopfKnopf
                  label="Freigabe zurücknehmen"
                  title="Freigabe zurücknehmen – wieder Entwurf"
                  symbol={<Icon name="undo" size={16} />}
                  onClick={onZuruecknehmen}
                />
              )}
              {onLoeschen && loeschbar(kopf?.status) && (
                <KopfKnopf
                  gefahr
                  label="Löschen"
                  title="Protokoll löschen"
                  symbol={<Icon name="trash" size={16} />}
                  onClick={onLoeschen}
                />
              )}
            </div>
          )}
        </header>
        <ZurueckVermerk kopf={kopf} zeitzone={zeitzone} />

        {!kopf && (
          <p className={styles.hinweis}>
            Für diese Sitzung gibt es noch kein Protokoll.
            {onBeginnen ? '' : ' Die Leitung beginnt es, sobald die Sitzung ansteht.'}
          </p>
        )}
        {kopf?.status === 'geplant' && (
          <p className={styles.hinweis}>Das Protokoll ist geplant, aber noch nicht begonnen.</p>
        )}
        {onBeginnen && (!kopf || kopf.status === 'geplant') && (
          <div>
            <button type="button" className={styles.beginnen} onClick={onBeginnen}>
              <Icon name="pencil" size={18} />
              Protokoll beginnen
            </button>
          </div>
        )}
        {kopf && kopf.status !== 'geplant' && !dokument && (
          <p className={styles.fehler} role="alert">
            Das Protokoll ist gerade nicht vollständig lesbar (es wird vielleicht in diesem Moment
            gespeichert). Bitte gleich noch einmal öffnen.
          </p>
        )}

        {dokument && (
          <FestePunkteRahmen
            sitzung={sitzung}
            gruppe={gruppeId}
            protokolle={protokolle}
            teile={teile}
            aufgaben={aufgaben}
            vorschlaege={vorschlaege}
            zeitzone={zeitzone}
            onZuSitzung={onZuSitzung}
          >
            <section className={styles.karte} aria-label="Protokoll">
              <ProtokollAnsicht
                dokument={dokument}
                aufgaben={aufgaben}
                markiert={springeZu}
                vertagt={vertagt}
              />
            </section>
            <Bereiche dokument={dokument} aufgaben={aufgaben} naechste={naechste} />
          </FestePunkteRahmen>
        )}
        {teilenOffen && teilen && dokument && (
          <ProtokollTeilen
            sitzung={sitzung}
            gruppe={gruppe}
            gruppeId={gruppeId}
            kopf={kopf}
            dokument={dokument}
            aufgaben={aufgaben}
            vertagt={vertagt}
            protokolle={protokolle}
            naechste={teilen.naechste}
            zeitzone={zeitzone}
            gemeinde={teilen.gemeinde}
            ich={teilen.ich}
            onClose={() => setTeilenOffen(false)}
          />
        )}
      </div>
    </ReiheAnbieter>
  );
}
