// Six calm, handcrafted deterministic micro-puzzles solvable in 1-3 clicks.
import type { PuzzleDef } from "./types.ts";

export const PUZZLES: readonly PuzzleDef[] = [
  {
    id: "melt_brook",
    theme: "frostfire",
    parClicks: 1,
    recommendedBrush: "fire",
    overrides: [
      { q: -1, r: 0, terrain: "ice", elevation: 0 },
      { q: 0, r: 0, terrain: "ice", elevation: 0 },
      { q: 1, r: 0, terrain: "ice", elevation: 0 },
      { q: 0, r: -1, terrain: "snow", elevation: 1 },
      { q: 0, r: 1, terrain: "grass", elevation: 1 },
    ],
    targets: [
      { q: -1, r: 0, want: "river", hintBrush: "fire" },
      { q: 0, r: 0, want: "river", hintBrush: "fire" },
      { q: 1, r: 0, want: "river", hintBrush: "fire" },
    ],
    solution: [{ q: 0, r: 0, brush: "fire" }],
  },
  {
    id: "freeze_crossing",
    theme: "glacial",
    parClicks: 1,
    recommendedBrush: "frost",
    overrides: [
      { q: -1, r: 1, terrain: "river", elevation: 0 },
      { q: 0, r: 1, terrain: "river", elevation: 0 },
      { q: 1, r: 0, terrain: "river", elevation: 0 },
      { q: 0, r: 0, terrain: "snow", elevation: 1 },
    ],
    targets: [
      { q: -1, r: 1, want: "ice", hintBrush: "frost" },
      { q: 0, r: 1, want: "ice", hintBrush: "frost" },
      { q: 1, r: 0, want: "ice", hintBrush: "frost" },
    ],
    solution: [{ q: 0, r: 1, brush: "frost" }],
  },
  {
    id: "vine_burst",
    theme: "frostfire",
    parClicks: 2,
    recommendedBrush: "vine",
    overrides: [
      { q: 0, r: 0, terrain: "grass", elevation: 1 },
      { q: 1, r: 0, terrain: "grass", elevation: 1 },
      { q: 1, r: -1, terrain: "grass", elevation: 1 },
      { q: 0, r: -1, terrain: "plains", elevation: 1 },
      { q: -1, r: 0, terrain: "plains", elevation: 1 },
      { q: -1, r: 1, terrain: "plains", elevation: 1 },
      { q: 0, r: 1, terrain: "plains", elevation: 1 },
    ],
    targets: [
      { q: 0, r: 0, want: "scorched", hintBrush: "fire" },
      { q: 1, r: 0, want: "scorched", hintBrush: "fire" },
      { q: 1, r: -1, want: "scorched", hintBrush: "fire" },
    ],
    requireVineBurst: true,
    solution: [
      { q: 0, r: 0, brush: "vine" },
      { q: 0, r: 0, brush: "fire" },
    ],
  },
  {
    id: "steam_veil",
    theme: "starmark",
    parClicks: 1,
    recommendedBrush: "fire",
    overrides: [
      { q: 0, r: 0, terrain: "river", elevation: 0 },
      { q: 1, r: 0, terrain: "river", elevation: 0 },
      { q: 0, r: -1, terrain: "river", elevation: 0 },
      { q: -1, r: 0, terrain: "plains", elevation: 1 },
      { q: 0, r: 1, terrain: "plains", elevation: 1 },
    ],
    targets: [
      { q: 0, r: 0, want: "steam", hintBrush: "fire" },
      { q: 1, r: 0, want: "steam", hintBrush: "fire" },
      { q: 0, r: -1, want: "steam", hintBrush: "fire" },
    ],
    solution: [{ q: 0, r: 0, brush: "fire" }],
  },
  {
    id: "cool_embers",
    theme: "frostfire",
    parClicks: 2,
    recommendedBrush: "frost",
    overrides: [
      { q: -2, r: 0, terrain: "scorched", elevation: 1 },
      { q: -1, r: 0, terrain: "scorched", elevation: 1 },
      { q: 0, r: 0, terrain: "plains", elevation: 1 },
      { q: 1, r: 0, terrain: "scorched", elevation: 1 },
      { q: 2, r: 0, terrain: "scorched", elevation: 1 },
    ],
    targets: [
      { q: -2, r: 0, want: "snow", hintBrush: "frost" },
      { q: -1, r: 0, want: "snow", hintBrush: "frost" },
      { q: 1, r: 0, want: "snow", hintBrush: "frost" },
      { q: 2, r: 0, want: "snow", hintBrush: "frost" },
    ],
    solution: [
      { q: -1, r: 0, brush: "frost" },
      { q: 1, r: 0, brush: "frost" },
    ],
  },
  {
    id: "sanctuary_triad",
    theme: "starmark",
    parClicks: 3,
    recommendedBrush: "wall",
    overrides: [
      { q: 0, r: 0, terrain: "plains", elevation: 1, spire: false },
      { q: 0, r: -1, terrain: "river", elevation: 0 },
      { q: 1, r: -1, terrain: "plains", elevation: 1 },
      { q: -1, r: 0, terrain: "plains", elevation: 1 },
      { q: 1, r: 0, terrain: "plains", elevation: 1 },
      { q: 0, r: 1, terrain: "plains", elevation: 1 },
      { q: -1, r: 1, terrain: "scorched", elevation: 1 },
    ],
    targets: [
      { q: 0, r: 0, want: "wall", hintBrush: "wall" },
      { q: 0, r: -1, want: "ice", hintBrush: "frost" },
      { q: -1, r: 1, want: "vines", hintBrush: "vine" },
    ],
    solution: [
      { q: 0, r: 0, brush: "wall" },
      { q: 0, r: -1, brush: "frost" },
      { q: -1, r: 1, brush: "vine" },
    ],
  },
];
