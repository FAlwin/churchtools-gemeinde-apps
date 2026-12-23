import type { AnnotationText, TeilAnker } from '@shared/types/index';
import { ankerZuText, textZuAnker, type Satzplan } from '@ui/lied/rollenAbbildung';

/**
 * **Notizen am Teil beim Blättern** (OSN N3, Vorschlag `musik-planung/docs/vorschlag-notizen-am-teil.md`).
 *
 * Eine Text-Notiz bleibt unter dem Schlüssel der Seite gespeichert, auf der sie entstand (**Herkunftsseite**). Trägt
 * sie einen Teil-Anker, steht sie dort, wo ihr Teil JETZT steht – vielleicht auf einer anderen Seite oder in der
 * anderen Darstellung („Nur Text“ ↔ „Akkorde & Text“, Entscheidung 3). Diese Datei ist die EINE Stelle für beide
 * Richtungen: `verteilen` (was steht auf dieser Seite, und wo?) und `aenderungen` (eine Änderung auf der Seite →
 * was ändert sich an welchem gespeicherten Text?). Anker rechnen nur `textZuAnker`/`ankerZuText`.
 *
 * Regeln (Vorschlag Abschnitt 3):
 * - Ohne Anker: nur auf der eigenen Seite der eigenen Ebene, an `fx`/`fy` – wie bisher.
 * - Stempel gleich der jetzigen Lage: `fx`/`fy` unverändert (bitgleich zu vorher).
 * - Stempel anders: über den Anker aufgelöst; „bei jeder Wiederholung“ an jedem Vorkommen.
 * - Teil gibt es nicht mehr: auf der Herkunftsseite an `fx`/`fy` (nur in der eigenen Ebene) – nichts geht verloren.
 * - Geändert wird immer der gespeicherte Text unter seiner Herkunftsseite. Steht er gerade woanders, bekommt er einen
 *   neuen Anker mit LEEREM Stempel und behält `fx`/`fy` (Regel 5) – sonst spränge er bei passendem Stempel zurück.
 */

/** Die jetzige Lage einer Seite: Satzplan und Stempel ihres Lieds, die Seite darin. */
export interface Seitenlage {
  satz: Satzplan;
  lage: string;
  seite: number;
}

/** Ein Speicherort von Texten desselben Lieds: Seitenschlüssel, seine Seite, eigene oder die andere Darstellung. */
export interface TextQuelle {
  key: string;
  seite: number;
  /** Gehört der Schlüssel zur gerade gezeigten Darstellung? Nur dort gelten Texte ohne Anker. */
  eigeneEbene: boolean;
  texte: AnnotationText[];
}

/** Ein Text, wie er auf DIESER Seite steht – mit seiner Herkunft. `id` ist auf der Seite eindeutig. */
export interface AngezeigterText extends AnnotationText {
  /** Schlüssel der Herkunftsseite. */
  herkunft: string;
  herkunftSeite: number;
  eigeneEbene: boolean;
  /** Der gespeicherte Text, so wie er unter `herkunft` liegt. */
  quelle: AnnotationText;
  /** Eine Wiederholung („bei jeder Wiederholung“), nicht das gespeicherte Vorkommen selbst. */
  kopie: boolean;
}

const NAH = 1e-6;
const gleicheStelle = (a: { seite: number; fx: number; fy: number }, b: typeof a) =>
  a.seite === b.seite && Math.abs(a.fx - b.fx) < NAH && Math.abs(a.fy - b.fy) < NAH;

function angezeigt(
  q: TextQuelle,
  t: AnnotationText,
  fx: number,
  fy: number,
  kopie: number,
): AngezeigterText {
  return {
    ...t,
    // Wiederholungen derselben Notiz brauchen eine eigene `id` (React-Schlüssel, Auswahl). Zurück findet man über
    // `quelle`, nie über diese Zahl.
    id: kopie ? t.id + kopie / 1000 : t.id,
    fx,
    fy,
    herkunft: q.key,
    herkunftSeite: q.seite,
    eigeneEbene: q.eigeneEbene,
    quelle: t,
    kopie: kopie > 0,
  };
}

/** Wo das gespeicherte Vorkommen einer verankerten Notiz jetzt steht – `null`, wenn sie hier nicht zu sehen ist. */
function hauptstelle(q: TextQuelle, t: AnnotationText & { anker: TeilAnker }, ziel: Seitenlage) {
  if (q.eigeneEbene && t.anker.lage !== '' && t.anker.lage === ziel.lage)
    return { seite: q.seite, fx: t.fx, fy: t.fy };
  const [s] = ankerZuText(ziel.satz, { ...t.anker, jedeWiederholung: false });
  if (s) return s;
  return q.eigeneEbene ? { seite: q.seite, fx: t.fx, fy: t.fy } : null;
}

/**
 * **Was steht auf der Seite `ziel.seite`?** Ohne Lage (Dokument, kein Satzplan) genau die Texte des eigenen
 * Schlüssels, wie bisher. Liest nur – schreibt nie etwas zurück.
 */
export function verteilen(
  quellen: readonly TextQuelle[],
  ziel: Seitenlage | null,
  eigenerKey: string | null,
): AngezeigterText[] {
  const out: AngezeigterText[] = [];
  for (const q of quellen) {
    for (const t of q.texte) {
      if (!ziel || !t.anker) {
        if (ziel ? q.eigeneEbene && q.seite === ziel.seite : q.key === eigenerKey)
          out.push(angezeigt(q, t, t.fx, t.fy, 0));
        continue;
      }
      const mitAnker = t as AnnotationText & { anker: TeilAnker };
      const haupt = hauptstelle(q, mitAnker, ziel);
      if (haupt?.seite === ziel.seite) out.push(angezeigt(q, t, haupt.fx, haupt.fy, 0));
      if (!t.anker.jedeWiederholung) continue;
      const [vorne] = ankerZuText(ziel.satz, { ...t.anker, jedeWiederholung: false });
      let k = 0;
      for (const s of ankerZuText(ziel.satz, t.anker)) {
        if (vorne && gleicheStelle(s, vorne)) continue;
        k++;
        if (s.seite === ziel.seite) out.push(angezeigt(q, t, s.fx, s.fy, k));
      }
    }
  }
  return out;
}

/**
 * **Die Rolle** (OSN N4): Die Rolle zeigt die Notizen ALLER A4-Seiten ihres Lieds. Sie rechnet nichts Eigenes: je A4-Seite
 * dasselbe `verteilen` wie beim Blättern (derselbe A4-Satz, derselbe Stempel), der Aufrufer rechnet das Ergebnis dann
 * mit `textAufRolle` auf die Rolle um. `eigenerKey(i)` = Schlüssel der eigenen Ebene von Seite `i`; `null` heißt: die
 * eigene Ebene ist gerade ausgeblendet („Notizen von …“) – dann zeigt die Rolle keine eigenen Notizen, auch keine
 * verankerten aus der anderen Darstellung.
 */
export function verteilenAufRolle(
  quellen: readonly TextQuelle[],
  ziel: Seitenlage,
  eigenerKey: (seite: number) => string | null,
): AngezeigterText[][] {
  return Array.from({ length: ziel.satz.seiten }, (_, seite) => {
    const key = eigenerKey(seite);
    return key === null ? [] : verteilen(quellen, { ...ziel, seite }, key);
  });
}

/** Eine Änderung an der Liste unter einem Schlüssel (gespeicherte Texte, nicht die angezeigten). */
export type ListenAenderung = (liste: AnnotationText[]) => AnnotationText[];

/** Der gespeicherte Text ohne die Interna der Anzeige. */
export function ohneInterna(t: AnnotationText | AngezeigterText): AnnotationText {
  const {
    herkunft: _h,
    herkunftSeite: _s,
    eigeneEbene: _e,
    quelle: _q,
    kopie: _k,
    ...rest
  } = t as AngezeigterText;
  return rest;
}

/**
 * **Eine Text-Notiz als eigenständige Kopie** (Lasso „Duplizieren“, LM1): Text und Format, sonst nichts. Ohne die
 * Interna der Anzeige – mit `quelle` hielte `aenderungen` sie für eine Notiz aus dem Verlauf und schriebe das Original
 * noch einmal, statt eine neue anzulegen. Ohne Anker – den bekommt sie von `aenderungen` für ihre eigene Stelle, wie
 * jede neue Notiz („bei jedem Chorus“ gehört zum Original).
 */
export function kopieVon(
  t: AnnotationText,
  id: number,
  stelle: { fx: number; fy: number },
): AnnotationText {
  // `a4` tragen nur die Texte der Rolle (`RollenText`).
  const { anker: _a, a4: _a4, ...rest } = ohneInterna(t) as AnnotationText & { a4?: unknown };
  return { ...rest, ...stelle, id };
}

const istAngezeigt = (t: AnnotationText): t is AngezeigterText =>
  (t as Partial<AngezeigterText>).quelle !== undefined;

/** Der neue gespeicherte Stand eines angezeigten Textes, den der Nutzer geändert hat (`n` = neue Anzeige). */
function nachAenderung(a: AngezeigterText, n: AnnotationText, ziel: Seitenlage): AnnotationText {
  // Format und Inhalt aus der Anzeige; Stelle und Anker regelt diese Funktion.
  const { id: _id, fx: _fx, fy: _fy, anker: _a, ...format } = ohneInterna(n);
  const basis: AnnotationText = { ...a.quelle, ...format };
  const bewegt = n.fx !== a.fx || n.fy !== a.fy;
  // „Bei jeder Wiederholung“ (N3b) kommt als Schalter am angezeigten Anker; alles andere am Anker rechnet diese
  // Funktion selbst.
  const war = !!a.quelle.anker?.jedeWiederholung;
  const will = n.anker ? !!n.anker.jedeWiederholung : war;
  // Nur Format, Text oder der Schalter geändert, Anker schon da: Stelle und übriger Anker bleiben.
  if (!bewegt && a.quelle.anker)
    return will === war ? basis : { ...basis, anker: mitWiederholung(a.quelle.anker, will) };
  const anker = textZuAnker(ziel.satz, ziel.seite, n.fx, n.fy, ziel.lage);
  if (!anker)
    return a.eigeneEbene && a.herkunftSeite === ziel.seite
      ? { ...basis, fx: n.fx, fy: n.fy }
      : basis;
  const alt = a.quelle.anker;
  if (will) {
    anker.jedeWiederholung = true;
    // Eine Wiederholung verschoben: Das gespeicherte Vorkommen bleibt, nur die Stelle im Teil ändert sich.
    if (a.kopie && alt && anker.teil === alt.teil) anker.vorkommen = alt.vorkommen;
  }
  if (a.eigeneEbene && !a.kopie && ziel.seite === a.herkunftSeite)
    return { ...basis, fx: n.fx, fy: n.fy, anker };
  if (a.eigeneEbene) {
    const [s] = ankerZuText(ziel.satz, { ...anker, jedeWiederholung: false });
    if (s && s.seite === a.herkunftSeite) return { ...basis, fx: s.fx, fy: s.fy, anker };
  }
  // Steht woanders als auf der Herkunftsseite (Regel 5): neuer Anker, leerer Stempel, `fx`/`fy` bleiben.
  return { ...basis, anker: { ...anker, lage: '' } };
}

/** Der Anker mit oder ohne „bei jeder Wiederholung“ – ausgeschaltet fehlt das Feld (wie bei alten Notizen). */
function mitWiederholung(anker: TeilAnker, an: boolean): TeilAnker {
  const { jedeWiederholung: _j, ...rest } = anker;
  return an ? { ...rest, jedeWiederholung: true } : rest;
}

/**
 * **Kommt der Teil dieser Notiz mehrmals vor?** (N3b) Gezählt werden verschiedene Vorkommen im Satz, nicht Stücke –
 * ein Teil über zwei Spalten ist EIN Vorkommen. Ohne Anker zählt der Teil an der angezeigten Stelle. `null`: kein
 * Teil oder nur einmal da – dann gibt es den Knopf nicht.
 */
export function wiederholungFuer(
  t: AnnotationText,
  ziel: Seitenlage,
): { teil: number; an: boolean } | null {
  const teil = t.anker?.teil ?? textZuAnker(ziel.satz, ziel.seite, t.fx, t.fy, ziel.lage)?.teil;
  if (teil === undefined || teil < 0) return null;
  const vorkommen = new Set(
    ziel.satz.stuecke.filter((s) => s.original === teil).map((s) => s.vorkommen),
  );
  return vorkommen.size > 1 ? { teil, an: !!t.anker?.jedeWiederholung } : null;
}

/** Weibliche Teilnamen („die Bridge“) – sonst „jedem“ (der Chorus, der Vers, das Intro). */
const WEIBLICH = new Set(['bridge', 'strophe', 'coda', 'wiederholung', 'überleitung']);

/**
 * „bei jedem Chorus“ / „bei jeder Bridge“ (N3b) – aus der Überschrift des Teils ohne Nummer („Chorus 2“ → „Chorus“).
 * Ohne Namen: „bei jeder Wiederholung dieses Teils“.
 */
export function beiJedem(name: string | null | undefined): string {
  const ohneNummer = (name ?? '').replace(/\s*\d+[a-z]?\s*$/i, '').trim();
  if (!ohneNummer) return 'bei jeder Wiederholung dieses Teils';
  const wort = ohneNummer.toLowerCase().split(/[\s-]/).pop() ?? '';
  return `bei ${WEIBLICH.has(wort) ? 'jeder' : 'jedem'} ${ohneNummer}`;
}

/**
 * **Eine Änderung der Anzeige → Änderungen je Speicherort.** `alt` ist die Anzeige vorher, `neu` danach (so wie die
 * Werkzeuge sie bauen: verschoben, Format, gelöscht, neu). Neue Texte kommen unter `eigenerKey` und bekommen gleich
 * einen Anker. Ein `neu`-Eintrag mit einer anderen `quelle` als vorher stammt aus dem Verlauf (Rückgängig): Er wird
 * so zurückgeschrieben, wie er damals gespeichert war.
 *
 * `je` (Rolle, OSN N4b): Seite und eigener Schlüssel je neuem Text – auf der Rolle steht jeder Text auf seiner A4-Seite.
 * Beim Blättern gelten für alle `ziel` und `eigenerKey`.
 */
export function aenderungen(
  alt: readonly AngezeigterText[],
  neu: readonly AnnotationText[],
  ziel: Seitenlage | null,
  eigenerKey: string,
  je: (n: AnnotationText) => { ziel: Seitenlage | null; eigenerKey: string } = () => ({
    ziel,
    eigenerKey,
  }),
): Map<string, ListenAenderung> {
  const jeKey = new Map<string, ListenAenderung[]>();
  const dazu = (key: string, f: ListenAenderung) => jeKey.set(key, [...(jeKey.get(key) ?? []), f]);
  const ersetzen = (key: string, t: AnnotationText) =>
    dazu(key, (l) =>
      l.some((x) => x.id === t.id) ? l.map((x) => (x.id === t.id ? t : x)) : [...l, t],
    );
  const altId = new Map(alt.map((a) => [a.id, a]));
  const neuIds = new Set(neu.map((n) => n.id));
  const bleibt = new Set<string>();

  for (const n of neu) {
    const a = altId.get(n.id);
    if (istAngezeigt(n) && (!a || JSON.stringify(n.quelle) !== JSON.stringify(a.quelle))) {
      // Aus dem Verlauf: genau so zurück, wie es damals gespeichert war.
      ersetzen(n.herkunft, n.quelle);
      bleibt.add(`${n.herkunft}|${n.quelle.id}`);
      continue;
    }
    const hier = je(n);
    if (!a) {
      const t = ohneInterna(n);
      const z = hier.ziel;
      const anker = z ? textZuAnker(z.satz, z.seite, t.fx, t.fy, z.lage) : null;
      ersetzen(hier.eigenerKey, anker ? { ...t, anker } : t);
      continue;
    }
    if (JSON.stringify(ohneInterna(n)) === JSON.stringify(ohneInterna(a))) continue;
    if (!hier.ziel) {
      ersetzen(a.herkunft, { ...a.quelle, ...ohneInterna(n), id: a.quelle.id });
      continue;
    }
    ersetzen(a.herkunft, nachAenderung(a, n, hier.ziel));
  }
  // Verschwunden: gelöscht – auch eine Wiederholung löscht die Notiz (sie ist ja dieselbe). Was der Verlauf eben
  // zurückgeholt hat, bleibt.
  for (const a of alt) {
    if (neuIds.has(a.id) || bleibt.has(`${a.herkunft}|${a.quelle.id}`)) continue;
    const id = a.quelle.id;
    dazu(a.herkunft, (l) => l.filter((x) => x.id !== id));
  }
  const out = new Map<string, ListenAenderung>();
  for (const [key, fs] of jeKey) out.set(key, (l) => fs.reduce((acc, f) => f(acc), l));
  return out;
}

/**
 * **Festmachen vor dem Umstellen** (Rest von N5): Texte ohne Anker bekommen einen – mit der Lage, die gerade zu sehen
 * ist. `null`, wenn sich nichts ändert (dann wird nichts geschrieben).
 */
export function festmachen(
  texte: readonly AnnotationText[],
  ziel: Seitenlage,
): AnnotationText[] | null {
  let geaendert = false;
  const out = texte.map((t) => {
    if (t.anker) return t;
    const anker = textZuAnker(ziel.satz, ziel.seite, t.fx, t.fy, ziel.lage);
    if (!anker) return t;
    geaendert = true;
    return { ...t, anker };
  });
  return geaendert ? out : null;
}
