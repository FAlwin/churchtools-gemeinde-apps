/**
 * **Freigeben eines Protokolls** (S6-1/S6-2) – was das Fenster zeigt und was beim Tipp auf „Freigeben“ geschieht.
 * Herausgelöst aus `ProtokollSchreiben`.
 */
import { useState, type RefObject } from 'react';
import { ApiError } from '@ui/ct/fehler';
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
import type { EditorGriff } from './DokumentEditor';
import type { SchreibSteuerung } from './schreibSteuerung';
import { freigeben, type ProtokollOrt } from './schreiben';
import { anwesenheitLesen, treffenAbschliessen } from './anwesenheitSchreiben';
import { beitragMoeglich, beitragSchritt } from './beitragSchreiben';
import { sitzungsLink } from './reiter';
import type { FreigabeFolge } from './FreigabeFenster';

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
  steuerung: RefObject<SchreibSteuerung | null>;
  gespeichert: RefObject<boolean>;
  neuesTreffenId: RefObject<number | null>;
  todosRef: RefObject<ReadonlyMap<string, Aufgabe>>;
  abgleich: (d: readonly Block[]) => (() => Promise<void>) | undefined;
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
      ...mit(null),
    });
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
  const freigebenJetzt = async (bescheid: boolean): Promise<FreigabeFolge> => {
    const st = steuerung.current;
    if (!st || !(await st.jetzt()))
      throw new ApiError(
        409,
        'Die letzten Änderungen sind noch nicht gespeichert – bitte gleich noch einmal versuchen.',
      );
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
  return { freigabe, setFreigabe, freigabeOeffnen, freigebenJetzt };
}
