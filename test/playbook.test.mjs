import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import test from "node:test";
import {
  computeContentHash,
  computePollingSchedule,
  computeStoryboardCostMatrix,
  renderMarkdownBenchmarkSection,
  renderMarkdownTextCatalog,
  renderSite,
  replaceMarkedSection,
  sanitizeBenchmarkReport,
  sanitizePublicPricing,
} from "../scripts/lib.mjs";

const FIXTURE = {
  data: {
    price_catalog_updated_at: "2026-12-26T07:46:46Z",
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

const BENCH_FIXTURE = {
  schema_version: 2,
  measured_at_utc: "2026-12-26T09:40:00.000Z",
  catalog_updated_at: "2026-12-26T07:46:46Z",
  multimodal_probes: [
    {
      id: "image_generations",
      lane: "Image Generation",
      method: "POST",
      endpoint: "/v1/images/generations",
      expected_status: 401,
      observed_status: 401,
      pass: true,
      median_ms: 150,
      note: "ok",
    },
    {
      id: "threed_generations",
      lane: "Async 3D Mesh",
      method: "POST",
      endpoint: "/v1/3d/generations",
      expected_status: 401,
      observed_status: 401,
      pass: true,
      median_ms: 140,
      note: "ok",
    },
  ],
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

test("computeStoryboardCostMatrix proves cache savings for 10-episode short-drama orchestration", () => {
  const clean = sanitizePublicPricing(FIXTURE);
  const matrix = computeStoryboardCostMatrix(clean);
  assert.equal(matrix.length, 2);
  for (const row of matrix) {
    assert.ok(row.without_cache_cny > row.with_cache_cny);
    assert.ok(row.cache_savings_pct > 50);
  }
});

test("renderMarkdownTextCatalog and renderMarkdownBenchmarkSection output deterministic EN/ZH sections", () => {
  const clean = sanitizePublicPricing(FIXTURE);
  const en = renderMarkdownTextCatalog(clean, "en");
  const zh = renderMarkdownTextCatalog(clean, "zh");
  assert.match(en, /`deepseek-v4-pro`/);
  assert.match(zh, /公开目录更新时间/);
  assert.equal(computeContentHash(clean).length, 16);

  const bench = sanitizeBenchmarkReport({
    ...BENCH_FIXTURE,
    storyboard_cost_matrix: computeStoryboardCostMatrix(clean),
  });
  const benEn = renderMarkdownBenchmarkSection(bench, "en");
  const benZh = renderMarkdownBenchmarkSection(bench, "zh");
  assert.match(benEn, /2\/2 PASS/);
  assert.match(benEn, /`POST \/v1\/3d\/generations`/);
  assert.match(benZh, /10 集短剧分镜编排成本基准/);

  const out = replaceMarkedSection(
    "A\n<!-- LIVE_PRICING_START -->\nOLD\n<!-- LIVE_PRICING_END -->\nB",
    "<!-- LIVE_PRICING_START -->",
    "<!-- LIVE_PRICING_END -->",
    en
  );
  assert.equal(out.includes("OLD"), false);
  assert.match(out, /`gpt-5\.6-sol`/);
});

test("renderSite emits complete multimodal GitHub Pages benchmark mirror with Dataset JSON-LD", () => {
  const clean = sanitizePublicPricing(FIXTURE);
  const bench = sanitizeBenchmarkReport({
    ...BENCH_FIXTURE,
    storyboard_cost_matrix: computeStoryboardCostMatrix(clean),
  });
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "mm-playbook-"));
  try {
    renderSite(clean, tmp, bench);
    for (const rel of [
      "index.html",
      "zh/index.html",
      "benchmarks/index.html",
      "video-and-image/index.html",
      "music-and-3d/index.html",
      "data/public-pricing.json",
      "data/live-benchmarks.json",
      "sitemap.xml",
      "robots.txt",
      "llms.txt",
      ".nojekyll",
    ]) {
      assert.equal(fs.existsSync(path.join(tmp, rel)), true, `Missing ${rel}`);
    }
    const benchHtml = fs.readFileSync(path.join(tmp, "benchmarks/index.html"), "utf8");
    const m = benchHtml.match(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/);
    assert.ok(m);
    assert.equal(JSON.parse(m[1])["@type"], "Dataset");
    assert.equal(benchHtml.includes("hidden"), false);
    assert.match(fs.readFileSync(path.join(tmp, "sitemap.xml"), "utf8"), /\/benchmarks\//);
    assert.match(fs.readFileSync(path.join(tmp, "llms.txt"), "utf8"), /live-benchmarks\.json/);
  } finally {
    fs.rmSync(tmp, { recursive: true, force: true });
  }
});
