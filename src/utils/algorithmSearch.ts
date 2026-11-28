/** Client-side ranking over build-time metadata and searchable prose passages. */
export type AlgorithmSearchField = "title" | "symbol" | "alias" | "heading" | "tag" | "section" | "body";
export type AlgorithmSearchMatch = { score: number; field: AlgorithmSearchField; text: string };
export type AlgorithmSearchable = {
  title: string;
  slug: string;
  section: string;
  tags: string[];
  headings: string[];
  symbols: string[];
  aliases: string[];
  passages: string[];
};

function normalize(value: string) {
  return value.normalize("NFKC").toLocaleLowerCase().replace(/[\s_\-./()（）]+/g, "");
}

export function tokenizeAlgorithmQuery(query: string): string[] {
  return [...new Set(query.trim().split(/[\s,，、;；/|]+/).map(normalize).filter(Boolean))];
}

type SearchValue = { field: AlgorithmSearchField; original: string; folded: string; compact: string };
type PreparedBoard = { values: SearchValue[]; corpus: string };
const preparedBoards = new WeakMap<AlgorithmSearchable, PreparedBoard>();
const weights: Record<AlgorithmSearchField, [number, number, number]> = {
  title: [240, 205, 175],
  symbol: [150, 125, 95],
  alias: [165, 135, 100],
  heading: [110, 90, 70],
  tag: [110, 80, 60],
  section: [60, 45, 35],
  body: [45, 34, 24],
};

function prepareBoard(board: AlgorithmSearchable): PreparedBoard {
  const cached = preparedBoards.get(board);
  if (cached) return cached;
  const fields: Array<[AlgorithmSearchField, string[]]> = [
    ["title", [board.title.replace(/^\d+(?:\.\d+)*\s*/, ""), board.title]],
    ["symbol", board.symbols],
    ["alias", board.aliases],
    ["heading", board.headings],
    ["tag", board.tags],
    ["section", [board.section, ...board.slug.split("/").slice(0, -1)]],
    ["body", board.passages],
  ];
  const values = fields.flatMap(([field, entries]) => entries.map((original) => ({
    field, original, folded: original.normalize("NFKC").toLocaleLowerCase(), compact: normalize(original),
  })).filter((entry) => entry.compact));
  const prepared = { values, corpus: values.map((entry) => entry.compact).join(" ") };
  preparedBoards.set(board, prepared);
  return prepared;
}

function hasShortLatinTerm(text: string, token: string): boolean {
  for (let at = text.indexOf(token); at >= 0; at = text.indexOf(token, at + 1)) {
    const before = text[at - 1] || "";
    const after = text[at + token.length] || "";
    if (!/[a-z0-9]/i.test(before) && !/[a-z0-9]/i.test(after)) return true;
  }
  return false;
}

function scoreField(value: SearchValue, token: string, strictAcronym: boolean): number {
  if (!value.compact.includes(token)) return 0;
  // A short acronym such as BIT must not turn Bitset, lowbit or arbitrary code into hits.
  if (/^[a-z0-9]{2,3}$/.test(token) && !hasShortLatinTerm(value.folded, token)) return 0;
  if (strictAcronym && !hasShortLatinTerm(value.original.normalize("NFKC"), token.toUpperCase())) return 0;
  const [exact, prefix, partial] = weights[value.field];
  return value.compact === token ? exact : value.compact.startsWith(token) ? prefix : partial;
}

function excerpt(value: string, token: string): string {
  if (value.length <= 150) return value;
  const folded = value.normalize("NFKC").toLocaleLowerCase();
  let at = folded.indexOf(token);
  if (at < 0) {
    const offsets: number[] = [];
    let compact = "";
    for (let index = 0; index < folded.length; index++) {
      if (/[\s_\-./()（）]/.test(folded[index])) continue;
      compact += folded[index];
      offsets.push(index);
    }
    at = offsets[compact.indexOf(token)] ?? 0;
  }
  const start = Math.max(0, at - 50);
  const end = Math.min(value.length, at + 100);
  return `${start ? "…" : ""}${value.slice(start, end).trim()}${end < value.length ? "…" : ""}`;
}

export function matchAlgorithmBoard(board: AlgorithmSearchable, query: string): AlgorithmSearchMatch | null {
  const tokens = tokenizeAlgorithmQuery(query);
  if (!tokens.length) return null;
  const strictAcronyms = new Set(query.trim().split(/[\s,，、;；/|]+/)
    .filter((part) => /^[A-Z0-9]{2,3}$/.test(part.normalize("NFKC"))).map(normalize));
  const prepared = prepareBoard(board);
  if (tokens.some((token) => !prepared.corpus.includes(token))) return null;
  let score = 0;
  let primary: AlgorithmSearchMatch | null = null;
  for (const token of tokens) {
    let best: AlgorithmSearchMatch | null = null;
    for (const value of prepared.values) {
      const current = scoreField(value, token, strictAcronyms.has(token));
      if (current && (!best || current > best.score)) {
        best = { score: current, field: value.field, text: value.field === "body" ? excerpt(value.original, token) : value.original };
      }
    }
    if (!best) return null;
    score += best.score;
    if (!primary || best.score > primary.score) primary = best;
  }
  return primary ? { ...primary, score } : null;
}
