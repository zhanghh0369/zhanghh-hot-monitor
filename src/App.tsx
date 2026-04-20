import { useMemo, useState } from 'react';
import { SpotlightCard } from './components/SpotlightCard';
import { GlowButton } from './components/GlowButton';
import { TypewriterText } from './components/TypewriterText';
import { ScanBackground } from './components/ScanBackground';
import { BlurFadeIn } from './components/BlurFadeIn';
import { LiveClock } from './components/LiveClock';

type SourceOption = 'twitter' | 'web' | 'forum';

type HotspotResponse = {
  sources: Array<{ source: string; summary: string; error?: string }>;
  ai: { analysis: string };
};

const sourceLabels: Record<string, string> = {
  twitter: 'Twitter',
  web: '网页搜索',
  forum: '论坛',
  Bing: 'Bing 搜索',
  BingNews: 'Bing 新闻',
  SearXNG: 'SearXNG',
  Bilibili: 'B站',
  CSDN: 'CSDN',
  掘金: '掘金',
  '36氪': '36氪',
  Reddit: 'Reddit',
  'Hacker News': 'Hacker News',
  知乎: '知乎',
};

const SOURCE_ICONS: Record<string, string> = {
  twitter: 'X',
  web: '+',
  forum: 'O',
};

const RESULT_ICONS: Record<string, string> = {
  Bing: '●',
  BingNews: '■',
  SearXNG: '◆',
  Bilibili: 'B',
  CSDN: 'C',
  掘金: 'J',
  '36氪': 'K',
  Reddit: 'R',
  'Hacker News': 'H',
  知乎: 'Z',
  twitter: 'X',
};

function App() {
  const [keyword, setKeyword] = useState('');
  const [sources, setSources] = useState<Record<SourceOption, boolean>>({
    twitter: true,
    web: true,
    forum: true,
  });
  const [result, setResult] = useState<HotspotResponse | null>(null);
  const [status, setStatus] = useState<'idle' | 'loading' | 'success' | 'error'>('idle');
  const [message, setMessage] = useState('');

  const selectedSources = useMemo(
    () => (Object.keys(sources) as SourceOption[]).filter((k) => sources[k]),
    [sources]
  );

  const handleSourceToggle = (key: SourceOption) => {
    setSources((prev) => ({ ...prev, [key]: !prev[key] }));
  };

  const fetchHotspots = async () => {
    const q = keyword.trim();
    if (!q) {
      setStatus('error');
      setMessage('请输入关键词后再开始扫描。');
      return;
    }
    setStatus('loading');
    setMessage('正在多源并发抓取，AI 分析中...');
    setResult(null);

    try {
      const resp = await fetch('/api/hotspots', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ query: q, sourceOptions: selectedSources }),
      });
      if (!resp.ok) throw new Error((await resp.text()) || '服务端错误');
      const data: HotspotResponse = await resp.json();
      setResult(data);
      setStatus('success');
      setMessage(
        `信号捕获完成 · 共 ${data.sources.length} 个来源 · ${data.sources.filter((s) => !s.error).length} 成功`
      );
    } catch (err) {
      setStatus('error');
      setMessage(err instanceof Error ? err.message : '未知错误');
    }
  };

  const successCount = result?.sources.filter((s) => !s.error).length ?? 0;
  const failCount = result?.sources.filter((s) => s.error).length ?? 0;

  return (
    <>
      <ScanBackground />
      <div className="app-root">
        <header className="top-bar">
          <div className="top-bar__brand">
            <span className="top-bar__logo-dot" aria-hidden="true" />
            <span className="top-bar__logo-text">HOT MONITOR</span>
            <span className="top-bar__version">v0.2</span>
          </div>
          <LiveClock />
        </header>

        <main className="main-content">
          <section className="hero">
            <BlurFadeIn delay={100}>
              <div className="hero__eyebrow">
                <span className="badge badge--pulse">LIVE</span>
                <span className="badge">AI 热点雷达</span>
              </div>
            </BlurFadeIn>

            <BlurFadeIn delay={200}>
              <h1 className="hero__title">
                <TypewriterText text="捕获下一个" charDelay={80} startDelay={400} />
                <br />
                <span className="hero__title-accent">爆款热点</span>
              </h1>
            </BlurFadeIn>

            <BlurFadeIn delay={380}>
              <p className="hero__sub">多源并发抓取 · DeepSeek AI 深度解析 · 实时信号聚合</p>
            </BlurFadeIn>

            <BlurFadeIn delay={500}>
              <div className="search-bar">
                <span className="search-bar__icon" aria-hidden="true">&#9906;</span>
                <input
                  className="search-bar__input"
                  value={keyword}
                  onChange={(e) => setKeyword(e.target.value)}
                  onKeyDown={(e) => e.key === 'Enter' && fetchHotspots()}
                  placeholder="输入关键词，例如：AI Agent、大模型、直播电商..."
                  aria-label="热点关键词"
                  autoFocus
                />
                <GlowButton
                  onClick={fetchHotspots}
                  loading={status === 'loading'}
                  aria-label="开始扫描热点"
                >
                  开始扫描
                </GlowButton>
              </div>
            </BlurFadeIn>

            <BlurFadeIn delay={620}>
              <div className="source-chips" role="group" aria-label="选择数据来源">
                {(['twitter', 'web', 'forum'] as SourceOption[]).map((s) => (
                  <button
                    key={s}
                    role="checkbox"
                    aria-checked={sources[s]}
                    className={`chip${sources[s] ? ' chip--active' : ''}`}
                    onClick={() => handleSourceToggle(s)}
                  >
                    <span className="chip__icon" aria-hidden="true">{SOURCE_ICONS[s]}</span>
                    {sourceLabels[s]}
                  </button>
                ))}
              </div>
            </BlurFadeIn>
          </section>

          {status !== 'idle' && (
            <BlurFadeIn delay={0}>
              <div className={`status-band status-band--${status}`} role="status" aria-live="polite">
                {status === 'loading' && (
                  <div className="status-band__scanner" aria-hidden="true">
                    <div className="scanner-beam" />
                  </div>
                )}
                <div className="status-band__body">
                  <span className={`status-band__indicator status-band__indicator--${status}`} aria-hidden="true">
                    {status === 'loading' ? '...' : status === 'success' ? 'OK' : 'ERR'}
                  </span>
                  <span className="status-band__msg">{message}</span>
                  {status === 'success' && result && (
                    <div className="status-band__stats">
                      <span className="stat stat--ok">{successCount} 成功</span>
                      {failCount > 0 && <span className="stat stat--err">{failCount} 失败</span>}
                    </div>
                  )}
                </div>
              </div>
            </BlurFadeIn>
          )}

          {result && (
            <section className="results" aria-label="热点分析结果">
              <BlurFadeIn delay={80}>
                <SpotlightCard glowBorder spotlightColor="rgba(168, 85, 247, 0.08)" className="ai-insight-card">
                  <div className="card-header">
                    <div className="card-header__left">
                      <span className="card-icon" aria-hidden="true">AI</span>
                      <span className="card-title">AI 综合洞察</span>
                    </div>
                    <span className="pill pill--ai">DeepSeek</span>
                  </div>
                  <p className="ai-insight-body">{result.ai.analysis}</p>
                </SpotlightCard>
              </BlurFadeIn>

              <div className="sources-grid">
                {result.sources.map((item, i) => (
                  <BlurFadeIn key={item.source} delay={160 + i * 70}>
                    <SpotlightCard className={`source-card${item.error ? ' source-card--failed' : ''}`}>
                      <div className="card-header">
                        <div className="card-header__left">
                          <span className="card-icon" aria-hidden="true">{RESULT_ICONS[item.source] ?? '#'}</span>
                          <span className="card-title">{sourceLabels[item.source] ?? item.source}</span>
                        </div>
                        <span className={`pill ${item.error ? 'pill--fail' : 'pill--ok'}`}>
                          {item.error ? 'FAIL' : 'OK'}
                        </span>
                      </div>
                      <pre className="card-body">{item.summary}</pre>
                      {item.error && (
                        <details className="card-error">
                          <summary>错误详情</summary>
                          <code>{item.error}</code>
                        </details>
                      )}
                    </SpotlightCard>
                  </BlurFadeIn>
                ))}
              </div>
            </section>
          )}
        </main>

        <footer className="app-footer">
          <span>Hot Monitor · AI 热点雷达</span>
          <span className="footer-divider" aria-hidden="true"> · </span>
          <span>Powered by DeepSeek v3.2 via OpenRouter</span>
        </footer>
      </div>
    </>
  );
}

export default App;