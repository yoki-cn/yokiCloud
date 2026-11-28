import assert from "node:assert/strict";
import { existsSync, readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";
import ts from "typescript";
import { parse as parseYaml } from "yaml";

async function loadPureModule(path) {
  const source = readFileSync(path, "utf8");
  const js = ts.transpileModule(source, { compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2022 } }).outputText;
  return import(`data:text/javascript;base64,${Buffer.from(js).toString("base64")}`);
}

const { extractAlgorithmSearchMetadata } = await loadPureModule("src/data/algorithmSearchIndex.ts");
const { matchAlgorithmBoard, tokenizeAlgorithmQuery } = await loadPureModule("src/utils/algorithmSearch.ts");

function readSearchAliases(path) {
  const source = readFileSync(path, "utf8");
  const frontmatter = source.match(/^---\r?\n([\s\S]*?)\r?\n---(?:\r?\n|$)/);
  assert(frontmatter, `missing frontmatter: ${path}`);
  return parseYaml(frontmatter[1]).searchAliases ?? [];
}

const fixture = `### SCC 与缩点 DAG
#### Tarjan SCC
\`\`\`cpp
## 这一行是代码，不是小节
struct SCC {
  void add_edge(int u, int v) {}
  int build() { return helper(); }
  return fake_call();
};
\`\`\`
#### 注意事项
#### Kosaraju 实现
`;
const metadata = extractAlgorithmSearchMetadata(fixture, "SCC 与缩点 DAG");
assert.deepEqual(metadata.headings, ["SCC 与缩点 DAG", "Tarjan SCC", "Kosaraju 实现"]);
assert(metadata.symbols.includes("SCC"));
assert(metadata.symbols.includes("add_edge"));
assert(metadata.symbols.includes("build"));
assert(!metadata.symbols.includes("fake_call"));
assert(metadata.aliases.includes("强连通分量"));
assert(!extractAlgorithmSearchMetadata("#### Fail 树 + BIT", "AC 自动机").aliases.includes("Fenwick Tree"));
assert(!extractAlgorithmSearchMetadata("", "Patricia Trie（crit-bit）").aliases.includes("BIT"));
assert(extractAlgorithmSearchMetadata("这里提到正文专有词。\n\n```cpp\nint fencedOnly;\n```", "测试").passages.some((line) => line.includes("正文专有词")));
assert(!extractAlgorithmSearchMetadata("```cpp\nint fencedOnly;\n```", "测试").passages.some((line) => line.includes("fencedOnly")));

const board = { title: "5.4.1 SCC 与缩点 DAG", slug: "5. 图论/5.4 连通性、缩点与支配/5.4.1 SCC 与缩点 DAG",
  section: "5. 图论", tags: ["图论", "强连通分量"], ...metadata };
assert.equal(matchAlgorithmBoard(board, "SCC")?.field, "title");
assert.equal(matchAlgorithmBoard(board, "add_edge")?.field, "symbol");
assert.equal(matchAlgorithmBoard(board, "Kosaraju")?.field, "alias");
const tagOnly = { ...board, slug: "其他/板子", title: "其他", section: "其他", tags: ["SCC"], symbols: [], headings: [], aliases: [] };
assert((matchAlgorithmBoard(board, "SCC")?.score ?? 0) > (matchAlgorithmBoard(tagOnly, "SCC")?.score ?? 0));
assert(matchAlgorithmBoard(board, "SCC build"));
assert.equal(matchAlgorithmBoard(board, "SCC nonexistent"), null);
assert.equal(matchAlgorithmBoard(board, "SCC SCC SCC SCC SCC SCC SCC SCC nonexistent"), null);
assert.deepEqual(tokenizeAlgorithmQuery(" / （） "), []);
assert.deepEqual(tokenizeAlgorithmQuery("BIT/树状数组，Fenwick BIT"), ["bit", "树状数组", "fenwick"]);

const real = readFileSync("src/content/algorithms/5. 图论/5.4 连通性、缩点与支配/5.4.1 SCC 与缩点 DAG.md", "utf8");
const realMetadata = extractAlgorithmSearchMetadata(real, "SCC 与缩点 DAG");
assert(realMetadata.symbols.includes("KosarajuSCC"));
assert(realMetadata.headings.includes("非递归 Kosaraju"));
const bit = readFileSync("src/content/algorithms/3. 数据结构/3.3 BIT/3.3.1 一维 BIT.md", "utf8");
assert(extractAlgorithmSearchMetadata(bit, "一维 BIT").aliases.includes("Fenwick Tree"));
const bitBoard = { title: "3.3.1 一维 BIT", slug: "3. 数据结构/3.3 BIT/3.3.1 一维 BIT", section: "3. 数据结构", tags: ["数据结构", "树状数组"],
  ...extractAlgorithmSearchMetadata(bit, "一维 BIT", "3. 数据结构/3.3 BIT 树状数组") };
const bit2 = readFileSync("src/content/algorithms/3. 数据结构/3.3 BIT/3.3.2 二维树状数组.md", "utf8");
const bit2Board = { title: "3.3.2 二维树状数组", slug: "3. 数据结构/3.3 BIT/3.3.2 二维树状数组", section: "3. 数据结构", tags: ["数据结构", "树状数组"],
  ...extractAlgorithmSearchMetadata(bit2, "二维树状数组", "3. 数据结构/3.3 BIT 树状数组") };
assert(matchAlgorithmBoard(bitBoard, "BIT"));
assert(matchAlgorithmBoard(bit2Board, "BIT"));
assert(matchAlgorithmBoard(bit2Board, "Fenwick"));
assert(matchAlgorithmBoard(bit2Board, "树状数组"));
const curatedCases = [
  ["3. 数据结构/3.3 BIT/3.3.1 一维 BIT.md", "Binary Indexed Tree", "一维 BIT"],
  ["3. 数据结构/3.3 BIT/3.3.2 二维树状数组.md", "2D Fenwick Tree", "二维树状数组"],
  ["3. 数据结构/3.3 BIT/3.3.3 离线二维树状数组.md", "Offline 2D Fenwick Tree", "离线二维树状数组"],
  ["4. 树上算法与动态树/4.2 LCA、倍增与路径关系.md", "Lowest Common Ancestor", "LCA"],
  ["5. 图论/5.4 连通性、缩点与支配/5.4.1 SCC 与缩点 DAG.md", "Strongly Connected Components", "SCC"],
];
const configuredSourceDir = JSON.parse(readFileSync("algorithm-sync.config.json", "utf8")).sourceDir;
for (const [relative, alias, title] of curatedCases) {
  const mirrorPath = `src/content/algorithms/${relative}`;
  const mirrorAliases = readSearchAliases(mirrorPath);
  if (existsSync(configuredSourceDir)) {
    const sourceAliases = readSearchAliases(join(configuredSourceDir, relative));
    assert.deepEqual(mirrorAliases, sourceAliases, `sync dropped searchAliases: ${relative}`);
  }
  assert(mirrorAliases.includes(alias));
  const item = { ...bitBoard, title, slug: relative.replace(/\.md$/, ""), aliases: mirrorAliases,
    headings: [], symbols: [], tags: [], passages: [] };
  assert.equal(matchAlgorithmBoard(item, alias)?.field, "alias", `curated alias not searchable: ${alias}`);
}
const bitsetBoard = { title: "Bitset", slug: "2. 基础工具与常见技巧/Bitset", section: "2. 基础工具与常见技巧", tags: [],
  headings: ["Bitset"], symbols: ["lowbit"], aliases: [], passages: ["bitset 和 lowbit 均不是树状数组的缩写"] };
assert.equal(matchAlgorithmBoard(bitsetBoard, "BIT"), null);
const lowercaseBitBoard = { ...bitsetBoard, title: "Random", slug: "1. 赛场工具/Random", headings: [], symbols: ["bit"], passages: ["bool bit() 返回一个随机位"] };
assert.equal(matchAlgorithmBoard(lowercaseBitBoard, "BIT"), null);
assert.equal(matchAlgorithmBoard({ ...lowercaseBitBoard, title: "Patricia Trie（crit-bit）", symbols: [], passages: [] }, "BIT"), null);
const parallel = readFileSync("src/content/algorithms/2. 基础工具与常见技巧/2.8 并行二分.md", "utf8");
const parallelBoard = { title: "2.8 并行二分", slug: "2. 基础工具与常见技巧/2.8 并行二分", section: "2. 基础工具与常见技巧", tags: [],
  ...extractAlgorithmSearchMetadata(parallel, "并行二分") };
assert.equal(matchAlgorithmBoard(parallelBoard, "BIT")?.field, "body");
assert((matchAlgorithmBoard(bitBoard, "BIT")?.score ?? 0) > (matchAlgorithmBoard(parallelBoard, "BIT")?.score ?? 0));
const ac = readFileSync("src/content/algorithms/7. 字符串/7.4 AC 自动机.md", "utf8");
assert(!extractAlgorithmSearchMetadata(ac, "AC 自动机").aliases.includes("Fenwick Tree"));
function markdownFiles(directory) {
  return readdirSync(directory, { withFileTypes: true }).flatMap((entry) => {
    const path = join(directory, entry.name);
    return entry.isDirectory() ? markdownFiles(path) : entry.isFile() && entry.name.endsWith(".md") ? [path] : [];
  });
}
const corpusFiles = markdownFiles("src/content/algorithms");
const indexedProseFiles = corpusFiles.filter((path) => extractAlgorithmSearchMetadata(readFileSync(path, "utf8"), path).passages.length > 0);
assert(corpusFiles.length >= 470);
assert(indexedProseFiles.length >= corpusFiles.length * 0.9);
console.log(`PASS: search headings, prose (${indexedProseFiles.length}/${corpusFiles.length} files), C++ API names, curated and contextual aliases, acronym precision, ranking and multi-token matching`);
