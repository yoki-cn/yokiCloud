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
  await launch(); await click('系统设置');
  await fillForm('新科目名称',{name:'线性代数',weight:'1'});
  assert(await evaluate(`!document.querySelector('.yc-storage-details summary') && document.querySelector('.yc-storage-details').querySelectorAll('button').length===1`));
  await click('数据设置');await waitFor(`document.querySelector('[role=dialog][aria-label="本地数据管理"]')`);
  await evaluate(`Object.defineProperty(navigator.storage,'persist',{configurable:true,value:async()=>false})`);
  await click('申请持久化存储');await waitFor(`document.body.textContent.includes('浏览器未授予持久化权限')`);
  await evaluate(`Object.defineProperty(navigator.storage,'persist',{configurable:true,value:async()=>true})`);
  await click('申请持久化存储');await waitFor(`document.body.textContent.includes('申请已完成')`);
  await click('更新已有科目');await waitFor(`document.querySelector('[role=dialog][aria-label="更新已有科目"]')`);
  const outline=[{name:'第4讲 线性方程组',children:[{name:'线性方程组与向量组其实是一回事',pages:2},{name:'齐次线性方程组',pages:6},{name:'非齐次线性方程组',pages:6},{name:'两个方程组的公共解',pages:2},{name:'同解方程组',pages:2},{name:'基础习题精练',pages:7}]}];
  await upload(JSON.stringify(outline)); await waitFor(`document.body.textContent.includes('新增 1 个章节、6 个知识点')`);
  await command('Emulation.setDeviceMetricsOverride',{width:390,height:844,deviceScaleFactor:1,mobile:true});
  await mkdir('.local-backups/study-screenshots',{recursive:true});
  const shot=await command('Page.captureScreenshot',{format:'png',captureBeyondViewport:false});await writeFile('.local-backups/study-screenshots/update-preview.png',Buffer.from(shot.data,'base64'));
  await click('确认更新科目');await waitFor(`document.body.textContent.includes('更新已保存')`);
  await click('查看新增内容');await waitFor(`!document.querySelector('[role=dialog]') && document.body.textContent.includes('第4讲 线性方程组')`);
  await reloadPage();await waitFor(`document.body.textContent.includes('第4讲 线性方程组')`);
  await click('数据管理'); await click('更新已有科目');
  await evaluate(`Array.from(document.querySelectorAll('[role=dialog] label')).find(l=>l.textContent.includes('同名内容处理')).querySelector('button').click()`);
  await evaluate(`Array.from(document.querySelectorAll('[role=option]')).find(o=>o.textContent.includes('合并同名章节')).click()`);
  await upload(JSON.stringify(outline));await waitFor(`document.body.textContent.includes('跳过 6 个知识点')`);
  assert(await evaluate(`Array.from(document.querySelectorAll('button')).find(b=>b.textContent.trim()==='确认更新科目').disabled`));
  outline[0].children.push({name:'补充习题',pages:3});
  await upload(JSON.stringify(outline));await waitFor(`document.body.textContent.includes('新增 0 个章节、1 个知识点')`);
  await click('确认更新科目');await waitFor(`document.body.textContent.includes('更新已保存')`);
  await click('查看新增内容');await waitFor(`document.body.textContent.includes('补充习题')`);
  console.log('PASS original outline upload, append, merge and duplicate skip, reload persistence, navigation, settings and persistence feedback');
} finally {
 if(socket?.readyState===WebSocket.OPEN){try{await command('Browser.close');}catch{}}
 socket?.close();chrome?.kill();
}
