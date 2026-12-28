# 多模态 AI API 实战工作流手册（生图 · 视频 · 音乐 · 3D 中文版）

> **在线网页版**：[https://athrunchen.github.io/multimodal-ai-workflow-playbook/zh/](https://athrunchen.github.io/multimodal-ai-workflow-playbook/zh/)  
> **官方多模态文档**：[生图文档](https://docs.ainestracloud.com/images/overview/?utm_source=github&utm_medium=oss&utm_campaign=multimodal-ai-workflow-playbook) · [视频文档](https://docs.ainestracloud.com/videos/overview/?utm_source=github&utm_medium=oss&utm_campaign=multimodal-ai-workflow-playbook) · [音乐文档](https://docs.ainestracloud.com/music/overview/?utm_source=github&utm_medium=oss&utm_campaign=multimodal-ai-workflow-playbook) · [3D 文档](https://docs.ainestracloud.com/threed/overview/?utm_source=github&utm_medium=oss&utm_campaign=multimodal-ai-workflow-playbook)  
> **多模态模型横评**：[Seedance 2.5 vs Veo 3.1](https://ainestracloud.com/zh-hans/compare/seedance-2-5-vs-veo-3-1/?utm_source=github&utm_medium=oss&utm_campaign=multimodal-ai-workflow-playbook) · [Seedance 2.5 vs Kling 4](https://ainestracloud.com/zh-hans/compare/seedance-2-5-vs-kling-4/?utm_source=github&utm_medium=oss&utm_campaign=multimodal-ai-workflow-playbook) · [Nano Banana 3 vs GPT Image 2.6](https://ainestracloud.com/zh-hans/compare/nano-banana-3-vs-gpt-image-2-6/?utm_source=github&utm_medium=oss&utm_campaign=multimodal-ai-workflow-playbook)

---

## 一、编剧与分镜提示词模型实时公开报价

<!-- LIVE_PRICING_START -->

> 公开目录更新时间：`2026-12-26T07:56:05.931925447Z`（数据来自无鉴权接口 `https://api.ainestracloud.com/api/v1/pricing/public`，共 8 款核心编排模型）。

| 规划/编剧模型 | 厂商 | 协议 | 公开网关价 (CNY/1M 进/出/缓读) | 相对官价节省 |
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

## 一（续）、多模态 7 端点路由与短剧编排缓存成本实测

<!-- LIVE_BENCHMARKS_START -->

> 实测时间（UTC）：`2026-12-28T03:44:51.162Z`｜多模态路由探活：**7/7 PASS**｜复现命令：`npm run benchmark`。

### 多模态 7 端点实时路由验证（零凭据可复现）

| 模态通道 | 方法与路径 | 预期 | 实测 | 中位 RTT | 结果 |
| --- | --- | :---: | :---: | :---: | :---: |
| **Edge Health** | `GET /health` | `200` | `200` | 666 ms | **PASS** |
| **Public Pricing JSON** | `GET /api/v1/pricing/public` | `200` | `200` | 313 ms | **PASS** |
| **Image Generation** | `POST /v1/images/generations` | `401` | `401` | 297 ms | **PASS** |
| **Async Video Estimate** | `POST /v1/videos/estimate` | `401` | `401` | 285 ms | **PASS** |
| **Async Video Submit** | `POST /v1/videos` | `401` | `401` | 317 ms | **PASS** |
| **Async Music (Suno/FlowMusic)** | `POST /v1/music/generations` | `401` | `401` | 279 ms | **PASS** |
| **Async 3D Mesh (Tripo/Hitem3D)** | `POST /v1/3d/generations` | `401` | `401` | 289 ms | **PASS** |

### 10 集短剧分镜编排成本基准（5M 新输入 + 1M 输出 + 20M 角色圣经缓存读）

| 编剧/分镜模型 | 无缓存成本 (CNY) | 开启 Prompt Cache (CNY) | 缓存额外节省 | 相对官价节省 |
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

> 在线基准页：[Live Benchmarks](https://athrunchen.github.io/multimodal-ai-workflow-playbook/benchmarks/) · 机器可读 JSON：[live-benchmarks.json](https://athrunchen.github.io/multimodal-ai-workflow-playbook/data/live-benchmarks.json)

---

## 二、异步视频与批量分镜防重复扣费三步法

1. **先估价再提交**：先调用 `POST /v1/videos/estimate` 验证参数和预估费用，避免画幅/分辨率填错导致无效消耗。
2. **先落盘 task_id 再轮询**：`POST /v1/videos` 返回任务 ID 后立即写入本地 `manifest.json`，再按 4s 起步、1.6 倍指数退避、上限 20s 轮询 `GET /v1/videos/{id}`。
3. **工具链开箱即用**：
   - ComfyUI 用户直接在官方 **ComfyUI-Manager（#3804 已合入）** 一键搜索安装 [`AthrunChen/comfyui-ainestra-nodes`（v1.1.1 安全加固版）](https://github.com/AthrunChen/comfyui-ainestra-nodes)；
   - AI 短剧创作者直跑 `npx -y github:AthrunChen/toonflow-media-bridge` 或在 [MoneyPrinterTurbo（150.9K★，#2003 已合入）](https://github.com/harry0703/MoneyPrinterTurbo/pull/2003) / [OpenConnector（6.5K★，#1227 已合入）](https://github.com/oomol-lab/open-connector/pull/1227) 直接调用；
   - Agent 开发者直连 [全球官方 MCP Registry（5 项在架）](https://registry.modelcontextprotocol.io/v0.1/servers?search=AthrunChen)、[Glama A 级 `ainestra-multimodal-mcp v1.4.0`](https://glama.ai/mcp/servers/AthrunChen/ainestra-multimodal-mcp)、[ToolSDK MCP Registry（#2480/#2489）](https://github.com/toolsdk-ai/toolsdk-mcp-registry/pull/2480) 或一行容器直跑 `docker run --rm -i ghcr.io/athrunchen/ainestra-multimodal-mcp:latest`（5/5 多架构 GHCR 镜像全覆盖）；
   - 官方生态与主流应用（24 项上游合入 · 847.7K★）：已合入 [Hermes Agent（276.7K★，#177076，`hermes plugins install ainestra`）](https://github.com/NousResearch/hermes-agent/pull/177076)、[Claw Code（194K★）](https://github.com/ultraworkers/claw-code/pull/4120)、[MoneyPrinterTurbo（150.9K★）](https://github.com/harry0703/MoneyPrinterTurbo/pull/2003)、[gpt4free（67.3K★）](https://github.com/xtekky/gpt4free/pull/3702)、[中国独立开发者（63K★）](https://github.com/1c7/chinese-independent-developer/pull/2729)、[Fabric（45K★）](https://github.com/danielmiessler/Fabric/pull/2497)、[ComfyUI-Manager（17.2K★）](https://github.com/Comfy-Org/ComfyUI-Manager/pull/3804)、[阿里魔搭 FunClip（6.7K★）](https://github.com/modelscope/FunClip/pull/281)、[OpenConnector（6.5K★）](https://github.com/oomol-lab/open-connector/pull/1227)、**Dify 官方市场双插件**（[`athrunchen/ainestra v1.2.0`](https://marketplace.dify.ai/plugins/athrunchen/ainestra) + [`athrunchen/ainestra_multimodal`](https://marketplace.dify.ai/plugins/athrunchen/ainestra_multimodal)）与 [DeepChat](https://github.com/ThinkInAIXYZ/deepchat/pull/2793)，配套 [SillyTavern 1.20+ 扩展 `v1.0.0`](https://github.com/AthrunChen/sillytavern-ainestra-cloud) 与 [Pipecat 实时语音/多模态 PR（#7728）](https://github.com/pipecat-ai/pipecat/pull/7728)，完整清单见 [Ainestra Cloud 生态中心](https://ainestracloud.com/zh-hans/ecosystem/?utm_source=github&utm_medium=oss&utm_campaign=multimodal-ai-workflow-playbook)。
