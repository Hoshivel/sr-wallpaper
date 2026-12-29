// Entry point wiring the deterministic engine, 2.5D island renderer, Wallpaper Engine API, and minimal HUD.
import "./styles.css";
import {
  applyBrush,
  countPuzzleProgress,
  createWorld,
  drainEvents,
  getActivePuzzle,
  loadPuzzle,
  resetCurrentMode,
  setMode,
  setTheme,
  stepWorld,
} from "./engine/engine.ts";
import { THEME_IDS } from "./engine/maps.ts";
import type { BrushKind, ModeId, ThemeId } from "./engine/types.ts";
import { getMessages } from "./i18n/messages.ts";
import { ECOSYSTEM_LINKS, buildDemoUrl, buildOfficialPlayUrl } from "./links.ts";
import { IslandRenderer } from "./render/islandCanvas.ts";
import { playReactionChime, setSoundEnabled } from "./render/sfx.ts";
import {
  DEFAULT_CONFIG,
  FrameLoopController,
  parseGeneralProperties,
  parseUserProperties,
  registerWallpaperListener,
  type WallpaperConfig,
} from "./wallpaperApi.ts";

const BRUSH_LIST: readonly BrushKind[] = ["fire", "frost", "wall", "vine", "restore"];
const MODE_LIST: readonly ModeId[] = ["sandbox", "puzzle", "ambient"];

const ICONS = {
  fire: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M12 3c2.5 3.5 5 5.8 5 9.6A5 5 0 0 1 7 12.6c0-2.4 1.3-4.2 2.4-5.4.1 1.7 1.1 2.7 1.9 2.7C11.4 7.7 11.4 5.4 12 3Z"/></svg>`,
  frost: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M12 3v18M4.2 7.5l15.6 9M19.8 7.5l-15.6 9"/><path d="M9.5 4.8L12 7.3l2.5-2.5M9.5 19.2L12 16.7l2.5 2.5"/></svg>`,
  wall: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><polygon points="12 3 19 7 19 17 12 21 5 17 5 7"/><path d="M12 11l7-4M12 11l-7-4M12 11v10"/></svg>`,
  vine: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M6 19c1.5-5 5.5-9.5 12-13"/><path d="M12 11c-.2-3 1.4-5.5 4.5-6M9 15c2.8.2 5.2-1 6.5-3.5"/></svg>`,
  restore: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M4 12a8 8 0 1 0 2.3-5.6L4 8.7"/><path d="M4 4v4.7h4.7"/></svg>`,
  soundOn: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M11 5L6 9H3v6h3l5 4V5Z"/><path d="M15.5 8.5a5 5 0 0 1 0 7M18.5 6a8.5 8.5 0 0 1 0 12"/></svg>`,
  soundOff: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M11 5L6 9H3v6h3l5 4V5Z"/><path d="M16 9l5 6M21 9l-5 6"/></svg>`,
  info: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M9.6 9.3a2.6 2.6 0 1 1 4.2 2c-.9.7-1.8 1.2-1.8 2.7"/><circle cx="12" cy="17.5" r=".9" fill="currentColor" stroke="none"/></svg>`,
  collapse: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M9 18l6-6-6-6"/></svg>`,
  expand: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M15 18l-6-6 6-6"/></svg>`,
  prev: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M15 18l-6-6 6-6"/></svg>`,
  next: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M9 18l6-6-6-6"/></svg>`,
  close: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M18 6L6 18M6 6l12 12"/></svg>`,
};

function mount(): void {
  const root = document.getElementById("app");
  if (!root) return;

  let config: WallpaperConfig = { ...DEFAULT_CONFIG };
  let hostFpsLimit: number | null = null;
  let activeBrush: BrushKind = "fire";
  let hudCollapsed = false;
  let infoOpen = false;
  let lastPuzzleSignature = "";

  const world = createWorld(config.theme, config.mode);
  let lastSyncedPuzzleIndex = world.puzzleIndex;
  let lastSyncedWorldTheme = world.theme;
  setSoundEnabled(config.sound);

  // Build DOM cleanly with zero external assets.
  const canvas = document.createElement("canvas");
  canvas.className = "sr-canvas";
  root.appendChild(canvas);

  const renderer = new IslandRenderer(canvas);

  // Upper-left minimal desktop clock.
  const clockEl = document.createElement("div");
  clockEl.className = "sr-clock";
  const timeEl = document.createElement("div");
  timeEl.className = "sr-clock-time";
  const dateEl = document.createElement("div");
  dateEl.className = "sr-clock-date";
  clockEl.append(timeEl, dateEl);
  root.appendChild(clockEl);

  // Bottom dock wrapper (miniature puzzle bar + floating pill).
  const dockWrap = document.createElement("div");
  dockWrap.className = "sr-dock-wrap";

  const puzzleBar = document.createElement("div");
  puzzleBar.className = "sr-puzzle-bar sr-hidden";
  const pPrevBtn = document.createElement("button");
  pPrevBtn.className = "sr-mini-btn";
  pPrevBtn.innerHTML = ICONS.prev;
  const pTitleEl = document.createElement("span");
  pTitleEl.className = "sr-puzzle-title";
  const pCountEl = document.createElement("span");
  pCountEl.className = "sr-puzzle-count";
  const pHintEl = document.createElement("span");
  pHintEl.className = "sr-puzzle-hint";
  const pResetBtn = document.createElement("button");
  pResetBtn.className = "sr-mini-btn";
  pResetBtn.innerHTML = ICONS.restore;
  const pNextBtn = document.createElement("button");
  pNextBtn.className = "sr-mini-btn";
  pNextBtn.innerHTML = ICONS.next;
  puzzleBar.append(pPrevBtn, pTitleEl, pCountEl, pHintEl, pResetBtn, pNextBtn);

  const pill = document.createElement("div");
  pill.className = "sr-pill";

  const modeGroup = document.createElement("div");
  modeGroup.className = "sr-pill-group sr-collapsible";
  const modeButtons = new Map<ModeId, HTMLButtonElement>();
  for (const m of MODE_LIST) {
    const btn = document.createElement("button");
    btn.className = "sr-mode-btn";
    btn.dataset.mode = m;
    btn.addEventListener("click", () => {
      loop.notifyActivity();
      config = { ...config, mode: m };
      setMode(world, m);
      if (m === "puzzle") {
        activeBrush = getActivePuzzle(world).recommendedBrush;
      }
      syncUi();
    });
    modeButtons.set(m, btn);
    modeGroup.appendChild(btn);
  }

  const div1 = document.createElement("div");
  div1.className = "sr-divider sr-collapsible";

  const brushGroup = document.createElement("div");
  brushGroup.className = "sr-pill-group sr-collapsible";
  const brushButtons = new Map<BrushKind, HTMLButtonElement>();
  for (const b of BRUSH_LIST) {
    const btn = document.createElement("button");
    btn.className = "sr-icon-btn";
    btn.dataset.brush = b;
    btn.innerHTML = ICONS[b];
    btn.addEventListener("click", () => {
      loop.notifyActivity();
      activeBrush = b;
      syncUi();
    });
    brushButtons.set(b, btn);
    brushGroup.appendChild(btn);
  }

  const div2 = document.createElement("div");
  div2.className = "sr-divider sr-collapsible";

  const themeDots = document.createElement("div");
  themeDots.className = "sr-theme-dots sr-collapsible";
  const themeButtons = new Map<ThemeId, HTMLButtonElement>();
  for (const th of THEME_IDS) {
    const dot = document.createElement("button");
    dot.className = "sr-dot-btn";
    dot.dataset.theme = th;
    dot.addEventListener("click", () => {
      loop.notifyActivity();
      config = { ...config, theme: th };
      setTheme(world, th);
      syncUi();
    });
    themeButtons.set(th, dot);
    themeDots.appendChild(dot);
  }

  const soundBtn = document.createElement("button");
  soundBtn.className = "sr-icon-btn sr-collapsible";
  soundBtn.addEventListener("click", () => {
    loop.notifyActivity();
    config = { ...config, sound: !config.sound };
    setSoundEnabled(config.sound);
    syncUi();
  });

  const infoBtn = document.createElement("button");
  infoBtn.className = "sr-icon-btn sr-collapsible";
  infoBtn.innerHTML = ICONS.info;
  infoBtn.setAttribute("aria-label", "Info");
  infoBtn.addEventListener("click", () => {
    loop.notifyActivity();
    infoOpen = !infoOpen;
    syncUi();
  });

  const collapseBtn = document.createElement("button");
  collapseBtn.className = "sr-icon-btn";
  collapseBtn.addEventListener("click", () => {
    loop.notifyActivity();
    hudCollapsed = !hudCollapsed;
    if (hudCollapsed) infoOpen = false;
    syncUi();
  });

  pill.append(modeGroup, div1, brushGroup, div2, themeDots, soundBtn, infoBtn, collapseBtn);
  dockWrap.append(puzzleBar, pill);
  root.appendChild(dockWrap);

  // Quiet ? info popover (never auto-opens!).
  const popover = document.createElement("div");
  popover.className = "sr-popover sr-hidden";
  popover.inert = true;
  popover.setAttribute("aria-hidden", "true");
  const popHead = document.createElement("div");
  popHead.className = "sr-popover-head";
  const popTitle = document.createElement("div");
  popTitle.className = "sr-popover-title";
  const popClose = document.createElement("button");
  popClose.className = "sr-mini-btn";
  popClose.innerHTML = ICONS.close;
  popClose.addEventListener("click", () => {
    infoOpen = false;
    syncUi();
  });
  popHead.append(popTitle, popClose);

  const popBody = document.createElement("p");
  popBody.className = "sr-popover-body";

  const popLinks = document.createElement("div");
  popLinks.className = "sr-popover-links";
  const demoLink = document.createElement("a");
  demoLink.target = "_blank";
  demoLink.rel = "noopener noreferrer";
  const officialLink = document.createElement("a");
  officialLink.target = "_blank";
  officialLink.rel = "noopener noreferrer";
  const githubLink = document.createElement("a");
  githubLink.href = "https://github.com/Hoshivel/sr-wallpaper";
  githubLink.target = "_blank";
  githubLink.rel = "noopener noreferrer";
  popLinks.append(demoLink, officialLink, githubLink);

  const popEcoTitle = document.createElement("div");
  popEcoTitle.className = "sr-popover-eco-title";
  const popEcoLinks = document.createElement("div");
  popEcoLinks.className = "sr-popover-eco";
  const ecoLinkEls = new Map<(typeof ECOSYSTEM_LINKS)[number]["id"], HTMLAnchorElement>();
  for (const item of ECOSYSTEM_LINKS) {
    const a = document.createElement("a");
    a.href = item.href;
    a.target = "_blank";
    a.rel = "noopener noreferrer";
    ecoLinkEls.set(item.id, a);
    popEcoLinks.appendChild(a);
  }

  popover.append(popHead, popBody, popLinks, popEcoTitle, popEcoLinks);
  dockWrap.insertBefore(popover, puzzleBar);

  // Puzzle controls.
  pPrevBtn.addEventListener("click", () => {
    loop.notifyActivity();
    loadPuzzle(world, world.puzzleIndex - 1);
    activeBrush = getActivePuzzle(world).recommendedBrush;
    syncUi();
  });
  pNextBtn.addEventListener("click", () => {
    loop.notifyActivity();
    loadPuzzle(world, world.puzzleIndex + 1);
    activeBrush = getActivePuzzle(world).recommendedBrush;
    syncUi();
  });
  pResetBtn.addEventListener("click", () => {
    loop.notifyActivity();
    resetCurrentMode(world);
    activeBrush = getActivePuzzle(world).recommendedBrush;
    syncUi();
  });

  function updateClock(): void {
    if (!config.showClock) return;
    const now = new Date();
    const hh = String(now.getHours()).padStart(2, "0");
    const mm = String(now.getMinutes()).padStart(2, "0");
    timeEl.textContent = `${hh}:${mm}`;
    const msg = getMessages(config.locale);
    dateEl.textContent = new Intl.DateTimeFormat(msg.dateLocale, {
      month: "short",
      day: "numeric",
      weekday: "short",
    }).format(now);
  }

  function syncPuzzleBar(): void {
    const msg = getMessages(config.locale);
    const show = config.showHud && !hudCollapsed && config.mode === "puzzle";
    puzzleBar.classList.toggle("sr-hidden", !show);
    if (!show) return;

    const puzzle = getActivePuzzle(world);
    const progress = countPuzzleProgress(world);
    const sig = `${config.locale}|${puzzle.id}|${progress.done}/${progress.total}|${world.puzzleSolved}`;
    if (sig === lastPuzzleSignature) return;
    lastPuzzleSignature = sig;

    pTitleEl.textContent = `${msg.puzzleLabel} ${world.puzzleIndex + 1} · ${msg.puzzleNames[puzzle.id]}`;
    pCountEl.textContent = world.puzzleSolved ? msg.puzzleSolved : `${progress.done}/${progress.total}`;
    pHintEl.textContent = msg.puzzleHints[puzzle.id];
    puzzleBar.classList.toggle("solved", world.puzzleSolved);
    pPrevBtn.title = msg.puzzlePrev;
    pNextBtn.title = msg.puzzleNext;
    pResetBtn.title = msg.reset;
  }

  function syncUi(): void {
    const msg = getMessages(config.locale);
    document.title = msg.appTitle;

    clockEl.classList.toggle("sr-hidden", !config.showClock);
    dockWrap.classList.toggle("sr-hidden", !config.showHud);
    pill.classList.toggle("collapsed", hudCollapsed);

    for (const m of MODE_LIST) {
      const btn = modeButtons.get(m)!;
      btn.textContent = msg.modes[m];
      btn.classList.toggle("active", config.mode === m);
    }

    for (const b of BRUSH_LIST) {
      const btn = brushButtons.get(b)!;
      btn.title = msg.brushes[b];
      btn.setAttribute("aria-label", msg.brushes[b]);
      btn.classList.toggle("active", activeBrush === b);
    }

    for (const th of THEME_IDS) {
      const dot = themeButtons.get(th)!;
      dot.title = msg.themes[th];
      dot.setAttribute("aria-label", msg.themes[th]);
      dot.classList.toggle("active", world.theme === th);
    }

    soundBtn.innerHTML = config.sound ? ICONS.soundOn : ICONS.soundOff;
    soundBtn.title = config.sound ? msg.soundOn : msg.soundOff;
    soundBtn.setAttribute("aria-label", soundBtn.title);

    collapseBtn.innerHTML = hudCollapsed ? ICONS.expand : ICONS.collapse;
    collapseBtn.title = hudCollapsed ? msg.expandHud : msg.collapseHud;
    collapseBtn.setAttribute("aria-label", collapseBtn.title);

    if (!config.showHud || hudCollapsed) {
      infoOpen = false;
    }
    const showPop = infoOpen && config.showHud && !hudCollapsed;
    popover.classList.toggle("sr-hidden", !showPop);
    popover.inert = !showPop;
    popover.setAttribute("aria-hidden", String(!showPop));
    infoBtn.setAttribute("aria-expanded", String(showPop));
    popTitle.textContent = msg.infoTitle;
    popBody.textContent = msg.infoBody;
    popClose.title = msg.close;
    demoLink.href = buildDemoUrl(config.locale);
    demoLink.textContent = `${msg.infoDemoLink} ↗`;
    officialLink.href = buildOfficialPlayUrl(config.locale);
    officialLink.textContent = `${msg.infoOfficialLink} ↗`;
    githubLink.textContent = `${msg.infoGithubLink} ↗`;
    popEcoTitle.textContent = msg.infoEcosystemTitle;
    for (const item of ECOSYSTEM_LINKS) {
      const a = ecoLinkEls.get(item.id);
      if (a) a.textContent = msg.infoEcosystem[item.id];
    }

    lastSyncedPuzzleIndex = world.puzzleIndex;
    lastSyncedWorldTheme = world.theme;
    lastPuzzleSignature = "";
    syncPuzzleBar();
    updateClock();
  }

  // Pointer & canvas interactions.
  canvas.addEventListener("pointermove", (ev) => {
    loop.notifyActivity();
    renderer.setPointer(ev.clientX, ev.clientY);
    const key = renderer.pickHex(ev.clientX, ev.clientY, world);
    renderer.setHoverKey(key);
  });

  canvas.addEventListener("pointerleave", () => {
    renderer.setHoverKey(null);
  });

  canvas.addEventListener("pointerdown", (ev) => {
    if (ev.button !== 0) return;
    loop.notifyActivity();
    if (infoOpen) {
      infoOpen = false;
      syncUi();
      return;
    }
    const key = renderer.pickHex(ev.clientX, ev.clientY, world);
    if (!key) return;
    const tile = world.tiles[key];
    if (!tile) return;

    applyBrush(world, tile.q, tile.r, activeBrush, true);
    const events = drainEvents(world);
    renderer.handleEvents(events, world);
    for (const e of events) {
      if (e.ring === 0 || e.kind === "puzzle_solved") {
        playReactionChime(e.kind);
      }
    }
    syncPuzzleBar();
  });

  // Keyboard shortcuts for convenience (desktop browser testing & power users).
  window.addEventListener("keydown", (ev) => {
    if (ev.key === "Escape" && infoOpen) {
      infoOpen = false;
      syncUi();
      return;
    }
    const keyMap: Record<string, BrushKind> = {
      "1": "fire",
      "2": "frost",
      "3": "wall",
      "4": "vine",
      "5": "restore",
    };
    const brush = keyMap[ev.key];
    if (brush) {
      loop.notifyActivity();
      activeBrush = brush;
      syncUi();
    }
  });

  window.addEventListener("resize", () => {
    renderer.resize(window.innerWidth, window.innerHeight);
  });

  // Clock timer managed alongside showClock and pause/resume so zero timers run when hidden or paused.
  let clockTimer: number | null = null;
  function startClockTimer(): void {
    if (!config.showClock || loop.isPaused() || clockTimer !== null) return;
    updateClock();
    clockTimer = window.setInterval(updateClock, 15_000);
  }
  function stopClockTimer(): void {
    if (clockTimer !== null) {
      window.clearInterval(clockTimer);
      clockTimer = null;
    }
  }
  function syncClockTimer(): void {
    if (config.showClock && !loop.isPaused()) {
      startClockTimer();
    } else {
      stopClockTimer();
    }
  }

  const loop = new FrameLoopController({
    getFpsLimit: () => config.fpsLimit,
    getHostFpsLimit: () => hostFpsLimit,
    getIdleThrottle: () => config.idleThrottle,
    onTick: (dt) => {
      stepWorld(world, dt);
      const events = drainEvents(world);
      if (events.length > 0) {
        renderer.handleEvents(events, world);
        for (const e of events) {
          if (e.kind === "puzzle_solved") {
            playReactionChime(e.kind);
          }
        }
      }
      if (world.puzzleIndex !== lastSyncedPuzzleIndex || world.theme !== lastSyncedWorldTheme) {
        if (world.mode === "puzzle") {
          activeBrush = getActivePuzzle(world).recommendedBrush;
        }
        syncUi();
      } else if (events.length > 0 || config.mode === "puzzle") {
        syncPuzzleBar();
      }
      renderer.render(world, dt, {
        activeBrush,
        particles: config.particles,
        schemecolor: config.schemecolor,
      });
    },
  });

  // Register Wallpaper Engine native listener.
  registerWallpaperListener({
    onProperties: (raw) => {
      const prevMode = config.mode;
      const prevTheme = config.theme;
      config = parseUserProperties(raw, config);
      setSoundEnabled(config.sound);
      if (!config.showHud || hudCollapsed) {
        infoOpen = false;
      }
      if (config.mode !== prevMode) {
        setMode(world, config.mode);
        if (config.mode === "puzzle") {
          activeBrush = getActivePuzzle(world).recommendedBrush;
        }
      }
      if (config.theme !== prevTheme) {
        setTheme(world, config.theme);
      }
      syncUi();
      syncClockTimer();
    },
    onGeneralProperties: (raw) => {
      hostFpsLimit = parseGeneralProperties(raw, hostFpsLimit);
    },
    onPaused: (paused) => {
      loop.setPaused(paused);
      syncClockTimer();
    },
  });

  // Initial sync & start.
  syncUi();
  syncClockTimer();
  loop.start();
}

mount();
