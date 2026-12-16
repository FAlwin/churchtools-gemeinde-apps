import { useRef, useState, type ReactNode } from 'react';
import type { ToastAktion } from '@ui/fenster/Toast';
import { TextKnopf } from '@ui/bedienung/TextKnopf';
import {
  gruppenName,
  nimmtEintraegeAn,
  type Plan,
  type PlanGruppe,
  type PlanZeile,
} from '@shared/dienstplan/plan';
import type { PlatzOrt } from '@shared/dienstplan/einteilen';
import {
  istGesperrt,
  platzNr,
  type SperrAenderung,
  type Sperren,
} from '@shared/dienstplan/sperren';
import type { SendeEintrag, SendeErgebnis } from '@shared/dienstplan/senden';
import { sperrenGrundText, type EntwuerfeDaten, type EntwurfAnschluss } from './ladeEntwuerfe';
import {
  darfAendern,
  entwurfAmPlatz,
  gesperrtAm,
  sperrbarePlaetze,
  sperrLage,
} from './planEntwuerfe';
import { darfPlanen, type PlatzSperren, type Sicht, type SperrKnopf } from './planSicht';
import type { FreierPlatz } from './WerKann';
import type { ZielQuelle } from './useZielLage';
import styles from './Planen.module.scss';

/** Das Ergebnis eines Schreibvorgangs: `bewirkt` ohne das Aufräumen; `text` ist fertig für den Planer. */
export type SperrErfolg =
  | { ok: true; bewirkt: { sperren: PlatzOrt[]; oeffnen: PlatzOrt[] } }
  | { ok: false; text: string };

const nr = (o: PlatzOrt) => `${o.eventId}|${o.serviceId}|${platzNr(o.index)}`;

/**
 * „5 Plätze gesperrt“ – und wie viele davon besetzt sind: Dort sieht man im Plan kein Schloss (es gilt erst nach einer
 * Absage), ohne den Zusatz sähe die Meldung nach einem Fehler aus.
 */
function schlossMeldung(n: number, besetzt: number, tat: 'gesperrt' | 'geöffnet'): string {
  if (besetzt === n) return `${n} ${n === 1 ? 'besetzter Platz' : 'besetzte Plätze'} ${tat}`;
  const davon = besetzt > 0 ? `, davon ${besetzt} besetzt` : '';
  return `${n} ${n === 1 ? 'Platz' : 'Plätze'} ${tat}${davon}`;
}

/** Der Zusatz, wenn der Zauberstab für die Gruppe schweigt. */
const SCHWEIGT = 'Der Zauberstab macht deshalb keine Vorschläge.';

/**
 * **Plätze sperren – alle Wege in „Planen“ und der Termin-Ansicht** (Z2, Paket B): das Schloss der Gruppe, der Knopf in „Wer
 * kann?“, die Zeile „Plätze“ in „Personen“ und das Aufräumen nach dem Senden gehen alle durch **`sperrenSchreiben`** – eine
 * Stelle, die den Anschluss ruft (`entwuerfe.sperren`, frisch lesen → ändern → nachlesen im Kern), das bestätigte Ergebnis
 * übernimmt (`setzeSperren`, nie vorab) und je Dienstgruppe nur einen Schreibvorgang zulässt.
 *
 * **Die Sperre „läuft“ in einer Referenz, nicht nur im State:** Ein Doppelklick feuert beide Klicks, bevor React neu gezeichnet
 * hat – nur die Referenz sieht den ersten. Sie wird **vor dem ersten `await`** gesetzt und im `finally` gelöst.
 */
export function useSperren(o: {
  entwuerfe?: EntwurfAnschluss;
  plan: Plan | null;
  daten: EntwuerfeDaten | null;
  heute: string;
  zielQuelle: ZielQuelle;
  setzeSperren: (gruppeId: number, sperren: Sperren | null) => void;
  ewNeu: () => void;
  showToast: (msg: string, aktion?: ToastAktion) => void;
}) {
  const { entwuerfe, plan, daten, heute, zielQuelle, setzeSperren, ewNeu, showToast } = o;
  const [laeuftSet, setLaeuftSet] = useState<ReadonlySet<number>>(new Set());
  const laeuftRef = useRef(new Set<number>());
  // Der neueste Stand, wenn ein Klick nach einem `await` weiterrechnet (die Regeln laden erst).
  const stand = useRef({ plan, daten, heute });
  stand.current = { plan, daten, heute };

  const laeuft = (gruppeId: number) => laeuftSet.has(gruppeId);

  /** Die Termine des Plans (`SperrAenderung.tage`) – der Tag eines Termins, damit aufgeräumt werden kann. */
  const tageDes = (p: Plan): Map<number, string> => new Map(p.spalten.map((s) => [s.id, s.tag]));

  /** Nur ein Schreibvorgang je Dienstgruppe; `null`: es läuft schon einer (kein zweiter Aufruf). */
  async function exklusiv<T>(gruppeId: number, tu: () => Promise<T>): Promise<T | null> {
    if (laeuftRef.current.has(gruppeId)) return null;
    laeuftRef.current.add(gruppeId);
    setLaeuftSet(new Set(laeuftRef.current));
    try {
      return await tu();
    } finally {
      laeuftRef.current.delete(gruppeId);
      setLaeuftSet(new Set(laeuftRef.current));
    }
  }

  /**
   * Das Schreiben selbst (ohne die Sperre gegen Doppelaufrufe). Ist die Sperre „bleibt“ aus, kommen alle Sperren an inzwischen
   * **besetzten** Plätzen der Gruppe im geladenen Plan zum Öffnen dazu (Aufräumen; ein Entwurf allein ist nicht besetzt) – sie
   * zählen aber nicht in `bewirkt`.
   */
  async function schreibenInnen(gruppeId: number, a: SperrAenderung): Promise<SperrErfolg> {
    const { plan: p, daten: d, heute: h } = stand.current;
    if (!entwuerfe || !d || !p)
      return { ok: false, text: 'Hier lassen sich gerade keine Plätze sperren.' };
    try {
      await zielQuelle.regelnBereit([gruppeId]);
      const aufraeumen: PlatzOrt[] = [];
      if (!zielQuelle.sperreBleibt(gruppeId)) {
        const lage = sperrLage(d, gruppeId);
        if (lage && lage !== 'unklar') {
          for (const g of p.gruppen)
            for (const zl of g.zeilen) {
              if (zl.dienst.dienstgruppeId !== gruppeId) continue;
              for (const [i, s] of p.spalten.entries())
                for (const pl of zl.zellen[i] ?? []) {
                  const ort = { eventId: s.id, serviceId: zl.dienst.id, index: pl.index };
                  if (pl.art !== 'frei' && istGesperrt(lage, ort)) aufraeumen.push(ort);
                }
            }
        }
      }
      const gewollt = new Set(a.oeffnen.map(nr));
      // Was ohnehin geöffnet wird, kommt nicht ein zweites Mal dazu.
      const dazu = aufraeumen.filter((x) => !gewollt.has(nr(x)));
      const nurAufraeumen = new Set(dazu.map(nr));
      const r = await entwuerfe.sperren(
        d,
        gruppeId,
        {
          sperren: a.sperren,
          oeffnen: [...a.oeffnen, ...dazu],
          tage: new Map([...tageDes(p), ...a.tage]),
        },
        h,
      );
      if (r.ok) {
        // Erst das bestätigte Ergebnis (nachgelesen) macht das Schloss zu – nie vorab.
        setzeSperren(gruppeId, r.sperren);
        return {
          ok: true,
          bewirkt: {
            sperren: r.bewirkt.sperren,
            oeffnen: r.bewirkt.oeffnen.filter((x) => !nurAufraeumen.has(nr(x))),
          },
        };
      }
      // Ein anderer war schneller: übernehmen, was jetzt dasteht – der Planer sieht den echten Stand.
      if (r.grund === 'konflikt' && r.jetzt !== undefined) setzeSperren(gruppeId, r.jetzt);
      if (r.grund === 'unlesbar') ewNeu();
      return { ok: false, text: sperrenGrundText(r.grund) };
    } catch {
      return {
        ok: false,
        text: 'Das Sperren hat nicht geklappt. Bitte noch einmal versuchen.',
      };
    }
  }

  const BESCHAEFTIGT: SperrErfolg = {
    ok: false,
    text: 'Es läuft gerade schon eine Änderung der Sperren. Bitte kurz warten.',
  };

  /** **Der eine Weg zum Schreiben** – für Schloss, „Wer kann?“ und „Personen“. */
  const sperrenSchreiben = async (gruppeId: number, a: SperrAenderung): Promise<SperrErfolg> =>
    (await exklusiv(gruppeId, () => schreibenInnen(gruppeId, a))) ?? BESCHAEFTIGT;

  /** Die Plätze, die das Schloss der Gruppe für diese Termine betrifft – mit der Sperre „bleibt“ der Gruppe. */
  const betroffene = (idx: number[], g: PlanGruppe) => {
    const { plan: p, daten: d, heute: h } = stand.current;
    return sperrbarePlaetze(p, d, h, idx, g, zielQuelle.sperreBleibt(g.gruppe?.id ?? 0));
  };

  /** Der Toast nach dem Schloss der Gruppe – mit „Rückgängig“, das genau das Bewirkte umkehrt. */
  const meldeSchloss = (
    gruppeId: number,
    name: string,
    r: SperrErfolg,
    tage: Map<number, string>,
    besetzt: ReadonlySet<string>,
  ) => {
    if (!r.ok) {
      showToast(r.text);
      return;
    }
    const { sperren: zu, oeffnen: auf } = r.bewirkt;
    if (zu.length + auf.length === 0) return;
    const orte = zu.length > 0 ? zu : auf;
    const text = schlossMeldung(
      orte.length,
      orte.filter((x) => besetzt.has(nr(x))).length,
      zu.length > 0 ? 'gesperrt' : 'geöffnet',
    );
    showToast(`${name}: ${text}`, {
      label: 'Rückgängig',
      onClick: () => {
        void sperrenSchreiben(gruppeId, { sperren: auf, oeffnen: zu, tage }).then((x) =>
          showToast(x.ok ? 'Rückgängig gemacht.' : x.text),
        );
      },
    });
  };

  /**
   * Klick aufs Schloss der Gruppe: alle betroffenen Plätze öffnen bzw. sperren. **Die Richtung kommt vom Knopf, den man sah**
   * (`oeffnen`) – nicht aus dem Stand nach dem Laden der Regeln: Kommen die erst mit dem Klick, können plötzlich andere Plätze
   * zählen, und der Knopf täte das Gegenteil seiner Beschriftung. Ist dann nichts zu tun, passiert nichts.
   */
  const gruppenSchloss = async (idx: number[], g: PlanGruppe, oeffnen: boolean): Promise<void> => {
    const gid = g.gruppe?.id ?? 0;
    const name = gruppenName(g);
    const fertig = await exklusiv(gid, async () => {
      // Erst die Regeln (die Sperre „bleibt“ bestimmt, welche Plätze das Schloss betrifft).
      await zielQuelle.regelnBereit([gid]);
      const { plan: p, daten: d } = stand.current;
      if (!p || !d) return null;
      const lage = sperrLage(d, gid);
      const pl = betroffene(idx, g);
      if (pl.length === 0 || lage === 'unklar') return null;
      const tage = new Map(pl.map((x) => [x.ort.eventId, x.tag]));
      const orte = pl.map((x) => x.ort);
      const a: SperrAenderung = oeffnen
        ? { sperren: [], oeffnen: orte, tage }
        : { sperren: orte, oeffnen: [], tage };
      return {
        r: await schreibenInnen(gid, a),
        tage: new Map([...tageDes(p), ...tage]),
        besetzt: new Set(pl.filter((x) => x.besetzt).map((x) => nr(x.ort))),
      };
    });
    if (fertig === null) {
      // Entweder lief schon ein Vorgang (stumm: der erste Klick zählt) oder es gab nichts zu tun.
      return;
    }
    meldeSchloss(gid, name, fertig.r, fertig.tage, fertig.besetzt);
  };

  /** Das Schloss einer Gruppe für diese Termine – `undefined`, wo es keinen betroffenen Platz gibt. */
  const onSperren = (idx: number[], g: PlanGruppe): SperrKnopf | undefined => {
    const gid = g.gruppe?.id;
    if (gid === undefined || !entwuerfe || !plan || !daten) return undefined;
    const pl = sperrbarePlaetze(plan, daten, heute, idx, g, zielQuelle.sperreBleibt(gid));
    if (pl.length === 0) return undefined;
    const lage = sperrLage(daten, gid);
    if (lage === 'unklar') return undefined;
    const gesperrt = pl.every((x) => istGesperrt(lage, x.ort));
    return {
      gesperrt,
      laeuft: laeuft(gid),
      onKlick: () => void gruppenSchloss(idx, g, gesperrt),
    };
  };

  /** Für „Wer kann?“ und „Personen“: einen einzelnen Platz sperren oder öffnen – `null` bei Erfolg, sonst der Fehlertext. */
  const platzUmschalten = async (
    gruppeId: number,
    ort: PlatzOrt,
    sperren: boolean,
  ): Promise<string | null> => {
    const p = stand.current.plan;
    if (!p) return 'Hier lassen sich gerade keine Plätze sperren.';
    const tage = tageDes(p);
    const r = await sperrenSchreiben(gruppeId, {
      sperren: sperren ? [ort] : [],
      oeffnen: sperren ? [] : [ort],
      tage,
    });
    return r.ok ? null : r.text;
  };

  /**
   * Die Zeile „Plätze sperren“ in „Wer kann?“ – nur bei einem **freien** Platz (nicht beim Ersetzen). `null`: keine Zeile
   * (vergangener oder abgesagter Termin, Lage unklar, nicht planbar; ohne Recht zum Ändern nur, wenn der Platz gesperrt ist –
   * dann ohne Knopf). Der Zustand kommt aus `daten`, nicht aus dem Platz vom Öffnen.
   */
  const fuerPlatz = (f: FreierPlatz, ersetzt: number | null): WerKannSperre | null => {
    if (!plan || !daten || f.bisher || ersetzt !== null) return null;
    const i = plan.spalten.findIndex((s) => s.id === f.eventId);
    if (i < 0) return null;
    const s = plan.spalten[i];
    const zl = plan.gruppen.flatMap((g) => g.zeilen).find((x) => x.dienst.id === f.serviceId);
    if (!zl || !nimmtEintraegeAn(s) || s.tag < heute) return null;
    const lage = sperrLage(daten, f.gruppeId);
    if (lage === 'unklar') return null;
    const ort = { eventId: f.eventId, serviceId: f.serviceId, index: f.index };
    const gesperrt = istGesperrt(lage, ort);
    const aendern = entwuerfe !== undefined && darfPlanen(zl, s) && darfAendern(daten, zl);
    if (!aendern && !gesperrt) return null;
    return {
      gesperrt,
      aendern,
      laeuft: laeuft(f.gruppeId),
      onKlick: () => platzUmschalten(f.gruppeId, ort, !gesperrt),
    };
  };

  /** „Personen“: die freien Plätze ohne Entwurf eines Dienstes an einem Termin und ihre Sperren – `undefined`, wo es nichts gibt. */
  const platzSperren = (spalte: number, zl: PlanZeile) => {
    if (!plan || !daten || !entwuerfe) return undefined;
    const s = plan.spalten[spalte];
    const zelle = zl.zellen[spalte];
    const gid = zl.dienst.dienstgruppeId ?? 0;
    if (!zelle || !nimmtEintraegeAn(s) || s.tag < heute) return undefined;
    const lage = sperrLage(daten, gid);
    if (lage === 'unklar') return undefined;
    const frei = zelle.flatMap((p, n) =>
      p.art === 'frei' && !entwurfAmPlatz(daten, s, zl, p)
        ? [{ nr: n + 1, ort: { eventId: s.id, serviceId: zl.dienst.id, index: p.index } }]
        : [],
    );
    const plaetze = frei.map((x) => ({ nr: x.nr, gesperrt: istGesperrt(lage, x.ort) }));
    const aendern = darfPlanen(zl, s) && darfAendern(daten, zl);
    const gesperrtZahl = plaetze.filter((x) => x.gesperrt).length;
    if (plaetze.length === 0 || (!aendern && gesperrtZahl === 0)) return undefined;
    const sp: PlatzSperren = {
      gesperrt: gesperrtZahl,
      plaetze,
      aendern,
      laeuft: laeuft(gid),
      umschalten: (platz, sperren) => {
        const x = frei.find((y) => y.nr === platz);
        return x
          ? platzUmschalten(gid, x.ort, sperren)
          : Promise.resolve('Diesen Platz gibt es nicht mehr.');
      },
    };
    return sp;
  };

  /**
   * **Nach dem Senden** (Haken „Sperre bleibt“ aus): Die Sperren der Plätze öffnen, die gerade gesendet wurden (nicht das
   * Zurückziehen). Ein Schreibvorgang je Gruppe, erst nach dem Senden; wirft nie und ändert das Sende-Ergebnis nicht. Scheitert
   * es, bleibt die Sperre (das nächste Sperren räumt auf) – nur ein Hinweis. Sind die Regeln nicht lesbar, gilt „bleibt“.
   */
  const nachSenden = async (
    d: EntwuerfeDaten,
    eintraege: readonly SendeEintrag[],
    ergebnisse: readonly SendeErgebnis[],
  ): Promise<void> => {
    try {
      const je = new Map<number, PlatzOrt[]>();
      for (const [i, e] of eintraege.entries()) {
        const erg = ergebnisse[i];
        if (!erg || erg.art !== 'gesendet' || e.entwurf.ziel.art === 'frei') continue;
        const gid = [...d.schubladen.entries()].find(([, s]) => s.kategorie === e.kategorie)?.[0];
        if (gid === undefined) continue;
        // Nichts gesperrt – nichts zu öffnen, und die Regeln müssen dafür nicht geladen werden.
        const lage = sperrLage(stand.current.daten ?? d, gid);
        if (lage !== 'unklar' && !istGesperrt(lage, e.entwurf.ort)) continue;
        je.set(gid, [...(je.get(gid) ?? []), e.entwurf.ort]);
      }
      // Beim Senden hat die Regeln womöglich noch niemand geladen (Termin-Ansicht) – ohne sie gälte „bleibt“.
      await zielQuelle.regelnBereit([...je.keys()]);
      const p = stand.current.plan;
      const tage = p ? tageDes(p) : new Map<number, string>();
      for (const [gid, orte] of je) {
        if (zielQuelle.sperreBleibt(gid)) continue;
        const r = await sperrenSchreiben(gid, { sperren: [], oeffnen: orte, tage });
        if (!r.ok) showToast(`Gesendet. Die Sperre blieb bestehen: ${r.text}`);
      }
    } catch {
      showToast('Gesendet. Die Sperre blieb bestehen: Das Öffnen hat nicht geklappt.');
    }
  };

  /**
   * Der Hinweis über dem Plan, wenn die Sperren einer Gruppe nicht lesbar sind: der Zauberstab schweigt dort. Nur für
   * gezeigte und planbare Gruppen mit bereiter Schublade; „Erneut versuchen“ lädt die Entwürfe neu.
   */
  const hinweis = (gruppen: readonly PlanGruppe[]): ReactNode => {
    if (!daten || !entwuerfe || !plan) return null;
    const zeilen = gruppen.flatMap((g) => {
      const gid = g.gruppe?.id;
      if (gid === undefined || daten.schubladen.get(gid)?.stand !== 'bereit') return [];
      if (!g.zeilen.some((zl) => plan.spalten.some((s) => darfPlanen(zl, s)))) return [];
      if (sperrLage(daten, gid) !== 'unklar') return [];
      const unlesbar = daten.sperren.get(gid) === 'unlesbar';
      return [
        {
          gid,
          text: unlesbar
            ? `${sperrenGrundText('unlesbar')} ${SCHWEIGT}`
            : `Die Sperren von „${gruppenName(g)}“ sind gerade nicht lesbar. ${SCHWEIGT}`,
        },
      ];
    });
    if (zeilen.length === 0) return null;
    return zeilen.map((z) => (
      <div
        key={z.gid}
        className={styles.alteHinweis}
        role="status"
        aria-label="Sperren nicht lesbar"
      >
        <span>{z.text}</span>
        <TextKnopf onClick={ewNeu}>Erneut versuchen</TextKnopf>
      </div>
    ));
  };

  /** Ist der Platz gesperrt? Für `AmPlatz.gesperrt` – Plätze mit Entwurf zeigt `Plaetze` ohnehin als Entwurf. */
  const gesperrt: NonNullable<Sicht['gesperrt']> = (i, zl, p) =>
    !!plan && !!daten && gesperrtAm(daten, plan.spalten[i], zl, p);

  return { gesperrt, onSperren, fuerPlatz, platzSperren, nachSenden, hinweis, laeuft };
}

/** Was „Wer kann?“ für seine Zeile braucht (`useSperren.fuerPlatz`). */
export interface WerKannSperre {
  gesperrt: boolean;
  /** Darf man sperren/öffnen? Sonst nur Anzeige (nur bei einem gesperrten Platz). */
  aendern: boolean;
  /** Es schreibt gerade etwas für diese Dienstgruppe – der Knopf ist aus. */
  laeuft: boolean;
  /** `null` bei Erfolg, sonst der Fehlertext für die Zeile. */
  onKlick: () => Promise<string | null>;
}
