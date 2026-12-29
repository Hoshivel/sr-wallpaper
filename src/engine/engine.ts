// Pure deterministic elemental terrain engine (zero Math.random, Date, DOM, or network).
import { HEX_DIRS, ISLAND_COORDS, hexDist, hexKey, hexNeighbors, parseHexKey } from "./hex.ts";
import { buildThemeBlueprint } from "./maps.ts";
import { PUZZLES } from "./puzzles.ts";
import { randInt, randRange } from "./rng.ts";
import type {
  BrushKind,
  Elevation,
  ModeId,
  PuzzleDef,
  ReactionEvent,
  TerrainKind,
  ThemeId,
  TileState,
  WispState,
  WorldState,
} from "./types.ts";

const REGEN_SCORCHED_SEC = 14.0;
const REGEN_STEAM_SEC = 9.0;
const REGEN_SNOW_THAW_SEC = 18.0;
const REGEN_ICE_THAW_SEC = 20.0;
const WALL_AUTO_SETTLE_SEC = 18.0;
const PUZZLE_ADVANCE_DELAY_SEC = 2.6;

function makeInitialWisps(): [WispState, WispState] {
  return [
    {
      id: "fire",
      q: 1,
      r: -1,
      fromQ: 1,
      fromR: -1,
      targetQ: 1,
      targetR: -1,
      moveProgress: 1,
      waitTimer: 1.6,
      chilledTimer: 0,
    },
    {
      id: "frost",
      q: -1,
      r: 1,
      fromQ: -1,
      fromR: 1,
      targetQ: -1,
      targetR: 1,
      moveProgress: 1,
      waitTimer: 2.3,
      chilledTimer: 0,
    },
  ];
}

function buildTiles(theme: ThemeId): Record<string, TileState> {
  const tiles: Record<string, TileState> = {};
  for (const bp of buildThemeBlueprint(theme)) {
    const key = hexKey(bp.q, bp.r);
    tiles[key] = {
      key,
      q: bp.q,
      r: bp.r,
      terrain: bp.terrain,
      baseTerrain: bp.terrain,
      elevation: bp.elevation,
      baseElevation: bp.elevation,
      lantern: Boolean(bp.lantern),
      spire: Boolean(bp.spire),
      burningTimer: 0,
      regenTimer: 0,
      wallTimer: 0,
      pulse: 0,
    };
  }
  return tiles;
}

export function createWorld(theme: ThemeId = "frostfire", mode: ModeId = "ambient", seed = 0x51a77e1d): WorldState {
  const world: WorldState = {
    theme,
    preferredTheme: theme,
    mode,
    tiles: buildTiles(theme),
    pending: [],
    wisps: makeInitialWisps(),
    rngState: seed | 0,
    nextReactionId: 1,
    elapsed: 0,
    puzzleIndex: 0,
    puzzleClicks: 0,
    puzzleVineBursts: 0,
    puzzleSolved: false,
    puzzleAdvanceTimer: 0,
    events: [],
  };
  if (mode === "puzzle") {
    loadPuzzle(world, 0);
  }
  return world;
}

export function getActivePuzzle(world: WorldState): PuzzleDef {
  return PUZZLES[world.puzzleIndex % PUZZLES.length];
}

export function countPuzzleProgress(world: WorldState): { done: number; total: number } {
  const puzzle = getActivePuzzle(world);
  let done = 0;
  for (const target of puzzle.targets) {
    const tile = world.tiles[hexKey(target.q, target.r)];
    if (tile && tile.terrain === target.want) {
      done++;
    }
  }
  return { done, total: puzzle.targets.length };
}

export function loadPuzzle(world: WorldState, index: number): void {
  const safeIndex = ((index % PUZZLES.length) + PUZZLES.length) % PUZZLES.length;
  const puzzle = PUZZLES[safeIndex];
  world.theme = puzzle.theme;
  world.tiles = buildTiles(puzzle.theme);
  world.pending = [];
  world.puzzleIndex = safeIndex;
  world.puzzleClicks = 0;
  world.puzzleVineBursts = 0;
  world.puzzleSolved = false;
  world.puzzleAdvanceTimer = 0;
  world.events = [];

  for (const ov of puzzle.overrides) {
    const key = hexKey(ov.q, ov.r);
    const tile = world.tiles[key];
    if (!tile) continue;
    tile.terrain = ov.terrain;
    tile.baseTerrain = ov.terrain;
    tile.elevation = ov.elevation;
    tile.baseElevation = ov.elevation;
    if (ov.lantern !== undefined) tile.lantern = ov.lantern;
    if (ov.spire !== undefined) tile.spire = ov.spire;
    tile.burningTimer = 0;
    tile.regenTimer = 0;
    tile.wallTimer = 0;
    tile.pulse = 0.25;
  }
}

export function setTheme(world: WorldState, theme: ThemeId): void {
  world.preferredTheme = theme;
  world.theme = theme;
  if (world.mode === "puzzle") {
    // Preserve puzzle layout while updating ambient sky/palette theme.
    return;
  }
  world.tiles = buildTiles(theme);
  world.pending = [];
  world.wisps = makeInitialWisps();
}

export function setMode(world: WorldState, mode: ModeId): void {
  world.mode = mode;
  world.pending = [];
  world.events = [];
  if (mode === "puzzle") {
    loadPuzzle(world, world.puzzleIndex);
  } else {
    world.theme = world.preferredTheme;
    world.tiles = buildTiles(world.theme);
    world.wisps = makeInitialWisps();
    world.puzzleSolved = false;
    world.puzzleAdvanceTimer = 0;
  }
}

export function resetCurrentMode(world: WorldState): void {
  if (world.mode === "puzzle") {
    loadPuzzle(world, world.puzzleIndex);
  } else {
    world.tiles = buildTiles(world.theme);
    world.pending = [];
    world.wisps = makeInitialWisps();
  }
}

export function drainEvents(world: WorldState): ReactionEvent[] {
  if (world.events.length === 0) return [];
  const copy = world.events;
  world.events = [];
  return copy;
}

function emit(world: WorldState, ev: ReactionEvent): void {
  world.events.push(ev);
}

function schedule(
  world: WorldState,
  targetKey: string,
  kind: "wildfire" | "vine_burst" | "steam_wave" | "frost_wave",
  delay: number,
  originKey: string,
  ring: number,
): void {
  // Avoid queuing duplicate identical reaction on the same tile.
  for (const p of world.pending) {
    if (p.targetKey === targetKey && p.kind === kind) return;
  }
  world.pending.push({
    id: world.nextReactionId++,
    targetKey,
    kind,
    delay,
    originKey,
    ring,
  });
}

function isFlammable(t: TerrainKind): boolean {
  return t === "grass" || t === "forest";
}

function setRegenIfAllowed(world: WorldState, tile: TileState, seconds: number): void {
  tile.regenTimer = world.mode === "puzzle" ? 0 : seconds;
}

function applyFire(world: WorldState, tile: TileState, fromUser: boolean): void {
  if (tile.terrain === "void") {
    emit(world, { kind: "fizzle", q: tile.q, r: tile.r, ring: 0, brush: "fire" });
    return;
  }

  if (tile.terrain === "vines") {
    tile.terrain = "scorched";
    tile.burningTimer = 1.9;
    tile.pulse = 1;
    setRegenIfAllowed(world, tile, REGEN_SCORCHED_SEC);
    if (world.mode === "puzzle") world.puzzleVineBursts++;
    emit(world, { kind: "vine_burst", q: tile.q, r: tile.r, ring: 0, brush: "fire" });

    // Chain-detonate connected vines and softly singe neighboring flora.
    const seen = new Set<string>([tile.key]);
    const queue: Array<{ key: string; ring: number }> = [{ key: tile.key, ring: 0 }];
    while (queue.length > 0) {
      const cur = queue.shift()!;
      if (cur.ring >= 3) continue;
      const cc = parseHexKey(cur.key);
      for (const n of hexNeighbors(cc.q, cc.r)) {
        const nk = hexKey(n.q, n.r);
        if (seen.has(nk)) continue;
        const nt = world.tiles[nk];
        if (!nt) continue;
        if (nt.terrain === "vines") {
          seen.add(nk);
          schedule(world, nk, "vine_burst", (cur.ring + 1) * 0.18, tile.key, cur.ring + 1);
          queue.push({ key: nk, ring: cur.ring + 1 });
        } else if (isFlammable(nt.terrain) && cur.ring === 0) {
          seen.add(nk);
          schedule(world, nk, "wildfire", 0.34, tile.key, 1);
        }
      }
    }
    return;
  }

  if (isFlammable(tile.terrain)) {
    tile.terrain = "scorched";
    tile.burningTimer = 1.65;
    tile.pulse = 1;
    setRegenIfAllowed(world, tile, REGEN_SCORCHED_SEC);
    emit(world, { kind: "ignite", q: tile.q, r: tile.r, ring: 0, brush: "fire" });

    // Rippling 3-ring wildfire spread across connected grass/forest (or vines).
    const visited = new Set<string>([tile.key]);
    const bfs: Array<{ key: string; ring: number }> = [{ key: tile.key, ring: 0 }];
    while (bfs.length > 0) {
      const cur = bfs.shift()!;
      if (cur.ring >= 3) continue;
      const cc = parseHexKey(cur.key);
      for (const n of hexNeighbors(cc.q, cc.r)) {
        const nk = hexKey(n.q, n.r);
        if (visited.has(nk)) continue;
        const nt = world.tiles[nk];
        if (!nt) continue;
        if (isFlammable(nt.terrain) || nt.terrain === "vines") {
          visited.add(nk);
          const nextRing = cur.ring + 1;
          schedule(
            world,
            nk,
            nt.terrain === "vines" ? "vine_burst" : "wildfire",
            nextRing * 0.28,
            tile.key,
            nextRing,
          );
          bfs.push({ key: nk, ring: nextRing });
        }
      }
    }
    return;
  }

  if (tile.terrain === "river") {
    tile.terrain = "steam";
    tile.burningTimer = 0;
    tile.pulse = 1;
    setRegenIfAllowed(world, tile, REGEN_STEAM_SEC);
    emit(world, { kind: "steam", q: tile.q, r: tile.r, ring: 0, brush: "fire" });
    // Splash up to 2 adjacent river tiles into billowing steam.
    let splashed = 0;
    for (const n of hexNeighbors(tile.q, tile.r)) {
      if (splashed >= 2) break;
      const nt = world.tiles[hexKey(n.q, n.r)];
      if (nt && nt.terrain === "river") {
        schedule(world, nt.key, "steam_wave", 0.16 + splashed * 0.08, tile.key, 1);
        splashed++;
      }
    }
    return;
  }

  if (tile.terrain === "ice" || tile.terrain === "snow") {
    const wasIce = tile.terrain === "ice";
    tile.terrain = "river";
    tile.burningTimer = 0;
    tile.pulse = 1;
    setRegenIfAllowed(world, tile, tile.baseTerrain === "ice" ? REGEN_ICE_THAW_SEC : 0);
    emit(world, { kind: "melt", q: tile.q, r: tile.r, ring: 0, brush: "fire" });
    if (wasIce) {
      let thawed = 0;
      for (const n of hexNeighbors(tile.q, tile.r)) {
        if (thawed >= 2) break;
        const nt = world.tiles[hexKey(n.q, n.r)];
        if (nt && nt.terrain === "ice") {
          nt.terrain = "river";
          nt.pulse = 0.85;
          setRegenIfAllowed(world, nt, nt.baseTerrain === "ice" ? REGEN_ICE_THAW_SEC : 0);
          emit(world, { kind: "melt", q: nt.q, r: nt.r, ring: 1, brush: "fire" });
          thawed++;
        }
      }
    }
    return;
  }

  if (tile.terrain === "plains") {
    tile.terrain = "scorched";
    tile.burningTimer = 1.2;
    tile.pulse = 0.8;
    setRegenIfAllowed(world, tile, REGEN_SCORCHED_SEC);
    emit(world, { kind: "ignite", q: tile.q, r: tile.r, ring: 0, brush: "fire" });
    return;
  }

  if (fromUser) {
    tile.pulse = 0.55;
    emit(world, { kind: "fizzle", q: tile.q, r: tile.r, ring: 0, brush: "fire" });
  }
}

function applyFrost(world: WorldState, tile: TileState, fromUser: boolean): void {
  // Chill any Fire Wisp within distance 2.
  for (const wisp of world.wisps) {
    if (wisp.id === "fire" && hexDist({ q: wisp.q, r: wisp.r }, tile) <= 2) {
      wisp.chilledTimer = 3.2;
      emit(world, { kind: "wisp_chill", q: wisp.q, r: wisp.r, ring: 0, brush: "frost" });
    }
  }

  if (tile.terrain === "void") {
    emit(world, { kind: "fizzle", q: tile.q, r: tile.r, ring: 0, brush: "frost" });
    return;
  }

  if (tile.terrain === "river") {
    tile.terrain = "ice";
    tile.burningTimer = 0;
    tile.pulse = 1;
    setRegenIfAllowed(world, tile, world.theme === "glacial" ? 0 : REGEN_ICE_THAW_SEC);
    emit(world, { kind: "freeze", q: tile.q, r: tile.r, ring: 0, brush: "frost" });
    let frozen = 0;
    for (const n of hexNeighbors(tile.q, tile.r)) {
      if (frozen >= 2) break;
      const nt = world.tiles[hexKey(n.q, n.r)];
      if (nt && nt.terrain === "river") {
        schedule(world, nt.key, "frost_wave", 0.14 + frozen * 0.08, tile.key, 1);
        frozen++;
      }
    }
    return;
  }

  if (tile.terrain === "steam" || tile.terrain === "scorched" || tile.burningTimer > 0) {
    tile.terrain = "snow";
    tile.burningTimer = 0;
    tile.pulse = 1;
    // Cancel pending wildfire targeting this tile.
    world.pending = world.pending.filter((p) => p.targetKey !== tile.key);
    setRegenIfAllowed(world, tile, world.theme === "glacial" ? 0 : REGEN_SNOW_THAW_SEC);
    emit(world, { kind: "cool", q: tile.q, r: tile.r, ring: 0, brush: "frost" });

    // Cool adjacent scorched/burning tiles in ring 1 gently.
    for (const n of hexNeighbors(tile.q, tile.r)) {
      const nt = world.tiles[hexKey(n.q, n.r)];
      if (nt && (nt.terrain === "scorched" || nt.terrain === "steam" || nt.burningTimer > 0)) {
        nt.terrain = "snow";
        nt.burningTimer = 0;
        nt.pulse = 0.85;
        world.pending = world.pending.filter((p) => p.targetKey !== nt.key);
        setRegenIfAllowed(world, nt, world.theme === "glacial" ? 0 : REGEN_SNOW_THAW_SEC);
        emit(world, { kind: "cool", q: nt.q, r: nt.r, ring: 1, brush: "frost" });
      }
    }
    return;
  }

  if (tile.terrain === "vines") {
    tile.terrain = "ice";
    tile.pulse = 1;
    setRegenIfAllowed(world, tile, REGEN_ICE_THAW_SEC);
    emit(world, { kind: "freeze", q: tile.q, r: tile.r, ring: 0, brush: "frost" });
    return;
  }

  if (tile.terrain === "grass" || tile.terrain === "forest" || tile.terrain === "plains") {
    tile.terrain = "snow";
    tile.pulse = 0.9;
    setRegenIfAllowed(world, tile, world.theme === "glacial" ? 0 : REGEN_SNOW_THAW_SEC);
    emit(world, { kind: "cool", q: tile.q, r: tile.r, ring: 0, brush: "frost" });
    return;
  }

  if (fromUser) {
    tile.pulse = 0.55;
    emit(world, { kind: "freeze", q: tile.q, r: tile.r, ring: 0, brush: "frost" });
  }
}

function applyWall(world: WorldState, tile: TileState): void {
  if (tile.terrain === "void") {
    emit(world, { kind: "fizzle", q: tile.q, r: tile.r, ring: 0, brush: "wall" });
    return;
  }

  if (tile.terrain === "wall") {
    tile.terrain = tile.baseTerrain === "wall" ? "plains" : tile.baseTerrain;
    tile.elevation = tile.baseElevation;
    tile.wallTimer = 0;
    tile.pulse = 0.85;
    emit(world, { kind: "wall_down", q: tile.q, r: tile.r, ring: 0, brush: "wall" });
    return;
  }

  tile.terrain = "wall";
  tile.burningTimer = 0;
  tile.regenTimer = 0;
  tile.elevation = Math.min(2, tile.baseElevation + 1) as Elevation;
  tile.wallTimer = world.mode === "puzzle" ? 0 : WALL_AUTO_SETTLE_SEC;
  tile.pulse = 1;
  world.pending = world.pending.filter((p) => p.targetKey !== tile.key);
  emit(world, { kind: "wall_up", q: tile.q, r: tile.r, ring: 0, brush: "wall" });
}

function canSproutVine(t: TerrainKind): boolean {
  return t === "plains" || t === "grass" || t === "scorched" || t === "snow" || t === "forest";
}

function applyVine(world: WorldState, tile: TileState): void {
  let sprouted = 0;
  if (canSproutVine(tile.terrain)) {
    tile.terrain = "vines";
    tile.burningTimer = 0;
    tile.regenTimer = 0;
    tile.pulse = 1;
    world.pending = world.pending.filter((p) => p.targetKey !== tile.key);
    emit(world, { kind: "vine_sprout", q: tile.q, r: tile.r, ring: 0, brush: "vine" });
    sprouted++;
  }

  // Prefer puzzle target neighbors first so sprouting feels crisp and deterministic.
  const neighbors = hexNeighbors(tile.q, tile.r);
  if (world.mode === "puzzle") {
    const puzzle = getActivePuzzle(world);
    const targetKeys = new Set(puzzle.targets.map((tg) => hexKey(tg.q, tg.r)));
    neighbors.sort((a, b) => Number(targetKeys.has(hexKey(b.q, b.r))) - Number(targetKeys.has(hexKey(a.q, a.r))));
  }

  let spread = 0;
  for (const n of neighbors) {
    if (spread >= 2) break;
    const nt = world.tiles[hexKey(n.q, n.r)];
    if (!nt || !canSproutVine(nt.terrain)) continue;
    nt.terrain = "vines";
    nt.burningTimer = 0;
    nt.regenTimer = 0;
    nt.pulse = 0.85;
    world.pending = world.pending.filter((p) => p.targetKey !== nt.key);
    emit(world, { kind: "vine_sprout", q: nt.q, r: nt.r, ring: 1, brush: "vine" });
    spread++;
    sprouted++;
  }

  if (sprouted === 0) {
    emit(world, { kind: "fizzle", q: tile.q, r: tile.r, ring: 0, brush: "vine" });
  }
}

function applyRestore(world: WorldState, tile: TileState): void {
  const cluster = [tile, ...hexNeighbors(tile.q, tile.r).map((c) => world.tiles[hexKey(c.q, c.r)])];
  for (const t of cluster) {
    if (!t) continue;
    t.terrain = t.baseTerrain;
    t.elevation = t.baseElevation;
    t.burningTimer = 0;
    t.regenTimer = 0;
    t.wallTimer = 0;
    t.pulse = t.key === tile.key ? 1 : 0.72;
    world.pending = world.pending.filter((p) => p.targetKey !== t.key);
  }
  emit(world, { kind: "restore", q: tile.q, r: tile.r, ring: 0, brush: "restore" });
}

export function applyBrush(
  world: WorldState,
  q: number,
  r: number,
  brush: BrushKind,
  fromUser = true,
): boolean {
  const tile = world.tiles[hexKey(q, r)];
  if (!tile) return false;

  if (fromUser && world.mode === "puzzle" && !world.puzzleSolved) {
    world.puzzleClicks++;
  }

  switch (brush) {
    case "fire":
      applyFire(world, tile, fromUser);
      break;
    case "frost":
      applyFrost(world, tile, fromUser);
      break;
    case "wall":
      applyWall(world, tile);
      break;
    case "vine":
      applyVine(world, tile);
      break;
    case "restore":
      applyRestore(world, tile);
      break;
  }

  checkPuzzleCompletion(world);
  return true;
}

function checkPuzzleCompletion(world: WorldState): void {
  if (world.mode !== "puzzle" || world.puzzleSolved) return;
  const puzzle = getActivePuzzle(world);
  if (puzzle.requireVineBurst && world.puzzleVineBursts < 1) return;
  for (const target of puzzle.targets) {
    const t = world.tiles[hexKey(target.q, target.r)];
    if (!t || t.terrain !== target.want) return;
  }
  world.puzzleSolved = true;
  world.puzzleAdvanceTimer = PUZZLE_ADVANCE_DELAY_SEC;
  emit(world, { kind: "puzzle_solved", q: 0, r: 0, ring: 0 });
}

function processPendingReactions(world: WorldState, dt: number): void {
  if (world.pending.length === 0) return;
  const remaining = [];
  const fired = [];

  for (const p of world.pending) {
    p.delay -= dt;
    if (p.delay <= 0) {
      fired.push(p);
    } else {
      remaining.push(p);
    }
  }
  world.pending = remaining;

  for (const p of fired) {
    const tile = world.tiles[p.targetKey];
    if (!tile) continue;

    if (p.kind === "wildfire") {
      if (isFlammable(tile.terrain)) {
        tile.terrain = "scorched";
        tile.burningTimer = 1.4;
        tile.pulse = 0.92;
        setRegenIfAllowed(world, tile, REGEN_SCORCHED_SEC);
        emit(world, { kind: "wildfire", q: tile.q, r: tile.r, ring: p.ring, brush: "fire" });
      }
    } else if (p.kind === "vine_burst") {
      if (tile.terrain === "vines") {
        tile.terrain = "scorched";
        tile.burningTimer = 1.85;
        tile.pulse = 1;
        setRegenIfAllowed(world, tile, REGEN_SCORCHED_SEC);
        if (world.mode === "puzzle") world.puzzleVineBursts++;
        emit(world, { kind: "vine_burst", q: tile.q, r: tile.r, ring: p.ring, brush: "fire" });
      }
    } else if (p.kind === "steam_wave") {
      if (tile.terrain === "river") {
        tile.terrain = "steam";
        tile.pulse = 0.9;
        setRegenIfAllowed(world, tile, REGEN_STEAM_SEC);
        emit(world, { kind: "steam", q: tile.q, r: tile.r, ring: p.ring, brush: "fire" });
      }
    } else if (p.kind === "frost_wave") {
      if (tile.terrain === "river") {
        tile.terrain = "ice";
        tile.pulse = 0.9;
        setRegenIfAllowed(world, tile, world.theme === "glacial" ? 0 : REGEN_ICE_THAW_SEC);
        emit(world, { kind: "freeze", q: tile.q, r: tile.r, ring: p.ring, brush: "frost" });
      }
    }
  }

  checkPuzzleCompletion(world);
}

function chooseWispTarget(world: WorldState, wisp: WispState): TileState | null {
  const candidates: TileState[] = [];
  for (const coord of ISLAND_COORDS) {
    const t = world.tiles[hexKey(coord.q, coord.r)];
    if (!t || t.terrain === "void" || t.terrain === "wall") continue;
    const d = hexDist(wisp, coord);
    if (d === 0 || d > 2) continue;

    if (wisp.id === "fire") {
      if (t.terrain === "vines" || t.terrain === "ice" || t.terrain === "river" || isFlammable(t.terrain)) {
        candidates.push(t);
      }
    } else {
      if (t.terrain === "river" || t.terrain === "scorched" || t.terrain === "steam" || t.terrain === "grass") {
        candidates.push(t);
      }
    }
  }

  const pool =
    candidates.length > 0
      ? candidates
      : HEX_DIRS.map((d) => world.tiles[hexKey(wisp.q + d.q, wisp.r + d.r)]).filter(
          (t): t is TileState => Boolean(t && t.terrain !== "void" && t.terrain !== "wall"),
        );

  if (pool.length === 0) return null;
  const pick = randInt(world.rngState, pool.length);
  world.rngState = pick.nextState;
  return pool[pick.value];
}

function stepWisps(world: WorldState, dt: number): void {
  if (world.mode !== "ambient") return;

  for (const wisp of world.wisps) {
    if (wisp.chilledTimer > 0) {
      wisp.chilledTimer = Math.max(0, wisp.chilledTimer - dt);
    }
    const speedFactor = wisp.chilledTimer > 0 ? 0.38 : 1.0;

    if (wisp.moveProgress < 1) {
      wisp.moveProgress = Math.min(1, wisp.moveProgress + dt * 0.72 * speedFactor);
      if (wisp.moveProgress >= 1) {
        wisp.q = wisp.targetQ;
        wisp.r = wisp.targetR;
        const brush: BrushKind = wisp.id === "fire" ? "fire" : "frost";
        const tile = world.tiles[hexKey(wisp.q, wisp.r)];
        // Frost wisp occasionally sprouts emerald vines on calm plains for organic beauty.
        if (wisp.id === "frost" && tile && tile.terrain === "plains") {
          const r = randInt(world.rngState, 3);
          world.rngState = r.nextState;
          if (r.value === 0) {
            applyBrush(world, wisp.q, wisp.r, "vine", false);
          } else {
            applyBrush(world, wisp.q, wisp.r, brush, false);
          }
        } else {
          applyBrush(world, wisp.q, wisp.r, brush, false);
        }

        const wait = randRange(world.rngState, 2.4, 4.2);
        world.rngState = wait.nextState;
        wisp.waitTimer = wait.value;
      }
      continue;
    }

    wisp.waitTimer -= dt * speedFactor;
    if (wisp.waitTimer <= 0) {
      const next = chooseWispTarget(world, wisp);
      if (next) {
        wisp.fromQ = wisp.q;
        wisp.fromR = wisp.r;
        wisp.targetQ = next.q;
        wisp.targetR = next.r;
        wisp.moveProgress = 0;
      } else {
        wisp.waitTimer = 1.5;
      }
    }
  }
}

export function stepWorld(world: WorldState, dtRaw: number): void {
  const dt = Math.max(0, Math.min(dtRaw, 0.25));
  if (dt === 0) return;

  world.elapsed += dt;

  // Update per-tile timers and gentle self-regeneration so the island stays serene.
  for (const coord of ISLAND_COORDS) {
    const tile = world.tiles[hexKey(coord.q, coord.r)];
    if (!tile) continue;

    if (tile.pulse > 0) {
      tile.pulse = Math.max(0, tile.pulse - dt * 1.45);
    }
    if (tile.burningTimer > 0) {
      tile.burningTimer = Math.max(0, tile.burningTimer - dt);
    }
    if (tile.wallTimer > 0 && world.mode !== "puzzle") {
      tile.wallTimer -= dt;
      if (tile.wallTimer <= 0) {
        tile.wallTimer = 0;
        if (tile.terrain === "wall") {
          tile.terrain = tile.baseTerrain === "wall" ? "plains" : tile.baseTerrain;
          tile.elevation = tile.baseElevation;
          tile.pulse = 0.6;
          emit(world, { kind: "wall_down", q: tile.q, r: tile.r, ring: 0, brush: "wall" });
        }
      }
    }
    if (tile.regenTimer > 0 && world.mode !== "puzzle") {
      tile.regenTimer -= dt;
      if (tile.regenTimer <= 0) {
        tile.regenTimer = 0;
        if (tile.terrain !== tile.baseTerrain && tile.terrain !== "wall") {
          if (tile.terrain === "steam") {
            tile.terrain = "river";
          } else {
            tile.terrain = tile.baseTerrain;
          }
          tile.elevation = tile.baseElevation;
          tile.pulse = 0.45;
        }
      }
    }
  }

  processPendingReactions(world, dt);
  stepWisps(world, dt);

  if (world.mode === "puzzle" && world.puzzleSolved) {
    world.puzzleAdvanceTimer -= dt;
    if (world.puzzleAdvanceTimer <= 0) {
      loadPuzzle(world, world.puzzleIndex + 1);
    }
  }
}

/** Advances the simulation by a larger duration in small deterministic substeps (ideal for tests). */
export function advanceWorld(world: WorldState, totalSeconds: number, step = 0.1): void {
  let rem = totalSeconds;
  while (rem > 1e-9) {
    const dt = Math.min(rem, step);
    stepWorld(world, dt);
    rem -= dt;
  }
}
