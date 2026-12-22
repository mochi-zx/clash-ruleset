function main(config) {
  // ===========================================================================
  // Clash Mi 专用覆写脚本（纯 ES5，适配 iOS Clash Mi / Mihomo）
  // 分流策略：
  //   - 自动选择：美 / 日 / 新 / 台四地自动测速择优（<=1x 常规优先、>1x 高倍隐藏兜底；Global / 默认兜底）
  //   - 美国纯净：>1x 高倍/家宽优先（1000ms 超时切常规兜底），专供 Claude 与 Gemini / Antigravity
  //   - 美国节点：<=1x 常规优先、高倍兜底，供 OpenAI、Meta、X / Twitter / Grok、Cursor、
  //               Google 全系（不含 YouTube）、Apple Intelligence 与美区 Apple 官网/登录
  //   - 亚太节点：日 / 新 / 台 <=1x 优先、>1x 高倍兜底，供 Copilot、Perplexity、OpenRouter、GitHub、Notion、Telegram、YouTube
  //   - DIRECT  ：局域网 / 私网、微信、Apple 其余基础服务、国内域名与 IP
  // ===========================================================================

  // ===========================================================================
  // 1. 基础设置
  // ===========================================================================
  // 清理新版 Mihomo 已移除的顶层字段及可能与入站端口冲突的旧端口配置
  delete config["global-client-fingerprint"];
  delete config["port"];
  delete config["socks-port"];
  delete config["redir-port"];
  delete config["tproxy-port"];
  if (!Array.isArray(config["listeners"]) || config["listeners"].length === 0) {
    if (!config["mixed-port"]) {
      config["mixed-port"] = 7890;
    }
  } else {
    delete config["mixed-port"];
  }
  config["mode"] = "rule";
  config["unified-delay"] = true;
  config["tcp-concurrent"] = true;
  config["log-level"] = "error";
  config["ipv6"] = false;
  config["allow-lan"] = false;
  config["find-process-mode"] = "always";
  config["keep-alive-interval"] = 30;
  config["keep-alive-idle"] = 30;
  config["disable-keep-alive"] = false;

  config["profile"] = {
    "store-selected": true,
    "store-fake-ip": true
  };

  // ===========================================================================
  // 2. DNS 设置（国内 DoH + nameserver-policy + fallback，避免 iOS 启动死锁）
  // ===========================================================================
  // 动态识别订阅自带的「域名 -> 域名」hosts 映射（纯 ES5，兼容任意机场轮换中转域名）
  var miDomesticDoh = [
    "https://dns.alidns.com/dns-query",
    "https://doh.pub/dns-query"
  ];
  var miHostSrcPolicy = {};
  var miHasHostSrcPolicy = false;
  var miNameserverPolicy = {};
  var miFakeIpFilter = [
    "+.lan",
    "+.local",
    "+.localhost",
    "+.home.arpa",
    "time.*.com",
    "time.*.gov",
    "pool.ntp.org",
    "+.push.apple.com",
    "mesu.apple.com",
    "swscan.apple.com",
    "captive.apple.com",
    "connectivitycheck.gstatic.com",
    "connectivitycheck.android.com",
    "www.msftconnecttest.com",
    "www.msftncsi.com"
  ];

  function isDomainHostTarget(val) {
    return typeof val === "string" &&
      val.indexOf(".") !== -1 &&
      /[a-zA-Z]/.test(val) &&
      val.indexOf(":") === -1 &&
      val.indexOf("/") === -1;
  }

  function pushUnique(arr, item) {
    if (arr.indexOf(item) === -1) {
      arr.push(item);
    }
  }

  if (config["hosts"] && typeof config["hosts"] === "object") {
    var rawHosts = config["hosts"];
    for (var rawHostKey in rawHosts) {
      if (!Object.prototype.hasOwnProperty.call(rawHosts, rawHostKey)) {
        continue;
      }
      var hostSrc = rawHostKey.replace(/^\s+|\s+$/g, "");
      if (!hostSrc) {
        continue;
      }
      var rawTarget = rawHosts[rawHostKey];
      var targetList = Array.isArray(rawTarget) ? rawTarget : [rawTarget];
      var hasDomainDst = false;
      for (var t = 0; t < targetList.length; t++) {
        var hostDst = typeof targetList[t] === "string"
          ? targetList[t].replace(/^\s+|\s+$/g, "")
          : "";
        if (isDomainHostTarget(hostDst)) {
          hasDomainDst = true;
          miNameserverPolicy[hostDst] = miDomesticDoh.slice();
          pushUnique(miFakeIpFilter, hostDst);
        }
      }
      if (hasDomainDst) {
        miHostSrcPolicy[hostSrc] = ["udp://127.0.0.1:53"];
        miHasHostSrcPolicy = true;
        pushUnique(miFakeIpFilter, hostSrc);
      }
    }
  }

  miNameserverPolicy["geosite:cn"] = miDomesticDoh.slice();
  miNameserverPolicy["geosite:private"] = miDomesticDoh.slice();
  miNameserverPolicy["geolocation-!cn"] = [
    "https://cloudflare-dns.com/dns-query",
    "https://dns.google/dns-query"
  ];

  config["dns"] = {
    "enable": true,
    "listen": "0.0.0.0:53",
    "prefer-h3": false,
    "ipv6": false,
    "enhanced-mode": "fake-ip",
    "use-hosts": true,
    "fake-ip-range": "172.19.0.1/16",
    "fake-ip-filter": miFakeIpFilter,
    "default-nameserver": [
      "223.5.5.5",
      "119.29.29.29"
    ],
    "nameserver": miDomesticDoh.slice(),
    "nameserver-policy": miNameserverPolicy,
    "proxy-server-nameserver": miDomesticDoh.slice(),
    "direct-nameserver": miDomesticDoh.slice(),
    "fallback": [
      "https://cloudflare-dns.com/dns-query",
      "https://dns.google/dns-query"
    ],
    "fallback-filter": {
      "geoip": true,
      "geoip-code": "CN",
      "geosite": [
        "gfw"
      ],
      "domain": [
        "+.google.com",
        "+.googleapis.com",
        "+.googlevideo.com",
        "+.youtube.com",
        "+.github.com",
        "+.openai.com",
        "+.chatgpt.com",
        "+.anthropic.com",
        "+.claude.ai"
      ]
    }
  };

  if (miHasHostSrcPolicy) {
    config["dns"]["proxy-server-nameserver-policy"] = miHostSrcPolicy;
  }

  // ===========================================================================
  // 3. TUN 设置（适配 iOS Clash Mi）
  // ===========================================================================
  config["tun"] = {
    "enable": true,
    "device": "Clash Mi",
    "stack": "gvisor",
    "dns-hijack": [
      "0.0.0.0:53"
    ],
    "auto-route": true,
    "auto-detect-interface": false,
    "strict-route": true,
    "mtu": 1280,
    "inet4-address": [
      "172.19.0.1/30"
    ],
    "auto-redirect": false,
    "disable-icmp-forwarding": true
  };

  // ===========================================================================
  // 4. 流量嗅探与 NTP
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
      "+.mijia.cloud"
    ]
  };

  config["ntp"] = {
    "enable": true,
    "write-to-system": false,
    "server": "time.apple.com",
    "port": 123,
    "interval": 30
  };

  // ===========================================================================
  // 5. 规则集（Rule Providers：精简轻量版，使用 mrs/yaml 适配 iOS 50MB 内存上限）
  // ===========================================================================
  var METACUBEX_GEOSITE = "https://cdn.jsdelivr.net/gh/MetaCubeX/meta-rules-dat@meta/geo/geosite";
  var METACUBEX_GEOIP = "https://cdn.jsdelivr.net/gh/MetaCubeX/meta-rules-dat@meta/geo/geoip";

  function createProvider(behavior, url, path, format) {
    return {
      "type": "http",
      "behavior": behavior,
      "format": format || "yaml",
      "url": url,
      "path": path,
      "interval": 86400
    };
  }

  config["rule-providers"] = {
    // 通用基础规则集
    "Global":   createProvider("domain",    METACUBEX_GEOSITE + "/geolocation-!cn.mrs", "./ruleset/Global.mrs", "mrs"),

    // AI 与海外服务规则集
    "OpenAI":   createProvider("classical", METACUBEX_GEOSITE + "/classical/openai.yaml", "./ruleset/OpenAI.yaml"),
    "Claude":   createProvider("classical", METACUBEX_GEOSITE + "/classical/anthropic.yaml", "./ruleset/Claude.yaml"),
    "Gemini":   createProvider("classical", METACUBEX_GEOSITE + "/classical/google-gemini.yaml", "./ruleset/Gemini.yaml"),
    "Google":     createProvider("classical", METACUBEX_GEOSITE + "/classical/google.yaml",   "./ruleset/Google.yaml"),
    "Copilot":    createProvider("classical", METACUBEX_GEOSITE + "/classical/github-copilot.yaml", "./ruleset/Copilot.yaml"),
    "Twitter":    createProvider("classical", METACUBEX_GEOSITE + "/classical/twitter.yaml",  "./ruleset/Twitter.yaml"),
    "TwitterIP":  createProvider("classical", METACUBEX_GEOIP + "/classical/twitter.yaml",    "./ruleset/TwitterIP.yaml"),
    "Telegram":   createProvider("classical", METACUBEX_GEOSITE + "/classical/telegram.yaml", "./ruleset/Telegram.yaml"),
    "TelegramIP": createProvider("classical", METACUBEX_GEOIP + "/classical/telegram.yaml",   "./ruleset/TelegramIP.yaml"),
    "YouTube":    createProvider("classical", METACUBEX_GEOSITE + "/classical/youtube.yaml",  "./ruleset/YouTube.yaml"),
    "GitHub":   createProvider("classical", METACUBEX_GEOSITE + "/classical/github.yaml", "./ruleset/GitHub.yaml"),
    "Notion":   createProvider("classical", METACUBEX_GEOSITE + "/classical/notion.yaml", "./ruleset/Notion.yaml")
  };

  // ===========================================================================
  // 6. 代理组（Proxy Groups：动态提取节点，自动空组兜底）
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

  var RE_AUTO = /(美国|美國|日本|新加坡|狮城|獅城|台湾|台灣|臺灣|United States|USA|Japan|Singapore|Taiwan|\b(US|JP|JPN|SG|SGP|TW|TWN)\b)/i;
  var RE_US   = /(美国|美國|United States|USA|\bUS\b)/i;
  var RE_APAC = /(日本|新加坡|狮城|獅城|台湾|台灣|臺灣|Japan|Singapore|Taiwan|台北|臺北|Taipei|高雄|Kaohsiung|\b(JP|JPN|SG|SGP|TW|TWN)\b)/i;
  var RE_HIGH_MULT = /(?:(?:^|[^0-9.])(?:(?:[2-9]|[1-9][0-9]+)(?:\.[0-9]+)?|1\.0*[1-9][0-9]*)\s*(?:x|×|倍)(?:$|[^0-9A-Za-z_])|(?:^|[^0-9A-Za-z_])(?:x|×)\s*(?:(?:[2-9]|[1-9][0-9]+)(?:\.[0-9]+)?|1\.0*[1-9][0-9]*)(?:$|[^0-9.])|倍率\s*[:：]\s*(?:(?:[2-9]|[1-9][0-9]+)(?:\.[0-9]+)?|1\.0*[1-9][0-9]*)(?:$|[^0-9.]))/i;

  var STR_AUTO_CORE = "美国|美國|日本|新加坡|狮城|獅城|台湾|台灣|臺灣|United States|USA|Japan|Singapore|Taiwan|\\b(US|JP|JPN|SG|SGP|TW|TWN)\\b";
  var STR_AUTO = "(?i)(" + STR_AUTO_CORE + ")";
  var STR_US_CORE = "美国|美國|United States|USA|\\bUS\\b";
  var STR_US   = "(?i)(" + STR_US_CORE + ")";
  var STR_HIGH_CORE = "(?:(?:^|[^0-9.])(?:(?:[2-9]|[1-9][0-9]+)(?:\\.[0-9]+)?|1\\.0*[1-9][0-9]*)\\s*(?:x|×|倍)(?:$|[^0-9A-Za-z_])|(?:^|[^0-9A-Za-z_])(?:x|×)\\s*(?:(?:[2-9]|[1-9][0-9]+)(?:\\.[0-9]+)?|1\\.0*[1-9][0-9]*)(?:$|[^0-9.])|倍率\\s*[:：]\\s*(?:(?:[2-9]|[1-9][0-9]+)(?:\\.[0-9]+)?|1\\.0*[1-9][0-9]*)(?:$|[^0-9.]))";
  var STR_HIGH_MULT = "(?i)" + STR_HIGH_CORE;
  function makeRegionHighStr(coreStr) {
    return "(?i)(?:(?:" + coreStr + ").*?" + STR_HIGH_CORE + "|" + STR_HIGH_CORE + ".*?(?:" + coreStr + "))";
  }
  var STR_US_HIGH = makeRegionHighStr(STR_US_CORE);
  var STR_APAC_CORE = "日本|新加坡|狮城|獅城|台湾|台灣|臺灣|Japan|Singapore|Taiwan|台北|臺北|Taipei|高雄|Kaohsiung|\\b(JP|JPN|SG|SGP|TW|TWN)\\b";
  var STR_APAC = "(?i)(" + STR_APAC_CORE + ")";

  function createFixedUrlTestGroup(name, nodeList, testUrl, timeoutMs, isHidden) {
    var group = {
      "name": name,
      "type": "url-test",
      "proxies": nodeList,
      "url": testUrl || "https://www.gstatic.com/generate_204",
      "interval": 300,
      "timeout": timeoutMs || 5000,
      "tolerance": 80,
      "lazy": true,
      "max-failed-times": 3,
      "expected-status": 204
    };
    if (isHidden) {
      group["hidden"] = true;
    }
    return group;
  }

  function createFallbackGroup(name, proxies, testUrl, timeoutMs) {
    return {
      "name": name,
      "type": "fallback",
      "proxies": proxies,
      "url": testUrl || "https://www.gstatic.com/generate_204",
      "interval": 300,
      "timeout": timeoutMs || 5000,
      "lazy": true
    };
  }

  function buildRegionFallbackGroups(name, normalName, highName, regex, coreStr, filterStr, hideChildren) {
    if (allProxyNames.length > 0) {
      var matched = matchNodes(regex);
      if (matched.length === 0) {
        return [createFixedUrlTestGroup(name, allProxyNames.slice(), "https://www.gstatic.com/generate_204")];
      }
      var normalList = [];
      var highList = [];
      for (var m = 0; m < matched.length; m++) {
        if (RE_HIGH_MULT.test(matched[m])) {
          highList.push(matched[m]);
        } else {
          normalList.push(matched[m]);
        }
      }
      if (normalList.length > 0 && highList.length > 0) {
        return [
          createFallbackGroup(name, [normalName, highName], "https://www.gstatic.com/generate_204", 5000),
          createFixedUrlTestGroup(normalName, normalList, "https://www.gstatic.com/generate_204", 5000, !!hideChildren),
          createFixedUrlTestGroup(highName, highList, "https://www.gstatic.com/generate_204", 5000, !!hideChildren)
        ];
      }
      if (normalList.length > 0) {
        return [createFixedUrlTestGroup(name, normalList, "https://www.gstatic.com/generate_204")];
      }
      return [createFixedUrlTestGroup(name, highList, "https://www.gstatic.com/generate_204")];
    }

    var normalFallbackGroup = {
      "name": normalName,
      "type": "url-test",
      "include-all": true,
      "filter": filterStr,
      "exclude-filter": STR_HIGH_MULT,
      "url": "https://www.gstatic.com/generate_204",
      "interval": 300,
      "timeout": 5000,
      "tolerance": 80,
      "lazy": true,
      "max-failed-times": 3,
      "expected-status": 204
    };
    var highFallbackGroup = {
      "name": highName,
      "type": "url-test",
      "include-all": true,
      "filter": makeRegionHighStr(coreStr),
      "url": "https://www.gstatic.com/generate_204",
      "interval": 300,
      "timeout": 5000,
      "tolerance": 80,
      "lazy": true,
      "max-failed-times": 3,
      "expected-status": 204
    };
    if (hideChildren) {
      normalFallbackGroup["hidden"] = true;
      highFallbackGroup["hidden"] = true;
    }

    return [
      createFallbackGroup(name, [normalName, highName], "https://www.gstatic.com/generate_204", 5000),
      normalFallbackGroup,
      highFallbackGroup
    ];
  }

  function buildUsGroups() {
    if (allProxyNames.length > 0) {
      var usAll = matchNodes(RE_US);
      if (usAll.length === 0) {
        return [
          createFixedUrlTestGroup("美国纯净", allProxyNames.slice(), "https://www.google.com/generate_204"),
          createFixedUrlTestGroup("美国节点", allProxyNames.slice(), "https://www.gstatic.com/generate_204")
        ];
      }
      var usHigh = [];
      var usNormal = [];
      for (var k = 0; k < usAll.length; k++) {
        if (RE_HIGH_MULT.test(usAll[k])) {
          usHigh.push(usAll[k]);
        } else {
          usNormal.push(usAll[k]);
        }
      }
      if (usHigh.length > 0 && usNormal.length > 0) {
        return [
          createFallbackGroup("美国纯净", ["美国高倍", "美国常规"], "https://www.google.com/generate_204", 1000),
          createFallbackGroup("美国节点", ["美国常规", "美国高倍"], "https://www.gstatic.com/generate_204", 5000),
          createFixedUrlTestGroup("美国高倍", usHigh, "https://www.google.com/generate_204", 1000),
          createFixedUrlTestGroup("美国常规", usNormal, "https://www.gstatic.com/generate_204")
        ];
      }
      if (usHigh.length > 0) {
        return [
          createFallbackGroup("美国纯净", ["美国高倍"], "https://www.google.com/generate_204", 1000),
          createFallbackGroup("美国节点", ["美国高倍"], "https://www.gstatic.com/generate_204", 5000),
          createFixedUrlTestGroup("美国高倍", usHigh, "https://www.google.com/generate_204", 1000)
        ];
      }
      return [
        createFallbackGroup("美国纯净", ["美国常规"], "https://www.google.com/generate_204", 5000),
        createFallbackGroup("美国节点", ["美国常规"], "https://www.gstatic.com/generate_204", 5000),
        createFixedUrlTestGroup("美国常规", usNormal, "https://www.gstatic.com/generate_204")
      ];
    }

    return [
      createFallbackGroup("美国纯净", ["美国高倍", "美国常规"], "https://www.google.com/generate_204", 1000),
      createFallbackGroup("美国节点", ["美国常规", "美国高倍"], "https://www.gstatic.com/generate_204", 5000),
      {
        "name": "美国高倍",
        "type": "url-test",
        "include-all": true,
        "filter": STR_US_HIGH,
        "url": "https://www.google.com/generate_204",
        "interval": 300,
        "timeout": 1000,
        "tolerance": 80,
        "lazy": true,
        "max-failed-times": 3,
        "expected-status": 204
      },
      {
        "name": "美国常规",
        "type": "url-test",
        "include-all": true,
        "filter": STR_US,
        "exclude-filter": STR_HIGH_MULT,
        "url": "https://www.gstatic.com/generate_204",
        "interval": 300,
        "timeout": 5000,
        "tolerance": 80,
        "lazy": true,
        "max-failed-times": 3,
        "expected-status": 204
      }
    ];
  }

  function pushGroups(target, list) {
    for (var idx = 0; idx < list.length; idx++) {
      target.push(list[idx]);
    }
  }

  var proxyGroups = [
    {
      "name": "Proxy",
      "type": "select",
      "proxies": ["自动选择", "美国节点", "美国纯净", "亚太节点", "DIRECT"]
    }
  ];
  pushGroups(proxyGroups, buildRegionFallbackGroups("自动选择", "自动常规", "自动高倍", RE_AUTO, STR_AUTO_CORE, STR_AUTO, true));
  pushGroups(proxyGroups, buildUsGroups());
  pushGroups(proxyGroups, buildRegionFallbackGroups("亚太节点", "亚太常规", "亚太高倍", RE_APAC, STR_APAC_CORE, STR_APAC, false));
  config["proxy-groups"] = proxyGroups;

  // ===========================================================================
  // 7. 分流规则（按优先级从高到低排列）
  // ===========================================================================
  config["rules"] = [
    // -------------------------------------------------------------------------
    // 7.1 本地私网与微信 -> DIRECT（最高优先级）
    // -------------------------------------------------------------------------
    "DOMAIN-SUFFIX,lan,DIRECT",
    "DOMAIN-SUFFIX,local,DIRECT",
    "DOMAIN-SUFFIX,localhost,DIRECT",
    "IP-CIDR,127.0.0.0/8,DIRECT,no-resolve",
    "IP-CIDR,10.0.0.0/8,DIRECT,no-resolve",
    "IP-CIDR,172.16.0.0/12,DIRECT,no-resolve",
    "IP-CIDR,192.168.0.0/16,DIRECT,no-resolve",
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

    // -------------------------------------------------------------------------
    // 7.2 Apple 分流（置于 GEOSITE,CN 之前，避免被国内规则截流）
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
    // 7.3 国内域名直连 -> DIRECT
    // -------------------------------------------------------------------------
    "GEOSITE,cn,DIRECT",

    // -------------------------------------------------------------------------
    // 7.4 强风控 AI（美国纯净：Claude / Gemini / AGY）与其余美区服务（美国节点 1x）
    // -------------------------------------------------------------------------
    // Anthropic / Claude -> 美国纯净（高倍优先）
    "RULE-SET,Claude,美国纯净",
    "DOMAIN-SUFFIX,anthropic.com,美国纯净",
    "DOMAIN-SUFFIX,claude.ai,美国纯净",
    "DOMAIN-SUFFIX,claude.com,美国纯净",
    "DOMAIN-KEYWORD,anthropic,美国纯净",

    // Google AI / Gemini / Antigravity -> 美国纯净（高倍优先）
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

    // OpenAI / ChatGPT / Sora -> 美国节点（1x 优先）
    "RULE-SET,OpenAI,美国节点",
    "DOMAIN-SUFFIX,openai.com,美国节点",
    "DOMAIN-SUFFIX,chatgpt.com,美国节点",
    "DOMAIN-SUFFIX,chat.com,美国节点",
    "DOMAIN-SUFFIX,sora.com,美国节点",
    "DOMAIN-SUFFIX,livekit.cloud,美国节点",
    "DOMAIN-SUFFIX,oaistatic.com,美国节点",
    "DOMAIN-SUFFIX,oaiusercontent.com,美国节点",

    // Meta / Muse -> 美国节点（1x 优先）
    "DOMAIN-SUFFIX,meta.ai,美国节点",
    "DOMAIN-SUFFIX,meta.com,美国节点",
    "DOMAIN-SUFFIX,metaaivm.com,美国节点",

    // X / Twitter / xAI / Grok -> 美国节点（1x 优先）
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

    // Cursor -> 美国节点（1x 优先）
    "DOMAIN-SUFFIX,cursor.com,美国节点",
    "DOMAIN-SUFFIX,cursor.sh,美国节点",

    // -------------------------------------------------------------------------
    // 7.5 低延迟开发与常用海外服务 -> 亚太节点（日 / 新 / 台）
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
    // 7.6 通用海外服务 -> 自动选择（美 / 日 / 新 / 台四地择优）
    // -------------------------------------------------------------------------
    "RULE-SET,Global,自动选择",

    // -------------------------------------------------------------------------
    // 7.7 兜底规则
    // -------------------------------------------------------------------------
    "GEOSITE,private,DIRECT",
    "GEOIP,private,DIRECT,no-resolve",
    "GEOIP,cn,DIRECT,no-resolve",
    "MATCH,Proxy"
  ];

  return config;
}
