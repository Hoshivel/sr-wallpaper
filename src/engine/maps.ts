// Three sculpted 37-hex floating island dioramas with distinct visual identities.
import { ISLAND_COORDS, hexKey } from "./hex.ts";
import type { Elevation, TerrainKind, ThemeId, TileBlueprint } from "./types.ts";

interface CellSpec {
  t: TerrainKind;
  e: Elevation;
  lantern?: boolean;
  spire?: boolean;
}

const FROSTFIRE_SPEC: Record<string, CellSpec> = {
  // r = -3 (northern snow ridge)
  "0,-3": { t: "snow", e: 2 },
  "1,-3": { t: "snow", e: 2 },
  "2,-3": { t: "ice", e: 1 },
  "3,-3": { t: "snow", e: 1 },
  // r = -2
  "-1,-2": { t: "forest", e: 1 },
  "0,-2": { t: "snow", e: 2, lantern: true },
  "1,-2": { t: "river", e: 0 },
  "2,-2": { t: "snow", e: 1 },
  "3,-2": { t: "forest", e: 1 },
  // r = -1
  "-2,-1": { t: "forest", e: 1 },
  "-1,-1": { t: "grass", e: 1 },
  "0,-1": { t: "river", e: 0 },
  "1,-1": { t: "grass", e: 1 },
  "2,-1": { t: "grass", e: 1, lantern: true },
  "3,-1": { t: "plains", e: 0 },
  // r = 0 (center sanctuary)
  "-3,0": { t: "plains", e: 0 },
  "-2,0": { t: "grass", e: 1 },
  "-1,0": { t: "grass", e: 1, lantern: true },
  "0,0": { t: "river", e: 0 },
  "1,0": { t: "grass", e: 1 },
  "2,0": { t: "forest", e: 1 },
  "3,0": { t: "plains", e: 0 },
  // r = 1
  "-3,1": { t: "forest", e: 0 },
  "-2,1": { t: "grass", e: 1 },
  "-1,1": { t: "river", e: 0 },
  "0,1": { t: "vines", e: 1 },
  "1,1": { t: "forest", e: 1 },
  "2,1": { t: "grass", e: 0 },
  // r = 2
  "-3,2": { t: "plains", e: 0 },
  "-2,2": { t: "river", e: 0 },
  "-1,2": { t: "grass", e: 0, lantern: true },
  "0,2": { t: "forest", e: 1 },
  "1,2": { t: "plains", e: 0 },
  // r = 3 (southern warm overlook)
  "-3,3": { t: "ice", e: 0 },
  "-2,3": { t: "plains", e: 0 },
  "-1,3": { t: "grass", e: 0 },
  "0,3": { t: "plains", e: 0 },
};

const STARMARK_SPEC: Record<string, CellSpec> = {
  // r = -3
  "0,-3": { t: "void", e: 0 },
  "1,-3": { t: "plains", e: 1 },
  "2,-3": { t: "ice", e: 1 },
  "3,-3": { t: "void", e: 0 },
  // r = -2
  "-1,-2": { t: "plains", e: 1 },
  "0,-2": { t: "ice", e: 1 },
  "1,-2": { t: "plains", e: 1, lantern: true },
  "2,-2": { t: "grass", e: 1 },
  "3,-2": { t: "plains", e: 0 },
  // r = -1
  "-2,-1": { t: "ice", e: 1 },
  "-1,-1": { t: "plains", e: 2 },
  "0,-1": { t: "plains", e: 2 },
  "1,-1": { t: "snow", e: 2 },
  "2,-1": { t: "river", e: 1 },
  "3,-1": { t: "plains", e: 0 },
  // r = 0 (elevated crystalline spire)
  "-3,0": { t: "plains", e: 0 },
  "-2,0": { t: "grass", e: 1 },
  "-1,0": { t: "snow", e: 2 },
  "0,0": { t: "plains", e: 2, spire: true },
  "1,0": { t: "snow", e: 2 },
  "2,0": { t: "grass", e: 1 },
  "3,0": { t: "void", e: 0 },
  // r = 1
  "-3,1": { t: "void", e: 0 },
  "-2,1": { t: "river", e: 1 },
  "-1,1": { t: "plains", e: 2 },
  "0,1": { t: "vines", e: 2 },
  "1,1": { t: "plains", e: 2 },
  "2,1": { t: "ice", e: 1 },
  // r = 2
  "-3,2": { t: "plains", e: 0 },
  "-2,2": { t: "grass", e: 1 },
  "-1,2": { t: "plains", e: 1, lantern: true },
  "0,2": { t: "ice", e: 1 },
  "1,2": { t: "plains", e: 1 },
  // r = 3
  "-3,3": { t: "void", e: 0 },
  "-2,3": { t: "ice", e: 0 },
  "-1,3": { t: "plains", e: 1 },
  "0,3": { t: "void", e: 0 },
};

const GLACIAL_SPEC: Record<string, CellSpec> = {
  // r = -3
  "0,-3": { t: "snow", e: 2 },
  "1,-3": { t: "ice", e: 1 },
  "2,-3": { t: "snow", e: 2 },
  "3,-3": { t: "void", e: 0 },
  // r = -2
  "-1,-2": { t: "void", e: 0 },
  "0,-2": { t: "snow", e: 2 },
  "1,-2": { t: "ice", e: 0 },
  "2,-2": { t: "forest", e: 1 },
  "3,-2": { t: "snow", e: 1 },
  // r = -1
  "-2,-1": { t: "snow", e: 1 },
  "-1,-1": { t: "snow", e: 1, lantern: true },
  "0,-1": { t: "ice", e: 0 },
  "1,-1": { t: "river", e: 0 },
  "2,-1": { t: "snow", e: 1 },
  "3,-1": { t: "void", e: 0 },
  // r = 0
  "-3,0": { t: "snow", e: 1 },
  "-2,0": { t: "forest", e: 1 },
  "-1,0": { t: "river", e: 0 },
  "0,0": { t: "ice", e: 0 },
  "1,0": { t: "snow", e: 1, lantern: true },
  "2,0": { t: "snow", e: 2 },
  "3,0": { t: "snow", e: 1 },
  // r = 1
  "-3,1": { t: "void", e: 0 },
  "-2,1": { t: "snow", e: 1 },
  "-1,1": { t: "ice", e: 0 },
  "0,1": { t: "snow", e: 1 },
  "1,1": { t: "forest", e: 1 },
  "2,1": { t: "void", e: 0 },
  // r = 2
  "-3,2": { t: "snow", e: 1 },
  "-2,2": { t: "forest", e: 1 },
  "-1,2": { t: "ice", e: 0 },
  "0,2": { t: "snow", e: 2 },
  "1,2": { t: "snow", e: 1 },
  // r = 3
  "-3,3": { t: "void", e: 0 },
  "-2,3": { t: "snow", e: 1 },
  "-1,3": { t: "ice", e: 0 },
  "0,3": { t: "snow", e: 1 },
};

const THEME_SPECS: Record<ThemeId, Record<string, CellSpec>> = {
  frostfire: FROSTFIRE_SPEC,
  starmark: STARMARK_SPEC,
  glacial: GLACIAL_SPEC,
};

export const THEME_IDS: readonly ThemeId[] = ["frostfire", "starmark", "glacial"];

export function buildThemeBlueprint(theme: ThemeId): TileBlueprint[] {
  const spec = THEME_SPECS[theme];
  return ISLAND_COORDS.map(({ q, r }) => {
    const cell = spec[hexKey(q, r)] ?? { t: "plains" as TerrainKind, e: 0 as Elevation };
    return {
      q,
      r,
      terrain: cell.t,
      elevation: cell.e,
      lantern: cell.lantern,
      spire: cell.spire,
    };
  });
}
