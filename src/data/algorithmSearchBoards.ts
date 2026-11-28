import { algorithmBoards, algorithmBoardSearchAliases } from "./algorithmBoards";
import { extractAlgorithmSearchMetadata } from "./algorithmSearchIndex";
import type { AlgorithmSearchBoard } from "../pages/_AlgorithmArchive";

// Only the archive page imports this module. The portal preview and article
// navigation continue to receive the compact board summaries.
const rawModules = import.meta.glob<string>("../content/algorithms/**/*.md", {
  query: "?raw",
  import: "default",
  eager: true,
});

export const algorithmSearchBoards: AlgorithmSearchBoard[] = algorithmBoards.map((board) => {
  const path = `../content/algorithms/${board.slug}.md`;
  const raw = rawModules[path];
  if (raw === undefined) throw new Error(`Missing search source: ${path}`);
  const metadata = extractAlgorithmSearchMetadata(raw, board.title, `${board.slug} ${board.tags.join(" ")}`);
  return { ...board, ...metadata, aliases: [...new Set([...(algorithmBoardSearchAliases.get(board.slug) ?? []), ...metadata.aliases])] };
});
