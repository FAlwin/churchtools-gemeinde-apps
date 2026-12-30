/** Die Regeln der Frage „Wer darf noch mehr?“ (`MehrFrage.tsx`): was zur Wahl steht, womit sie beginnt, wann sie beantwortet ist. */
import type { Eintrag } from '@shared/ct/einrichtungAuswahl';
import type { MehrWahl } from '@shared/dienstplan/einrichtungMehr';
import { rollenLagen, type Rolle } from '@shared/dienstplan/einrichtungSoll';
import { namenAus, type EinrichtungsStand } from './einrichtungDaten';

export interface PlanendeGruppe {
  id: number;
  name: string;
  rollen: Rolle[];
}

/** Die Rollen aus „Wer plant?“, je Gruppe einmal – auch wenn sie mehrere Dienstgruppen besetzt. */
export function planendeGruppen(s: EinrichtungsStand): PlanendeGruppe[] {
  const namen = namenAus(s);
  const je = new Map<number, PlanendeGruppe>();
  for (const l of rollenLagen(s.auswahl, namen)) {
    if (l.planer.length === 0) continue;
    const g = je.get(l.gruppe) ?? { id: l.gruppe, name: namen.gruppe(l.gruppe), rollen: [] };
    // Ohne Namen ist die Rolle nur gerade nicht lesbar: Sie bleibt stehen, sonst ginge die Wahl beim Speichern verloren.
    g.rollen.push(
      namen.rolle(l.gruppe, l.rolle) ?? { id: l.rolle, name: `Rolle ${l.rolle}`, leitung: false },
    );
    je.set(l.gruppe, g);
  }
  return [...je.values()];
}

/** Womit die Frage beginnt: das Gespeicherte ohne Rollen, die nicht mehr planen, und ohne Kalender, die es nicht mehr gibt. */
export function mehrAnfang(
  mehr: MehrWahl | undefined,
  gruppen: readonly PlanendeGruppe[],
  kalender: readonly Eintrag[] | null,
): MehrWahl {
  const rollen = (ids: readonly number[]) =>
    ids.filter((id) => gruppen.some((g) => g.rollen.some((r) => r.id === id)));
  const nurDa = <T extends { rollen: number[]; kalender: number[] }>(x: T): T => ({
    ...x,
    rollen: rollen(x.rollen),
    kalender: kalender ? x.kalender.filter((id) => kalender.some((k) => k.id === id)) : x.kalender,
  });
  return {
    // Ohne Kalender sind diese zwei gesperrt – dann bleibt das Gespeicherte, wie es ist.
    ...(mehr?.ablauf && { ablauf: kalender ? nurDa(mehr.ablauf) : mehr.ablauf }),
    ...(mehr?.infos && { infos: kalender ? nurDa(mehr.infos) : mehr.infos }),
    ...(mehr?.abwesenheiten && { abwesenheiten: { rollen: rollen(mehr.abwesenheiten.rollen) } }),
  };
}

/** Zu jedem Häkchen gehört mindestens eine Rolle und, wo es Kalender gibt, ein Kalender. */
export const mehrBereit = (w: MehrWahl, kalender: readonly Eintrag[] | null): boolean =>
  (kalender === null ||
    [w.ablauf, w.infos].every((x) => !x || (x.rollen.length > 0 && x.kalender.length > 0))) &&
  (!w.abwesenheiten || w.abwesenheiten.rollen.length > 0);
