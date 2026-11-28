/** Searchable metadata extracted at build time; fenced source code stays out of the text index. */
export type AlgorithmSearchMetadata = { headings: string[]; symbols: string[]; aliases: string[]; passages: string[] };

const ALIASES: Array<[RegExp, string[]]> = [
  [/\bSCC\b|强连通分量/i, ["SCC", "Tarjan", "Kosaraju", "强连通分量", "缩点"]],
  [/\bDSU\b|并查集/i, ["DSU", "Union Find", "Disjoint Set Union", "并查集"]],
  [/\bBIT\b|树状数组/, ["BIT", "Fenwick Tree", "树状数组"]],
  [/SegTree|线段树/i, ["SegTree", "Segment Tree", "线段树"]],
  [/Li Chao|李超树/i, ["Li Chao Tree", "李超线段树"]],
  [/\bLCT\b|Link.Cut/i, ["LCT", "Link Cut Tree", "动态树"]],
  [/\bHLD\b|树链剖分/i, ["HLD", "Heavy Light Decomposition", "树剖"]],
  [/\bKMP\b/i, ["KMP", "前缀函数", "字符串匹配"]],
  [/后缀自动机|\bSAM\b/i, ["SAM", "Suffix Automaton", "后缀自动机"]],
  [/后缀数组|\bSuffix Array\b/i, ["SA", "Suffix Array", "后缀数组"]],
  [/AC 自动机|Aho.Corasick/i, ["ACAM", "Aho Corasick", "AC 自动机"]],
  [/二分图匹配/i, ["Bipartite Matching", "匈牙利"]],
  [/费用流/i, ["MCMF", "Min Cost Flow", "最小费用最大流"]],
  [/最大流|\bDinic\b/i, ["Max Flow", "网络流"]],
  [/最短路/i, ["Shortest Path", "Dijkstra"]],
  [/\b2.SAT\b/i, ["2-SAT", "Two Sat", "二元可满足性"]],
  [/凸包/i, ["Convex Hull", "Andrew"]],
  [/旋转卡壳/i, ["Rotating Calipers", "最远点对"]],
  [/半平面交/i, ["HPI", "Half Plane Intersection", "半平面交"]],
  [/\bNTT\b/i, ["NTT", "Number Theoretic Transform", "数论变换"]],
  [/\bFFT\b/i, ["FFT", "Fast Fourier Transform", "快速傅里叶变换"]],
  [/莫队/i, ["Mo Algorithm", "Mo's Algorithm"]],
  [/\bPAM\b|回文树/i, ["PAM", "Palindrome Automaton", "回文自动机"]],
  [/\bRMQ\b|静态区间查询/i, ["RMQ", "Range Minimum Query", "区间最值查询"]],
  [/\bMST\b|最小生成树/i, ["MST", "Minimum Spanning Tree", "最小生成树"]],
  [/最长上升子序列|\bLIS\b/i, ["LIS", "Longest Increasing Subsequence", "最长上升子序列"]],
];

const SKIP_HEADINGS = new Set(["注意事项", "常见用法", "接口", "接口说明", "成员变量", "复杂度", "板子", "代码", "示例"]);
const SKIP_SYMBOLS = new Set([
  "if", "else", "for", "while", "switch", "catch", "return", "sizeof",
  "min", "max", "swap", "sort", "reverse", "begin", "end", "push_back",
  "emplace_back", "pop_back", "resize", "reserve", "clear", "assert",
  "move", "forward", "cout", "cin", "namespace",
]);

function unique(values: Iterable<string>, limit = Infinity) {
  const seen = new Set<string>();
  for (const value of values) {
    const word = value.trim();
    if (!word || seen.has(word)) continue;
    seen.add(word);
    if (seen.size >= limit) break;
  }
  return [...seen];
}

function cleanPassage(line: string): string {
  if (/^\s*(?:[-*_]{3,}|\|?\s*:?-{3,}:?(?:\s*\|\s*:?-{3,}:?)*\s*\|?)\s*$/.test(line)) return "";
  return line
    .replace(/!\[([^\]]*)\]\([^)]*\)/g, "$1")
    .replace(/\[([^\]]+)\]\([^)]*\)/g, "$1")
    .replace(/\[\[([^\]|]+)(?:\|([^\]]+))?\]\]/g, (_match, target: string, label?: string) => label || target)
    .replace(/<br\s*\/?\s*>/gi, " ")
    .replace(/^\s*(?:>\s*)*(?:[-*+]\s+|\d+[.)]\s+)?(?:\[[ xX]\]\s*)?/, "")
    .replace(/\*\*|__|~~|`/g, "")
    .replace(/^\|\s*|\s*\|$/g, "")
    .replace(/\s*\|\s*/g, " · ")
    .replace(/\s+/g, " ")
    .trim();
}

export function extractAlgorithmSearchMetadata(raw: string, title: string, context = ""): AlgorithmSearchMetadata {
  const headingNames: string[] = [];
  const names: string[] = [];
  const passages: string[] = [];
  let fence: { marker: string; cpp: boolean } | null = null;
  let frontmatter = raw.startsWith("---\n") || raw.startsWith("---\r\n");
  let firstLine = true;
  for (const originalLine of raw.split(/\r?\n/)) {
    if (firstLine) { firstLine = false; if (frontmatter) continue; }
    if (frontmatter) { if (originalLine.trim() === "---") frontmatter = false; continue; }
    const delimiter = originalLine.match(/^ {0,3}(`{3,}|~{3,})(.*)$/);
    if (delimiter) {
      if (!fence) {
        fence = { marker: delimiter[1], cpp: /^(?:cpp|c\+\+|cc|cxx)(?:\s|$)/i.test(delimiter[2].trim()) };
      } else if (delimiter[1][0] === fence.marker[0] && delimiter[1].length >= fence.marker.length && !delimiter[2].trim()) {
        fence = null;
      }
      continue;
    }
    if (!fence) {
      const match = originalLine.match(/^ {0,3}#{2,6}[ \t]+(.+?)[ \t]*#*[ \t]*$/);
      if (match) {
        const heading = match[1].replace(/[*\x60]/g, "").replace(/\[\[([^\]|]+)(?:\|[^\]]+)?\]\]/g, "$1").trim();
        if (heading.length <= 100 && !SKIP_HEADINGS.has(heading)) headingNames.push(heading);
      } else {
        const passage = cleanPassage(originalLine);
        if (passage.length >= 3) passages.push(passage);
      }
      continue;
    }
    if (fence.cpp) {
      const line = originalLine.split("//", 1)[0].trim();
      if (!line || line.startsWith("#")) continue;
      for (const match of line.matchAll(/\b(?:struct|class|enum(?:\s+class)?|using)\s+([A-Za-z_]\w*)/g)) {
        if (!SKIP_SYMBOLS.has(match[1])) names.push(match[1]);
      }
      if (/^(?:return|co_return|throw)\b/.test(line)) continue;
      const declaration = line.match(/^(?:(?:static|inline|constexpr|consteval|friend|virtual|explicit)\s+)*(?:[\w:<>,*&~]+\s+)+([A-Za-z_]\w*)\s*\(/);
      if (declaration && !SKIP_SYMBOLS.has(declaration[1])) names.push(declaration[1]);
    }
  }

  const headings = unique(headingNames, 90);
  const aliases = unique(ALIASES.flatMap(([pattern, values]) => pattern.test(`${title} ${context}`) ? values : []), 40);
  return { headings, symbols: unique(names, 160), aliases, passages: unique(passages) };
}
