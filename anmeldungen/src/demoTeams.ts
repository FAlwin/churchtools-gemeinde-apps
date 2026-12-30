/** Demo: was der Schritt „Teams“ der Einrichtung (ER-6b) in ChurchTools liest und schreibt – Nummern wie in der Test-Instanz. */

const kern = (authId: number, key: string, name: string, stufen = false) => ({
  authId,
  key,
  name,
  ...(stufen && {
    selections: [
      { dataId: 1, kind: 'value', name: 'Stufe 1 (Niedrig)' },
      { dataId: 2, kind: 'value', name: 'Stufe 2 (Mittel)' },
      { dataId: 3, kind: 'value', name: 'Stufe 3 (Hoch)' },
    ],
  }),
});

/** Die Rechte in Gruppen (`/permissions/definitions?scope=internal`). */
export const DEMO_GRUPPENRECHTE = {
  key: 'churchdb',
  name: 'Personen und Gruppen',
  permissions: [
    kern(10115, '+create group', 'Untergruppen erstellen und kopieren'),
    kern(10102, '+see group', 'Gruppeninfos sehen', true),
    kern(10101, '+see persons', 'Gruppenmitglieder sehen', true),
    kern(10126, '+see group member fields', 'Gruppenmitgliedsfelder sehen', true),
    kern(10133, '+edit group member fields', 'Gruppenmitgliedsfelder bearbeiten', true),
    kern(10108, '+edit basic group memberships', 'Gruppenmitgliedschaften bearbeiten'),
    kern(10107, '+add person', 'Gruppenmitglieder hinzufügen'),
    kern(10118, '+remove from group', 'Gruppenmitglieder entfernen'),
    kern(10110, '+do followup', 'Follow-ups durchführen'),
    kern(10122, '+edit group infos', 'Gruppeninfos bearbeiten'),
    kern(10116, '+edit group basic settings', 'Grundeinstellungen bearbeiten'),
    kern(10117, '+admin group member fields', 'Gruppenmitgliedsfelder verwalten'),
    kern(10135, '+admin routines', 'Routinen verwalten'),
  ],
};

export const DEMO_KALENDERRECHTE = {
  key: 'churchcal',
  name: 'Kalender',
  permissions: [{ authId: 404, key: 'edit category', valueType: 'multiple' }],
};

/** An den Mitarbeitern des Lobpreisteams ruht ein Recht für Untergruppen – die Vorschau sagt, dass es geweckt wird. */
export const DEMO_RUHEND: [
  number,
  { authId: number; dataId: number | null; isInherited: boolean }[],
] = [92, [{ authId: 10135, dataId: null, isInherited: true }]];

/** Die alte Schnittstelle der Rechteverwaltung: „Wie viele Ebenen von Untergruppen?“ je Gruppe. */
export function demoEbenen(
  gruppen: readonly string[],
  /** `weg`: Die alte Schnittstelle gibt es nicht mehr. `nurLesen`: Setzen lehnt sie ab. */
  stoerung: 'weg' | 'nurLesen' | null,
) {
  const ebene = new Map(gruppen.map((g) => [g, '0']));
  return (felder: URLSearchParams): Record<string, unknown> => {
    const setzt = felder.get('func') === 'updateDeepNo';
    if (stoerung === 'weg' || (stoerung === 'nurLesen' && setzt))
      return { status: 'fail', message: 'Unknown function' };
    if (setzt) {
      ebene.set(felder.get('domain_id') ?? '', felder.get('deep_no') ?? '');
      return { status: 'success', data: null };
    }
    return {
      status: 'success',
      data: {
        churchauth: {
          group: Object.fromEntries(
            [...ebene].map(([id, permission_deep_no]) => [id, { id, permission_deep_no }]),
          ),
        },
      },
    };
  };
}
