import type { AnnotationText } from '@shared/types/index';
import { textAufRolle, textAufSeite, type Streifen } from '@ui/lied/rollenAbbildung';
import {
  aenderungen,
  type AngezeigterText,
  type ListenAenderung,
  type Seitenlage,
} from './teilNotizen';

/**
 * **Notizen am Teil beim Malen auf der Rolle** (OSN N4b). Die Rolle rechnet nichts Eigenes über Anker: Was auf ihr steht,
 * hat das Blättern je A4-Seite verteilt (`verteilen`), hier nur auf die Rolle umgerechnet (`textAufRolle`). Eine Änderung
 * auf der Rolle geht zurück in A4-Lage (`textAufSeite`) und dann durch dasselbe `aenderungen` wie beim Blättern – mit der
 * A4-Seite, auf der der Text jetzt steht. Geschrieben wird immer unter der Herkunftsseite (Regel 5).
 */

/** Ein Text, wie er auf der Rolle steht – mit seiner Lage auf der A4-Seite, von der er kommt. */
export interface RollenText extends AngezeigterText {
  a4: { seite: number; fx: number; fy: number; sizeCqh: number };
}

/**
 * **Was beim Malen auf der Rolle steht**: alle eigenen Texte aller A4-Seiten in Rollen-Lage, in Kernen und Lücken. Eine
 * Anzeige-`id` kommt nur einmal vor – zwei Seiten können Notizen mit derselben `id` haben.
 */
export function rollenAnzeige(
  jeSeite: readonly (readonly AngezeigterText[])[],
  liste: Streifen[],
  rollenHoehe: number,
): RollenText[] {
  const vergeben = new Set<number>();
  const out: RollenText[] = [];
  jeSeite.forEach((texte, seite) => {
    for (const t of texte) {
      const z = textAufRolle(t, liste, seite, rollenHoehe);
      if (!z) continue;
      const { art: _art, ...r } = z;
      let id = t.id;
      for (let k = 1; vergeben.has(id); k++) id = t.id + k / 100_000;
      vergeben.add(id);
      out.push({ ...r, id, a4: { seite, fx: t.fx, fy: t.fy, sizeCqh: t.sizeCqh } });
    }
  });
  return out;
}

const ohneA4 = <T extends { a4?: unknown; art?: unknown }>(t: T): Omit<T, 'a4' | 'art'> => {
  const { a4: _a4, art: _art, ...rest } = t;
  return rest;
};

/**
 * **Eine Änderung auf der Rolle → Änderungen je Speicherort.** Verglichen wird in Rollen-Lage: Was nicht bewegt wurde,
 * behält genau seine alte A4-Lage, unveränderte Größe genau ihr altes `sizeCqh` – die Umrechnung hin und zurück rauscht
 * sonst, und schon das Einschalten des Stifts schriebe. `eigenerKey(seite)` = Schlüssel der eigenen Ebene der A4-Seite
 * (dort landen neue Texte); `basis` = Satz und Stempel des Lieds (`null` ohne Stempel – dann ohne Anker wie früher).
 */
export function aenderungenRolle(
  alt: readonly AngezeigterText[],
  neu: readonly AnnotationText[],
  liste: Streifen[],
  rollenHoehe: number,
  basis: Seitenlage | null,
  eigenerKey: (seite: number) => string,
): Map<string, ListenAenderung> {
  const altR = alt as readonly RollenText[];
  const altId = new Map(altR.map((a) => [a.id, a]));
  const seiteVon = new Map<number, number>();
  const neuA4 = neu.map((n) => {
    const a = altId.get(n.id);
    const bewegt = !a || n.fx !== a.fx || n.fy !== a.fy;
    const zurueck =
      bewegt || (a && n.sizeCqh !== a.sizeCqh) ? textAufSeite(n, liste, rollenHoehe) : null;
    const seite = bewegt ? (zurueck?.seite ?? a?.a4.seite ?? 0) : a.a4.seite;
    seiteVon.set(n.id, seite);
    return {
      ...ohneA4(n as AnnotationText & { a4?: unknown; art?: unknown }),
      fx: bewegt ? (zurueck?.text.fx ?? a?.a4.fx ?? n.fx) : a.a4.fx,
      fy: bewegt ? (zurueck?.text.fy ?? a?.a4.fy ?? n.fy) : a.a4.fy,
      sizeCqh: a && n.sizeCqh === a.sizeCqh ? a.a4.sizeCqh : (zurueck?.text.sizeCqh ?? n.sizeCqh),
    };
  });
  const altA4 = altR.map((a) => ({
    ...(ohneA4(a) as AngezeigterText),
    fx: a.a4.fx,
    fy: a.a4.fy,
    sizeCqh: a.a4.sizeCqh,
  }));
  const je = (n: AnnotationText) => {
    const seite = seiteVon.get(n.id) ?? 0;
    return { ziel: basis ? { ...basis, seite } : null, eigenerKey: eigenerKey(seite) };
  };
  return aenderungen(altA4, neuA4, basis, eigenerKey(0), je);
}
