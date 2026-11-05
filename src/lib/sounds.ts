// Sonidos tipo Apple/Mercado Libre - elegantes, sutiles, sin archivos externos

let audioContext: AudioContext | null = null;

function getContext(): AudioContext | null {
  if (typeof window === "undefined") return null;
  if (!audioContext) {
    audioContext = new (window.AudioContext || (window as any).webkitAudioContext)();
  }
  if (audioContext.state === "suspended") {
    audioContext.resume().catch(() => {});
  }
  return audioContext;
}

// Envolvente suave tipo Apple (ataque rápido + decay suave)
function playNote(
  frequency: number,
  startDelay: number,
  duration: number,
  volume: number,
  type: OscillatorType = "sine"
) {
  const ctx = getContext();
  if (!ctx) return;

  const t0 = ctx.currentTime + startDelay;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();

  osc.type = type;
  osc.frequency.setValueAtTime(frequency, t0);

  // Envolvente natural: rápido ataque, decay exponencial
  gain.gain.setValueAtTime(0, t0);
  gain.gain.linearRampToValueAtTime(volume, t0 + 0.008);
  gain.gain.exponentialRampToValueAtTime(volume * 0.6, t0 + duration * 0.3);
  gain.gain.exponentialRampToValueAtTime(0.001, t0 + duration);

  osc.connect(gain);
  gain.connect(ctx.destination);

  osc.start(t0);
  osc.stop(t0 + duration);
}

// Vibración suave (funciona en iOS si el dispositivo lo permite)
function vibrate(pattern: number | number[]) {
  if (typeof navigator !== "undefined" && "vibrate" in navigator) {
    try {
      navigator.vibrate(pattern);
    } catch {}
  }
}

/** Escaneo / tap: sonido corto y brillante (do agudo + mi) */
export function playScanSound() {
  playNote(880, 0, 0.06, 0.1, "sine");
  playNote(1174.66, 0.05, 0.08, 0.08, "sine");
  vibrate(15);
}

/** Agregar al carrito: tap más suave */
export function playTapSound() {
  playNote(1046.5, 0, 0.05, 0.08, "sine");
  vibrate(10);
}

/** Cobro exitoso: chime tipo Apple Pay / Mercado Libre */
export function playSaleSound() {
  // Acorde ascendente suave + brillo final
  playNote(523.25, 0, 0.25, 0.1, "sine"); // Do5
  playNote(659.25, 0.08, 0.25, 0.1, "sine"); // Mi5
  playNote(783.99, 0.16, 0.3, 0.12, "sine"); // Sol5
  playNote(1046.5, 0.28, 0.4, 0.1, "sine"); // Do6

  // Un segundo tono armónico para el "brillo" premium
  setTimeout(() => {
    playNote(1318.51, 0, 0.4, 0.06, "triangle"); // Mi6
    playNote(1567.98, 0.05, 0.35, 0.04, "triangle"); // Sol6
  }, 250);

  vibrate([20, 30, 20]);
}

/** Error: dos notas descendentes, discretas */
export function playErrorSound() {
  playNote(392, 0, 0.12, 0.08, "triangle");
  playNote(261.63, 0.1, 0.2, 0.08, "triangle");
  vibrate([30, 20, 30]);
}

/** Abrir modal / cambio de pantalla: tick sutil */
export function playModalOpenSound() {
  playNote(659.25, 0, 0.05, 0.06, "sine");
}

/** Cerrar modal: tick más grave */
export function playModalCloseSound() {
  playNote(392, 0, 0.06, 0.05, "sine");
}

/** Desbloquear audio (llamar en el primer toque del usuario, requerido por iOS) */
export function unlockAudio() {
  const ctx = getContext();
  if (ctx && ctx.state === "suspended") {
    ctx.resume().catch(() => {});
  }
}
