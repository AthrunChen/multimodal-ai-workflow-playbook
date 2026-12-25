#!/usr/bin/env node
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import {
  computeContentHash,
  renderMarkdownTextCatalog,
  renderSite,
  replaceMarkedSection,
  sanitizePublicPricing,
} from "./lib.mjs";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, "..");
const DATA_PATH = path.join(ROOT, "data", "public-pricing.json");
const README_PATH = path.join(ROOT, "README.md");
const ZH_PATH = path.join(ROOT, "docs", "zh-playbook.md");
const DIST_DIR = path.join(ROOT, "dist");
const PUBLIC_URL = "https://api.ainestracloud.com/api/v1/pricing/public";

function parseArgs(argv) {
  const args = { fromFile: null, outDir: DIST_DIR };
  for (let i = 0; i < argv.length; i++) {
    if (argv[i] === "--from-file" && argv[i + 1]) args.fromFile = path.resolve(ROOT, argv[++i]);
    else if (argv[i] === "--out-dir" && argv[i + 1]) args.outDir = path.resolve(ROOT, argv[++i]);
  }
  return args;
}

async function loadRaw(fromFile) {
  if (fromFile) return JSON.parse(fs.readFileSync(fromFile, "utf8"));
  const resp = await fetch(PUBLIC_URL, {
    headers: { "User-Agent": "multimodal-ai-workflow-playbook-refresh/1.0" },
    signal: AbortSignal.timeout(15000),
  });
  if (!resp.ok) throw new Error(`HTTP ${resp.status} fetching public pricing`);
  return resp.json();
}

async function main() {
  const args = parseArgs(process.argv.slice(2));
  const prevHash = fs.existsSync(DATA_PATH)
    ? computeContentHash(JSON.parse(fs.readFileSync(DATA_PATH, "utf8")))
    : null;
  const sanitized = sanitizePublicPricing(await loadRaw(args.fromFile));
  const nextHash = computeContentHash(sanitized);

  fs.mkdirSync(path.dirname(DATA_PATH), { recursive: true });
  fs.writeFileSync(DATA_PATH, `${JSON.stringify(sanitized, null, 2)}\n`);

  if (fs.existsSync(README_PATH)) {
    const md = fs.readFileSync(README_PATH, "utf8");
    fs.writeFileSync(
      README_PATH,
      replaceMarkedSection(md, "<!-- LIVE_PRICING_START -->", "<!-- LIVE_PRICING_END -->", renderMarkdownTextCatalog(sanitized, "en"))
    );
  }
  if (fs.existsSync(ZH_PATH)) {
    const zh = fs.readFileSync(ZH_PATH, "utf8");
    fs.writeFileSync(
      ZH_PATH,
      replaceMarkedSection(zh, "<!-- LIVE_PRICING_START -->", "<!-- LIVE_PRICING_END -->", renderMarkdownTextCatalog(sanitized, "zh"))
    );
  }
  renderSite(sanitized, args.outDir);

  console.log(
    JSON.stringify({
      ok: true,
      changed: prevHash !== nextHash,
      model_count: sanitized.model_count,
      catalog_updated_at: sanitized.catalog_updated_at,
      content_hash: nextHash,
    })
  );
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
