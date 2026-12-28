import { useState } from 'react';
import { DEFAULT_SITE_CONFIG } from '@shared/types/index';
import { useEinstellungenSeite } from '../hooks/useEinstellungenSeite';
import { useSiteConfig } from '../hooks/useSiteConfig';
import { Settings } from '../pages/Settings';
import type { ThemePref } from '../types';
import { demoCt, type DemoFall } from './demoEinrichtungCt';

/**
 * Einrichtung ohne ChurchTools ansehen (ER-5a) – nur im Erweiterungs-Modus:
 * `npx vite --mode extension` in `client/`, dann `…/ccm/musik-app/?demo=einrichtung&fall=neu` (Fälle: `demoEinrichtungCt.ts`).
 */
const params = new URLSearchParams(window.location.search);
window.settings = { base_url: `${window.location.origin}/` };
// Sonst gibt ChurchTools der App ihre Höhe (`.ct-extension #root`, `_grundregeln.scss`).
document.body.style.height = '100vh';
demoCt((params.get('fall') ?? 'neu') as DemoFall);

export function DemoEinrichtung() {
  const { data, dataUpdatedAt } = useSiteConfig();
  const seite = useEinstellungenSeite();
  const [pref, setPref] = useState<ThemePref>('system');
  // Höhe und Aufteilung wie in `App` (dort stehen noch die Reiter darüber oder darunter).
  return (
    <div style={{ height: '100%', display: 'flex', flexDirection: 'column', position: 'relative' }}>
      <Settings
        site={data ?? DEFAULT_SITE_CONFIG}
        siteGeladen={dataUpdatedAt > 0}
        theme="light"
        themePref={pref}
        setThemePref={setPref}
        wakePref={false}
        onToggleWake={() => {}}
        isAdmin
        userName="Helene Wiebe"
        onLogout={() => {}}
        onReplayIntro={() => {}}
        seite={seite}
      />
    </div>
  );
}
