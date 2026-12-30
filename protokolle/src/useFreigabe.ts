/**
 * **Freigeben eines Protokolls** (S6-1/S6-2) – was das Fenster zeigt und was beim Tipp auf „Freigeben“ geschieht.
 * Herausgelöst aus `ProtokollSchreiben`.
 */
import { useState, type MutableRefObject, type RefObject } from 'react';
import { ApiError } from '@ui/ct/fehler';
import { fehlerMeldung } from '@ui/ct/fehlerMeldung';
import { ctBasis } from '@ui/ct/verbindung';
import { modulPort } from '@ui/ct/modulPort';
import { gemeindeZeitzone, heuteImKalender } from '@shared/ct/zeit';
import type { Block } from '@shared/protokolle/dokument';
import type { ProtokollKopf, Schreiber } from '@shared/protokolle/speicher';
import type { Sitzung } from '@shared/protokolle/sitzungen';
import type { Aufgabe } from '@shared/protokolle/aufgaben';
import type { TreffenStand } from '@shared/protokolle/anwesenheit';
import { festhaltenFuerFreigabe } from '@shared/protokolle/festePunkte';
import { freigabeHinweise, type Hinweis, type Wer } from '@shared/protokolle/freigabe';
import { freigabeBeitrag, type Beitrag } from '@shared/protokolle/beitrag';
import { ausVorlage, kommtJedesMal, type Vorlage } from '@shared/protokolle/vorlagen';
import { malVertagt, ohneNotiz, punktInhalt } from '@shared/protokolle/vertagen';
import { vertagtVon, vorschlagBlockId, type Vorschlag } from '@shared/protokolle/vorschlaege';
import type { MitarbeitOrt } from './aufgabenSchreiben';
import type { VertagErgebnis } from './useProtokollVorschlaege';
import { ladeVorlagen } from './vorlagen';
import type { EditorGriff } from './DokumentEditor';
import type { SchreibSteuerung } from './schreibSteuerung';
import { freigeben, type ProtokollOrt } from './schreiben';
import { anwesenheitLesen, treffenAbschliessen } from './anwesenheitSchreiben';
import { beitragMoeglich, beitragSchritt } from './beitragSchreiben';
import { sitzungsLink } from './reiter';
import type { FreigabeFolge, FreigabeVertagen } from './FreigabeFenster';

export function useFreigabe({
  sitzung,
  gruppeId,
  ort,
  schreiber,
  ichV,
  zeitzone,
  protokolle,
  offeneVorschlaege,
  geladenerKopf,
  dok,
  editor,
  steuerung,
  gespeichert,
  neuesTreffenId,
  todosRef,
  abgleich,
  mOrt,
  vorschlaege,
  vertagt,
  vertage,
}: {
  sitzung: Sitzung;
  gruppeId: number;
  ort: ProtokollOrt;
  schreiber: Schreiber;
  /** Wer schreibt, mit vollem Namen – steht im Verlauf der Freigabe. */
  ichV: Wer;
  zeitzone: string;
  protokolle: readonly Sitzung[];
  offeneVorschlaege: readonly { titel: string }[];
  /** Der Kopf, wie er zum Schreiben geladen wurde. */
  geladenerKopf: ProtokollKopf | null;
  dok: Block[];
  editor: RefObject<EditorGriff | null>;
  steuerung: MutableRefObject<SchreibSteuerung | null>;
  gespeichert: MutableRefObject<boolean>;
  neuesTreffenId: MutableRefObject<number | null>;
  todosRef: MutableRefObject<ReadonlyMap<string, Aufgabe>>;
  abgleich: (d: readonly Block[]) => (() => Promise<void>) | undefined;
  /** „Mitarbeit“ – ohne sie lässt sich nicht vertagen. */
  mOrt: MitarbeitOrt | null;
  vorschlaege: readonly Vorschlag[];
  /** Die vertagten Punkte dieses Protokolls: Block-ID der Überschrift → Vorschlag. */
  vertagt: ReadonlyMap<string, Vorschlag>;
  vertage: (blockIds: readonly string[]) => Promise<VertagErgebnis>;
}) {
  // Freigeben (S6-1): Hinweise im Fenster – die Anwesenheit kommt frisch aus ChurchTools nach. Ob ein Beitrag in der
  // Gruppe geht (S6-2), ebenso; bis beides da ist, wartet „Freigeben“.
  const [freigabe, setFreigabe] = useState<{
    laedtAnwesenheit: boolean;
    laedtBeitrag: boolean;
    hinweise: Hinweis[];
    zusammenfassung: string;
    treffen: number | null;
    beitrag: Beitrag | null;
    /** Die frisch gelesene Anwesenheit – kommt beim Freigeben als Schnappschuss ins Protokoll (W16). */
    anwesenheit: TreffenStand | null;
    /** Das Dokument beim Öffnen – daraus die Punkte ohne Notiz (V2). */
    dokument: Block[];
    /** Alle Vorlagen der Gemeinde; `null`: ließen sich nicht lesen. */
    vorlagen: Vorlage[] | null | 'laedt';
  } | null>(null);
  const freigabeOeffnen = () => {
    const d = editor.current?.dokument() ?? dok;
    const treffen = neuesTreffenId.current ?? geladenerKopf?.treffen ?? sitzung.treffen;
    const mit = (anwesenheit: TreffenStand | null) =>
      freigabeHinweise({
        dokument: d,
        aufgaben: todosRef.current,
        anwesenheit,
        offeneVorschlaege,
      });
    setFreigabe({
      laedtAnwesenheit: treffen !== null,
      laedtBeitrag: true,
      treffen,
      beitrag: null,
      anwesenheit: null,
      dokument: d,
      vorlagen: 'laedt',
      ...mit(null),
    });
    // Erst die Vorlagen sagen, welcher Text nur vorbereitet war. „Freigeben“ wartet darauf nicht.
    if (mOrt)
      ladeVorlagen(ort.modul).then(
        ({ vorlagen }) =>
          setFreigabe((f) => f && { ...f, vorlagen: vorlagen.map((g) => g.vorlage) }),
        () => setFreigabe((f) => f && { ...f, vorlagen: null }),
      );
    if (treffen !== null)
      anwesenheitLesen(gruppeId, treffen).then(
        (a) =>
          setFreigabe((f) => f && { ...f, laedtAnwesenheit: false, anwesenheit: a, ...mit(a) }),
        // Lesen gescheitert: ohne Anwesenheits-Hinweis weiter – Freigeben bleibt möglich.
        () => setFreigabe((f) => f && { ...f, laedtAnwesenheit: false }),
      );
    const beitrag = freigabeBeitrag({
      titel: geladenerKopf?.titel ?? sitzung.titel,
      beginn: sitzung.beginn,
      zeitzone,
      link: sitzungsLink(ctBasis(), modulPort.kuerzel() ?? 'protokolle', gruppeId, ort.sitzung),
    });
    beitragMoeglich(gruppeId).then(
      (ja) => setFreigabe((f) => f && { ...f, laedtBeitrag: false, beitrag: ja ? beitrag : null }),
      // Nicht feststellbar: ohne Häkchen weiter – Freigeben bleibt möglich, der Beitrag ist Beiwerk.
      () => setFreigabe((f) => f && { ...f, laedtBeitrag: false }),
    );
  };
  /**
   * **Die Punkte ohne Notiz** (V2), live aus den Vorschlägen: Was inzwischen vertagt ist, fällt aus dem Angebot. Was laut
   * Vorlage jedes Mal kommt, fehlt; lassen sich die Vorlagen nicht lesen, stehen alle da (angehakt ist ohnehin keiner).
   */
  const vertagenAngebot = (): FreigabeVertagen | null => {
    if (!freigabe || !mOrt) return null;
    const { dokument, vorlagen } = freigabe;
    const bekannt = vorlagen === 'laedt' ? null : vorlagen;
    return {
      laedt: vorlagen === 'laedt',
      punkte:
        vorlagen === 'laedt'
          ? []
          : ohneNotiz(
              dokument,
              vorschlaege,
              ort.sitzung,
              (titel, text) => !!bekannt && ausVorlage(bekannt, titel, text),
            )
              .filter((p) => !bekannt || !kommtJedesMal(bekannt, p.titel))
              .map((p) => {
                const davor = vorschlaege.find(
                  (v) => vorschlagBlockId(v) === p.blockId && vertagtVon(v),
                );
                return { ...p, mal: davor ? malVertagt(davor) : 0 };
              }),
      schon: [...vertagt].filter(([punkt]) => punktInhalt(dokument, punkt)).map(([, v]) => v.titel),
    };
  };
  const freigebenJetzt = async (
    bescheid: boolean,
    vertagen: readonly string[],
  ): Promise<FreigabeFolge> => {
    const st = steuerung.current;
    if (!st || !(await st.jetzt()))
      throw new ApiError(
        409,
        'Die letzten Änderungen sind noch nicht gespeichert – bitte gleich noch einmal versuchen.',
      );
    // Erst vertagen, dann freigeben. „Nichts vertagbar“ (kein Fehler) hält das Freigeben nicht auf.
    let vertagtJetzt = false;
    if (vertagen.length) {
      const v = await vertage(vertagen);
      if (v.fehler)
        throw new ApiError(
          409,
          `Das Vertagen hat nicht geklappt, das Protokoll ist noch offen: ${v.fehler}`,
        );
      vertagtJetzt = v.ok;
    }
    const schreiben = async () => {
      const d = festhaltenFuerFreigabe(editor.current?.dokument() ?? dok, {
        aufgaben: [...todosRef.current.values()],
        gruppe: gruppeId,
        sitzung: { beginn: sitzung.beginn, kopf: { sitzung: ort.sitzung, status: 'entwurf' } },
        protokolle,
        heute: heuteImKalender(new Date(), gemeindeZeitzone()),
        anwesenheit: freigabe?.anwesenheit,
      });
      const r = await freigeben(ort, schreiber, st.basisStand, d, ichV, new Date(), abgleich(d));
      if (r.art !== 'ok')
        throw new ApiError(
          409,
          r.art === 'gesperrt'
            ? `${r.sperre.name} schreibt gerade – freigeben geht erst danach.`
            : r.art === 'veraendert'
              ? 'Inzwischen hat jemand anderes gespeichert – bitte den aktuellen Stand laden.'
              : r.art === 'fest'
                ? 'Das Protokoll ist schon freigegeben.'
                : 'Dieses Protokoll gibt es nicht mehr.',
        );
      return r;
    };
    const r = await schreiben().catch((e: unknown) => {
      if (!vertagtJetzt) throw e;
      throw new ApiError(
        409,
        `${fehlerMeldung(e).text} Die angehakten Punkte sind trotzdem schon vertagt.`,
      );
    });
    // Frei: dieses Fenster schreibt nicht mehr (und gibt beim Schließen keine Sperre frei).
    st.stoppen();
    steuerung.current = null;
    gespeichert.current = true;
    const t = r.kopf.treffen;
    const b = bescheid ? freigabe?.beitrag : null;
    return {
      ...(t !== null ? { treffen: () => treffenAbschliessen(gruppeId, t) } : {}),
      ...(b ? { beitrag: beitragSchritt(gruppeId, b) } : {}),
    };
  };
  return {
    freigabe,
    setFreigabe,
    freigabeOeffnen,
    freigebenJetzt,
    vertagenAngebot: vertagenAngebot(),
  };
}
