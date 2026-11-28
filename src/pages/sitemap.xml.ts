import type { APIRoute } from "astro";
import { algorithmBoards } from "../data/algorithmBoards";
import { POSTS } from "../data/blog";
import { sitePath } from "../utils/sitePath";

const pages = ["/", "/algorithms/", "/ui-kit/", "/study/", ...POSTS.map((post) => post.link), ...algorithmBoards.filter((board) => board.status !== "draft").map((board) => board.href)];
const xmlEscape = (value: string) => value.replace(/[&<>"']/g, (char) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&apos;" })[char]!);

export const GET: APIRoute = ({ site }) => {
  if (!site) throw new Error("Sitemap requires the Astro site URL.");
  const entries = pages.map((page) => `  <url><loc>${xmlEscape(new URL(sitePath(page), site).toString())}</loc></url>`).join("\n");
  return new Response(`<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${entries}\n</urlset>\n`, {
    headers: { "Content-Type": "application/xml; charset=utf-8" },
  });
};
