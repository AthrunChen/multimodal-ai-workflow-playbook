import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";

export const SITE_URL = "https://athrunchen.github.io/multimodal-ai-workflow-playbook";
export const REPO_URL = "https://github.com/AthrunChen/multimodal-ai-workflow-playbook";
export const UTM = "?utm_source=github&utm_medium=oss&utm_campaign=multimodal-ai-workflow-playbook";
export const AINESTRA_HOME = `https://ainestracloud.com/${UTM}`;
export const AINESTRA_DOCS_IMAGES = `https://docs.ainestracloud.com/images/overview/${UTM}`;
export const AINESTRA_DOCS_VIDEOS = `https://docs.ainestracloud.com/videos/overview/${UTM}`;
export const AINESTRA_DOCS_MUSIC = `https://docs.ainestracloud.com/music/overview/${UTM}`;
export const AINESTRA_DOCS_3D = `https://docs.ainestracloud.com/threed/overview/${UTM}`;

export const MULTIMODAL_PROBE_SPECS = [
  {
    id: "gateway_health",
    lane: "Edge Health",
    method: "GET",
    endpoint: "/health",
    url: "https://api.ainestracloud.com/health",
    expected_status: 200,
    note: "Unauthenticated edge TLS health check",
  },
  {
    id: "public_pricing",
    lane: "Public Pricing JSON",
    method: "GET",
    endpoint: "/api/v1/pricing/public",
    url: "https://api.ainestracloud.com/api/v1/pricing/public",
    expected_status: 200,
    note: "Live public pricing catalog feed",
  },
  {
    id: "image_generations",
    lane: "Image Generation",
    method: "POST",
    endpoint: "/v1/images/generations",
    url: "https://api.ainestracloud.com/v1/images/generations",
    expected_status: 401,
    note: "OpenAI-compatible Image API route verified (401 without key)",
  },
  {
    id: "video_estimate",
    lane: "Async Video Estimate",
    method: "POST",
    endpoint: "/v1/videos/estimate",
    url: "https://api.ainestracloud.com/v1/videos/estimate",
    expected_status: 401,
    note: "Pre-flight video cost quote route verified (401 without key)",
  },
  {
    id: "video_submit",
    lane: "Async Video Submit",
    method: "POST",
    endpoint: "/v1/videos",
    url: "https://api.ainestracloud.com/v1/videos",
    expected_status: 401,
    note: "Async video job submission route verified (401 without key)",
  },
  {
    id: "music_generations",
    lane: "Async Music (Suno/FlowMusic)",
    method: "POST",
    endpoint: "/v1/music/generations",
    url: "https://api.ainestracloud.com/v1/music/generations",
    expected_status: 401,
    note: "Async music generation route verified (401 without key)",
  },
  {
    id: "threed_generations",
    lane: "Async 3D Mesh (Tripo/Hitem3D)",
    method: "POST",
    endpoint: "/v1/3d/generations",
    url: "https://api.ainestracloud.com/v1/3d/generations",
    expected_status: 401,
    note: "Async 3D mesh generation route verified (401 without key)",
  },
];

function round2(n) {
  const v = Number(n);
  return Number.isFinite(v) ? Math.round(v * 100) / 100 : null;
}

function pickRates(obj) {
  if (!obj || typeof obj !== "object") return {};
  const out = {};
  for (const k of ["input", "output", "cache_read"]) {
    if (obj[k] !== undefined && obj[k] !== null) {
      const v = round2(obj[k]);
      if (v !== null) out[k] = v;
    }
  }
  return out;
}

/** Strict public allowlist: strips all internal group IDs/labels and metadata. */
export function sanitizePublicPricing(raw) {
  const data = raw && typeof raw === "object" && raw.data ? raw.data : raw;
  if (!data || !Array.isArray(data.models)) {
    throw new Error("Invalid public pricing payload");
  }
  const models = data.models
    .filter((m) => m && typeof m.name === "string" && m.name.trim())
    .map((m) => ({
      name: String(m.name).trim(),
      provider: String(m.provider || "Unknown").trim(),
      platform: String(m.platform || "openai").trim().toLowerCase(),
      source_usd_per_million: pickRates(m.source_usd_per_million),
      gateway_cny_per_million: pickRates(m.gateway_cny_per_million),
      savings_percent: round2(m.savings_percent),
    }))
    .sort((a, b) => a.name.localeCompare(b.name));

  return {
    schema_version: 1,
    source_endpoint: "https://api.ainestracloud.com/api/v1/pricing/public",
    catalog_updated_at: String(data.price_catalog_updated_at || data.catalog_updated_at || "unknown"),
    model_count: models.length,
    models,
  };
}

export function computeContentHash(sanitized) {
  return crypto.createHash("sha256").update(JSON.stringify(sanitized)).digest("hex").slice(0, 16);
}

export function computePollingSchedule({ initialDelaySec = 4, factor = 1.6, maxDelaySec = 20, maxTotalSec = 180 } = {}) {
  const schedule = [];
  let elapsed = 0;
  let delay = initialDelaySec;
  while (elapsed + delay <= maxTotalSec) {
    elapsed = round2(elapsed + delay);
    schedule.push({ attempt: schedule.length + 1, wait_sec: round2(delay), elapsed_sec: elapsed });
    delay = Math.min(maxDelaySec, delay * factor);
  }
  return schedule;
}

/**
 * Estimates storyboard/script LLM orchestration spend for a 10-episode short-drama
 * production batch (5M uncached input + 1M output + 20M cached character-bible reads).
 */
export function computeStoryboardCostMatrix(sanitized, { uncachedInputM = 5, outputM = 1, cacheReadM = 20 } = {}) {
  return (sanitized.models || []).map((m) => {
    const g = m.gateway_cny_per_million || {};
    const gwCache = g.cache_read ?? g.input ?? 0;
    const withoutCache = round2((g.input || 0) * (uncachedInputM + cacheReadM) + (g.output || 0) * outputM);
    const withCache = round2((g.input || 0) * uncachedInputM + (g.output || 0) * outputM + gwCache * cacheReadM);
    return {
      name: m.name,
      provider: m.provider,
      without_cache_cny: withoutCache,
      with_cache_cny: withCache,
      cache_savings_pct: withoutCache > 0 ? round2((1 - withCache / withoutCache) * 100) : 0,
      vs_official_savings_pct: m.savings_percent,
    };
  });
}

export function sanitizeBenchmarkReport(raw) {
  const probes = Array.isArray(raw?.multimodal_probes)
    ? raw.multimodal_probes.map((p) => ({
        id: String(p.id || ""),
        lane: String(p.lane || ""),
        method: String(p.method || "GET").toUpperCase(),
        endpoint: String(p.endpoint || ""),
        expected_status: Number(p.expected_status || 0),
        observed_status: Number(p.observed_status || 0),
        pass: Boolean(p.pass),
        median_ms: Number.isFinite(Number(p.median_ms)) ? Math.round(Number(p.median_ms)) : null,
        note: String(p.note || ""),
      }))
    : [];
  const matrix = Array.isArray(raw?.storyboard_cost_matrix) ? raw.storyboard_cost_matrix : [];
  return {
    schema_version: 2,
    measured_at_utc: String(raw?.measured_at_utc || "unknown"),
    catalog_updated_at: String(raw?.catalog_updated_at || "unknown"),
    methodology: raw?.methodology || {},
    probes_passed: probes.filter((p) => p.pass).length,
    probes_total: probes.length,
    multimodal_probes: probes,
    storyboard_cost_matrix: matrix,
  };
}

export function renderMarkdownBenchmarkSection(benchmarks, lang = "en") {
  const isZh = lang === "zh";
  const b = sanitizeBenchmarkReport(benchmarks);
  const lines = [
    isZh
      ? `> 实测时间（UTC）：\`${b.measured_at_utc}\`｜多模态路由探活：**${b.probes_passed}/${b.probes_total} PASS**｜复现命令：\`npm run benchmark\`。`
      : `> Measured (UTC): \`${b.measured_at_utc}\` · Live Multimodal Route Probes: **${b.probes_passed}/${b.probes_total} PASS** · Reproduce via \`npm run benchmark\`.`,
    "",
  ];
  if (b.multimodal_probes.length > 0) {
    lines.push(
      isZh ? "### 多模态 7 端点实时路由验证（零凭据可复现）" : "### Live 7-Endpoint Multimodal Route Verification (Zero-Auth Reproducible)",
      "",
      isZh
        ? "| 模态通道 | 方法与路径 | 预期 | 实测 | 中位 RTT | 结果 |"
        : "| Multimodal Lane | Method & Endpoint | Expected | Observed | Median RTT | Result |",
      "| --- | --- | :---: | :---: | :---: | :---: |",
      ...b.multimodal_probes.map(
        (p) =>
          `| **${p.lane}** | \`${p.method} ${p.endpoint}\` | \`${p.expected_status}\` | \`${p.observed_status}\` | ${p.median_ms !== null ? `${p.median_ms} ms` : "—"} | **${p.pass ? "PASS" : "FAIL"}** |`
      ),
      ""
    );
  }
  if (b.storyboard_cost_matrix.length > 0) {
    lines.push(
      isZh
        ? "### 10 集短剧分镜编排成本基准（5M 新输入 + 1M 输出 + 20M 角色圣经缓存读）"
        : "### 10-Episode Short-Drama Storyboard Orchestration Cost (5M Input + 1M Output + 20M Cached Bible)",
      "",
      isZh
        ? "| 编剧/分镜模型 | 无缓存成本 (CNY) | 开启 Prompt Cache (CNY) | 缓存额外节省 | 相对官价节省 |"
        : "| Storyboard LLM | No-Cache Cost (CNY) | With Prompt Cache (CNY) | Cache Savings | Savings vs Official |",
      "| --- | :---: | :---: | :---: | :---: |",
      ...b.storyboard_cost_matrix.map(
        (r) =>
          `| \`${r.name}\` | ¥${r.without_cache_cny} | **¥${r.with_cache_cny}** | **-${r.cache_savings_pct}%** | ${r.vs_official_savings_pct !== null ? `**${r.vs_official_savings_pct}%**` : "—"} |`
      )
    );
  }
  return lines.join("\n");
}

export function renderMarkdownTextCatalog(sanitized, lang = "en") {
  const isZh = lang === "zh";
  const hdr = isZh
    ? "| 规划/编剧模型 | 厂商 | 协议 | 公开网关价 (CNY/1M 进/出/缓读) | 相对官价节省 |"
    : "| Prompt / Storyboard Model | Vendor | Protocol | Public Gateway (CNY/1M In/Out/Cache) | Savings |";
  const rows = sanitized.models.map((m) => {
    const g = m.gateway_cny_per_million;
    const rate = `¥${g.input ?? "—"} / ¥${g.output ?? "—"} / ¥${g.cache_read ?? "—"}`;
    const sav = m.savings_percent !== null ? `**${m.savings_percent.toFixed(1)}%**` : "—";
    const proto = m.platform === "anthropic" ? "Anthropic /v1/messages" : "OpenAI Chat & Responses";
    return `| \`${m.name}\` | ${m.provider} | ${proto} | ${rate} | ${sav} |`;
  });
  const note = isZh
    ? `> 公开目录更新时间：\`${sanitized.catalog_updated_at}\`（数据来自无鉴权接口 \`https://api.ainestracloud.com/api/v1/pricing/public\`，共 ${sanitized.model_count} 款核心编排模型）。`
    : `> Public catalog updated: \`${sanitized.catalog_updated_at}\` (from unauthenticated \`https://api.ainestracloud.com/api/v1/pricing/public\`, ${sanitized.model_count} orchestration models).`;
  return [note, "", hdr, "| --- | --- | --- | :---: | :---: |", ...rows].join("\n");
}

export function replaceMarkedSection(md, startMarker, endMarker, replacement) {
  const s = md.indexOf(startMarker);
  const e = md.indexOf(endMarker);
  if (s === -1 || e === -1 || e < s) {
    throw new Error(`Missing marker pair ${startMarker}..${endMarker}`);
  }
  return `${md.slice(0, s + startMarker.length)}\n\n${replacement.trim()}\n\n${md.slice(e)}`;
}

function esc(s) {
  return String(s).replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;").replaceAll('"', "&quot;");
}

const CSS = `
:root{color-scheme:light dark;--bg:#f8fafc;--card:#fff;--bd:#e2e8f0;--fg:#0f172a;--muted:#475569;--acc:#7c3aed;--ok:#059669;--code:#0f172a;--codefg:#e2e8f0}
@media (prefers-color-scheme:dark){:root{--bg:#0b0f19;--card:#111827;--bd:#1f2937;--fg:#f8fafc;--muted:#94a3b8;--acc:#a78bfa;--ok:#34d399;--code:#030712;--codefg:#e5e7eb}}
*{box-sizing:border-box}body{margin:0;font-family:-apple-system,BlinkMacSystemFont,"Segoe UI",Roboto,"PingFang SC",sans-serif;background:var(--bg);color:var(--fg);line-height:1.65}
a{color:var(--acc);text-decoration:none}a:hover{text-decoration:underline}
.wrap{max-width:1080px;margin:0 auto;padding:24px 20px 64px}
header.top{display:flex;flex-wrap:wrap;justify-content:space-between;align-items:center;gap:12px;padding-bottom:16px;border-bottom:1px solid var(--bd);margin-bottom:28px}
.brand{font-weight:700;color:var(--fg)}nav{display:flex;flex-wrap:wrap;gap:14px;font-size:.92rem}
.hero{background:var(--card);border:1px solid var(--bd);border-radius:14px;padding:28px;margin-bottom:24px}
.hero h1{margin:0 0 10px;font-size:clamp(1.45rem,3vw,2.1rem);line-height:1.25}.hero p{margin:0 0 18px;color:var(--muted)}
.cta{display:flex;flex-wrap:wrap;gap:10px}.btn{padding:9px 16px;border-radius:9px;border:1px solid var(--bd);background:var(--card);color:var(--fg);font-weight:600;font-size:.92rem}
.btn.primary{background:var(--acc);color:#fff;border-color:var(--acc)}
.grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(250px,1fr));gap:16px;margin:20px 0}
.card{background:var(--card);border:1px solid var(--bd);border-radius:12px;padding:18px}.card h3{margin:0 0 8px}.card p{margin:0;color:var(--muted);font-size:.92rem}
.tw{overflow-x:auto;background:var(--card);border:1px solid var(--bd);border-radius:12px;margin:16px 0}
table{width:100%;border-collapse:collapse;font-size:.9rem}th,td{padding:10px 12px;border-bottom:1px solid var(--bd);text-align:left;white-space:nowrap}
th{font-size:.8rem;text-transform:uppercase;color:var(--muted)}tr:last-child td{border-bottom:none}
code{font-family:ui-monospace,SFMono-Regular,Menlo,Consolas,monospace;font-size:.88em}
pre{background:var(--code);color:var(--codefg);padding:14px 16px;border-radius:10px;overflow-x:auto;font-size:.86rem}
footer{margin-top:42px;padding-top:16px;border-top:1px solid var(--bd);color:var(--muted);font-size:.86rem}
`;

function pageHtml({ title, description, canonical, lang = "en", jsonLd, bodyHtml, prefix = "." }) {
  const ld = jsonLd ? `<script type="application/ld+json">${JSON.stringify(jsonLd)}</script>` : "";
  return `<!doctype html>
<html lang="${lang}">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width,initial-scale=1">
  <title>${esc(title)}</title>
  <meta name="description" content="${esc(description)}">
  <link rel="canonical" href="${esc(canonical)}">
  <link rel="alternate" type="text/markdown" title="LLMs.txt" href="${prefix}/llms.txt">
  <meta property="og:title" content="${esc(title)}">
  <meta property="og:description" content="${esc(description)}">
  <meta property="og:url" content="${esc(canonical)}">
  <style>${CSS}</style>
  ${ld}
</head>
<body>
  <div class="wrap">
    <header class="top">
      <a class="brand" href="${prefix}/">Multimodal AI Workflow Playbook</a>
      <nav>
        <a href="${prefix}/">EN Home</a>
        <a href="${prefix}/zh/">中文指南</a>
        <a href="${prefix}/benchmarks/">Live Benchmarks</a>
        <a href="${prefix}/video-and-image/">Image &amp; Video</a>
        <a href="${prefix}/music-and-3d/">Music &amp; 3D</a>
        <a href="${REPO_URL}">GitHub Repo</a>
        <a href="${AINESTRA_HOME}">Ainestra Cloud</a>
      </nav>
    </header>
    ${bodyHtml}
    <footer>
      MIT Licensed living playbook at <a href="${REPO_URL}">AthrunChen/multimodal-ai-workflow-playbook</a> ·
      <a href="${AINESTRA_DOCS_IMAGES}">Image Docs</a> ·
      <a href="${AINESTRA_DOCS_VIDEOS}">Video Docs</a> ·
      <a href="${AINESTRA_DOCS_MUSIC}">Music Docs</a> ·
      <a href="${AINESTRA_DOCS_3D}">3D Docs</a>
    </footer>
  </div>
</body>
</html>
`;
}

function modelTableHtml(sanitized, zh = false) {
  const rows = sanitized.models
    .map(
      (m) => `<tr>
      <td><code>${esc(m.name)}</code></td>
      <td>${esc(m.provider)}</td>
      <td>${esc(m.platform === "anthropic" ? "Anthropic /v1/messages" : "OpenAI Chat & Responses")}</td>
      <td>¥${esc(m.gateway_cny_per_million.input ?? "—")} / ¥${esc(m.gateway_cny_per_million.output ?? "—")} / ¥${esc(m.gateway_cny_per_million.cache_read ?? "—")}</td>
      <td>${m.savings_percent !== null ? `${m.savings_percent.toFixed(1)}%` : "—"}</td>
    </tr>`
    )
    .join("\n");
  return `<div class="tw"><table>
    <thead><tr>
      <th>${zh ? "模型 ID" : "Model ID"}</th>
      <th>${zh ? "厂商" : "Vendor"}</th>
      <th>${zh ? "协议" : "Protocol"}</th>
      <th>${zh ? "网关公开价 (CNY/1M 进/出/缓读)" : "Gateway (CNY/1M In/Out/Cache)"}</th>
      <th>${zh ? "相对官价节省" : "Savings"}</th>
    </tr></thead>
    <tbody>${rows}</tbody>
  </table></div>`;
}

function benchmarkTablesHtml(benchmarks, zh = false) {
  const b = sanitizeBenchmarkReport(benchmarks);
  const probeRows = b.multimodal_probes
    .map(
      (p) => `<tr>
      <td><strong>${esc(p.lane)}</strong></td>
      <td><code>${esc(p.method)} ${esc(p.endpoint)}</code></td>
      <td><code>${p.expected_status}</code></td>
      <td><code>${p.observed_status}</code></td>
      <td>${p.median_ms !== null ? `${p.median_ms} ms` : "—"}</td>
      <td><strong style="color:var(--ok)">${p.pass ? "PASS" : "FAIL"}</strong></td>
    </tr>`
    )
    .join("\n");

  const costRows = b.storyboard_cost_matrix
    .map(
      (r) => `<tr>
      <td><code>${esc(r.name)}</code></td>
      <td>¥${r.without_cache_cny}</td>
      <td><strong>¥${r.with_cache_cny}</strong></td>
      <td><strong style="color:var(--ok)">-${r.cache_savings_pct}%</strong></td>
      <td>${r.vs_official_savings_pct !== null ? `${r.vs_official_savings_pct}%` : "—"}</td>
    </tr>`
    )
    .join("\n");

  return `
    ${
      probeRows
        ? `<h2>${zh ? "多模态 7 端点实时路由探活结果" : "Live 7-Endpoint Multimodal Route Probes"}</h2>
    <p style="color:var(--muted)">${
      zh
        ? `实测时间（UTC）：<code>${esc(b.measured_at_utc)}</code> · 通过率：<strong>${b.probes_passed}/${b.probes_total}</strong> · 复现命令：<code>npm run benchmark</code>`
        : `Measured (UTC): <code>${esc(b.measured_at_utc)}</code> · Result: <strong>${b.probes_passed}/${b.probes_total} PASS</strong> · Reproduce with <code>npm run benchmark</code>`
    }</p>
    <div class="tw"><table>
      <thead><tr><th>${zh ? "模态通道" : "Lane"}</th><th>${zh ? "方法与路径" : "Endpoint"}</th><th>${zh ? "预期" : "Expected"}</th><th>${zh ? "实测" : "Observed"}</th><th>RTT</th><th>${zh ? "状态" : "Status"}</th></tr></thead>
      <tbody>${probeRows}</tbody>
    </table></div>`
        : ""
    }
    <h2>${zh ? "10 集短剧分镜编排缓存成本基准" : "10-Episode Short-Drama Storyboard Cache Cost Benchmark"}</h2>
    <div class="tw"><table>
      <thead><tr><th>${zh ? "模型" : "Model"}</th><th>${zh ? "无缓存 (CNY)" : "No Cache (CNY)"}</th><th>${zh ? "开启缓存 (CNY)" : "With Cache (CNY)"}</th><th>${zh ? "缓存额外省" : "Cache Savings"}</th><th>${zh ? "相对官价省" : "vs Official"}</th></tr></thead>
      <tbody>${costRows}</tbody>
    </table></div>
  `;
}

export function renderSite(sanitized, outDir, rawBenchmarks = null) {
  const benchmarks = sanitizeBenchmarkReport(
    rawBenchmarks || {
      schema_version: 2,
      measured_at_utc: sanitized.catalog_updated_at,
      catalog_updated_at: sanitized.catalog_updated_at,
      multimodal_probes: [],
      storyboard_cost_matrix: computeStoryboardCostMatrix(sanitized),
    }
  );
  fs.mkdirSync(path.join(outDir, "zh"), { recursive: true });
  fs.mkdirSync(path.join(outDir, "benchmarks"), { recursive: true });
  fs.mkdirSync(path.join(outDir, "video-and-image"), { recursive: true });
  fs.mkdirSync(path.join(outDir, "music-and-3d"), { recursive: true });
  fs.mkdirSync(path.join(outDir, "data"), { recursive: true });
  fs.writeFileSync(path.join(outDir, "data", "public-pricing.json"), `${JSON.stringify(sanitized, null, 2)}\n`);
  fs.writeFileSync(path.join(outDir, "data", "live-benchmarks.json"), `${JSON.stringify(benchmarks, null, 2)}\n`);

  const faqLd = {
    "@context": "https://schema.org",
    "@type": "FAQPage",
    mainEntity: [
      {
        "@type": "Question",
        name: "How should I prevent timeouts and duplicate billing on AI video APIs?",
        acceptedAnswer: {
          "@type": "Answer",
          text: "Always call POST /v1/videos/estimate first to validate parameters and cost, submit POST /v1/videos with an Idempotency-Key or local SHA-256 task cache, and poll GET /v1/videos/{id} using capped exponential backoff.",
        },
      },
      {
        "@type": "Question",
        name: "How do I connect ComfyUI or MCP agents to unified Image, Video, Music, and 3D APIs?",
        acceptedAnswer: {
          "@type": "Answer",
          text: "Install AthrunChen/comfyui-ainestra-nodes for ComfyUI graphs or run npx -y github:AthrunChen/ainestra-multimodal-mcp for Claude Code, Cursor, and Codex CLI.",
        },
      },
    ],
  };

  const pollSchedule = computePollingSchedule();
  const pollRows = pollSchedule
    .slice(0, 8)
    .map((s) => `<tr><td>#${s.attempt}</td><td>${s.wait_sec}s</td><td>${s.elapsed_sec}s</td></tr>`)
    .join("");

  const enBody = `
    <section class="hero">
      <h1>Multimodal AI API Workflow Playbook (Image · Video · Music · 3D)</h1>
      <p>Open-source engineering field guide for building reliable Text-to-Image, Storyboard-to-Video, AI Music, and 3D Asset pipelines behind a single API key—covering async job polling, pre-flight cost estimation, aspect-ratio normalization, ComfyUI nodes, and MCP tools.</p>
      <div class="cta">
        <a class="btn primary" href="${AINESTRA_HOME}">Get Unified Multimodal Key</a>
        <a class="btn" href="./benchmarks/">Live Multimodal Benchmarks</a>
        <a class="btn" href="./video-and-image/">Image &amp; Video Recipes</a>
        <a class="btn" href="./music-and-3d/">Music &amp; 3D Recipes</a>
        <a class="btn" href="./zh/">切换中文指南</a>
      </div>
    </section>

    <h2>Four Multimodal Lanes Under One API Key (2026-12 Frontier Models)</h2>
    <div class="grid">
      <div class="card"><h3>1. Image Generation &amp; Edit</h3><p><code>gpt-image-2.6-sunburst</code> · <code>gpt-image-2.6-flare</code> · <code>gemini-nano-banana-3</code> · <code>seedream-5.5</code> · <code>grok-imagine-2.0</code> via <code>/v1/images/generations</code>. <a href="${AINESTRA_DOCS_IMAGES}">Image Docs →</a></p></div>
      <div class="card"><h3>2. Async Video + Cost Quote</h3><p><code>seedance-2.0-mini-720p</code> · <code>Veo-3.1-lite-1080P</code> · <code>kling-v3-pro</code> · <code>minimax-h3-O</code> via <code>/v1/videos/estimate</code> &amp; <code>/v1/videos</code>. <a href="${AINESTRA_DOCS_VIDEOS}">Video Docs →</a></p></div>
      <div class="card"><h3>3. AI Music &amp; Vocal Stems</h3><p><code>suno-v6</code> · <code>suno-v6-wild</code> · <code>flowmusic-v1</code> · <code>minimax-music-2.6</code> for full tracks &amp; stems. <a href="${AINESTRA_DOCS_MUSIC}">Music Docs →</a></p></div>
      <div class="card"><h3>4. 3D Mesh Generation</h3><p><code>tripo-h-v3.1-text-to-3d</code> · <code>tripo-p-p2-text-to-3d</code> · <code>hitem3d-v2-image-to-3d</code> · <code>trellis</code> GLB/FBX pipelines. <a href="${AINESTRA_DOCS_3D}">3D Docs →</a></p></div>
    </div>
    <p style="color:var(--muted)">Head-to-head multimodal comparisons: <a href="https://ainestracloud.com/compare/seedance-2-5-vs-veo-3-1/?utm_source=github&amp;utm_medium=oss&amp;utm_campaign=multimodal-ai-workflow-playbook">Seedance 2.5 vs Veo 3.1</a> · <a href="https://ainestracloud.com/compare/seedance-2-5-vs-kling-4/?utm_source=github&amp;utm_medium=oss&amp;utm_campaign=multimodal-ai-workflow-playbook">Seedance 2.5 vs Kling 4</a> · <a href="https://ainestracloud.com/compare/nano-banana-3-vs-gpt-image-2-6/?utm_source=github&amp;utm_medium=oss&amp;utm_campaign=multimodal-ai-workflow-playbook">Nano Banana 3 vs GPT Image 2.6</a>.</p>

    <h2>Recommended Async Video Backoff Schedule (Zero Timeout / Zero Duplicate Charge)</h2>
    <div class="tw"><table><thead><tr><th>Poll #</th><th>Wait Interval</th><th>Cumulative Elapsed</th></tr></thead><tbody>${pollRows}</tbody></table></div>

    <h2>Live Public Prompt-Orchestration Model Pricing (${sanitized.model_count} Models)</h2>
    <p style="color:var(--muted)">Catalog updated: <code>${esc(sanitized.catalog_updated_at)}</code></p>
    ${modelTableHtml(sanitized, false)}
    ${benchmarkTablesHtml(benchmarks, false)}

    <h2>Open-Source Multimodal Companions &amp; Live Ecosystem Integrations</h2>
    <div class="grid">
      <div class="card"><h3>5/5 Official MCP Registry, ToolSDK &amp; GHCR Docker</h3><p>5 active servers live on <a href="https://registry.modelcontextprotocol.io/v0.1/servers?search=AthrunChen"><code>registry.modelcontextprotocol.io</code></a>, Glama (<a href="https://glama.ai/mcp/servers/AthrunChen/ainestra-multimodal-mcp"><code>ainestra-multimodal-mcp v1.4.0</code> SSRF-hardened, Rated A</a>), <a href="https://github.com/toolsdk-ai/toolsdk-mcp-registry/pull/2480">ToolSDK MCP Registry (#2480/#2489)</a> &amp; public <code>amd64+arm64</code> GHCR containers, plus <code>hyperframes-ai-assets v1.2.0</code> in <a href="https://sagargupta.online/awesome-skills/?q=HyperFrames%20AI%20Assets">Awesome Agent Skills</a>.</p></div>
      <div class="card"><h3>Official Dify (2 Live), ComfyUI-Manager &amp; Extensions</h3><p>Install <a href="https://marketplace.dify.ai/plugins/athrunchen/ainestra"><code>ainestra v1.2.0</code></a> &amp; <a href="https://marketplace.dify.ai/plugins/athrunchen/ainestra_multimodal"><code>ainestra_multimodal</code></a> from Official Dify Marketplace, 1-click install <a href="https://github.com/Comfy-Org/ComfyUI-Manager/pull/3804">ComfyUI <code>v1.1.1</code> via ComfyUI-Manager (17.2K★)</a>, <code>hermes plugins install ainestra</code>, <a href="https://github.com/AthrunChen/n8n-nodes-ainestra">n8n <code>v1.1.0</code></a> &amp; <a href="https://github.com/AthrunChen/sillytavern-ainestra-cloud">SillyTavern <code>v1.0.0</code></a>; see <a href="https://ainestracloud.com/ecosystem/?utm_source=github&amp;utm_medium=oss&amp;utm_campaign=multimodal-ai-workflow-playbook">ainestracloud.com/ecosystem/</a>.</p></div>
      <div class="card"><h3>24 Official Upstream Merges (847.7K★)</h3><p>Merged upstream in <a href="https://github.com/NousResearch/hermes-agent/pull/177076">Hermes Agent (276.7K★)</a>, <a href="https://github.com/ultraworkers/claw-code/pull/4120">Claw Code (194K★)</a>, <a href="https://github.com/harry0703/MoneyPrinterTurbo/pull/2003">MoneyPrinterTurbo (150.9K★)</a>, <a href="https://github.com/xtekky/gpt4free/pull/3702">gpt4free (67.3K★)</a>, <a href="https://github.com/1c7/chinese-independent-developer/pull/2729">Chinese Indie Dev (63K★)</a>, <a href="https://github.com/danielmiessler/Fabric/pull/2497">Fabric (45K★)</a>, <a href="https://github.com/Comfy-Org/ComfyUI-Manager/pull/3804">ComfyUI-Manager (17.2K★)</a>, <a href="https://github.com/modelscope/FunClip/pull/281">FunClip</a>, <a href="https://github.com/oomol-lab/open-connector/pull/1227">OpenConnector</a> &amp; <a href="https://github.com/ThinkInAIXYZ/deepchat/pull/2793">DeepChat</a>.</p></div>
    </div>
    <pre><code># ComfyUI Custom Nodes v1.1.1 (7 nodes: LLM+429 failover, Image, Video, Music, 3D + 5 drag-and-drop workflows)
git clone https://github.com/AthrunChen/comfyui-ainestra-nodes.git

# MCP Server for Image / Video / Music / 3D (Multi-Arch GHCR Docker or npx)
docker run --rm -i -e AINESTRA_API_KEY="sk-your-key" ghcr.io/athrunchen/ainestra-multimodal-mcp:latest
npx -y github:AthrunChen/ainestra-multimodal-mcp

# Short-drama character-consistent storyboard &amp; video bridge
npx -y github:AthrunChen/toonflow-media-bridge</code></pre>
  `;

  const zhBody = `
    <section class="hero">
      <h1>多模态 AI API 实战工作流手册（生图 · 视频 · 音乐 · 3D）</h1>
      <p>面向 ComfyUI 创作者、AI 短剧与独立开发者的开源工程攻略：系统整理一个 Key 串联文本编剧、同步/异步生图、视频先估价再异步轮询、音乐与 3D 资产生成的标准架构、防重复扣费策略与避坑指南。</p>
      <div class="cta">
        <a class="btn primary" href="${AINESTRA_HOME}">前往 Ainestra Cloud 获取统一 Key</a>
        <a class="btn" href="${AINESTRA_DOCS_VIDEOS}">视频 API 官方文档</a>
        <a class="btn" href="${AINESTRA_DOCS_IMAGES}">生图 API 官方文档</a>
        <a class="btn" href="../">English Edition</a>
      </div>
    </section>

    <h2>四大多模态生产流水线核心避坑</h2>
    <div class="grid">
      <div class="card"><h3>1. 视频任务先估价再提交</h3><p>先调 <code>POST /v1/videos/estimate</code> 校验分辨率、画幅与预估费用，再 <code>POST /v1/videos</code> 提交并本地落盘 task_id，断网重启直接恢复轮询不重复扣费。</p></div>
      <div class="card"><h3>2. 生图双模式按需选择</h3><p>交互式预览走同步 <code>/v1/images/generations</code>；批量分镜出图走异步队列 + 本地 SHA-256 幂等缓存。</p></div>
      <div class="card"><h3>3. 音乐与 3D 资产统一归档</h3><p>按 <code>manifest.json</code> 绑定分镜提示词、分辨率、seed 与下载链接，便于二次重绘与剪辑软件（HyperFrames / ComfyUI）直读。</p></div>
      <div class="card"><h3>4. 5/5 多架构容器、官方 MCP 注册表与 24 项官方合入（847.7K★）</h3><p>5 款 MCP 服务全线覆盖 <a href="https://registry.modelcontextprotocol.io/v0.1/servers?search=AthrunChen">全球官方 MCP Registry</a>、Glama（A 级 <a href="https://glama.ai/mcp/servers/AthrunChen/ainestra-multimodal-mcp"><code>ainestra-multimodal-mcp v1.4.0</code></a>）、<a href="https://github.com/toolsdk-ai/toolsdk-mcp-registry/pull/2480">ToolSDK MCP Registry</a> 及多架构 <code>ghcr.io</code> 公开容器；并已合入 <a href="https://github.com/NousResearch/hermes-agent/pull/177076">Hermes Agent（276.7K★）</a>、<a href="https://github.com/ultraworkers/claw-code/pull/4120">Claw Code</a>、<a href="https://github.com/harry0703/MoneyPrinterTurbo/pull/2003">MoneyPrinterTurbo（150.9K★）</a>、<a href="https://github.com/xtekky/gpt4free/pull/3702">gpt4free（67.3K★）</a>、<a href="https://github.com/1c7/chinese-independent-developer/pull/2729">中国独立开发者（63K★）</a>、<a href="https://github.com/danielmiessler/Fabric/pull/2497">Fabric</a>、<a href="https://github.com/Comfy-Org/ComfyUI-Manager/pull/3804">ComfyUI-Manager（17.2K★）</a>、<a href="https://github.com/modelscope/FunClip/pull/281">阿里魔搭 FunClip</a>、<a href="https://github.com/oomol-lab/open-connector/pull/1227">OpenConnector</a>、Dify 官方市场双插件（<a href="https://marketplace.dify.ai/plugins/athrunchen/ainestra"><code>ainestra v1.2.0</code></a> + <a href="https://marketplace.dify.ai/plugins/athrunchen/ainestra_multimodal"><code>ainestra_multimodal</code></a>）与 <a href="https://github.com/ThinkInAIXYZ/deepchat/pull/2793">DeepChat</a>，配套 <a href="https://github.com/AthrunChen/sillytavern-ainestra-cloud">SillyTavern 1.20+ 扩展 v1.0.0</a>，详见 <a href="https://ainestracloud.com/zh-hans/ecosystem/?utm_source=github&amp;utm_medium=oss&amp;utm_campaign=multimodal-ai-workflow-playbook">官网生态中心</a>。</p></div>
    </div>
    <p style="color:var(--muted)">热门视频与生图模型横评：<a href="https://ainestracloud.com/zh-hans/compare/seedance-2-5-vs-veo-3-1/?utm_source=github&amp;utm_medium=oss&amp;utm_campaign=multimodal-ai-workflow-playbook">Seedance 2.5 vs Veo 3.1</a> · <a href="https://ainestracloud.com/zh-hans/compare/seedance-2-5-vs-kling-4/?utm_source=github&amp;utm_medium=oss&amp;utm_campaign=multimodal-ai-workflow-playbook">Seedance 2.5 vs Kling 4</a> · <a href="https://ainestracloud.com/zh-hans/compare/nano-banana-3-vs-gpt-image-2-6/?utm_source=github&amp;utm_medium=oss&amp;utm_campaign=multimodal-ai-workflow-playbook">Nano Banana 3 vs GPT Image 2.6</a>。</p>

    <h2>编剧/分镜提示词模型公开实时报价（共 ${sanitized.model_count} 款）</h2>
    ${modelTableHtml(sanitized, true)}
    ${benchmarkTablesHtml(benchmarks, true)}
  `;

  const vidImgBody = `
    <section class="hero">
      <h1>Image &amp; Async Video API Engineering Recipes</h1>
      <p>End-to-end patterns for OpenAI-compatible <code>/v1/images/generations</code>, Gemini native image generation, Omni aspect-ratio handling, and resumable async <code>/v1/videos</code> pipelines.</p>
      <div class="cta">
        <a class="btn primary" href="${AINESTRA_DOCS_VIDEOS}">Video API Reference</a>
        <a class="btn" href="${AINESTRA_DOCS_IMAGES}">Image API Reference</a>
      </div>
    </section>
    <h2>1. Pre-Flight Estimate + Idempotent Video Submission</h2>
    <pre><code># Step 1: Quote before spending credits
curl -s -X POST https://api.ainestracloud.com/v1/videos/estimate \\
  -H "Authorization: Bearer $AINESTRA_API_KEY" \\
  -H "Content-Type: application/json" \\
  -d '{"model":"seedance-2.0-mini-720p","prompt":"slow crane shot over rainy Tokyo street","duration":5,"aspect_ratio":"16:9","resolution":"720p"}'

# Step 2: Submit async job and persist returned task id locally before polling
curl -s -X POST https://api.ainestracloud.com/v1/videos \\
  -H "Authorization: Bearer $AINESTRA_API_KEY" \\
  -H "Content-Type: application/json" \\
  -d '{"model":"seedance-2.0-mini-720p","prompt":"slow crane shot over rainy Tokyo street","duration":5,"aspect_ratio":"16:9","resolution":"720p"}'</code></pre>
    <h2>2. Recommended Aspect-Ratio Cheat Sheet</h2>
    <div class="tw"><table>
      <thead><tr><th>Target Platform</th><th>Aspect Ratio</th><th>Image Size</th><th>Recommended Pipeline</th></tr></thead>
      <tbody>
        <tr><td>YouTube / Landscape Cinema</td><td><code>16:9</code></td><td><code>1536x1024</code></td><td>Storyboard LLM → Image Keyframe → Async Video</td></tr>
        <tr><td>TikTok / Reels / Shorts / Short Drama</td><td><code>9:16</code></td><td><code>1024x1536</code></td><td>Character Trait Lock → Vertical Keyframe → Video + Music</td></tr>
        <tr><td>Xiaohongshu / Editorial Cover</td><td><code>3:4</code></td><td><code>1024x1536</code></td><td>Prompt Enhancer → High-Quality Image → Manifest Export</td></tr>
        <tr><td>Avatar / Square Social / 3D Concept</td><td><code>1:1</code></td><td><code>1024x1024</code></td><td>Concept Image → Image-to-3D Mesh</td></tr>
      </tbody>
    </table></div>
  `;

  const music3dBody = `
    <section class="hero">
      <h1>AI Music &amp; 3D Asset Generation Pipelines</h1>
      <p>Structure asynchronous music synthesis and text/image-to-3D mesh tasks alongside LLM prompt engineering under one billing &amp; authentication layer.</p>
      <div class="cta">
        <a class="btn primary" href="${AINESTRA_DOCS_MUSIC}">Music API Reference</a>
        <a class="btn" href="${AINESTRA_DOCS_3D}">3D API Reference</a>
      </div>
    </section>
    <h2>Pipeline Checklist for Production Creators</h2>
    <div class="grid">
      <div class="card"><h3>Deterministic Asset Manifests</h3><p>Record prompt hash, model ID, duration/format, task ID, and local downloaded path in JSON so interrupted batch renders resume cleanly without duplicate spend.</p></div>
      <div class="card"><h3>Multi-View Consistency for 3D</h3><p>Generate clean orthographic front/side concept art on neutral backgrounds before calling Image-to-3D for markedly cleaner topology and UV textures.</p></div>
      <div class="card"><h3>Stem-Ready Music Prompts</h3><p>Specify BPM, instrumentation, mood progression, and loop boundary in structured prompts generated by <code>claude-sonnet-5-6</code>, <code>gpt-6.3-astra</code>, or <code>deepseek-v4.1-flash</code> for <code>suno-v6</code>, <code>flowmusic-v1</code>, and <code>minimax-music-2.6</code>.</p></div>
    </div>
  `;

  fs.writeFileSync(
    path.join(outDir, "index.html"),
    pageHtml({
      title: "Multimodal AI API Workflow Playbook — Image, Video, Music & 3D",
      description:
        "Open-source bilingual playbook for AI Image, Async Video, Music, and 3D APIs with polling backoff schedules, ComfyUI nodes, MCP tools, and live public model pricing.",
      canonical: `${SITE_URL}/`,
      lang: "en",
      jsonLd: faqLd,
      bodyHtml: enBody,
      prefix: ".",
    })
  );
  fs.writeFileSync(
    path.join(outDir, "zh", "index.html"),
    pageHtml({
      title: "多模态 AI API 实战工作流手册（生图 · 视频 · 音乐 · 3D）",
      description:
        "开源双语多模态 AI API 工程攻略：覆盖生图、异步视频估价轮询、AI 音乐与 3D 资产生成，以及 ComfyUI 节点与 MCP 实战模板。",
      canonical: `${SITE_URL}/zh/`,
      lang: "zh-Hans",
      jsonLd: faqLd,
      bodyHtml: zhBody,
      prefix: "..",
    })
  );
  fs.writeFileSync(
    path.join(outDir, "video-and-image", "index.html"),
    pageHtml({
      title: "Image & Async Video API Recipes — Multimodal AI Playbook",
      description: "Pre-flight video cost quotes, resumable async polling, and aspect-ratio workflows.",
      canonical: `${SITE_URL}/video-and-image/`,
      lang: "en",
      bodyHtml: vidImgBody,
      prefix: "..",
    })
  );
  fs.writeFileSync(
    path.join(outDir, "music-and-3d", "index.html"),
    pageHtml({
      title: "AI Music & 3D Asset Generation Pipelines — Multimodal AI Playbook",
      description: "Async AI music synthesis and text/image-to-3D workflows with manifest caching.",
      canonical: `${SITE_URL}/music-and-3d/`,
      lang: "en",
      bodyHtml: music3dBody,
      prefix: "..",
    })
  );

  const datasetLd = {
    "@context": "https://schema.org",
    "@type": "Dataset",
    name: "Ainestra Cloud Multimodal Route & Storyboard Orchestration Cost Benchmark Dataset",
    description:
      "Reproducible live zero-credential verification of Image, Async Video, Music, and 3D API routes alongside 10-episode short-drama storyboard LLM prompt-cache cost curves.",
    url: `${SITE_URL}/benchmarks/`,
    license: "https://opensource.org/licenses/MIT",
    dateModified: benchmarks.measured_at_utc,
    distribution: [
      { "@type": "DataDownload", encodingFormat: "application/json", contentUrl: `${SITE_URL}/data/live-benchmarks.json` },
      { "@type": "DataDownload", encodingFormat: "application/json", contentUrl: `${SITE_URL}/data/public-pricing.json` },
    ],
  };

  const benchBody = `
    <section class="hero">
      <h1>Live Multimodal Route &amp; Storyboard Cost Benchmarks</h1>
      <p>Automated zero-credential verification across Image, Async Video Estimate/Submit, Music (Suno/FlowMusic), and 3D (Tripo/Hitem3D) endpoints paired with reproducible 10-episode short-drama prompt-cache orchestration cost curves (<a href="../data/live-benchmarks.json"><code>live-benchmarks.json</code></a>).</p>
      <div class="cta">
        <a class="btn primary" href="${AINESTRA_HOME}">Get Unified Multimodal Key</a>
        <a class="btn" href="../data/live-benchmarks.json">Download Benchmark JSON</a>
      </div>
    </section>
    ${benchmarkTablesHtml(benchmarks, false)}
    <h2>Reproduce Locally</h2>
    <pre><code>git clone ${REPO_URL}.git
cd multimodal-ai-workflow-playbook
npm run benchmark   # Live 7-endpoint multimodal route probes + storyboard cost refresh
npm test            # Offline deterministic unit tests</code></pre>
  `;

  fs.writeFileSync(
    path.join(outDir, "benchmarks", "index.html"),
    pageHtml({
      title: "Live Multimodal Route & Storyboard Cost Benchmarks — Playbook",
      description: "Reproducible live probes across Image, Async Video, Music, and 3D routes plus short-drama prompt-cache cost curves.",
      canonical: `${SITE_URL}/benchmarks/`,
      lang: "en",
      jsonLd: datasetLd,
      bodyHtml: benchBody,
      prefix: "..",
    })
  );

  const lastmod = (benchmarks.measured_at_utc || sanitized.catalog_updated_at).slice(0, 10) || "2026-12-26";
  const urls = [`${SITE_URL}/`, `${SITE_URL}/zh/`, `${SITE_URL}/benchmarks/`, `${SITE_URL}/video-and-image/`, `${SITE_URL}/music-and-3d/`];
  fs.writeFileSync(
    path.join(outDir, "sitemap.xml"),
    `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls
      .map((u) => `  <url><loc>${u}</loc><lastmod>${lastmod}</lastmod></url>`)
      .join("\n")}\n</urlset>\n`
  );
  fs.writeFileSync(path.join(outDir, "robots.txt"), `User-agent: *\nAllow: /\n\nSitemap: ${SITE_URL}/sitemap.xml\n`);
  fs.writeFileSync(
    path.join(outDir, "llms.txt"),
    [
      "# Multimodal AI Workflow Playbook",
      "",
      "> Open-source bilingual engineering guide for AI Image (4K/8K), Async Video (Seedance/Veo/Kling/Wan), Music (Suno/FlowMusic), and 3D (Tripo/Hunyuan3D/Meshy) APIs.",
      "",
      "## Playbook Pages",
      `- [English Playbook](${SITE_URL}/)`,
      `- [Chinese Playbook](${SITE_URL}/zh/)`,
      `- [Live Multimodal Benchmarks](${SITE_URL}/benchmarks/)`,
      `- [Machine-Readable Benchmark JSON](${SITE_URL}/data/live-benchmarks.json)`,
      `- [Image & Video Recipes](${SITE_URL}/video-and-image/)`,
      `- [Music & 3D Pipelines](${SITE_URL}/music-and-3d/)`,
      `- [GitHub Repo](${REPO_URL})`,
      "",
      "## Canonical Ainestra Cloud Discovery Stack",
      `- [Official LLMs.txt](https://ainestracloud.com/llms.txt)`,
      `- [Full 31-Doc Knowledge Base (Single Markdown)](https://docs.ainestracloud.com/llms-full.txt)`,
      `- [Autonomous Agent Setup Guide](https://ainestracloud.com/agents.md)`,
      `- [MCP Server Discovery Manifest (JSON)](https://ainestracloud.com/.well-known/mcp.json) — \`npx -y github:AthrunChen/ainestra-multimodal-mcp\``,
      `- [Agent Card (JSON)](https://ainestracloud.com/.well-known/agent-card.json)`,
      `- [Ainestra Cloud](${AINESTRA_HOME})`,
      `- [Get API Key](https://api.ainestracloud.com/home?utm_source=github&utm_medium=oss&utm_campaign=multimodal-playbook-llms)`,
      "",
      "## Sibling Playbooks",
      "- [AI API Pricing & Coding Agent Handbook](https://athrunchen.github.io/ai-api-pricing-and-coding-agent-handbook/)",
      "- [MCP & Agent Gateway Field Guide](https://athrunchen.github.io/mcp-and-agent-gateway-field-guide/)",
      "",
    ].join("\n")
  );
  fs.writeFileSync(path.join(outDir, ".nojekyll"), "");
}
