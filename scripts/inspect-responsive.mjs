#!/usr/bin/env node
// Optional local browser check. Run against `npm run preview` with Chrome installed.
import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";

const browserPath = process.env.CHROME_PATH || "C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe";
const origin = process.env.PREVIEW_ORIGIN || "http://127.0.0.1:4322";
const port = 19223;
const profile = await mkdtemp(join(tmpdir(), "yoki-responsive-"));
const chrome = spawn(browserPath, ["--headless=new", "--disable-gpu", "--no-first-run", `--remote-debugging-port=${port}`, `--user-data-dir=${profile}`, "about:blank"], { windowsHide: true, stdio: "ignore" });
const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

let socket;
let nextId = 1;
const pending = new Map();
async function command(method, params = {}) {
  const id = nextId++;
  const promise = new Promise((resolve, reject) => pending.set(id, { resolve, reject }));
  socket.send(JSON.stringify({ id, method, params }));
  return promise;
}
async function evaluate(expression) {
  const result = await command("Runtime.evaluate", { expression, returnByValue: true, awaitPromise: true });
  if (result.exceptionDetails) throw new Error(result.exceptionDetails.text);
  return result.result.value;
}
async function inspect(path, width) {
  await command("Emulation.setDeviceMetricsOverride", { width, height: 900, deviceScaleFactor: 1, mobile: true });
  await command("Page.navigate", { url: `${origin}/yokiCloud/${path}` });
  await sleep(1800);
  return evaluate(`({ width: innerWidth, scrollWidth: document.documentElement.scrollWidth, bodyWidth: document.body.scrollWidth,
    overflowItems: document.documentElement.scrollWidth > ${width} ? Array.from(document.querySelectorAll('*')).map(e => ({ tag: e.tagName, className: typeof e.className === 'string' ? e.className.slice(0, 90) : '', text: e.textContent?.trim().slice(0, 36), left: e.getBoundingClientRect().left, right: e.getBoundingClientRect().right, scrollWidth: e.scrollWidth, clientWidth: e.clientWidth })).filter(e => e.right > ${width} + 0.5).slice(0, 30) : [],
    heading: document.querySelector('h1')?.textContent,
    menu: (() => { const button = document.querySelector('button[aria-label="Menu"]'); if (!button) return null; const r = button.getBoundingClientRect(); return { left:r.left, right:r.right, top:r.top, bottom:r.bottom }; })(),
    searchTop: document.querySelector('#algorithm-search-input')?.getBoundingClientRect().top,
    downloadTop: document.querySelector('.algorithm-download-grid')?.getBoundingClientRect().top,
    firstStatus: document.querySelector('.algorithm-board-card .algorithm-status')?.textContent?.trim(),
    chapter: (() => { const nav = document.querySelector('.chapter-navigation'); if (!nav) return null; const r=nav.getBoundingClientRect(); return { left:r.left, right:r.right, top:r.top, bottom:r.bottom }; })() })`);
}

try {
  let tab;
  for (let attempt = 0; attempt < 40; attempt++) {
    try { tab = (await (await fetch(`http://127.0.0.1:${port}/json/list`)).json()).find((item) => item.type === "page"); if (tab) break; } catch { /* Chrome is starting. */ }
    await sleep(250);
  }
  assert(tab, "Chrome debugging endpoint did not start");
  socket = new WebSocket(tab.webSocketDebuggerUrl);
  await new Promise((resolve, reject) => { socket.addEventListener("open", resolve, { once: true }); socket.addEventListener("error", reject, { once: true }); });
  socket.addEventListener("message", (event) => {
    const message = JSON.parse(event.data);
    const request = pending.get(message.id);
    if (!request) return;
    pending.delete(message.id);
    if (message.error) request.reject(new Error(message.error.message)); else request.resolve(message.result);
  });
  await command("Page.enable");
  await command("Runtime.enable");
  for (const width of [320, 375, 390]) {
    for (const path of ["", "algorithms/"]) {
      const result = await inspect(path, width);
      console.log(JSON.stringify({ path: path || "home", ...result }));
      assert(result.scrollWidth <= width && result.bodyWidth <= width, `${path || "home"} overflows at ${width}px`);
      if (path) {
        assert(result.menu && result.menu.left >= 0 && result.menu.right <= width, `Menu unreachable at ${width}px`);
        assert(result.searchTop < result.downloadTop, "Search must precede PDF downloads");
        assert(/usable|verified/.test(result.firstStatus), "Default board list should start with ready content");
        await evaluate(`document.querySelector('button[aria-label="Menu"]').click()`);
        await sleep(300);
        assert(await evaluate(`document.querySelector('button[aria-label="Menu"]').getAttribute('aria-expanded')`) === "true", `Menu did not open at ${width}px`);
      } else {
        assert(result.heading?.includes("夜霧"), "Home heading is missing");
        assert(result.menu && result.menu.left >= 0 && result.menu.right <= width, `Home menu unreachable at ${width}px`);
        const themeBefore = await evaluate(`document.documentElement.dataset.theme`);
        await evaluate(`document.querySelector('button[aria-label="Theme"]').click()`);
        const themeAfter = await evaluate(`document.documentElement.dataset.theme`);
        assert(themeAfter !== themeBefore, "Home theme toggle failed");
      }
      if (width === 390 && process.env.YOKI_SCREENSHOT_DIR) {
        for (const theme of ["dark", "light"]) {
          await evaluate(`document.documentElement.dataset.theme = '${theme}'`);
          await sleep(250);
          const capture = await command("Page.captureScreenshot", { format: "png", captureBeyondViewport: false });
          await writeFile(join(process.env.YOKI_SCREENSHOT_DIR, `${path ? "algorithms" : "home"}-${theme}-390.png`), Buffer.from(capture.data, "base64"));
        }
      }
    }
  }
  const articlePath = ["algorithms", "1. 赛场工具", "1.2 Debug"].map(encodeURIComponent).join("/") + "/";
  for (const width of [320, 375, 390]) {
    for (const path of ["posts/slope-optimization/", articlePath, "ui-kit/"]) {
      const result = await inspect(path, width);
      console.log(JSON.stringify({ path, ...result }));
      assert(result.heading, `${path} has no heading`);
      assert(result.scrollWidth <= width && result.bodyWidth <= width, `${path} overflows at ${width}px`);
      if (result.menu) {
        assert(result.menu.left >= 0 && result.menu.right <= width, `${path} menu unreachable at ${width}px`);
        await evaluate(`document.querySelector('button[aria-label="Menu"]').click()`);
        assert(await evaluate(`document.querySelector('button[aria-label="Menu"]').getAttribute('aria-expanded')`) === "true", `${path} menu did not open at ${width}px`);
      }
      if (path === articlePath) assert(result.chapter && result.chapter.left >= 0 && result.chapter.right <= width, `Chapter navigation unreachable at ${width}px`);
    }
  }
  await command("Page.navigate", { url: `${origin}/yokiCloud/` });
  await sleep(1200);
  assert(await evaluate(`document.querySelectorAll('#algorithms .algorithm-status').length === 6 && Array.from(document.querySelectorAll('#algorithms .algorithm-status')).every(node => ['usable','verified'].includes(node.textContent.trim()))`), "Home preview includes unfinished boards");
  assert(await evaluate(`document.querySelector('#blog a[href*="/posts/"]')?.getAttribute('target') !== '_blank'`), "Internal blog article opens a new tab");
  await evaluate(`document.querySelector('#projects button').click()`);
  await sleep(120);
  assert(await evaluate(`document.querySelector('[role="dialog"]')?.contains(document.activeElement)`), "Project dossier did not focus its dialog");
  await command("Input.dispatchKeyEvent", { type: "keyDown", key: "Escape", code: "Escape", windowsVirtualKeyCode: 27 });
  await sleep(120);
  assert(await evaluate(`!document.querySelector('[role="dialog"]') && document.body.style.overflow !== 'hidden'`), "Project dossier did not close cleanly");
  await command("Page.navigate", { url: `${origin}/yokiCloud/${articlePath}` });
  await sleep(1200);
  assert(await evaluate(`document.querySelector('.skip-to-content')?.getAttribute('href') === '#article-main'`), "Article skip link is missing");
  await evaluate(`document.querySelector('.article-code-fold .article-fold-summary button[aria-label="切换代码换行"]').click()`);
  assert(await evaluate(`document.querySelector('.article-code-fold pre')?.classList.contains('is-wrapped')`), "Code wrap toggle failed");
  await command("Page.navigate", { url: `${origin}/yokiCloud/algorithms/` });
  await sleep(1200);
  await evaluate(`document.querySelector('#algorithm-search-input').focus()`);
  await command("Input.insertText", { text: "Fenwick" });
  await sleep(1600);
  const search = await evaluate(`({ count: document.querySelector('.algorithm-search-summary strong')?.textContent, loaded: performance.getEntriesByType('resource').some(e => e.name.includes('search-index.json')) })`);
  console.log(JSON.stringify({ search }));
  assert(search.loaded && Number(search.count) > 0, "On-demand search failed");
  assert(await evaluate(`Boolean(document.querySelector('.algorithm-board-grid mark'))`), "Search result keywords were not highlighted");
  await evaluate(`document.querySelector('.algorithm-search-clear').click()`);
  await sleep(120);
  assert(await evaluate(`document.activeElement?.id === 'algorithm-search-input' && !location.search.includes('q=')`), "Search clear did not restore input focus or URL");
  await command("Page.navigate", { url: `${origin}/yokiCloud/algorithms/` });
  await sleep(1200);
  await evaluate(`document.querySelector('.algorithm-status-guide button').click()`);
  await sleep(200);
  const draft = await evaluate(`({ url: location.search, firstStatus: document.querySelector('.algorithm-board-card .algorithm-status')?.textContent?.trim(), count: document.querySelector('.panel .pill')?.textContent?.trim() })`);
  console.log(JSON.stringify({ draft }));
  assert(draft.url.includes("status=draft") && draft.firstStatus === "draft", "Draft list did not open");
  await command("Page.navigate", { url: `${origin}/yokiCloud/ui-kit/` });
  await sleep(1400);
  const kitLinks = await evaluate(`Array.from(document.querySelectorAll('#ui-atoms a, #ui-paper a')).map(a => ({ text: a.textContent.trim(), href: a.getAttribute('href'), target: a.getAttribute('target') }))`);
  assert(kitLinks.some((link) => link.text.includes("OPEN ROUTE") && link.href === "/yokiCloud/algorithms/" && link.target === "_self"), "UI Kit route action is not an internal link");
  await evaluate(`Array.from(document.querySelectorAll('#ui-paper button')).find(button => button.textContent.includes('斜率优化')).click()`);
  assert(await evaluate(`document.querySelector('#ui-paper a[href="/yokiCloud/posts/slope-optimization/"]')?.textContent.includes('打开页面')`), "UI Kit paper route has no article destination");
  await evaluate(`Array.from(document.querySelectorAll('#ui-atoms button')).find(button => button.textContent.trim() === 'MARK READY').click()`);
  assert(await evaluate(`Array.from(document.querySelectorAll('#ui-atoms button')).some(button => button.getAttribute('aria-pressed') === 'true' && button.textContent.includes('MARKED READY'))`), "UI Kit state button did not update");
  await evaluate(`document.querySelector('#ui-controls [role="group"] button:nth-child(2)').click()`);
  assert(await evaluate(`document.querySelector('#ui-controls [role="group"] button:nth-child(2)').getAttribute('aria-pressed') === 'true' && document.querySelector('#ui-controls p[role="status"]').textContent.includes('作品档案')`), "UI Kit segment did not update its content");
  await evaluate(`document.querySelector('#ui-controls [role="tablist"] [role="tab"]').focus()`);
  await command("Input.dispatchKeyEvent", { type: "keyDown", key: "ArrowRight", code: "ArrowRight", windowsVirtualKeyCode: 39 });
  assert(await evaluate(`document.querySelector('#ui-controls [role="tab"][aria-selected="true"]')?.textContent.includes('状态') && document.querySelector('#ui-controls [role="tabpanel"]:not([hidden])')?.textContent.includes('tabpanel')`), "UI Kit tabs did not switch with arrow key");
  await evaluate(`Array.from(document.querySelectorAll('#ui-admin button')).find(button => button.textContent.trim() === '新建节点').click()`);
  assert(await evaluate(`document.querySelector('#ui-admin').textContent.includes('POST2') || document.querySelector('#ui-admin').textContent.includes('POST 2')`), "UI Kit new-node action did not increment the count");
  await evaluate(`document.querySelector('#ui-admin [role="switch"]').click()`);
  assert(await evaluate(`Array.from(document.querySelectorAll('#ui-admin button')).find(button => button.textContent.trim() === '导出 TS').disabled`), "UI Kit switch did not disable export");
  await evaluate(`Array.from(document.querySelectorAll('#ui-admin button')).find(button => button.textContent.trim() === '打开浮窗').click()`);
  assert(await evaluate(`Boolean(document.querySelector('[role="dialog"][aria-modal="true"]'))`), "UI Kit dialog did not open");
  await sleep(120);
  assert(await evaluate(`document.querySelector('[role="dialog"]').contains(document.activeElement)`), "UI Kit dialog did not receive focus");
  await command("Input.dispatchKeyEvent", { type: "keyDown", key: "Escape", code: "Escape", windowsVirtualKeyCode: 27 });
  assert(!(await evaluate(`Boolean(document.querySelector('[role="dialog"]'))`)), "UI Kit dialog did not close with Escape");
  await command("Emulation.setEmulatedMedia", { features: [{ name: "prefers-reduced-motion", value: "reduce" }] });
  assert(await evaluate(`getComputedStyle(document.querySelector('.scanline')).animationName === 'none'`), "Reduced motion did not disable scan animation");
  await command("Emulation.setEmulatedMedia", { features: [] });
  for (const path of ["algorithms/", "posts/slope-optimization/", "posts/slope-optimization.md", "ui-kit/"]) {
    const response = await fetch(`${origin}/yokiCloud/${path}`);
    assert(response.ok, `UI Kit destination ${path} returned ${response.status}`);
  }
  console.log("PASS: responsive widths, routes, theme, filters, modal, reduced motion, and UI Kit actions");
} finally {
  socket?.close();
  chrome.kill();
  await sleep(400);
  await rm(profile, { recursive: true, force: true, maxRetries: 5, retryDelay: 300 });
}
