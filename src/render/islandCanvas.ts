// Serene, low-CPU 2.5D floating hex island diorama renderer (HTML5 Canvas 2D).
import { getActivePuzzle } from "../engine/engine.ts";
import { ISLAND_COORDS, axialToFlat, hexKey } from "../engine/hex.ts";
import { hashCoords, nextRand } from "../engine/rng.ts";
import type {
  BrushKind,
  ReactionEvent,
  ThemeId,
  TileState,
  WispState,
  WorldState,
} from "../engine/types.ts";
import { schemeColorToRgb } from "../wallpaperApi.ts";
import { THEME_PALETTES, type ThemePalette } from "./themes.ts";

interface Star {
  x: number;
  y: number;
  r: number;
  phase: number;
  speed: number;
  alpha: number;
}

interface AmbientMote {
  x: number;
  y: number;
  vx: number;
  vy: number;
  r: number;
  phase: number;
  kind: "ember" | "snow" | "star";
}

interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  maxLife: number;
  size: number;
  color: string;
  glow: boolean;
}

interface RingVfx {
  q: number;
  r: number;
  elev: number;
  life: number;
  maxLife: number;
  maxScale: number;
  color: string;
  lineWidth: number;
}

interface TrailPoint {
  x: number;
  y: number;
  life: number;
}

const BRUSH_COLORS: Record<BrushKind, string> = {
  fire: "#ff9b5c",
  frost: "#88e6ff",
  wall: "#d4dce8",
  vine: "#66e8a4",
  restore: "#f4dc96",
};

const SQUASH_Y = 0.56;
const ELEV_STEP_RATIO = 0.34;
const BASE_DEPTH_RATIO = 0.42;

function mixHexAndRgb(hex: string, rgb: [number, number, number], amount: number): string {
  const clean = hex.replace("#", "");
  const r0 = parseInt(clean.slice(0, 2), 16);
  const g0 = parseInt(clean.slice(2, 4), 16);
  const b0 = parseInt(clean.slice(4, 6), 16);
  const r = Math.round(r0 + (rgb[0] - r0) * amount);
  const g = Math.round(g0 + (rgb[1] - g0) * amount);
  const b = Math.round(b0 + (rgb[2] - b0) * amount);
  return `rgb(${r}, ${g}, ${b})`;
}

export class IslandRenderer {
  private readonly canvas: HTMLCanvasElement;
  private readonly ctx: CanvasRenderingContext2D;
  private width = 1280;
  private height = 720;
  private dpr = 1;
  private hexR = 46;
  private originX = 640;
  private originY = 360;

  private hoverKey: string | null = null;
  private pointerNormX = 0;
  private pointerNormY = 0;
  private smoothTiltX = 0;
  private smoothTiltY = 0;

  private readonly displayElev = new Map<string, number>();
  private readonly stars: Star[] = [];
  private readonly motes: AmbientMote[] = [];
  private readonly particles: Particle[] = [];
  private readonly rings: RingVfx[] = [];
  private readonly wispTrails: Record<"fire" | "frost", TrailPoint[]> = {
    fire: [],
    frost: [],
  };
  private vfxRng = 0x20261228;
  private skyCacheKey = "";
  private skyCanvas: HTMLCanvasElement | null = null;

  constructor(canvas: HTMLCanvasElement) {
    this.canvas = canvas;
    const ctx = canvas.getContext("2d", { alpha: false });
    if (!ctx) {
      throw new Error("Could not initialize 2D canvas context");
    }
    this.ctx = ctx;
    this.initStarsAndMotes();
    this.resize(window.innerWidth, window.innerHeight);
  }

  private rand(): number {
    const res = nextRand(this.vfxRng);
    this.vfxRng = res.nextState;
    return res.value;
  }

  private initStarsAndMotes(): void {
    let s = 0x77ab123;
    const next = () => {
      const r = nextRand(s);
      s = r.nextState;
      return r.value;
    };

    for (let i = 0; i < 96; i++) {
      this.stars.push({
        x: next(),
        y: next(),
        r: 0.65 + next() * 1.45,
        phase: next() * Math.PI * 2,
        speed: 0.35 + next() * 0.9,
        alpha: 0.25 + next() * 0.65,
      });
    }

    for (let i = 0; i < 34; i++) {
      const pick = next();
      this.motes.push({
        x: next(),
        y: next(),
        vx: (next() - 0.5) * 0.012,
        vy: pick < 0.4 ? -0.018 - next() * 0.015 : 0.008 + next() * 0.014,
        r: 1.2 + next() * 2.2,
        phase: next() * Math.PI * 2,
        kind: pick < 0.35 ? "ember" : pick < 0.72 ? "snow" : "star",
      });
    }
  }

  public resize(width: number, height: number): void {
    this.width = Math.max(320, Math.round(width));
    this.height = Math.max(240, Math.round(height));
    this.dpr = Math.min(window.devicePixelRatio || 1, 2);
    this.canvas.width = Math.round(this.width * this.dpr);
    this.canvas.height = Math.round(this.height * this.dpr);
    this.canvas.style.width = `${this.width}px`;
    this.canvas.style.height = `${this.height}px`;

    // Leave generous breathing room around edges for desktop icons.
    const minDim = Math.min(this.width * 0.76, this.height * 0.88);
    this.hexR = Math.max(24, Math.min(62, minDim / 11.4));
    this.originX = this.width * 0.5;
    this.originY = this.height * 0.47;
    this.skyCacheKey = "";
  }

  public setPointer(clientX: number, clientY: number): void {
    const nx = (clientX / Math.max(1, this.width)) * 2 - 1;
    const ny = (clientY / Math.max(1, this.height)) * 2 - 1;
    this.pointerNormX = Math.max(-1, Math.min(1, nx));
    this.pointerNormY = Math.max(-1, Math.min(1, ny));
  }

  public setHoverKey(key: string | null): void {
    this.hoverKey = key;
  }

  private getIslandOrigin(time: number): { x: number; y: number } {
    const bob = Math.sin(time * 0.58) * 5.2;
    return {
      x: this.originX + this.smoothTiltX * 14,
      y: this.originY + this.smoothTiltY * 8 + bob,
    };
  }

  private project(
    q: number,
    r: number,
    elev: number,
    origin: { x: number; y: number },
  ): { x: number; y: number } {
    const flat = axialToFlat(q, r);
    const x = origin.x + flat.x * this.hexR;
    const y = origin.y + flat.y * this.hexR * SQUASH_Y - elev * this.hexR * ELEV_STEP_RATIO;
    return { x, y };
  }

  private hexPolygon(cx: number, cy: number, radius: number): Array<{ x: number; y: number }> {
    const pts: Array<{ x: number; y: number }> = [];
    for (let i = 0; i < 6; i++) {
      const angle = (Math.PI / 180) * (60 * i - 30);
      pts.push({
        x: cx + radius * Math.cos(angle),
        y: cy + radius * Math.sin(angle) * SQUASH_Y,
      });
    }
    return pts;
  }

  private tracePoly(pts: Array<{ x: number; y: number }>): void {
    const ctx = this.ctx;
    ctx.beginPath();
    ctx.moveTo(pts[0].x, pts[0].y);
    for (let i = 1; i < pts.length; i++) {
      ctx.lineTo(pts[i].x, pts[i].y);
    }
    ctx.closePath();
  }

  public pickHex(clientX: number, clientY: number, world: WorldState): string | null {
    const rect = this.canvas.getBoundingClientRect();
    const px = clientX - rect.left;
    const py = clientY - rect.top;
    const origin = this.getIslandOrigin(world.elapsed);

    // Check front-to-back so elevated foreground tiles win cleanly.
    for (let i = ISLAND_COORDS.length - 1; i >= 0; i--) {
      const c = ISLAND_COORDS[i];
      const key = hexKey(c.q, c.r);
      const tile = world.tiles[key];
      if (!tile) continue;
      const elev = this.displayElev.get(key) ?? tile.elevation;
      const center = this.project(c.q, c.r, elev, origin);
      const dx = (px - center.x) / this.hexR;
      const dy = (py - center.y) / (this.hexR * SQUASH_Y);
      // Fast point-in-pointy-top-hex test in normalized coordinates.
      const ax = Math.abs(dx);
      const ay = Math.abs(dy);
      if (ax <= Math.sqrt(3) / 2 && ay <= 1 && ax * 0.5 + ay * (Math.sqrt(3) / 2) <= Math.sqrt(3) / 2) {
        return key;
      }
    }
    return null;
  }

  public handleEvents(events: ReactionEvent[], world: WorldState): void {
    const origin = this.getIslandOrigin(world.elapsed);
    for (const ev of events) {
      const tile = world.tiles[hexKey(ev.q, ev.r)];
      const elev = tile ? (this.displayElev.get(tile.key) ?? tile.elevation) : 0;
      const pos = this.project(ev.q, ev.r, elev, origin);

      switch (ev.kind) {
        case "ignite":
        case "wildfire":
          this.rings.push({
            q: ev.q,
            r: ev.r,
            elev,
            life: 0,
            maxLife: 0.65,
            maxScale: 1.55,
            color: "#ff9b54",
            lineWidth: 2.2,
          });
          this.spawnBurst(pos.x, pos.y, 10, "#ffb066", -48, 3.2, 0.72, true);
          break;
        case "vine_burst":
          this.rings.push({
            q: ev.q,
            r: ev.r,
            elev,
            life: 0,
            maxLife: 0.95,
            maxScale: 2.35,
            color: "#ffe28a",
            lineWidth: 3.4,
          });
          this.spawnBurst(pos.x, pos.y, 18, "#ffe28a", -72, 4.0, 0.95, true);
          this.spawnBurst(pos.x, pos.y, 8, "#72f0ae", -42, 3.0, 0.8, true);
          break;
        case "steam":
        case "melt":
          this.rings.push({
            q: ev.q,
            r: ev.r,
            elev,
            life: 0,
            maxLife: 0.75,
            maxScale: 1.45,
            color: ev.kind === "steam" ? "#e2f2fc" : "#74c8f0",
            lineWidth: 2.0,
          });
          this.spawnBurst(pos.x, pos.y, 9, "#e4f4ff", -56, 5.2, 0.9, false);
          break;
        case "freeze":
        case "cool":
        case "wisp_chill":
          this.rings.push({
            q: ev.q,
            r: ev.r,
            elev,
            life: 0,
            maxLife: 0.72,
            maxScale: 1.6,
            color: "#9aeaff",
            lineWidth: 2.2,
          });
          this.spawnBurst(pos.x, pos.y, 10, "#ccf4ff", -32, 3.0, 0.85, true);
          break;
        case "wall_up":
        case "wall_down":
          this.rings.push({
            q: ev.q,
            r: ev.r,
            elev,
            life: 0,
            maxLife: 0.55,
            maxScale: 1.35,
            color: "#cfd8e8",
            lineWidth: 2.0,
          });
          this.spawnBurst(pos.x, pos.y, 8, "#d8e0ee", -28, 3.0, 0.65, false);
          break;
        case "vine_sprout":
          this.rings.push({
            q: ev.q,
            r: ev.r,
            elev,
            life: 0,
            maxLife: 0.62,
            maxScale: 1.35,
            color: "#6ff0ae",
            lineWidth: 2.0,
          });
          this.spawnBurst(pos.x, pos.y, 8, "#7ef5b8", -36, 2.8, 0.75, true);
          break;
        case "restore":
          this.rings.push({
            q: ev.q,
            r: ev.r,
            elev,
            life: 0,
            maxLife: 0.85,
            maxScale: 2.6,
            color: "#f4dc96",
            lineWidth: 2.4,
          });
          this.spawnBurst(pos.x, pos.y, 14, "#f7e5b0", -38, 2.8, 0.9, true);
          break;
        case "puzzle_solved":
          this.rings.push({
            q: 0,
            r: 0,
            elev: 1,
            life: 0,
            maxLife: 1.5,
            maxScale: 5.5,
            color: "#ffe494",
            lineWidth: 3.6,
          });
          for (let i = 0; i < 42; i++) {
            const ang = (i / 42) * Math.PI * 2;
            const speed = 45 + this.rand() * 90;
            this.particles.push({
              x: origin.x + (this.rand() - 0.5) * 80,
              y: origin.y - 20 + (this.rand() - 0.5) * 40,
              vx: Math.cos(ang) * speed,
              vy: Math.sin(ang) * speed * 0.55 - 45,
              life: 0,
              maxLife: 1.4 + this.rand() * 0.8,
              size: 2.4 + this.rand() * 3.0,
              color: i % 3 === 0 ? "#ffffff" : "#ffe28a",
              glow: true,
            });
          }
          break;
        default:
          break;
      }
    }
  }

  private spawnBurst(
    x: number,
    y: number,
    count: number,
    color: string,
    upBias: number,
    size: number,
    maxLife: number,
    glow: boolean,
  ): void {
    if (this.particles.length > 220) return;
    for (let i = 0; i < count; i++) {
      const ang = this.rand() * Math.PI * 2;
      const spd = 16 + this.rand() * 52;
      this.particles.push({
        x: x + (this.rand() - 0.5) * this.hexR * 0.45,
        y: y + (this.rand() - 0.5) * this.hexR * 0.25,
        vx: Math.cos(ang) * spd,
        vy: Math.sin(ang) * spd * 0.45 + upBias * (0.4 + this.rand() * 0.8),
        life: 0,
        maxLife: maxLife * (0.65 + this.rand() * 0.65),
        size: size * (0.6 + this.rand() * 0.7),
        color,
        glow,
      });
    }
  }

  private ensureSkyCache(theme: ThemeId, palette: ThemePalette, schemecolor: string): HTMLCanvasElement {
    const key = `${theme}|${this.width}|${this.height}|${schemecolor}`;
    if (this.skyCanvas && this.skyCacheKey === key) return this.skyCanvas;

    const c = document.createElement("canvas");
    c.width = this.width;
    c.height = this.height;
    const g = c.getContext("2d")!;
    const rgb = schemeColorToRgb(schemecolor);

    const grad = g.createLinearGradient(0, 0, 0, this.height);
    grad.addColorStop(0, mixHexAndRgb(palette.skyTop, rgb, 0.24));
    grad.addColorStop(0.54, mixHexAndRgb(palette.skyMid, rgb, 0.20));
    grad.addColorStop(1, mixHexAndRgb(palette.skyBottom, rgb, 0.16));
    g.fillStyle = grad;
    g.fillRect(0, 0, this.width, this.height);

    // Soft atmospheric nebula glows framing the floating island.
    const nebA = g.createRadialGradient(
      this.width * 0.26,
      this.height * 0.28,
      20,
      this.width * 0.26,
      this.height * 0.28,
      this.width * 0.46,
    );
    nebA.addColorStop(0, palette.nebulaA);
    nebA.addColorStop(1, "rgba(0,0,0,0)");
    g.fillStyle = nebA;
    g.fillRect(0, 0, this.width, this.height);

    const nebB = g.createRadialGradient(
      this.width * 0.78,
      this.height * 0.70,
      20,
      this.width * 0.78,
      this.height * 0.70,
      this.width * 0.44,
    );
    nebB.addColorStop(0, palette.nebulaB);
    nebB.addColorStop(1, "rgba(0,0,0,0)");
    g.fillStyle = nebB;
    g.fillRect(0, 0, this.width, this.height);

    // Subtle vignette to keep edges calm for desktop icons.
    const vig = g.createRadialGradient(
      this.width * 0.5,
      this.height * 0.48,
      this.height * 0.24,
      this.width * 0.5,
      this.height * 0.48,
      Math.max(this.width, this.height) * 0.72,
    );
    vig.addColorStop(0, "rgba(0,0,0,0)");
    vig.addColorStop(1, "rgba(4,7,16,0.48)");
    g.fillStyle = vig;
    g.fillRect(0, 0, this.width, this.height);

    this.skyCanvas = c;
    this.skyCacheKey = key;
    return c;
  }

  public render(
    world: WorldState,
    dt: number,
    options: {
      activeBrush: BrushKind;
      particles: boolean;
      schemecolor: string;
    },
  ): void {
    const ctx = this.ctx;
    const palette = THEME_PALETTES[world.theme];

    // Smooth parallax damping.
    const ease = 1 - Math.exp(-dt * 4.5);
    this.smoothTiltX += (this.pointerNormX - this.smoothTiltX) * ease;
    this.smoothTiltY += (this.pointerNormY - this.smoothTiltY) * ease;

    // Smooth elevation interpolation for silk-smooth wall rises/settles.
    const elevEase = 1 - Math.exp(-dt * 8.5);
    for (const c of ISLAND_COORDS) {
      const k = hexKey(c.q, c.r);
      const t = world.tiles[k];
      if (!t) continue;
      const prev = this.displayElev.get(k);
      if (prev === undefined) {
        this.displayElev.set(k, t.elevation);
      } else {
        this.displayElev.set(k, prev + (t.elevation - prev) * elevEase);
      }
    }

    ctx.save();
    ctx.scale(this.dpr, this.dpr);

    // 1. Cached sky gradient + nebula + vignette.
    ctx.drawImage(this.ensureSkyCache(world.theme, palette, options.schemecolor), 0, 0);

    // 2. Subtle breathing aurora ribbon.
    this.drawAurora(palette, world.elapsed);

    // 3. Soft twinkling starfield.
    this.drawStars(palette, world.elapsed);

    // 4. Island drop halo & sculpted floating rock underside.
    const origin = this.getIslandOrigin(world.elapsed);
    this.drawIslandUnderside(origin, palette, world.elapsed);

    // 5. Puzzle target lookup for pulsing beacons.
    const puzzleTargets = new Map<string, { want: string; hintBrush: BrushKind; done: boolean }>();
    if (world.mode === "puzzle") {
      const puzzle = getActivePuzzle(world);
      for (const tg of puzzle.targets) {
        const k = hexKey(tg.q, tg.r);
        const tile = world.tiles[k];
        puzzleTargets.set(k, {
          want: tg.want,
          hintBrush: tg.hintBrush,
          done: Boolean(tile && tile.terrain === tg.want),
        });
      }
    }

    // 6. Draw 37 hex columns back-to-front.
    for (const c of ISLAND_COORDS) {
      const key = hexKey(c.q, c.r);
      const tile = world.tiles[key];
      if (!tile) continue;
      const elev = this.displayElev.get(key) ?? tile.elevation;
      const isHover = key === this.hoverKey;
      const targetInfo = puzzleTargets.get(key);
      this.drawTile(tile, elev, origin, palette, world.elapsed, isHover, options.activeBrush, targetInfo);
    }

    // 7. Expanding elemental ripple rings.
    this.updateAndDrawRings(dt, origin);

    // 8. Autonomous Fire & Frost wisps in ambient mode.
    if (world.mode === "ambient") {
      this.drawWisps(world, dt, origin);
    } else {
      this.wispTrails.fire.length = 0;
      this.wispTrails.frost.length = 0;
    }

    // 9. Reaction particles & ambient motes.
    this.updateAndDrawParticles(dt);
    if (options.particles) {
      this.updateAndDrawMotes(dt, world.theme, world.elapsed);
    }

    ctx.restore();
  }

  private drawAurora(palette: ThemePalette, t: number): void {
    const ctx = this.ctx;
    ctx.save();
    const sway = Math.sin(t * 0.22) * 32;
    const g = ctx.createLinearGradient(0, this.height * 0.08, this.width, this.height * 0.38);
    g.addColorStop(0, "rgba(0,0,0,0)");
    g.addColorStop(0.32, palette.auroraA);
    g.addColorStop(0.68, palette.auroraB);
    g.addColorStop(1, "rgba(0,0,0,0)");

    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.moveTo(0, this.height * 0.16 + sway * 0.5);
    ctx.bezierCurveTo(
      this.width * 0.32,
      this.height * 0.06 - sway,
      this.width * 0.68,
      this.height * 0.28 + sway,
      this.width,
      this.height * 0.14 - sway * 0.4,
    );
    ctx.lineTo(this.width, this.height * 0.30 + sway * 0.4);
    ctx.bezierCurveTo(
      this.width * 0.64,
      this.height * 0.42 + sway * 0.8,
      this.width * 0.34,
      this.height * 0.22 - sway * 0.7,
      0,
      this.height * 0.30,
    );
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }

  private drawStars(palette: ThemePalette, t: number): void {
    const ctx = this.ctx;
    ctx.save();
    ctx.fillStyle = palette.starColor;
    for (const s of this.stars) {
      const twinkle = 0.55 + 0.45 * Math.sin(t * s.speed + s.phase);
      ctx.globalAlpha = s.alpha * twinkle;
      const sx = s.x * this.width - this.smoothTiltX * 6;
      const sy = s.y * this.height - this.smoothTiltY * 4;
      ctx.beginPath();
      ctx.arc(sx, sy, s.r, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  private drawIslandUnderside(
    origin: { x: number; y: number },
    palette: ThemePalette,
    t: number,
  ): void {
    const ctx = this.ctx;
    const spanX = this.hexR * 6.0;
    const baseY = origin.y + this.hexR * 2.15;
    const tipY = origin.y + this.hexR * 4.55;

    // Soft floating glow halo beneath the island.
    ctx.save();
    const glow = ctx.createRadialGradient(
      origin.x,
      origin.y + this.hexR * 1.4,
      this.hexR * 1.2,
      origin.x,
      origin.y + this.hexR * 1.6,
      this.hexR * 6.4,
    );
    glow.addColorStop(0, palette.islandGlow);
    glow.addColorStop(1, "rgba(0,0,0,0)");
    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.ellipse(origin.x, origin.y + this.hexR * 1.8, spanX * 1.15, this.hexR * 3.1, 0, 0, Math.PI * 2);
    ctx.fill();

    // Sculpted faceted bedrock mass suspended beneath the hex platform.
    const leftX = origin.x - spanX * 0.78;
    const rightX = origin.x + spanX * 0.78;
    const midLeftX = origin.x - spanX * 0.34;
    const midRightX = origin.x + spanX * 0.32;

    // Left bevel facet
    ctx.fillStyle = palette.underRockMid;
    ctx.beginPath();
    ctx.moveTo(leftX, baseY - this.hexR * 0.55);
    ctx.lineTo(midLeftX, baseY + this.hexR * 0.65);
    ctx.lineTo(origin.x - this.hexR * 0.35, tipY);
    ctx.lineTo(leftX + this.hexR * 1.35, baseY + this.hexR * 1.15);
    ctx.closePath();
    ctx.fill();

    // Center deep facet
    ctx.fillStyle = palette.underRockLight;
    ctx.beginPath();
    ctx.moveTo(midLeftX, baseY + this.hexR * 0.65);
    ctx.lineTo(midRightX, baseY + this.hexR * 0.55);
    ctx.lineTo(origin.x + this.hexR * 0.25, tipY + this.hexR * 0.18);
    ctx.lineTo(origin.x - this.hexR * 0.35, tipY);
    ctx.closePath();
    ctx.fill();

    // Right shadow facet
    ctx.fillStyle = palette.underRockDark;
    ctx.beginPath();
    ctx.moveTo(midRightX, baseY + this.hexR * 0.55);
    ctx.lineTo(rightX, baseY - this.hexR * 0.5);
    ctx.lineTo(rightX - this.hexR * 1.5, baseY + this.hexR * 1.1);
    ctx.lineTo(origin.x + this.hexR * 0.25, tipY + this.hexR * 0.18);
    ctx.closePath();
    ctx.fill();

    // Tiny floating shard satellites beneath the island for magic depth.
    const shards = [
      { ox: -3.2, oy: 3.1, s: 0.36, ph: 0.4 },
      { ox: 3.4, oy: 2.9, s: 0.32, ph: 2.1 },
      { ox: 0.9, oy: 4.55, s: 0.24, ph: 3.9 },
    ];
    for (const sh of shards) {
      const sx = origin.x + sh.ox * this.hexR;
      const sy = origin.y + sh.oy * this.hexR + Math.sin(t * 0.9 + sh.ph) * 4;
      const sr = this.hexR * sh.s;
      ctx.fillStyle = palette.underRockLight;
      ctx.beginPath();
      ctx.moveTo(sx, sy - sr * 0.6);
      ctx.lineTo(sx + sr * 0.65, sy);
      ctx.lineTo(sx, sy + sr * 1.15);
      ctx.lineTo(sx - sr * 0.65, sy);
      ctx.closePath();
      ctx.fill();
    }

    ctx.restore();
  }

  private drawTile(
    tile: TileState,
    displayElev: number,
    origin: { x: number; y: number },
    palette: ThemePalette,
    t: number,
    isHover: boolean,
    activeBrush: BrushKind,
    targetInfo?: { want: string; hintBrush: BrushKind; done: boolean },
  ): void {
    const ctx = this.ctx;
    const tp = palette.terrain[tile.terrain];
    const center = this.project(tile.q, tile.r, displayElev, origin);
    const drawR = this.hexR * 0.992;
    const pts = this.hexPolygon(center.x, center.y, drawR);
    const baseDepth =
      (BASE_DEPTH_RATIO + displayElev * ELEV_STEP_RATIO) * this.hexR;

    // 1. Isometric side faces (only front 3 edges: 0->1, 1->2, 2->3).
    if (tile.terrain !== "void") {
      // Right-front face (0 -> 1)
      ctx.fillStyle = tp.sideRight;
      ctx.beginPath();
      ctx.moveTo(pts[0].x, pts[0].y);
      ctx.lineTo(pts[1].x, pts[1].y);
      ctx.lineTo(pts[1].x, pts[1].y + baseDepth);
      ctx.lineTo(pts[0].x, pts[0].y + baseDepth);
      ctx.closePath();
      ctx.fill();

      // Bottom-front face (1 -> 2)
      ctx.fillStyle = tp.sideLeft;
      ctx.beginPath();
      ctx.moveTo(pts[1].x, pts[1].y);
      ctx.lineTo(pts[2].x, pts[2].y);
      ctx.lineTo(pts[2].x, pts[2].y + baseDepth);
      ctx.lineTo(pts[1].x, pts[1].y + baseDepth);
      ctx.closePath();
      ctx.fill();

      // Left-front face (2 -> 3)
      ctx.fillStyle = tp.sideRight;
      ctx.beginPath();
      ctx.moveTo(pts[2].x, pts[2].y);
      ctx.lineTo(pts[3].x, pts[3].y);
      ctx.lineTo(pts[3].x, pts[3].y + baseDepth);
      ctx.lineTo(pts[2].x, pts[2].y + baseDepth);
      ctx.closePath();
      ctx.fill();

      // Soft bottom ambient-occlusion shadow lip.
      ctx.strokeStyle = "rgba(5, 8, 18, 0.35)";
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(pts[0].x, pts[0].y + baseDepth * 0.96);
      ctx.lineTo(pts[1].x, pts[1].y + baseDepth * 0.96);
      ctx.lineTo(pts[2].x, pts[2].y + baseDepth * 0.96);
      ctx.lineTo(pts[3].x, pts[3].y + baseDepth * 0.96);
      ctx.stroke();
    } else {
      // Subtle recessed rim for void fissure tiles.
      ctx.fillStyle = tp.sideRight;
      ctx.beginPath();
      ctx.moveTo(pts[0].x, pts[0].y);
      ctx.lineTo(pts[1].x, pts[1].y);
      ctx.lineTo(pts[1].x, pts[1].y + this.hexR * 0.16);
      ctx.lineTo(pts[0].x, pts[0].y + this.hexR * 0.16);
      ctx.closePath();
      ctx.fill();
    }

    // 2. Top hex face gradient.
    const topGrad = ctx.createLinearGradient(
      center.x - drawR * 0.6,
      center.y - drawR * SQUASH_Y,
      center.x + drawR * 0.6,
      center.y + drawR * SQUASH_Y,
    );
    topGrad.addColorStop(0, tp.topAccent);
    topGrad.addColorStop(1, tp.top);
    this.tracePoly(pts);
    ctx.fillStyle = topGrad;
    ctx.fill();
    ctx.strokeStyle = tp.stroke;
    ctx.lineWidth = 1.1;
    ctx.stroke();

    // 3. Handcrafted terrain details.
    const seed = hashCoords(tile.q, tile.r, 17);
    this.drawTerrainDetail(tile, center.x, center.y, seed, t, palette);

    // 4. Pulse flash overlay when reacted.
    if (tile.pulse > 0.01) {
      this.tracePoly(pts);
      ctx.fillStyle = `rgba(255, 248, 224, ${tile.pulse * 0.36})`;
      ctx.fill();
    }

    // 5. Optional decorative lantern or crystalline spire.
    if (tile.terrain !== "wall" && tile.terrain !== "void") {
      if (tile.spire) {
        this.drawSpire(center.x, center.y, t, palette);
      } else if (tile.lantern) {
        this.drawLantern(center.x, center.y, t);
      }
    }

    // 6. Puzzle target beacon ring.
    if (targetInfo) {
      const pulse = 0.55 + 0.45 * Math.sin(t * 3.6 + tile.q * 0.7 + tile.r);
      const col = targetInfo.done ? "#ffe38e" : BRUSH_COLORS[targetInfo.hintBrush];
      ctx.save();
      this.tracePoly(this.hexPolygon(center.x, center.y, drawR * (0.76 + pulse * 0.09)));
      ctx.strokeStyle = col;
      ctx.globalAlpha = targetInfo.done ? 0.9 : 0.65 + pulse * 0.3;
      ctx.lineWidth = targetInfo.done ? 2.6 : 2.2;
      ctx.stroke();

      // Tiny center beacon diamond indicating target status.
      const by = center.y - this.hexR * (targetInfo.done ? 0.36 : 0.46 + pulse * 0.08);
      ctx.fillStyle = col;
      ctx.beginPath();
      ctx.moveTo(center.x, by - 5.5);
      ctx.lineTo(center.x + 5, by);
      ctx.lineTo(center.x, by + 5.5);
      ctx.lineTo(center.x - 5, by);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    }

    // 7. Gentle hover highlight tinted by active brush.
    if (isHover) {
      ctx.save();
      this.tracePoly(this.hexPolygon(center.x, center.y, drawR * 0.93));
      ctx.strokeStyle = BRUSH_COLORS[activeBrush];
      ctx.globalAlpha = 0.88;
      ctx.lineWidth = 2.4;
      ctx.stroke();
      ctx.fillStyle = BRUSH_COLORS[activeBrush];
      ctx.globalAlpha = 0.14;
      ctx.fill();
      ctx.restore();
    }
  }

  private drawTerrainDetail(
    tile: TileState,
    cx: number,
    cy: number,
    seed: number,
    t: number,
    palette: ThemePalette,
  ): void {
    const ctx = this.ctx;
    const r = this.hexR;
    const off1 = ((seed & 255) / 255 - 0.5) * r * 0.4;
    const off2 = (((seed >> 8) & 255) / 255 - 0.5) * r * 0.22;

    switch (tile.terrain) {
      case "grass": {
        ctx.save();
        ctx.strokeStyle = "rgba(182, 236, 206, 0.45)";
        ctx.lineWidth = 1.4;
        const sway = Math.sin(t * 1.4 + seed * 0.01) * 1.8;
        for (let i = -1; i <= 1; i++) {
          const gx = cx + i * r * 0.28 + off1 * 0.35;
          const gy = cy + (i % 2 === 0 ? 4 : -4) + off2 * 0.4;
          ctx.beginPath();
          ctx.moveTo(gx, gy + 3);
          ctx.quadraticCurveTo(gx + sway, gy - 4, gx + sway * 1.2, gy - 7);
          ctx.stroke();
        }
        ctx.restore();
        break;
      }
      case "forest": {
        const sway = Math.sin(t * 1.15 + seed * 0.02) * 1.5;
        const trees = [
          { dx: -r * 0.24, dy: -r * 0.06, sc: 0.78 },
          { dx: r * 0.22, dy: -r * 0.02, sc: 0.72 },
          { dx: 0, dy: r * 0.08, sc: 0.94 },
        ];
        ctx.save();
        for (const tr of trees) {
          const tx = cx + tr.dx;
          const ty = cy + tr.dy;
          const h = r * 0.58 * tr.sc;
          const w = r * 0.25 * tr.sc;
          // Soft shadow
          ctx.fillStyle = "rgba(10, 20, 22, 0.28)";
          ctx.beginPath();
          ctx.ellipse(tx + 2, ty + 3, w * 0.95, w * 0.45, 0, 0, Math.PI * 2);
          ctx.fill();
          // Lower pine tier
          ctx.fillStyle = "#1f4a45";
          ctx.beginPath();
          ctx.moveTo(tx + sway * 0.6, ty - h * 0.75);
          ctx.lineTo(tx + w, ty);
          ctx.lineTo(tx - w, ty);
          ctx.closePath();
          ctx.fill();
          // Upper pine crown
          ctx.fillStyle = "#3a7d6d";
          ctx.beginPath();
          ctx.moveTo(tx + sway, ty - h);
          ctx.lineTo(tx + w * 0.72, ty - h * 0.36);
          ctx.lineTo(tx - w * 0.72, ty - h * 0.36);
          ctx.closePath();
          ctx.fill();
        }
        ctx.restore();
        break;
      }
      case "river": {
        ctx.save();
        ctx.strokeStyle = "rgba(212, 246, 255, 0.52)";
        ctx.lineWidth = 1.6;
        ctx.lineCap = "round";
        for (let i = -1; i <= 1; i++) {
          const wave = Math.sin(t * 2.1 + i * 1.9 + tile.q * 0.8 + tile.r * 0.6) * 4;
          const wy = cy + i * r * 0.16;
          ctx.beginPath();
          ctx.moveTo(cx - r * 0.36 + wave * 0.5, wy);
          ctx.quadraticCurveTo(cx + wave * 0.2, wy - 2.6, cx + r * 0.32 + wave * 0.5, wy);
          ctx.stroke();
        }
        ctx.restore();
        break;
      }
      case "ice": {
        ctx.save();
        ctx.strokeStyle = "rgba(244, 252, 255, 0.72)";
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.moveTo(cx - r * 0.36, cy - r * 0.12);
        ctx.lineTo(cx - r * 0.04, cy - r * 0.24);
        ctx.moveTo(cx - r * 0.18, cy + r * 0.16);
        ctx.lineTo(cx + r * 0.28, cy - r * 0.06);
        ctx.stroke();
        // Twinkling glint
        const glint = 0.35 + 0.65 * Math.max(0, Math.sin(t * 2.4 + seed * 0.05));
        ctx.fillStyle = `rgba(255,255,255,${glint * 0.8})`;
        ctx.beginPath();
        ctx.arc(cx + off1 * 0.7, cy + off2 * 0.6, 2.1, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
        break;
      }
      case "snow": {
        ctx.save();
        ctx.fillStyle = "rgba(255, 255, 255, 0.45)";
        ctx.beginPath();
        ctx.ellipse(cx - r * 0.18, cy - r * 0.06, r * 0.28, r * 0.1, -0.1, 0, Math.PI * 2);
        ctx.fill();
        ctx.beginPath();
        ctx.ellipse(cx + r * 0.2, cy + r * 0.1, r * 0.24, r * 0.08, 0.12, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
        break;
      }
      case "scorched": {
        ctx.save();
        const glow = tile.burningTimer > 0 ? 0.55 + 0.4 * Math.sin(t * 7 + seed) : 0.2;
        ctx.strokeStyle =
          tile.burningTimer > 0
            ? `rgba(255, 166, 82, ${glow})`
            : "rgba(232, 118, 68, 0.28)";
        ctx.lineWidth = tile.burningTimer > 0 ? 2.0 : 1.3;
        ctx.beginPath();
        ctx.moveTo(cx - r * 0.26, cy - r * 0.1);
        ctx.lineTo(cx, cy + r * 0.04);
        ctx.lineTo(cx + r * 0.28, cy - r * 0.06);
        ctx.moveTo(cx, cy + r * 0.04);
        ctx.lineTo(cx - r * 0.08, cy + r * 0.2);
        ctx.stroke();

        if (tile.burningTimer > 0) {
          const fh = r * (0.28 + 0.1 * Math.sin(t * 9 + seed));
          const fg = ctx.createRadialGradient(cx, cy - fh * 0.4, 1, cx, cy - fh * 0.4, fh * 1.1);
          fg.addColorStop(0, "rgba(255, 240, 170, 0.92)");
          fg.addColorStop(0.5, "rgba(255, 134, 54, 0.65)");
          fg.addColorStop(1, "rgba(255, 80, 20, 0)");
          ctx.fillStyle = fg;
          ctx.beginPath();
          ctx.arc(cx, cy - fh * 0.35, fh * 1.05, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.restore();
        break;
      }
      case "steam": {
        ctx.save();
        for (let i = 0; i < 3; i++) {
          const phase = t * 1.1 + i * 2.1 + seed * 0.01;
          const lift = ((phase * 10) % 24);
          const alpha = (1 - lift / 24) * 0.48;
          ctx.fillStyle = `rgba(235, 246, 255, ${alpha})`;
          ctx.beginPath();
          ctx.ellipse(
            cx + (i - 1) * r * 0.24 + Math.sin(phase) * 4,
            cy - lift,
            r * 0.24,
            r * 0.15,
            0,
            0,
            Math.PI * 2,
          );
          ctx.fill();
        }
        ctx.restore();
        break;
      }
      case "wall": {
        // Carved stone pillar rising cleanly above the tile crown.
        const pw = r * 0.56;
        const ph = r * 0.78;
        const topPts = this.hexPolygon(cx, cy - ph * 0.65, pw);
        ctx.save();
        // Soft shadow on base hex
        ctx.fillStyle = "rgba(8, 12, 24, 0.34)";
        ctx.beginPath();
        ctx.ellipse(cx + 4, cy + 4, pw * 0.98, pw * 0.52, 0, 0, Math.PI * 2);
        ctx.fill();

        // Pillar sides
        ctx.fillStyle = palette.terrain.wall.sideRight;
        ctx.beginPath();
        ctx.moveTo(topPts[0].x, topPts[0].y);
        ctx.lineTo(topPts[1].x, topPts[1].y);
        ctx.lineTo(topPts[1].x, cy + pw * 0.42);
        ctx.lineTo(topPts[0].x, cy + pw * 0.12);
        ctx.closePath();
        ctx.fill();

        ctx.fillStyle = palette.terrain.wall.sideLeft;
        ctx.beginPath();
        ctx.moveTo(topPts[1].x, topPts[1].y);
        ctx.lineTo(topPts[2].x, topPts[2].y);
        ctx.lineTo(topPts[2].x, cy + pw * 0.42);
        ctx.lineTo(topPts[1].x, cy + pw * 0.42);
        ctx.closePath();
        ctx.fill();

        ctx.fillStyle = palette.terrain.wall.sideRight;
        ctx.beginPath();
        ctx.moveTo(topPts[2].x, topPts[2].y);
        ctx.lineTo(topPts[3].x, topPts[3].y);
        ctx.lineTo(topPts[3].x, cy + pw * 0.12);
        ctx.lineTo(topPts[2].x, cy + pw * 0.42);
        ctx.closePath();
        ctx.fill();

        // Pillar crown
        this.tracePoly(topPts);
        ctx.fillStyle = palette.terrain.wall.topAccent;
        ctx.fill();
        ctx.strokeStyle = "rgba(255, 255, 255, 0.5)";
        ctx.lineWidth = 1;
        ctx.stroke();

        // Subtle glowing carved rune line on front face
        ctx.strokeStyle = palette.accent;
        ctx.globalAlpha = 0.65;
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.moveTo(cx, cy - ph * 0.25);
        ctx.lineTo(cx, cy + pw * 0.24);
        ctx.stroke();
        ctx.restore();
        break;
      }
      case "vines": {
        ctx.save();
        const pulse = 0.65 + 0.35 * Math.sin(t * 2.3 + seed * 0.03);
        ctx.strokeStyle = `rgba(116, 246, 178, ${0.72 * pulse})`;
        ctx.lineWidth = 2.0;
        ctx.lineCap = "round";
        for (let i = 0; i < 3; i++) {
          const ang = (i * Math.PI * 2) / 3 + 0.4;
          const ex = cx + Math.cos(ang) * r * 0.44;
          const ey = cy + Math.sin(ang) * r * 0.25;
          ctx.beginPath();
          ctx.moveTo(cx, cy);
          ctx.quadraticCurveTo(
            cx + Math.cos(ang + 0.7) * r * 0.24,
            cy + Math.sin(ang + 0.7) * r * 0.18,
            ex,
            ey,
          );
          ctx.stroke();

          ctx.fillStyle = `rgba(255, 240, 166, ${0.85 * pulse})`;
          ctx.beginPath();
          ctx.arc(ex, ey, 2.3, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.restore();
        break;
      }
      case "void": {
        ctx.save();
        const pulse = 0.45 + 0.4 * Math.sin(t * 1.8 + seed);
        ctx.strokeStyle = palette.terrain.void.stroke;
        ctx.globalAlpha = pulse;
        ctx.lineWidth = 1.2;
        ctx.beginPath();
        ctx.moveTo(cx - r * 0.28, cy);
        ctx.lineTo(cx + r * 0.22, cy - r * 0.08);
        ctx.stroke();
        ctx.fillStyle = palette.starColor;
        ctx.beginPath();
        ctx.arc(cx + off1 * 0.5, cy + off2 * 0.5, 1.3, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
        break;
      }
      case "plains":
      default: {
        ctx.save();
        ctx.fillStyle = "rgba(255, 255, 255, 0.09)";
        ctx.beginPath();
        ctx.ellipse(cx + off1 * 0.6, cy + off2 * 0.6, r * 0.16, r * 0.07, 0.2, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
        break;
      }
    }
  }

  private drawLantern(cx: number, cy: number, t: number): void {
    const ctx = this.ctx;
    const flicker = 0.85 + 0.15 * Math.sin(t * 3.4 + cx * 0.1);
    ctx.save();
    // Halo glow
    const halo = ctx.createRadialGradient(cx, cy - 11, 1, cx, cy - 11, this.hexR * 0.55);
    halo.addColorStop(0, `rgba(255, 214, 138, ${0.42 * flicker})`);
    halo.addColorStop(1, "rgba(255, 180, 90, 0)");
    ctx.fillStyle = halo;
    ctx.beginPath();
    ctx.arc(cx, cy - 11, this.hexR * 0.55, 0, Math.PI * 2);
    ctx.fill();
    // Tiny stone post
    ctx.fillStyle = "#5c6475";
    ctx.fillRect(cx - 1.5, cy - 9, 3, 10);
    // Warm flame bead
    ctx.fillStyle = "#ffe8b0";
    ctx.beginPath();
    ctx.arc(cx, cy - 11, 3.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  private drawSpire(cx: number, cy: number, t: number, palette: ThemePalette): void {
    const ctx = this.ctx;
    const hover = Math.sin(t * 1.9) * 4;
    const sy = cy - this.hexR * 0.72 + hover;
    const sr = this.hexR * 0.34;
    ctx.save();
    // Aura glow
    const g = ctx.createRadialGradient(cx, sy, 2, cx, sy, this.hexR * 1.05);
    g.addColorStop(0, "rgba(232, 216, 255, 0.55)");
    g.addColorStop(0.5, "rgba(156, 136, 248, 0.18)");
    g.addColorStop(1, "rgba(0,0,0,0)");
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(cx, sy, this.hexR * 1.05, 0, Math.PI * 2);
    ctx.fill();

    // Floating crystal octahedron
    ctx.fillStyle = "#f2edff";
    ctx.beginPath();
    ctx.moveTo(cx, sy - sr * 1.35);
    ctx.lineTo(cx + sr * 0.68, sy);
    ctx.lineTo(cx, sy + sr * 1.15);
    ctx.lineTo(cx - sr * 0.68, sy);
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = palette.accent;
    ctx.beginPath();
    ctx.moveTo(cx, sy - sr * 1.35);
    ctx.lineTo(cx + sr * 0.68, sy);
    ctx.lineTo(cx, sy + sr * 0.12);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }

  private getWispScreenPos(wisp: WispState, origin: { x: number; y: number }, t: number): { x: number; y: number } {
    const p = wisp.moveProgress;
    const smooth = p * p * (3 - 2 * p);
    const fq = wisp.fromQ + (wisp.targetQ - wisp.fromQ) * smooth;
    const fr = wisp.fromR + (wisp.targetR - wisp.fromR) * smooth;
    const arc = Math.sin(p * Math.PI) * 18;
    const bob = Math.sin(t * 3.1 + (wisp.id === "fire" ? 0 : 2.1)) * 4;
    const pos = this.project(fq, fr, 1.35, origin);
    return { x: pos.x, y: pos.y - arc + bob - 14 };
  }

  private drawWisps(world: WorldState, dt: number, origin: { x: number; y: number }): void {
    const ctx = this.ctx;
    for (const wisp of world.wisps) {
      const pos = this.getWispScreenPos(wisp, origin, world.elapsed);
      const trail = this.wispTrails[wisp.id];
      trail.push({ x: pos.x, y: pos.y, life: 0.65 });
      for (let i = trail.length - 1; i >= 0; i--) {
        trail[i].life -= dt;
        if (trail[i].life <= 0) trail.splice(i, 1);
      }

      const isFire = wisp.id === "fire";
      const color = isFire ? "255, 162, 92" : "138, 232, 255";
      const coreColor = isFire ? "#fff0c4" : "#eefcff";

      ctx.save();
      // Ribbon trail
      for (const pt of trail) {
        const a = Math.max(0, pt.life / 0.65);
        ctx.fillStyle = `rgba(${color}, ${a * 0.34})`;
        ctx.beginPath();
        ctx.arc(pt.x, pt.y, 4.5 * a, 0, Math.PI * 2);
        ctx.fill();
      }

      // Outer aura
      const aura = ctx.createRadialGradient(pos.x, pos.y, 1, pos.x, pos.y, 26);
      aura.addColorStop(0, `rgba(${color}, 0.72)`);
      aura.addColorStop(1, `rgba(${color}, 0)`);
      ctx.fillStyle = aura;
      ctx.beginPath();
      ctx.arc(pos.x, pos.y, 26, 0, Math.PI * 2);
      ctx.fill();

      // Core orb
      ctx.fillStyle = coreColor;
      ctx.beginPath();
      ctx.arc(pos.x, pos.y, 5.2, 0, Math.PI * 2);
      ctx.fill();

      // Frost chill ring when slowed by frost brush.
      if (wisp.chilledTimer > 0) {
        ctx.strokeStyle = "rgba(154, 238, 255, 0.85)";
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.arc(pos.x, pos.y, 11 + Math.sin(world.elapsed * 6) * 2, 0, Math.PI * 2);
        ctx.stroke();
      }
      ctx.restore();
    }
  }

  private updateAndDrawRings(dt: number, origin: { x: number; y: number }): void {
    const ctx = this.ctx;
    for (let i = this.rings.length - 1; i >= 0; i--) {
      const rg = this.rings[i];
      rg.life += dt;
      if (rg.life >= rg.maxLife) {
        this.rings.splice(i, 1);
        continue;
      }
      const p = rg.life / rg.maxLife;
      const eased = 1 - (1 - p) * (1 - p);
      const center = this.project(rg.q, rg.r, rg.elev, origin);
      const radius = this.hexR * (0.45 + eased * rg.maxScale);
      ctx.save();
      ctx.strokeStyle = rg.color;
      ctx.globalAlpha = (1 - p) * 0.85;
      ctx.lineWidth = rg.lineWidth * (1 - p * 0.45);
      ctx.beginPath();
      ctx.ellipse(center.x, center.y, radius, radius * SQUASH_Y, 0, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }
  }

  private updateAndDrawParticles(dt: number): void {
    const ctx = this.ctx;
    for (let i = this.particles.length - 1; i >= 0; i--) {
      const p = this.particles[i];
      p.life += dt;
      if (p.life >= p.maxLife) {
        this.particles.splice(i, 1);
        continue;
      }
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.vy += 26 * dt;
      const a = 1 - p.life / p.maxLife;
      ctx.save();
      ctx.globalAlpha = a * (p.glow ? 0.92 : 0.65);
      ctx.fillStyle = p.color;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.size * (0.45 + 0.55 * a), 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
  }

  private updateAndDrawMotes(dt: number, theme: ThemeId, t: number): void {
    const ctx = this.ctx;
    ctx.save();
    for (const m of this.motes) {
      m.x = (m.x + m.vx * dt + 1) % 1;
      m.y = (m.y + m.vy * dt + 1) % 1;
      const mx = m.x * this.width + Math.sin(t * 0.8 + m.phase) * 14;
      const my = m.y * this.height;
      const pulse = 0.45 + 0.55 * Math.sin(t * 1.6 + m.phase);

      if (m.kind === "ember" && theme !== "glacial") {
        ctx.fillStyle = theme === "starmark" ? `rgba(236, 212, 146, ${pulse * 0.55})` : `rgba(255, 184, 118, ${pulse * 0.52})`;
      } else if (m.kind === "snow") {
        ctx.fillStyle = `rgba(218, 242, 255, ${pulse * 0.48})`;
      } else {
        ctx.fillStyle = `rgba(196, 224, 255, ${pulse * 0.4})`;
      }
      ctx.beginPath();
      ctx.arc(mx, my, m.r, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }
}
