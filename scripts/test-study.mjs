import assert from "node:assert/strict";
import { mkdtemp, readFile, writeFile, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { pathToFileURL } from "node:url";
import ts from "typescript";

const temp = await mkdtemp(join(tmpdir(), "yoki-study-tests-"));
let passed = 0;
const test = (label, fn) => {
  fn();
  passed++;
  console.log(`PASS ${label}`);
};
try {
  for (const file of [
    "subjectTransfer",
    "outlineUpdate",
    "model",
    "calculations",
    "validation",
    "commands",
    "database",
    "chartData",
  ]) {
    const source = await readFile(`src/features/study/${file}.ts`, "utf8");
    const result = ts
      .transpileModule(source, {
        compilerOptions: {
          target: ts.ScriptTarget.ES2022,
          module: ts.ModuleKind.ES2022,
        },
      })
      .outputText.replace(/from ["'](\.\/[^"']+)["']/g, 'from "$1.mjs"');
    await writeFile(join(temp, file + ".mjs"), result);
  }
  const load = (file) => import(pathToFileURL(join(temp, file + ".mjs")).href);
  const { emptyData, localDate } = await load("model");
  const { execute } = await load("commands");
  const {
    aggregate,
    overall,
    activities,
    heatmap,
    goalStatus,
    pointStatus,
    dateOffset,
    activitySummary,
  } = await load("calculations");
  const { validateData, parseBackup } = await load("validation");
  const { makeBackup, migrateDocument } = await load("database");
  const { chartData } = await load("chartData");
  let d = emptyData();
  const run = (c) => (d = execute(d, c));
  const round = d.rounds[0].id;
  run({ type: "subject", name: "数学", weight: 35 });
  const subject = d.subjects[0].id;
  run({
    type: "outline",
    subjectId: subject,
    parentId: null,
    format: "text",
    text: "第一章\n  第一节\n    A | 5\n    B | 15\n  C | 30\n  D | 50\n  未配置",
  });
  const point = (n) => d.nodes.find((v) => v.name === n);
  const record = (updates, extra = {}) =>
    run({
      type: "record",
      roundId: round,
      subjectId: subject,
      date: localDate(),
      minutes: 0,
      note: "",
      operation: "study",
      updates,
      ...extra,
    });
  test("空科目、未配置、初始状态", () => {
    assert.equal(overall(emptyData(), round), null);
    assert.equal(aggregate(d, round, subject).unconfigured, 1);
    assert.equal(pointStatus(d, round, point("A")), "未开始");
    assert.equal(pointStatus(d, round, point("未配置")), "待配置");
  });
  record(
    [
      { pointId: point("A").id, pages: 5 },
      { pointId: point("B").id, pages: 15 },
      { pointId: point("C").id, pages: 10 },
    ],
    { minutes: 60, operation: "batchComplete" },
  );
  test("页数加权、多层递归、完成状态", () => {
    assert.equal(aggregate(d, round, subject).ratio, 0.3);
    assert.equal(aggregate(d, round, point("第一节").id).ratio, 1);
    assert.equal(pointStatus(d, round, point("A")), "已完成");
    assert.equal(pointStatus(d, round, point("C")), "学习中");
    assert.equal(activities(d)[0].minutes, 60);
    assert.equal(activities(d)[0].pages, 30);
  });
  run({ type: "subject", name: "英语", weight: 65 });
  const english = d.subjects.at(-1).id;
  run({
    type: "outline",
    subjectId: english,
    parentId: null,
    format: "json",
    text: '[{"name":"词汇","pages":10}]',
  });
  test("非归一权重和零权重", () => {
    assert.equal(overall(d, round), 0.105);
    const changed = execute(d, {
      type: "subject",
      id: english,
      name: "英语",
      weight: 0,
    });
    assert.equal(overall(changed, round), 0.3);
    assert.equal(
      overall(
        execute(changed, {
          type: "subject",
          id: subject,
          name: "数学",
          weight: 0,
        }),
        round,
      ),
      null,
    );
  });
  const oldSnapshot = structuredClone(d.snapshots[0]);
  const oldVolume = activities(d).reduce((s, v) => s + v.pages, 0);
  run({
    type: "node",
    id: point("A").id,
    subjectId: subject,
    kind: "point",
    value: {
      name: "A",
      parentId: point("A").parentId,
      totalPages: 2,
      note: "",
    },
  });
  test("页数缩减合法化但不增加学习量和不改历史", () => {
    assert.equal(d.progress.find((p) => p.pointId === point("A").id).pages, 2);
    assert.equal(
      activities(d).reduce((s, v) => s + v.pages, 0),
      oldVolume,
    );
    assert.deepEqual(d.snapshots[0], oldSnapshot);
  });
  run({ type: "round", name: "强化" });
  const round2 = d.rounds.at(-1).id;
  run({ type: "mastery", roundId: round2, pointId: point("A").id, value: 4 });
  test("独立轮次、共享掌握、独立日志", () => {
    assert.equal(aggregate(d, round2, subject).pages, 0);
    assert.equal(point("A").mastery, 4);
    assert.equal(d.masteryHistory.length, 1);
    assert.equal(activities(d, { roundId: round2 }).length, 0);
  });
  run({
    type: "scope",
    roundId: round2,
    targetId: point("第一章").id,
    excluded: true,
  });
  test("章节范围排除、重新加入", () => {
    assert.equal(aggregate(d, round2, subject).total, 0);
    assert.equal(pointStatus(d, round2, point("A")), "不参与本轮");
    const restored = execute(d, {
      type: "scope",
      roundId: round2,
      targetId: point("第一章").id,
      excluded: false,
    });
    assert.equal(aggregate(restored, round2, subject).total, 97);
  });
  test("非法页数、分钟、权重、循环与日期拒绝", () => {
    for (const pages of [-1, 1.5, Infinity, 999])
      assert.throws(() => record([{ pointId: point("A").id, pages }]));
    assert.throws(() => record([], { minutes: 1441 }));
    assert.throws(() => record([], { minutes: 10, date: "2026-02-30" }));
    assert.throws(() => run({ type: "subject", name: "错误", weight: -1 }));
    assert.throws(() =>
      run({
        type: "node",
        id: point("第一章").id,
        subjectId: subject,
        kind: "chapter",
        value: {
          name: "第一章",
          parentId: point("第一节").id,
          totalPages: null,
          note: "",
        },
      }),
    );
  });
  const yesterday = dateOffset(localDate(), -1);
  record([{ pointId: point("C").id, pages: 20 }], {
    date: yesterday,
    minutes: 20,
  });
  const backfill = d.logs.at(-1);
  test("补录实际日期、无学习日期为零、不伪造旧快照", () => {
    assert.equal(activities(d).find((v) => v.date === yesterday).pages, 10);
    assert.equal(d.changes.at(-1).operation, "backfill");
    assert.equal(
      heatmap(d, { from: dateOffset(localDate(), -2), to: localDate() })[0]
        .pages,
      0,
    );
    assert(d.snapshots.every((s) => s.date === localDate()));
  });
  run({
    type: "correctLog",
    id: backfill.id,
    date: yesterday,
    minutes: 10,
    note: "纠错",
    voided: false,
    credits: d.changes
      .filter((c) => c.logId === backfill.id)
      .map((c) => ({ changeId: c.id, pages: 4 })),
  });
  test("纠错修正原日期量、不重复统计", () => {
    assert.equal(activities(d).find((v) => v.date === yesterday).pages, 4);
    assert.equal(d.progress.find((p) => p.pointId === point("C").id).pages, 14);
    assert.equal(activities(d).find((v) => v.date === yesterday).minutes, 10);
  });
  record([{ pointId: point("C").id, pages: 0 }], { operation: "reset" });
  record([{ pointId: point("C").id, pages: 14 }]);
  test("重置后重复学习不重复计量", () => {
    assert.equal(d.changes.at(-1).credited, 0);
  });
  const priorPages = activities(d).reduce((s, v) => s + v.pages, 0);
  record([], { minutes: 25 });
  test("仅时长、连续天数、总量一致", () => {
    assert.equal(
      activities(d).reduce((s, v) => s + v.pages, 0),
      priorPages,
    );
    assert.equal(activitySummary(d, {}, localDate()).streak, 2);
  });
  run({
    type: "goal",
    roundId: round,
    targetId: point("第一节").id,
    date: localDate(),
  });
  test("完成目标、独立目标、待配置不算完成", () => {
    assert.equal(goalStatus(d, round, point("第一节").id).status, "按时完成");
    assert.equal(
      goalStatus(d, round2, point("第一节").id).status,
      "未设置目标",
    );
    run({ type: "goal", roundId: round, targetId: subject, date: localDate() });
    assert.equal(goalStatus(d, round, subject).status, "即将到期");
    assert.equal(goalStatus(d, round, subject).days, 1);
    assert.equal(
      goalStatus(d, round, subject, dateOffset(localDate(), 1)).daily,
      null,
    );
    assert.equal(
      goalStatus(d, round, subject, dateOffset(localDate(), 1)).status,
      "已逾期",
    );
  });
  test("目标逾期完成与未设置目标", () => {
    run({
      type: "goal",
      roundId: round,
      targetId: point("第一节").id,
      date: yesterday,
    });
    assert.equal(goalStatus(d, round, point("第一节").id).status, "逾期完成");
    assert.equal(goalStatus(d, round, english).status, "未设置目标");
  });
  test("完整备份往返与非法备份拒绝", () => {
    const backup = makeBackup(d);
    assert.deepEqual(parseBackup(JSON.stringify(backup)).data, d);
    assert.throws(() => parseBackup("{"));
    assert.throws(() =>
      parseBackup(JSON.stringify({ ...backup, version: 99 })),
    );
    for (const mutate of [
      (v) => (v.nodes[0].parentId = v.nodes[0].id),
      (v) => (v.progress[0].pages = 999),
      (v) => v.subjects.push(v.subjects[0]),
      (v) => (v.logs[0].roundId = "missing"),
      (v) => (v.meta.backupAt = "bad"),
      (v) => (v.settings.defaultRoundId = "bad"),
    ]) {
      const invalid = structuredClone(d);
      mutate(invalid);
      assert.throws(() => validateData(invalid));
    }
  });
  test("V1迁移保留业务记录", () => {
    const old = structuredClone(d);
    old.schema = 1;
    delete old.settings.dateFormat;
    const migrated = migrateDocument(old);
    assert.equal(migrated.schema, 2);
    assert.deepEqual(migrated.logs, d.logs);
  });
  test("归档保留历史且禁止写入轮次", () => {
    const archived = execute(d, {
      type: "round",
      id: round,
      name: "基础学习",
      archived: true,
    });
    assert.deepEqual(archived.logs, d.logs);
    assert.throws(() =>
      execute(archived, {
        type: "record",
        roundId: round,
        subjectId: subject,
        date: localDate(),
        minutes: 1,
        note: "",
        operation: "study",
        updates: [],
      }),
    );
  });
  test("删除节点保留历史且排除进度", () => {
    const changed = execute(d, { type: "deleteNode", id: point("第一章").id });
    assert.equal(aggregate(changed, round, subject).total, 0);
    assert.deepEqual(changed.logs, d.logs);
    validateData(changed);
  });
  test("图表契约来源真实数据、分段宽度和为1", () => {
    const charts = chartData(
      d,
      round,
      { roundId: round, subjectId: subject, from: yesterday, to: localDate() },
      "day",
    );
    assert(
      Math.abs(charts.segments.reduce((s, v) => s + v.width, 0) - 1) < 1e-12,
    );
    assert.equal(charts.days.length, 2);
    assert.equal(charts.rounds.length, 2);
    const segment = charts.segments[0];
    const scoped = chartData(d, round, { roundId: round, subjectId: subject, from: yesterday, to: localDate() }, "day", segment.id);
    assert.equal(scoped.segments.length, 1);
    assert.equal(scoped.segments[0].width, 1);
  });
  test("2000知识点批量创建和计算", () => {
    let large = emptyData();
    large = execute(large, { type: "subject", name: "规模验证", weight: 1 });
    const start = performance.now();
    large = execute(large, {
      type: "outline",
      subjectId: large.subjects[0].id,
      parentId: null,
      format: "json",
      text: JSON.stringify(
        Array.from({ length: 2000 }, (_, i) => ({ name: `点${i}`, pages: 10 })),
      ),
    });
    assert.equal(aggregate(large, large.rounds[0].id).total, 20000);
    console.log(`2000 points: ${Math.round(performance.now() - start)}ms`);
  });
  test("节点移动单次提交且不丢进度与历史，拒绝循环及跨科目", () => {
    const pointId = point("A").id;
    const parent = d.nodes.find(
      (n) => n.type === "chapter" && n.parentId === null,
    );
    const target = d.nodes.find(
      (n) => n.type === "chapter" && n.parentId === parent.id,
    );
    const moved = execute(d, {
      type: "moveNode",
      id: pointId,
      parentId: parent.id,
    });
    assert.equal(moved.nodes.find((n) => n.id === pointId).parentId, parent.id);
    for (const key of ["progress", "logs", "changes", "masteryHistory"])
      assert.deepEqual(moved[key], d[key]);
    assert.throws(
      () =>
        execute(d, { type: "moveNode", id: parent.id, parentId: target.id }),
      /后代/,
    );
    assert.throws(() =>
      execute(d, { type: "moveNode", id: pointId, parentId: pointId }),
    );
    const withOther = execute(d, {
      type: "subject",
      name: "另一科",
      weight: 1,
    });
    const other = execute(withOther, {
      type: "node",
      subjectId: withOther.subjects.at(-1).id,
      kind: "chapter",
      value: { name: "另一章", parentId: null, totalPages: null, note: "" },
    });
    assert.throws(
      () =>
        execute(other, {
          type: "moveNode",
          id: pointId,
          parentId: other.nodes.at(-1).id,
        }),
      /其他科目/,
    );
    assert.throws(() =>
      execute(d, {
        type: "moveNode",
        id: pointId,
        parentId: null,
        beforeId: "missing",
      }),
    );
  });
  test("历史趋势保留快照科目权重，不用当前权重反推", () => {
    const before = chartData(
      d,
      round,
      { from: yesterday, to: localDate(), roundId: round },
      "day",
    ).trend;
    const changed = execute(d, {
      type: "subject",
      id: subject,
      name: "数学",
      weight: 999,
    });
    const after = chartData(
      changed,
      round,
      { from: yesterday, to: localDate(), roundId: round },
      "day",
    ).trend;
    assert.deepEqual(after.slice(0, before.length), before);
    assert(before.every((row) => Array.isArray(row.subjects)));
  });
  const { exportSubject, parseSubjectFile, subjectTemplate } = await load("subjectTransfer");
  test("single subject import preserves existing data and remaps historical links", () => {
    const source = structuredClone(d);
    const archive = exportSubject(source, subject);
    const before = JSON.stringify(source);
    const result = execute(source, { type: "importSubject", value: archive });
    validateData(result);
    assert.equal(JSON.stringify(source), before);
    for (const key of ["subjects", "nodes", "rounds", "progress", "logs", "changes", "masteryHistory", "goals", "scopes"])
      assert.deepEqual(result[key].slice(0, source[key].length), source[key]);
    const imported = result.subjects.at(-1);
    assert.notEqual(imported.id, subject);
    assert.notEqual(imported.name, source.subjects.find(s => s.id === subject).name);
    assert.equal(result.nodes.filter(n => n.subjectId === imported.id).length, archive.data.nodes.length);
    assert.equal(result.logs.filter(l => l.subjectId === imported.id).length, archive.data.logs.length);
    assert.deepEqual(aggregate(result, round, subject), aggregate(source, round, subject));
    assert.equal(overall(result, round), overall(source, round));
    const importedRound = result.rounds[source.rounds.length].id;
    assert.deepEqual(aggregate(result, importedRound, imported.id), aggregate(archive.data, archive.data.rounds[0].id, subject));
    const twice = execute(result, { type: "importSubject", value: archive });
    validateData(twice);
    assert.notEqual(twice.subjects.at(-1).name, imported.name);
  });
  test("subject templates and full backup selection validate before import", () => {
    const list = parseSubjectFile(JSON.stringify(subjectTemplate));
    assert.equal(list.length, 1);
    assert.equal(list[0].data.nodes.length, 3);
    const merged = execute(emptyData(), { type: "importSubject", value: list[0] });
    validateData(merged);
    const backup = makeBackup(d);
    assert.equal(parseSubjectFile(JSON.stringify(backup)).length, d.subjects.filter(s => !s.deleted).length);
    const bad = structuredClone(subjectTemplate); bad.outline[0].children[0].pages = -1;
    assert.throws(() => parseSubjectFile(JSON.stringify(bad)));
    const archive = exportSubject(d, subject); archive.data.nodes[0].parentId = "missing";
    assert.throws(() => execute(d, { type: "importSubject", value: archive }));
  });
  test("outline updates append and merge without overwriting study history", () => {
    const before = structuredClone(d);
    const value={subjectId:subject,parentId:null,mode:"append",outline:[{name:"新增章节",children:[{name:"新增知识点",pages:10,note:"说明"}]}]};
    const first=execute(d,{type:"updateOutline",value});
    assert.equal(first.nodes.length,d.nodes.length+2);
    assert.deepEqual(first.logs,d.logs);assert.deepEqual(first.progress,d.progress);assert.deepEqual(d,before);
    const chapter=first.nodes.at(-2);
    const merged=execute(first,{type:"updateOutline",value:{...value,mode:"merge",outline:[{name:"新增章节",children:[{name:"新增知识点",pages:99},{name:"第二知识点",pages:2}]}]}});
    assert.equal(merged.nodes.length,first.nodes.length+1);
    assert.equal(merged.nodes.find(n=>n.name==="新增知识点").totalPages,10);
    assert.equal(merged.nodes.at(-1).parentId,chapter.id);
    assert.throws(()=>execute(merged,{type:"updateOutline",value:{...value,mode:"merge"}}));
    assert.throws(()=>execute(d,{type:"updateOutline",value:{...value,parentId:"missing"}}));
    assert.throws(()=>execute(d,{type:"updateOutline",value:{...value,outline:[{name:"错误",pages:-1}]}}));
    const nested=execute(first,{type:"updateOutline",value:{...value,parentId:chapter.id,outline:[{name:"子知识点",pages:3}]}});
    assert.equal(nested.nodes.at(-1).parentId,chapter.id);
  });
  console.log(`${passed} study test groups passed`);
} finally {
  await rm(temp, { recursive: true, force: true });
}
