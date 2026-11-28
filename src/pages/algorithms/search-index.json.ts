import type { APIRoute } from "astro";
import { algorithmSearchBoards } from "../../data/algorithmSearchBoards";

// The larger full-text index is requested only when a visitor searches.
export const GET: APIRoute = () => new Response(JSON.stringify(algorithmSearchBoards), {
  headers: { "Content-Type": "application/json; charset=utf-8", "Cache-Control": "public, max-age=3600" },
});
