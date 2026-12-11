import { erweiterungStarten } from '@ui/erweiterung/starten';
import { App } from './App';
import './main.scss';

/**
 * Start von „Anmelden“ (Paket L der Anmeldungen, L1). Die Seite läuft nur als ChurchTools-Erweiterung.
 * Was jede Erweiterung beim Start tut, steht in `ui/erweiterung/starten.tsx` (#845).
 */
void erweiterungStarten({
  App,
  // Die Seite liest nur, was jede angemeldete Person lesen darf. Fehlt das Recht, sie zu öffnen, sperrt ChurchTools die
  // Erweiterung schon vorher – dieser Text gilt für alles, was dennoch verweigert wird.
  keinRecht:
    'ChurchTools erlaubt dir das nicht. Frag die Verantwortlichen deiner Gemeinde nach dem passenden Recht.',
  demo: import.meta.env.DEV ? () => import('./demo') : undefined,
});
