# clash-ruleset

个人自用的多端代理分流规则集（覆盖美国 / 日本 / 新加坡 / 台湾四地节点），统一维护 Clash Verge、Clash Mi 与 Shadowrocket 规则。

## 规则文件

| 文件 | 适用客户端 | Raw 订阅地址 |
| :--- | :--- | :--- |
| `ClashRules.js` | macOS Clash Verge（JS 脚本覆写） | `https://raw.githubusercontent.com/mochi-zx/clash-ruleset/main/ClashRules.js` |
| `ClashRules.yaml` | macOS Clash Verge（YAML 覆写） | `https://raw.githubusercontent.com/mochi-zx/clash-ruleset/main/ClashRules.yaml` |
| `ClashMiRules.js` | iOS Clash Mi（纯 ES5 轻量 JS 覆写） | `https://raw.githubusercontent.com/mochi-zx/clash-ruleset/main/ClashMiRules.js` |
| `ShadowrocketRules.conf` | iOS Shadowrocket | `https://raw.githubusercontent.com/mochi-zx/clash-ruleset/main/ShadowrocketRules.conf` |

## 分流策略概览

- **`自动选择`**：美 / 日 / 新 / 台四地自动测速择优（`≤1x` 常规优先、`>1x` 高倍隐藏兜底；`Global` / `proxy` / 兜底默认）
- **`美国纯净`**：优先 `>1x` 高倍/家宽节点（超时红线 `1000ms`，小火箭 `1s`），超时或不可用时自动切至美国常规节点兜底；仅保留 Claude 与 Gemini / Antigravity 相关服务（含桌面端进程与核心域名）
- **`美国节点`**：优先 `≤1x` 常规美国节点、高倍节点自动兜底；供 OpenAI / Codex、Meta / Muse、X / Twitter / Grok、Cursor、多模型工作台其余流量、Apple Intelligence 与美区 Apple 官网/登录、Google 全系常规服务（不含 YouTube）、Instagram / Facebook、美区流媒体与 PayPal 等美区服务
- **`日新节点`**：`≤1x` 常规日新节点优先、`>1x` 高倍隐藏兜底，供 Copilot、Perplexity、OpenRouter、GitHub、Notion、Telegram、YouTube 等低延迟服务
- **`台湾节点`**：`≤1x` 常规台湾节点优先、`>1x` 高倍隐藏兜底，独立地区分组，可按需手动切换
- **`DIRECT`**：局域网 / 私网、公司内网（桌面端）、微信、Apple 其余基础服务（App Store / iCloud / 系统更新）、国内域名与 IP

## 端侧说明

- **Clash Verge（`ClashRules.js` / `ClashRules.yaml`）**：包含 Mac 桌面 AI 客户端进程分流与公司内网直连策略。
- **Clash Mi（`ClashMiRules.js`）**：纯 ES5 语法，已移除巨型明文规则集以适配 iOS Network Extension 50 MB 内存限制，内置 iOS TUN/DNS 配置与多机场空地区组自动兜底。
- **Shadowrocket（`ShadowrocketRules.conf`）**：iOS 小火箭专用分流配置，与上述四地分流策略保持一致。
