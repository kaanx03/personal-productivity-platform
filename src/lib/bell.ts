/**
 * The bell a meditation begins and ends with, made here (Web Audio) rather than kept as a
 * recording: a struck bowl is a few sine waves, not quite in tune with each other, the high
 * ones gone first.
 */

/** Each partial: its place over the lowest, how loud, and how long it rings (seconds). */
const PARTIALS = [
  [1, 0.5, 6],
  [2.71, 0.26, 4],
  [5.18, 0.1, 2.2],
  [8.2, 0.04, 1.1],
] as const;
const LOWEST_HZ = 220;
const LOUDNESS = 0.32;
const RINGS_FOR_S = 6.5;

let audio: AudioContext | null = null;
let quiet: ReturnType<typeof setTimeout> | undefined;

/**
 * Rings once. The first ring must come from a press (Begin, or the bell's own switch): a
 * browser lets a page make sound only after one, and from then on lets it ring by itself.
 * The audio is put to sleep once the ring has died away, so an app left open in the tray
 * does not hold the computer awake.
 */
export function ringBell(): void {
  try {
    audio ??= new AudioContext();
    const ctx = audio;
    void ctx.resume().catch(() => undefined);
    const at = ctx.currentTime + 0.03;
    for (const [ratio, gain, seconds] of PARTIALS) {
      const tone = ctx.createOscillator();
      const level = ctx.createGain();
      tone.frequency.value = LOWEST_HZ * ratio;
      level.gain.setValueAtTime(0.0001, at);
      level.gain.exponentialRampToValueAtTime(gain * LOUDNESS, at + 0.012);
      level.gain.exponentialRampToValueAtTime(0.0001, at + seconds);
      tone.connect(level).connect(ctx.destination);
      tone.start(at);
      tone.stop(at + seconds);
    }
    clearTimeout(quiet);
    quiet = setTimeout(() => void ctx.suspend().catch(() => undefined), RINGS_FOR_S * 1000);
  } catch {
    // No audio here: the screen says it as well.
  }
}
