# Multimodal AI API Workflow Playbook (Image · Video · Music · 3D)

[![License: MIT](https://img.shields.io/badge/License-MIT-blue.svg)](./LICENSE)
[![Live Web Mirror](https://img.shields.io/badge/GitHub%20Pages-Live%20Playbook-7c3aed)](https://athrunchen.github.io/multimodal-ai-workflow-playbook/)

> **Live Web Mirror (EN + ZH)**: [https://athrunchen.github.io/multimodal-ai-workflow-playbook/](https://athrunchen.github.io/multimodal-ai-workflow-playbook/)  
> **中文实战版**：[docs/zh-playbook.md](./docs/zh-playbook.md) · [中文在线镜像页](https://athrunchen.github.io/multimodal-ai-workflow-playbook/zh/)

An open-source, daily-refreshed multimodal engineering handbook for creators, ComfyUI builders, AI short-drama pipelines, and agent developers running **Text + Image + Async Video + Music + 3D** behind a single [Ainestra Cloud](https://ainestracloud.com/?utm_source=github&utm_medium=oss&utm_campaign=multimodal-ai-workflow-playbook) API key.

---

## Live Public Prompt-Orchestration Model Pricing

<!-- LIVE_PRICING_START -->

> Public catalog updated: `2026-12-24T16:06:46.922126754Z` (from unauthenticated `https://api.ainestracloud.com/api/v1/pricing/public`, 8 orchestration models).

| Prompt / Storyboard Model | Vendor | Protocol | Public Gateway (CNY/1M In/Out/Cache) | Savings |
| --- | --- | --- | :---: | :---: |
| `claude-fable-5` | Anthropic | Anthropic / OpenAI | ¥14 / ¥70 / ¥1.4 | **80.6%** |
| `claude-opus-4-8` | Anthropic | Anthropic / OpenAI | ¥2 / ¥10 / ¥0.2 | **94.4%** |
| `deepseek-v4-pro` | OpenAI | OpenAI Chat & Responses | ¥0.26 / ¥0.79 / ¥0.01 | **97.2%** |
| `glm-5.2` | OpenAI | OpenAI Chat & Responses | ¥0.27 / ¥0.86 / ¥0.05 | **97.3%** |
| `gpt-5.6-luna` | OpenAI | OpenAI Chat & Responses | ¥0.04 / ¥0.24 / ¥0 | **97.2%** |
| `gpt-5.6-sol` | OpenAI | OpenAI Chat & Responses | ¥0.5 / ¥3 / ¥0.05 | **98.6%** |
| `gpt-5.6-terra` | OpenAI | OpenAI Chat & Responses | ¥0.2 / ¥1.2 / ¥0.02 | **98.6%** |
| `kimi-k3` | OpenAI | OpenAI Chat & Responses | ¥0.54 / ¥2.7 / ¥0.05 | **97.5%** |

<!-- LIVE_PRICING_END -->

---

## Multimodal Pipeline Architecture Patterns

### 1. Image Generation & Editing (Sync + Async)
- **Sync OpenAI-compatible**: `POST https://api.ainestracloud.com/v1/images/generations` & `/v1/images/edits` for rapid previewing and ComfyUI `IMAGE` tensors ([Image Docs](https://docs.ainestracloud.com/images/overview/?utm_source=github&utm_medium=oss&utm_campaign=multimodal-ai-workflow-playbook)).
- **Batch Storyboards**: Persist a deterministic SHA-256 prompt manifest locally so interrupted runs skip completed panels and never pay twice.

### 2. Async Video Generation with Pre-Flight Cost Estimation
- **Step 1 — Quote**: `POST https://api.ainestracloud.com/v1/videos/estimate` validates model, duration, resolution, and aspect ratio before incurring spend ([Video Docs](https://docs.ainestracloud.com/videos/overview/?utm_source=github&utm_medium=oss&utm_campaign=multimodal-ai-workflow-playbook)).
- **Step 2 — Submit & Persist**: `POST https://api.ainestracloud.com/v1/videos` and immediately save the returned `id` to disk before polling.
- **Step 3 — Capped Backoff Polling**: Poll `GET /v1/videos/{id}` starting at `4s` with `1.6x` backoff capped at `20s` until `completed` or terminal error.

### 3. AI Music & 3D Asset Generation
- **Music**: Pair LLM structured lyric/BPM/mood specs with async soundtrack rendering ([Music Docs](https://docs.ainestracloud.com/music/overview/?utm_source=github&utm_medium=oss&utm_campaign=multimodal-ai-workflow-playbook)).
- **3D**: Generate neutral-background orthographic concept art first, then feed into Image-to-3D for clean GLB topology ([3D Docs](https://docs.ainestracloud.com/threed/overview/?utm_source=github&utm_medium=oss&utm_campaign=multimodal-ai-workflow-playbook)).

---

## Aspect-Ratio & Resolution Reference

| Channel | Aspect Ratio | Keyframe Image Size | Recommended Toolchain |
| --- | :---: | :---: | --- |
| YouTube / Landscape Film | `16:9` | `1536x1024` | [comfyui-ainestra-nodes](https://github.com/AthrunChen/comfyui-ainestra-nodes) · [hyperframes-ai-assets](https://github.com/AthrunChen/hyperframes-ai-assets) |
| TikTok / Reels / Short Drama | `9:16` | `1024x1536` | [toonflow-media-bridge](https://github.com/AthrunChen/toonflow-media-bridge) · [storyboard-asset-kit](https://github.com/AthrunChen/storyboard-asset-kit) |
| Editorial / Social Cover | `3:4` | `1024x1536` | [ainestra-multimodal-mcp](https://github.com/AthrunChen/ainestra-multimodal-mcp) (`v1.3.0`, [Official MCP Registry](https://registry.modelcontextprotocol.io/v0.1/servers?search=AthrunChen) & [Glama Rated A](https://glama.ai/mcp/servers/AthrunChen/ainestra-multimodal-mcp)) |
| Avatar / 3D Concept | `1:1` | `1024x1024` | [ainestra-cli](https://github.com/AthrunChen/ainestra-cli) |

---

## Live Official Ecosystem Integrations

- **[Official Global MCP Registry (5 Live)](https://registry.modelcontextprotocol.io/v0.1/servers?search=AthrunChen) + [5/5 Glama](https://glama.ai/mcp/servers/AthrunChen/ainestra-multimodal-mcp) + 5/5 Multi-Arch GHCR Docker Images**: `ainestra-multimodal-mcp v1.3.0` (Rated A, 10 tools), `hyperframes-ai-assets` (listed on [Awesome Agent Skills](https://sagargupta.online/awesome-skills/?q=HyperFrames%20AI%20Assets)), `toonflow-media-bridge`, `prompt-cache-radar` & `mcp-tool-token-budget` — runnable via `npx`, `.mcpb`, or `docker run --rm -i ghcr.io/athrunchen/<repo>:latest`.
- **[Official Dify Marketplace Plugin](https://marketplace.dify.ai/plugins/athrunchen/ainestra)** & **8 Official Upstream Merges**: Install `athrunchen/ainestra` inside Dify, select Ainestra Cloud natively in [DeepChat](https://github.com/ThinkInAIXYZ/deepchat/pull/2793), or browse live listings on [TensorBlock MCP Index](https://www.tensorblock.co/mcp/servers/github-athrunchen-ainestra-multimodal-mcp-dd400d14) & [Awesome MCP Servers](https://sagargupta.online/awesome-mcp-servers/).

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
