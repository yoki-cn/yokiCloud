import assert from "node:assert/strict";
import { existsSync, readFileSync, readdirSync } from "node:fs";
import { join, relative, sep } from "node:path";

const home = readFileSync("dist/index.html", "utf8");
const archive = readFileSync("dist/algorithms/index.html", "utf8");
const sitemap = readFileSync("dist/sitemap.xml", "utf8");
assert(!home.includes('href="#"'), "Home has a placeholder link");
assert(!existsSync("dist/admin/index.html"), "Local admin route leaked into public output");
assert(existsSync("dist/algorithms/search-index.json"), "Lazy search index is missing");
assert(!archive.includes('"passages"'), "Full-text search data was embedded in archive HTML");
const base = process.env.SITE_BASE || "/yokiCloud/";
assert(sitemap.includes(`${base}algorithms/`) && !sitemap.includes("/admin/"), "Sitemap has missing or private routes");
assert(existsSync("dist/og-home.png"), "Social preview image is missing");
assert(/<meta name="description" content="[^"]*[\u4e00-\u9fff]/.test(home), "Home summary is not a specific Chinese description");
function walkMarkdown(dir) {
  return readdirSync(dir, { withFileTypes: true }).flatMap((entry) => entry.isDirectory() ? walkMarkdown(join(dir, entry.name)) : entry.name.endsWith(".md") ? [join(dir, entry.name)] : []);
}
let draftCount = 0;
let indexedCount = 0;
for (const sourcePath of walkMarkdown("src/content/algorithms")) {
  const source = readFileSync(sourcePath, "utf8");
  const status = source.match(/^status:\s*(\w+)/m)?.[1];
  assert(status, `Missing status: ${sourcePath}`);
  const slug = relative("src/content/algorithms", sourcePath).split(sep).join("/").replace(/\.md$/, "");
  const route = `${base}algorithms/${slug.split("/").map(encodeURIComponent).join("/")}/`;
  const html = readFileSync(join("dist/algorithms", ...slug.split("/"), "index.html"), "utf8");
  if (status === "draft") {
    draftCount++;
    assert(!sitemap.includes(route), `Draft is in sitemap: ${slug}`);
    assert(html.includes('<meta name="robots" content="noindex,follow">'), `Draft lacks noindex: ${slug}`);
  } else {
    indexedCount++;
    assert(sitemap.includes(route), `Published board missing from sitemap: ${slug}`);
  }
}
assert(draftCount > 0 && indexedCount > 0, "Algorithm status coverage is incomplete");
for (const file of readdirSync("dist/_astro").filter((name) => name.endsWith(".js"))) {
  const source = readFileSync(join("dist/_astro", file), "utf8");
  assert(!source.includes("yoki_admin_session_v1"), `Admin code leaked into ${file}`);
}
console.log(`PASS: placeholder links, lazy search, ${draftCount} noindex drafts, ${indexedCount} indexed boards, share image, and admin exclusion`);
