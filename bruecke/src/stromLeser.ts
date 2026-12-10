/**
 * Zerlegt den Strom von `POST /v1/status/updates` (ProPresenter): JSON-Meldungen, durch Zeilenumbrüche getrennt, in
 * beliebigen Stücken. Nur vollständige Zeilen werden gelesen; eine Meldung über mehrere Zeilen wird gesammelt, bis sie
 * sich lesen lässt. Aus dem Prototyp (A17-0), dort gemessen.
 */
export const SAMMEL_GRENZE = 1_000_000;

export class StromLeser {
  private puffer = '';
  private sammel = '';

  constructor(private readonly melde: (meldung: unknown) => void) {}

  schiebe(stueck: string): void {
    this.puffer += stueck;
    let i: number;
    while ((i = this.puffer.indexOf('\n')) >= 0) {
      this.sammel += this.puffer.slice(0, i + 1);
      this.puffer = this.puffer.slice(i + 1);
      const t = this.sammel.trim();
      if (!t) {
        this.sammel = '';
        continue;
      }
      let m: unknown;
      try {
        m = JSON.parse(t);
      } catch {
        // Noch nicht vollständig – weiter sammeln, aber nie unbegrenzt.
        if (this.sammel.length > SAMMEL_GRENZE) this.sammel = '';
        continue;
      }
      this.sammel = '';
      this.melde(m);
    }
  }
}
