import { afterEach, beforeEach, vi } from 'vitest';
import { liveFaelle } from '@shared/live/faelle.testutil';
import { LiveGegenstelle } from '@shared/live/gegenstelle.testutil';
import { _bremseLoesen, _vergissCsrf } from './ctRuntime';
import { liveSchalten, liveStand, liveTermin } from './liveMitschalten';

/** Der Browser-Anschluss (Erweiterung) gegen dieselben Fälle wie der Server (`liveController.test.ts`). */
vi.mock('./modus', async (original) => ({
  ...(await original<typeof import('./modus')>()),
  istExtension: true,
  erweiterungsKuerzel: () => 'musik-app',
}));

beforeEach(() => {
  _vergissCsrf();
  _bremseLoesen();
  vi.stubGlobal('window', { settings: { base_url: 'https://ct.test/' } });
});
afterEach(() => vi.unstubAllGlobals());

liveFaelle('Erweiterung', () => {
  const ct = new LiveGegenstelle();
  vi.stubGlobal('fetch', ct.fetch);
  return { ct, dienst: { termin: liveTermin, stand: liveStand, schalten: liveSchalten } };
});
