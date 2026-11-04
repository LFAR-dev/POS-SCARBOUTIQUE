// Sonidos elegantes generados con Web Audio API (sin archivos externos)

let audioContext: AudioContext | null = null;

function getContext(): AudioContext | null {
  if (typeof window === "undefined") return null;
  if (!audioContext) {
    audioContext = new (window.AudioContext || (window as any).webkitAudioContext)();
  }
  return audioContext;
}

function playTone(
  frequency: number,
  startTime: number,
  duration: number,
  volume = 0.15,
  type: OscillatorType = "sine"
) {
  const ctx = getContext();
  if (!ctx) return;

  const osc = ctx.createOscillator();
  const gain = ctx.createGain();

  osc.type = type;
  osc.frequency.setValueAtTime(frequency, ctx.currentTime + startTime);

  gain.gain.setValueAtTime(0, ctx.currentTime + startTime);
  gain.gain.linearRampToValueAtTime(volume, ctx.currentTime + startTime + 0.01);
  gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + startTime + duration);

  osc.connect(gain);
  gain.connect(ctx.destination);

  osc.start(ctx.currentTime + startTime);
  osc.stop(ctx.currentTime + startTime + duration);
}

export function playScanSound() {
  const ctx = getContext();
  if (!ctx) return;
  if (ctx.state === "suspended") ctx.resume();

  // Dos notas ascendentes cortas y suaves (do - mi)
  playTone(523.25, 0, 0.08, 0.12, "sine");
  playTone(659.25, 0.07, 0.12, 0.1, "sine");
}

export function playSaleSound() {
  const ctx = getContext();
  if (!ctx) return;
  if (ctx.state === "suspended") ctx.resume();

  // Acorde ascendente (do - mi - sol - do agudo)
  playTone(523.25, 0, 0.15, 0.12, "sine");
  playTone(659.25, 0.1, 0.15, 0.12, "sine");
  playTone(783.99, 0.2, 0.15, 0.12, "sine");
  playTone(1046.5, 0.3, 0.35, 0.14, "sine");
}

export function playErrorSound() {
  const ctx = getContext();
  if (!ctx) return;
  if (ctx.state === "suspended") ctx.resume();

  playTone(330, 0, 0.12, 0.1, "triangle");
  playTone(247, 0.1, 0.18, 0.1, "triangle");
}
