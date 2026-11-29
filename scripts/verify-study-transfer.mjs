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
  await launch();
  await click("系统设置");
  await fillForm("新科目名称", {name:"保留科目",weight:"1"});
  await click("数据管理"); await click("导入科目");
  assert.equal(await evaluate(`document.querySelectorAll('[role=dialog]').length`),1);
  assert(await evaluate(`!document.querySelector('[role=dialog]').textContent.includes('下载 JSON 文件')`));
  await upload('{bad'); await waitFor(`document.body.textContent.includes('文件不是有效 JSON')`);
  assert(await evaluate(`Array.from(document.querySelectorAll('button')).find(b=>b.textContent.trim()==='确认新增科目').disabled`));
  const template={format:'yokiCloud-study-subject-template',version:1,subject:{name:'导入测试'},outline:[{name:'知识点',pages:8}]};
  await upload('\uFEFF'+JSON.stringify(template));
  await waitFor(`document.body.textContent.includes('文件校验通过')`);
  await mkdir('.local-backups/study-screenshots',{recursive:true});
  for (const width of [320,1440]) {
    await command('Emulation.setDeviceMetricsOverride',{width,height:800,deviceScaleFactor:1,mobile:width===320});
    await evaluate(`document.documentElement.setAttribute('data-theme','light')`);
    const capture=await command('Page.captureScreenshot',{format:'png',captureBeyondViewport:false});
    await writeFile(`.local-backups/study-screenshots/import-preview-${width}.png`,Buffer.from(capture.data,'base64'));
    assert(await evaluate(`document.querySelector('[role=dialog]').getBoundingClientRect().right<=innerWidth+1`));
  }
  await click('确认新增科目'); await waitFor(`document.body.textContent.includes('科目已导入，其他科目保持不变')`);
  await close(); await reloadPage(); await waitFor(`document.body.textContent.includes('保留科目') && document.body.textContent.includes('导入测试')`);
  await evaluate(`window.__download=null; const original=URL.createObjectURL;URL.createObjectURL=function(blob){blob.text().then(t=>window.__download=t);return original.call(this,blob)}`);
  await click('数据管理'); await click('导出数据');
  assert(await evaluate(`!document.querySelector('[role=dialog] input[type=file]')`));
  await click('下载 JSON 文件'); await waitFor(`window.__download && document.body.textContent.includes('已发起下载')`);
  const backup=await evaluate('window.__download');
  assert.equal(JSON.parse(backup).data.subjects.length,2);
  await close(); await click('数据管理'); await click('恢复完整备份');
  await upload(JSON.stringify(template)); await waitFor(`document.querySelector('[aria-invalid=true]')`);
  await upload(backup); await waitFor(`document.body.textContent.includes('备份校验通过')`);
  assert(await evaluate(`Array.from(document.querySelectorAll('button')).find(b=>b.textContent.trim()==='确认覆盖恢复').disabled`));
  await evaluate(`(()=>{const e=document.querySelector('.yc-transfer-confirm');Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,'value').set.call(e,'覆盖恢复');e.dispatchEvent(new Event('input',{bubbles:true}));})()`);
  await click('确认覆盖恢复');await waitFor(`document.body.textContent.includes('完整备份已恢复。')`);
  await close();
  await command('Page.navigate',{url:origin+'/yokiCloud/'}); await waitFor(`Array.from(document.querySelectorAll('a')).some(a=>a.textContent.includes('算法板子库') && a.getAttribute('href')==='/yokiCloud/algorithms/')`);
  console.log('PASS invalid JSON retry, BOM template import, existing subject preservation after reload, backup download and typed restore, independent dialogs, homepage algorithm gateway');
} finally {
  if(socket?.readyState===WebSocket.OPEN) {try {await command('Browser.close');}catch{}}
  socket?.close();chrome?.kill();
}
