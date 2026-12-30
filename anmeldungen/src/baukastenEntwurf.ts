import { feldFehler, type Feld, type Formular } from '@shared/anmeldung/formular';

/** Entwurf eines Felds im Baukasten (A5) – getrennt von den Komponenten (React Fast Refresh). */

/** Eine Antwort im Baukasten, mit der ChurchTools-ID, aus der sie hervorgegangen ist (Umbenennen behält die Wahl). */
export interface AntwortEntwurf {
  text: string;
  altId?: string;
  /**
   * Der Text, mit dem die Antwort geladen wurde – über ihn wird die ID zugeordnet, sobald sie aus ChurchTools da
   * ist. So bleibt die Wahl der Personen auch dann, wenn jemand schon umbenennt, bevor die IDs geladen sind.
   */
  von?: string;
}

export interface FeldEntwurf {
  feld: Feld;
  antworten: AntwortEntwurf[];
}

/**
 * Was am Entwurf nicht stimmt – dann wird nicht gespeichert. Dieselbe Regel wie beim Speichern (`feldFehler`),
 * mit den Antworten so, wie sie gerade im Baukasten stehen.
 */
export function entwurfFehler(d: FeldEntwurf): string | null {
  return feldFehler({ ...d.feld, antworten: d.antworten.map((a) => a.text) });
}

export const mitAntworten = (f: Feld) =>
  f.typ === 'radio' || f.typ === 'select' || f.typ === 'multi';

/**
 * **Das Feld im Formular durch `feld` ersetzen** – an seinem Platz. Die Stelle unter oder über dem Kasten
 * (`unterKasten`) und in der Mischung (`rang`, G2) kommt immer vom Feld, das schon im Formular steht, nicht von `feld`: Ein Entwurf hält die Marke vom
 * Zeitpunkt, an dem das Feld gewählt wurde. Wurde es seither verschoben, schriebe das Speichern des Entwurfs sie
 * zurück, und der Kasten spränge (A2-4). Ein neues Feld (noch nicht im Formular) trägt seine Marke selbst.
 */
export const ersetzeFeld = (fo: Formular, feld: Feld): Formular => {
  const ersetze = (liste: Feld[]) =>
    liste.map((f) => {
      if (f.id !== feld.id) return f;
      const { unterKasten: _u, rang: _r, ...rest } = feld;
      return {
        ...rest,
        ...(f.unterKasten ? { unterKasten: true as const } : {}),
        ...(f.rang === undefined ? {} : { rang: f.rang }),
      };
    });
  return { anmeldung: ersetze(fo.anmeldung), person: ersetze(fo.person) };
};

/** Name, E-Mail, Datenschutz, Preisbereich: gehören immer dazu – nicht zu bearbeiten oder zu entfernen. */
export const istFest = (f: Feld) => f.art === 'fest' || f.art === 'preis';

/**
 * **Darf die Frage im Baukasten entfernt werden?** Die EINE Regel für das ✕ an der Frage und den Papierkorb im
 * Werkzeug (A1): fest sind Name, E-Mail, Datenschutz und der Preisbereich. Hat eine Frage schon Antworten, wird sie
 * beim Entfernen ausgeblendet statt gelöscht (`feldEntfernen`) – das sperrt nichts.
 */
export const darfEntfernen = (f: Feld) => !istFest(f);

/** Wie lange eine Frage nach einem Tipp auf „Schon im Formular“ hervorgehoben bleibt (A1). */
export const HERVOR_MS = 1600;

/** Setzt `inert`: Die Felder im Baukasten zeigen nur, wie es aussieht – Klicks gehen an die Hülle. */
export const inert = (el: HTMLElement | null) => el?.setAttribute('inert', '');
