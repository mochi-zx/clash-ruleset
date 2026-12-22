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
  const METACUBEX_GEOSITE = "https://raw.githubusercontent.com/MetaCubeX/meta-rules-dat/meta/geo/geosite";
  const METACUBEX_GEOIP = "https://raw.githubusercontent.com/MetaCubeX/meta-rules-dat/meta/geo/geoip";

  const httpProvider = (behavior, url, path, format) => ({
    type: "http",
    behavior,
    ...(format ? { format } : {}),
    url,
    path,
    interval: 86400
  });

  config["rule-providers"] = {
    // 通用基础规则集
    reject:   httpProvider("domain",    `${LOYALSOLDIER}/reject.txt`,              "./ruleset/reject.yaml"),
    direct:   httpProvider("domain",    `${LOYALSOLDIER}/direct.txt`,              "./ruleset/direct.yaml"),
    proxy:    httpProvider("domain",    `${LOYALSOLDIER}/proxy.txt`,               "./ruleset/proxy.yaml"),
    Global:   httpProvider("domain",    `${METACUBEX_GEOSITE}/geolocation-!cn.mrs`, "./ruleset/Global.mrs", "mrs"),

    // AI 与海外服务规则集
    OpenAI:   httpProvider("classical", `${METACUBEX_GEOSITE}/classical/openai.yaml`, "./ruleset/OpenAI.yaml"),
    Claude:   httpProvider("classical", `${METACUBEX_GEOSITE}/classical/anthropic.yaml`, "./ruleset/Claude.yaml"),
    Gemini:   httpProvider("classical", `${METACUBEX_GEOSITE}/classical/google-gemini.yaml`, "./ruleset/Gemini.yaml"),
    Google:     httpProvider("classical", `${METACUBEX_GEOSITE}/classical/google.yaml`,   "./ruleset/Google.yaml"),
    Copilot:    httpProvider("classical", `${METACUBEX_GEOSITE}/classical/github-copilot.yaml`, "./ruleset/Copilot.yaml"),
    Twitter:    httpProvider("classical", `${METACUBEX_GEOSITE}/classical/twitter.yaml`,  "./ruleset/Twitter.yaml"),
    TwitterIP:  httpProvider("classical", `${METACUBEX_GEOIP}/classical/twitter.yaml`,    "./ruleset/TwitterIP.yaml"),
    Telegram:   httpProvider("classical", `${METACUBEX_GEOSITE}/classical/telegram.yaml`, "./ruleset/Telegram.yaml"),
    TelegramIP: httpProvider("classical", `${METACUBEX_GEOIP}/classical/telegram.yaml`,   "./ruleset/TelegramIP.yaml"),
    YouTube:    httpProvider("classical", `${METACUBEX_GEOSITE}/classical/youtube.yaml`,  "./ruleset/YouTube.yaml"),
    GitHub:   httpProvider("classical", `${METACUBEX_GEOSITE}/classical/github.yaml`, "./ruleset/GitHub.yaml"),
    Notion:   httpProvider("classical", `${METACUBEX_GEOSITE}/classical/notion.yaml`, "./ruleset/Notion.yaml")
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
    "+.tenddata.com": ["198.18.0.2"],
    "+.talkingdata.com": ["198.18.0.2"],
    "+.tendcloud.com": ["198.18.0.2"]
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
  //    - 美国纯净：fallback（美国高倍 >1x 优先，1000ms 超时切美国常规兜底），专供 Claude 与 Gemini / Antigravity
  //    - 美国节点：fallback（美国常规 <=1x 优先，美国高倍兜底），供其余美区 AI、常规美区与 Google 全系
  //    - 自动选择：fallback（<=1x 常规优先，>1x 高倍兜底，内部子组隐藏）
  //    - 亚太节点（日 / 新 / 台）：fallback（<=1x 常规优先，>1x 高倍兜底，子组可见便于查看延迟）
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
  const AUTO_CORE = String.raw`🇺🇸|🇯🇵|🇸🇬|🇹🇼|美国|美國|日本|新加坡|狮城|獅城|台湾|台灣|臺灣|United States|USA|Japan|Singapore|Taiwan|\b(US|JP|JPN|SG|SGP|TW|TWN)\b`;
  const APAC_CORE = String.raw`🇯🇵|🇸🇬|🇹🇼|日本|新加坡|狮城|獅城|台湾|台灣|臺灣|Japan|Singapore|Taiwan|台北|臺北|Taipei|高雄|Kaohsiung|\b(JP|JPN|SG|SGP|TW|TWN)\b`;
  const HIGH_MULT_CORE = String.raw`(?:(?:^|[^0-9.])(?:(?:[2-9]|[1-9][0-9]+)(?:\.[0-9]+)?|1\.0*[1-9][0-9]*)\s*(?:x|×|倍)(?:$|[^0-9A-Za-z_])|(?:^|[^0-9A-Za-z_])(?:x|×)\s*(?:(?:[2-9]|[1-9][0-9]+)(?:\.[0-9]+)?|1\.0*[1-9][0-9]*)(?:$|[^0-9.])|倍率\s*[:：]\s*(?:(?:[2-9]|[1-9][0-9]+)(?:\.[0-9]+)?|1\.0*[1-9][0-9]*)(?:$|[^0-9.]))`;
  const US_FILTER = `(?i)(${US_CORE})`;
  const AUTO_FILTER = `(?i)(${AUTO_CORE})`;
  const APAC_FILTER = `(?i)(${APAC_CORE})`;
  const HIGH_MULT_FILTER = `(?i)${HIGH_MULT_CORE}`;
  const makeRegionHighFilter = (core) =>
    `(?i)(?:(?:${core}).*?${HIGH_MULT_CORE}|${HIGH_MULT_CORE}.*?(?:${core}))`;
  const US_HIGH_FILTER = makeRegionHighFilter(US_CORE);

  const usHighGroup = {
    name: "美国高倍",
    ...urlTestBase,
    url: "https://www.google.com/generate_204",
    timeout: 1000,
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
  const highRe = new RegExp(HIGH_MULT_CORE, "i");

  const buildRegionFallbackGroups = (name, normalName, highName, corePattern, filterStr, hideChildren = false) => {
    const highFilter = makeRegionHighFilter(corePattern);
    const normalGroup = {
      name: normalName,
      ...urlTestBase,
      filter: filterStr,
      "exclude-filter": HIGH_MULT_FILTER,
      ...(hideChildren ? { hidden: true } : {})
    };
    const highGroup = {
      name: highName,
      ...urlTestBase,
      filter: highFilter,
      ...(hideChildren ? { hidden: true } : {})
    };
    const makeFallback = (proxies) => ({
      name,
      type: "fallback",
      proxies,
      url: "https://www.gstatic.com/generate_204",
      interval: 300,
      lazy: true
    });

    if (rawProxyNames.length > 0) {
      const regionRe = new RegExp(`(?:${corePattern})`, "i");
      const matched = rawProxyNames.filter((n) => regionRe.test(n));
      const hasNormal = matched.some((n) => !highRe.test(n));
      const hasHigh = matched.some((n) => highRe.test(n));

      if (hasNormal && hasHigh) {
        return [makeFallback([normalName, highName]), normalGroup, highGroup];
      }
      if (hasNormal) {
        return [{ name, ...urlTestBase, filter: filterStr, "exclude-filter": HIGH_MULT_FILTER }];
      }
      if (hasHigh) {
        return [{ name, ...urlTestBase, filter: highFilter }];
      }
      return [{ name, ...urlTestBase, filter: filterStr }];
    }

    return [makeFallback([normalName, highName]), normalGroup, highGroup];
  };

  const makeUsFallback = (name, proxies, url, timeout) => ({
    name,
    type: "fallback",
    proxies,
    url,
    interval: 300,
    ...(timeout ? { timeout } : {}),
    lazy: true
  });

  let usGroups;
  if (rawProxyNames.length > 0) {
    const usRe = new RegExp(`(?:${US_CORE})`, "i");
    const usAll = rawProxyNames.filter((n) => usRe.test(n));
    const hasUsHigh = usAll.some((n) => highRe.test(n));
    const hasUsNormal = usAll.some((n) => !highRe.test(n));

    if (hasUsHigh && hasUsNormal) {
      usGroups = [
        makeUsFallback("美国纯净", ["美国高倍", "美国常规"], "https://www.google.com/generate_204", 1000),
        makeUsFallback("美国节点", ["美国常规", "美国高倍"], "https://www.gstatic.com/generate_204"),
        usHighGroup,
        usNormalGroup
      ];
    } else if (hasUsHigh) {
      usGroups = [
        makeUsFallback("美国纯净", ["美国高倍"], "https://www.google.com/generate_204", 1000),
        makeUsFallback("美国节点", ["美国高倍"], "https://www.gstatic.com/generate_204"),
        usHighGroup
      ];
    } else if (hasUsNormal) {
      usGroups = [
        makeUsFallback("美国纯净", ["美国常规"], "https://www.google.com/generate_204"),
        makeUsFallback("美国节点", ["美国常规"], "https://www.gstatic.com/generate_204"),
        usNormalGroup
      ];
    } else {
      usGroups = [
        makeUsFallback("美国纯净", ["美国高倍", "美国常规"], "https://www.google.com/generate_204", 1000),
        makeUsFallback("美国节点", ["美国常规", "美国高倍"], "https://www.gstatic.com/generate_204"),
        usHighGroup,
        usNormalGroup
      ];
    }
  } else {
    usGroups = [
      makeUsFallback("美国纯净", ["美国高倍", "美国常规"], "https://www.google.com/generate_204", 1000),
      makeUsFallback("美国节点", ["美国常规", "美国高倍"], "https://www.gstatic.com/generate_204"),
      usHighGroup,
      usNormalGroup
    ];
  }

  config["proxy-groups"] = [
    {
      name: "Proxy",
      type: "select",
      proxies: ["自动选择", "美国节点", "美国纯净", "亚太节点", "DIRECT"]
    },
    ...buildRegionFallbackGroups("自动选择", "自动常规", "自动高倍", AUTO_CORE, AUTO_FILTER, true),
    ...usGroups,
    ...buildRegionFallbackGroups("亚太节点", "亚太常规", "亚太高倍", APAC_CORE, APAC_FILTER, false)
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

    // 微信（本地精简域名，避免依赖归档仓库及误收腾讯全系；不含 IP-ASN 132203）
    "DOMAIN,apd-pcdnwxlogin.teg.tencent-cloud.net,DIRECT",
    "DOMAIN,btrace.qq.com,DIRECT",
    "DOMAIN,dldir1.qq.com,DIRECT",
    "DOMAIN,slife.xy-asia.com,DIRECT",
    "DOMAIN,soup.v.qq.com,DIRECT",
    "DOMAIN,vweixinf.tc.qq.com,DIRECT",
    "DOMAIN,weixin110.qq.com,DIRECT",
    "DOMAIN,wup.imtt.qq.com,DIRECT",
    "DOMAIN-SUFFIX,iot-tencent.com,DIRECT",
    "DOMAIN-SUFFIX,lbs.gtimg.com,DIRECT",
    "DOMAIN-SUFFIX,map.qq.com,DIRECT",
    "DOMAIN-SUFFIX,qlogo.cn,DIRECT",
    "DOMAIN-SUFFIX,qpic.cn,DIRECT",
    "DOMAIN-SUFFIX,servicewechat.com,DIRECT",
    "DOMAIN-SUFFIX,tenpay.com,DIRECT",
    "DOMAIN-SUFFIX,up-hl.3g.qq.com,DIRECT",
    "DOMAIN-SUFFIX,vweixinthumb.tc.qq.com,DIRECT",
    "DOMAIN-SUFFIX,wechat.com,DIRECT",
    "DOMAIN-SUFFIX,wechatlegal.net,DIRECT",
    "DOMAIN-SUFFIX,wechatos.net,DIRECT",
    "DOMAIN-SUFFIX,wechatpay.com,DIRECT",
    "DOMAIN-SUFFIX,weixin.com,DIRECT",
    "DOMAIN-SUFFIX,weixin.qq.com,DIRECT",
    "DOMAIN-SUFFIX,weixinbridge.com,DIRECT",
    "DOMAIN-SUFFIX,weixinsxy.com,DIRECT",
    "DOMAIN-SUFFIX,wx.gtimg.com,DIRECT",
    "DOMAIN-SUFFIX,wx.qq.com,DIRECT",
    "DOMAIN-SUFFIX,wxapp.tc.qq.com,DIRECT",
    "DOMAIN-SUFFIX,wxs.qq.com,DIRECT",
    "DOMAIN-SUFFIX,yun-hl.3g.qq.com,DIRECT",
    "PROCESS-NAME,WeChat,DIRECT",
    "PROCESS-NAME,WeChatAppEx,DIRECT",
    "PROCESS-NAME,WeChatAppEx Helper,DIRECT",

    // -------------------------------------------------------------------------
    // 6.2 Apple 分流（置于 GEOSITE,CN 之前，避免被国内规则截流）
    // -------------------------------------------------------------------------
    // Apple Intelligence -> 美国节点（1x 优先）
    "DOMAIN,apple-relay.apple.com,美国节点",
    "DOMAIN,apple-relay.cloudflare.com,美国节点",
    "DOMAIN,apple-relay.fastly-edge.com,美国节点",
    "DOMAIN,cp4.cloudflare.com,美国节点",
    "DOMAIN,guzzoni.apple.com,美国节点",
    "DOMAIN,gspe1-ssl.ls.apple.com,美国节点",
    "DOMAIN-SUFFIX,smoot.apple.com,美国节点",
    "DOMAIN-SUFFIX,apple-dns.net,美国节点",

    // 美区 Apple 官网商城 / 礼品卡购买 / Apple ID 登录 -> 美国节点（1x 优先）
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
    // 6.4 强风控核心 AI（Claude / Gemini / Antigravity）-> 美国纯净（高倍优先）
    //     置于多模型工作台进程规则之前，确保工作台调用 Claude/Gemini/AGY 走美国纯净，其余走 1x
    // -------------------------------------------------------------------------
    // Anthropic / Claude（进程 + 域名）
    "PROCESS-NAME,Claude,美国纯净",
    "PROCESS-NAME,Claude Helper,美国纯净",
    "PROCESS-NAME,claude,美国纯净",
    "RULE-SET,Claude,美国纯净",
    "DOMAIN-SUFFIX,anthropic.com,美国纯净",
    "DOMAIN-SUFFIX,claude.ai,美国纯净",
    "DOMAIN-SUFFIX,claude.com,美国纯净",
    "DOMAIN-KEYWORD,anthropic,美国纯净",

    // Google AI / Gemini / Antigravity（进程 + 域名）
    "PROCESS-NAME,Antigravity,美国纯净",
    "PROCESS-NAME,Antigravity Helper,美国纯净",
    "PROCESS-NAME,antigravity,美国纯净",
    "PROCESS-NAME,language_server,美国纯净",
    "RULE-SET,Gemini,美国纯净",
    "DOMAIN-SUFFIX,antigravity.google,美国纯净",
    "DOMAIN-SUFFIX,antigravity-unleash.goog,美国纯净",
    "DOMAIN-KEYWORD,antigravity,美国纯净",
    "DOMAIN-SUFFIX,cloudcode-pa.googleapis.com,美国纯净",
    "DOMAIN-SUFFIX,daily-cloudcode-pa.googleapis.com,美国纯净",
    "DOMAIN-SUFFIX,autopush-cloudcode-pa.googleapis.com,美国纯净",
    "DOMAIN-SUFFIX,aicode.googleapis.com,美国纯净",
    "DOMAIN-SUFFIX,jetski-webchannel.googleapis.com,美国纯净",
    "DOMAIN-SUFFIX,gemini.google.com,美国纯净",
    "DOMAIN,aistudio.google.com,美国纯净",
    "DOMAIN,ai.google.dev,美国纯净",
    "DOMAIN,bard.google.com,美国纯净",
    "DOMAIN,alkalicore-pa.clients6.google.com,美国纯净",
    "DOMAIN,alkalimakersuite-pa.clients6.google.com,美国纯净",
    "DOMAIN-SUFFIX,generativeai.google,美国纯净",
    "DOMAIN-SUFFIX,makersuite.google.com,美国纯净",
    "DOMAIN-SUFFIX,generativelanguage.googleapis.com,美国纯净",
    "DOMAIN-SUFFIX,proactivebackend-pa.googleapis.com,美国纯净",
    "DOMAIN-SUFFIX,geller-pa.googleapis.com,美国纯净",
    "DOMAIN-SUFFIX,deepmind.com,美国纯净",
    "DOMAIN-SUFFIX,deepmind.google,美国纯净",
    "DOMAIN-KEYWORD,notebooklm.google,美国纯净",

    // -------------------------------------------------------------------------
    // 6.5 其余 AI 桌面端/CLI 进程与美区常规服务 -> 美国节点（1x 优先）
    // -------------------------------------------------------------------------
    // OpenAI / Codex / CodexBar（进程）
    "PROCESS-NAME,ChatGPT,美国节点",
    "PROCESS-NAME,Codex,美国节点",
    "PROCESS-NAME,codex,美国节点",
    "PROCESS-NAME,codex app-server,美国节点",
    "PROCESS-NAME,CodexBar,美国节点",
    "PROCESS-NAME,CodexBarWidget,美国节点",

    // Meta / Muse（进程）
    "PROCESS-NAME,Muse,美国节点",

    // xAI / Grok Bot & CLI（进程）
    "PROCESS-NAME,Grok Bot,美国节点",
    "PROCESS-NAME,Grok Bot Helper,美国节点",
    "PROCESS-NAME,grok,美国节点",

    // 多模型工作台（Paseo / Orca / T3 Code；Claude/Gemini/AGY 已在 6.4 优先命中美国纯净）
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

    // OpenAI / ChatGPT / Sora
    "RULE-SET,OpenAI,美国节点",
    "DOMAIN-SUFFIX,openai.com,美国节点",
    "DOMAIN-SUFFIX,chatgpt.com,美国节点",
    "DOMAIN-SUFFIX,chat.com,美国节点",
    "DOMAIN-SUFFIX,sora.com,美国节点",
    "DOMAIN-SUFFIX,livekit.cloud,美国节点",
    "DOMAIN-SUFFIX,oaistatic.com,美国节点",
    "DOMAIN-SUFFIX,oaiusercontent.com,美国节点",

    // Meta / Muse
    "DOMAIN-SUFFIX,meta.ai,美国节点",
    "DOMAIN-SUFFIX,meta.com,美国节点",
    "DOMAIN-SUFFIX,metaaivm.com,美国节点",

    // X / Twitter / xAI / Grok
    "RULE-SET,Twitter,美国节点",
    "RULE-SET,TwitterIP,美国节点,no-resolve",
    "DOMAIN-SUFFIX,x.com,美国节点",
    "DOMAIN-SUFFIX,x.ai,美国节点",
    "DOMAIN-SUFFIX,grok.com,美国节点",
    "DOMAIN-SUFFIX,twitter.com,美国节点",
    "DOMAIN-SUFFIX,t.co,美国节点",
    "DOMAIN-SUFFIX,twimg.com,美国节点",
    "DOMAIN-SUFFIX,twimg.co,美国节点",
    "DOMAIN-SUFFIX,twimg.org,美国节点",
    "DOMAIN-SUFFIX,twittercdn.com,美国节点",
    "DOMAIN-SUFFIX,ads-twitter.com,美国节点",
    "DOMAIN-SUFFIX,periscope.tv,美国节点",
    "DOMAIN-SUFFIX,pscp.tv,美国节点",

    // Cursor
    "DOMAIN-SUFFIX,cursor.com,美国节点",
    "DOMAIN-SUFFIX,cursor.sh,美国节点",

    // -------------------------------------------------------------------------
    // 6.6 低延迟开发与常用海外服务 -> 亚太节点（日 / 新 / 台）
    // -------------------------------------------------------------------------
    "RULE-SET,Copilot,亚太节点",
    "DOMAIN-SUFFIX,githubcopilot.com,亚太节点",
    "DOMAIN-SUFFIX,perplexity.ai,亚太节点",
    "DOMAIN-SUFFIX,pplx.ai,亚太节点",
    "DOMAIN-SUFFIX,openrouter.ai,亚太节点",
    "RULE-SET,GitHub,亚太节点",
    "RULE-SET,Notion,亚太节点",
    "RULE-SET,Telegram,亚太节点",
    "RULE-SET,TelegramIP,亚太节点,no-resolve",
    "RULE-SET,YouTube,亚太节点",

    // Google 全系服务 -> 美国节点（置于 YouTube 之后、Global 之前，保证 YouTube 走亚太且其余 Google 全部走美国）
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
    "RULE-SET,direct,DIRECT",
    "RULE-SET,reject,REJECT",
    "GEOIP,CN,DIRECT",
    "MATCH,Proxy"
  ];

  return config;
}
