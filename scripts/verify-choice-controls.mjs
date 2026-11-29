import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { mkdtemp, writeFile, mkdir } from "node:fs/promises";
import { join } from "node:path";
import { tmpdir } from "node:os";

// Uses a disposable browser profile, never the user's browser/database.
const origin = process.env.STUDY_ORIGIN || "http://127.0.0.1:4331";
const production = process.env.STUDY_PRODUCTION === "1";
const profile = await mkdtemp(join(tmpdir(), "yoki-study-browser-"));
const browser =
  process.env.CHROME_PATH ||
  "C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe";
const port = 19331;
let chrome;
let socket;
let next = 1;
const pending = new Map();
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
function command(method, params = {}) {
  const id = next++;
  const p = new Promise((resolve, reject) =>
    pending.set(id, { resolve, reject }),
  );
  socket.send(JSON.stringify({ id, method, params }));
  return p;
}
async function evaluate(expression) {
  const r = await command("Runtime.evaluate", {
    expression,
    returnByValue: true,
    awaitPromise: true,
  });
  if (r.exceptionDetails)
    throw new Error(
      r.exceptionDetails.exception?.description || r.exceptionDetails.text,
    );
  return r.result.value;
}
async function waitFor(expression) {
  for (let i = 0; i < 100; i++) {
    if (await evaluate(`Boolean(${expression})`)) return;
    await sleep(100);
  }
  throw new Error("Timed out: " + expression);
}
async function reloadPage() {
  await evaluate("window.__studyReloadToken=true");
  await command("Page.reload");
  await waitFor(
    '!window.__studyReloadToken && document.readyState === "complete"',
  );
}
async function launch(expectEmpty = true) {
  chrome = spawn(
    browser,
    [
      "--headless=new",
      "--disable-gpu",
      "--no-first-run",
      `--remote-debugging-port=${port}`,
      `--user-data-dir=${profile}`,
      "about:blank",
    ],
    { windowsHide: true, stdio: "ignore" },
  );
  let tab;
  for (let i = 0; i < 80; i++) {
    try {
      tab = (
        await (await fetch(`http://127.0.0.1:${port}/json/list`)).json()
      ).find((t) => t.type === "page");
      if (tab) break;
    } catch {}
    await sleep(100);
  }
  assert(tab, "Browser failed to start");
  socket = new WebSocket(tab.webSocketDebuggerUrl);
  await new Promise((resolve, reject) => {
    socket.addEventListener("open", resolve, { once: true });
    socket.addEventListener("error", reject, { once: true });
  });
  socket.addEventListener("message", (e) => {
    const msg = JSON.parse(e.data);
    const p = pending.get(msg.id);
    if (p) {
      pending.delete(msg.id);
      msg.error
        ? p.reject(new Error(msg.error.message))
        : p.resolve(msg.result);
    }
  });
  await command("Page.enable");
  await command("Runtime.enable");
  await command("Page.navigate", { url: origin + "/yokiCloud/study/" });
  await waitFor(
    `document.querySelector('h1')?.textContent==='考研学习管理' && document.body.textContent.includes('${expectEmpty ? "尚未建立学习数据" : "本地数据已保存"}')`,
  );
}
async function click(text) {
  await evaluate(
    `Array.from(document.querySelectorAll('button')).find(b=>b.textContent.trim()===${JSON.stringify(text)} && !b.disabled)?.click()`,
  );
  await sleep(120);
}
async function fillForm(legend, values) {
  await evaluate(
    `(()=>{const f=Array.from(document.querySelectorAll('form')).find(f=>f.textContent.includes(${JSON.stringify(legend)}));if(!f)throw Error('form missing');for(const [name,value] of Object.entries(${JSON.stringify(values)})){const el=f.elements.namedItem(name);el.value=value;el.dispatchEvent(new Event('input',{bubbles:true}));el.dispatchEvent(new Event('change',{bubbles:true}));}f.requestSubmit();})()`,
  );
  await sleep(200);
  await waitFor(`document.body.textContent.includes('本地数据已保存')`);
}
try {
 await mkdir('.local-backups/study-screenshots', {recursive:true});
 await launch(); await click('系统设置'); await waitFor(`document.querySelector('[name=exam]')`);
 const openDate=()=>evaluate(`document.querySelector('[name=exam]').parentElement.querySelector('button').click()`);
 const openSelect=()=>evaluate(`document.querySelector('[name=format]').parentElement.querySelector('button').click()`);
 for(const width of [320,1440]) {
  await command('Emulation.setDeviceMetricsOverride',{width,height:900,deviceScaleFactor:1,mobile:width<700});
  for(const theme of ['dark','light']) {
   await evaluate(`document.documentElement.dataset.theme='${theme}'; document.querySelector('[name=exam]').parentElement.scrollIntoView({block:'center'});`);
   await openDate(); await waitFor(`document.querySelector('.yc-date-picker')`); await sleep(120);
   assert(await evaluate(`(() => {const r=document.querySelector('.yc-date-picker').getBoundingClientRect(); return r.left>=0 && r.right<=innerWidth+1 && r.top>=0 && r.bottom<=innerHeight+1;})()`));
   let shot=await command('Page.captureScreenshot',{format:'png'}); await writeFile(`.local-backups/study-screenshots/custom-calendar-${theme}-${width}.png`,Buffer.from(shot.data,'base64'));
   await command('Input.dispatchKeyEvent',{type:'keyDown',key:'Escape',code:'Escape',windowsVirtualKeyCode:27});
   await waitFor(`!document.querySelector('.yc-date-picker')`);
   await evaluate(`document.querySelector('[name=format]').parentElement.scrollIntoView({block:'center'})`);
   await openSelect(); await waitFor(`document.querySelector('[role=listbox]')`); await sleep(120);
   assert(await evaluate(`(() => {const r=document.querySelector('[role=listbox]').getBoundingClientRect(); return r.left>=0 && r.right<=innerWidth+1 && r.top>=0 && r.bottom<=innerHeight+1;})()`));
   shot=await command('Page.captureScreenshot',{format:'png'}); await writeFile(`.local-backups/study-screenshots/custom-select-${theme}-${width}.png`,Buffer.from(shot.data,'base64'));
   await command('Input.dispatchKeyEvent',{type:'keyDown',key:'Escape',code:'Escape',windowsVirtualKeyCode:27});
  }
 }
 await openSelect(); await waitFor(`document.querySelector('[role=option]')`);
 await command('Input.dispatchKeyEvent',{type:'keyDown',key:'ArrowDown',code:'ArrowDown',windowsVirtualKeyCode:40});
 await command('Input.dispatchKeyEvent',{type:'keyDown',key:'Enter',code:'Enter',windowsVirtualKeyCode:13});
 await command('Input.dispatchKeyEvent',{type:'keyUp',key:'Enter',code:'Enter',windowsVirtualKeyCode:13});
 await waitFor(`!document.querySelector('[role=listbox]')`);
 assert(await evaluate(`document.querySelector('[name=format]').value==='local'`));
 await openDate(); await waitFor(`document.querySelector('.yc-date-picker')`);
 await click('今天'); await waitFor(`!document.querySelector('.yc-date-picker')`);
 const selected=await evaluate(`document.querySelector('[name=exam]').value`); assert(/^\d{4}-\d{2}-\d{2}$/.test(selected));
 await click('保存设置'); await sleep(250); await reloadPage(); await waitFor(`document.querySelector('[data-study-slot="LocalDataStatus"]')`); await click('系统设置'); await waitFor(`document.querySelector('[name=exam]')`);
 assert.equal(await evaluate(`document.querySelector('[name=exam]').value`),selected);
 assert(await evaluate(`document.querySelector('[name=format]').value==='local'`));
 await openDate(); await click('清空'); assert(await evaluate(`document.querySelector('[name=exam]').value===''`));
 await click('数据管理'); await waitFor(`document.querySelector('[aria-modal=true]')`);
 await click('导出数据'); await evaluate(`document.querySelector('[aria-label="导出数据"] .yc-choice-trigger').click()`);
 assert(await evaluate(`!!document.querySelector('[role=listbox]')`));
 await command('Input.dispatchKeyEvent',{type:'keyDown',key:'Escape',code:'Escape',windowsVirtualKeyCode:27});
 await evaluate(`document.querySelector('[aria-label="关闭弹窗"]').click()`);
 await click('系统设置'); await fillForm('新科目名称',{name:'弹窗选择验收',weight:'1'});
 await click('数据管理'); await waitFor(`document.querySelector('[aria-modal=true]')`);
 await click('导出数据'); await evaluate(`document.querySelector('[aria-label="导出数据"] .yc-choice-trigger').click()`); await waitFor(`document.querySelector('[role=listbox]')`);
 await command('Input.dispatchKeyEvent',{type:'keyDown',key:'Escape',code:'Escape',windowsVirtualKeyCode:27});
 assert(await evaluate(`!document.querySelector('[role=listbox]') && !!document.querySelector('[aria-modal=true]')`));
 await command('Page.navigate',{url:origin+'/yokiCloud/ui-kit/'}); await waitFor(`document.querySelector('[data-choice-demo]')`);
 await evaluate(`Array.from(document.querySelectorAll('label')).find(l=>l.textContent.includes('自定义日期面板')).querySelector('.yc-choice-trigger').click()`);
 await waitFor(`document.querySelector('.yc-date-picker')`); await click('今天');
 await waitFor(`!document.querySelector('[data-choice-demo]').textContent.includes('未选择日期')`);
 await evaluate(`Array.from(document.querySelectorAll('label')).find(l=>l.textContent.includes('自定义下拉面板')).querySelector('.yc-choice-trigger').click()`);
 await waitFor(`document.querySelector('[role=listbox]')`);
 assert(await evaluate(`document.querySelector('[role=option]:disabled').textContent==='禁用项'`));
 await evaluate(`Array.from(document.querySelectorAll('[role=option]')).find(o=>o.textContent==='第二项').click()`);
 await waitFor(`document.querySelector('[data-choice-demo]').textContent.endsWith('two')`);
 console.log('PASS controlled value callbacks, disabled option and nested modal Escape isolation');
 console.log('PASS custom calendar/select: dark/light, 320/1440px, popup bounds, keyboard choice, today/clear, persisted settings, disabled selector');
} finally {
  if (socket?.readyState === WebSocket.OPEN) {
    try {
      await command("Browser.close");
    } catch {}
  }
  socket?.close();
  chrome?.kill();
}
