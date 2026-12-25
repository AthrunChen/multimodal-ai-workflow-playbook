import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import test from "node:test";
import {
  computeContentHash,
  computePollingSchedule,
  renderMarkdownTextCatalog,
  renderSite,
  replaceMarkedSection,
  sanitizePublicPricing,
} from "../scripts/lib.mjs";

const FIXTURE = {
  data: {
    price_catalog_updated_at: "2026-12-24T16:06:46Z",
    public_anchor_groups: [{ id: 10, name: "internal-group-hidden" }],
    models: [
      {
        name: "gpt-5.6-sol",
        provider: "OpenAI",
        platform: "openai",
        anchor_group: { id: 4, name: "internal-anchor-hidden" },
        source_usd_per_million: { input: 2.5, output: 10 },
        gateway_cny_per_million: { input: 3.5, output: 14, cache_read: 0.35 },
        savings_percent: 80.56,
      },
      {
        name: "deepseek-v4-pro",
        provider: "DeepSeek",
        platform: "openai",
        available_groups: [{ id: 34, name: "internal-available-hidden" }],
        source_usd_per_million: { input: 1, output: 4 },
        gateway_cny_per_million: { input: 1.5, output: 6, cache_read: 0.15 },
        savings_percent: 79.17,
      },
    ],
  },
};

test("sanitizePublicPricing allowlists strictly public fields and strips group labels", () => {
  const clean = sanitizePublicPricing(FIXTURE);
  assert.equal(clean.model_count, 2);
  assert.deepEqual(
    clean.models.map((m) => m.name),
    ["deepseek-v4-pro", "gpt-5.6-sol"]
  );
  const str = JSON.stringify(clean);
  assert.equal(str.includes("hidden"), false);
  assert.equal(str.includes("anchor_group"), false);
  assert.equal(str.includes("available_groups"), false);
});

test("computePollingSchedule caps interval and bounds total elapsed time", () => {
  const sched = computePollingSchedule({ initialDelaySec: 4, factor: 1.6, maxDelaySec: 20, maxTotalSec: 120 });
  assert.ok(sched.length >= 6);
  assert.ok(sched.every((s) => s.wait_sec <= 20));
  assert.ok(sched[sched.length - 1].elapsed_sec <= 120);
});

test("renderMarkdownTextCatalog and replaceMarkedSection output deterministic EN/ZH sections", () => {
  const clean = sanitizePublicPricing(FIXTURE);
  const en = renderMarkdownTextCatalog(clean, "en");
  const zh = renderMarkdownTextCatalog(clean, "zh");
  assert.match(en, /`deepseek-v4-pro`/);
  assert.match(zh, /公开目录更新时间/);
  assert.equal(computeContentHash(clean).length, 16);
  const out = replaceMarkedSection(
    "A\n<!-- LIVE_PRICING_START -->\nOLD\n<!-- LIVE_PRICING_END -->\nB",
    "<!-- LIVE_PRICING_START -->",
    "<!-- LIVE_PRICING_END -->",
    en
  );
  assert.equal(out.includes("OLD"), false);
  assert.match(out, /`gpt-5\.6-sol`/);
});

test("renderSite emits complete multimodal GitHub Pages mirror with valid JSON-LD", () => {
  const clean = sanitizePublicPricing(FIXTURE);
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "mm-playbook-"));
  try {
    renderSite(clean, tmp);
    for (const rel of [
      "index.html",
      "zh/index.html",
      "video-and-image/index.html",
      "music-and-3d/index.html",
      "sitemap.xml",
      "robots.txt",
      "llms.txt",
      ".nojekyll",
    ]) {
      assert.equal(fs.existsSync(path.join(tmp, rel)), true, `Missing ${rel}`);
    }
    const html = fs.readFileSync(path.join(tmp, "index.html"), "utf8");
    const m = html.match(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/);
    assert.ok(m);
    assert.equal(JSON.parse(m[1])["@type"], "FAQPage");
    assert.equal(html.includes("hidden"), false);
  } finally {
    fs.rmSync(tmp, { recursive: true, force: true });
  }
});
