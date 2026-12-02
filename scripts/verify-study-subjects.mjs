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
async function upload(text) {
  await evaluate(`(()=>{const input=document.querySelector('[role=dialog] input[type=file]');const dt=new DataTransfer();dt.items.add(new File([${JSON.stringify(text)}], 'subject.json', {type:'application/json'}));input.files=dt.files;input.dispatchEvent(new Event('change',{bubbles:true}));})()`);
}
async function close() { await evaluate(`document.querySelector('[aria-label="关闭弹窗"]').click()`); }
try {
 await launch();await click('系统设置');
 await fillForm('新科目名称',{name:'新增验收',weight:'2'});
 await waitFor(`document.body.textContent.includes('科目已创建')`);
 assert(await evaluate(`(()=>{const f=Array.from(document.forms).find(f=>f.textContent.includes('新科目名称'));return f.elements.name.value==='' && f.elements.weight.value==='1'})()`));
 assert.equal(await evaluate(`document.querySelectorAll('.yc-subject-disclosure').length`),1);
 await evaluate(`document.querySelector('.yc-subject-disclosure summary').click()`);
 assert(await evaluate(`document.querySelector('.yc-subject-disclosure').open`));
 await fillForm('新科目名称',{name:'新增验收',weight:'1'});
 await waitFor(`document.body.textContent.includes('已有同名科目')`);
 assert.equal(await evaluate(`document.querySelectorAll('.yc-subject-disclosure').length`),1);
 assert(await evaluate(`Array.from(document.forms).find(f=>f.textContent.includes('新科目名称')).elements.name.value==='新增验收'`));
 await command('Emulation.setDeviceMetricsOverride',{width:390,height:844,deviceScaleFactor:1,mobile:true});
 assert(await evaluate(`document.documentElement.scrollWidth<=innerWidth+1`));
 console.log('PASS subject creation success reset, duplicate rejection preserves draft, bordered disclosure expansion and mobile bounds');
} finally {
 if(socket?.readyState===WebSocket.OPEN){try{await command('Browser.close');}catch{}}
 socket?.close();chrome?.kill();
}
