function main(config, profileName) {
  // ===========================================================================
  // 1. 基础设置（纯 ES5，兼容 Mac Clash Verge 与 iOS Clash Mi）
  // ===========================================================================
  config["ipv6"] = false;
  config["unified-delay"] = true;
  config["tcp-concurrent"] = true;

  var existingProfile = config["profile"] || {};
  config["profile"] = {
    "store-selected": true,
    "store-fake-ip": true
  };
  for (var pk in existingProfile) {
    if (
      Object.prototype.hasOwnProperty.call(existingProfile, pk) &&
      pk !== "store-selected" &&
      pk !== "store-fake-ip"
    ) {
      config["profile"][pk] = existingProfile[pk];
    }
  }

  // ===========================================================================
  // 2. 规则集（Rule Providers，全部走 jsDelivr CDN 国内可直连）
  // ===========================================================================
  var LOYALSOLDIER = "https://cdn.jsdelivr.net/gh/Loyalsoldier/clash-rules@release";
  var BLACKMATRIX7 = "https://cdn.jsdelivr.net/gh/blackmatrix7/ios_rule_script@master/rule/Clash";

  function httpProvider(behavior, url, path) {
    return {
      "type": "http",
      "behavior": behavior,
      "url": url,
      "path": path,
      "interval": 86400
    };
  }

  config["rule-providers"] = {
    // 通用基础规则集
    "reject":   httpProvider("domain",    LOYALSOLDIER + "/reject.txt",              "./ruleset/reject.yaml"),
    "direct":   httpProvider("domain",    LOYALSOLDIER + "/direct.txt",              "./ruleset/direct.yaml"),
    "proxy":    httpProvider("domain",    LOYALSOLDIER + "/proxy.txt",               "./ruleset/proxy.yaml"),
    "Global":   httpProvider("classical", BLACKMATRIX7 + "/Global/Global.yaml",      "./ruleset/Global.yaml"),
    "ChinaMax": httpProvider("classical", BLACKMATRIX7 + "/ChinaMax/ChinaMax.yaml",  "./ruleset/ChinaMax.yaml"),
    "WeChat":   httpProvider("classical", BLACKMATRIX7 + "/WeChat/WeChat.yaml",      "./ruleset/WeChat.yaml"),

    // AI 与海外服务规则集
    "OpenAI":   httpProvider("classical", BLACKMATRIX7 + "/OpenAI/OpenAI.yaml",      "./ruleset/OpenAI.yaml"),
    "Claude":   httpProvider("classical", BLACKMATRIX7 + "/Claude/Claude.yaml",      "./ruleset/Claude.yaml"),
    "Gemini":   httpProvider("classical", BLACKMATRIX7 + "/Gemini/Gemini.yaml",      "./ruleset/Gemini.yaml"),
    "Google":   httpProvider("classical", BLACKMATRIX7 + "/Google/Google.yaml",      "./ruleset/Google.yaml"),
    "Copilot":  httpProvider("classical", BLACKMATRIX7 + "/Copilot/Copilot.yaml",    "./ruleset/Copilot.yaml"),
    "Twitter":  httpProvider("classical", BLACKMATRIX7 + "/Twitter/Twitter.yaml",    "./ruleset/Twitter.yaml"),
    "Telegram": httpProvider("classical", BLACKMATRIX7 + "/Telegram/Telegram.yaml",  "./ruleset/Telegram.yaml"),
    "YouTube":  httpProvider("classical", BLACKMATRIX7 + "/YouTube/YouTube.yaml",    "./ruleset/YouTube.yaml"),
    "GitHub":   httpProvider("classical", BLACKMATRIX7 + "/GitHub/GitHub.yaml",      "./ruleset/GitHub.yaml"),
    "Notion":   httpProvider("classical", BLACKMATRIX7 + "/Notion/Notion.yaml",      "./ruleset/Notion.yaml")
  };

  // ===========================================================================
  // 3. DNS 设置
  // ===========================================================================
  config["dns"] = {
    "enable": true,
    "ipv6": false,
    "enhanced-mode": "fake-ip",
    "fake-ip-range": "198.18.0.1/16",
    "use-system-hosts": true,
    "default-nameserver": [
      "223.5.5.5",
      "119.29.29.29"
    ],
    "nameserver": [
      "https://dns.alidns.com/dns-query",
      "https://doh.pub/dns-query"
    ],
    "proxy-server-nameserver": [
      "223.5.5.5",
      "119.29.29.29"
    ],
    "direct-nameserver": [
      "223.5.5.5",
      "119.29.29.29"
    ],
    "direct-nameserver-follow-policy": true,
    "nameserver-policy": {
      "vpn-jd.tendcloud.com": ["223.5.5.5", "119.29.29.29"],
      "+.tenddata.com": ["system"],
      "+.talkingdata.com": ["system"],
      "+.tendcloud.com": ["system"],
      "geosite:cn": [
        "https://dns.alidns.com/dns-query",
        "https://doh.pub/dns-query"
      ],
      "geosite:private": [
        "https://dns.alidns.com/dns-query",
        "https://doh.pub/dns-query"
      ],
      "geolocation-!cn": [
        "https://dns.google/dns-query",
        "https://cloudflare-dns.com/dns-query"
      ]
    },
    "fake-ip-filter": [
      "*.tenddata.com",
      "*.talkingdata.com",
      "*.tendcloud.com",
      "controlplane.tailscale.com",
      "+.lan",
      "+.local",
      "+.localhost",
      "time.*.com",
      "time.*.gov",
      "pool.ntp.org",
      "+.push.apple.com",
      "captive.apple.com",
      "mesu.apple.com",
      "swscan.apple.com"
    ]
  };

  // ===========================================================================
  // 4. 流量嗅探（Sniffer）
  // ===========================================================================
  config["sniffer"] = {
    "enable": true,
    "parse-pure-ip": true,
    "force-dns-mapping": true,
    "override-destination": true,
    "sniff": {
      "HTTP": { "ports": [80, "8080-8880"] },
      "TLS":  { "ports": [443, 8443] },
      "QUIC": { "ports": [443, 8443] }
    },
    "skip-domain": [
      "+.push.apple.com",
      "+.mijia.cloud",
      "+.tenddata.com",
      "+.talkingdata.com",
      "+.tendcloud.com"
    ]
  };

  // ===========================================================================
  // 5. 代理组（Proxy Groups：美国 / 日本 / 新加坡 / 台湾，含空组自动兜底）
  // ===========================================================================
  var rawProxies = Array.isArray(config["proxies"]) ? config["proxies"] : [];
  var allProxyNames = [];
  for (var i = 0; i < rawProxies.length; i++) {
    if (rawProxies[i] && rawProxies[i].name) {
      allProxyNames.push(rawProxies[i].name);
    }
  }

  function matchNodes(regex) {
    var matched = [];
    for (var j = 0; j < allProxyNames.length; j++) {
      if (regex.test(allProxyNames[j])) {
        matched.push(allProxyNames[j]);
      }
    }
    return matched;
  }

  function createUrlTestGroup(name, regex, filterStr) {
    var group = {
      "name": name,
      "type": "url-test",
      "url": "https://www.gstatic.com/generate_204",
      "interval": 300,
      "tolerance": 80,
      "lazy": true,
      "max-failed-times": 3,
      "expected-status": 204
    };

    if (allProxyNames.length > 0) {
      var matched = matchNodes(regex);
      // 某地区无节点时自动回退到全量节点，避免切换不同机场时因空组导致启动报错
      group["proxies"] = matched.length > 0 ? matched : allProxyNames.slice();
    } else {
      group["include-all"] = true;
      group["filter"] = filterStr;
    }

    return group;
  }

  var RE_AUTO = /(🇺🇸|🇯🇵|🇸🇬|🇹🇼|美国|美國|日本|新加坡|狮城|獅城|台湾|台灣|臺灣|United States|USA|Japan|Singapore|Taiwan|\b(US|JP|JPN|SG|SGP|TW|TWN)\b)/i;
  var RE_US   = /(🇺🇸|美国|美國|United States|USA|\bUS\b)/i;
  var RE_JPSG = /(🇯🇵|🇸🇬|日本|新加坡|狮城|獅城|Japan|Singapore|\b(JP|JPN|SG|SGP)\b)/i;
  var RE_TW   = /(🇹🇼|台湾|台灣|臺灣|Taiwan|台北|臺北|Taipei|高雄|Kaohsiung|\b(TW|TWN)\b)/i;

  var STR_AUTO = "(?i)(🇺🇸|🇯🇵|🇸🇬|🇹🇼|美国|美國|日本|新加坡|狮城|獅城|台湾|台灣|臺灣|United States|USA|Japan|Singapore|Taiwan|\\b(US|JP|JPN|SG|SGP|TW|TWN)\\b)";
  var STR_US   = "(?i)(🇺🇸|美国|美國|United States|USA|\\bUS\\b)";
  var STR_JPSG = "(?i)(🇯🇵|🇸🇬|日本|新加坡|狮城|獅城|Japan|Singapore|\\b(JP|JPN|SG|SGP)\\b)";
  var STR_TW   = "(?i)(🇹🇼|台湾|台灣|臺灣|Taiwan|台北|臺北|Taipei|高雄|Kaohsiung|\\b(TW|TWN)\\b)";

  config["proxy-groups"] = [
    {
      "name": "Proxy",
      "type": "select",
      "proxies": ["自动选择", "美国节点", "日新节点", "台湾节点", "DIRECT"]
    },
    createUrlTestGroup("自动选择", RE_AUTO, STR_AUTO),
    createUrlTestGroup("美国节点", RE_US,   STR_US),
    createUrlTestGroup("日新节点", RE_JPSG, STR_JPSG),
    createUrlTestGroup("台湾节点", RE_TW,   STR_TW)
  ];

  // ===========================================================================
  // 6. 分流规则（按优先级从高到低排列）
  // ===========================================================================
  config["rules"] = [
    // -------------------------------------------------------------------------
    // 6.1 本地私网、公司内网与微信 -> DIRECT（最高优先级）
    // -------------------------------------------------------------------------
    // Private / LAN
    "DOMAIN-SUFFIX,lan,DIRECT",
    "DOMAIN-SUFFIX,local,DIRECT",
    "DOMAIN-SUFFIX,localhost,DIRECT",
    "IP-CIDR,127.0.0.0/8,DIRECT,no-resolve",
    "IP-CIDR,10.0.0.0/8,DIRECT,no-resolve",
    "IP-CIDR,172.16.0.0/12,DIRECT,no-resolve",
    "IP-CIDR,192.168.0.0/16,DIRECT,no-resolve",

    // 公司内网（TalkingData / TendCloud）
    "DOMAIN-SUFFIX,tenddata.com,DIRECT",
    "DOMAIN-SUFFIX,talkingdata.com,DIRECT",
    "DOMAIN-SUFFIX,tendcloud.com,DIRECT",
    "DOMAIN-KEYWORD,tenddata,DIRECT",
    "DOMAIN-KEYWORD,talkingdata,DIRECT",
    "DOMAIN-KEYWORD,tendcloud,DIRECT",

    // 微信
    "RULE-SET,WeChat,DIRECT",
    "PROCESS-NAME,WeChat,DIRECT",
    "PROCESS-NAME,WeChatAppEx,DIRECT",
    "PROCESS-NAME,WeChatAppEx Helper,DIRECT",

    // -------------------------------------------------------------------------
    // 6.2 Apple 分流（置于 GEOSITE,CN 之前，避免被国内规则截流）
    // -------------------------------------------------------------------------
    // Apple Intelligence -> 美国节点
    "DOMAIN,apple-relay.apple.com,美国节点",
    "DOMAIN,apple-relay.cloudflare.com,美国节点",
    "DOMAIN,apple-relay.fastly-edge.com,美国节点",
    "DOMAIN,cp4.cloudflare.com,美国节点",
    "DOMAIN,guzzoni.apple.com,美国节点",
    "DOMAIN,gspe1-ssl.ls.apple.com,美国节点",
    "DOMAIN-SUFFIX,smoot.apple.com,美国节点",
    "DOMAIN-SUFFIX,apple-dns.net,美国节点",

    // 美区 Apple 官网商城 / 礼品卡购买 / Apple ID 登录 -> 美国节点
    "DOMAIN,www.apple.com,美国节点",
    "DOMAIN-SUFFIX,store.apple.com,美国节点",
    "DOMAIN-SUFFIX,payments.apple.com,美国节点",
    "DOMAIN,appleid.apple.com,美国节点",
    "DOMAIN,idmsa.apple.com,美国节点",
    "DOMAIN,gsa.apple.com,美国节点",

    // Apple 其余基础服务（App Store / iCloud / 系统更新） -> DIRECT
    "DOMAIN-SUFFIX,apple.com,DIRECT",

    // -------------------------------------------------------------------------
    // 6.3 国内域名直连 -> DIRECT
    // -------------------------------------------------------------------------
    "GEOSITE,CN,DIRECT",

    // -------------------------------------------------------------------------
    // 6.4 海外 AI 桌面端与 CLI 进程 -> 美国节点
    // -------------------------------------------------------------------------
    // OpenAI / Codex / CodexBar
    "PROCESS-NAME,ChatGPT,美国节点",
    "PROCESS-NAME,Codex,美国节点",
    "PROCESS-NAME,codex,美国节点",
    "PROCESS-NAME,codex app-server,美国节点",
    "PROCESS-NAME,CodexBar,美国节点",
    "PROCESS-NAME,CodexBarWidget,美国节点",

    // Anthropic / Claude
    "PROCESS-NAME,Claude,美国节点",
    "PROCESS-NAME,Claude Helper,美国节点",
    "PROCESS-NAME,claude,美国节点",

    // Google / Antigravity
    "PROCESS-NAME,Antigravity,美国节点",
    "PROCESS-NAME,Antigravity Helper,美国节点",
    "PROCESS-NAME,antigravity,美国节点",
    "PROCESS-NAME,language_server,美国节点",

    // Meta / Muse
    "PROCESS-NAME,Muse,美国节点",

    // xAI / Grok Bot & CLI
    "PROCESS-NAME,Grok Bot,美国节点",
    "PROCESS-NAME,Grok Bot Helper,美国节点",
    "PROCESS-NAME,grok,美国节点",

    // 多模型工作台（Paseo / Orca）
    "PROCESS-NAME,Paseo,美国节点",
    "PROCESS-NAME,Paseo Helper,美国节点",
    "PROCESS-NAME,Orca,美国节点",
    "PROCESS-NAME,Orca Helper,美国节点",
    "PROCESS-NAME,orca-sidecar,美国节点",
    "PROCESS-NAME,orca-provider-exec,美国节点",

    // -------------------------------------------------------------------------
    // 6.5 核心 AI 与美区风控服务 -> 美国节点
    // -------------------------------------------------------------------------
    // OpenAI / ChatGPT / Sora
    "RULE-SET,OpenAI,美国节点",
    "DOMAIN-SUFFIX,openai.com,美国节点",
    "DOMAIN-SUFFIX,chatgpt.com,美国节点",
    "DOMAIN-SUFFIX,chat.com,美国节点",
    "DOMAIN-SUFFIX,sora.com,美国节点",
    "DOMAIN-SUFFIX,livekit.cloud,美国节点",
    "DOMAIN-SUFFIX,oaistatic.com,美国节点",
    "DOMAIN-SUFFIX,oaiusercontent.com,美国节点",

    // Anthropic / Claude
    "RULE-SET,Claude,美国节点",
    "DOMAIN-SUFFIX,anthropic.com,美国节点",
    "DOMAIN-SUFFIX,claude.ai,美国节点",
    "DOMAIN-SUFFIX,claude.com,美国节点",
    "DOMAIN-KEYWORD,anthropic,美国节点",

    // Google AI / Gemini / Antigravity
    "RULE-SET,Gemini,美国节点",
    "DOMAIN-SUFFIX,antigravity.google,美国节点",
    "DOMAIN-SUFFIX,antigravity-unleash.goog,美国节点",
    "DOMAIN-KEYWORD,antigravity,美国节点",
    "DOMAIN-SUFFIX,cloudcode-pa.googleapis.com,美国节点",
    "DOMAIN-SUFFIX,daily-cloudcode-pa.googleapis.com,美国节点",
    "DOMAIN-SUFFIX,autopush-cloudcode-pa.googleapis.com,美国节点",
    "DOMAIN-SUFFIX,gemini.google.com,美国节点",
    "DOMAIN,aistudio.google.com,美国节点",
    "DOMAIN,ai.google.dev,美国节点",
    "DOMAIN,bard.google.com,美国节点",
    "DOMAIN,alkalicore-pa.clients6.google.com,美国节点",
    "DOMAIN,alkalimakersuite-pa.clients6.google.com,美国节点",
    "DOMAIN-SUFFIX,generativeai.google,美国节点",
    "DOMAIN-SUFFIX,makersuite.google.com,美国节点",
    "DOMAIN-SUFFIX,generativelanguage.googleapis.com,美国节点",
    "DOMAIN-SUFFIX,proactivebackend-pa.googleapis.com,美国节点",
    "DOMAIN-SUFFIX,geller-pa.googleapis.com,美国节点",
    "DOMAIN-SUFFIX,deepmind.com,美国节点",
    "DOMAIN-SUFFIX,deepmind.google,美国节点",
    "DOMAIN-KEYWORD,notebooklm.google,美国节点",

    // X / Twitter / xAI / Grok
    "RULE-SET,Twitter,美国节点",
    "DOMAIN-SUFFIX,x.com,美国节点",
    "DOMAIN-SUFFIX,x.ai,美国节点",
    "DOMAIN-SUFFIX,grok.com,美国节点",
    "DOMAIN-SUFFIX,twitter.com,美国节点",
    "DOMAIN-SUFFIX,t.co,美国节点",
    "DOMAIN-SUFFIX,twimg.com,美国节点",
    "DOMAIN-SUFFIX,twittercdn.com,美国节点",
    "DOMAIN-SUFFIX,ads-twitter.com,美国节点",
    "DOMAIN-SUFFIX,periscope.tv,美国节点",
    "DOMAIN-SUFFIX,pscp.tv,美国节点",

    // Meta / Cursor
    "DOMAIN-SUFFIX,meta.ai,美国节点",
    "DOMAIN-SUFFIX,meta.com,美国节点",
    "DOMAIN-SUFFIX,metaaivm.com,美国节点",
    "DOMAIN-SUFFIX,cursor.com,美国节点",
    "DOMAIN-SUFFIX,cursor.sh,美国节点",

    // -------------------------------------------------------------------------
    // 6.6 低延迟开发与常用海外服务 -> 日新节点
    // -------------------------------------------------------------------------
    "RULE-SET,Copilot,日新节点",
    "DOMAIN-SUFFIX,githubcopilot.com,日新节点",
    "DOMAIN-SUFFIX,perplexity.ai,日新节点",
    "DOMAIN-SUFFIX,pplx.ai,日新节点",
    "DOMAIN-SUFFIX,openrouter.ai,日新节点",
    "RULE-SET,GitHub,日新节点",
    "RULE-SET,Notion,日新节点",
    "RULE-SET,Telegram,日新节点",
    "RULE-SET,YouTube,日新节点",

    // Google 全系服务 -> 美国节点（置于 YouTube 之后、Global 之前，保证 YouTube 走日新且其余 Google 全部走美国）
    "RULE-SET,Google,美国节点",
    "DOMAIN-SUFFIX,google.com,美国节点",
    "DOMAIN-SUFFIX,gmail.com,美国节点",
    "DOMAIN-SUFFIX,googlemail.com,美国节点",
    "DOMAIN-SUFFIX,googleapis.com,美国节点",
    "DOMAIN-SUFFIX,googleusercontent.com,美国节点",
    "DOMAIN-SUFFIX,gstatic.com,美国节点",

    // -------------------------------------------------------------------------
    // 6.7 通用海外服务 -> 自动选择（美 / 日 / 新 / 台四地择优）
    // -------------------------------------------------------------------------
    "RULE-SET,Global,自动选择",
    "RULE-SET,proxy,自动选择",

    // -------------------------------------------------------------------------
    // 6.8 兜底与广告拦截
    // -------------------------------------------------------------------------
    "RULE-SET,ChinaMax,DIRECT",
    "RULE-SET,direct,DIRECT",
    "RULE-SET,reject,REJECT",
    "GEOIP,CN,DIRECT",
    "MATCH,Proxy"
  ];

  return config;
}
