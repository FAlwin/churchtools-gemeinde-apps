import { z } from 'zod';
import { STANDARD_BEZAHLUNG, ZWECK_MAX } from './bezahlung';

/** **Das Schema der Bezahlung** (seit A4) für die Einstellungen. Mit Standardwert, damit ältere Einstellungen lesbar bleiben. */
export const bezahlungSchema = z
  .object({
    kontoinhaber: z.string().max(70),
    iban: z.string().max(34),
    bic: z.string().max(11),
    fristTage: z.number().int().min(0).max(365),
    // Festes Zahlungsziel – nur, wenn eines gewählt ist. Eine kaputte Angabe zählt als „keins“.
    fristAm: z
      .string()
      .regex(/^\d{4}-\d{2}-\d{2}$/)
      .optional()
      .catch(undefined),
    zweck: z.string().max(ZWECK_MAX),
    // Seit A7-2: abgewählte Zahlarten der Gemeinde – nur, wenn welche abgewählt sind (hält die Einstellungen kurz).
    ohneZahlarten: z.array(z.string().max(40)).max(20).optional(),
  })
  .default(() => ({ ...STANDARD_BEZAHLUNG }));
