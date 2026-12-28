/**
 * **Die geführte Einrichtung des Organigramms in ChurchTools** (ER-5b): laden, was Assistent und Prüfliste brauchen, und
 * durchführen. Die Regeln stehen in `@shared/ct/einrichtung` und `@shared/organigramm/zugangSoll`; hier ist nur der Anschluss.
 * Nicht zu verwechseln mit „Einrichten“ von „Kinder & Jugend“ (`einrichtenSchreiben.ts`).
 *
 * Geschrieben wird nur in `zugangEinrichten` – nach der Vorschau. Die Auswahl wird nirgends gespeichert.
 */
import { ctPortMit } from '@ui/ct/ctPort';
import { ctDaten } from '@ui/ct/verbindung';
import { ladeGruppen, ladeStatus } from '@ui/einrichtung/laden';
import {
  ladePersonen,
  ladeRollenJe,
  oderLeer,
  traegerLesen,
  traegerOderNull,
  traegerUnlesbar,
  type Traeger,
} from '@ui/einrichtung/traeger';
import {
  einrichtungAusfuehren,
  einrichtungPruefen,
  modulLageLesen,
  type Befund,
  type Punkt,
} from '@shared/ct/einrichtung';
import {
  artRollenNamen,
  zielName,
  type Eintrag,
  type NamenQuelle,
  type NamenRoh,
  type RollenJe,
} from '@shared/ct/einrichtungAuswahl';
import { OHNE_WARTEN, type Lauf } from '@shared/ct/lauf';
import { kategorieAusListe, kategorienLesen } from '@shared/ct/modulDaten';
import { SICHTBAR_KATEGORIE } from '@shared/organigramm/ablagen';
import { rollenAus, rollenFuerTyp } from '@shared/organigramm/mitglieder';
import {
  fremdeAblage,
  punkteAus,
  TRAEGER_PUNKT,
  wahlAusTraegern,
  type ZugangLage,
  type ZugangWahl,
} from '@shared/organigramm/zugangSoll';
import { modulId, port } from './speicher';

const ct = () =>
  ctPortMit('Dir fehlt in ChurchTools das Recht dafür („Berechtigungen verwalten“).');
const ANLEGEN_VERWEIGERT =
  'Ablagen anlegen darf in ChurchTools nur, wer bei der Erweiterung „Organigramm“ das Recht „Kategorien erstellen“ hat.';

/**
 * Gibt es die Ablage? Nur für Leute gefragt, die wenigstens eines der zwei Rechte haben. Wer Berechtigungen verwalten darf, dem
 * nennt ChurchTools auch Ablagen, die er nicht sieht; ohne das Recht heißt „nicht zu sehen“ nur „unklar“. Lesefehler werfen.
 */
export async function ladeZugangLage(
  darf: Pick<ZugangLage, 'darfAnlegen' | 'verwalten'>,
): Promise<ZugangLage> {
  const modul = await modulId();
  const { kategorien, versteckte } = darf.verwalten
    ? await modulLageLesen(ct(), port, modul, fremdeAblage)
    : { kategorien: await kategorienLesen(port, modul), versteckte: true };
  const da = kategorieAusListe(kategorien, SICHTBAR_KATEGORIE.kuerzel) !== null;
  return { ...darf, ablage: da ? 'da' : versteckte ? 'unklar' : 'fehlt' };
}

export interface ZugangStand {
  /** Wer heute Zugang hat. */
  wahl: ZugangWahl;
  /** Die heutigen Träger ließen sich lesen. Ohne sie gibt es keine Auswahl – nie „niemand“. */
  lesbar: boolean;
  namen: NamenQuelle;
  typen: Eintrag[];
  typRollen: RollenJe;
}

/** Die Gruppentypen mit ihren Rollen zur Wahl. Eine versteckte Rolle steht nur da, wenn sie heute schon Zugang hat. */
function typenZurWahl(
  rollenRoh: readonly (NamenRoh & { groupTypeId?: number })[],
  typenRoh: readonly NamenRoh[],
  heute: ReadonlySet<number>,
): Pick<ZugangStand, 'typen' | 'typRollen'> {
  const rollen = rollenAus(rollenRoh);
  const typRollen: RollenJe = {};
  for (const t of typenRoh)
    typRollen[t.id] = [
      ...rollenFuerTyp(rollen, t.id),
      ...[...rollen.values()].filter((r) => r.typId === t.id && r.versteckt && heute.has(r.id)),
    ].map((r) => ({ id: r.id, name: r.name }));
  return {
    typRollen,
    typen: typenRoh
      .filter((t) => typRollen[t.id].length > 0)
      .map((t) => ({ id: t.id, name: t.nameTranslated || t.name || `Gruppentyp ${t.id}` }))
      .sort((a, b) => a.name.localeCompare(b.name, 'de')),
  };
}

async function standAus(traeger: Traeger | null): Promise<ZugangStand> {
  const t = traeger ?? { ziele: [], gruppen: [], typen: [] };
  const [status, gruppen, rollenRoh, typenRoh, rollen, personen] = await Promise.all([
    ladeStatus(),
    ladeGruppen(),
    ctDaten<(NamenRoh & { groupTypeId?: number })[]>('/group/roles'),
    ctDaten<NamenRoh[]>('/group/grouptypes'),
    ladeRollenJe(t.gruppen.map((g) => g.id)),
    oderLeer(ladePersonen(t.ziele)),
  ]);
  const heute = new Set(t.typen.flatMap((x) => x.rollen));
  return {
    wahl: wahlAusTraegern(t),
    lesbar: traeger !== null,
    namen: {
      status,
      gruppen,
      rollen,
      artRollen: artRollenNamen(rollenRoh, typenRoh),
      personen,
      gruppeJeRolle: t.gruppen,
    },
    ...typenZurWahl(rollenRoh, typenRoh, heute),
  };
}

/** Für den Assistenten: ohne lesbare Träger geht es nicht weiter – eine leere Auswahl sähe aus wie „neue Gemeinde“. */
export const ladeZugangStand = async (): Promise<ZugangStand> => standAus(await traegerLesen(ct()));

/** Was mit dieser Auswahl einzurichten ist – für Vorschau und Prüfliste dieselbe Liste. */
export const zugangPunkte = (
  s: ZugangStand,
  wahl: ZugangWahl = s.wahl,
  rollen: RollenJe = s.namen.rollen,
): Punkt[] => punkteAus(wahl, (z) => zielName({ ...s.namen, rollen }, z, wahl.gruppen));

export const zugangPruefen = async (
  punkte: readonly Punkt[],
  lauf: Lauf = OHNE_WARTEN,
): Promise<Befund[]> =>
  einrichtungPruefen(ct(), port, await lauf.lesen(modulId), punkte, [], fremdeAblage, lauf);

export async function zugangEinrichten(
  punkte: readonly Punkt[],
  onFertig: (id: string) => void,
  lauf: Lauf = OHNE_WARTEN,
): Promise<void> {
  await einrichtungAusfuehren(ct(), port, await lauf.lesen(modulId), punkte, {
    verweigert: ANLEGEN_VERWEIGERT,
    onFertig,
    fremd: fremdeAblage,
    lauf,
  });
}

const ohneTraeger = traegerUnlesbar(ct, {
  id: TRAEGER_PUNKT,
  titel: 'Wer das Organigramm heute schon sieht',
  zeilen: ['Alle mit „Organigramm sehen“ brauchen auch das Leserecht an der Ablage.'],
});

export interface ZugangPruefung {
  befunde: Befund[];
  /** Die Ablage fehlt noch: „Beheben …“ fragt zuerst, wer Zugang bekommt. */
  neu: boolean;
}

/** Für die Prüfliste – liest nur, frisch. */
export async function ladeZugangPruefung(lauf: Lauf = OHNE_WARTEN): Promise<ZugangPruefung> {
  const s = await lauf.lesen(async () => standAus(await traegerOderNull(ct())));
  const befunde = await zugangPruefen(
    [...zugangPunkte(s), ...(s.lesbar ? [] : [ohneTraeger])],
    lauf,
  );
  return {
    befunde,
    neu: befunde.some((b) => b.punkt.art === 'ablage' && b.stand.art === 'fehlt'),
  };
}
