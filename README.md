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

- **`自动选择`**：美 / 日 / 新 / 台四地自动测速择优（`Global` / `proxy` / 兜底默认）
- **`美国节点`**：核心 AI（OpenAI / Claude / Gemini / Antigravity / Grok / Meta / Cursor）、X / Twitter、Google 全系（不含 YouTube）、Apple Intelligence 与美区 Apple 官网/登录、美区流媒体（优先 `>1x` 高倍/家宽节点，其余常规美国节点自动兜底）
- **`日新节点`**：Copilot、Perplexity、OpenRouter、GitHub、Notion、Telegram、YouTube 等低延迟服务
- **`台湾节点`**：独立地区分组，可按需手动切换
- **`DIRECT`**：局域网 / 私网、公司内网（桌面端）、微信、Apple 其余基础服务（App Store / iCloud / 系统更新）、国内域名与 IP

## 端侧说明

- **Clash Verge（`ClashRules.js` / `ClashRules.yaml`）**：包含 Mac 桌面 AI 客户端进程分流与公司内网直连策略。
- **Clash Mi（`ClashMiRules.js`）**：纯 ES5 语法，已移除巨型明文规则集以适配 iOS Network Extension 50 MB 内存限制，内置 iOS TUN/DNS 配置与多机场空地区组自动兜底。
- **Shadowrocket（`ShadowrocketRules.conf`）**：iOS 小火箭专用分流配置，与上述四地分流策略保持一致。
