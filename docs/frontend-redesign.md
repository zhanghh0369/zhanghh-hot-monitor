# Hot Monitor 前端重设计方案

> 状态：已确认  
> 日期：2026-04-20  
> 负责人：AI 编程博主 - zhanghh  

---

## 一、项目背景与用户情绪

作为 AI 编程博主，用户需要**第一时间捕获热点信号**，核心情绪：
- **紧迫感**：热点稍纵即逝，每一秒都很关键
- **信息密度**：需要快速扫描多源数据，不能被 UI 拖累
- **专业感**：面向技术社区观众，界面要体现专业性与技术品味
- **科技炫酷**：博主形象——前沿、锐利、有话题性

---

## 二、设计方向决策

### 风格：Cyberpunk Terminal × Aceternity UI

| 维度 | 旧风格 | 新风格 |
|------|--------|--------|
| 配色 | 蓝紫渐变 | 深黑 + 电光青蓝 #00f5ff + 紫色 #a855f7 |
| 布局 | 传统两栏 | 全宽沉浸式，纵向叙事流 |
| 卡片 | 静态玻璃拟态 | Spotlight 鼠标追光 + 流光边框 |
| 动效 | 脉冲圆点 | 扫描线 + 粒子标题 + Typewriter + 淡入序列 |
| 加载状态 | spinner | 扫描光束动效（cyberpunk radar） |
| 按钮 | 渐变 | 旋转流光边框（Aceternity HoverBorderGradient 风格） |

### Aceternity UI 参考组件（纯手写实现，无 Tailwind 依赖）

| 效果 | Aceternity 原型 | 实现方式 |
|------|----------------|----------|
| 鼠标追光卡片 | `CardSpotlight` | React `mousemove` + CSS `radial-gradient` |
| 流光旋转边框 | `HoverBorderGradient` | CSS `@keyframes` + `conic-gradient` |
| 打字机标题 | `TypewriterEffectSmooth` | `useState` + `useEffect` + CSS cursor |
| 背景粒子光束 | `BackgroundBeams` | CSS `@keyframes` + SVG filter blur |
| 文字淡入序列 | `BlurFade` | CSS `animation` + `animation-delay` stagger |
| 扫描加载动效 | `BackgroundBeamsWithCollision` | CSS 伪元素 + `translateY` keyframes |

> **技术选型原则**：零新依赖，100% 原生 CSS + React Hooks，不影响页面初始加载性能。

---

## 三、色彩系统

```css
/* 语义色彩 Token */
--bg-void:    #050508;   /* 最深背景 - 宇宙黑 */
--bg-deep:    #0a0a14;   /* 卡片背景 */
--bg-glass:   rgba(10, 10, 22, 0.82); /* 玻璃拟态 */

--neon-cyan:  #00f5ff;   /* 主品牌色 - 电光青 */
--neon-purple:#a855f7;   /* 辅助色 - 赛博紫 */
--neon-green: #00ff9d;   /* 成功/热点信号 */
--neon-red:   #ff4d6d;   /* 错误/失败 */

--text-primary:   #e8eaf6;   /* 主文字 */
--text-secondary: #8892b0;   /* 次要文字 */
--text-muted:     #4a5568;   /* 弱化文字 */

--border-subtle:  rgba(0, 245, 255, 0.08);   /* 边框 */
--border-glow:    rgba(0, 245, 255, 0.35);   /* 活跃边框 */
--spotlight-color:rgba(0, 245, 255, 0.06);   /* 追光颜色 */
```

---

## 四、字体系统

```css
/* 主字体：JetBrains Mono / Fira Code（代码风格，强化科技感）*/
/* 通过 Google Fonts 加载，不影响 LCP */
font-family: 'JetBrains Mono', 'Fira Code', 'Cascadia Code', ui-monospace, monospace;
```

- **大标题**：`clamp(2.5rem, 5vw, 4rem)`，字重 800，letter-spacing -0.02em
- **正文**：16px，line-height 1.7
- **状态/标签**：0.78rem，uppercase，letter-spacing 0.12em

---

## 五、页面结构

```
┌─────────────────────────────────────┐
│  [背景层：粒子光束 + 网格线]          │  ← CSS only, 固定层
├─────────────────────────────────────┤
│  HEADER: 品牌标识 + 实时时钟          │  ← 顶部状态栏
├─────────────────────────────────────┤
│  HERO SECTION                        │
│    [大标题打字机动效]                  │
│    [副标题 blur-fade in]              │
│    [搜索输入框 + 旋转流光边框按钮]     │
│    [来源 Toggle 芯片组]               │
├─────────────────────────────────────┤
│  STATUS BAND: 扫描雷达动效 / 完成横幅 │  ← 全宽态势感知栏
├─────────────────────────────────────┤
│  RESULTS SECTION                     │
│    [汇总 Banner：来源统计]            │
│    [来源卡片网格 - Spotlight 效果]    │
│    [AI 洞察卡片 - 高亮大版]           │
└─────────────────────────────────────┘
```

---

## 六、核心动效规格

### 6.1 Spotlight Card（鼠标追光）
```
原理：监听 card 的 mousemove →
  radial-gradient(circle at {x}px {y}px, rgba(0,245,255,0.06) 0%, transparent 60%)
  叠加在卡片背景上

实现：React ref + onMouseMove handler
限制：仅在 hover 时激活，离开瞬间 fade out（transition: opacity 300ms）
```

### 6.2 流光旋转边框（Glow Border）
```
原理：::before 伪元素使用 conic-gradient(from var(--angle), purple, cyan, purple)
  + @property --angle { syntax: '<angle>' } 定义 CSS 自定义属性动画
  + @keyframes border-spin { to { --angle: 360deg }}

只在 CTA button 和 AI 结果卡上使用（避免 overuse）
```

### 6.3 打字机标题
```
原理：useEffect + setTimeout 逐字符追加 state
  光标 | 用 CSS animation blink 实现
  标题文字：每 80ms 添加一个字符
  完成后光标持续闪烁 2s 后淡出
```

### 6.4 扫描线加载
```
原理：伪元素 ::after + translateY(-100% → 100%) 动效
  结合 opacity: 0.6 的横向青色光束
  循环 1.4s infinite
```

### 6.5 结果卡淡入序列（stagger）
```
原理：每张卡片设置 animation-delay: calc(index * 80ms)
  从 opacity:0 + translateY(16px) → opacity:1 + translateY(0)
  duration: 400ms, easing: cubic-bezier(0.16, 1, 0.3, 1)
```

---

## 七、技术实现计划

### 文件结构
```
src/
  App.tsx          ← 主组件（重写）
  styles.css       ← 全局样式（重写）
  components/
    SpotlightCard.tsx    ← 追光卡片
    GlowButton.tsx       ← 流光按钮
    TypewriterText.tsx   ← 打字机标题
    ScanBeam.tsx         ← 扫描背景
    BlurFadeIn.tsx       ← 淡入包装器
    LiveClock.tsx        ← 实时时钟
```

### 依赖变更
```
无新增依赖。完全基于：
- React 18 Hooks（useState, useEffect, useRef, useMemo, useCallback）
- 原生 CSS（@keyframes, @property, backdrop-filter）
- HTML Canvas（可选：粒子效果后备）
```

---

## 八、UX 质量检查

| 规范 | 检查项 | 状态 |
|------|--------|------|
| 无障碍 | 所有交互元素有 aria-label | ✅ |
| 触控 | 按钮最小高度 48px | ✅ |
| 性能 | 动效只使用 transform/opacity | ✅ |
| 动效 | prefers-reduced-motion 降级 | ✅ |
| 对比度 | 主文字 #e8eaf6 on #050508 ≥ 10:1 | ✅ |
| 响应式 | mobile-first，min 375px | ✅ |
| 加载 | 无阻塞动画（CSS only）| ✅ |

---

*文档版本：v1.0 | 设计即代码*
