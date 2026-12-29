// Wallpaper Engine Web Wallpaper integration, pure property parser, and pause/throttle loop controller.
import type { LocaleId, ModeId, ThemeId } from "./engine/types.ts";

export interface WallpaperConfig {
  locale: LocaleId;
  mode: ModeId;
  theme: ThemeId;
  fpsLimit: number;
  idleThrottle: boolean;
  showClock: boolean;
  showHud: boolean;
  particles: boolean;
  sound: boolean;
  schemecolor: string;
}

export const DEFAULT_CONFIG: WallpaperConfig = {
  locale: "zh-TW",
  mode: "ambient",
  theme: "frostfire",
  fpsLimit: 30,
  idleThrottle: true,
  showClock: true,
  showHud: true,
  particles: true,
  sound: false,
  schemecolor: "0.07 0.10 0.18",
};

export const PROPERTY_KEYS: readonly (keyof WallpaperConfig)[] = [
  "locale",
  "mode",
  "theme",
  "fpsLimit",
  "idleThrottle",
  "showClock",
  "showHud",
  "particles",
  "sound",
  "schemecolor",
];

export interface RawWallpaperProperty {
  value?: unknown;
}

export type RawWallpaperProperties = Partial<Record<string, RawWallpaperProperty>>;

const VALID_LOCALES = new Set<LocaleId>(["zh-TW", "zh-CN", "en", "ja"]);
const VALID_MODES = new Set<ModeId>(["sandbox", "puzzle", "ambient"]);
const VALID_THEMES = new Set<ThemeId>(["frostfire", "starmark", "glacial"]);

function clampNumber(val: number, min: number, max: number): number {
  if (!Number.isFinite(val)) return min;
  return Math.max(min, Math.min(max, Math.round(val)));
}

function isValidSchemeColor(raw: string): boolean {
  const parts = raw.trim().split(/\s+/);
  if (parts.length !== 3) return false;
  return parts.every((p) => {
    const n = Number(p);
    return Number.isFinite(n) && n >= 0 && n <= 1;
  });
}

/** Pure parser for Wallpaper Engine user properties so it can be unit-tested in Node. */
export function parseUserProperties(
  props: RawWallpaperProperties | null | undefined,
  current: WallpaperConfig = DEFAULT_CONFIG,
): WallpaperConfig {
  if (!props || typeof props !== "object") {
    return { ...current };
  }

  const next: WallpaperConfig = { ...current };

  if (props.locale && typeof props.locale.value === "string") {
    const v = props.locale.value as LocaleId;
    if (VALID_LOCALES.has(v)) next.locale = v;
  }
  if (props.mode && typeof props.mode.value === "string") {
    const v = props.mode.value as ModeId;
    if (VALID_MODES.has(v)) next.mode = v;
  }
  if (props.theme && typeof props.theme.value === "string") {
    const v = props.theme.value as ThemeId;
    if (VALID_THEMES.has(v)) next.theme = v;
  }
  if (props.fpsLimit && typeof props.fpsLimit.value === "number") {
    next.fpsLimit = clampNumber(props.fpsLimit.value, 15, 60);
  }
  if (props.idleThrottle && typeof props.idleThrottle.value === "boolean") {
    next.idleThrottle = props.idleThrottle.value;
  }
  if (props.showClock && typeof props.showClock.value === "boolean") {
    next.showClock = props.showClock.value;
  }
  if (props.showHud && typeof props.showHud.value === "boolean") {
    next.showHud = props.showHud.value;
  }
  if (props.particles && typeof props.particles.value === "boolean") {
    next.particles = props.particles.value;
  }
  if (props.sound && typeof props.sound.value === "boolean") {
    next.sound = props.sound.value;
  }
  if (props.schemecolor && typeof props.schemecolor.value === "string") {
    if (isValidSchemeColor(props.schemecolor.value)) {
      next.schemecolor = props.schemecolor.value.trim();
    }
  }

  return next;
}

export interface RawGeneralProperties {
  fps?: unknown;
  [key: string]: unknown;
}

/** Pure parser for Wallpaper Engine general properties (host FPS cap). */
export function parseGeneralProperties(
  props: RawGeneralProperties | null | undefined,
  currentHostFps: number | null = null,
): number | null {
  if (!props || typeof props !== "object") {
    return currentHostFps;
  }
  if (typeof props.fps !== "number" || !Number.isFinite(props.fps) || props.fps <= 0) {
    return currentHostFps;
  }
  return clampNumber(props.fps, 1, 240);
}

export function schemeColorToRgb(raw: string): [number, number, number] {
  if (!isValidSchemeColor(raw)) return [18, 26, 46];
  const [r, g, b] = raw.trim().split(/\s+/).map(Number);
  return [Math.round(r * 255), Math.round(g * 255), Math.round(b * 255)];
}

export const IDLE_DELAY_MS = 10_000;
export const IDLE_FPS_CAP = 15;

export interface FrameScheduler {
  requestFrame: (cb: (nowMs: number) => void) => number;
  cancelFrame: (id: number) => void;
  now: () => number;
}

export interface LoopControllerOptions {
  scheduler?: FrameScheduler;
  getFpsLimit: () => number;
  getHostFpsLimit?: () => number | null;
  getIdleThrottle: () => boolean;
  onTick: (dtSeconds: number, effectiveFps: number) => void;
}

/**
 * Low-CPU render loop controller supporting Wallpaper Engine setPaused(true)
 * with immediate cancelAnimationFrame, host FPS cap, and automatic 15 FPS idle throttling after 10s.
 */
export class FrameLoopController {
  private readonly scheduler: FrameScheduler;
  private readonly getFpsLimit: () => number;
  private readonly getHostFpsLimit?: () => number | null;
  private readonly getIdleThrottle: () => boolean;
  private readonly onTick: (dtSeconds: number, effectiveFps: number) => void;
  private rafId: number | null = null;
  private paused = false;
  private lastFrameMs = 0;
  private lastActivityMs = 0;

  constructor(opts: LoopControllerOptions) {
    this.scheduler = opts.scheduler ?? {
      requestFrame: (cb) => window.requestAnimationFrame(cb),
      cancelFrame: (id) => window.cancelAnimationFrame(id),
      now: () => performance.now(),
    };
    this.getFpsLimit = opts.getFpsLimit;
    this.getHostFpsLimit = opts.getHostFpsLimit;
    this.getIdleThrottle = opts.getIdleThrottle;
    this.onTick = opts.onTick;
    this.lastActivityMs = this.scheduler.now();
  }

  public start(): void {
    if (this.paused || this.rafId !== null) return;
    this.lastFrameMs = this.scheduler.now();
    this.lastActivityMs = this.lastFrameMs;
    this.rafId = this.scheduler.requestFrame(this.step);
  }

  public stop(): void {
    if (this.rafId !== null) {
      this.scheduler.cancelFrame(this.rafId);
      this.rafId = null;
    }
  }

  public setPaused(nextPaused: boolean): void {
    if (this.paused === nextPaused) return;
    this.paused = nextPaused;
    if (nextPaused) {
      this.stop();
    } else {
      this.lastFrameMs = this.scheduler.now();
      this.rafId = this.scheduler.requestFrame(this.step);
    }
  }

  public isPaused(): boolean {
    return this.paused;
  }

  public isRunning(): boolean {
    return this.rafId !== null;
  }

  public notifyActivity(): void {
    this.lastActivityMs = this.scheduler.now();
  }

  public getEffectiveFps(nowMs: number = this.scheduler.now()): number {
    const projectCap = Math.max(IDLE_FPS_CAP, Math.min(60, this.getFpsLimit()));
    const rawHostCap = this.getHostFpsLimit?.();
    const hostCap =
      rawHostCap !== null && rawHostCap !== undefined && Number.isFinite(rawHostCap) && rawHostCap > 0
        ? Math.max(1, rawHostCap)
        : Infinity;
    const activeCap = Math.min(projectCap, hostCap);
    if (!this.getIdleThrottle()) return activeCap;
    return nowMs - this.lastActivityMs >= IDLE_DELAY_MS ? Math.min(activeCap, IDLE_FPS_CAP) : activeCap;
  }

  private readonly step = (nowMs: number): void => {
    this.rafId = null;
    if (this.paused) return;

    const effectiveFps = this.getEffectiveFps(nowMs);
    const minIntervalMs = 1000 / effectiveFps;
    const elapsedMs = nowMs - this.lastFrameMs;

    if (elapsedMs >= minIntervalMs - 1) {
      const dtSeconds = Math.min(0.25, Math.max(0.001, elapsedMs / 1000));
      this.lastFrameMs = nowMs;
      this.onTick(dtSeconds, effectiveFps);
    }

    if (!this.paused) {
      this.rafId = this.scheduler.requestFrame(this.step);
    }
  };
}

declare global {
  interface Window {
    wallpaperPropertyListener?: {
      applyUserProperties?: (props: RawWallpaperProperties) => void;
      applyGeneralProperties?: (props: RawGeneralProperties) => void;
      setPaused?: (paused: boolean) => void;
    };
  }
}

export function registerWallpaperListener(handlers: {
  onProperties: (props: RawWallpaperProperties) => void;
  onGeneralProperties?: (props: RawGeneralProperties) => void;
  onPaused: (paused: boolean) => void;
}): void {
  if (typeof window === "undefined") return;
  window.wallpaperPropertyListener = {
    applyUserProperties(props: RawWallpaperProperties) {
      handlers.onProperties(props);
    },
    applyGeneralProperties(props: RawGeneralProperties) {
      handlers.onGeneralProperties?.(props);
    },
    setPaused(paused: boolean) {
      handlers.onPaused(Boolean(paused));
    },
  };
}
