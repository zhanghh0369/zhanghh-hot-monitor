# 项目结构与解释文档

## 📁 项目结构图

```mermaid
graph TD
  A[根目录] --> B[docs/]
  A --> C[server/]
  A --> D[src/]
  A --> E[.env.example]
  A --> F[README.md]
  A --> G[package.json]
  D --> D1[components/]
  D --> D2[App.tsx]
  D --> D3[main.tsx]
  D --> D4[styles.css]
  D1 --> D1a[SpotlightCard.tsx]
  D1 --> D1b[GlowButton.tsx]
  D1 --> D1c[TypewriterText.tsx]
  D1 --> D1d[ScanBackground.tsx]
  D1 --> D1e[BlurFadeIn.tsx]
  D1 --> D1f[LiveClock.tsx]
  C --> C1[index.ts]
  B --> B1[frontend-redesign.md]
```

---

## 📖 解释文档

### 1. 根目录
- `.env.example`：环境变量模板（已去除敏感信息），用于配置 API Key 等。
- `README.md`：项目简介、运行方式、注意事项。
- `package.json`：依赖与脚本定义。
- `docs/`：文档目录，包含前端重设计说明。

### 2. 前端（`src/`）
- `main.tsx`：React 应用入口，挂载根组件。
- `App.tsx`：主界面逻辑，负责数据请求、UI 组织与动效调用。
- `styles.css`：全局样式，定义 Cyberpunk/Aceternity 主题、动画、响应式等。
- `components/`：自定义动效组件目录
  - `SpotlightCard.tsx`：鼠标追光卡片
  - `GlowButton.tsx`：流光按钮
  - `TypewriterText.tsx`：打字机标题
  - `ScanBackground.tsx`：扫描线背景
  - `BlurFadeIn.tsx`：文字淡入动效
  - `LiveClock.tsx`：动态时钟

### 3. 后端（`server/`）
- `index.ts`：Express 服务主入口，聚合多平台热点数据，负责：
  - `/api/health`：健康检查
  - `/api/hotspots`：聚合搜索（支持 Bing、Bilibili、CSDN、掘金、36氪、Reddit、Hacker News、知乎等）
  - 各平台数据抓取与解析（含反爬虫处理、正则提取、API Key 检查等）
  - AI 分析（调用 OpenRouter，未配置时返回提示）

### 4. 文档（`docs/`）
- `frontend-redesign.md`：前端重设计需求、风格、动效方案说明。

---

如需更详细的接口说明、组件用法或二次开发建议，可继续补充。