// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { DEFAULT_SITE_CONFIG } from '@shared/types/index';
import { ApiError } from '../services/api';
import { Login } from './Login';

/** #1373: Die Erklärung zur Zwei-Faktor-Anmeldung (403) muss auf dem Anmeldebildschirm ankommen. */
afterEach(cleanup);

describe('Login – Meldung des Servers', () => {
  it('zeigt den Text eines 403 und lässt erneut anmelden', async () => {
    const text = 'Deine Gemeinde verlangt eine Zwei-Faktor-Anmeldung.';
    const onLogin = vi.fn().mockRejectedValue(new ApiError(403, text));
    render(<Login onLogin={onLogin} site={DEFAULT_SITE_CONFIG} theme="light" />);
    fireEvent.click(screen.getByRole('button', { name: 'Anmelden' }));
    expect(await screen.findByText(text)).toBeTruthy();
    expect(screen.getByRole<HTMLButtonElement>('button', { name: 'Anmelden' }).disabled).toBe(
      false,
    );
  });
});
