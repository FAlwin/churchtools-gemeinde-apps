import { ctId } from './ctId';

/**
 * **Schritte einer ChurchTools-Routine**, wie `PATCH /routines/{id}` sie nimmt – geteilt von Anmeldungen (Bestätigung,
 * Erinnerung, Löschen) und Organigramm (Gruppenwechsel: nach einer Frist austragen). Lag bis O9-1 (11.11.2026) in
 * `shared/anmeldung/ablaeufe.ts`.
 *
 * Gemessen: Warten „bis“ (`untilDate`) in A9 (24.10.2026), Warten „nach Dauer“ (`duration.numDays`) in M13
 * (09.–11.11.2026, läuft von selbst weiter), `remove-member` in beiden. Die OpenAPI erlaubt bei `remove-member` auch
 * `actionData: null`; geschrieben wird überall `{}` wie seit A9.
 */
export type RoutinenSchritt =
  | {
      id?: number;
      actionKey: 'send-member-email';
      isEnabled: boolean;
      actionData: {
        subject: string;
        body: string;
        addSignOutUrl: false;
        senderId: number;
        /** Wer keine Adresse hat, wird übersprungen, sein Lauf geht weiter (gemessen R1, 25.11.2026). Nur der Dienstplaner setzt es. */
        skipIfEmailAddressMissing?: boolean;
        /** E-Mail-Vorlage der Gemeinde. Fehlt sie beim Schreiben, nimmt ChurchTools sie weg (gemessen 30.12.2026). */
        templateId?: number;
      };
    }
  | { id?: number; actionKey: 'special:wait'; isEnabled: true; actionData: { untilDate: string } }
  | {
      id?: number;
      actionKey: 'special:wait';
      isEnabled: true;
      actionData: { duration: { numDays: number } };
    }
  | { id?: number; actionKey: 'remove-member'; isEnabled: true; actionData: Record<string, never> };

/** Die Routinen einer Gruppe, samt Schritten. */
export const routinenPfad = (gruppeId: number): string => `/groups/${gruppeId}/members/routines`;

/** Eine Routine aus `GET /groups/{id}/members/routines` (`id` = Nummer der Routine). */
export interface RoutineRoh {
  id?: unknown;
  groupId?: unknown;
  groupTypeRoleId?: unknown;
  groupMemberStatus?: unknown;
  routine?: { name?: unknown; isEnabled?: unknown; steps?: unknown } | null;
}

/** Was `POST /routines` zum Anlegen nimmt; die Schritte kommen danach per `PATCH /routines/{id}`. */
export interface RoutineNeu {
  name: string;
  domainType: 'group_membership';
  domainContext: { groupId: number; groupTypeRoleId: number; groupMemberStatus: 'active' };
  isEnabled: true;
}

/** Eine eingeschaltete Routine für alle, die mit dieser Rolle **aktiv** in der Gruppe sind. */
export function routineNeu(name: string, gruppeId: number, rolleId: number): RoutineNeu {
  return {
    name,
    domainType: 'group_membership',
    domainContext: { groupId: gruppeId, groupTypeRoleId: rolleId, groupMemberStatus: 'active' },
    isEnabled: true,
  };
}

/** Hängt die Routine an dieser Rolle, Status „aktiv“? Andere Rollen und Status („zu löschen“) haben eigene Routinen. */
export function istRoutineDerRolle(r: RoutineRoh, rolleId: number): boolean {
  return ctId(r.groupTypeRoleId) === rolleId && r.groupMemberStatus === 'active';
}
