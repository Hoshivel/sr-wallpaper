// Curated serene twilight palettes for the three floating hex island themes.
import type { TerrainKind, ThemeId } from "../engine/types.ts";

export interface TerrainPalette {
  top: string;
  topAccent: string;
  sideLeft: string;
  sideRight: string;
  stroke: string;
}

export interface ThemePalette {
  skyTop: string;
  skyMid: string;
  skyBottom: string;
  nebulaA: string;
  nebulaB: string;
  auroraA: string;
  auroraB: string;
  starColor: string;
  islandGlow: string;
  underRockDark: string;
  underRockMid: string;
  underRockLight: string;
  accent: string;
  terrain: Record<TerrainKind, TerrainPalette>;
}

const FROSTFIRE_PALETTE: ThemePalette = {
  skyTop: "#0a1020",
  skyMid: "#13203b",
  skyBottom: "#1d2744",
  nebulaA: "rgba(96, 146, 224, 0.22)",
  nebulaB: "rgba(235, 148, 92, 0.14)",
  auroraA: "rgba(110, 200, 210, 0.10)",
  auroraB: "rgba(148, 130, 232, 0.10)",
  starColor: "#dce8ff",
  islandGlow: "rgba(104, 178, 220, 0.22)",
  underRockDark: "#1a2030",
  underRockMid: "#293349",
  underRockLight: "#3b4863",
  accent: "#f4b179",
  terrain: {
    plains: {
      top: "#556862",
      topAccent: "#677d74",
      sideLeft: "#39434b",
      sideRight: "#2c343d",
      stroke: "rgba(195, 218, 205, 0.26)",
    },
    grass: {
      top: "#4a7f6c",
      topAccent: "#5f9a82",
      sideLeft: "#324943",
      sideRight: "#253733",
      stroke: "rgba(165, 224, 198, 0.28)",
    },
    forest: {
      top: "#315f55",
      topAccent: "#447a6b",
      sideLeft: "#263b38",
      sideRight: "#1b2c2a",
      stroke: "rgba(142, 202, 180, 0.24)",
    },
    river: {
      top: "#2f7da3",
      topAccent: "#55a8cc",
      sideLeft: "#204e68",
      sideRight: "#163a50",
      stroke: "rgba(155, 222, 248, 0.34)",
    },
    ice: {
      top: "#9ad6ee",
      topAccent: "#d4f2ff",
      sideLeft: "#5c8fa8",
      sideRight: "#436d85",
      stroke: "rgba(225, 248, 255, 0.55)",
    },
    snow: {
      top: "#d6e4f2",
      topAccent: "#f1f7fd",
      sideLeft: "#7d93ad",
      sideRight: "#5c708a",
      stroke: "rgba(240, 248, 255, 0.45)",
    },
    scorched: {
      top: "#5b413c",
      topAccent: "#9a5233",
      sideLeft: "#382828",
      sideRight: "#271b1c",
      stroke: "rgba(232, 134, 84, 0.32)",
    },
    steam: {
      top: "#b6ccd9",
      topAccent: "#e4f1f8",
      sideLeft: "#687e8f",
      sideRight: "#4d6171",
      stroke: "rgba(226, 240, 248, 0.45)",
    },
    wall: {
      top: "#9aa5b6",
      topAccent: "#c7d1df",
      sideLeft: "#5c6678",
      sideRight: "#424a59",
      stroke: "rgba(215, 226, 242, 0.42)",
    },
    vines: {
      top: "#3a9470",
      topAccent: "#67d89d",
      sideLeft: "#275244",
      sideRight: "#1c3c32",
      stroke: "rgba(130, 242, 184, 0.46)",
    },
    void: {
      top: "#101628",
      topAccent: "#222e4f",
      sideLeft: "#0c1120",
      sideRight: "#080c17",
      stroke: "rgba(116, 138, 200, 0.25)",
    },
  },
};

const STARMARK_PALETTE: ThemePalette = {
  skyTop: "#090b1a",
  skyMid: "#19183a",
  skyBottom: "#25204d",
  nebulaA: "rgba(148, 126, 240, 0.24)",
  nebulaB: "rgba(226, 202, 138, 0.14)",
  auroraA: "rgba(170, 148, 255, 0.12)",
  auroraB: "rgba(116, 182, 245, 0.10)",
  starColor: "#efe7ff",
  islandGlow: "rgba(174, 152, 248, 0.24)",
  underRockDark: "#1a1730",
  underRockMid: "#2c284a",
  underRockLight: "#433d6a",
  accent: "#e8cf90",
  terrain: {
    plains: {
      top: "#57557c",
      topAccent: "#726fa0",
      sideLeft: "#383654",
      sideRight: "#292640",
      stroke: "rgba(218, 210, 250, 0.30)",
    },
    grass: {
      top: "#4e6d88",
      topAccent: "#6791b0",
      sideLeft: "#314459",
      sideRight: "#243244",
      stroke: "rgba(182, 212, 242, 0.30)",
    },
    forest: {
      top: "#36506e",
      topAccent: "#4d6d91",
      sideLeft: "#24354c",
      sideRight: "#1a2738",
      stroke: "rgba(162, 194, 232, 0.28)",
    },
    river: {
      top: "#426fb4",
      topAccent: "#76a6eb",
      sideLeft: "#294678",
      sideRight: "#1d3258",
      stroke: "rgba(185, 214, 255, 0.38)",
    },
    ice: {
      top: "#b6c9f7",
      topAccent: "#e7eeff",
      sideLeft: "#6f80b8",
      sideRight: "#516091",
      stroke: "rgba(232, 238, 255, 0.56)",
    },
    snow: {
      top: "#dedcf5",
      topAccent: "#f5f3ff",
      sideLeft: "#8480ad",
      sideRight: "#625e88",
      stroke: "rgba(244, 240, 255, 0.46)",
    },
    scorched: {
      top: "#624357",
      topAccent: "#c26c58",
      sideLeft: "#3f2939",
      sideRight: "#2d1d2a",
      stroke: "rgba(238, 152, 128, 0.34)",
    },
    steam: {
      top: "#c7c8e6",
      topAccent: "#ececff",
      sideLeft: "#75789b",
      sideRight: "#575a7a",
      stroke: "rgba(230, 232, 255, 0.48)",
    },
    wall: {
      top: "#b8b4d1",
      topAccent: "#e2dff5",
      sideLeft: "#6a6585",
      sideRight: "#4c4763",
      stroke: "rgba(236, 224, 184, 0.46)",
    },
    vines: {
      top: "#418b88",
      topAccent: "#7be6d3",
      sideLeft: "#285758",
      sideRight: "#1b3f42",
      stroke: "rgba(148, 244, 228, 0.48)",
    },
    void: {
      top: "#100f24",
      topAccent: "#282552",
      sideLeft: "#0c0b1b",
      sideRight: "#080712",
      stroke: "rgba(174, 158, 242, 0.28)",
    },
  },
};

const GLACIAL_PALETTE: ThemePalette = {
  skyTop: "#07131e",
  skyMid: "#102838",
  skyBottom: "#173746",
  nebulaA: "rgba(92, 212, 216, 0.20)",
  nebulaB: "rgba(116, 172, 232, 0.16)",
  auroraA: "rgba(86, 236, 198, 0.14)",
  auroraB: "rgba(110, 184, 252, 0.12)",
  starColor: "#d6f6ff",
  islandGlow: "rgba(102, 224, 232, 0.22)",
  underRockDark: "#14222c",
  underRockMid: "#223846",
  underRockLight: "#355365",
  accent: "#88e6f0",
  terrain: {
    plains: {
      top: "#5c7a88",
      topAccent: "#7596a6",
      sideLeft: "#3b525e",
      sideRight: "#2b3d47",
      stroke: "rgba(195, 232, 244, 0.30)",
    },
    grass: {
      top: "#457e7d",
      topAccent: "#5da09e",
      sideLeft: "#2c5253",
      sideRight: "#1f3c3e",
      stroke: "rgba(164, 228, 224, 0.30)",
    },
    forest: {
      top: "#2d5d62",
      topAccent: "#3f7a80",
      sideLeft: "#1e3e43",
      sideRight: "#152d32",
      stroke: "rgba(142, 208, 212, 0.28)",
    },
    river: {
      top: "#24769c",
      topAccent: "#4ba6ca",
      sideLeft: "#184c66",
      sideRight: "#10374c",
      stroke: "rgba(156, 226, 250, 0.38)",
    },
    ice: {
      top: "#8fe0f5",
      topAccent: "#daf8ff",
      sideLeft: "#4d92ad",
      sideRight: "#366d85",
      stroke: "rgba(222, 250, 255, 0.62)",
    },
    snow: {
      top: "#d8eef8",
      topAccent: "#f4fbff",
      sideLeft: "#7ba0b5",
      sideRight: "#5a7c91",
      stroke: "rgba(242, 252, 255, 0.50)",
    },
    scorched: {
      top: "#594848",
      topAccent: "#a45e45",
      sideLeft: "#392f30",
      sideRight: "#282022",
      stroke: "rgba(232, 146, 108, 0.34)",
    },
    steam: {
      top: "#bcd8e4",
      topAccent: "#eaf6fc",
      sideLeft: "#6c8c9c",
      sideRight: "#4f6a79",
      stroke: "rgba(226, 245, 252, 0.50)",
    },
    wall: {
      top: "#a3bcc8",
      topAccent: "#d4e6ef",
      sideLeft: "#5e7885",
      sideRight: "#445863",
      stroke: "rgba(218, 242, 252, 0.48)",
    },
    vines: {
      top: "#339480",
      topAccent: "#6ae6c4",
      sideLeft: "#20594e",
      sideRight: "#164038",
      stroke: "rgba(136, 248, 218, 0.48)",
    },
    void: {
      top: "#091722",
      topAccent: "#18334a",
      sideLeft: "#061018",
      sideRight: "#040a10",
      stroke: "rgba(104, 212, 232, 0.30)",
    },
  },
};

export const THEME_PALETTES: Record<ThemeId, ThemePalette> = {
  frostfire: FROSTFIRE_PALETTE,
  starmark: STARMARK_PALETTE,
  glacial: GLACIAL_PALETTE,
};
