/** **Läufe nachstarten** – aus `ablaeufe.ts` herausgelöst (H3, PR 4). */
import { NichtUebernommen } from '@ui/ct/fehler';
import { ctAlleSeiten, ctAnfrage, ctDaten } from '@ui/ct/verbindung';
import {
  routinenSchritte,
  zweiteWannAus,
  type AblaufMail,
  type Erinnerung,
  type ZweiteSchritte,
} from '@shared/anmeldung/ablaeufe';
import { folgeVon, mailSchritt, type RoutineRoh } from './ablaufSchritte';

const json = (body: unknown) => JSON.stringify(body);

/**
 * **Schon Angemeldete an die richtige Stelle bringen** (A9-3a E6, A9-3b E7): Richtig wartet ein Lauf am ersten
 * Warte-Schritt, dessen Tag noch kommt – an der nächsten Erinnerung oder am Löschen. Wer sich vor dem Löschen angemeldet
 * hat, dessen Lauf ist abgeschlossen; wer wartet, als eine frühere Erinnerung dazukam, wartet zu weit hinten; wer schon
 * vor den Routinen angemeldet war (ältere Veranstaltung, A9-5), hat gar keinen (`not-started`) – neue Schritte erreichen
 * sie alle nicht. Gemessener Weg (28.10., 04.11. und 05.11.2026): Bestätigung aus → `restart` (`'finished'`,
 * `'not-started'` bzw. die Nummer des Warte-Schritts) → wieder an; die Läufe gehen ohne Mail bis zum richtigen Warten. Dabei sind auch die
 * Erinnerungen aus, deren Tag schon da ist – sonst bekämen alle sie beim Neustart. Nur, wenn es solche Läufe gibt –
 * solange die Bestätigung aus ist, bekäme eine neue Anmeldung keine. Sie wird darum auch nach einem Fehler wieder
 * eingeschaltet.
 */
export async function nachstarten(
  routineId: number,
  mail: AblaufMail,
  absenderId: number,
  routine: RoutineRoh,
  datum: string,
  erinnerung: { mail: AblaufMail; liste: readonly Erinnerung[] } | null,
  zweite: ZweiteSchritte | null,
  heute: string,
  vorlage: number | null,
): Promise<void> {
  const schritte = routine.steps ?? [];
  const wann = zweiteWannAus(routine.description);
  // Ohne den Zusatz fehlen die noch nie Gestarteten (A9-5, gemessen 05.11.2026).
  const laeufe = await ctAlleSeiten<{ status?: string; routineStepId?: number | null }>(
    `/routines/${routineId}/runs?with_potential_domain_objects=true`,
  );
  // F7b: Das Warten der zweiten Mail ist kein Ziel – wer dort steht, wartet richtig; und wer am Löschen wartet, soll
  // ihretwegen nicht neu starten (Alwin 18.11.2026: nur neue Anmeldungen bekommen sie).
  const folge = folgeVon(routine);
  const liste = erinnerung?.liste ?? [];
  const warten = [
    ...folge.erinnerungen.map((x, i) => ({ id: x.warte, bis: liste[i]?.datum ?? '' })),
    { id: folge.loeschWarte, bis: datum },
  ];
  const ziel = warten.find((w) => w.bis > heute)?.id;
  const fertig = laeufe.some((l) => l.status === 'finished');
  // A9-5: vor den Routinen angemeldet (ältere Veranstaltung) – sonst nähmen sie weder Erinnerung noch Löschen mit.
  const nieGestartet = laeufe.some((l) => l.status === 'not-started');
  const falsch =
    ziel === undefined
      ? []
      : [
          ...new Set(
            laeufe
              .filter(
                (l) =>
                  l.status === 'waiting' &&
                  l.routineStepId !== ziel &&
                  warten.some((w) => w.id === l.routineStepId),
              )
              .map((l) => l.routineStepId!),
          ),
        ];
  if (!fertig && !nieGestartet && !falsch.length) return;
  const mitMail = (an: boolean) =>
    ctAnfrage(`/routines/${routineId}`, {
      method: 'PATCH',
      body: json({
        steps: routinenSchritte(
          mail,
          absenderId,
          schritte,
          datum,
          an,
          erinnerung && {
            ...erinnerung,
            liste: an ? liste : liste.map((x) => ({ ...x, an: x.an && x.datum > heute })),
          },
          // F7b: „sofort“ ist beim Neustart aus wie die Bestätigung. Mit Warten bleibt sie an – wer neu angemeldet dort
          // wartet, soll sie bekommen; Neugestartete, die dort hängen bleiben, bekommen sie dann auch (Alwin: so lassen).
          zweite && { ...zweite, an: an || zweite.wann.art !== 'sofort' },
          wann,
          vorlage,
        ),
      }),
    });
  await mitMail(false);
  try {
    if (fertig)
      await ctAnfrage(`/routines/${routineId}`, {
        method: 'PATCH',
        body: json({ restart: ['finished'] }),
      });
    if (nieGestartet)
      await ctAnfrage(`/routines/${routineId}`, {
        method: 'PATCH',
        body: json({ restart: ['not-started'] }),
      });
    if (falsch.length)
      await ctAnfrage(`/routines/${routineId}`, {
        method: 'PATCH',
        body: json({ restart: falsch }),
      });
  } finally {
    await mitMail(true);
  }
  const nachher = await ctDaten<RoutineRoh>(`/routines/${routineId}`);
  if (!mailSchritt(nachher)?.isEnabled)
    throw new NichtUebernommen('das Wiedereinschalten der Mail');
}
