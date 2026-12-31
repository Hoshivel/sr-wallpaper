// Real Playwright Chromium regression test for keyboard focus containment across hidden/collapsed HUD states.
import assert from "node:assert/strict";
import fs from "node:fs";
import http from "node:http";
import path from "node:path";
import test from "node:test";
import { pathToFileURL } from "node:url";

const DIST_DIR = path.resolve("dist");

const MIME_TYPES = {
  ".html": "text/html; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".svg": "image/svg+xml",
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".png": "image/png",
  ".webp": "image/webp",
};

const VIEWPORTS = [
  { width: 1280, height: 720 },
  { width: 390, height: 844 },
  { width: 320, height: 720 },
];

async function loadPlaywright() {
  const override = process.env.PLAYWRIGHT_MODULE;
  if (override) {
    const spec = fs.existsSync(override) ? pathToFileURL(path.resolve(override)).href : override;
    return import(spec);
  }
  return import("playwright");
}

function startStaticServer(rootDir) {
  return new Promise((resolve, reject) => {
    const server = http.createServer((req, res) => {
      const reqUrl = new URL(req.url ?? "/", "http://127.0.0.1");
      const relPath = reqUrl.pathname === "/" ? "/index.html" : decodeURIComponent(reqUrl.pathname);
      const safePath = path.resolve(rootDir, `.${relPath}`);
      if (!safePath.startsWith(rootDir + path.sep) && safePath !== path.join(rootDir, "index.html")) {
        res.writeHead(403);
        res.end("Forbidden");
        return;
      }
      fs.readFile(safePath, (err, data) => {
        if (err) {
          res.writeHead(err.code === "ENOENT" ? 404 : 500);
          res.end(err.code === "ENOENT" ? "Not found" : "Internal error");
          return;
        }
        const ext = path.extname(safePath).toLowerCase();
        res.writeHead(200, { "Content-Type": MIME_TYPES[ext] ?? "application/octet-stream" });
        res.end(data);
      });
    });
    server.on("error", reject);
    server.listen(0, "127.0.0.1", () => {
      const addr = server.address();
      resolve({ server, baseUrl: `http://127.0.0.1:${addr.port}` });
    });
  });
}

async function inspectActiveFocus(page) {
  return page.evaluate(() => {
    const el = document.activeElement;
    if (!el || el === document.body || el === document.documentElement) {
      return {
        isBody: true,
        issues: [],
        tag: "BODY",
        text: "",
        ariaLabel: "",
        insidePopover: false,
        insidePuzzleBar: false,
        insideDock: false,
        insideCollapsible: false,
        isInfoBtn: false,
        isCollapseBtn: false,
        isPopClose: false,
        mode: null,
        href: null,
      };
    }

    const issues = [];
    const rect = el.getBoundingClientRect();
    if (rect.width === 0 || rect.height === 0) {
      issues.push(`zero-size rect (${rect.width}x${rect.height})`);
    }

    let cur = el;
    while (cur && cur instanceof HTMLElement) {
      const style = window.getComputedStyle(cur);
      const label = cur.className || cur.id || cur.tagName;
      if (cur.inert || cur.hasAttribute("inert")) {
        issues.push(`ancestor inert (${label})`);
      }
      if (cur.getAttribute("aria-hidden") === "true") {
        issues.push(`ancestor aria-hidden=true (${label})`);
      }
      if (style.display === "none") {
        issues.push(`ancestor display:none (${label})`);
      }
      if (style.visibility === "hidden") {
        issues.push(`ancestor visibility:hidden (${label})`);
      }
      if (Number(style.opacity) === 0) {
        issues.push(`ancestor opacity:0 (${label})`);
      }
      cur = cur.parentElement;
    }

    const infoBtn = document.querySelector('[aria-controls="sr-info-popover"]');
    const pill = document.querySelector(".sr-pill");
    const collapseBtn = pill ? pill.lastElementChild : null;
    const popClose = document.querySelector(".sr-popover .sr-popover-head .sr-mini-btn");

    return {
      isBody: false,
      issues,
      tag: el.tagName,
      text: (el.textContent ?? "").trim(),
      ariaLabel: el.getAttribute("aria-label") ?? "",
      insidePopover: Boolean(el.closest(".sr-popover")),
      insidePuzzleBar: Boolean(el.closest(".sr-puzzle-bar")),
      insideDock: Boolean(el.closest(".sr-dock-wrap")),
      insideCollapsible: Boolean(el.closest(".sr-collapsible")),
      isInfoBtn: el === infoBtn,
      isCollapseBtn: el === collapseBtn,
      isPopClose: el === popClose,
      mode: el instanceof HTMLElement ? el.dataset.mode ?? null : null,
      href: el instanceof HTMLAnchorElement ? el.href : null,
    };
  });
}

async function assertCleanFocus(page, label) {
  const info = await inspectActiveFocus(page);
  assert.deepEqual(
    info.issues,
    [],
    `${label}: focus landed on hidden element <${info.tag} aria-label="${info.ariaLabel}" text="${info.text}">: ${info.issues.join(", ")}`,
  );
  return info;
}

async function tabAndAssert(page, direction, count, label) {
  const key = direction === "backward" ? "Shift+Tab" : "Tab";
  const stops = [];
  for (let i = 0; i < count; i++) {
    await page.keyboard.press(key);
    stops.push(await assertCleanFocus(page, `${label} ${key}#${i + 1}`));
  }
  return stops;
}

async function readContainerStates(page) {
  return page.evaluate(() => {
    const snap = (el) => {
      if (!el) return null;
      const s = window.getComputedStyle(el);
      return {
        inert: el.inert,
        ariaHidden: el.getAttribute("aria-hidden"),
        display: s.display,
        visibility: s.visibility,
        opacity: Number(s.opacity),
      };
    };
    const pill = document.querySelector(".sr-pill");
    const collapseBtn = pill ? pill.lastElementChild : null;
    const infoBtn = document.querySelector('[aria-controls="sr-info-popover"]');
    const collapsibles = [...document.querySelectorAll(".sr-pill .sr-collapsible")].map(snap);
    return {
      dock: snap(document.querySelector(".sr-dock-wrap")),
      puzzleBar: snap(document.querySelector(".sr-puzzle-bar")),
      popover: snap(document.querySelector(".sr-popover")),
      clock: snap(document.querySelector(".sr-clock")),
      collapsibles,
      collapseExpanded: collapseBtn?.getAttribute("aria-expanded") ?? null,
      collapseVisible: collapseBtn ? window.getComputedStyle(collapseBtn).visibility === "visible" : false,
      infoExpanded: infoBtn?.getAttribute("aria-expanded") ?? null,
    };
  });
}

test("hidden/collapsed HUD containers exclude keyboard focus across 1280, 390, and 320 viewports", async () => {
  assert.equal(fs.existsSync(path.join(DIST_DIR, "index.html")), true, "dist/index.html missing — run npm run build first");

  const { chromium } = await loadPlaywright();
  const { server, baseUrl } = await startStaticServer(DIST_DIR);
  const launchOpts = { headless: true };
  if (process.env.CHROME_PATH) {
    launchOpts.executablePath = process.env.CHROME_PATH;
  }

  let browser;
  try {
    browser = await chromium.launch(launchOpts);

    for (const viewport of VIEWPORTS) {
      const vpLabel = `${viewport.width}x${viewport.height}`;
      const context = await browser.newContext({ viewport });
      const page = await context.newPage();
      const errors = [];
      const externalRequests = [];

      page.on("pageerror", (err) => errors.push(`pageerror: ${err.message}`));
      page.on("console", (msg) => {
        if (msg.type() === "error") errors.push(`console.error: ${msg.text()}`);
      });
      await page.route("**/*", (route) => {
        const url = route.request().url();
        if (url.startsWith(baseUrl) || url.startsWith("data:") || url.startsWith("blob:")) {
          return route.continue();
        }
        externalRequests.push(url);
        return route.abort();
      });

      try {
        await page.goto(baseUrl, { waitUntil: "domcontentloaded" });
        await page.waitForSelector(".sr-pill");

        // Wait for initial opacity/layout settle.
        await page.waitForFunction(() => {
          const dock = document.querySelector(".sr-dock-wrap");
          return dock && Number(window.getComputedStyle(dock).opacity) === 1;
        });

        // A. Initial state: popover & puzzleBar must be excluded from keyboard focus and AT.
        const initState = await readContainerStates(page);
        assert.equal(initState.popover.inert, true, `${vpLabel} init popover.inert`);
        assert.equal(initState.popover.ariaHidden, "true", `${vpLabel} init popover aria-hidden`);
        assert.equal(initState.popover.visibility, "hidden", `${vpLabel} init popover visibility`);
        assert.equal(initState.puzzleBar.inert, true, `${vpLabel} init puzzleBar.inert`);
        assert.equal(initState.puzzleBar.ariaHidden, "true", `${vpLabel} init puzzleBar aria-hidden`);
        assert.equal(initState.puzzleBar.display, "none", `${vpLabel} init puzzleBar display`);
        assert.equal(initState.puzzleBar.visibility, "hidden", `${vpLabel} init puzzleBar visibility`);
        assert.equal(initState.dock.inert, false, `${vpLabel} init dock.inert`);
        assert.equal(initState.dock.ariaHidden, "false", `${vpLabel} init dock aria-hidden`);
        assert.equal(initState.collapseExpanded, "true", `${vpLabel} init collapseBtn aria-expanded`);

        const initFwd = await tabAndAssert(page, "forward", 18, `${vpLabel} init`);
        assert.equal(initFwd.some((s) => s.insidePopover), false, `${vpLabel} init Tab entered popover`);
        assert.equal(initFwd.some((s) => s.insidePuzzleBar), false, `${vpLabel} init Tab entered puzzleBar`);
        assert.equal(initFwd.some((s) => s.isInfoBtn), true, `${vpLabel} init Tab missed infoBtn`);
        assert.equal(initFwd.some((s) => s.isCollapseBtn), true, `${vpLabel} init Tab missed collapseBtn`);
        assert.equal(initFwd.some((s) => s.mode === "puzzle"), true, `${vpLabel} init Tab missed puzzle mode`);

        const initBwd = await tabAndAssert(page, "backward", 18, `${vpLabel} init`);
        assert.equal(initBwd.some((s) => s.insidePopover), false, `${vpLabel} init Shift+Tab entered popover`);
        assert.equal(initBwd.some((s) => s.insidePuzzleBar), false, `${vpLabel} init Shift+Tab entered puzzleBar`);

        // B. Open popover via Enter on infoBtn, verify controls reachable, close via Escape -> focus returns to infoBtn.
        await page.focus('[aria-controls="sr-info-popover"]');
        await page.keyboard.press("Enter");
        await page.waitForFunction(() => {
          const pop = document.querySelector(".sr-popover");
          return pop && !pop.inert && Number(window.getComputedStyle(pop).opacity) === 1;
        });
        const openState = await readContainerStates(page);
        assert.equal(openState.popover.ariaHidden, "false", `${vpLabel} open popover aria-hidden`);
        assert.equal(openState.popover.visibility, "visible", `${vpLabel} open popover visibility`);
        assert.equal(openState.infoExpanded, "true", `${vpLabel} open infoBtn aria-expanded`);

        const popFwd = await tabAndAssert(page, "forward", 26, `${vpLabel} popover-open`);
        assert.equal(popFwd.some((s) => s.isPopClose), true, `${vpLabel} popover-open Tab missed popClose`);
        assert.equal(popFwd.some((s) => s.insidePopover && s.href), true, `${vpLabel} popover-open Tab missed links`);

        const popBwd = await tabAndAssert(page, "backward", 26, `${vpLabel} popover-open`);
        assert.equal(popBwd.some((s) => s.insidePopover), true, `${vpLabel} popover-open Shift+Tab missed popover`);

        // Focus a link inside popover and press Escape.
        await page.focus(".sr-popover-links a");
        await assertCleanFocus(page, `${vpLabel} pre-escape link`);
        await page.keyboard.press("Escape");

        const afterEscState = await readContainerStates(page);
        assert.equal(afterEscState.popover.inert, true, `${vpLabel} after Escape popover.inert`);
        assert.equal(afterEscState.popover.ariaHidden, "true", `${vpLabel} after Escape popover aria-hidden`);
        assert.equal(afterEscState.popover.visibility, "hidden", `${vpLabel} after Escape popover visibility`);
        assert.equal(afterEscState.infoExpanded, "false", `${vpLabel} after Escape infoBtn aria-expanded`);
        const afterEscFocus = await assertCleanFocus(page, `${vpLabel} after Escape`);
        assert.equal(afterEscFocus.isInfoBtn, true, `${vpLabel} Escape must return focus to infoBtn`);

        // Re-open via Enter, close via Enter on popClose -> focus returns to infoBtn.
        await page.keyboard.press("Enter");
        await page.waitForFunction(() => {
          const pop = document.querySelector(".sr-popover");
          return pop && !pop.inert && Number(window.getComputedStyle(pop).opacity) === 1;
        });
        await page.focus(".sr-popover .sr-popover-head .sr-mini-btn");
        await page.keyboard.press("Enter");
        const afterCloseBtnState = await readContainerStates(page);
        assert.equal(afterCloseBtnState.popover.inert, true, `${vpLabel} after popClose popover.inert`);
        assert.equal(afterCloseBtnState.popover.visibility, "hidden", `${vpLabel} after popClose popover visibility`);
        const afterCloseBtnFocus = await assertCleanFocus(page, `${vpLabel} after popClose`);
        assert.equal(afterCloseBtnFocus.isInfoBtn, true, `${vpLabel} popClose must return focus to infoBtn`);

        // Confirm Tab never re-enters closed popover.
        const postCloseFwd = await tabAndAssert(page, "forward", 16, `${vpLabel} post-close`);
        assert.equal(postCloseFwd.some((s) => s.insidePopover), false, `${vpLabel} post-close Tab entered popover`);

        // C. Mode switch to puzzle (Enter) and back to sandbox (host property while focus sits in puzzleBar).
        await page.focus('[data-mode="puzzle"]');
        await page.keyboard.press("Enter");
        const puzzleState = await readContainerStates(page);
        assert.equal(puzzleState.puzzleBar.inert, false, `${vpLabel} puzzle mode puzzleBar.inert`);
        assert.equal(puzzleState.puzzleBar.ariaHidden, "false", `${vpLabel} puzzle mode puzzleBar aria-hidden`);
        assert.equal(puzzleState.puzzleBar.visibility, "visible", `${vpLabel} puzzle mode puzzleBar visibility`);

        const puzzleFwd = await tabAndAssert(page, "forward", 20, `${vpLabel} puzzle-mode`);
        assert.equal(puzzleFwd.some((s) => s.insidePuzzleBar), true, `${vpLabel} puzzle-mode Tab missed puzzleBar`);

        await page.focus(".sr-puzzle-bar .sr-mini-btn");
        await assertCleanFocus(page, `${vpLabel} pre-mode-exit puzzle btn`);
        await page.evaluate(() => {
          window.wallpaperPropertyListener.applyUserProperties({ mode: { value: "sandbox" } });
        });
        const sandboxState = await readContainerStates(page);
        assert.equal(sandboxState.puzzleBar.inert, true, `${vpLabel} sandbox puzzleBar.inert`);
        assert.equal(sandboxState.puzzleBar.ariaHidden, "true", `${vpLabel} sandbox puzzleBar aria-hidden`);
        assert.equal(sandboxState.puzzleBar.display, "none", `${vpLabel} sandbox puzzleBar display`);
        assert.equal(sandboxState.puzzleBar.visibility, "hidden", `${vpLabel} sandbox puzzleBar visibility`);
        const afterModeExitFocus = await assertCleanFocus(page, `${vpLabel} after host mode->sandbox`);
        assert.equal(afterModeExitFocus.mode, "sandbox", `${vpLabel} mode exit should move focus to sandbox button`);

        const postSandboxBwd = await tabAndAssert(page, "backward", 16, `${vpLabel} post-sandbox`);
        assert.equal(postSandboxBwd.some((s) => s.insidePuzzleBar), false, `${vpLabel} post-sandbox Shift+Tab entered puzzleBar`);

        // D. Collapse toggle via Enter (with puzzle bar & popover open), verifying ONLY collapseBtn is focusable.
        await page.focus('[data-mode="puzzle"]');
        await page.keyboard.press("Enter");
        await page.focus('[aria-controls="sr-info-popover"]');
        await page.keyboard.press("Enter");
        await page.waitForFunction(() => {
          const pop = document.querySelector(".sr-popover");
          return pop && !pop.inert;
        });
        await page.evaluate(() => {
          const btn = document.querySelector(".sr-pill")?.lastElementChild;
          if (btn instanceof HTMLElement) btn.focus();
        });
        await page.keyboard.press("Enter");

        const collapsedState = await readContainerStates(page);
        assert.equal(collapsedState.collapseExpanded, "false", `${vpLabel} collapsed aria-expanded`);
        assert.equal(collapsedState.collapseVisible, true, `${vpLabel} collapsed collapseBtn visible`);
        assert.equal(collapsedState.popover.inert, true, `${vpLabel} collapsed popover.inert`);
        assert.equal(collapsedState.popover.visibility, "hidden", `${vpLabel} collapsed popover visibility`);
        assert.equal(collapsedState.puzzleBar.inert, true, `${vpLabel} collapsed puzzleBar.inert`);
        assert.equal(collapsedState.puzzleBar.visibility, "hidden", `${vpLabel} collapsed puzzleBar visibility`);
        for (const col of collapsedState.collapsibles) {
          assert.equal(col.inert, true, `${vpLabel} collapsed .sr-collapsible inert`);
          assert.equal(col.ariaHidden, "true", `${vpLabel} collapsed .sr-collapsible aria-hidden`);
          assert.equal(col.display, "none", `${vpLabel} collapsed .sr-collapsible display`);
          assert.equal(col.visibility, "hidden", `${vpLabel} collapsed .sr-collapsible visibility`);
        }

        const collapsedFocus = await assertCleanFocus(page, `${vpLabel} collapsed initial`);
        assert.equal(collapsedFocus.isCollapseBtn, true, `${vpLabel} collapseBtn stays focused`);

        for (const dir of ["forward", "backward"]) {
          const stops = await tabAndAssert(page, dir, 8, `${vpLabel} collapsed`);
          for (const s of stops) {
            assert.equal(
              s.isBody || s.isCollapseBtn,
              true,
              `${vpLabel} collapsed ${dir} focused unexpected element <${s.tag} label="${s.ariaLabel}" text="${s.text}">`,
            );
          }
        }

        // Expand via Enter, open popover, focus a link inside popover, then trigger collapse programmatically -> focus moves to collapseBtn.
        await page.evaluate(() => {
          const btn = document.querySelector(".sr-pill")?.lastElementChild;
          if (btn instanceof HTMLElement) btn.focus();
        });
        await page.keyboard.press("Enter");
        await page.focus('[aria-controls="sr-info-popover"]');
        await page.keyboard.press("Enter");
        await page.waitForFunction(() => {
          const pop = document.querySelector(".sr-popover");
          return pop && !pop.inert && Number(window.getComputedStyle(pop).opacity) === 1;
        });
        await page.focus(".sr-popover-links a");
        await page.evaluate(() => {
          const btn = document.querySelector(".sr-pill")?.lastElementChild;
          if (btn instanceof HTMLElement) btn.click();
        });
        const afterProgCollapse = await assertCleanFocus(page, `${vpLabel} after programmatic collapse`);
        assert.equal(
          afterProgCollapse.isCollapseBtn,
          true,
          `${vpLabel} programmatic collapse must move focus to collapseBtn`,
        );

        // Expand back for HUD toggle checks.
        await page.keyboard.press("Enter");
        const reExpandedState = await readContainerStates(page);
        assert.equal(reExpandedState.collapseExpanded, "true", `${vpLabel} re-expanded aria-expanded`);
        for (const col of reExpandedState.collapsibles) {
          assert.equal(col.inert, false, `${vpLabel} re-expanded .sr-collapsible inert`);
          assert.equal(col.ariaHidden, "false", `${vpLabel} re-expanded .sr-collapsible aria-hidden`);
        }

        // E. Host showHud: false while focus sits inside open popover -> blur cleanly, zero hidden Tab stops.
        await page.focus('[aria-controls="sr-info-popover"]');
        await page.keyboard.press("Enter");
        await page.waitForFunction(() => {
          const pop = document.querySelector(".sr-popover");
          return pop && !pop.inert && Number(window.getComputedStyle(pop).opacity) === 1;
        });
        await page.focus(".sr-popover-links a");
        await page.evaluate(() => {
          window.wallpaperPropertyListener.applyUserProperties({ showHud: { value: false } });
        });

        const hudOffState = await readContainerStates(page);
        assert.equal(hudOffState.dock.inert, true, `${vpLabel} showHud=false dock.inert`);
        assert.equal(hudOffState.dock.ariaHidden, "true", `${vpLabel} showHud=false dock aria-hidden`);
        assert.equal(hudOffState.dock.visibility, "hidden", `${vpLabel} showHud=false dock visibility`);
        assert.equal(hudOffState.popover.inert, true, `${vpLabel} showHud=false popover.inert`);
        assert.equal(hudOffState.puzzleBar.inert, true, `${vpLabel} showHud=false puzzleBar.inert`);

        const hudOffFocus = await assertCleanFocus(page, `${vpLabel} showHud=false`);
        assert.equal(hudOffFocus.isBody, true, `${vpLabel} showHud=false must blur focus to body`);

        for (const dir of ["forward", "backward"]) {
          const stops = await tabAndAssert(page, dir, 10, `${vpLabel} showHud=false`);
          for (const s of stops) {
            assert.equal(s.isBody, true, `${vpLabel} showHud=false ${dir} must not focus hidden dock controls`);
          }
        }

        // Restore showHud: true and confirm focus works again, then also test showHud: false with focus on collapseBtn.
        await page.evaluate(() => {
          window.wallpaperPropertyListener.applyUserProperties({ showHud: { value: true } });
        });
        await page.waitForFunction(() => {
          const dock = document.querySelector(".sr-dock-wrap");
          return dock && !dock.inert && Number(window.getComputedStyle(dock).opacity) === 1;
        });
        const restoredFwd = await tabAndAssert(page, "forward", 10, `${vpLabel} hud-restored`);
        assert.equal(restoredFwd.some((s) => s.insideDock), true, `${vpLabel} hud-restored Tab should reach dock`);

        await page.evaluate(() => {
          const btn = document.querySelector(".sr-pill")?.lastElementChild;
          if (btn instanceof HTMLElement) btn.focus();
          window.wallpaperPropertyListener.applyUserProperties({ showHud: { value: false } });
        });
        const hudOffFromCollapse = await assertCleanFocus(page, `${vpLabel} showHud=false from collapseBtn`);
        assert.equal(hudOffFromCollapse.isBody, true, `${vpLabel} showHud=false from collapseBtn must blur to body`);

        // F. Restore HUD, open info popover, confirm 1-5 brush hotkeys are suppressed while dialog is open,
        // and verify rendered official/demo <a href> links match sr-web routes across all 4 locales.
        await page.evaluate(() => {
          window.wallpaperPropertyListener.applyUserProperties({ showHud: { value: true } });
        });
        await page.waitForFunction(() => {
          const dock = document.querySelector(".sr-dock-wrap");
          return dock && !dock.inert && Number(window.getComputedStyle(dock).opacity) === 1;
        });
        await page.keyboard.press("1");
        const activeBeforeDialog = await page.evaluate(
          () => document.querySelector(".sr-icon-btn.active[data-brush]")?.getAttribute("data-brush") ?? null,
        );
        assert.equal(activeBeforeDialog, "fire", `${vpLabel} hotkey 1 should select fire when dialog closed`);

        await page.focus('[aria-controls="sr-info-popover"]');
        await page.keyboard.press("Enter");
        await page.waitForFunction(() => {
          const pop = document.querySelector(".sr-popover");
          return pop && !pop.inert && Number(window.getComputedStyle(pop).opacity) === 1;
        });
        await page.keyboard.press("2");
        const activeWhileDialogOpen = await page.evaluate(
          () => document.querySelector(".sr-icon-btn.active[data-brush]")?.getAttribute("data-brush") ?? null,
        );
        assert.equal(activeWhileDialogOpen, "fire", `${vpLabel} hotkey 2 must not mutate brush while info dialog is open`);

        const expectedLocalePaths = { "zh-TW": "/", "zh-CN": "/zh-cn/", en: "/en/", ja: "/ja/" };
        for (const [locale, expectedPath] of Object.entries(expectedLocalePaths)) {
          await page.evaluate((loc) => {
            window.wallpaperPropertyListener.applyUserProperties({ locale: { value: loc } });
          }, locale);
          const hrefs = await page.evaluate(() => [...document.querySelectorAll(".sr-popover-links a")].map((a) => a.href));
          const official = hrefs.find((h) => h.startsWith("https://sr.hoshivel.com"));
          const demo = hrefs.find((h) => h.startsWith("https://demo.sr.hoshivel.com"));
          assert.ok(official, `${vpLabel} missing official link for ${locale}`);
          assert.ok(demo, `${vpLabel} missing demo link for ${locale}`);
          const uOff = new URL(official);
          assert.equal(uOff.pathname, expectedPath, `${vpLabel} official path for ${locale}`);
          assert.equal(uOff.searchParams.get("utm_source"), "sr_wallpaper");
          assert.equal(uOff.searchParams.get("utm_medium"), "in_game");
          assert.equal(uOff.hash, "#play");
          const uDemo = new URL(demo);
          assert.equal(uDemo.pathname, "/");
          assert.equal(uDemo.searchParams.get("lang"), locale);
          assert.equal(uDemo.searchParams.get("utm_source"), "sr_wallpaper");
        }
        await page.keyboard.press("Escape");

        assert.deepEqual(errors, [], `${vpLabel} console/page errors: ${errors.join("; ")}`);
        assert.deepEqual(
          externalRequests,
          [],
          `${vpLabel} unexpected external requests: ${externalRequests.join(", ")}`,
        );
      } finally {
        await context.close();
      }
    }
  } finally {
    if (browser) await browser.close();
    server.close();
  }
});
