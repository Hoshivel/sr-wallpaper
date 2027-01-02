import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import test from "node:test";

import {
  advanceWorld,
  applyBrush,
  countPuzzleProgress,
  createWorld,
  drainEvents,
  loadPuzzle,
  setMode,
  setTheme,
} from "../src/engine/engine.ts";
import { ISLAND_COORDS, hexKey } from "../src/engine/hex.ts";
import { THEME_IDS } from "../src/engine/maps.ts";
import { PUZZLES } from "../src/engine/puzzles.ts";
import { LOCALES, MESSAGES } from "../src/i18n/messages.ts";
import { ECOSYSTEM_LINKS, buildDemoUrl, buildOfficialPlayUrl } from "../src/links.ts";
import {
  DEFAULT_CONFIG,
  FrameLoopController,
  IDLE_DELAY_MS,
  IDLE_FPS_CAP,
  PROPERTY_KEYS,
  parseGeneralProperties,
  parseUserProperties,
} from "../src/wallpaperApi.ts";

test("src/engine contains zero Math.random, Date, DOM, or network calls", () => {
  const engineDir = path.resolve("src/engine");
  const forbidden = [
    /\bMath\.random\b/,
    /\bDate\b/,
    /\bwindow\b/,
    /\bdocument\b/,
    /\bfetch\s*\(/,
    /\bWebSocket\b/,
    /\bXMLHttpRequest\b/,
  ];
  for (const file of fs.readdirSync(engineDir)) {
    if (!file.endsWith(".ts")) continue;
    const text = fs.readFileSync(path.join(engineDir, file), "utf8");
    const stripped = text.replace(/\/\/.*$/gm, "").replace(/\/\*[\s\S]*?\*\//g, "");
    for (const re of forbidden) {
      assert.equal(re.test(stripped), false, `Forbidden pattern ${re} found in src/engine/${file}`);
    }
  }
});

test("all 3 themes generate sculpted 37-hex floating islands", () => {
  assert.equal(ISLAND_COORDS.length, 37);
  for (const theme of THEME_IDS) {
    const world = createWorld(theme, "sandbox", 42);
    assert.equal(Object.keys(world.tiles).length, 37);
    for (const tile of Object.values(world.tiles)) {
      assert.ok(tile.elevation === 0 || tile.elevation === 1 || tile.elevation === 2);
    }
  }
});

test("fire triggers 3-ring wildfire spread and gently regenerates back in sandbox", () => {
  const world = createWorld("frostfire", "sandbox", 101);
  // Ignite lush grass at (-1,0) connected to forest/grass neighbors.
  applyBrush(world, -1, 0, "fire", true);
  assert.equal(world.tiles[hexKey(-1, 0)].terrain, "scorched");
  assert.ok(world.pending.length > 0, "expected pending wildfire reactions");

  advanceWorld(world, 2.0, 0.1);
  const events = drainEvents(world);
  assert.ok(events.some((e) => e.kind === "wildfire"), "expected cascading wildfire events");
  assert.equal(world.tiles[hexKey(-2, 0)].terrain, "scorched");

  // After calm regen delay, island heals back to lush state.
  advanceWorld(world, 16.0, 0.25);
  assert.equal(world.tiles[hexKey(-1, 0)].terrain, "grass");
});

test("fire vaporizes river into steam and settles back to river", () => {
  const world = createWorld("frostfire", "sandbox", 7);
  assert.equal(world.tiles[hexKey(0, 0)].terrain, "river");
  applyBrush(world, 0, 0, "fire", true);
  assert.equal(world.tiles[hexKey(0, 0)].terrain, "steam");

  advanceWorld(world, 11.0, 0.25);
  assert.equal(world.tiles[hexKey(0, 0)].terrain, "river");
});

test("melted base ice tiles in frostfire gently refreeze back to ice", () => {
  const world = createWorld("frostfire", "sandbox", 11);
  const iceKey = hexKey(2, -3);
  assert.equal(world.tiles[iceKey].baseTerrain, "ice");
  assert.equal(world.tiles[iceKey].terrain, "ice");

  applyBrush(world, 2, -3, "fire", true);
  assert.equal(world.tiles[iceKey].terrain, "river");

  advanceWorld(world, 22.0, 0.25);
  assert.equal(world.tiles[iceKey].terrain, "ice");
});

test("frost freezes river into ice and cools scorched ground into snow", () => {
  const world = createWorld("frostfire", "sandbox", 9);
  assert.equal(world.tiles[hexKey(0, 0)].terrain, "river");
  applyBrush(world, 0, 0, "frost", true);
  assert.equal(world.tiles[hexKey(0, 0)].terrain, "ice");

  applyBrush(world, -1, 0, "fire", true);
  assert.equal(world.tiles[hexKey(-1, 0)].terrain, "scorched");
  applyBrush(world, -1, 0, "frost", true);
  assert.equal(world.tiles[hexKey(-1, 0)].terrain, "snow");
});

test("vine sprout and fire detonation produce golden vine_burst chain", () => {
  const world = createWorld("frostfire", "sandbox", 19);
  applyBrush(world, -1, 0, "vine", true);
  assert.equal(world.tiles[hexKey(-1, 0)].terrain, "vines");
  drainEvents(world);

  applyBrush(world, -1, 0, "fire", true);
  advanceWorld(world, 1.5, 0.1);
  const events = drainEvents(world);
  assert.ok(events.some((e) => e.kind === "vine_burst"), "expected vine_burst event");
  assert.equal(world.tiles[hexKey(-1, 0)].terrain, "scorched");
});

test("wall raises, toggles down on second click, and auto-settles after ~18s", () => {
  const world = createWorld("frostfire", "sandbox", 33);
  const key = hexKey(-3, 0);
  const base = world.tiles[key].baseTerrain;
  applyBrush(world, -3, 0, "wall", true);
  assert.equal(world.tiles[key].terrain, "wall");

  // Second click toggles cleanly back down.
  applyBrush(world, -3, 0, "wall", true);
  assert.equal(world.tiles[key].terrain, base);

  // Re-raise and let auto-settle bring it down after 18s.
  applyBrush(world, -3, 0, "wall", true);
  assert.equal(world.tiles[key].terrain, "wall");
  advanceWorld(world, 19.0, 0.25);
  assert.equal(world.tiles[key].terrain, base);
});

test("restore brush returns altered cluster to pristine theme state", () => {
  const world = createWorld("frostfire", "sandbox", 55);
  applyBrush(world, 0, 0, "frost", true);
  applyBrush(world, 1, 0, "wall", true);
  applyBrush(world, 0, 0, "restore", true);
  assert.equal(world.tiles[hexKey(0, 0)].terrain, world.tiles[hexKey(0, 0)].baseTerrain);
  assert.equal(world.tiles[hexKey(1, 0)].terrain, world.tiles[hexKey(1, 0)].baseTerrain);
});

test("all 6 puzzles are deterministically solvable within par clicks and auto-advance", () => {
  assert.equal(PUZZLES.length, 6);
  const world = createWorld("frostfire", "puzzle", 123);
  setMode(world, "puzzle");

  for (let i = 0; i < PUZZLES.length; i++) {
    const puzzle = PUZZLES[i];
    loadPuzzle(world, i);
    assert.ok(puzzle.solution.length >= 1 && puzzle.solution.length <= 3);
    assert.equal(puzzle.solution.length, puzzle.parClicks);

    for (const step of puzzle.solution) {
      applyBrush(world, step.q, step.r, step.brush, true);
    }
    advanceWorld(world, 1.8, 0.1);
    const prog = countPuzzleProgress(world);
    assert.equal(prog.done, prog.total, `Puzzle ${puzzle.id} targets incomplete`);
    assert.equal(world.puzzleSolved, true, `Puzzle ${puzzle.id} should be solved`);

    // Verify smooth auto-advance to next puzzle index.
    advanceWorld(world, 3.0, 0.1);
    assert.equal(world.puzzleIndex, (i + 1) % PUZZLES.length);
  }
});

test("ambient autonomous wisps move and react deterministically", () => {
  const w1 = createWorld("frostfire", "ambient", 0xabc123);
  const w2 = createWorld("frostfire", "ambient", 0xabc123);
  advanceWorld(w1, 10.0, 0.1);
  advanceWorld(w2, 10.0, 0.1);
  assert.deepEqual(w1.wisps, w2.wisps);
  const start = createWorld("frostfire", "ambient", 0xabc123);
  assert.notDeepEqual(w1.wisps, start.wisps);
});

test("public/project.json property keys match parseUserProperties exactly", () => {
  const manifest = JSON.parse(fs.readFileSync(path.resolve("public/project.json"), "utf8"));
  assert.equal(manifest.type, "web");
  const props = manifest.general.properties;
  const manifestKeys = Object.keys(props).sort();
  const parserKeys = [...PROPERTY_KEYS].sort();
  assert.deepEqual(manifestKeys, parserKeys);
  assert.equal(DEFAULT_CONFIG.sound, false, "sound must default to silent");
  assert.equal(props.sound.value, false);

  const parsed = parseUserProperties(
    {
      locale: { value: "ja" },
      mode: { value: "puzzle" },
      theme: { value: "glacial" },
      fpsLimit: { value: 99 },
      idleThrottle: { value: false },
      showClock: { value: false },
      showHud: { value: false },
      particles: { value: false },
      sound: { value: true },
      schemecolor: { value: "0.1 0.2 0.3" },
    },
    DEFAULT_CONFIG,
  );
  assert.equal(parsed.locale, "ja");
  assert.equal(parsed.mode, "puzzle");
  assert.equal(parsed.theme, "glacial");
  assert.equal(parsed.fpsLimit, 60);
  assert.equal(parsed.idleThrottle, false);
  assert.equal(parsed.showClock, false);
  assert.equal(parsed.showHud, false);
  assert.equal(parsed.particles, false);
  assert.equal(parsed.sound, true);
  assert.equal(parsed.schemecolor, "0.1 0.2 0.3");
});

test("FrameLoopController honors setPaused and idleThrottle contracts", () => {
  let nowMs = 0;
  let nextId = 1;
  let canceled = [];
  const callbacks = new Map();
  let ticks = 0;

  const loop = new FrameLoopController({
    scheduler: {
      requestFrame: (cb) => {
        const id = nextId++;
        callbacks.set(id, cb);
        return id;
      },
      cancelFrame: (id) => {
        canceled.push(id);
        callbacks.delete(id);
      },
      now: () => nowMs,
    },
    getFpsLimit: () => 30,
    getIdleThrottle: () => true,
    onTick: () => {
      ticks++;
    },
  });

  loop.start();
  assert.equal(loop.isRunning(), true);
  assert.equal(loop.getEffectiveFps(0), 30);

  // Idle throttle kicks in after 10s without activity.
  nowMs = IDLE_DELAY_MS + 10;
  assert.equal(loop.getEffectiveFps(nowMs), IDLE_FPS_CAP);

  // Activity snaps back immediately to fpsLimit.
  loop.notifyActivity();
  assert.equal(loop.getEffectiveFps(nowMs), 30);

  // setPaused(true) cancels pending animation frame immediately.
  loop.setPaused(true);
  assert.equal(loop.isPaused(), true);
  assert.equal(loop.isRunning(), false);
  assert.equal(callbacks.size, 0);
  assert.ok(canceled.length >= 1);

  // setPaused(false) resumes cleanly.
  loop.setPaused(false);
  assert.equal(loop.isRunning(), true);
  nowMs += 40;
  const pending = [...callbacks.values()];
  callbacks.clear();
  for (const cb of pending) cb(nowMs);
  assert.equal(ticks, 1);
  loop.stop();
});

function collectKeys(obj, prefix = "") {
  const keys = [];
  for (const [k, v] of Object.entries(obj)) {
    const full = prefix ? `${prefix}.${k}` : k;
    if (v && typeof v === "object" && !Array.isArray(v)) {
      keys.push(...collectKeys(v, full));
    } else {
      assert.equal(typeof v, "string", `Expected string at ${full}`);
      assert.ok(v.trim().length > 0, `Empty string at ${full}`);
      keys.push(full);
    }
  }
  return keys.sort();
}

test("all 4 locales share strict key parity with zh-TW", () => {
  const baseKeys = collectKeys(MESSAGES["zh-TW"]);
  for (const loc of LOCALES) {
    const keys = collectKeys(MESSAGES[loc]);
    assert.deepEqual(keys, baseKeys, `Locale key mismatch for ${loc}`);
  }
});

test("preferredTheme is preserved across puzzle switches and restored on exit to sandbox/ambient", () => {
  const world = createWorld("starmark", "sandbox", 77);
  assert.equal(world.preferredTheme, "starmark");
  assert.equal(world.theme, "starmark");

  // Entering puzzle mode loads puzzle 0 (frostfire) without overwriting preferredTheme.
  setMode(world, "puzzle");
  assert.equal(world.theme, "frostfire");
  assert.equal(world.preferredTheme, "starmark");

  // Load puzzle 2 (index 1, freeze_crossing, glacial).
  loadPuzzle(world, 1);
  assert.equal(world.theme, "glacial");
  assert.equal(world.preferredTheme, "starmark");

  // Solve puzzle 2 and auto-advance to puzzle 3 (index 2, vine_burst, frostfire).
  const p2 = PUZZLES[1];
  for (const step of p2.solution) {
    applyBrush(world, step.q, step.r, step.brush, true);
  }
  advanceWorld(world, 1.0, 0.1);
  assert.equal(world.puzzleSolved, true);
  advanceWorld(world, 3.0, 0.1);
  assert.equal(world.puzzleIndex, 2);
  assert.equal(world.theme, PUZZLES[2].theme);
  assert.equal(world.preferredTheme, "starmark");

  // Returning to sandbox restores preferredTheme AND its tiles.
  setMode(world, "sandbox");
  assert.equal(world.theme, "starmark");
  assert.equal(world.preferredTheme, "starmark");
  const starmarkRef = createWorld("starmark", "sandbox", 77);
  assert.equal(world.tiles[hexKey(0, 0)].terrain, starmarkRef.tiles[hexKey(0, 0)].terrain);

  // Explicit theme change in puzzle mode updates both theme and preferredTheme.
  setMode(world, "puzzle");
  loadPuzzle(world, 1);
  assert.equal(world.theme, "glacial");
  setTheme(world, "frostfire");
  assert.equal(world.theme, "frostfire");
  assert.equal(world.preferredTheme, "frostfire");

  // Returning to ambient restores updated preferredTheme.
  loadPuzzle(world, 1);
  assert.equal(world.theme, "glacial");
  setMode(world, "ambient");
  assert.equal(world.theme, "frostfire");
  assert.equal(world.preferredTheme, "frostfire");
  const frostfireRef = createWorld("frostfire", "ambient", 77);
  assert.equal(world.tiles[hexKey(0, 0)].terrain, frostfireRef.tiles[hexKey(0, 0)].terrain);
});

test("parseGeneralProperties clamps valid FPS and ignores invalid inputs", () => {
  assert.equal(parseGeneralProperties(null, null), null);
  assert.equal(parseGeneralProperties(undefined, 30), 30);
  assert.equal(parseGeneralProperties({}, 30), 30);
  assert.equal(parseGeneralProperties({ fps: "10" }, 30), 30);
  assert.equal(parseGeneralProperties({ fps: 0 }, 30), 30);
  assert.equal(parseGeneralProperties({ fps: -15 }, 30), 30);
  assert.equal(parseGeneralProperties({ fps: Number.NaN }, 30), 30);
  assert.equal(parseGeneralProperties({ fps: Number.POSITIVE_INFINITY }, 30), 30);

  assert.equal(parseGeneralProperties({ fps: 0.2 }, null), 1);
  assert.equal(parseGeneralProperties({ fps: 9.6 }, null), 10);
  assert.equal(parseGeneralProperties({ fps: 10 }, null), 10);
  assert.equal(parseGeneralProperties({ fps: 144 }, null), 144);
  assert.equal(parseGeneralProperties({ fps: 500 }, null), 240);
});

test("FrameLoopController honors hostFpsLimit=10 when active and idle, plus pause/resume", () => {
  let nowMs = 0;
  let nextId = 1;
  let canceled = [];
  const callbacks = new Map();
  let ticks = 0;
  let lastEffective = 0;
  let hostFpsLimit = 10;

  const loop = new FrameLoopController({
    scheduler: {
      requestFrame: (cb) => {
        const id = nextId++;
        callbacks.set(id, cb);
        return id;
      },
      cancelFrame: (id) => {
        canceled.push(id);
        callbacks.delete(id);
      },
      now: () => nowMs,
    },
    getFpsLimit: () => 30,
    getHostFpsLimit: () => hostFpsLimit,
    getIdleThrottle: () => true,
    onTick: (_dt, effectiveFps) => {
      ticks++;
      lastEffective = effectiveFps;
    },
  });

  loop.start();
  assert.equal(loop.getEffectiveFps(0), 10);

  // At 50ms (< 100ms interval for 10 FPS), tick must not fire yet.
  nowMs = 50;
  for (const cb of [...callbacks.values()]) {
    callbacks.clear();
    cb(nowMs);
  }
  assert.equal(ticks, 0);

  // At 100ms, tick fires once with effectiveFps = 10.
  nowMs = 100;
  for (const cb of [...callbacks.values()]) {
    callbacks.clear();
    cb(nowMs);
  }
  assert.equal(ticks, 1);
  assert.equal(lastEffective, 10);

  // Idle after 10s must STAY capped at 10 FPS (never bumped up to 15).
  nowMs = IDLE_DELAY_MS + 500;
  assert.equal(loop.getEffectiveFps(nowMs), 10);

  // setPaused(true) cancels pending animation frame immediately.
  loop.setPaused(true);
  assert.equal(loop.isPaused(), true);
  assert.equal(callbacks.size, 0);
  assert.ok(canceled.length >= 1);

  // setPaused(false) resumes cleanly and stays capped at 10 FPS.
  loop.setPaused(false);
  nowMs += 60;
  for (const cb of [...callbacks.values()]) {
    callbacks.clear();
    cb(nowMs);
  }
  assert.equal(ticks, 1);
  nowMs += 40;
  for (const cb of [...callbacks.values()]) {
    callbacks.clear();
    cb(nowMs);
  }
  assert.equal(ticks, 2);
  assert.equal(lastEffective, 10);

  // Raising host cap above project cap falls back to project cap (active) / idle cap (idle).
  hostFpsLimit = 120;
  loop.notifyActivity();
  assert.equal(loop.getEffectiveFps(nowMs), 30);
  nowMs += IDLE_DELAY_MS + 1;
  assert.equal(loop.getEffectiveFps(nowMs), IDLE_FPS_CAP);
  loop.stop();
});

test("official site and demo URLs match sr-web locale routes and attribution params", () => {
  const expectedPaths = {
    "zh-TW": "/",
    "zh-CN": "/zh-cn/",
    en: "/en/",
    ja: "/ja/",
  };

  for (const loc of LOCALES) {
    const official = new URL(buildOfficialPlayUrl(loc));
    assert.equal(official.origin, "https://sr.hoshivel.com");
    assert.equal(official.pathname, expectedPaths[loc]);
    assert.equal(official.searchParams.get("utm_source"), "sr_wallpaper");
    assert.equal(official.searchParams.get("utm_medium"), "in_game");
    assert.equal(official.hash, "#play");

    const demo = new URL(buildDemoUrl(loc));
    assert.equal(demo.origin, "https://demo.sr.hoshivel.com");
    assert.equal(demo.searchParams.get("lang"), loc);
    assert.equal(demo.searchParams.get("utm_source"), "sr_wallpaper");
    assert.equal(demo.searchParams.get("utm_medium"), "in_game");
  }

  const customOfficial = new URL(buildOfficialPlayUrl("en", "custom_src", "readme"));
  assert.equal(customOfficial.searchParams.get("utm_source"), "custom_src");
  assert.equal(customOfficial.searchParams.get("utm_medium"), "readme");
  const customDemo = new URL(buildDemoUrl("ja", "custom_src", "readme"));
  assert.equal(customDemo.searchParams.get("lang"), "ja");
  assert.equal(customDemo.searchParams.get("utm_source"), "custom_src");
  assert.equal(customDemo.searchParams.get("utm_medium"), "readme");

  assert.deepEqual(
    ECOSYSTEM_LINKS.map((l) => l.href),
    [
      "https://github.com/Hoshivel/sr-mc",
      "https://github.com/Hoshivel/sr-mini",
      "https://github.com/Hoshivel/sr-dst",
      "https://github.com/Hoshivel/sr-balatro",
      "https://github.com/Hoshivel/sr-mindustry",
    ],
  );
  for (const link of ECOSYSTEM_LINKS) {
    assert.ok(!/github\.com\/Hoshivel\/sr-demo/i.test(link.href));
  }
  const readme = fs.readFileSync(path.resolve("README.md"), "utf8");
  assert.ok(!/github\.com\/Hoshivel\/sr-demo/i.test(readme), "README must not link to private sr-demo repo");
  assert.match(readme, /\[sr-demo\]\(https:\/\/demo\.sr\.hoshivel\.com\/\?utm_source=sr_wallpaper&utm_medium=readme\)/);
});

test("main.ts blurs popover focus on showHud=false and ignores 1-5 brush hotkeys while info dialog is open", () => {
  const mainSrc = fs.readFileSync(new URL("../src/main.ts", import.meta.url), "utf8");
  assert.match(
    mainSrc,
    /if \(!showDock\)\s*\{\s*if \(focusWasInDock \|\| focusWasInPopover\)[\s\S]{0,200}dockWrap\.contains\(activeNow\) \|\| popover\.contains\(activeNow\)/,
    "!showDock must explicitly blur active focus inside either dockWrap or popover",
  );
  assert.match(
    mainSrc,
    /if \(ev\.key === "Escape" && infoOpen\)[\s\S]{0,120}return;\s*\}\s*if \(infoOpen\) return;/,
    "keydown handler must suppress numeric 1-5 brush shortcuts while info dialog is open",
  );
});
