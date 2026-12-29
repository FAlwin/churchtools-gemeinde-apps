/**
 * **Der Anschluss des Gruppenbeitrags an ChurchTools** (Bauplan Z5): die Gruppen einer Dienstgruppe samt Recht lesen und
 * einen Beitrag veröffentlichen (`POST /posts`, gemessen: 201 mit `data.id`).
 *
 * **Erfolg ist erst der nachgelesene Beitrag.** Nichts wird wiederholt. „Sicher nicht veröffentlicht“ heißt: ausdrücklich
 * abgelehnt (`abgelehnt`) oder gebremst. Alles andere (Zeitgrenze, Netz, 5xx, keine Nummer, Nachlesen gescheitert) ist
 * **unklar** – ein zweiter Versuch ergäbe womöglich zwei Beiträge.
 */
import { abgelehnt } from '@ui/ct/abgelehnt';
import { ctPortMit } from '@ui/ct/ctPort';
import { fehlerMeldung } from '@ui/ct/fehlerMeldung';
import { ChurchToolsBremst } from '@ui/ct/verbindung';
import { ctId } from '@shared/ct/ctId';
import type { CtPort } from '@shared/ct/gruppenart';
import {
  beitragRechtAus,
  type BeitragAusgang,
  type BeitragGruppe,
  type BeitragInhalt,
} from '@shared/dienstplan/abfrageBeitrag';

export interface BeitragAnschluss {
  /** Die ChurchTools-Gruppen der Dienstgruppe, je mit Name und Recht. Nicht Lesbares ist `unklar`, kein Fehler. */
  gruppen: (dienstgruppeId: number) => Promise<BeitragGruppe[]>;
  veroeffentlichen: (gruppeId: number, beitrag: BeitragInhalt) => Promise<BeitragAusgang>;
}

const VERWEIGERT = 'Du darfst in dieser Gruppe keine Beiträge schreiben.';

export function beitragAnschluss(
  port: CtPort,
  gruppenIds: (dienstgruppeId: number) => readonly number[],
): BeitragAnschluss {
  const gruppe = async (id: number): Promise<BeitragGruppe> => {
    const [info, rechte] = await Promise.allSettled([
      port.holen<{ name?: unknown } | null>(`/groups/${id}`),
      port.holen<unknown>(`/permissions/internal/groups/${id}`),
    ]);
    const name = info.status === 'fulfilled' ? info.value?.name : null;
    return {
      id,
      name: typeof name === 'string' && name ? name : `Gruppe ${id}`,
      recht: rechte.status === 'fulfilled' ? beitragRechtAus(rechte.value) : 'unklar',
    };
  };
  return {
    gruppen: (dienstgruppeId) => Promise.all(gruppenIds(dienstgruppeId).map(gruppe)),
    async veroeffentlichen(gruppeId, { titel, text }) {
      let id: number | null;
      try {
        const neu = await port.schicken('/posts', 'POST', {
          groupId: gruppeId,
          title: titel.trim(),
          content: text.trim(),
          visibility: 'group_intern',
          // Aus: Antworten gehören in den Dienstplaner – in Kommentaren sähe sie weder Planung noch Zauberstab.
          commentsActive: false,
        });
        id = ctId((neu as { id?: unknown } | null | undefined)?.id);
      } catch (e) {
        if (e instanceof ChurchToolsBremst)
          return {
            art: 'nicht',
            warum:
              'ChurchTools bremst gerade. Du kannst ihn später in ChurchTools von Hand schreiben.',
            gebremst: true,
          };
        if (abgelehnt(e)) return { art: 'nicht', warum: fehlerMeldung(e).text };
        // Nicht `fehlerMeldung`: Sie rät zum Wiederholen – genau das darf hier nicht passieren.
        return { art: 'unklar', warum: 'ChurchTools hat nicht verlässlich geantwortet.' };
      }
      if (id === null) return { art: 'unklar', warum: 'ChurchTools hat keine Nummer genannt.' };
      try {
        const da = await port.holen<{ id?: unknown } | null>(`/posts/${id}`);
        if (ctId(da?.id) === id) return { art: 'da' };
      } catch {
        return { art: 'unklar', warum: 'Er ließ sich nicht nachlesen.' };
      }
      return { art: 'unklar', warum: 'Beim Nachlesen stand er nicht da.' };
    },
  };
}

export const ctBeitragAnschluss = (
  gruppenIds: (dienstgruppeId: number) => readonly number[],
): BeitragAnschluss => beitragAnschluss(ctPortMit(VERWEIGERT), gruppenIds);
