// Zero-asset gentle Web Audio chimes, muted by default for desktop calm.
import type { ReactionEventKind } from "../engine/types.ts";

let audioCtx: AudioContext | null = null;
let enabled = false;

function getCtx(): AudioContext | null {
  if (!enabled || typeof window === "undefined") return null;
  if (!audioCtx) {
    const Ctor =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!Ctor) return null;
    audioCtx = new Ctor();
  }
  if (audioCtx.state === "suspended") {
    void audioCtx.resume().catch(() => undefined);
  }
  return audioCtx;
}

export function setSoundEnabled(next: boolean): void {
  enabled = next;
  if (next) {
    getCtx();
  }
}

export function isSoundEnabled(): boolean {
  return enabled;
}

export function playReactionChime(kind: ReactionEventKind): void {
  const ctx = getCtx();
  if (!ctx) return;
  const now = ctx.currentTime;

  const tone = (freq: number, endFreq: number, dur: number, vol: number, type: OscillatorType, delay = 0) => {
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, now + delay);
    if (endFreq !== freq) {
      osc.frequency.exponentialRampToValueAtTime(endFreq, now + delay + dur);
    }
    gain.gain.setValueAtTime(0.0001, now + delay);
    gain.gain.linearRampToValueAtTime(vol, now + delay + 0.015);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + delay + dur);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now + delay);
    osc.stop(now + delay + dur + 0.02);
  };

  switch (kind) {
    case "ignite":
    case "wildfire":
      tone(240, 140, 0.24, 0.03, "triangle");
      break;
    case "vine_burst":
      tone(523.25, 659.25, 0.28, 0.035, "sine");
      tone(783.99, 1046.5, 0.36, 0.024, "sine", 0.06);
      break;
    case "steam":
    case "melt":
      tone(380, 560, 0.22, 0.022, "sine");
      break;
    case "freeze":
    case "cool":
    case "wisp_chill":
      tone(880, 1174.66, 0.25, 0.022, "sine");
      break;
    case "wall_up":
      tone(165, 220, 0.18, 0.035, "triangle");
      break;
    case "wall_down":
      tone(220, 130, 0.18, 0.025, "triangle");
      break;
    case "vine_sprout":
      tone(440, 587.33, 0.18, 0.022, "sine");
      break;
    case "restore":
      tone(523.25, 523.25, 0.32, 0.02, "sine");
      tone(659.25, 659.25, 0.38, 0.018, "sine", 0.07);
      break;
    case "puzzle_solved":
      tone(523.25, 523.25, 0.45, 0.038, "sine", 0);
      tone(659.25, 659.25, 0.5, 0.032, "sine", 0.11);
      tone(783.99, 783.99, 0.65, 0.03, "sine", 0.22);
      tone(1046.5, 1046.5, 0.85, 0.022, "sine", 0.34);
      break;
    default:
      break;
  }
}
