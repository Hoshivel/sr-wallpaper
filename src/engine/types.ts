// Core domain types for the deterministic floating hex island engine.

export type LocaleId = "zh-TW" | "zh-CN" | "en" | "ja";

export type ThemeId = "frostfire" | "starmark" | "glacial";

export type ModeId = "sandbox" | "puzzle" | "ambient";

export type BrushKind = "fire" | "frost" | "wall" | "vine" | "restore";

export type TerrainKind =
  | "plains"
  | "grass"
  | "forest"
  | "river"
  | "ice"
  | "snow"
  | "scorched"
  | "steam"
  | "wall"
  | "vines"
  | "void";

export type Elevation = 0 | 1 | 2;

export interface HexCoord {
  q: number;
  r: number;
}

export interface TileBlueprint {
  q: number;
  r: number;
  terrain: TerrainKind;
  elevation: Elevation;
  lantern?: boolean;
  spire?: boolean;
}

export interface TileState {
  key: string;
  q: number;
  r: number;
  terrain: TerrainKind;
  baseTerrain: TerrainKind;
  elevation: Elevation;
  baseElevation: Elevation;
  lantern: boolean;
  spire: boolean;
  /** Remaining burn flicker duration in seconds (visual & cooling). */
  burningTimer: number;
  /** Remaining auto-settle / regeneration delay in seconds. */
  regenTimer: number;
  /** Remaining raised-wall lifetime in seconds (0 = permanent until toggled). */
  wallTimer: number;
  /** Brief flash pulse [0..1] when transformed by a reaction. */
  pulse: number;
}

export interface PendingReaction {
  id: number;
  targetKey: string;
  kind: "wildfire" | "vine_burst" | "steam_wave" | "frost_wave";
  delay: number;
  originKey: string;
  ring: number;
}

export interface WispState {
  id: "fire" | "frost";
  q: number;
  r: number;
  targetQ: number;
  targetR: number;
  fromQ: number;
  fromR: number;
  /** Move interpolation progress [0..1]. */
  moveProgress: number;
  /** Remaining rest duration before choosing next tile. */
  waitTimer: number;
  /** Remaining chill slowdown timer applied by frost brush. */
  chilledTimer: number;
}

export type ReactionEventKind =
  | "ignite"
  | "wildfire"
  | "steam"
  | "melt"
  | "vine_burst"
  | "freeze"
  | "cool"
  | "wall_up"
  | "wall_down"
  | "vine_sprout"
  | "restore"
  | "wisp_chill"
  | "puzzle_step"
  | "puzzle_solved"
  | "fizzle";

export interface ReactionEvent {
  kind: ReactionEventKind;
  q: number;
  r: number;
  ring: number;
  brush?: BrushKind;
}

export interface PuzzleTarget {
  q: number;
  r: number;
  want: TerrainKind;
  hintBrush: BrushKind;
}

export interface PuzzleSolutionStep {
  q: number;
  r: number;
  brush: BrushKind;
}

export interface PuzzleDef {
  id:
    | "melt_brook"
    | "freeze_crossing"
    | "vine_burst"
    | "steam_veil"
    | "cool_embers"
    | "sanctuary_triad";
  theme: ThemeId;
  parClicks: number;
  recommendedBrush: BrushKind;
  overrides: TileBlueprint[];
  targets: PuzzleTarget[];
  requireVineBurst?: boolean;
  solution: PuzzleSolutionStep[];
}

export interface WorldState {
  theme: ThemeId;
  preferredTheme: ThemeId;
  mode: ModeId;
  tiles: Record<string, TileState>;
  pending: PendingReaction[];
  wisps: [WispState, WispState];
  rngState: number;
  nextReactionId: number;
  elapsed: number;
  puzzleIndex: number;
  puzzleClicks: number;
  puzzleVineBursts: number;
  puzzleSolved: boolean;
  puzzleAdvanceTimer: number;
  events: ReactionEvent[];
}
