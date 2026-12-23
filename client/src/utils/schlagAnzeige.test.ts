import { describe, expect, it } from 'vitest';
import { schlagMelden, schlagStand } from './schlagAnzeige';

const schlag = (nr: number) => ({ nr, imTakt: nr % 4, schlaege: 4, vor: false });

describe('schlagAnzeige – nie öfter als dreimal je Sekunde blitzen', () => {
  it('über 180 bpm blitzt nur jeder zweite Schlag, nach einem Neustart gilt der Mindestabstand', () => {
    schlagMelden(schlag(0), 200, 10_000);
    expect(schlagStand()?.blitz).toBe(true);
    schlagMelden(schlag(1), 200, 10_300);
    expect(schlagStand()?.blitz).toBe(false);
    // Neustart: wieder Schlag 0, aber viel zu früh nach dem letzten Blitz.
    schlagMelden(null);
    schlagMelden(schlag(0), 120, 10_100);
    expect(schlagStand()?.blitz).toBe(false);
    schlagMelden(schlag(1), 120, 10_600);
    expect(schlagStand()?.blitz).toBe(true);
  });

  it('`null` räumt die Anzeige', () => {
    schlagMelden(null);
    expect(schlagStand()).toBeNull();
  });
});
