import {
  nurText,
  type Feld,
  type Formular,
  type OeffentlicheEinstellungen,
} from '@shared/anmeldung/formular';
import {
  BEREICH_FEST,
  bereichVon,
  darf,
  type Bereich,
  type Lage,
  type Ziel,
} from '@shared/anmeldung/baukasten';
import { feldName } from '@shared/anmeldung/bedingungen';
import { folge } from '@shared/anmeldung/mischen';
import {
  darfVerlegen,
  freiSortierbar,
  naechsteIn,
  standardStelleIn,
  verlegen,
  verlegenSperre,
} from '@shared/anmeldung/sortieren';
import { personNameVersteckt } from '@shared/anmeldung/einzelnName';
import { kastenStelle, kastenVon, reihe } from '@shared/anmeldung/teilnehmende';
import { KASTEN_TEXT } from './anzeige';

/**
 * **Die Reihenfolge im Baukasten** – was zu sehen ist, wo beim Ziehen die Lücke steht und wohin die Pfeile führen.
 * Reine Funktionen, aus `Baukasten.tsx` herausgelöst (G2). Ob ein Ziel erlaubt ist, sagt `darfVerlegen` in
 * `shared/anmeldung/sortieren.ts`.
 */

type Aufbau = Pick<OeffentlicheEinstellungen, 'wer' | 'formular'>;

export const sichtbar = (f: Feld) => f.zustand !== 'aus';

/**
 * Die sichtbaren Felder eines Bereichs – in der Reihenfolge, in der das Formular sie zeigt (`reihe`: bei der
 * Anmeldung erst die über, dann die unter dem Kasten). Ohne das Namensfeld der ersten Person, wenn sie selbst ausfüllt:
 * Es wird nicht gezeichnet, und ein Pfeil dorthin speicherte, ohne dass sich etwas bewegt. Frei sortiert (G2) ist es
 * EINE Liste mit allen Feldern, egal nach welchem Bereich gefragt wird.
 */
export function sichtbareListe(e: Aufbau, bereich: Bereich): Feld[] {
  if (freiSortierbar(e.wer))
    return folge(e.formular).filter((f) => sichtbar(f) && !personNameVersteckt(e, f, 0));
  const r = reihe(e.formular);
  return bereich === 'anmeldung'
    ? [...r.oben, ...r.unten].filter(sichtbar)
    : r.person.filter((f) => sichtbar(f) && !personNameVersteckt(e, f, 0));
}

/**
 * Nach welchem Feld die Lücke steht, wenn sie ans Ende gehört (`vorId: null`) – dann unter dem letzten Feld. Beim Ziehen
 * eines Felds heißt die Stelle des Kastens „ans Ende der oberen Fragen“: Die Lücke steht dann unter dem letzten Feld
 * davor, nicht über dem ersten darunter (`null`: Die Lücke steht vor ihrem Ziel).
 */
export function lueckeNach(e: Aufbau, z: Ziel, ziehtKasten: boolean): string | null {
  const alle = sichtbareListe(e, z.bereich);
  if (z.vorId === null) return alle.at(-1)?.id ?? null;
  if (freiSortierbar(e.wer)) return null;
  if (ziehtKasten || z.bereich !== 'anmeldung' || z.vorId !== kastenStelle(e.formular)) return null;
  const i = alle.findIndex((x) => x.id === z.vorId);
  return i > 0 ? alle[i - 1].id : null;
}

/** Steht die Lücke vor diesem Feld? Nicht an der Stelle des Kastens: Dort steht sie unter dem Feld davor (`lueckeNach`). */
export function lueckeVor(e: Aufbau, z: Ziel, feldId: string, ziehtKasten: boolean): boolean {
  return z.vorId === feldId && (ziehtKasten || lueckeNach(e, z, ziehtKasten) === null);
}

/** Vor welches Feld der Pfeil führt (`null` = ans Ende). `undefined` = im selben Bereich geht es nicht weiter. */
function pfeilZiel(
  e: Aufbau,
  feldId: string,
  bereich: Bereich,
  um: -1 | 1,
): string | null | undefined {
  const liste = sichtbareListe(e, bereich);
  const i = liste.findIndex((x) => x.id === feldId);
  if (um === -1) return i > 0 ? liste[i - 1].id : undefined;
  // „Vor das übernächste Feld“ (`null` hieße wirklich ganz unten).
  return i >= 0 && i < liste.length - 1 ? (liste[i + 2]?.id ?? null) : undefined;
}

/** Was ein Pfeil tut: verschieben, sagen, warum es nicht weitergeht – oder nichts (Anfang und Ende des Formulars). */
export type Pfeil =
  | { art: 'frei'; vorId: string | null }
  | { art: 'grund'; grund: string }
  | { art: 'ende' };

/**
 * **Wohin führt der Pfeil?** An der Grenze des Blocks („Weitere Personen“, „Kinder anmelden“) und beim Preis direkt unter
 * dem Kasten nennt er den Grund statt nur grau zu sein (G2: „Warum lässt sich das nicht verschieben?“).
 */
export function pfeil(e: Aufbau, f: Feld, bereich: Bereich, um: -1 | 1): Pfeil {
  const vorId = pfeilZiel(e, f.id, bereich, um);
  if (vorId === undefined) {
    const grund = bereich === 'person' ? blockGrund(e, f, um) : null;
    return grund ? { art: 'grund', grund } : { art: 'ende' };
  }
  const verbot = darfVerlegen(e, f, { bereich, vorId });
  return verbot ? { art: 'grund', grund: verbot } : { art: 'frei', vorId };
}

/**
 * **Warum eine Personenfrage nicht aus dem Block kommt** – mit dem Ausweg, wenn es ihn gibt: Statt ihrer lässt sich die
 * Anmeldungsfrage davor oder dahinter auf die andere Seite setzen. `null`, wo nichts mehr kommt oder kein Block ist.
 */
function blockGrund(e: Aufbau, f: Feld, um: -1 | 1): string | null {
  const art = kastenVon(e.wer);
  if (!art) return null;
  const { oben, unten } = reihe(e.formular);
  const nachbar = um === -1 ? oben.filter(sichtbar).at(-1) : unten.find(sichtbar);
  if (!nachbar) return null;
  const kasten = `Kasten „${KASTEN_TEXT[art][0]}“`;
  const jede = art === 'weitere' ? 'jede Person' : 'jedes Kind';
  const warum =
    art === 'weitere' && f.nurErste
      ? `Die Fragen zur ersten Person stehen zusammen direkt über dem ${kasten}.`
      : nurText(f.typ)
        ? `${feldName(f)} gehört zu den Fragen für ${jede}, und die stehen zusammen.`
        : `${feldName(f)} wird für ${jede} gefragt. Was ${um === -1 ? 'darüber' : `unter dem ${kasten}`} steht, gibt es nur einmal je Anmeldung.`;
  const wohin =
    um === -1
      ? `unter den ${kasten}`
      : art === 'weitere'
        ? 'über die Fragen zur ersten Person'
        : `über den ${kasten}`;
  return kannAusweichen(e, nachbar, um)
    ? `${warum} Du kannst stattdessen ${feldName(nachbar)} ${wohin} setzen.`
    : warum;
}

/**
 * **Warum es beim Ziehen hier nicht geht** (`null` = geht). An der Grenze des Blocks derselbe Satz mit Ausweg wie beim
 * Pfeil.
 */
export function ziehSperre(lage: Lage & Aufbau, was: Feld | 'kasten', z: Ziel): string | null {
  if (was === 'kasten') return darf(lage, was, z);
  // Frei sortiert geht jede Stelle; den Bereich bringt der Baustein selbst mit (`einfuegeStelle`).
  if (freiSortierbar(lage.wer)) return null;
  const verbot = darfVerlegen(lage, was, z);
  const raus = z.bereich === 'anmeldung' && BEREICH_FEST[was.id] === 'person';
  if (!verbot || !raus || !bereichVon(lage.formular, was.id)) return verbot;
  const unten = reihe(lage.formular).unten.some((f) => f.id === z.vorId);
  const drueber = z.vorId !== null && (!unten || z.vorId === kastenStelle(lage.formular));
  return blockGrund(lage, was, drueber ? -1 : 1) ?? verbot;
}

/**
 * **Wohin ein Baustein kommt** – beim Ziehen an die Lücke (`wohin`), beim Antippen unter das gewählte Feld (`aktiv`),
 * sonst an die Standardstelle. Der Bereich: fest (`BEREICH_FEST`), sonst dort, wo er abgelegt wird; frei sortiert (G2)
 * zählt nur, was der Baustein mitbringt.
 */
export function einfuegeStelle(
  e: Aufbau,
  feld: Feld,
  vorschlag: Bereich,
  aktiv: string | null,
  wohin?: Ziel,
): Ziel {
  const frei = freiSortierbar(e.wer);
  const da = aktiv ? bereichVon(e.formular, aktiv) : null;
  const bereich = frei
    ? (BEREICH_FEST[feld.id] ?? bereichVon(e.formular, feld.id) ?? vorschlag)
    : (wohin?.bereich ?? BEREICH_FEST[feld.id] ?? da ?? vorschlag);
  if (wohin) return { bereich, vorId: wohin.vorId };
  const darunter = aktiv && aktiv !== feld.id && da && (frei || da === bereich);
  return {
    bereich,
    vorId: darunter ? naechsteIn(e, aktiv) : standardStelleIn(e, bereich, feld.id),
  };
}

/** Lässt sich die Anmeldungsfrage auf die andere Seite des Blocks setzen? Name und E-Mail bleiben besser oben. */
function kannAusweichen(e: Aufbau, f: Feld, um: -1 | 1): boolean {
  if (f.id === 'name' || f.id === 'mail') return false;
  const vorId = pfeilZiel(e, f.id, 'anmeldung', um === -1 ? 1 : -1);
  if (vorId === undefined) return false;
  if (darfVerlegen(e, f, { bereich: 'anmeldung', vorId })) return false;
  return !verlegenSperre(e, verlegen(e, f.id, { bereich: 'anmeldung', vorId }));
}

/** Wohin der Pfeil den Kasten bringt: vor welches Anmeldungsfeld (`null` = ans Ende). `undefined` = nicht weiter. */
export function kastenPfeilZiel(formular: Formular, um: -1 | 1): string | null | undefined {
  const { oben, unten } = reihe(formular);
  // Hoch: vor das letzte Feld darüber. Runter: hinter das erste Feld darunter, also vor das übernächste (oder ans Ende).
  if (um === -1) return oben.filter(sichtbar).at(-1)?.id;
  const darunter = unten.filter(sichtbar);
  return darunter.length ? (darunter[1]?.id ?? null) : undefined;
}
