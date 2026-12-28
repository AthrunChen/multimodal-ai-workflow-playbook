# Multimodal AI API Workflow Playbook (Image · Video · Music · 3D)

[![License: MIT](https://img.shields.io/badge/License-MIT-blue.svg)](./LICENSE)
[![Live Web Mirror](https://img.shields.io/badge/GitHub%20Pages-Live%20Playbook-7c3aed)](https://athrunchen.github.io/multimodal-ai-workflow-playbook/)

> **Live Web Mirror (EN + ZH)**: [https://athrunchen.github.io/multimodal-ai-workflow-playbook/](https://athrunchen.github.io/multimodal-ai-workflow-playbook/)  
> **中文实战版**：[docs/zh-playbook.md](./docs/zh-playbook.md) · [中文在线镜像页](https://athrunchen.github.io/multimodal-ai-workflow-playbook/zh/)

An open-source, daily-refreshed multimodal engineering handbook for creators, ComfyUI builders, AI short-drama pipelines, and agent developers running **Text + Image + Async Video + Music + 3D** behind a single [Ainestra Cloud](https://ainestracloud.com/?utm_source=github&utm_medium=oss&utm_campaign=multimodal-ai-workflow-playbook) API key.

---

## Live Public Prompt-Orchestration Model Pricing

<!-- LIVE_PRICING_START -->

> Public catalog updated: `2026-12-26T07:56:05.931925447Z` (from unauthenticated `https://api.ainestracloud.com/api/v1/pricing/public`, 8 orchestration models).

| Prompt / Storyboard Model | Vendor | Protocol | Public Gateway (CNY/1M In/Out/Cache) | Savings |
| --- | --- | --- | :---: | :---: |
| `claude-fable-5` | Anthropic | Anthropic /v1/messages | ¥14 / ¥70 / ¥1.4 | **80.6%** |
| `claude-opus-4-8` | Anthropic | Anthropic /v1/messages | ¥2 / ¥10 / ¥0.2 | **94.4%** |
| `deepseek-v4-pro` | OpenAI | OpenAI Chat & Responses | ¥0.26 / ¥0.79 / ¥0.01 | **97.2%** |
| `glm-5.2` | OpenAI | OpenAI Chat & Responses | ¥0.27 / ¥0.86 / ¥0.05 | **97.3%** |
| `gpt-5.6-luna` | OpenAI | OpenAI Chat & Responses | ¥0.04 / ¥0.24 / ¥0 | **97.2%** |
| `gpt-5.6-sol` | OpenAI | OpenAI Chat & Responses | ¥0.5 / ¥3 / ¥0.05 | **98.6%** |
| `gpt-5.6-terra` | OpenAI | OpenAI Chat & Responses | ¥0.2 / ¥1.2 / ¥0.02 | **98.6%** |
| `kimi-k3` | OpenAI | OpenAI Chat & Responses | ¥0.54 / ¥2.7 / ¥0.05 | **97.5%** |

<!-- LIVE_PRICING_END -->

---

## Live Multimodal Route & Storyboard Cost Benchmarks

<!-- LIVE_BENCHMARKS_START -->

> Measured (UTC): `2026-12-28T03:44:51.162Z` · Live Multimodal Route Probes: **7/7 PASS** · Reproduce via `npm run benchmark`.

### Live 7-Endpoint Multimodal Route Verification (Zero-Auth Reproducible)

| Multimodal Lane | Method & Endpoint | Expected | Observed | Median RTT | Result |
| --- | --- | :---: | :---: | :---: | :---: |
| **Edge Health** | `GET /health` | `200` | `200` | 666 ms | **PASS** |
| **Public Pricing JSON** | `GET /api/v1/pricing/public` | `200` | `200` | 313 ms | **PASS** |
| **Image Generation** | `POST /v1/images/generations` | `401` | `401` | 297 ms | **PASS** |
| **Async Video Estimate** | `POST /v1/videos/estimate` | `401` | `401` | 285 ms | **PASS** |
| **Async Video Submit** | `POST /v1/videos` | `401` | `401` | 317 ms | **PASS** |
| **Async Music (Suno/FlowMusic)** | `POST /v1/music/generations` | `401` | `401` | 279 ms | **PASS** |
| **Async 3D Mesh (Tripo/Hitem3D)** | `POST /v1/3d/generations` | `401` | `401` | 289 ms | **PASS** |

### 10-Episode Short-Drama Storyboard Orchestration Cost (5M Input + 1M Output + 20M Cached Bible)

| Storyboard LLM | No-Cache Cost (CNY) | With Prompt Cache (CNY) | Cache Savings | Savings vs Official |
| --- | :---: | :---: | :---: | :---: |
| `claude-fable-5` | ¥420 | **¥168** | **-60%** | **80.56%** |
| `claude-opus-4-8` | ¥60 | **¥24** | **-60%** | **94.44%** |
| `deepseek-v4-pro` | ¥7.29 | **¥2.29** | **-68.59%** | **97.22%** |
| `glm-5.2` | ¥7.61 | **¥3.21** | **-57.82%** | **97.28%** |
| `gpt-5.6-luna` | ¥1.24 | **¥0.44** | **-64.52%** | **97.22%** |
| `gpt-5.6-sol` | ¥15.5 | **¥6.5** | **-58.06%** | **98.61%** |
| `gpt-5.6-terra` | ¥6.2 | **¥2.6** | **-58.06%** | **98.61%** |
| `kimi-k3` | ¥16.2 | **¥6.4** | **-60.49%** | **97.5%** |

<!-- LIVE_BENCHMARKS_END -->

> Live Benchmark Page: [benchmarks/](https://athrunchen.github.io/multimodal-ai-workflow-playbook/benchmarks/) · Machine-readable JSON: [live-benchmarks.json](https://athrunchen.github.io/multimodal-ai-workflow-playbook/data/live-benchmarks.json)

---

## Multimodal Pipeline Architecture Patterns

### 1. Image Generation & Editing (Sync + Async)
- **Sync OpenAI-compatible**: `POST https://api.ainestracloud.com/v1/images/generations` & `/v1/images/edits` for rapid previewing and ComfyUI `IMAGE` tensors ([Image Docs](https://docs.ainestracloud.com/images/overview/?utm_source=github&utm_medium=oss&utm_campaign=multimodal-ai-workflow-playbook)).
- **Batch Storyboards**: Persist a deterministic SHA-256 prompt manifest locally so interrupted runs skip completed panels and never pay twice ([Nano Banana 3 vs GPT Image 2.6 comparison](https://ainestracloud.com/compare/nano-banana-3-vs-gpt-image-2-6/?utm_source=github&utm_medium=oss&utm_campaign=multimodal-ai-workflow-playbook)).

### 2. Async Video Generation with Pre-Flight Cost Estimation
- **Step 1 — Quote**: `POST https://api.ainestracloud.com/v1/videos/estimate` validates model, duration, resolution, and aspect ratio before incurring spend ([Video Docs](https://docs.ainestracloud.com/videos/overview/?utm_source=github&utm_medium=oss&utm_campaign=multimodal-ai-workflow-playbook)).
- **Step 2 — Submit & Persist**: `POST https://api.ainestracloud.com/v1/videos` and immediately save the returned `id` to disk before polling.
- **Step 3 — Capped Backoff Polling**: Poll `GET /v1/videos/{id}` starting at `4s` with `1.6x` backoff capped at `20s` until `completed` or terminal error (model comparisons: [Seedance 2.5 vs Veo 3.1](https://ainestracloud.com/compare/seedance-2-5-vs-veo-3-1/?utm_source=github&utm_medium=oss&utm_campaign=multimodal-ai-workflow-playbook) · [Seedance 2.5 vs Kling 4](https://ainestracloud.com/compare/seedance-2-5-vs-kling-4/?utm_source=github&utm_medium=oss&utm_campaign=multimodal-ai-workflow-playbook)).

### 3. AI Music & 3D Asset Generation
- **Music**: Pair LLM structured lyric/BPM/mood specs with async soundtrack rendering ([Music Docs](https://docs.ainestracloud.com/music/overview/?utm_source=github&utm_medium=oss&utm_campaign=multimodal-ai-workflow-playbook)).
- **3D**: Generate neutral-background orthographic concept art first, then feed into Image-to-3D for clean GLB topology ([3D Docs](https://docs.ainestracloud.com/threed/overview/?utm_source=github&utm_medium=oss&utm_campaign=multimodal-ai-workflow-playbook)).

---

## Aspect-Ratio & Resolution Reference

| Channel | Aspect Ratio | Keyframe Image Size | Recommended Toolchain |
| --- | :---: | :---: | --- |
| YouTube / Landscape Film | `16:9` | `1536x1024` | [comfyui-ainestra-nodes](https://github.com/AthrunChen/comfyui-ainestra-nodes) · [hyperframes-ai-assets](https://github.com/AthrunChen/hyperframes-ai-assets) |
| TikTok / Reels / Short Drama | `9:16` | `1024x1536` | [toonflow-media-bridge](https://github.com/AthrunChen/toonflow-media-bridge) · [storyboard-asset-kit](https://github.com/AthrunChen/storyboard-asset-kit) |
| Editorial / Social Cover | `3:4` | `1024x1536` | [ainestra-multimodal-mcp](https://github.com/AthrunChen/ainestra-multimodal-mcp) (`v1.4.0`, [Official MCP Registry](https://registry.modelcontextprotocol.io/v0.1/servers?search=AthrunChen) & [Glama Rated A](https://glama.ai/mcp/servers/AthrunChen/ainestra-multimodal-mcp)) |
| Avatar / 3D Concept | `1:1` | `1024x1024` | [ainestra-cli](https://github.com/AthrunChen/ainestra-cli) |

---

## Live Official Ecosystem Integrations (24 Official Upstream Merges · 847.7K★)

- **[Official Global MCP Registry (5 Live)](https://registry.modelcontextprotocol.io/v0.1/servers?search=AthrunChen) + [ToolSDK MCP Registry (`#2480`/`#2489`)](https://github.com/toolsdk-ai/toolsdk-mcp-registry/pull/2480) + 5/5 Multi-Arch GHCR Docker**: `ainestra-multimodal-mcp v1.4.0` (SSRF-hardened, Rated A, 10 tools), `hyperframes-ai-assets v1.2.0` (listed on [Awesome Agent Skills](https://sagargupta.online/awesome-skills/?q=HyperFrames%20AI%20Assets)), `toonflow-media-bridge`, `prompt-cache-radar` & `mcp-tool-token-budget` — runnable via `npx`, `.mcpb`, or `docker run --rm -i ghcr.io/athrunchen/<repo>:latest`.
- **Native Upstream Integrations & Workflow Marketplaces**: Merged upstream in [Hermes Agent (276.7K★, `hermes plugins install ainestra`)](https://github.com/NousResearch/hermes-agent/pull/177076), [Claw Code (194K★)](https://github.com/ultraworkers/claw-code/pull/4120), [MoneyPrinterTurbo (150.9K★)](https://github.com/harry0703/MoneyPrinterTurbo/pull/2003), [gpt4free (67.3K★)](https://github.com/xtekky/gpt4free/pull/3702), [Chinese Indie Dev (63K★)](https://github.com/1c7/chinese-independent-developer/pull/2729), [Fabric (45K★)](https://github.com/danielmiessler/Fabric/pull/2497), [ComfyUI-Manager (17.2K★)](https://github.com/Comfy-Org/ComfyUI-Manager/pull/3804), [ModelScope FunClip (6.7K★)](https://github.com/modelscope/FunClip/pull/281), [OpenConnector (6.5K★, 10 async multimodal actions)](https://github.com/oomol-lab/open-connector/pull/1227), [DeepChat](https://github.com/ThinkInAIXYZ/deepchat/pull/2793), and **BOTH Official Dify Marketplace plugins** ([`athrunchen/ainestra v1.2.0`](https://marketplace.dify.ai/plugins/athrunchen/ainestra) + [`athrunchen/ainestra_multimodal`](https://marketplace.dify.ai/plugins/athrunchen/ainestra_multimodal)) — plus 1-click pipelines in [ComfyUI `v1.1.1`](https://github.com/AthrunChen/comfyui-ainestra-nodes), [n8n `v1.1.0`](https://github.com/AthrunChen/n8n-nodes-ainestra), [SillyTavern `v1.0.0`](https://github.com/AthrunChen/sillytavern-ainestra-cloud), real-time voice/multimodal PR [Pipecat (`#7728`)](https://github.com/pipecat-ai/pipecat/pull/7728), and full catalog on [ainestracloud.com/ecosystem/](https://ainestracloud.com/ecosystem/?utm_source=github&utm_medium=oss&utm_campaign=multimodal-ai-workflow-playbook).

---

## Build & Verify Locally

```bash
git clone https://github.com/AthrunChen/multimodal-ai-workflow-playbook.git
cd multimodal-ai-workflow-playbook
npm test          # Deterministic offline unit tests
npm run refresh   # Pull latest public pricing & rebuild Markdown + dist/ Pages mirror
```

---

## Sister Flagship Handbook

- [ai-api-pricing-and-coding-agent-handbook](https://github.com/AthrunChen/ai-api-pricing-and-coding-agent-handbook) — Live AI API pricing & Coding Agent troubleshooting ([Live Mirror](https://athrunchen.github.io/ai-api-pricing-and-coding-agent-handbook/))
- [AthrunChen OSS Hub](https://github.com/AthrunChen)
