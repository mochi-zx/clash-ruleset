# clash-ruleset

个人自用的多端代理分流规则集（覆盖美国 / 日本 / 新加坡 / 台湾四地节点），统一维护 Clash Verge、Clash Mi 与 Shadowrocket 规则。

## 规则文件

| 文件 | 适用客户端 | Raw 订阅地址 |
| :--- | :--- | :--- |
| `ClashRules.js` | Clash Verge（JS 脚本覆写） | `https://raw.githubusercontent.com/mochi-zx/clash-ruleset/main/ClashRules.js` |
| `ClashRules.yaml` | Clash Verge（YAML 覆写） | `https://raw.githubusercontent.com/mochi-zx/clash-ruleset/main/ClashRules.yaml` |
| `ClashMiRules.js` | iOS Clash Mi（纯 ES5 JS 覆写） | `https://cdn.jsdelivr.net/gh/mochi-zx/clash-ruleset@main/ClashMiRules.js` |
| `ShadowrocketRules.conf` | iOS Shadowrocket | `https://raw.githubusercontent.com/mochi-zx/clash-ruleset/main/ShadowrocketRules.conf` |

## 分流策略概览

- **`自动选择`**：美 / 日 / 新 / 台四地自动测速择优（`Global` / `proxy` / 兜底默认）
- **`美国节点`**：核心 AI（OpenAI / Claude / Gemini / Antigravity / Grok / Meta / Cursor）、X / Twitter、Google 全系（不含 YouTube）、Apple Intelligence 与美区 Apple 官网/登录、美区流媒体
- **`日新节点`**：Copilot、Perplexity、OpenRouter、GitHub、Notion、Telegram、YouTube 等低延迟服务
- **`台湾节点`**：独立地区分组，可按需手动切换
- **`DIRECT`**：局域网 / 私网、公司内网、微信、Apple 其余基础服务（App Store / iCloud / 系统更新）、国内域名与 IP
