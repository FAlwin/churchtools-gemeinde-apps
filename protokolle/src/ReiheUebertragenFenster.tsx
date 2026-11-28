import { useMemo, useState } from 'react';
import { Sheet } from '@ui/fenster/Sheet';
import { FensterKnopf } from '@ui/fenster/FensterKnopf';
import { Etikett, type EtikettTon } from '@ui/bedienung/Etikett';
import { leseEvent, speichereInfos } from '@ui/ct/terminInfosPort';
import { browserSchreiber } from '@ui/ct/schreiber';
import { browserSerieSetzen, browserVorlagen } from '@ui/ablauf/browserAblaufZugriff';
import { useLaden } from '@ui/ct/useLaden';
import { ablaufAnlegen } from '@shared/ct/ablaufAnlegen';
import { startQuelle, vorlagenFuer } from '@shared/ct/ablaufVorschlaege';
import { datumText } from '@shared/ct/datum';
import {
  serieVorschau,
  vorschau,
  type SerieArt,
  type SerieVorschau,
  type Themenreihe,
  type VorschauArt,
} from '@shared/protokolle/themenreihe';
import {
  alleOk as eventAlleOk,
  ladeEventLagen,
  uebertragen,
  zusammenfassung,
  type Auftrag,
  type Ergebnis,
  type EventErgebnis,
  type EventRechte,
  type SerieErgebnis,
  type UebertragenPort,
} from './reiheUebertragen';
import { hervorgehoben } from './reiheHervorheben';
import felder from './Fensterfelder.module.scss';
import styles from './ReiheUebertragenFenster.module.scss';

const BROWSER_PORT: UebertragenPort = {
  event: leseEvent,
  speichern: speichereInfos,
  agenda: (eventId) => browserSchreiber.agenda(eventId),
  // Der gemeinsame Baustein (Musik-App, Dienstplaner): liest vorher und nachher nach, überschreibt nie einen vorhandenen.
  ablaufAnlegen: (eventId, kalenderId, vorlageId) =>
    ablaufAnlegen(browserSchreiber, eventId, kalenderId, { art: 'vorlage', vorlageId }),
  serieSetzen: (eventId, text) => browserSerieSetzen(eventId, text),
  vorlagen: browserVorlagen,
};

/** Das Etikett einer Zeile für ihre Predigtserie und, was daneben steht. */
function serieAnzeige(
  sv: SerieVorschau,
  mitVorlage: boolean,
): { text: string; etikett: { text: string; ton: EtikettTon } | null } {
  const ZEILE: Record<SerieArt, string> = {
    neu: `Predigtserie: „${sv.name}“`,
    ersetzt: `Predigtserie: „${sv.name}“`,
    aktuell: `Predigtserie: „${sv.name}“`,
    ohneAblauf: mitVorlage
      ? 'Kein Ablauf · wird aus der Vorlage angelegt, dann Predigtserie'
      : 'Kein Ablauf · Predigtserie wird nicht gesetzt',
    abgeschlossen: 'Ablauf abgeschlossen · Predigtserie wird nicht gesetzt',
    keinRecht:
      'Für diesen Kalender fehlt dir das Recht, Abläufe zu ändern · Predigtserie wird nicht gesetzt',
    nichtGelesen: 'Der Ablauf ließ sich gerade nicht lesen · Predigtserie wird nicht gesetzt',
    zuLang: 'Der Name ist länger als 100 Zeichen · Predigtserie wird nicht gesetzt',
  };
  const ETIKETT_SERIE: Record<SerieArt, { text: string; ton: EtikettTon } | null> = {
    neu: { text: 'neu', ton: 'blau' },
    ersetzt: { text: `ersetzt „${sv.alt ?? ''}“`, ton: 'blau' },
    aktuell: { text: 'aktuell', ton: 'neutral' },
    ohneAblauf: mitVorlage ? { text: 'neu', ton: 'blau' } : null,
    abgeschlossen: { text: 'abgeschlossen', ton: 'neutral' },
    keinRecht: { text: 'darfst du nicht', ton: 'neutral' },
    nichtGelesen: { text: 'nicht gelesen', ton: 'rot' },
    zuLang: { text: 'zu lang', ton: 'rot' },
  };
  return { text: ZEILE[sv.art], etikett: ETIKETT_SERIE[sv.art] };
}

const SERIE_ERGEBNIS: Record<SerieErgebnis['art'], { text: string; ton: EtikettTon }> = {
  ok: { text: 'gesetzt', ton: 'gruen' },
  abgeschlossen: { text: 'Ablauf abgeschlossen – nichts geändert', ton: 'neutral' },
  verweigert: { text: 'ChurchTools hat es abgelehnt (kein Recht)', ton: 'rot' },
  schonAblauf: {
    text: 'inzwischen gibt es einen Ablauf – nichts angelegt, Fenster neu öffnen',
    ton: 'rot',
  },
  nichtUebernommen: { text: 'ChurchTools hat es nicht übernommen – bitte noch einmal', ton: 'rot' },
  fehler: { text: 'nicht gesetzt, bitte noch einmal', ton: 'rot' },
};

const ETIKETT: Record<VorschauArt, { text: string; ton: EtikettTon }> = {
  neu: { text: 'neu', ton: 'blau' },
  geaendert: { text: 'geändert', ton: 'blau' },
  aktuell: { text: 'Infos aktuell', ton: 'neutral' },
  ohneEvent: { text: 'ohne Event', ton: 'neutral' },
  nichtGelesen: { text: 'nicht gelesen', ton: 'rot' },
  keinRecht: { text: 'darfst du nicht', ton: 'neutral' },
  beschaedigt: { text: 'beschädigt', ton: 'rot' },
  zuLang: { text: 'zu lang', ton: 'rot' },
  doppelt: { text: 'doppelt', ton: 'rot' },
};

const ERKLAERUNG: Partial<Record<VorschauArt, string>> = {
  ohneEvent: 'Erst ein Event wählen. Die anderen werden trotzdem übertragen.',
  nichtGelesen: 'Das Event ließ sich gerade nicht lesen. Bitte das Fenster neu öffnen.',
  keinRecht:
    'Für diesen Kalender fehlt dir das Recht, Events zu ändern. Die anderen werden trotzdem übertragen.',
  beschaedigt: 'Abschnitt beschädigt – bitte in ChurchTools prüfen. Es wird nichts geschrieben.',
  zuLang: 'Mit der Reihe wären die Infos länger als 4000 Zeichen – ChurchTools nähme sie nicht an.',
  doppelt: 'Dieses Event gehört schon zu einem anderen Abend der Reihe.',
};

const ERGEBNIS: Record<Ergebnis['art'], { text: string; ton: EtikettTon }> = {
  ok: { text: 'übertragen', ton: 'gruen' },
  konflikt: { text: 'inzwischen in ChurchTools geändert – Fenster neu öffnen', ton: 'rot' },
  verweigert: { text: 'ChurchTools hat es abgelehnt (kein Recht)', ton: 'rot' },
  nichtUebernommen: { text: 'ChurchTools hat es nicht übernommen – bitte noch einmal', ton: 'rot' },
  fehler: { text: 'nicht übertragen, bitte noch einmal', ton: 'rot' },
};

/**
 * **Fenster „In Events übertragen“** (Entwurf `reihe-events-v1`, mit Predigtserie `reihe-predigtserie-s4-v1`): liest jedes
 * zugeordnete Event **frisch**, zeigt je Event den neuen Text (neue und geänderte Zeilen hervorgehoben), ein Häkchen je Event,
 * ein Etikett (neu · geändert · darfst du nicht · ohne Event · zu lang · beschädigt) und „Unverändert: …“ zusammengefasst.
 *
 * **Ist „Name als Predigtserie setzen“ an**, steht unter jedem Event eine Zeile „Predigtserie“ (neu · aktuell · ersetzt „X“ ·
 * kein Ablauf · abgeschlossen · darfst du nicht …). Gibt es Events ohne Ablauf, fragt oben EIN Kasten, aus welcher Vorlage ihr
 * Ablauf angelegt wird – oder „Keinen Ablauf anlegen“ (dann bleibt die Serie dort ungesetzt, die Infos gehen trotzdem). Ein
 * Event zählt für „N Events übertragen“, wenn Infos ODER Serie etwas zu tun haben; das Häkchen je Event gilt für alles an ihm.
 * **Ist das Häkchen der Reihe aus, wird kein Ablauf gelesen oder angefasst** (auch keine schon gesetzte Serie entfernt).
 * „N Events übertragen“ schreibt **nacheinander** (Infos → Ablauf → Serie je Event, `uebertragen`).
 */
export function ReiheUebertragenFenster({
  reihe,
  rechte,
  onClose,
  port = BROWSER_PORT,
}: {
  reihe: Themenreihe;
  rechte: EventRechte;
  onClose: () => void;
  /** Nur für Tests. */
  port?: UebertragenPort;
}) {
  const { stand, neu: neuLesen } = useLaden(
    () => ladeEventLagen(port, reihe, rechte),
    [reihe, port, rechte],
  );
  const [aus, setAus] = useState<ReadonlySet<number>>(new Set());
  const [laeuft, setLaeuft] = useState(false);
  const [ergebnis, setErgebnis] = useState<ReadonlyMap<number, EventErgebnis>>(new Map());
  // Die Vorlage für Events ohne Ablauf: `null` = noch nicht gewählt (dann gilt der Vorschlag), 'keine' = keinen anlegen.
  const [vorlageWahl, setVorlageWahl] = useState<number | 'keine' | null>(null);

  const karten = useMemo(
    () =>
      stand.art !== 'fertig'
        ? []
        : reihe.zeilen.map((z, i) => {
            const zustand = z.eventId === null ? undefined : stand.daten.get(z.eventId);
            return {
              z,
              v: vorschau(reihe, i, z.eventId === null ? null : (zustand?.lage ?? null)),
              sv: serieVorschau(reihe, i, zustand?.serie ?? null),
              kalenderId: zustand?.serie?.kalenderId ?? null,
            };
          }),
    [stand, reihe],
  );

  // Events ohne Ablauf: erst dann werden die Vorlagen gelesen. Ein Lesefehler ist NICHT „keine Vorlagen“.
  const ohneAblauf = karten.filter((k) => k.sv?.art === 'ohneAblauf');
  const brauchtVorlagen = ohneAblauf.length > 0;
  const vorlagen = useLaden(
    () => (brauchtVorlagen ? port.vorlagen() : null),
    [brauchtVorlagen, port],
  ).stand;
  const kalender = new Set(ohneAblauf.map((k) => k.kalenderId));
  const vorlagenListe =
    vorlagen.art === 'fertig'
      ? vorlagenFuer(vorlagen.daten, kalender.size === 1 ? [...kalender][0] : null)
      : [];
  // Ohne Vorlagen gibt es nur „Keinen Ablauf anlegen“ – `startQuelle` fiele sonst auf einen leeren Ablauf zurück.
  const vorschlag = startQuelle(vorlagenListe, []);
  const vorlage: number | null =
    vorlageWahl === 'keine'
      ? null
      : vorlageWahl !== null
        ? vorlageWahl
        : vorschlag.art === 'vorlage'
          ? vorschlag.vorlageId
          : null;

  // Was an jedem Event zu tun ist – Infos und Serie getrennt, das Häkchen gilt für beides.
  const aktionen = karten.flatMap(({ z, v, sv, kalenderId }) => {
    if (z.eventId === null) return [];
    const infos = v.art === 'neu' || v.art === 'geaendert';
    const serie =
      sv !== null &&
      (sv.art === 'neu' || sv.art === 'ersetzt' || (sv.art === 'ohneAblauf' && vorlage !== null));
    if (!infos && !serie) return [];
    const auftrag: Auftrag = {
      eventId: z.eventId,
      ...(infos
        ? { infos: { neuerText: v.neuerText as string, gesehen: v.alterText as string } }
        : {}),
      ...(serie && sv
        ? {
            serie: {
              name: sv.name,
              kalenderId,
              vorlageId: sv.art === 'ohneAblauf' ? vorlage : null,
            },
          }
        : {}),
    };
    return [auftrag];
  });
  const gewaehlt = aktionen.filter((a) => !aus.has(a.eventId));
  const hatAktion = new Set(aktionen.map((a) => a.eventId));
  const unveraendert = karten.filter(
    (k) => k.v.art === 'aktuell' && (k.sv === null || k.sv.art === 'aktuell'),
  );
  const fertig = ergebnis.size > 0 && !laeuft;
  const alleOk = fertig && [...ergebnis.values()].every(eventAlleOk);

  async function los(): Promise<void> {
    setLaeuft(true);
    setErgebnis(new Map());
    await uebertragen(port, gewaehlt, (id, e) => setErgebnis((alt) => new Map(alt).set(id, e)));
    setLaeuft(false);
  }

  const name = (eventId: number | null, fallback: string) =>
    (eventId !== null && stand.art === 'fertig' ? stand.daten.get(eventId)?.name : '') || fallback;

  return (
    <Sheet
      title="In Events übertragen"
      onClose={onClose}
      breit
      beschaeftigt={laeuft}
      cancelLabel={fertig ? null : 'Abbrechen'}
      knoepfe={
        fertig ? (
          <FensterKnopf
            onClick={() => {
              if (alleOk) onClose();
              else {
                setErgebnis(new Map());
                neuLesen();
              }
            }}
          >
            {alleOk ? 'Fertig' : 'Neu lesen'}
          </FensterKnopf>
        ) : (
          <FensterKnopf
            disabled={laeuft || stand.art !== 'fertig' || gewaehlt.length === 0}
            onClick={() => void los()}
          >
            {laeuft
              ? 'Überträgt …'
              : `${gewaehlt.length} ${gewaehlt.length === 1 ? 'Event' : 'Events'} übertragen`}
          </FensterKnopf>
        )
      }
    >
      {stand.art === 'laedt' && <p className={styles.stand}>Die Events werden gelesen …</p>}
      {stand.art === 'fehler' && (
        <p className={felder.fehler} role="alert">
          {stand.fehler.text}
        </p>
      )}
      {stand.art === 'fertig' && (
        <>
          <p className={styles.stand}>
            Grün hinterlegt ist, was neu oder geändert ist. Was schon in den Infos steht, bleibt
            stehen.
          </p>
          {ohneAblauf.length > 0 && !fertig && (
            <section className={styles.ablaufKasten} aria-label="Events ohne Ablauf">
              <b>
                {new Set(ohneAblauf.map((k) => k.z.eventId)).size === 1
                  ? '1 Event hat noch keinen Ablauf'
                  : `${new Set(ohneAblauf.map((k) => k.z.eventId)).size} Events haben noch keinen Ablauf`}
              </b>
              {vorlagen.art === 'laedt' && (
                <p className={styles.stand}>Die Vorlagen werden gelesen …</p>
              )}
              {vorlagen.art === 'fehler' && (
                <p className={felder.fehler} role="alert">
                  {vorlagen.fehler.text} Es wird kein Ablauf angelegt – bitte das Fenster neu
                  öffnen.
                </p>
              )}
              {vorlagen.art === 'fertig' && (
                <label className={felder.feld}>
                  <span>Ablauf anlegen aus</span>
                  <select
                    className={felder.eingabe}
                    value={vorlage === null ? 'keine' : String(vorlage)}
                    disabled={laeuft}
                    onChange={(e) =>
                      setVorlageWahl(e.target.value === 'keine' ? 'keine' : Number(e.target.value))
                    }
                  >
                    {vorlagenListe.map((v) => (
                      <option key={v.id} value={String(v.id)}>
                        Vorlage „{v.name}“
                      </option>
                    ))}
                    <option value="keine">Keinen Ablauf anlegen</option>
                  </select>
                </label>
              )}
              <p className={styles.stand}>
                {vorlage === null
                  ? 'Die Predigtserie wird dort nicht gesetzt; die Infos werden trotzdem übertragen.'
                  : 'Danach wird dort die Predigtserie gesetzt.'}
              </p>
            </section>
          )}
          {karten
            .filter((k) => !unveraendert.includes(k))
            .map(({ z, v, sv }) => {
              const schreib = z.eventId !== null && hatAktion.has(z.eventId);
              const infosSchreib = v.art === 'neu' || v.art === 'geaendert';
              const res = z.eventId !== null ? ergebnis.get(z.eventId) : undefined;
              const titel = `${z.datum ? datumText(z.datum) : 'ohne Datum'}${
                z.eventId !== null ? ` · ${name(z.eventId, z.eventTitel)}` : ''
              }`;
              const zustand = z.eventId !== null ? stand.daten.get(z.eventId) : undefined;
              const anzeige = sv ? serieAnzeige(sv, vorlage !== null) : null;
              return (
                <section
                  key={z.id}
                  className={schreib ? styles.karte : `${styles.karte} ${styles.aus}`}
                  aria-label={titel}
                >
                  <div className={styles.oben}>
                    <label className={styles.wahl}>
                      <input
                        type="checkbox"
                        className={styles.haken}
                        checked={schreib && z.eventId !== null && !aus.has(z.eventId)}
                        disabled={!schreib || laeuft || fertig}
                        onChange={(e) => {
                          const id = z.eventId as number;
                          setAus((alt) => {
                            const n = new Set(alt);
                            if (e.target.checked) n.delete(id);
                            else n.add(id);
                            return n;
                          });
                        }}
                      />
                      {titel}
                    </label>
                    {res?.infos ? (
                      <Etikett ton={ERGEBNIS[res.infos.art].ton}>
                        {ERGEBNIS[res.infos.art].text}
                      </Etikett>
                    ) : res ? null : (
                      <Etikett ton={ETIKETT[v.art].ton}>{ETIKETT[v.art].text}</Etikett>
                    )}
                  </div>
                  {infosSchreib && v.neuerText !== undefined ? (
                    <pre className={styles.text}>
                      {hervorgehoben(v).map((t, i) =>
                        t.neu ? <mark key={i}>{t.text}</mark> : <span key={i}>{t.text}</span>,
                      )}
                    </pre>
                  ) : (
                    v.art !== 'aktuell' && (
                      <p className={styles.stand}>
                        {zustand?.fehler && v.art === 'nichtGelesen'
                          ? zustand.fehler
                          : (ERKLAERUNG[v.art] ?? '')}
                      </p>
                    )
                  )}
                  {anzeige && (
                    <div className={styles.serie}>
                      <span>{anzeige.text}</span>
                      {res?.serie ? (
                        <Etikett ton={SERIE_ERGEBNIS[res.serie.art].ton}>
                          {SERIE_ERGEBNIS[res.serie.art].text}
                        </Etikett>
                      ) : (
                        anzeige.etikett && (
                          <Etikett ton={anzeige.etikett.ton}>{anzeige.etikett.text}</Etikett>
                        )
                      )}
                      {res?.ablaufAngelegt && <Etikett ton="gruen">Ablauf angelegt</Etikett>}
                    </div>
                  )}
                  {res?.serie && 'meldung' in res.serie && (
                    <p className={styles.stand}>{res.serie.meldung}</p>
                  )}
                </section>
              );
            })}
          {unveraendert.length > 0 && (
            <p className={styles.stand}>
              Unverändert: {unveraendert.map((k) => datumText(k.z.datum)).join(', ')}
            </p>
          )}
          {fertig && (
            <p className={styles.stand} role="status">
              {zusammenfassung(ergebnis.values())}
              {alleOk
                ? '.'
                : ' – bei den roten Zeilen bitte „Neu lesen“ und noch einmal versuchen.'}
            </p>
          )}
        </>
      )}
    </Sheet>
  );
}
