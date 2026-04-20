# ZhangHH Hot Monitor

AI 驱动的热点识别平台原型。

## 功能

- 多来源聚合：支持 Twitter 实时热度与网页搜索热度
- AI 分析：通过 OpenRouter 对聚合结果进行热点提炼
- 独特视觉：渐变、动效与玻璃质感界面

## 运行方式

1. 复制 `.env.example` 到 `.env`
2. 填写 `OPENROUTER_API_KEY` 和可选的 `TWITTER_BEARER_TOKEN`
3. 安装依赖：`npm install`
4. 启动开发环境：`npm run dev`

当前开发环境通过前端 `Vite` 与后端 `Express` 两端协作。前端调用 `/api/hotspots` 来获取多来源数据与 AI 分析结果。

## 注意事项

- 若未配置 `TWITTER_BEARER_TOKEN`，系统会提示您补充该密钥。
- 若未配置 `OPENROUTER_API_KEY`，AI 分析模块会返回提示信息。
- `web` 搜索模块使用 DuckDuckGo 结果解析作为网页检索示例，可根据后续需求替换为更稳定的搜索 API。
