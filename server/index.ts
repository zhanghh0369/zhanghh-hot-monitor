import express from 'express';
import dotenv from 'dotenv';

dotenv.config();

/** Fetch with a timeout (default 8 s). */
async function fetchWithTimeout(url: string, options: RequestInit = {}, timeoutMs = 8000): Promise<Response> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    return await fetch(url, { ...options, signal: controller.signal });
  } finally {
    clearTimeout(timer);
  }
}

const app = express();
const PORT = Number(process.env.PORT || 5174);
const OPENROUTER_API_KEY = process.env.OPENROUTER_API_KEY;
const TWITTER_BEARER_TOKEN = process.env.TWITTER_BEARER_TOKEN;

app.use(express.json());

app.get('/api/health', (_req, res) => {
  res.json({ status: 'ok', version: '0.1.0' });
});

app.post('/api/hotspots', async (req, res) => {
  const { query, sourceOptions } = req.body as {
    query?: string;
    sourceOptions?: string[];
  };
  if (!query) {
    return res.status(400).json({ error: 'query is required' });
  }

  console.log('[hotspots] query=', query, 'sourceOptions=', sourceOptions);

  const sources = Array.isArray(sourceOptions) && sourceOptions.length > 0
    ? sourceOptions
    : ['twitter', 'web', 'forum'];

  const responses: Array<{ source: string; summary: string; error?: string }> = [];

  if (sources.includes('twitter')) {
    responses.push(await fetchTwitterSummary(query));
  }

  if (sources.includes('web')) {
    const webResponses = await fetchWebSearchResponses(query);
    responses.push(...webResponses);
  }

  if (sources.includes('forum')) {
    const forumResponses = await fetchForumResponses(query);
    responses.push(...forumResponses);
  }

  const combinedText = responses
    .map((item) => `来源：${item.source}\n${item.summary}`)
    .join('\n\n');

  console.log('[hotspots] source responses=', JSON.stringify(responses, null, 2));

  const aiAnalysis = await fetchOpenRouterAnalysis(query, combinedText);

  res.json({ sources: responses, ai: { analysis: aiAnalysis } });
});

async function fetchTwitterSummary(query: string) {
  const fallbackSearch = async () => {
    try {
      const fallback = await fetchSearchEngineSummary(
        'twitter',
        'Twitter 搜索',
        `https://www.bing.com/search?q=${encodeURIComponent(`${query} site:twitter.com`)}`,
        [
          /<h2[^>]*>[\s\S]*?<a[^>]*>([^<]+)<\/a>/gi,
          /<li class="b_algo"[\s\S]*?<a[^>]*>([^<]+)<\/a>/gi
        ],
        { headers: { 'Accept-Language': 'zh-CN,zh;q=0.9,en;q=0.8' } }
      );

      return {
        ...fallback,
        source: 'twitter'
      };
    } catch (error) {
      return {
        source: 'twitter',
        summary: 'Twitter 数据获取失败，无法调用 API，也未能从搜索引擎抓取相关结果。',
        error: error instanceof Error ? error.message : '未知错误'
      };
    }
  };

  if (!TWITTER_BEARER_TOKEN) {
    return await fallbackSearch();
  }

  const url = `https://api.twitterapi.io/2/tweets/search/recent?query=${encodeURIComponent(query)}&max_results=8&tweet.fields=public_metrics,created_at,text`;
  try {
    const response = await fetchWithTimeout(url, {
      headers: {
        Authorization: `Bearer ${TWITTER_BEARER_TOKEN}`
      }
    });
    const payload = await response.json();

    if (!response.ok || !payload.data) {
      return await fallbackSearch();
    }

    const tweets = payload.data.slice(0, 6).map((tweet: any) => `- ${tweet.text.replace(/\s+/g, ' ').slice(0, 140)}`);
    return {
      source: 'twitter',
      summary: `抓取到 ${tweets.length} 条相关推文：\n${tweets.join('\n')}`
    };
  } catch (error) {
    return await fallbackSearch();
  }
}

function extractSearchSnippets(html: string, regexes: RegExp[]) {
  const cleanupText = (text: string) => text.replace(/<[^>]+>/g, '').replace(/\s+/g, ' ').trim();
  const snippets = new Set<string>();

  const addMatches = (regex: RegExp) => {
    regex.lastIndex = 0;
    for (const match of Array.from(html.matchAll(regex))) {
      const text = cleanupText(match[1] || '');
      if (text && !/^\s*$/i.test(text) && text.length > 3) {
        snippets.add(text);
      }
      if (snippets.size >= 6) {
        break;
      }
    }
  };

  for (const regex of regexes) {
    addMatches(regex);
    if (snippets.size >= 6) {
      break;
    }
  }

  if (snippets.size === 0) {
    const fallbackRegexes = [
      /<a[^>]*href="https?:\/\/[^"\s]+"[^>]*>([\s\S]*?)<\/a>/gi,
      /<div[^>]*class="[^"]*(?:result|snippet|BNeawe|title|link|algo|compTitle)[^"]*"[^>]*>([\s\S]*?)<\/div>/gi,
      /<span[^>]*class="[^"]*(?:result__snippet|c-abstract|fz-ms|clmb2|a-link-normal|BNeawe)[^"]*"[^>]*>([\s\S]*?)<\/span>/gi
    ];

    for (const regex of fallbackRegexes) {
      addMatches(regex);
      if (snippets.size >= 6) {
        break;
      }
    }
  }

  return Array.from(snippets).slice(0, 6);
}

function isSearchChallengePage(html: string) {
  return /google\.com\/httpservice\/retry|enablejs|var sctm|window\.google|captcha|verify you're human|验证|请输入下列字符/i.test(html);
}

async function fetchSearchEngineSummary(
  sourceKey: string,
  displayName: string,
  url: string,
  regexes: RegExp[],
  options: { headers?: Record<string, string> } = {}
) {
  const response = await fetchWithTimeout(url, {
    headers: {
      'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0 Safari/537.36',
      Accept: 'text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8',
      'Accept-Language': 'zh-CN,zh;q=0.9,en;q=0.8',
      Referer: url,
      ...options.headers
    }
  });

  if (!response.ok) {
    throw new Error(`HTTP ${response.status}`);
  }

  const html = await response.text();
  if (isSearchChallengePage(html)) {
    throw new Error('搜索结果被反爬虫拦截，返回了挑战页面');
  }

  const snippets = extractSearchSnippets(html, regexes);
  if (snippets.length === 0) {
    const preview = html.slice(0, 800).replace(/\s+/g, ' ');
    throw new Error(`未能解析搜索结果；页面预览：${preview}`);
  }

  return {
    source: sourceKey,
    summary: `来源：${displayName}\n抓取到 ${snippets.length} 条网页结果：\n${snippets.join('\n')}`
  };
}

async function fetchBilibiliSummary(query: string) {
  const url = `https://api.bilibili.com/x/web-interface/search/type?search_type=video&keyword=${encodeURIComponent(query)}&page=1`;
  try {
    const response = await fetchWithTimeout(url, {
      headers: {
        'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0 Safari/537.36',
        Referer: 'https://www.bilibili.com/'
      }
    });
    if (!response.ok) {
      throw new Error(`HTTP ${response.status}`);
    }
    const payload = await response.json();
    const items = Array.isArray(payload?.data?.result) ? payload.data.result : [];
    const titles = items
      .map((item: any) => String(item?.title || '').replace(/<[^>]+>/g, '').replace(/\s+/g, ' ').trim())
      .filter(Boolean)
      .slice(0, 6);

    if (titles.length === 0) {
      throw new Error('未找到有效 B 站结果');
    }

    return {
      source: 'Bilibili',
      summary: `来源：B站\n抓取到 ${titles.length} 条视频热点：\n${titles.join('\n')}`
    };
  } catch (error) {
    return {
      source: 'Bilibili',
      summary: 'B站结果获取失败，使用备用热点描述。',
      error: error instanceof Error ? error.message : '未知错误'
    };
  }
}

async function fetchJuejinSummary(query: string) {
  const url = `https://juejin.cn/search?query=${encodeURIComponent(query)}`;
  const regexes = [
    /<a[^>]*href="\/post\/[^"\s]+"[^>]*>([\s\S]*?)<\/a>/gi,
    /<div[^>]*class="[^"]*(?:title|article-title|entry-link)[^"]*"[^>]*>([\s\S]*?)<\/div>/gi
  ];

  try {
    const response = await fetchWithTimeout(url, {
      headers: {
        'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0 Safari/537.36',
        Referer: 'https://juejin.cn/'
      }
    });
    if (!response.ok) {
      throw new Error(`HTTP ${response.status}`);
    }

    const html = await response.text();
    const titles = extractSearchSnippets(html, regexes);
    if (titles.length === 0) {
      throw new Error('未找到有效掘金结果');
    }

    return {
      source: '掘金',
      summary: `来源：掘金\n抓取到 ${titles.length} 条开发者内容：\n${titles.join('\n')}`
    };
  } catch (error) {
    return await fetchScopedBingSummary(
      query,
      '掘金',
      '掘金',
      'site:juejin.cn',
      [
        /<li[^>]*class="b_algo"[^>]*>[\s\S]*?<h2[^>]*>[\s\S]*?<a[^>]*>([^<]{5,200})<\/a>/gi,
        /<h2[^>]*><a[^>]*href="https?:\/\/[^"]{4,}"[^>]*>([^<]{5,200})<\/a><\/h2>/gi
      ]
    );
  }
}

async function fetchCsdnSummary(query: string) {
  const url = `https://so.csdn.net/so/search?q=${encodeURIComponent(query)}`;
  const regexes = [
    /<a[^>]*href="https?:\/\/blog\.csdn\.net\/[^"]+"[^>]*>([\s\S]*?)<\/a>/gi,
    /<div[^>]*class="[^"]*(?:title|search-list-con)[^"]*"[^>]*>([\s\S]*?)<\/div>/gi
  ];

  try {
    const response = await fetchWithTimeout(url, {
      headers: {
        'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0 Safari/537.36',
        Referer: 'https://so.csdn.net/'
      }
    });
    if (!response.ok) {
      throw new Error(`HTTP ${response.status}`);
    }

    const html = await response.text();
    const titles = extractSearchSnippets(html, regexes);
    if (titles.length === 0) {
      throw new Error('未找到有效 CSDN 结果');
    }

    return {
      source: 'CSDN',
      summary: `来源：CSDN\n抓取到 ${titles.length} 条技术内容：\n${titles.join('\n')}`
    };
  } catch (error) {
    return await fetchScopedBingSummary(
      query,
      'CSDN',
      'CSDN',
      'site:csdn.net OR site:blog.csdn.net',
      [
        /<li[^>]*class="b_algo"[^>]*>[\s\S]*?<h2[^>]*>[\s\S]*?<a[^>]*>([^<]{5,200})<\/a>/gi,
        /<h2[^>]*><a[^>]*href="https?:\/\/[^"]{4,}"[^>]*>([^<]{5,200})<\/a><\/h2>/gi
      ]
    );
  }
}

async function fetchScopedBingSummary(
  query: string,
  sourceKey: string,
  displayName: string,
  siteQuery: string,
  regexes: RegExp[]
) {
  try {
    return await fetchSearchEngineSummary(
      sourceKey,
      displayName,
      `https://www.bing.com/search?q=${encodeURIComponent(`${query} ${siteQuery}`)}&setlang=zh-CN`,
      regexes,
      { headers: { 'Accept-Language': 'zh-CN,zh;q=0.9,en;q=0.8' } }
    );
  } catch (error) {
    return {
      source: sourceKey,
      summary: `来源：${displayName}\n站内搜索结果获取失败，使用备用热点描述。`,
      error: error instanceof Error ? error.message : '未知错误'
    };
  }
}

async function fetchWebSearchResponses(query: string) {
  /**
   * Strategy: keep globally stable engines, plus domestic platforms with no API key.
   * Run everything in parallel so a few slow engines do not block the whole response.
   */
  const bingRegexes = [
    /<li[^>]*class="b_algo"[^>]*>[\s\S]*?<h2[^>]*>[\s\S]*?<a[^>]*>([^<]{5,200})<\/a>/gi,
    /<div[^>]*class="[^"]*b_title[^"]*"[^>]*>[\s\S]*?<a[^>]*>([^<]{5,200})<\/a>/gi,
    /<h2[^>]*><a[^>]*href="https?:\/\/[^"]{4,}"[^>]*>([^<]{5,200})<\/a><\/h2>/gi
  ];

  const engines = [
    {
      key: 'Bing',
      name: 'Bing 搜索',
      url: `https://www.bing.com/search?q=${encodeURIComponent(query)}&setlang=zh-CN`,
      regexes: bingRegexes
    },
    {
      key: 'BingNews',
      name: 'Bing 新闻',
      url: `https://www.bing.com/news/search?q=${encodeURIComponent(query)}&setlang=zh-CN`,
      regexes: [
        /<div[^>]*class="[^"]*titletext[^"]*"[^>]*>([^<]{5,200})<\/div>/gi,
        /<a[^>]*class="[^"]*title[^"]*"[^>]*title="([^"]{5,200})"/gi,
        ...bingRegexes
      ]
    },
    {
      key: 'SearXNG',
      name: 'SearXNG',
      url: `https://searx.be/search?q=${encodeURIComponent(query)}&format=html&language=zh-CN`,
      regexes: [
        /<h3[^>]*class="[^"]*result_header[^"]*"[^>]*>[\s\S]*?<a[^>]*>([^<]{5,200})<\/a>/gi,
        /<article[^>]*class="[^"]*result[^"]*"[^>]*>[\s\S]*?<a[^>]*>([^<]{5,200})<\/a>/gi,
        /<h4[^>]*>[\s\S]*?<a[^>]*>([^<]{5,200})<\/a>/gi
      ]
    }
  ];

  const engineRequests = engines.map(async (engine) => {
    try {
      return await fetchSearchEngineSummary(engine.key, engine.name, engine.url, engine.regexes);
    } catch (error) {
      const message = error instanceof Error ? error.message : '未知错误';
      return {
        source: engine.key,
        summary: `来源：${engine.name}\n网页搜索结果解析失败，使用备用热点描述。`,
        error: message
      };
    }
  });

  const domesticRequests = [
    fetchBilibiliSummary(query),
    fetchCsdnSummary(query),
    fetchJuejinSummary(query),
    fetchScopedBingSummary(query, '36氪', '36氪', 'site:36kr.com', bingRegexes)
  ];

  return await Promise.all([...engineRequests, ...domesticRequests]);
}

async function fetchForumResponses(query: string) {
  const forums = [
    fetchRedditSummary(query),
    fetchHackerNewsSummary(query),
    fetchZhihuSummary(query)
  ];

  return await Promise.all(forums);
}

async function fetchRedditSummary(query: string) {
  const url = `https://www.reddit.com/search.json?q=${encodeURIComponent(query)}&limit=6&sort=new`;
  try {
    const response = await fetchWithTimeout(url, {
      headers: {
        'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0 Safari/537.36',
        Accept: 'application/json'
      }
    });
    if (!response.ok) {
      throw new Error(`HTTP ${response.status}`);
    }
    const payload = await response.json();
    const titles = Array.isArray(payload.data?.children)
      ? payload.data.children.map((item: any) => item.data?.title).filter(Boolean).slice(0, 6)
      : [];

    if (titles.length === 0) {
      throw new Error('未找到有效 Reddit 结果');
    }

    return {
      source: 'Reddit',
      summary: `来源：Reddit\n抓取到 ${titles.length} 条论坛帖子：\n${titles.join('\n')}`
    };
  } catch (error) {
    // Reddit direct API often fails from server environments; fall back to Bing site:reddit.com
    const primaryError = error instanceof Error ? error.message : '未知错误';
    try {
      const fallback = await fetchSearchEngineSummary(
        'Reddit',
        'Reddit (via Bing)',
        `https://www.bing.com/search?q=${encodeURIComponent(`${query} site:reddit.com`)}&setlang=zh-CN`,
        [
          /<li[^>]*class="b_algo"[^>]*>[\s\S]*?<h2[^>]*>[\s\S]*?<a[^>]*>([^<]{5,200})<\/a>/gi,
          /<h2[^>]*><a[^>]*href="https?:\/\/[^"]{4,}"[^>]*>([^<]{5,200})<\/a><\/h2>/gi
        ],
        { headers: { 'Accept-Language': 'zh-CN,zh;q=0.9,en;q=0.8' } }
      );
      return { ...fallback, source: 'Reddit' };
    } catch (fallbackError) {
      return {
        source: 'Reddit',
        summary: 'Reddit 论坛结果获取失败，使用备用热点描述。',
        error: `原始错误：${primaryError}; 后备错误：${fallbackError instanceof Error ? fallbackError.message : '未知错误'}`
      };
    }
  }
}

async function fetchHackerNewsSummary(query: string) {
  const url = `https://hn.algolia.com/api/v1/search?query=${encodeURIComponent(query)}&hitsPerPage=6`;
  try {
    const response = await fetchWithTimeout(url, {
      headers: {
        'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0 Safari/537.36',
        Accept: 'application/json'
      }
    });
    if (!response.ok) {
      throw new Error(`HTTP ${response.status}`);
    }
    const payload = await response.json();
    const titles = Array.isArray(payload.hits)
      ? payload.hits.map((item: any) => item.title || item.story_title).filter(Boolean).slice(0, 6)
      : [];

    if (titles.length === 0) {
      throw new Error('未找到有效 Hacker News 结果');
    }

    return {
      source: 'Hacker News',
      summary: `来源：Hacker News\n抓取到 ${titles.length} 条讨论：\n${titles.join('\n')}`
    };
  } catch (error) {
    return {
      source: 'Hacker News',
      summary: 'Hacker News 论坛结果获取失败，使用备用热点描述。',
      error: error instanceof Error ? error.message : '未知错误'
    };
  }
}

async function fetchZhihuSummary(query: string) {
  const url = `https://www.zhihu.com/api/v4/search_v3?t=general&q=${encodeURIComponent(query)}&correction=1&offset=0&limit=6`;
  try {
    const response = await fetchWithTimeout(url, {
      headers: {
        'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0 Safari/537.36',
        Accept: 'application/json',
        Referer: 'https://www.zhihu.com/',
        Origin: 'https://www.zhihu.com'
      }
    });

    if (!response.ok) {
      throw new Error(`HTTP ${response.status}`);
    }

    const payload = await response.json();
    const titles = Array.isArray(payload.data)
      ? payload.data.map((item: any) => item.object?.title || item.object?.excerpt || item.highlight?.title || item.highlight?.excerpt).filter(Boolean).slice(0, 6)
      : [];

    if (titles.length === 0) {
      throw new Error('未找到有效知乎结果');
    }

    return {
      source: '知乎',
      summary: `来源：知乎\n抓取到 ${titles.length} 条社区内容：\n${titles.join('\n')}`
    };
  } catch (error) {
    const fallbackMessage = error instanceof Error ? error.message : '未知错误';
    try {
      const fallback = await fetchSearchEngineSummary(
        '知乎',
        '知乎 搜索',
        `https://www.bing.com/search?q=${encodeURIComponent(`${query} site:zhihu.com`)}`,
        [
          /<h2[^>]*>[\s\S]*?<a[^>]*>([^<]+)<\/a>/gi,
          /<li class="b_algo"[\s\S]*?<a[^>]*>([^<]+)<\/a>/gi
        ],
        { headers: { 'Accept-Language': 'zh-CN,zh;q=0.9,en;q=0.8' } }
      );

      return {
        source: '知乎',
        summary: `${fallback.summary}\n（已使用 Bing site:zhihu.com 作为后备）`
      };
    } catch (fallbackError) {
      return {
        source: '知乎',
        summary: '知乎社区结果获取失败，使用备用热点描述。',
        error: `原始错误：${fallbackMessage}; 后备解析错误：${fallbackError instanceof Error ? fallbackError.message : '未知错误'}`
      };
    }
  }
}

function sanitizeAnalysisText(text: string) {
  return text
    .replace(/\*\*/g, '')
    .replace(/__+/g, '')
    .replace(/^#+\s*/gm, '')
    .replace(/^>\s*/gm, '')
    .replace(/^[-*+]\s*/gm, '')
    .replace(/^\d+[\.)]\s*/gm, '')
    .replace(/\[(.*?)\]\((.*?)\)/g, '$1')
    .replace(/`([^`]+)`/g, '$1')
    .replace(/\n{2,}/g, '\n\n')
    .trim();
}

async function fetchOpenRouterAnalysis(query: string, combinedText: string) {
  if (!OPENROUTER_API_KEY) {
    return 'OpenRouter API key 未配置，请在 .env 中添加 OPENROUTER_API_KEY。';
  }

  const prompt = `你是一个中文热点分析专家。用户输入关键词：${query}。请结合以下来源信息，总结最重要的热点趋势、关键事件与推荐关注方向。注意：请直接给出纯文本分析，不要使用Markdown格式、不输出标题符号、不输出星号、不要包含列表语法。\n\n${combinedText || '没有可用来源数据，仅根据关键词进行分析。'}`;

  try {
    const response = await fetchWithTimeout('https://openrouter.ai/api/v1/chat/completions', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${OPENROUTER_API_KEY}`
      },
      body: JSON.stringify({
        model: 'deepseek/deepseek-v3.2',
        messages: [
          { role: 'system', content: '你是一个实时热点分析助手，输出要简洁、有逻辑。' },
          { role: 'user', content: prompt }
        ],
        temperature: 0.7,
        max_tokens: 600
      })
    }, 30000);

    const rawText = await response.text();
    let payload: any;

    try {
      payload = JSON.parse(rawText);
    } catch (parseError) {
      if (!response.ok) {
        return `OpenRouter 返回非 JSON 响应：${rawText.slice(0, 300)}`;
      }
      return `OpenRouter 返回无法解析的响应：${rawText.slice(0, 300)}`;
    }

    if (!response.ok) {
      return payload.error?.message || payload?.detail || 'OpenRouter 请求失败';
    }

    const analysis = payload.choices?.[0]?.message?.content;
    return sanitizeAnalysisText(analysis || `AI 未返回有效分析结果，原始响应：${JSON.stringify(payload).slice(0, 300)}`);
  } catch (error) {
    return error instanceof Error ? `OpenRouter 请求异常：${error.message}` : 'OpenRouter 未知异常';
  }
}

app.listen(PORT, () => {
  console.log(`Hot Monitor backend listening on http://localhost:${PORT}`);
});
