# 多模态 AI API 实战工作流手册（生图 · 视频 · 音乐 · 3D 中文版）

> **在线网页版**：[https://athrunchen.github.io/multimodal-ai-workflow-playbook/zh/](https://athrunchen.github.io/multimodal-ai-workflow-playbook/zh/)  
> **官方多模态文档**：[生图文档](https://docs.ainestracloud.com/images/overview/?utm_source=github&utm_medium=oss&utm_campaign=multimodal-ai-workflow-playbook) · [视频文档](https://docs.ainestracloud.com/videos/overview/?utm_source=github&utm_medium=oss&utm_campaign=multimodal-ai-workflow-playbook) · [音乐文档](https://docs.ainestracloud.com/music/overview/?utm_source=github&utm_medium=oss&utm_campaign=multimodal-ai-workflow-playbook) · [3D 文档](https://docs.ainestracloud.com/threed/overview/?utm_source=github&utm_medium=oss&utm_campaign=multimodal-ai-workflow-playbook)

---

## 一、编剧与分镜提示词模型实时公开报价

<!-- LIVE_PRICING_START -->

> 公开目录更新时间：`2026-12-24T16:06:46.922126754Z`（数据来自无鉴权接口 `https://api.ainestracloud.com/api/v1/pricing/public`，共 8 款核心编排模型）。

| 规划/编剧模型 | 厂商 | 协议 | 公开网关价 (CNY/1M 进/出/缓读) | 相对官价节省 |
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

## 二、异步视频与批量分镜防重复扣费三步法

1. **先估价再提交**：先调用 `POST /v1/videos/estimate` 验证参数和预估费用，避免画幅/分辨率填错导致无效消耗。
2. **先落盘 task_id 再轮询**：`POST /v1/videos` 返回任务 ID 后立即写入本地 `manifest.json`，再按 4s 起步、1.6 倍指数退避、上限 20s 轮询 `GET /v1/videos/{id}`。
3. **工具链开箱即用**：
   - ComfyUI 用户直接克隆 [`AthrunChen/comfyui-ainestra-nodes`](https://github.com/AthrunChen/comfyui-ainestra-nodes)；
   - AI 短剧创作者直跑 `npx -y github:AthrunChen/toonflow-media-bridge`；
   - Agent 开发者直连 [全球官方 MCP Registry（5 项在架）](https://registry.modelcontextprotocol.io/v0.1/servers?search=AthrunChen)、[Glama A 级 `ainestra-multimodal-mcp v1.3.0`](https://glama.ai/mcp/servers/AthrunChen/ainestra-multimodal-mcp) 或一行容器直跑 `docker run --rm -i ghcr.io/athrunchen/ainestra-multimodal-mcp:latest`（5/5 多架构 GHCR 镜像全覆盖）；
   - Dify、DeepChat 与精选目录（8 项官方合入）：在 [Dify 官方插件市场](https://marketplace.dify.ai/plugins/athrunchen/ainestra) 安装 `athrunchen/ainestra`，在 [DeepChat](https://github.com/ThinkInAIXYZ/deepchat/pull/2793) 直选原生供应商，或在 [Awesome Agent Skills](https://sagargupta.online/awesome-skills/?q=HyperFrames%20AI%20Assets) 安装 `HyperFrames AI Assets` 技能。
