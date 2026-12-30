/**
 * **Die Einteilung speichern** (H4): frisch lesen, meine Änderungen darauflegen, schreiben, nachlesen. Nie blind
 * wiederholen, nie etwas als gespeichert melden, das nicht nachgelesen ist.
 *
 * Reihenfolge: Gruppen → Personen → nachlesen → eigener Wert → gelöschte Gruppen → nachlesen. Am Ende ist der Ausgang
 * nichts als noch einmal `zusammenfuehren` mit dem zuletzt Gelesenen: Was dasteht, ist gespeichert; was noch wie gesehen
 * dasteht, bleibt offen; was anders dasteht, ist ein Stoß.
 */
import { Angehalten, type Lauf } from '../ct/lauf';
import {
  aendern,
  blockVon,
  gleich,
  mitBloecken,
  mitGruppeJe,
  offene,
  ohne,
  zusammenfuehren,
  type Arbeit,
  type BlockStoss,
  type EinteilungsStand,
  type PersonenStoss,
} from './einteilung';
import { standAus, wertAus, type EinteilungWert } from './einteilungAblage';
import type { CtOption } from './felder';

export interface FrischerStand {
  /** Antworten des Felds, in Reihenfolge. */
  optionen: { id: string; name: string }[];
  /** Wer dabei ist (Platz oder Leitung) und in welcher Veranstaltung. */
  personen: { id: number; veranstaltung: number }[];
  /** Person → Antwort-Nummer, nur für `personen`. */
  zu: Record<number, string>;
  /** Antwort-Nummern, die IRGENDEIN Mitglied trägt, auch Wartende – entscheidet, ob eine Gruppe gelöscht werden darf. */
  belegt: string[];
  /** Waren alle beteiligten Veranstaltungen lesbar? Nur dann fallen Nummern Fehlender heraus. */
  vollstaendig: boolean;
  wert: EinteilungWert | null;
  version: number | null;
}
export interface PersonSchritt {
  personId: number;
  veranstaltung: number;
  von: string | null;
  nach: string | null;
}
export interface EinteilungPort {
  lesen(): Promise<FrischerStand>;
  /** Alle Antworten samt Nummer – was fehlt, löscht ChurchTools still samt Zuordnungen. */
  gruppenSchreiben(optionen: CtOption[]): Promise<void>;
  /** Die Antwort-Nummer einer Person jetzt; `undefined` = nicht mehr dabei. */
  personLesen(s: PersonSchritt): Promise<string | null | undefined>;
  personSchreiben(s: PersonSchritt): Promise<void>;
  /** Legt `aendern` auf den frischen Wert und speichert; bei Konflikt einmal wiederholt (Vorbild `aendereGewollt`). */
  wertAendern(aendern: (w: EinteilungWert | null) => EinteilungWert): Promise<void>;
  /** 'weg' = Person nicht mehr dabei (404) · 'einzeln' = nur diese Person scheitert (400/422) · 'abbruch' = alles andere. */
  fehlerArt(e: unknown): 'weg' | 'einzeln' | 'abbruch';
}
export interface SpeicherAusgang {
  /** Neuer Arbeitsstand. Verlauf leer. Offen ist nur noch, was nicht gespeichert wurde. */
  arbeit: Arbeit;
  gespeichert: number;
  personenStoesse: PersonenStoss[];
  blockStoesse: BlockStoss[];
  /** Hatten eine offene Änderung, sind aber nicht mehr dabei. */
  weg: number[];
  /** Namen der Gruppen, die stehen blieben, weil inzwischen jemand darin ist. */
  nichtGeloescht: string[];
  /** Warum es nicht bis zum Ende ging – `Angehalten`, Netz, Recht … null = alles erledigt. */
  fehler: unknown;
}

/** Ein Gruppenname fehlt oder steht doppelt – ChurchTools ließe die zweite Gruppe still fallen. */
export class GruppenName extends Error {
  constructor() {
    super('Jede Gruppe braucht einen eigenen Namen. Bitte leere oder doppelte Namen ändern.');
    this.name = 'GruppenName';
  }
}

/** So viele Personen höchstens schreiben, dann neu lesen – sonst ginge eine fremde Änderung von eben verloren. */
const NEU_LESEN_NACH = 25;

const gleichname = (name: string) => name.trim().toLowerCase();
function namenPruefen(liste: { name: string }[]): void {
  const namen = liste.map((g) => gleichname(g.name));
  if (namen.includes('') || new Set(namen).size !== namen.length) throw new GruppenName();
}

/**
 * Zu löschende Gruppen stehen bis zuletzt in der Liste. Heißt inzwischen eine andere so („Rot“ löschen, „Gelb“ in „Rot“
 * umbenennen), bekommen sie solange einen Zusatz – zwei gleiche Namen ließe ChurchTools nicht stehen.
 */
function mitZusatz(raus: CtOption[], belegt: string[]): CtOption[] {
  const namen = new Set(belegt.map(gleichname));
  return raus.map((o) => {
    let name = o.name;
    for (let i = 1; namen.has(gleichname(name)); i++)
      name = `${o.name} (alt${i > 1 ? ` ${i}` : ''})`;
    namen.add(gleichname(name));
    return { ...o, name };
  });
}

export async function einteilungSpeichern(
  a: Arbeit,
  port: EinteilungPort,
  lauf: Lauf,
): Promise<SpeicherAusgang> {
  /** Meine Änderungen; neue Gruppen bekommen hier ihre Nummer, sobald sie in ChurchTools stehen. */
  let meins = a.jetzt;
  const weg = new Set<number>();
  const nichtGeloescht = new Set<string>();
  let fehler: unknown = null;
  let angehalten = false;
  const unveraendert = (e: unknown): SpeicherAusgang => ({
    arbeit: { basis: a.basis, jetzt: meins, verlauf: [] },
    gespeichert: 0,
    personenStoesse: [],
    blockStoesse: [],
    weg: [...weg],
    nichtGeloescht: [],
    fehler: e,
  });
  const merken = (e: unknown) => {
    fehler ??= e;
    if (e instanceof Angehalten) angehalten = true;
  };
  /** Nach dem Anhalten wirft `lauf.lesen` sofort – nachgelesen wird trotzdem. */
  const lesen = async (): Promise<FrischerStand> => {
    if (!angehalten) {
      try {
        return await lauf.lesen(() => port.lesen());
      } catch (e) {
        if (!(e instanceof Angehalten)) throw e;
        merken(e);
      }
    }
    return port.lesen();
  };

  /** Alles, was sich aus einem gelesenen Stand ergibt. */
  const rechnen = (f: FrischerStand) => {
    // Eine neue Gruppe, deren Name schon da ist, WIRD diese – nur keine, die ich selbst noch führe.
    const schon = new Map(
      f.optionen
        .filter((o) => !meins.gruppen.some((g) => g.key === o.id))
        .map((o) => [gleichname(o.name), o]),
    );
    const nummer = new Map(
      meins.gruppen.flatMap((g) => {
        const o = g.key.startsWith('neu-') ? schon.get(gleichname(g.name)) : undefined;
        return o ? [[g.key, o] as const] : [];
      }),
    );
    meins = {
      ...meins,
      gruppen: meins.gruppen.map((g) => {
        const o = nummer.get(g.key);
        if (!o) return g;
        // Kennt die Ablage die Gruppe schon (jemand anderes war schneller), gelten dessen Farbe und „für wen“.
        const da = f.wert?.gruppen[o.id];
        return {
          key: o.id,
          name: o.name,
          farbe: da?.farbe ?? g.farbe,
          fuer: da?.fuer ?? g.fuer,
        };
      }),
      zu: Object.fromEntries(
        Object.entries(meins.zu).map(([p, key]) => [p, nummer.get(key)?.id ?? key]),
      ),
    };

    const dabei = new Map(f.personen.map((p) => [p.id, p.veranstaltung]));
    const fehlt = (p: number) => weg.has(p) || (f.vollstaendig && !dabei.has(p));
    const leiter = [...a.basis.leiter, ...meins.leiter].filter(
      (p) => a.basis.leiter.includes(p) !== meins.leiter.includes(p),
    );
    const bloecke = [...a.basis.zusammen, ...meins.zusammen]
      .flat()
      .filter((p) => !gleich(blockVon(a.basis, p), blockVon(meins, p)));
    for (const p of [...offene({ ...a, jetzt: meins }).personen, ...leiter, ...bloecke])
      if (fehlt(p)) weg.add(p);

    const basis = ohne(a.basis, fehlt);
    const mein = ohne(meins, fehlt);
    // Auf BEIDEN Seiten heraus: Stünde eine abgemeldete Person nur frisch noch im Block, sähe er fremd geändert aus.
    let frisch = ohne(standAus(f.optionen, f.wert, f.zu), fehlt);
    // Nicht alles lesbar: Fehlen beweist nichts. Wen ich nicht sehe, den lasse ich wie gesehen (und schreibe ihn nicht).
    if (!f.vollstaendig)
      frisch = mitGruppeJe(
        frisch,
        Object.keys({ ...basis.zu, ...mein.zu })
          .map(Number)
          .filter((p) => !dabei.has(p))
          .map((p) => [p, basis.zu[p]]),
      );
    const zusammen = zusammenfuehren(basis, mein, frisch);

    const geloescht = a.basis.gruppen
      .map((g) => g.key)
      .filter((k) => !meins.gruppen.some((g) => g.key === k) && f.optionen.some((o) => o.id === k));
    const behalten = zusammen.stand.gruppen
      .filter((g) => !geloescht.includes(g.key))
      .map(
        (g): CtOption =>
          g.key.startsWith('neu-') ? { name: g.name.trim() } : { id: g.key, name: g.name.trim() },
      );
    const vorhanden = f.optionen
      .filter((o) => !geloescht.includes(o.id))
      .map((o) => ({ id: o.id, name: o.name.trim() }));
    return {
      basis,
      mein,
      frisch,
      zusammen,
      dabei,
      fehlt,
      geloescht,
      /** Zu löschende stehen vorerst hinten. */
      senden: [
        ...behalten,
        ...mitZusatz(
          f.optionen.filter((o) => geloescht.includes(o.id)),
          behalten.map((o) => o.name),
        ),
      ],
      gruppenOffen: !gleich(behalten, vorhanden),
    };
  };

  try {
    namenPruefen(a.jetzt.gruppen);
  } catch (e) {
    return { ...unveraendert(e), arbeit: a };
  }

  let f: FrischerStand;
  let r: ReturnType<typeof rechnen>;
  try {
    f = await lesen();
    r = rechnen(f);
  } catch (e) {
    return unveraendert(e);
  }
  if (angehalten) return unveraendert(fehler);
  let ende = false;

  // 2 Gruppen
  if (r.gruppenOffen) {
    try {
      let gesendet: CtOption[] = [];
      let versucht = false;
      await lauf.schritt(async () => {
        // Vor jedem weiteren Versuch nachlesen, sonst entstünde eine Gruppe doppelt.
        if (versucht) {
          r = rechnen(await port.lesen());
          if (!r.gruppenOffen) return;
        }
        namenPruefen(r.senden);
        versucht = true;
        gesendet = r.senden;
        await port.gruppenSchreiben(r.senden);
      });
      f = await lesen();
      r = rechnen(f);
      const da = (o: CtOption) =>
        f.optionen.some((x) => (o.id ? x.id === o.id : gleichname(x.name) === gleichname(o.name)));
      if (!gesendet.every(da)) throw new Error('ChurchTools hat nicht alle Gruppen übernommen.');
    } catch (e) {
      merken(e);
      ende = true;
    }
  }

  // 3 Personen. In Stücken: Nach einer Wiederholung (Bremse, keine Antwort) oder `NEU_LESEN_NACH` Personen wird alles neu
  // gelesen und gerechnet – was andere inzwischen geändert haben, ist dann ein Stoß.
  const versuchte = new Set<number>();
  const naechste = (): PersonSchritt[] =>
    Object.keys({ ...r.frisch.zu, ...r.zusammen.stand.zu })
      .map(Number)
      .sort((x, y) => x - y)
      .flatMap((personId) => {
        const veranstaltung = r.dabei.get(personId);
        const von = r.frisch.zu[personId] ?? null;
        const nach = r.zusammen.stand.zu[personId] ?? null;
        return veranstaltung === undefined || von === nach || versuchte.has(personId)
          ? []
          : [{ personId, veranstaltung, von, nach }];
      });
  let schritte = naechste();
  while (!ende && schritte.length) {
    let neuLesen = false;
    for (const s of schritte.slice(0, NEU_LESEN_NACH)) {
      let versucht = false;
      versuchte.add(s.personId);
      try {
        await lauf.schritt(async () => {
          if (versucht) {
            neuLesen = true;
            const ist = await port.personLesen(s);
            if (ist === undefined) weg.add(s.personId);
            // Schon angekommen, weg oder von anderen geändert: nicht schreiben, das Nachlesen ordnet es ein.
            if (ist !== s.von) return;
          }
          versucht = true;
          await port.personSchreiben(s);
        });
      } catch (e) {
        const art = e instanceof Angehalten ? 'abbruch' : port.fehlerArt(e);
        if (art === 'weg') weg.add(s.personId);
        else merken(e);
        if (art === 'abbruch') {
          ende = true;
          break;
        }
      }
      schritte = schritte.slice(1);
      lauf.fortschritt(versuchte.size, versuchte.size + schritte.length);
      if (neuLesen) break;
    }
    if (ende || !schritte.length) break;
    try {
      f = await lesen();
      r = rechnen(f);
    } catch (e) {
      merken(e);
      ende = true;
    }
    ende ||= angehalten;
    schritte = naechste();
  }

  // 4 Einmal alles nachlesen
  try {
    f = await lesen();
    r = rechnen(f);
  } catch (e) {
    merken(e);
    return unveraendert(fehler);
  }
  ende ||= angehalten;

  // 5 Eigener Wert
  let geschrieben = false;
  const geloescht = r.geloescht;
  if (!ende) {
    const stand = (w: EinteilungWert | null): EinteilungsStand => {
      const frisch = ohne(standAus(f.optionen, w, f.zu), r.fehlt);
      const s = zusammenfuehren(r.basis, r.mein, frisch).stand;
      // Noch nicht gelöschte Gruppen behalten ihre Farbe – vielleicht bleiben sie.
      const rest = frisch.gruppen.filter(
        (g) => geloescht.includes(g.key) && !s.gruppen.some((x) => x.key === g.key),
      );
      return { ...s, gruppen: [...s.gruppen, ...rest] };
    };
    /** Was davon in den Wert gehört – ohne Namen, Reihenfolge und Zuordnungen. */
    const inhalt = (s: EinteilungsStand) => ({
      ...wertAus(s, null, 0),
      gruppen: Object.fromEntries(s.gruppen.map((g) => [g.key, [g.farbe, g.fuer]])),
    });
    try {
      if (!gleich(inhalt(standAus(f.optionen, f.wert, f.zu)), inhalt(stand(f.wert)))) {
        geschrieben = true;
        const feld = f.wert?.feld;
        await lauf.schritt(() =>
          port.wertAendern((w) => {
            const nummer = w?.feld ?? feld;
            if (nummer === undefined) throw new Error('Die Einteilung ist noch nicht angelegt.');
            return wertAus(stand(w), w, nummer);
          }),
        );
      }
    } catch (e) {
      merken(e);
      ende = true;
    }
  }

  // 6 Zuletzt löschen
  if (!ende && geloescht.length) {
    try {
      await lauf.schritt(async () => {
        const jetzt = await port.lesen();
        const raus = geloescht.filter((k) => !jetzt.belegt.includes(k));
        for (const o of jetzt.optionen)
          if (geloescht.includes(o.id) && jetzt.belegt.includes(o.id)) nichtGeloescht.add(o.name);
        if (!jetzt.optionen.some((o) => raus.includes(o.id))) return;
        geschrieben = true;
        await port.gruppenSchreiben(jetzt.optionen.filter((o) => !raus.includes(o.id)));
      });
    } catch (e) {
      merken(e);
    }
  }

  if (geschrieben) {
    try {
      f = await lesen();
    } catch (e) {
      // Es gilt, was zuletzt gelesen wurde; der Rest bleibt offen.
      merken(e);
    }
  }

  // 7 Ausgang. Belegt gebliebene Gruppen sind nicht mehr „zu löschen“: zurück in meine Liste, wie gesehen.
  for (const g of a.basis.gruppen) {
    const bleibt =
      nichtGeloescht.has(f.optionen.find((o) => o.id === g.key)?.name ?? '') &&
      !meins.gruppen.some((x) => x.key === g.key);
    if (bleibt) meins = { ...meins, gruppen: [...meins.gruppen, g] };
  }
  r = rechnen(f);
  const { stand, personenStoesse, blockStoesse } = r.zusammen;
  for (const g of stand.gruppen) if (r.geloescht.includes(g.key)) nichtGeloescht.add(g.name);
  const arbeit: Arbeit = { basis: r.frisch, jetzt: stand, verlauf: [] };
  if (offene(arbeit).anzahl > 0)
    fehler ??= new Error('Nicht alles wurde gespeichert. Bitte noch einmal „Speichern“.');

  return {
    arbeit,
    gespeichert: bestaetigt(a.basis, meins, r.frisch, weg),
    personenStoesse,
    blockStoesse,
    weg: [...weg].sort((x, y) => x - y),
    nichtGeloescht: [...nichtGeloescht],
    fehler,
  };
}

/** Wie viele meiner Änderungen nachweislich dastehen – im Zweifel zählt eine nicht. */
function bestaetigt(
  basis: EinteilungsStand,
  meins: EinteilungsStand,
  gelesen: EinteilungsStand,
  weg: ReadonlySet<number>,
): number {
  const o = offene({ basis, jetzt: meins, verlauf: [] });
  const rest = offene({ basis: gelesen, jetzt: meins, verlauf: [] });
  const da = (s: EinteilungsStand, key: string) => s.gruppen.find((g) => g.key === key);
  return (
    o.personen.filter((p) => !weg.has(p) && gelesen.zu[p] === meins.zu[p]).length +
    o.gruppen.filter((k) => gleich(da(gelesen, k), da(meins, k))).length +
    o.geloescht.filter((k) => !da(gelesen, k)).length +
    (o.reihenfolge && !rest.reihenfolge ? 1 : 0) +
    Math.max(0, o.bloecke - rest.bloecke) +
    Math.max(0, o.sonst - rest.sonst)
  );
}

/** Die im Fenster mit „Meine“ gewählten Stöße; das nächste Speichern schreibt sie ohne neuen Stoß. */
export function stoesseEntscheiden(
  a: Arbeit,
  personen: PersonenStoss[],
  bloecke: BlockStoss[],
  meine: { personen: ReadonlySet<number>; bloecke: ReadonlySet<number> },
): Arbeit {
  const gibtEs = new Set(a.jetzt.gruppen.map((g) => g.key));
  let stand = mitGruppeJe(
    a.jetzt,
    personen
      .filter((s) => meine.personen.has(s.personId) && (s.meine === null || gibtEs.has(s.meine)))
      .map((s) => [s.personId, s.meine]),
  );
  bloecke.forEach((s, i) => {
    if (meine.bloecke.has(i)) stand = mitBloecken(stand, new Set(s.personen), s.meine);
  });
  return aendern(a, stand);
}
