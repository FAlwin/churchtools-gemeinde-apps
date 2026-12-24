/**
 * **Der eine Ton-Ausgang des Klicks.** iOS lässt Ton nur zu, wenn eine Berührung oder ein Tastendruck ihn geweckt hat.
 * „Beim Weiterblättern starten“ beginnt aber erst nach kurzer Ruhe, also außerhalb der Berührung – ein dort frisch
 * erzeugter Ausgang bliebe stumm. Darum wird er bei der Berührung selbst geweckt (`tonWecken`) und über die Läufe
 * hinweg behalten. Ist er angehalten, steht auch seine Uhr: Der Takt selbst läuft deshalb nie auf ihr (`useMetronome`).
 */
let ctx: AudioContext | null = null;

/** Nur aus einer Berührung, einem Klick oder Tastendruck heraus rufen. */
export function tonWecken(): void {
  const Ctx =
    window.AudioContext ??
    (window as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!Ctx) return; // kein Web-Audio → der Takt ist trotzdem zu sehen
  try {
    ctx ??= new Ctx();
    // Auch „interrupted“ (iOS nach einem Anruf) gehört geweckt – alles außer „running“.
    if (ctx.state !== 'running') void Promise.resolve(ctx.resume()).catch(() => undefined);
  } catch {
    ctx = null;
  }
}

/** Der Ausgang, wenn er wirklich läuft – sonst `null`. */
export function tonAusgang(): AudioContext | null {
  return ctx?.state === 'running' ? ctx : null;
}

/** So lange vor der ersten Eins muss ein hörbarer Lauf beginnen, damit sie nicht abgeschnitten wird. */
export function tonVorlaufMs(): number {
  const a = tonAusgang();
  if (!a) return 250; // wird gerade erst geweckt
  // Funk-Kopfhörer hinken hinterher; mehr als eine Viertelsekunde wartet niemand gern auf die Eins.
  return 60 + Math.min(250, (a.outputLatency || 0) * 1000);
}

/** Schließen, sobald niemand mehr Ton braucht: Ein offener Ausgang hält die Audio-Einheit wach und kostet Strom. */
export function tonSchliessen(): void {
  const alt = ctx;
  ctx = null;
  if (alt) void Promise.resolve(alt.close()).catch(() => undefined);
}
