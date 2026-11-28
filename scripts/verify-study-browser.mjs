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
  await launch();
  await click("系统设置");
  await fillForm("新科目名称", { name: "浏览器验收科目", weight: "1" });
  await click("科目详情");
  await fillForm("新增节点", { name: "真实操作知识点", pages: "20" });
  await evaluate(
    `(()=>{const s=Array.from(document.querySelectorAll('select')).find(s=>Array.from(s.options).some(o=>o.textContent.includes('真实操作知识点')));s.value=Array.from(s.options).find(o=>o.textContent.includes('真实操作知识点')).value;s.dispatchEvent(new Event('change',{bubbles:true}));})()`,
  );
  await sleep(150);
  await click("完成");
  await waitFor(`document.body.textContent.includes('100.0%')`);
  await waitFor(`document.body.textContent.includes('本地数据已保存')`);
  await reloadPage();
  await waitFor(`document.body.textContent.includes('本地数据已保存')`);
  await waitFor(`document.body.textContent.includes('100.0%')`);
  console.log("PASS UI create subject/node, mark complete, reload persistence");
  if (!production) {
    await click("科目详情");
    await evaluate(
      `(()=>{const s=document.querySelector('[data-study-slot="KnowledgeNodeEditor"] select');s.value=Array.from(s.options).find(o=>o.textContent==='真实操作知识点').value;s.dispatchEvent(new Event('change',{bubbles:true}));})()`,
    );
    await sleep(100);
    await click("−1");
    await waitFor(
      `document.querySelector('[data-study-slot="PageProgressEditor"] input')?.value==='19'`,
    );
    await click("+1");
    await waitFor(
      `document.querySelector('[data-study-slot="PageProgressEditor"] input')?.value==='20'`,
    );
    await fillForm("批量目录导入", {
      parent: "",
      format: "text",
      text: "验收章节\n  移动点一 | 10\n  移动点二 | 20",
    });
    await click("全部展开");
    await waitFor(`document.querySelectorAll('[role="treeitem"]').length===4`);
    await evaluate(
      `(()=>{const rows=Array.from(document.querySelectorAll('[role="treeitem"]'));const source=rows.find(r=>r.textContent.includes('真实操作知识点'));const target=rows.find(r=>r.textContent.includes('验收章节'));const dt=new DataTransfer();source.dispatchEvent(new DragEvent('dragstart',{bubbles:true,dataTransfer:dt}));target.dispatchEvent(new DragEvent('drop',{bubbles:true,dataTransfer:dt}));})()`,
    );
    await sleep(250);
    assert(
      await evaluate(
        `(async()=>{const d=await (await import('/yokiCloud/src/features/study/database.ts')).readData();return d.nodes.find(n=>n.name==='真实操作知识点').parentId===d.nodes.find(n=>n.name==='验收章节').id&&d.progress[0].pages===20;})()`,
      ),
    );
    await evaluate(
      `(()=>{const row=Array.from(document.querySelectorAll('[role="treeitem"]')).find(r=>r.textContent.includes('移动点二'));row.focus();row.dispatchEvent(new KeyboardEvent('keydown',{key:'ArrowUp',altKey:true,bubbles:true}));})()`,
    );
    await sleep(250);
    assert(
      await evaluate(
        `(async()=>{const d=await (await import('/yokiCloud/src/features/study/database.ts')).readData();return d.nodes.find(n=>n.name==='移动点二').order<d.nodes.find(n=>n.name==='移动点一').order;})()`,
      ),
    );
    await click("全部折叠");
    await reloadPage();
    await waitFor(`document.querySelectorAll('[role="treeitem"]').length===1`);
    await click("全部展开");
    await waitFor(`document.querySelectorAll('[role="treeitem"]').length===4`);
    console.log(
      "PASS inline +/- edits, real outline import, atomic drag move, keyboard reorder, remembered expansion",
    );
    await click("学习总览");
    await evaluate(
      `(()=>{const e=document.querySelector('[data-study-slot="QuickStudyRecorder"] input[name="minutes"]');Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,'value').set.call(e,'25');e.dispatchEvent(new Event('input',{bubbles:true}));})()`,
    );
    await click("保存快捷记录");
    await waitFor(
      `document.querySelector('[data-study-slot="QuickStudyRecorder"] input[name="minutes"]').value===''`,
    );
    assert(
      await evaluate(
        `(async()=>{const d=await (await import('/yokiCloud/src/features/study/database.ts')).readData();return d.logs.at(-1).minutes===25&&d.changes.filter(c=>c.logId===d.logs.at(-1).id).length===0;})()`,
      ),
    );
    await click("学习统计");
    await click("编辑日志");
    await fillForm("日志纠错", { minutes: "15", note: "组件纠错验收" });
    assert(
      await evaluate(
        `(async()=>{const d=await (await import('/yokiCloud/src/features/study/database.ts')).readData();return d.logs.at(-1).minutes===15&&d.logs.at(-1).note==='组件纠错验收';})()`,
      ),
    );
    assert(
      await evaluate(
        `Boolean(document.querySelector('[data-study-slot="ProgressTrendChart"] svg')&&document.querySelector('[data-study-slot="StudyVolumeChart"] .yc-bar-track'))`,
      ),
    );
    await evaluate(
      `document.querySelector('[data-study-slot="StudyHeatmap"] .yc-calendar button').focus()`,
    );
    await command("Input.dispatchKeyEvent", {
      type: "keyDown",
      key: "ArrowRight",
      code: "ArrowRight",
      windowsVirtualKeyCode: 39,
    });
    assert(
      await evaluate(
        `document.activeElement===document.querySelectorAll('[data-study-slot="StudyHeatmap"] .yc-calendar button')[7]`,
      ),
    );
    console.log(
      "PASS quick duration-only recording, original-log correction, live charts, keyboard heatmap",
    );
    await evaluate(
      `(async()=>{const db=await import('/yokiCloud/src/features/study/database.ts');const {execute}=await import('/yokiCloud/src/features/study/commands.ts');let d=await db.readData();const revision=d.meta.revision;const original=d.nodes.find(n=>n.name==='真实操作知识点');d=execute(d,{type:'moveNode',id:original.id,parentId:null});for(const n of d.nodes.filter(n=>n.name==='验收章节'))d=execute(d,{type:'deleteNode',id:n.id});await db.saveData(d,revision);})()`,
    );
    const results = await evaluate(`(async()=>{
    const db=await import('/yokiCloud/src/features/study/database.ts');const model=await import('/yokiCloud/src/features/study/model.ts');const commands=await import('/yokiCloud/src/features/study/commands.ts');const validation=await import('/yokiCloud/src/features/study/validation.ts');
    const check=(v,m)=>{if(!v)throw Error(m);};const results=[];
    let original=await db.readData();check(original.progress[0].pages===20,'UI did not persist actual data');
    let a=commands.execute(original,{type:'settings',value:{dueDays:9}});a=await db.saveData(a,original.meta.revision);
    let conflicted=false;try{await db.saveData(original,original.meta.revision);}catch(e){conflicted=e instanceof db.ConflictError;}check(conflicted,'stale writer accepted');results.push('concurrent revision rejection');
    const prior=await db.readData();const originalPut=IDBObjectStore.prototype.put;IDBObjectStore.prototype.put=function(...args){const result=originalPut.apply(this,args);this.transaction.abort();return result;};let failed=false;try{await db.saveData(commands.execute(prior,{type:'settings',value:{dueDays:13}}),prior.meta.revision);}catch{failed=true;}finally{IDBObjectStore.prototype.put=originalPut;}check(failed,'failure injection did not fail');check(JSON.stringify(await db.readData())===JSON.stringify(prior),'partial commit');results.push('transaction rollback after actual put');
    const backup=db.makeBackup(prior);check(validation.parseBackup(JSON.stringify(backup)).data.logs.length===prior.logs.length,'incomplete backup');
    let marked=await db.saveData(prior,prior.meta.revision,'backup');check(marked.meta.backupRevision===marked.meta.revision,'backup revision mismatch');const backupAt=marked.meta.backupAt;
    marked=await db.saveData(commands.execute(marked,{type:'settings',value:{dueDays:11}}),marked.meta.revision);check(marked.meta.backupAt===backupAt&&marked.meta.revision>marked.meta.backupRevision,'ordinary save changed backup');results.push('backup metadata isolation');
    let restored=await db.saveData(backup.data,marked.meta.revision,'restore');check(restored.meta.importedAt&&restored.meta.backupAt===backupAt,'restore metadata');results.push('complete recovery transaction');
    const invalid=structuredClone(restored);invalid.nodes[0].parentId=invalid.nodes[0].id;let rejected=false;try{await db.saveData(invalid,restored.meta.revision);}catch{rejected=true;}check(rejected&&JSON.stringify(await db.readData())===JSON.stringify(restored),'invalid import destroyed data');results.push('invalid data rejection');
    // Upgrade an actual v1 database in this isolated profile.
    await new Promise((resolve,reject)=>{const r=indexedDB.deleteDatabase(db.DATABASE_NAME);r.onsuccess=resolve;r.onerror=()=>reject(r.error);});
    const old=structuredClone(restored);old.schema=1;delete old.settings.dateFormat;
    await new Promise((resolve,reject)=>{const r=indexedDB.open(db.DATABASE_NAME,1);r.onupgradeneeded=()=>r.result.createObjectStore('state');r.onsuccess=()=>{const conn=r.result;const tx=conn.transaction('state','readwrite');tx.objectStore('state').put(old,'document');tx.oncomplete=()=>{conn.close();resolve();};tx.onerror=()=>reject(tx.error);};});
    const upgraded=await db.readData();check(upgraded.schema===2&&upgraded.logs.length===old.logs.length,'upgrade data loss');results.push('actual IndexedDB v1 to v2 migration');
    window.studyTestExpected=JSON.stringify(upgraded);window.studyTestDb=db;
    return results;
  })()`);
    results.forEach((r) => console.log("PASS " + r));
    // Force quota-like error in the real UI and verify retained draft + retry.
    await reloadPage();
    await waitFor(`document.body.textContent.includes('本地数据已保存')`);
    await click("系统设置");
    await evaluate(
      `window.studyOriginalPut=IDBObjectStore.prototype.put;IDBObjectStore.prototype.put=function(){throw new DOMException('test quota failure','QuotaExceededError');}`,
    );
    await fillForm("新科目名称", { name: "失败后重试科目", weight: "1" }).catch(
      () => {},
    );
    await waitFor(`document.body.textContent.includes('数据保存失败')`);
    await evaluate(`IDBObjectStore.prototype.put=window.studyOriginalPut`);
    await click("重试保存");
    await waitFor(`document.body.textContent.includes('本地数据已保存')`);
    console.log("PASS real UI save failure state and retry");
  }
  if (!production) {
    const saved = await evaluate(
      `(async()=>{const db=await import('/yokiCloud/src/features/study/database.ts');const {execute}=await import('/yokiCloud/src/features/study/commands.ts');const d=await db.readData();const next=execute(d,{type:'outline',subjectId:d.subjects[0].id,parentId:null,format:'json',text:JSON.stringify(Array.from({length:2000},(_,i)=>({name:'窗口化点'+i,pages:10})))});await db.saveData(next,d.meta.revision);return d;})()`,
    );
    await reloadPage();
    await waitFor(`document.body.textContent.includes('本地数据已保存')`);
    await click("科目详情");
    await waitFor(`document.querySelector('[role="tree"]')`);
    assert(
      await evaluate(
        `document.querySelectorAll('[role="treeitem"]').length<=14`,
      ),
    );
    await evaluate(
      `(()=>{const el=document.querySelector('[role="tree"]');el.scrollTop=el.scrollHeight;})()`,
    );
    await waitFor(
      `document.querySelector('[role="tree"]').textContent.includes('窗口化点1999')`,
    );
    assert(
      await evaluate(
        `document.querySelectorAll('[role="treeitem"]').length<=14`,
      ),
    );
    await evaluate(
      `(async()=>{const db=await import('/yokiCloud/src/features/study/database.ts');const d=await db.readData();await db.saveData(${JSON.stringify(saved)},d.meta.revision,'restore');})()`,
    );
    await reloadPage();
    await waitFor(`document.body.textContent.includes('本地数据已保存')`);
    console.log(
      "PASS 2000-node real page windowing and last-row reachability (at most 14 DOM rows)",
    );
  }
  await mkdir(".local-backups/study-screenshots", { recursive: true });
  for (const width of [320, 375, 390, 1440]) {
    await command("Emulation.setDeviceMetricsOverride", {
      width,
      height: 1000,
      deviceScaleFactor: 1,
      mobile: width < 700,
    });
    for (const tab of [
      "学习总览",
      "科目详情",
      "学习统计",
      "学习计划",
      "系统设置",
    ]) {
      await click(tab);
      const size = await evaluate(
        `({width:innerWidth,scroll:document.documentElement.scrollWidth})`,
      );
      assert(
        size.scroll <= size.width,
        `${tab} overflows ${width}: ${JSON.stringify(size)}`,
      );
    }
    if (width === 390 || width === 1440) {
      await click("学习总览");
      for (const theme of ["dark", "light"]) {
        await evaluate(`document.documentElement.dataset.theme='${theme}'`);
        await sleep(600);
        const capture = await command("Page.captureScreenshot", {
          format: "png",
          captureBeyondViewport: false,
        });
        await writeFile(
          `.local-backups/study-screenshots/${production ? "production" : "dev"}-${theme}-${width}.png`,
          Buffer.from(capture.data, "base64"),
        );
      }
    }
  }
  for (const width of [390, 1440]) {
    await command("Emulation.setDeviceMetricsOverride", {
      width,
      height: 1000,
      deviceScaleFactor: 1,
      mobile: width < 700,
    });
    for (const theme of ["dark", "light"]) {
      await evaluate(`document.documentElement.dataset.theme='${theme}'`);
      await click("学习统计");
      await evaluate(
        `document.querySelector('[data-study-slot="ProgressTrendChart"]').scrollIntoView({block:'start'})`,
      );
      await sleep(200);
      const capture = await command("Page.captureScreenshot", {
        format: "png",
        captureBeyondViewport: false,
      });
      await writeFile(
        `.local-backups/study-screenshots/${production ? "production" : "dev"}-charts-${theme}-${width}.png`,
        Buffer.from(capture.data, "base64"),
      );
    }
  }
  console.log("PASS five pages at 320/375/390/1440px, dark/light screenshots");
  await click("数据管理");
  await waitFor(`document.querySelector('[role="dialog"]')`);
  for (const width of [320, 390, 1440]) {
    await command("Emulation.setDeviceMetricsOverride", { width, height: 700, deviceScaleFactor: 1, mobile: width < 700 });
    await sleep(100);
    const bounds = await evaluate(`(() => {
      const panel = document.querySelector('.yc-modal-panel');
      const body = panel.querySelector('.yc-panel-body');
      const close = panel.querySelector('[aria-label="关闭弹窗"]');
      const r = panel.getBoundingClientRect(), c = close.getBoundingClientRect();
      body.scrollTop = body.scrollHeight;
      return { left:r.left, right:r.right, top:r.top, bottom:r.bottom, closeTop:c.top, closeBottom:c.bottom,
        scroll:body.scrollTop, overflow:body.scrollHeight > body.clientHeight, background:getComputedStyle(panel).backgroundColor };
    })()`);
    assert(bounds.left >= 0 && bounds.right <= width + 1 && bounds.top >= 0 && bounds.bottom <= 701, JSON.stringify(bounds));
    assert(bounds.closeTop >= 0 && bounds.closeBottom <= 700);
    assert(!bounds.overflow || bounds.scroll > 0);
    assert(!bounds.background.includes('rgba') && bounds.background !== 'transparent', JSON.stringify(bounds));
    const capture = await command("Page.captureScreenshot", { format:"png", captureBeyondViewport:false });
    await writeFile(`.local-backups/study-screenshots/transfer-modal-${width}.png`, Buffer.from(capture.data, "base64"));
  }
  await evaluate(`(() => {
    const input = document.querySelector('[aria-label="单科目导入导出"] input[type=file]');
    const dt = new DataTransfer();
    dt.items.add(new File([JSON.stringify({format:'yokiCloud-study-subject-template',version:1,subject:{name:'浏览器导入科目'},outline:[{name:'知识点',pages:8}]})], 'subject.json', {type:'application/json'}));
    input.files = dt.files; input.dispatchEvent(new Event('change', {bubbles:true}));
  })()`);
  await waitFor(`document.body.textContent.includes('确认新增科目')`);
  assert(await evaluate(`document.querySelector('[aria-label="单科目导入导出"] .yc-file-picker-name').textContent === 'subject.json'`));
  await click("确认新增科目");
  await waitFor(`document.body.textContent.includes('科目已导入，其他科目保持不变')`);
  assert(await evaluate(`Array.from(document.querySelectorAll('option')).some(o=>o.textContent==='浏览器导入科目')`));
  console.log("PASS opaque centered scrollable modal at 320/390/1440px and single subject file import");
  await click("重置学习数据");
  await waitFor(`document.querySelectorAll('[role="dialog"]').length===2`);
  await command("Input.dispatchKeyEvent", {
    type: "keyDown",
    key: "Escape",
    code: "Escape",
    windowsVirtualKeyCode: 27,
  });
  await waitFor(`document.querySelectorAll('[role="dialog"]').length===1`);
  assert(
    await evaluate(
      `Boolean(document.querySelector('[aria-label="关闭弹窗"]'))`,
    ),
  );
  console.log("PASS nested confirmation Escape closes only the top dialog");
  await command("Input.dispatchKeyEvent", {
    type: "keyDown",
    key: "Escape",
    code: "Escape",
    windowsVirtualKeyCode: 27,
  });
  await command("Input.dispatchKeyEvent", {
    type: "keyUp",
    key: "Escape",
    code: "Escape",
    windowsVirtualKeyCode: 27,
  });
  await waitFor(`!document.querySelector('[role="dialog"]')`);
  console.log("PASS keyboard modal close");
  await command("Page.navigate", { url: origin + "/yokiCloud/ui-kit/" });
  await waitFor(`document.querySelector('[aria-label="数据组件交互样例"]')`);
  await command("Emulation.setDeviceMetricsOverride", {
    width: 320,
    height: 1000,
    deviceScaleFactor: 1,
    mobile: true,
  });
  assert(await evaluate(`document.documentElement.scrollWidth<=innerWidth`));
  await click("+1");
  assert(
    await evaluate(
      `document.querySelector('[aria-label="数据组件交互样例"] input[type="number"]').value==='4'`,
    ),
  );
  await click("查看交互说明");
  await waitFor(`document.querySelector('[role="dialog"]')`);
  await evaluate(`document.querySelector('[aria-label="关闭弹窗"]').click()`);
  await waitFor(`!document.querySelector('[role="dialog"]')`);
  console.log(
    "PASS UI-library standalone demo, generic edit/overlay callbacks and 320px layout",
  );

  await command("Browser.close");
  socket.close();
  await sleep(700);
  await launch(false);
  assert(await evaluate(`document.body.textContent.includes('100.0%')`));
  console.log("PASS browser process restart persistence with same profile");
  console.log(
    "PASS browser verification complete; disposable profile: " + profile,
  );
} finally {
  if (socket?.readyState === WebSocket.OPEN) {
    try {
      await command("Browser.close");
    } catch {}
  }
  socket?.close();
  chrome?.kill();
}
