# 免费大模型 API 实测台

`llm-api-lab.html` 是一个原生网页 Demo：浏览器直连免密钥大模型接口，现场发请求，把延迟、字符数与真实 token 用量测出来，并与主流免费方案放在一起对比。

- 作者：王振旭（24002120207）
- 建立时间：2026-12-02
- 使用大模型：DeepSeek-V4.1-Flash
- 课程：高级网页设计课堂实践

## 页面定位

大多数「免费 API 分享」只罗列额度和参数，截图来自官方文档。本页换了一个角度：**所有数据都在运行时真实测量**。

- 不预置假回复，回复由接口实时返回
- 延迟用 `performance.now()` 实测
- token 优先读取接口返回的 `usage.total_tokens`
- 请求失败会明确显示状态，不伪造成功结果

## 功能

| 功能 | 说明 |
| --- | --- |
| 实时对话 | 输入提示词，调用免密钥接口并显示回复 |
| 指标面板 | 显示延迟、字符数、token 用量、HTTP 状态码 |
| 连续实测 3 次 | 串行发送三次，把真实延迟画成条形对比 |
| 实测记录 | 保留最近 5 条请求的时间、模型、延迟、字符与结果 |
| 免费方案调研 | Gemini、Groq、OpenRouter、Cloudflare、Cerebras、Pollinations 的额度与限制，附官方链接 |
| 失败兜底 | 60 秒超时、HTTP 错误提示、状态标签变色 |

## 文件结构

```text
llm-api-lab.html                     页面本体（HTML + CSS + JS 全部内联）
assets/llm-demo/llm-api-lab-demo.mp4 28 秒演示视频（1920×1080，30fps）
llm-api-lab-README.md                本说明
```

## 如何运行

1. 直接用浏览器打开 `llm-api-lab.html`，或使用本地静态服务器（如 VS Code Live Server）。
2. 保持联网，点击「发送并计时」。
3. 不需要申请任何 API Key。

## 接口说明

页面调用的是 Pollinations 的 OpenAI 兼容接口：

```text
POST https://text.pollinations.ai/openai
Content-Type: application/json

{
  "model": "openai-fast",
  "messages": [{ "role": "user", "content": "你的提示词" }]
}
```

- 匿名可用，无需 Key
- 响应头包含 `Access-Control-Allow-Origin: *`，支持浏览器跨域直连
- 回复正文位于 `choices[0].message.content`
- token 用量位于 `usage.total_tokens`

> 注意：同服务的 GET 版本（`/提示词?model=...`）目前会返回 `402`，因此本页统一使用 POST 版本。

## 实测记录

2026-12-02 在浏览器中真实运行的结果：

| 场景 | 延迟 | 字符数 | token | 状态码 |
| --- | --- | --- | --- | --- |
| 首次提问 | 8534 ms | 124 | 361 | 200 |
| 连续实测第 1 次 | 1105 ms | 124 | 361 | 200 |
| 连续实测第 2 次 | 618 ms | 124 | 361 | 200 |
| 连续实测第 3 次 | 495 ms | 124 | 361 | 200 |

首次请求较慢，是因为模型需要完整生成；后续请求命中服务端缓存或已有预热，延迟明显下降。

## 技术要点

- 纯原生 HTML、CSS、JavaScript，无框架、无 CDN、无构建步骤
- 所有类名、ID、函数统一使用 `wzx_` 前缀
- `AbortController` 控制 60 秒超时，避免请求悬挂
- 回复用 `textContent` 渲染，不拼接 `innerHTML`，防止注入
- 延迟、中位延迟、条形图宽度全部由运行时数据计算
- 界面使用语义化标签与 `aria-live`，窄屏下统计卡片与方案卡片自动单列

## 已知限制

- 第三方匿名接口有配额与波动，可能出现 `402`、`429` 或超时
- 生成内容由第三方模型产生，不代表作者观点
- 请勿在页面中输入隐私或敏感信息
- 调研额度为 2026 年 12 月检索结果，各家可能随时调整，以官方文档为准

## 参考链接

- [Pollinations](https://pollinations.ai)
- [Gemini API 频率限制](https://ai.google.dev/gemini-api/docs/rate-limits)
- [Groq Pricing](https://groq.com/pricing)
- [OpenRouter Limits](https://openrouter.ai/docs/api-reference/limits)
- [Cloudflare Workers AI Pricing](https://developers.cloudflare.com/workers-ai/platform/pricing/)
- [Cerebras Pricing](https://www.cerebras.ai/pricing)
