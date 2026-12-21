/**
 * **Die Quelle der Bühne in der Erweiterung** (A17-4): liest ChurchTools direkt mit der Sitzung der Seite – Termin, Ablauf,
 * Live-Stand, Verlauf, Betriebsart – und liefert die Rohdaten (`BuehnenQuelle`). Gerechnet wird nicht hier, sondern in der Seite
 * (`buehnenStand`). Die Bühne **schreibt nie** (Konto „Bühne“ mit nur Leserechten).
 *
 * Takt: Termine alle 10 Minuten (und sobald der gewählte samt Nachlauf vorbei ist – wie die Brücke), der Ablauf jede Minute, der
 * Live-Stand wie die Live-Ansicht (`useLive`, 2,5 s), der Verlauf wie dort (`useVerlauf`), die Betriebsart alle 30 s.
 *
 * Fehler: **niemand angemeldet** → neu anmelden mit dem Schlüssel (`neuAnmelden`); lehnt ChurchTools ihn ab → „Anmeldung
 * abgelaufen“. **Alles andere** (Netz, 5xx, 429, unklare Antwort) → der letzte Stand bleibt, dazu das rote Schild
 * (vorübergehend ist nicht ungültig).
 */
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { dienstgruppenAus } from '@shared/ct/dienstgruppen';
import { liveListe } from '@shared/ct/liveAgenda';
import type { CtAgenda, CtEvent } from '@shared/ct/typen';
import type { InfoGruppe } from '@shared/types/index';
import { gemeindeZeitzone, heuteImKalender, merkeGemeindeZeitzone } from '@shared/ct/zeit';
import {
  hatAblauf,
  TERMIN_NACHLAUF_MS,
  terminKandidaten,
  terminSuchen,
  terminZeitraum,
} from '@shared/propresenter/termin';
import { ApiError } from '@ui/ct/fehler';
import { angemeldeteId } from '@ui/ct/ich';
import { ctAnfrage, ctDaten } from '@ui/ct/verbindung';
import type { BuehnenQuelle, BuehnenVerbindung } from '@ui/buehne/buehnenStand';
import { neuAnmelden } from './buehnenAnmeldung';
import { ladeAblauf } from './ladeBeiwerk';
import { ladeLive } from './ladeLive';
import { useBetriebsart } from './useBetriebsart';
import { useLive } from './useLive';
import { useVerlauf } from './useVerlauf';

export const TERMINE_MS = 10 * 60_000;
export const ABLAUF_MS = 60_000;
/** Die Dienstgruppen (Namen für die Infos der Fassung „ablauf“) ändern sich selten. */
export const DIENSTGRUPPEN_MS = 10 * 60_000;
/** Nach einer gelungenen Neuanmeldung gleich noch einmal lesen, nicht erst in einer Minute. */
const NACH_ANMELDUNG_MS = 1_000;

const istAbgemeldet = (e: unknown) => e instanceof ApiError && e.status === 401;
/** 403 kommt aus `ctDaten` nur als „ChurchTools verweigert“ (`fehlerAus`). */
const istKeinRecht = (e: unknown) => e instanceof ApiError && e.status === 403;

export interface BuehnenAnmeldung {
  abgelaufen: boolean;
  /** Nach „niemand angemeldet“: neu anmelden. `true` = es hat geklappt (gleich noch einmal lesen). */
  nachAbmeldung: () => Promise<boolean>;
  /** Ein Lesen ist gelungen – die Anmeldung steht. */
  erfolg: () => void;
}

export function useBuehnenAnmeldung(schluessel: string | null): BuehnenAnmeldung {
  const [abgelaufen, setAbgelaufen] = useState(false);
  const nachAbmeldung = useCallback(async () => {
    if (!schluessel) {
      setAbgelaufen(true);
      return false;
    }
    const r = await neuAnmelden(schluessel);
    if (r === 'ok') setAbgelaufen(false);
    if (r === 'abgelehnt') setAbgelaufen(true);
    return r === 'ok';
  }, [schluessel]);
  const erfolg = useCallback(() => setAbgelaufen(false), []);
  return useMemo(
    () => ({ abgelaufen, nachAbmeldung, erfolg }),
    [abgelaufen, nachAbmeldung, erfolg],
  );
}

export interface BuehnenBasis {
  termin: CtEvent;
  ablauf: CtAgenda;
  /** Wann die Termine zuletzt gelesen wurden (Uhr des Geräts). */
  geholt: number;
}

export interface BuehnenBasisZustand {
  basis: BuehnenBasis | null;
  /** Mindestens einmal ganz gelesen (sonst „Wird geladen“). */
  geladen: boolean;
  /** Das letzte Lesen ist gescheitert. */
  weg: boolean;
}

const ablaufFalls = (t: CtEvent) =>
  ladeAblauf(t.id).catch((e: unknown) => {
    // Einen Termin, dessen Ablauf das Konto nicht sehen darf, übergehen – wie die Brücke (2d, 11.12.2026).
    if (istKeinRecht(e)) return null;
    throw e;
  });

const liveStelle = (t: CtEvent, agendaId: number) =>
  ladeLive(t.id, agendaId).then((r) => (r.ok ? r.stand.stelle : null));

/** Termin und Ablauf der Bühne – Termine alle 10 Minuten, der Ablauf jede Minute. */
export function useBuehnenBasis(
  anmeldung: Pick<BuehnenAnmeldung, 'nachAbmeldung' | 'erfolg'>,
): BuehnenBasisZustand {
  const [zustand, setZustand] = useState<BuehnenBasisZustand>({
    basis: null,
    geladen: false,
    weg: false,
  });
  const aktuell = useRef<BuehnenBasis | null>(null);
  const { nachAbmeldung, erfolg } = anmeldung;

  useEffect(() => {
    let aus = false;
    let timer: number | undefined;
    let zoneGeholt = false;

    async function lesen(jetzt: number): Promise<BuehnenBasis | null> {
      if (!zoneGeholt) {
        // Die Zeitzone der Gemeinde (#847) – sonst lädt `ladeIch` sie, das die Bühne nicht braucht. Beiwerk: fehlt sie, die des Geräts.
        await ctAnfrage<unknown>('/config').then(merkeGemeindeZeitzone, () => undefined);
        zoneGeholt = true;
      }
      // Erst: Wer ist angemeldet? Ohne Sitzung antwortet ChurchTools oft nicht mit 401, sondern mit 200 und weniger Daten
      // (#381) – die Bühne zeigte dann „Kein Termin mit Ablauf“, ohne sich je neu anzumelden. `angemeldeteId` wirft 401
      // (niemand) oder 503 (unklar).
      angemeldeteId(await ctDaten<unknown>('/whoami'));
      const b = aktuell.current;
      if (
        b &&
        jetzt - b.geholt < TERMINE_MS &&
        Date.parse(b.termin.endDate) > jetzt - TERMIN_NACHLAUF_MS
      ) {
        const ablauf = await ablaufFalls(b.termin);
        // Ablauf weg oder leer: beim nächsten Mal den Termin neu wählen.
        return ablauf && hatAblauf(ablauf) ? { ...b, ablauf } : null;
      }
      const { von, bis } = terminZeitraum(heuteImKalender(new Date(jetzt), gemeindeZeitzone()));
      const alle = (await ctDaten<CtEvent[] | null>(`/events?from=${von}&to=${bis}`)) ?? [];
      const r = await terminSuchen(terminKandidaten(alle, jetzt), ablaufFalls, liveStelle);
      return r ? { termin: r.termin, ablauf: r.ablauf, geholt: jetzt } : null;
    }

    async function runde(): Promise<void> {
      let warte = ABLAUF_MS;
      try {
        const b = await lesen(Date.now());
        if (aus) return;
        aktuell.current = b;
        setZustand({ basis: b, geladen: true, weg: false });
        erfolg();
      } catch (e) {
        if (aus) return;
        if (istAbgemeldet(e) && (await nachAbmeldung())) warte = NACH_ANMELDUNG_MS;
        if (aus) return;
        setZustand((z) => ({ ...z, weg: true }));
      }
      timer = window.setTimeout(() => void runde(), warte);
    }

    void runde();
    return () => {
      aus = true;
      window.clearTimeout(timer);
    };
  }, [nachAbmeldung, erfolg]);

  return zustand;
}

/**
 * Den Live-Stand lesen wie die Live-Ansicht – aber **nie aufhören** (`useLive` hört nach „abgemeldet“, „kein Recht“ und
 * „unlesbar“ auf): Die Bühne läuft tagelang, die Sitzung nicht. „Abgemeldet“ meldet neu an; jeder Fehler zählt als vorübergehend.
 */
export function useBuehnenLesen(anmeldung: Pick<BuehnenAnmeldung, 'nachAbmeldung' | 'erfolg'>) {
  const { nachAbmeldung, erfolg } = anmeldung;
  return useCallback<typeof ladeLive>(
    async (eventId, agendaId) => {
      const r = await ladeLive(eventId, agendaId);
      if (r.ok) {
        erfolg();
        return r;
      }
      if (r.grund === 'abgemeldet') await nachAbmeldung();
      // Jeder Fehler ist hier vorübergehend – auch „kein Recht“ (wird nachgetragen) und „unlesbar“ (eine tote Sitzung kann die
      // alte Schnittstelle anders antworten lassen): `useLive` gäbe sonst für immer auf, und die Bühne fröre ein.
      return { ok: false, grund: 'voruebergehend' };
    },
    [nachAbmeldung, erfolg],
  );
}

/**
 * **Die Dienstgruppen der Gemeinde** für die Infos der Fassung „ablauf“ (`GET /servicegroups`, Regel `dienstgruppenAus`), alle 10
 * Minuten und nur, wenn `aktiv`. Jeder Fehler – Netz, 5xx, kein Recht (403), unklare Antwort – lässt die bisherige Liste stehen
 * (anfangs leer): Die Bühne läuft dann ohne Infos weiter, statt stehen zu bleiben (vorübergehend ist nicht ungültig). Welche Infos
 * ein Punkt mitbringt, filtert ChurchTools selbst nach dem Recht „Dienstgruppen sehen“ – hier wird nichts zusätzlich gefiltert.
 */
export function useBuehnenDienstgruppen(aktiv: boolean): readonly InfoGruppe[] {
  const [gruppen, setGruppen] = useState<InfoGruppe[]>([]);
  useEffect(() => {
    if (!aktiv) return;
    let aus = false;
    let timer: number | undefined;
    async function runde(): Promise<void> {
      try {
        const roh = await ctDaten<unknown>('/servicegroups');
        if (!aus && Array.isArray(roh))
          setGruppen(dienstgruppenAus(roh).map(({ id, name }) => ({ id, name })));
      } catch {
        // Bisherige Liste bleibt – die Bühne darf daran nicht scheitern.
      }
      if (!aus) timer = window.setTimeout(() => void runde(), DIENSTGRUPPEN_MS);
    }
    void runde();
    return () => {
      aus = true;
      window.clearTimeout(timer);
    };
  }, [aktiv]);
  return gruppen;
}

/** Live-Stand, Verlauf und Betriebsart eines gewählten Termins – zusammen die Rohdaten der Bühne. */
export function useBuehnenLive({
  basis,
  weg,
  anmeldung,
  betriebsart,
  dienstgruppen,
}: {
  basis: BuehnenBasis;
  weg: boolean;
  anmeldung: BuehnenAnmeldung;
  betriebsart: ReturnType<typeof useBetriebsart>;
  /** Für die Infos der Fassung „ablauf“ (`useBuehnenDienstgruppen`). */
  dienstgruppen?: readonly InfoGruppe[];
}): { quelle: BuehnenQuelle; jetzt: number } {
  const { termin, ablauf } = basis;
  const lesen = useBuehnenLesen(anmeldung);
  const live = useLive(termin.id, ablauf.id ?? 0, lesen);
  const liste = useMemo(() => liveListe(ablauf.items, termin.id), [ablauf.items, termin.id]);
  const { verlauf, korrekturen } = useVerlauf({
    terminId: termin.id,
    liste,
    stand: live.stand,
    schreibenErlaubt: false,
  });
  const verbindung: BuehnenVerbindung = anmeldung.abgelaufen
    ? 'abgelaufen'
    : weg || live.fehler !== null
      ? 'weg'
      : 'ok';
  return {
    quelle: {
      roh: {
        termin: { id: termin.id, name: termin.name, startDate: termin.startDate },
        items: ablauf.items,
        stand: live.stand,
        verlauf,
        korrekturen,
        betriebsart,
        versatz: live.versatz,
        zeitzone: gemeindeZeitzone(),
        gelesenUm: live.gelesenUm,
        dienstgruppen,
      },
      verbindung,
    },
    jetzt: live.jetzt,
  };
}
