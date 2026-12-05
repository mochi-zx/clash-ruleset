function main(config, profileName) {
  // ===========================================================================
  // 1. 基础设置
  // ===========================================================================
  config.ipv6 = false;
  config["unified-delay"] = true;
  config["tcp-concurrent"] = true;
  config.profile = {
    ...(config.profile || {}),
    "store-selected": true,
    "store-fake-ip": true
  };

  // ===========================================================================
  // 2. 规则集（Rule Providers）
  // ===========================================================================
  const LOYALSOLDIER = "https://raw.githubusercontent.com/Loyalsoldier/clash-rules/release";
  const BLACKMATRIX7 = "https://raw.githubusercontent.com/blackmatrix7/ios_rule_script/master/rule/Clash";

  const httpProvider = (behavior, url, path) => ({
    type: "http",
    behavior,
    url,
    path,
    interval: 86400
  });

  config["rule-providers"] = {
    // 通用基础规则集
    reject:   httpProvider("domain",    `${LOYALSOLDIER}/reject.txt`,              "./ruleset/reject.yaml"),
    direct:   httpProvider("domain",    `${LOYALSOLDIER}/direct.txt`,              "./ruleset/direct.yaml"),
    proxy:    httpProvider("domain",    `${LOYALSOLDIER}/proxy.txt`,               "./ruleset/proxy.yaml"),
    Global:   httpProvider("classical", `${BLACKMATRIX7}/Global/Global.yaml`,      "./ruleset/Global.yaml"),
    ChinaMax: httpProvider("classical", `${BLACKMATRIX7}/ChinaMax/ChinaMax.yaml`,  "./ruleset/ChinaMax.yaml"),
    WeChat:   httpProvider("classical", `${BLACKMATRIX7}/WeChat/WeChat.yaml`,      "./ruleset/WeChat.yaml"),

    // AI 与海外服务规则集
    OpenAI:   httpProvider("classical", `${BLACKMATRIX7}/OpenAI/OpenAI.yaml`,      "./ruleset/OpenAI.yaml"),
    Claude:   httpProvider("classical", `${BLACKMATRIX7}/Claude/Claude.yaml`,      "./ruleset/Claude.yaml"),
    Gemini:   httpProvider("classical", `${BLACKMATRIX7}/Gemini/Gemini.yaml`,      "./ruleset/Gemini.yaml"),
    Google:   httpProvider("classical", `${BLACKMATRIX7}/Google/Google.yaml`,      "./ruleset/Google.yaml"),
    Copilot:  httpProvider("classical", `${BLACKMATRIX7}/Copilot/Copilot.yaml`,    "./ruleset/Copilot.yaml"),
    Twitter:  httpProvider("classical", `${BLACKMATRIX7}/Twitter/Twitter.yaml`,    "./ruleset/Twitter.yaml"),
    Telegram: httpProvider("classical", `${BLACKMATRIX7}/Telegram/Telegram.yaml`,  "./ruleset/Telegram.yaml"),
    YouTube:  httpProvider("classical", `${BLACKMATRIX7}/YouTube/YouTube.yaml`,    "./ruleset/YouTube.yaml"),
    GitHub:   httpProvider("classical", `${BLACKMATRIX7}/GitHub/GitHub.yaml`,      "./ruleset/GitHub.yaml"),
    Notion:   httpProvider("classical", `${BLACKMATRIX7}/Notion/Notion.yaml`,      "./ruleset/Notion.yaml")
  };

  // ===========================================================================
  // 3. DNS 设置
  // ===========================================================================
  // 动态识别订阅自带的「域名 -> 域名」hosts 映射（兼容任意机场轮换中转域名，避免硬编码）
  const dynamicHostSrcPolicy = {};
  const dynamicHostDstPolicy = {};
  const dynamicFakeIpSet = new Set();
  const isDomainTarget = (val) =>
    typeof val === "string" &&
    val.includes(".") &&
    /[a-zA-Z]/.test(val) &&
    !val.includes(":") &&
    !val.includes("/");

  if (config.hosts && typeof config.hosts === "object") {
    for (const [rawSrc, rawDst] of Object.entries(config.hosts)) {
      const src = rawSrc.trim();
      if (!src) continue;
      const dstList = Array.isArray(rawDst) ? rawDst : [rawDst];
      let hasDomainDst = false;
      for (const item of dstList) {
        const dst = typeof item === "string" ? item.trim() : "";
        if (isDomainTarget(dst)) {
          hasDomainDst = true;
          dynamicHostDstPolicy[dst] = ["223.5.5.5", "119.29.29.29"];
          dynamicFakeIpSet.add(dst);
        }
      }
      if (hasDomainDst) {
        dynamicHostSrcPolicy[src] = ["udp://127.0.0.1:17874"];
        dynamicFakeIpSet.add(src);
      }
    }
  }

  const baseNameserverPolicy = {
    "vpn-jd.tendcloud.com": ["223.5.5.5", "119.29.29.29"],
    "+.tenddata.com": ["system"],
    "+.talkingdata.com": ["system"],
    "+.tendcloud.com": ["system"]
  };
  for (const [domain, servers] of Object.entries(dynamicHostDstPolicy)) {
    if (!Object.prototype.hasOwnProperty.call(baseNameserverPolicy, domain)) {
      baseNameserverPolicy[domain] = servers;
    }
  }

  const baseFakeIpFilter = [
    "+.tenddata.com",
    "+.talkingdata.com",
    "+.tendcloud.com",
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
  ];
  for (const domain of dynamicFakeIpSet) {
    if (!baseFakeIpFilter.includes(domain)) {
      baseFakeIpFilter.push(domain);
    }
  }

  config.dns = {
    enable: true,
    listen: "127.0.0.1:17874",
    ipv6: false,
    "enhanced-mode": "fake-ip",
    "use-hosts": true,
    "use-system-hosts": true,
    nameserver: [
      "https://dns.google/dns-query#美国节点",
      "https://cloudflare-dns.com/dns-query#美国节点"
    ],
    "default-nameserver": ["223.5.5.5", "119.29.29.29"],
    "proxy-server-nameserver": ["223.5.5.5", "119.29.29.29"],
    ...(Object.keys(dynamicHostSrcPolicy).length > 0
      ? { "proxy-server-nameserver-policy": dynamicHostSrcPolicy }
      : {}),
    "direct-nameserver": ["223.5.5.5", "119.29.29.29"],
    "direct-nameserver-follow-policy": true,
    "nameserver-policy": baseNameserverPolicy,
    "fake-ip-filter": baseFakeIpFilter
  };

  // ===========================================================================
  // 4. 流量嗅探（Sniffer）
  // ===========================================================================
  config.sniffer = {
    enable: true,
    "parse-pure-ip": true,
    "force-dns-mapping": true,
    "override-destination": true,
    sniff: {
      HTTP: { ports: [80, "8080-8880"] },
      TLS:  { ports: [443, 8443] },
      QUIC: { ports: [443, 8443] }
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
  // 5. 代理组（Proxy Groups：美国 / 日本 / 新加坡 / 台湾）
  //    美国节点采用 fallback（美国高倍 >1x 优先，美国常规兜底），其余地区保持 url-test
  // ===========================================================================
  const urlTestBase = {
    type: "url-test",
    "include-all": true,
    url: "https://www.gstatic.com/generate_204",
    interval: 300,
    tolerance: 80,
    lazy: true,
    "max-failed-times": 3,
    "expected-status": 204
  };

  const US_CORE = String.raw`🇺🇸|美国|美國|United States|USA|\bUS\b`;
  const HIGH_MULT_CORE = String.raw`(?:(?:^|[^0-9.])(?:(?:[2-9]|[1-9][0-9]+)(?:\.[0-9]+)?|1\.0*[1-9][0-9]*)\s*(?:x|×|倍)(?:$|[^0-9A-Za-z_])|(?:^|[^0-9A-Za-z_])(?:x|×)\s*(?:(?:[2-9]|[1-9][0-9]+)(?:\.[0-9]+)?|1\.0*[1-9][0-9]*)(?:$|[^0-9.])|倍率\s*[:：]\s*(?:(?:[2-9]|[1-9][0-9]+)(?:\.[0-9]+)?|1\.0*[1-9][0-9]*)(?:$|[^0-9.]))`;
  const US_FILTER = `(?i)(${US_CORE})`;
  const HIGH_MULT_FILTER = `(?i)${HIGH_MULT_CORE}`;
  const US_HIGH_FILTER = `(?i)(?:(?:${US_CORE}).*?${HIGH_MULT_CORE}|${HIGH_MULT_CORE}.*?(?:${US_CORE}))`;

  const usHighGroup = {
    name: "美国高倍",
    ...urlTestBase,
    url: "https://www.google.com/generate_204",
    filter: US_HIGH_FILTER
  };
  const usNormalGroup = {
    name: "美国常规",
    ...urlTestBase,
    filter: US_FILTER,
    "exclude-filter": HIGH_MULT_FILTER
  };

  const rawProxyNames = Array.isArray(config.proxies)
    ? config.proxies.map((p) => (p && typeof p.name === "string" ? p.name : "")).filter(Boolean)
    : [];

  let usGroups;
  if (rawProxyNames.length > 0) {
    const usRe = new RegExp(`(?:${US_CORE})`, "i");
    const highRe = new RegExp(HIGH_MULT_CORE, "i");
    const usAll = rawProxyNames.filter((n) => usRe.test(n));
    const hasUsHigh = usAll.some((n) => highRe.test(n));
    const hasUsNormal = usAll.some((n) => !highRe.test(n));

    if (hasUsHigh && hasUsNormal) {
      usGroups = [
        {
          name: "美国节点",
          type: "fallback",
          proxies: ["美国高倍", "美国常规"],
          url: "https://www.google.com/generate_204",
          interval: 300,
          lazy: true
        },
        usHighGroup,
        usNormalGroup
      ];
    } else if (hasUsHigh) {
      usGroups = [
        {
          name: "美国节点",
          type: "fallback",
          proxies: ["美国高倍"],
          url: "https://www.google.com/generate_204",
          interval: 300,
          lazy: true
        },
        usHighGroup
      ];
    } else if (hasUsNormal) {
      usGroups = [
        {
          name: "美国节点",
          type: "fallback",
          proxies: ["美国常规"],
          url: "https://www.google.com/generate_204",
          interval: 300,
          lazy: true
        },
        usNormalGroup
      ];
    } else {
      usGroups = [
        {
          name: "美国节点",
          type: "fallback",
          proxies: ["美国高倍", "美国常规"],
          url: "https://www.google.com/generate_204",
          interval: 300,
          lazy: true
        },
        usHighGroup,
        usNormalGroup
      ];
    }
  } else {
    usGroups = [
      {
        name: "美国节点",
        type: "fallback",
        proxies: ["美国高倍", "美国常规"],
        url: "https://www.google.com/generate_204",
        interval: 300,
        lazy: true
      },
      usHighGroup,
      usNormalGroup
    ];
  }

  config["proxy-groups"] = [
    {
      name: "Proxy",
      type: "select",
      proxies: ["自动选择", "美国节点", "日新节点", "台湾节点", "DIRECT"]
    },
    {
      name: "自动选择",
      ...urlTestBase,
      filter:
        String.raw`(?i)(🇺🇸|🇯🇵|🇸🇬|🇹🇼|美国|美國|日本|新加坡|狮城|獅城|台湾|台灣|臺灣|United States|USA|Japan|Singapore|Taiwan|\b(US|JP|JPN|SG|SGP|TW|TWN)\b)`
    },
    ...usGroups,
    {
      name: "日新节点",
      ...urlTestBase,
      filter:
        String.raw`(?i)(🇯🇵|🇸🇬|日本|新加坡|狮城|獅城|Japan|Singapore|\b(JP|JPN|SG|SGP)\b)`
    },
    {
      name: "台湾节点",
      ...urlTestBase,
      filter:
        String.raw`(?i)(🇹🇼|台湾|台灣|臺灣|Taiwan|台北|臺北|Taipei|高雄|Kaohsiung|\b(TW|TWN)\b)`
    }
  ];

  // ===========================================================================
  // 6. 分流规则（按优先级从高到低排列）
  // ===========================================================================
  config.rules = [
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

    // 多模型工作台（Paseo / Orca / T3 Code）
    "PROCESS-NAME,Paseo,美国节点",
    "PROCESS-NAME,Paseo Helper,美国节点",
    "PROCESS-NAME,Orca,美国节点",
    "PROCESS-NAME,Orca Helper,美国节点",
    "PROCESS-NAME,orca-sidecar,美国节点",
    "PROCESS-NAME,orca-provider-exec,美国节点",
    "PROCESS-NAME,T3 Code,美国节点",
    "PROCESS-NAME,T3 Code Helper,美国节点",
    "PROCESS-NAME,T3 Code (Beta),美国节点",
    "PROCESS-NAME,T3 Code (Beta) Helper,美国节点",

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
    "DOMAIN-SUFFIX,aicode.googleapis.com,美国节点",
    "DOMAIN-SUFFIX,jetski-webchannel.googleapis.com,美国节点",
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
