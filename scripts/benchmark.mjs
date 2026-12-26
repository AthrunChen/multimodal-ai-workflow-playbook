#!/usr/bin/env node
/**
 * Live reproducible Multimodal AI API route & storyboard-orchestration cost benchmark runner.
 * Zero credentials required; probes public health/pricing and unauthenticated multimodal auth gates.
 */
import fs from "node:fs";
import path from "node:path";
import { performance } from "node:perf_hooks";
import { fileURLToPath } from "node:url";
import {
  MULTIMODAL_PROBE_SPECS,
  computeStoryboardCostMatrix,
  sanitizeBenchmarkReport,
  sanitizePublicPricing,
} from "./lib.mjs";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, "..");
const PRICING_PATH = path.join(ROOT, "data", "public-pricing.json");
const BENCH_PATH = path.join(ROOT, "data", "live-benchmarks.json");
const PUBLIC_URL = "https://api.ainestracloud.com/api/v1/pricing/public";

async function probeOnce(spec) {
  const init = {
    method: spec.method,
    headers: {
      "User-Agent": "multimodal-ai-workflow-playbook-benchmark/2.0",
      Accept: "application/json",
    },
    signal: AbortSignal.timeout(15000),
  };
  if (spec.method === "POST") {
    init.headers["Content-Type"] = "application/json";
    init.body = "{}";
  }
  const t0 = performance.now();
  const resp = await fetch(spec.url, init);
  await resp.arrayBuffer();
  return { status: resp.status, elapsedMs: Math.round(performance.now() - t0) };
}

function median(values) {
  const s = [...values].sort((a, b) => a - b);
  const m = Math.floor(s.length / 2);
  return s.length % 2 === 0 ? Math.round((s[m - 1] + s[m]) / 2) : s[m];
}

async function main() {
  const pricingResp = await fetch(PUBLIC_URL, {
    headers: { "User-Agent": "multimodal-ai-workflow-playbook-benchmark/2.0" },
    signal: AbortSignal.timeout(15000),
  });
  if (!pricingResp.ok) throw new Error(`HTTP ${pricingResp.status} fetching public pricing`);
  const pricing = sanitizePublicPricing(await pricingResp.json());

  const probes = [];
  for (const spec of MULTIMODAL_PROBE_SPECS) {
    const samples = [];
    let lastStatus = 0;
    for (let i = 0; i < 2; i += 1) {
      const r = await probeOnce(spec);
      lastStatus = r.status;
      samples.push(r.elapsedMs);
    }
    probes.push({
      id: spec.id,
      lane: spec.lane,
      method: spec.method,
      endpoint: spec.endpoint,
      expected_status: spec.expected_status,
      observed_status: lastStatus,
      pass: lastStatus === spec.expected_status,
      median_ms: median(samples),
      note: spec.note,
    });
  }

  const report = sanitizeBenchmarkReport({
    schema_version: 2,
    measured_at_utc: new Date().toISOString(),
    catalog_updated_at: pricing.catalog_updated_at,
    methodology: {
      route_probes:
        "Zero-credential HTTPS probes (2 samples each) verifying live edge reachability and native auth gates across Image, Async Video Estimate, Async Video Submit, Async Music, and Async 3D endpoints.",
      storyboard_orchestration_workload:
        "Deterministic LLM orchestration cost benchmark for a 10-episode short-drama production pipeline (5M uncached input + 1M output + 20M cached character-bible prompt reads).",
    },
    multimodal_probes: probes,
    storyboard_cost_matrix: computeStoryboardCostMatrix(pricing),
  });

  fs.mkdirSync(path.dirname(BENCH_PATH), { recursive: true });
  fs.writeFileSync(PRICING_PATH, `${JSON.stringify(pricing, null, 2)}\n`);
  fs.writeFileSync(BENCH_PATH, `${JSON.stringify(report, null, 2)}\n`);

  const passed = report.multimodal_probes.filter((p) => p.pass).length;
  console.log(
    JSON.stringify({
      ok: passed === report.multimodal_probes.length,
      measured_at_utc: report.measured_at_utc,
      probes_passed: passed,
      probes_total: report.multimodal_probes.length,
      models: report.storyboard_cost_matrix.length,
    })
  );
  if (passed !== report.multimodal_probes.length) process.exitCode = 1;
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
