import { useState, type MouseEvent } from 'react';
import { Icon } from '@ui/icons/icons';
import type { OeffentlicheEinstellungen } from '@shared/anmeldung/formular';
import { hinweisZu } from './hinweise';
import k from './Baukasten.module.scss';

/**
 * **Das kleine ⓘ „Woher kommt das?“** (Entwurf v5, 14.10.2026) – aus `Baukasten.tsx` herausgelöst (G2). `wo` ist die
 * Feld-ID oder der Bereich, die Texte stehen in `hinweise.ts`. Es ist höchstens eins aufgeklappt.
 */
export function useHinweise(wer: OeffentlicheEinstellungen['wer']) {
  /** Welches ⓘ gerade aufgeklappt ist (Feld-ID oder Bereich). */
  const [offen, setOffen] = useState<string | null>(null);
  const hinweisUmschalten = (wo: string) => setOffen((alt) => (alt === wo ? null : wo));

  const hinweisKnopf = (wo: string) =>
    hinweisZu(wo, wer) ? (
      <button
        type="button"
        className={k.info}
        data-hinweis={wo}
        aria-label="Woher kommt das?"
        aria-expanded={offen === wo}
        onClick={(ev) => {
          ev.stopPropagation();
          ev.preventDefault();
          hinweisUmschalten(wo);
        }}
      >
        <Icon name="info" size={16} />
      </button>
    ) : null;

  const hinweisKasten = (wo: string) => {
    const text = offen === wo ? hinweisZu(wo, wer) : null;
    return text ? (
      <p className={k.hinweisKasten} role="note">
        {text}
      </p>
    ) : null;
  };

  return { hinweisUmschalten, hinweisKnopf, hinweisKasten };
}

/**
 * Wurde auf ein ⓘ in einem Feld getippt? Der Inhalt eines Felds ist `inert` – der Tipp landet bei der Hülle,
 * also wird das ⓘ an der Stelle gesucht.
 */
export function hinweisUnter(ev: MouseEvent<HTMLElement>): string | null {
  const direkt = (ev.target as HTMLElement).closest<HTMLElement>('[data-hinweis]');
  if (direkt) return direkt.dataset.hinweis ?? null;
  for (const el of ev.currentTarget.querySelectorAll<HTMLElement>('[data-hinweis]')) {
    const r = el.getBoundingClientRect();
    const x = ev.clientX;
    const y = ev.clientY;
    if (r.width && x >= r.left - 4 && x <= r.right + 4 && y >= r.top - 4 && y <= r.bottom + 4)
      return el.dataset.hinweis ?? null;
  }
  return null;
}
