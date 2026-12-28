import { ctId } from './ctId';

/** Ein Status aus `GET /statuses`, wie die Oberfläche ihn braucht. */
export interface StatusEintrag {
  id: number;
  name: string;
  /** „Mitglied“ in ChurchTools – die Vorbelegung in den Einrichtungen. */
  mitglied: boolean;
}

/** `name` ist oft nur ein Übersetzungsschlüssel („status.member“) – der Anzeigename steht in `nameTranslated`. */
export function statusAus(roh: unknown): StatusEintrag[] {
  return (Array.isArray(roh) ? roh : []).flatMap(
    (s: { id?: unknown; name?: unknown; nameTranslated?: unknown; isMember?: unknown }) => {
      const id = ctId(s?.id);
      if (id === null) return [];
      const name = [s.nameTranslated, s.name].find((t) => typeof t === 'string' && t !== '');
      return [
        {
          id,
          name: typeof name === 'string' ? name : `Status ${id}`,
          mitglied: s.isMember === true,
        },
      ];
    },
  );
}
