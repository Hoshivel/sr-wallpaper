// Four-language localization dictionaries; zh-TW is the strict type contract.
import type { BrushKind, LocaleId, ModeId, ThemeId } from "../engine/types.ts";

export interface Messages {
  appTitle: string;
  modes: Record<ModeId, string>;
  brushes: Record<BrushKind, string>;
  themes: Record<ThemeId, string>;
  reset: string;
  collapseHud: string;
  expandHud: string;
  soundOn: string;
  soundOff: string;
  infoTitle: string;
  infoBody: string;
  infoDemoLink: string;
  infoOfficialLink: string;
  infoGithubLink: string;
  infoEcosystemTitle: string;
  infoEcosystem: {
    mc: string;
    mini: string;
    dst: string;
    balatro: string;
    mindustry: string;
  };
  close: string;
  puzzleLabel: string;
  puzzleSolved: string;
  puzzleNext: string;
  puzzlePrev: string;
  puzzleNames: {
    melt_brook: string;
    freeze_crossing: string;
    vine_burst: string;
    steam_veil: string;
    cool_embers: string;
    sanctuary_triad: string;
  };
  puzzleHints: {
    melt_brook: string;
    freeze_crossing: string;
    vine_burst: string;
    steam_veil: string;
    cool_embers: string;
    sanctuary_triad: string;
  };
  dateLocale: string;
}

const zhTW: Messages = {
  appTitle: "碎界互動桌布",
  modes: {
    sandbox: "沙盒",
    puzzle: "殘局",
    ambient: "演武",
  },
  brushes: {
    fire: "烈焰",
    frost: "寒霜",
    wall: "石垣",
    vine: "翠藤",
    restore: "復原",
  },
  themes: {
    frostfire: "霜焰浮島",
    starmark: "星痕高臺",
    glacial: "冰原裂谷",
  },
  reset: "重設",
  collapseHud: "收起工具列",
  expandHud: "展開工具列",
  soundOn: "音效已開啟",
  soundOff: "音效已靜音",
  infoTitle: "碎界互動桌布 · v0.1.0",
  infoBody:
    "靈感源自《碎界》元素地形戰術的靜謐桌面浮島。可純本地零網路運行，全螢幕遊戲時自動暫停。",
  infoDemoLink: "免費線上試玩 Demo",
  infoOfficialLink: "前往《碎界》官網",
  infoGithubLink: "GitHub 原始碼（Apache-2.0）",
  infoEcosystemTitle: "碎界衍生生態",
  infoEcosystem: {
    mc: "Minecraft",
    mini: "2D 微縮版",
    dst: "DST",
    balatro: "Balatro",
    mindustry: "Mindustry",
  },
  close: "關閉",
  puzzleLabel: "殘局",
  puzzleSolved: "已達成",
  puzzleNext: "下一題",
  puzzlePrev: "上一題",
  puzzleNames: {
    melt_brook: "霜融清溪",
    freeze_crossing: "寒晶橋渡",
    vine_burst: "翠藤星爆",
    steam_veil: "雲霧升騰",
    cool_embers: "霜息歸寧",
    sanctuary_triad: "星垣三重奏",
  },
  puzzleHints: {
    melt_brook: "以烈焰點選中央冰面",
    freeze_crossing: "以寒霜點選水流中央",
    vine_burst: "先鋪翠藤，再以烈焰引爆",
    steam_veil: "以烈焰蒸騰中央溪水",
    cool_embers: "以寒霜分別撫平兩側焦土",
    sanctuary_triad: "依序築垣、凝冰、生藤",
  },
  dateLocale: "zh-TW",
};

const zhCN: Messages = {
  appTitle: "碎界互动壁纸",
  modes: {
    sandbox: "沙盒",
    puzzle: "残局",
    ambient: "演武",
  },
  brushes: {
    fire: "烈焰",
    frost: "寒霜",
    wall: "石垣",
    vine: "翠藤",
    restore: "复原",
  },
  themes: {
    frostfire: "霜焰浮岛",
    starmark: "星痕高台",
    glacial: "冰原裂谷",
  },
  reset: "重设",
  collapseHud: "收起工具栏",
  expandHud: "展开工具栏",
  soundOn: "音效已开启",
  soundOff: "音效已静音",
  infoTitle: "碎界互动壁纸 · v0.1.0",
  infoBody:
    "灵感源自《碎界》元素地形战术的静谧桌面浮岛。可纯本地零网络运行，全屏游戏时自动暂停。",
  infoDemoLink: "免费在线试玩 Demo",
  infoOfficialLink: "前往《碎界》官网",
  infoGithubLink: "GitHub 源代码（Apache-2.0）",
  infoEcosystemTitle: "碎界衍生生态",
  infoEcosystem: {
    mc: "Minecraft",
    mini: "2D 微缩版",
    dst: "DST",
    balatro: "Balatro",
    mindustry: "Mindustry",
  },
  close: "关闭",
  puzzleLabel: "残局",
  puzzleSolved: "已达成",
  puzzleNext: "下一题",
  puzzlePrev: "上一题",
  puzzleNames: {
    melt_brook: "霜融清溪",
    freeze_crossing: "寒晶桥渡",
    vine_burst: "翠藤星爆",
    steam_veil: "云雾升腾",
    cool_embers: "霜息归宁",
    sanctuary_triad: "星垣三重奏",
  },
  puzzleHints: {
    melt_brook: "以烈焰点选中央冰面",
    freeze_crossing: "以寒霜点选水流中央",
    vine_burst: "先铺翠藤，再以烈焰引爆",
    steam_veil: "以烈焰蒸腾中央溪水",
    cool_embers: "以寒霜分别抚平两侧焦土",
    sanctuary_triad: "依序筑垣、凝冰、生藤",
  },
  dateLocale: "zh-CN",
};

const en: Messages = {
  appTitle: "Shattered Realms Desktop Arena",
  modes: {
    sandbox: "Sandbox",
    puzzle: "Puzzle",
    ambient: "Ambient",
  },
  brushes: {
    fire: "Fire",
    frost: "Frost",
    wall: "Wall",
    vine: "Vine",
    restore: "Restore",
  },
  themes: {
    frostfire: "Frostfire Isle",
    starmark: "Starmark Spire",
    glacial: "Glacial Rift",
  },
  reset: "Reset",
  collapseHud: "Collapse bar",
  expandHud: "Expand bar",
  soundOn: "Sound on",
  soundOff: "Sound muted",
  infoTitle: "Shattered Realms Wallpaper · v0.1.0",
  infoBody:
    "A serene, offline floating hex island inspired by Shattered Realms elemental tactics. Auto-pauses when fullscreen apps run.",
  infoDemoLink: "Play Free Browser Demo",
  infoOfficialLink: "Official Website",
  infoGithubLink: "Source on GitHub (Apache-2.0)",
  infoEcosystemTitle: "Ecosystem",
  infoEcosystem: {
    mc: "Minecraft",
    mini: "Mini 2D",
    dst: "DST",
    balatro: "Balatro",
    mindustry: "Mindustry",
  },
  close: "Close",
  puzzleLabel: "Puzzle",
  puzzleSolved: "Solved",
  puzzleNext: "Next",
  puzzlePrev: "Previous",
  puzzleNames: {
    melt_brook: "Melt the Brook",
    freeze_crossing: "Crystal Crossing",
    vine_burst: "Vine Burst",
    steam_veil: "Rising Veil",
    cool_embers: "Calm the Embers",
    sanctuary_triad: "Sanctuary Triad",
  },
  puzzleHints: {
    melt_brook: "Cast Fire on the center ice",
    freeze_crossing: "Cast Frost on the center river",
    vine_burst: "Sprout Vine, then ignite with Fire",
    steam_veil: "Vaporize the center river with Fire",
    cool_embers: "Cast Frost on both scorched flanks",
    sanctuary_triad: "Raise Wall, freeze Ice, sprout Vine",
  },
  dateLocale: "en-US",
};

const ja: Messages = {
  appTitle: "碎界インタラクティブ壁紙",
  modes: {
    sandbox: "サンドボックス",
    puzzle: "パズル",
    ambient: "観賞AI",
  },
  brushes: {
    fire: "炎",
    frost: "氷",
    wall: "石壁",
    vine: "翠蔦",
    restore: "復元",
  },
  themes: {
    frostfire: "霜炎の浮島",
    starmark: "星痕の高台",
    glacial: "氷原の裂谷",
  },
  reset: "リセット",
  collapseHud: "バーを閉じる",
  expandHud: "バーを開く",
  soundOn: "効果音オン",
  soundOff: "ミュート中",
  infoTitle: "碎界デスクトップ浮島 · v0.1.0",
  infoBody:
    "『碎界』の元素地形タクティクスに着想を得た、静謐なオフライン浮島壁紙。全画面アプリ起動時は自動停止します。",
  infoDemoLink: "ブラウザ体験版を遊ぶ",
  infoOfficialLink: "公式サイトへ",
  infoGithubLink: "GitHub ソース（Apache-2.0）",
  infoEcosystemTitle: "関連作品",
  infoEcosystem: {
    mc: "Minecraft",
    mini: "ミニ版",
    dst: "DST",
    balatro: "Balatro",
    mindustry: "Mindustry",
  },
  close: "閉じる",
  puzzleLabel: "パズル",
  puzzleSolved: "クリア",
  puzzleNext: "次へ",
  puzzlePrev: "前へ",
  puzzleNames: {
    melt_brook: "氷融のせせらぎ",
    freeze_crossing: "氷晶の渡り",
    vine_burst: "翠蔦の星爆",
    steam_veil: "霧昇る水面",
    cool_embers: "霜息の鎮火",
    sanctuary_triad: "星垣の三重奏",
  },
  puzzleHints: {
    melt_brook: "中央の氷に炎を放つ",
    freeze_crossing: "中央の川に氷を放つ",
    vine_burst: "翠蔦を伸ばし、炎で起爆する",
    steam_veil: "中央の川を炎で蒸発させる",
    cool_embers: "両側の焦土をそれぞれ氷で鎮める",
    sanctuary_triad: "石壁・氷結・翠蔦を順に配置",
  },
  dateLocale: "ja-JP",
};

export const MESSAGES: Record<LocaleId, Messages> = {
  "zh-TW": zhTW,
  "zh-CN": zhCN,
  en,
  ja,
};

export const LOCALES: readonly LocaleId[] = ["zh-TW", "zh-CN", "en", "ja"];

export function getMessages(locale: LocaleId): Messages {
  return MESSAGES[locale] ?? MESSAGES["zh-TW"];
}
